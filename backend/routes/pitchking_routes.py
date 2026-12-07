import io
import os
import json
import uuid
import tempfile
import urllib.parse
from flask import Blueprint, request, jsonify, send_file, g
from firebase_admin import firestore
from routes.auth import require_auth
from extensions import limiter
from utils.credits import deduct_credits_tx, refund_credits_tx
from utils.gemini_client import generate_text, strip_code_fences
from utils.pptx_generator import generate_pptx
from utils.security import is_safe_public_http_url, sanitize_deck_data, validate_doc_id

pitchking_bp = Blueprint("pitchking", __name__)

try:
    from database import get_db
    _mongo_db = get_db()
    sessions_collection = _mongo_db["pitchking_sessions"] if _mongo_db is not None else None
except Exception:
    sessions_collection = None

ALL_THEMES = [
    "aurora", "midnight_vc", "deep_ocean", "obsidian_gold", "crimson_empire",
    "forest_venture", "silicon_sage", "arctic_light", "corporate_slate",
    "rose_quartz", "minimal_light", "corporate_blue",
]


def _serialize_timestamp(val):
    if val is None:
        return None
    if hasattr(val, "isoformat"):
        return val.isoformat()
    return str(val)


def _route_guard(route, allowed_origin: str):
    """Block Playwright from accessing internal network, localhost (except allowed_origin), or file:// URLs."""
    req_url = route.request.url
    if req_url.startswith("data:") or req_url.startswith("blob:"):
        route.continue_()
        return
    parsed = urllib.parse.urlparse(req_url)
    allowed_parsed = urllib.parse.urlparse(allowed_origin)
    if (parsed.scheme, parsed.netloc) == (allowed_parsed.scheme, allowed_parsed.netloc):
        route.continue_()
        return
    if is_safe_public_http_url(req_url):
        route.continue_()
        return
    route.abort()


def _send_and_cleanup(file_path: str, download_name: str, mimetype: str):
    with open(file_path, "rb") as fh:
        buf = io.BytesIO(fh.read())
    buf.seek(0)
    return send_file(buf, as_attachment=True, download_name=download_name, mimetype=mimetype)


@pitchking_bp.route("/generate", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def generate_pitch():
    data = request.get_json(silent=True) or {}
    raw_content = (data.get("content") or "").strip()
    if not raw_content:
        return jsonify({"error": "Missing content"}), 400
    if len(raw_content) > 10000:
        return jsonify({"error": "Content is too long (max 10,000 chars)."}), 400

    mode = data.get("mode", "dump")

    system_prompt = (
        "You are a world-class VC pitch deck strategist. You have coached 500+ startups through YC, Sequoia, and a16z pitches.\n"
        "Your mission: Turn the user's raw notes into a STUNNING, investor-ready pitch deck that would pass a Sequoia first-look review.\n"
        "Think like: every word justifies the valuation. Data > fluff. Specificity > generality.\n"
        "\n"
        "SLIDE STRUCTURE — generate EXACTLY 11-12 slides in this order:\n"
        "1. TITLE — Company name (max 20 chars) + razor-sharp one-liner tagline (max 65 chars). Add 'tag' like 'AI · B2B SaaS'.\n"
        "2. THE PROBLEM — type='split'. RIGHT side = image. LEFT = 3 stat-backed pain points. Content = the root cause sentence (max 120 chars). Use real industry stats (IBM, Gartner, McKinsey style). MAKE IT HURT.\n"
        "3. THE SOLUTION — type='split'. RIGHT side = product image. LEFT = value prop sentence + 4 feature bullets. Each bullet: specific, outcome-focused, max 65 chars.\n"
        "4. WHY NOW — type='list'. Title = 'The Window Is Now'. 3-4 bullets explaining market timing: regulatory change, tech inflection, behavior shift, or macro tailwind. Each bullet: specific event/stat + year. E.g., 'GPT-4 made real-time AI ops viable — Feb 2023'. No vague trends.\n"
        "5. HOW IT WORKS — type='list'. 4 numbered steps (Step 1: ..., Step 2: ...) showing the user journey. Max 70 chars each.\n"
        "6. BOTTOM-UP MARKET OPPORTUNITY — type='chart', chartType='horizontalBar', tag='BOTTOM-UP MARKET'. NEVER cite vague top-down Gartner TAM! Compute Bottom-Up math (Target Accounts × Realistic ACV = $B/$M) across 3 horizontal bars: Beachhead, Mid-Market, Global Enterprise. Title = '$XB Bottom-Up Market'. Content = exact math formula sentence.\n"
        "7. TRACTION — type='metrics'. 4 Seed-stage KPI cards: MRR (or ARR), MoM Growth %, Net Dollar Retention (or Active Teams), and CAC Payback or Churn. Title should lead with authentic metric like '$48K MRR · 26% MoM'.\n"
        "8. GROWTH TRAJECTORY — type='chart', chartType='line'. 6 monthly compounding data points showing realistic MoM MRR/users trajectory.\n"
        "9. BUSINESS MODEL — type='metrics'. Pricing tier cards + Gross Margin + LTV:CAC card. Realistic pricing and unit economics.\n"
        "10. COMPETITIVE LANDSCAPE — type='chart', chartType='bar'. Benchmark us vs 3 named competitors on ONE customer outcome metric (0-100).\n"
        "11. THE TEAM — type='list'. 3-4 realistic founder bullets highlighting domain/engineering edge. NEVER invent real living VC partners as fake advisors.\n"
        "12. THE ASK — type='list', tag='THE ASK'. Title = 'Raising $[X] Seed'. Include allocation % + runway months + concrete 18-month Series A ARR/customer milestone.\n"
        "\n"
        "QUALITY RULES — violating these = failure:\n"
        "- NEVER use vague language: 'improves efficiency', 'better solution', 'growing market'. ALWAYS quantify.\n"
        "- PROBLEM slide MUST use type='split' with an imageUrl (use a relevant Unsplash URL for the industry).\n"
        "- SOLUTION slide MUST use type='split' with an imageUrl (product/UI/tech visual).\n"
        "- TRACTION title must lead with the most impressive metric (e.g., '$285K MRR. Zero Churn.').\n"
        "- TEAM items must reference a real company or measurable outcome. No generic 'experienced professional'.\n"
        "- GROWTH TRAJECTORY slide is MANDATORY — do not skip it.\n"
        "- Infer realistic numbers if user doesn't provide them (use conservative but credible estimates for the industry).\n"
        "\n"
        "UNSPLASH IMAGE URLS TO USE (pick relevant one for imageUrl in split slides):\n"
        "- Tech/SaaS: https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80\n"
        "- Security/Data: https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80\n"
        "- Finance/Fintech: https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=800&q=80\n"
        "- E-commerce/D2C: https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=800&q=80\n"
        "- AI/ML: https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=800&q=80\n"
        "- Healthcare: https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&q=80\n"
        "- Team/People: https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80\n"
        "\n"
        "RETURN ONLY VALID JSON — no markdown, no explanation, just JSON:\n"
        "{\n"
        "  \"slides\": [\n"
        "    {\"type\": \"title\", \"companyName\": \"...\", \"tagline\": \"...\", \"tag\": \"...\"},\n"
        "    {\"type\": \"split\", \"tag\": \"THE PROBLEM\", \"title\": \"...\", \"content\": \"...\", \"items\": [\"stat-backed pain 1\", \"stat-backed pain 2\", \"stat-backed pain 3\"], \"imageUrl\": \"https://...\"},\n"
        "    {\"type\": \"split\", \"tag\": \"THE SOLUTION\", \"title\": \"...\", \"content\": \"...\", \"items\": [\"feature 1\", \"feature 2\", \"feature 3\", \"feature 4\"], \"imageUrl\": \"https://...\"},\n"
        "    {\"type\": \"list\", \"tag\": \"HOW IT WORKS\", \"title\": \"...\", \"items\": [\"Step 1: ...\", \"Step 2: ...\", \"Step 3: ...\", \"Step 4: ...\"]},\n"
        "    {\"type\": \"chart\", \"tag\": \"MARKET OPPORTUNITY\", \"title\": \"$XB Total Market\", \"content\": \"[CAGR]% CAGR — [growth driver]\", \"chartType\": \"horizontalBar\", \"data\": [{\"label\": \"TAM ($B)\", \"value\": X}, {\"label\": \"SAM ($B)\", \"value\": Y}, {\"label\": \"SOM ($B)\", \"value\": Z}]},\n"
        "    {\"type\": \"metrics\", \"tag\": \"TRACTION\", \"title\": \"$[X] MRR. [X]% Churn.\", \"content\": \"[growth context]\", \"metrics\": [{\"label\": \"MRR\", \"value\": \"$X\", \"desc\": \"+X% MoM\"}, {\"label\": \"Clients\", \"value\": \"N\", \"desc\": \"active\"}, {\"label\": \"Churn\", \"value\": \"0%\", \"desc\": \"12 months\"}, {\"label\": \"NPS\", \"value\": \"N\", \"desc\": \"score\"}]},\n"
        "    {\"type\": \"chart\", \"tag\": \"GROWTH\", \"title\": \"[X]% MoM Growth Trajectory\", \"content\": \"Organic growth only. Zero paid marketing.\", \"chartType\": \"line\", \"data\": [{\"label\": \"Month 1\", \"value\": A}, {\"label\": \"Month 2\", \"value\": B}, {\"label\": \"Month 3\", \"value\": C}, {\"label\": \"Month 4\", \"value\": D}, {\"label\": \"Month 5\", \"value\": E}, {\"label\": \"Month 6\", \"value\": F}]},\n"
        "    {\"type\": \"metrics\", \"tag\": \"BUSINESS MODEL\", \"title\": \"...\", \"content\": \"...\", \"metrics\": [{\"label\": \"Starter\", \"value\": \"$X\", \"desc\": \"/mo · limit\"}, {\"label\": \"Growth\", \"value\": \"$Y\", \"desc\": \"/mo · limit\"}, {\"label\": \"Enterprise\", \"value\": \"$Z+\", \"desc\": \"/mo · unlimited\"}, {\"label\": \"LTV:CAC\", \"value\": \"X:1\", \"desc\": \"ratio\"}]},\n"
        "    {\"type\": \"chart\", \"tag\": \"COMPETITIVE LANDSCAPE\", \"title\": \"...\", \"content\": \"...\", \"chartType\": \"bar\", \"data\": [{\"label\": \"[Us]\", \"value\": 95}, {\"label\": \"[Competitor A]\", \"value\": 58}, {\"label\": \"[Competitor B]\", \"value\": 45}, {\"label\": \"[Incumbent]\", \"value\": 25}]},\n"
        "    {\"type\": \"list\", \"tag\": \"THE TEAM\", \"title\": \"...\", \"items\": [\"Name · CEO — Ex-[Company], [specific achievement]\", \"Name · CTO — Ex-[Company], [patent/outcome]\", \"Advisor: Name — [Title, Company, portfolio]\"]},\n"
        "    {\"type\": \"list\", \"tag\": \"THE ASK\", \"title\": \"Raising $[X] [Series]\", \"items\": [\"[X]% Engineering — [specific headcount or outcome]\", \"[Y]% GTM & Sales — [specific target]\", \"[Z]% Operations — [runway months] runway\", \"Milestone: $[X] ARR → [next round] in 18 months\"]}\n"
        "  ]\n"
        "}\n"
        "\n"
        "Valid slide type values: title, list, split, metrics, chart.\n"
        "Valid chartType values: bar, horizontalBar, line, pie, donut.\n"
        "CRITICAL: Generate 12-13 slides. Include WHY NOW slide (type=list). Include the GROWTH TRAJECTORY chart (type=chart, chartType=line). Use split for Problem AND Solution slides.\n"
    )

    try:
        has_key = bool(os.getenv("GEMINI_API_KEY2") or os.getenv("GEMINI_API_KEY"))
        if not has_key:
            deck_data = {
                "slides": [
                    {"type": "title", "companyName": "NexusAI", "tagline": "Autonomous L1 Customer Support."},
                    {"type": "list", "tag": "THE PROBLEM", "title": "E-commerce Brands Are Bleeding", "items": ["15% Revenue Lost", "2-Minute Rule", "Agents Can't Scale"]},
                    {"type": "split", "tag": "THE SOLUTION", "title": "One Integration.", "content": "NexusAI connects to any Shopify store with 1-click.", "items": ["Understands context", "Seamless escalation"]},
                    {"type": "chart", "tag": "MARKET OPPORTUNITY", "title": "A $35B Market", "chartType": "horizontalBar", "data": [{"label": "TAM ($B)", "value": 35}, {"label": "SAM ($B)", "value": 8}, {"label": "SOM ($B)", "value": 0.15}]},
                    {"type": "metrics", "tag": "BUSINESS MODEL", "title": "Usage-Based Pricing", "metrics": [{"label": "Base Fee", "value": "$299", "desc": "/month"}, {"label": "Usage", "value": "$0.15", "desc": "/resolved ticket"}]},
                    {"type": "metrics", "tag": "TRACTION", "title": "Early Proof. Zero Churn.", "metrics": [{"label": "MRR", "value": "$12.5K", "desc": ""}, {"label": "Active", "value": "45", "desc": "Customers"}]},
                    {"type": "chart", "tag": "COMPETITION", "title": "Performance vs Legacy", "chartType": "bar", "data": [{"label": "NexusAI", "value": 98}, {"label": "Zendesk", "value": 45}, {"label": "Intercom", "value": 55}]},
                    {"type": "list", "tag": "THE ASK", "title": "Raising $750K", "items": ["50% Engineering", "35% GTM & Sales", "15% Operations"]},
                ]
            }
        else:
            raw_text = generate_text(
                contents=f"{system_prompt}\n\nHere is the raw data ({mode}):\n{raw_content}",
                temperature=0.7,
                response_mime_type="application/json",
            )
            deck_data = json.loads(strip_code_fences(raw_text))

        session_id = str(uuid.uuid4())
        if sessions_collection is not None:
            sessions_collection.insert_one({
                "session_id": session_id,
                "uid": g.user_id,
                "raw_content": raw_content,
                "deck_data": deck_data,
                "status": "generated",
            })

        return jsonify({
            "session_id": session_id,
            "deck_data": deck_data,
        })

    except Exception as e:
        print(f"[ERROR] PitchKing generation error: {e}")
        return jsonify({"error": "Failed to generate pitch deck."}), 500


@pitchking_bp.route("/export", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def export_pdf():
    data = request.get_json(silent=True) or {}
    if "deck_data" not in data:
        return jsonify({"error": "Missing deck_data"}), 400

    deck_data = data["deck_data"]
    valid_deck, deck_err = sanitize_deck_data(deck_data)
    if not valid_deck:
        return jsonify({"error": deck_err}), 400
    theme = data.get("theme", "aurora") if data.get("theme") in ALL_THEMES else "aurora"
    uid = g.user_id
    user_email = g.get("user_email", "").lower()

    db = firestore.client()
    try:
        ok, _ = deduct_credits_tx(db, uid, user_email, cost=25)
        if not ok:
            return jsonify({"error": "Insufficient Vault Credits. Please upgrade."}), 402
    except Exception as e:
        print(f"[ERROR] PDF Deduction failed for {uid}: {e}")
        return jsonify({"error": "Failed to process payment deduction."}), 500

    job_id = str(uuid.uuid4())
    job_ref = db.collection("print_jobs").document(job_id)
    job_ref.set({
        "deck_data": deck_data,
        "theme": theme,
        "is_free": False,
        "created_at": firestore.SERVER_TIMESTAMP,
    })

    # Always use server-generated UUID for temp filename (no path traversal)
    pdf_path = os.path.join(tempfile.gettempdir(), f"pitchking_{uuid.uuid4().hex}.pdf")

    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox", "--disable-setuid-sandbox"])
            page = browser.new_page()
            frontend_url = os.environ.get("FRONTEND_URL", "https://tools.ikkish.in")
            page.route("**/*", lambda route: _route_guard(route, frontend_url))
            page.goto(f"{frontend_url}/print/{job_id}", wait_until="networkidle")
            page.wait_for_selector(".print-ready", timeout=30000)
            page.pdf(
                path=pdf_path,
                width="19.2in",
                height="10.8in",
                print_background=True,
                landscape=True,
                margin={"top": "0", "right": "0", "bottom": "0", "left": "0"},
            )
            browser.close()

        return _send_and_cleanup(pdf_path, "Investor_Pitch_Deck.pdf", "application/pdf")

    except Exception as e:
        print(f"[ERROR] PDF Generation error: {e}")
        try:
            refund_credits_tx(db, uid, user_email, 25)
        except Exception as refund_err:
            print(f"[CRITICAL] Failed to refund credit to {uid}: {refund_err}")
        return jsonify({"error": "Failed to generate PDF. Credit refunded."}), 500
    finally:
        try:
            job_ref.delete()
        except Exception:
            pass
        if os.path.exists(pdf_path):
            try:
                os.remove(pdf_path)
            except Exception:
                pass


@pitchking_bp.route("/export-pptx", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def export_pptx():
    data = request.get_json(silent=True) or {}
    if "deck_data" not in data:
        return jsonify({"error": "Missing deck_data"}), 400

    deck_data = data["deck_data"]
    valid_deck, deck_err = sanitize_deck_data(deck_data)
    if not valid_deck:
        return jsonify({"error": deck_err}), 400
    theme = data.get("theme", "aurora") if data.get("theme") in ALL_THEMES else "aurora"
    uid = g.user_id
    user_email = g.get("user_email", "").lower()

    db = firestore.client()
    try:
        ok, _ = deduct_credits_tx(db, uid, user_email, cost=50)
        if not ok:
            return jsonify({"error": "Insufficient Vault Credits for PPTX (Requires 50). Please upgrade."}), 402
    except Exception as e:
        print(f"[ERROR] PPTX Deduction failed for {uid}: {e}")
        return jsonify({"error": "Failed to process PPTX payment deduction."}), 500

    pptx_path = os.path.join(tempfile.gettempdir(), f"pitchking_{uuid.uuid4().hex}.pptx")

    try:
        generate_pptx(deck_data, theme, pptx_path)
        return _send_and_cleanup(
            pptx_path,
            "Investor_Pitch_Deck.pptx",
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        )
    except Exception as e:
        print(f"[ERROR] PPTX Generation error: {e}")
        try:
            refund_credits_tx(db, uid, user_email, 50)
        except Exception as refund_err:
            print(f"[CRITICAL] Failed to refund 50 credits to {uid}: {refund_err}")
        return jsonify({"error": "Failed to generate PPTX. Credit refunded."}), 500
    finally:
        if os.path.exists(pptx_path):
            try:
                os.remove(pptx_path)
            except Exception:
                pass


@pitchking_bp.route("/export-free", methods=["POST"])
@limiter.limit("5 per day")
def export_free_pdf():
    data = request.get_json(silent=True) or {}
    if "deck_data" not in data:
        return jsonify({"error": "Missing deck_data"}), 400

    deck_data = data["deck_data"]
    valid_deck, deck_err = sanitize_deck_data(deck_data)
    if not valid_deck:
        return jsonify({"error": deck_err}), 400
    valid_themes = ["aurora", "minimal_light", "corporate_blue"]
    theme = data.get("theme", "aurora") if data.get("theme") in valid_themes else "aurora"

    db = firestore.client()
    job_id = str(uuid.uuid4())
    job_ref = db.collection("print_jobs").document(job_id)
    job_ref.set({
        "deck_data": deck_data,
        "theme": theme,
        "is_free": True,
        "created_at": firestore.SERVER_TIMESTAMP,
    })

    pdf_path = os.path.join(tempfile.gettempdir(), f"pitchking_free_{uuid.uuid4().hex}.pdf")

    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--no-sandbox", "--disable-setuid-sandbox"])
            page = browser.new_page()
            frontend_url = os.environ.get("FRONTEND_URL", "https://tools.ikkish.in")
            page.route("**/*", lambda route: _route_guard(route, frontend_url))
            page.goto(f"{frontend_url}/print/{job_id}", wait_until="networkidle")
            page.wait_for_selector(".print-ready", timeout=30000)
            page.pdf(
                path=pdf_path,
                width="19.2in",
                height="10.8in",
                print_background=True,
                landscape=True,
                margin={"top": "0", "right": "0", "bottom": "0", "left": "0"},
            )
            browser.close()

        return _send_and_cleanup(pdf_path, "PitchKing_Free_Deck.pdf", "application/pdf")
    except Exception as e:
        print(f"[ERROR] Free PDF Generation error: {e}")
        return jsonify({"error": "Failed to generate PDF."}), 500
    finally:
        try:
            job_ref.delete()
        except Exception:
            pass
        if os.path.exists(pdf_path):
            try:
                os.remove(pdf_path)
            except Exception:
                pass


@pitchking_bp.route("/print-job/<job_id>", methods=["GET"])
@limiter.limit("30 per minute")
def get_print_job(job_id):
    try:
        uuid.UUID(job_id)
    except ValueError:
        return jsonify({"error": "Invalid job ID"}), 400
    db = firestore.client()
    doc = db.collection("print_jobs").document(job_id).get()
    if not doc.exists:
        return jsonify({"error": "Job not found"}), 404
    return jsonify(doc.to_dict())


# ─── Cloud Deck Persistence (Save / List / Delete) ────────────────────────────
@pitchking_bp.route("/decks", methods=["POST"])
@require_auth
@limiter.limit("30 per hour")
def save_deck():
    data = request.get_json(silent=True) or {}
    deck_data = data.get("deck_data")
    valid_deck, deck_err = sanitize_deck_data(deck_data)
    if not valid_deck:
        return jsonify({"success": False, "error": deck_err or "Invalid deck_data"}), 400

    uid = g.user_id
    raw_deck_id = (data.get("deck_id") or "").strip()
    if raw_deck_id:
        deck_id = validate_doc_id(raw_deck_id)
        if not deck_id:
            return jsonify({"success": False, "error": "Invalid deck_id"}), 400
    else:
        deck_id = str(uuid.uuid4())
    title = str(data.get("title") or "").strip()[:120]
    if not title:
        slides = deck_data.get("slides") or []
        title = (slides[0].get("companyName") or slides[0].get("title") or "Untitled Deck") if slides else "Untitled Deck"

    theme = data.get("theme", "aurora") if data.get("theme") in ALL_THEMES else "aurora"
    font = str(data.get("font") or "font-inter")[:50]

    db = firestore.client()
    doc_ref = db.collection("pitchking_decks").document(deck_id)
    existing = doc_ref.get()
    if existing.exists and (existing.to_dict() or {}).get("uid") != uid:
        return jsonify({"success": False, "error": "Unauthorized"}), 403

    payload = {
        "deck_id": deck_id,
        "uid": uid,
        "title": title,
        "theme": theme,
        "font": font,
        "deck_data": deck_data,
        "updated_at": firestore.SERVER_TIMESTAMP,
    }
    if not existing.exists:
        payload["created_at"] = firestore.SERVER_TIMESTAMP

    doc_ref.set(payload, merge=True)
    return jsonify({"success": True, "deck_id": deck_id, "title": title})


@pitchking_bp.route("/decks", methods=["GET"])
@require_auth
def list_decks():
    db = firestore.client()
    docs = db.collection("pitchking_decks").where("uid", "==", g.user_id).stream()
    decks = []
    for doc in docs:
        d = doc.to_dict() or {}
        decks.append({
            "deck_id": d.get("deck_id") or doc.id,
            "title": d.get("title", "Untitled Deck"),
            "theme": d.get("theme", "aurora"),
            "font": d.get("font", "font-inter"),
            "deck_data": d.get("deck_data"),
            "slide_count": len((d.get("deck_data") or {}).get("slides") or []),
            "updated_at": _serialize_timestamp(d.get("updated_at")),
        })
    decks.sort(key=lambda x: x.get("updated_at") or "", reverse=True)
    return jsonify({"success": True, "decks": decks})


@pitchking_bp.route("/decks/<deck_id>", methods=["DELETE"])
@require_auth
def delete_deck(deck_id):
    clean_id = validate_doc_id(deck_id)
    if not clean_id:
        return jsonify({"success": False, "error": "Invalid deck_id"}), 400
    db = firestore.client()
    doc_ref = db.collection("pitchking_decks").document(clean_id)
    doc = doc_ref.get()
    if not doc.exists:
        return jsonify({"success": False, "error": "Deck not found"}), 404
    if (doc.to_dict() or {}).get("uid") != g.user_id:
        return jsonify({"success": False, "error": "Unauthorized"}), 403
    doc_ref.delete()
    return jsonify({"success": True})


@pitchking_bp.route("/decks/<deck_id>/share", methods=["POST"])
@require_auth
@limiter.limit("20 per hour")
def share_deck(deck_id):
    """Enable public DocSend-style investor link for a saved deck."""
    clean_id = validate_doc_id(deck_id)
    if not clean_id:
        return jsonify({"success": False, "error": "Invalid deck_id"}), 400
    db = firestore.client()
    doc_ref = db.collection("pitchking_decks").document(clean_id)
    doc = doc_ref.get()
    if not doc.exists:
        return jsonify({"success": False, "error": "Deck not found. Save the deck first."}), 404
    d = doc.to_dict() or {}
    if d.get("uid") != g.user_id:
        return jsonify({"success": False, "error": "Unauthorized"}), 403

    share_id = d.get("share_id") or uuid.uuid4().hex[:12]
    updates = {"share_id": share_id, "is_public": True}
    if "views" not in d:
        updates["views"] = 0
    doc_ref.set(updates, merge=True)

    return jsonify({
        "success": True,
        "share_id": share_id,
        "share_url": f"https://tools.ikkish.in/deck/{share_id}",
    })


@pitchking_bp.route("/shared/<share_id>", methods=["GET"])
@limiter.limit("60 per minute")
def get_shared_deck(share_id):
    """Public investor viewer endpoint that increments deck view count."""
    clean_share_id = validate_doc_id(share_id)
    if not clean_share_id:
        return jsonify({"success": False, "error": "Invalid share link."}), 400
    db = firestore.client()
    docs = (
        db.collection("pitchking_decks")
        .where("share_id", "==", clean_share_id)
        .limit(1)
        .stream()
    )
    matched = list(docs)
    if not matched:
        return jsonify({"success": False, "error": "Shared deck not found."}), 404

    doc = matched[0]
    d = doc.to_dict() or {}
    if not d.get("is_public"):
        return jsonify({"success": False, "error": "Deck sharing is disabled."}), 404

    current_views = int(d.get("views") or 0) + 1
    try:
        doc.reference.update({"views": firestore.Increment(1)})
    except Exception:
        pass

    return jsonify({
        "success": True,
        "title": d.get("title", "Investor Pitch Deck"),
        "theme": d.get("theme", "aurora"),
        "font": d.get("font", "font-inter"),
        "deck_data": d.get("deck_data", {"slides": []}),
        "views": current_views,
    })


@pitchking_bp.route("/critique", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def critique_deck():
    """AI VC Roast & Investor Readiness Scorecard (10 Credits)."""
    data = request.get_json(silent=True) or {}
    deck_data = data.get("deck_data")
    valid_deck, deck_err = sanitize_deck_data(deck_data)
    if not valid_deck or not (deck_data.get("slides") or []):
        return jsonify({"success": False, "error": deck_err or "Missing deck_data slides."}), 400

    uid = g.user_id
    user_email = g.get("user_email", "").lower()
    db = firestore.client()
    cost = 10
    ok, is_admin = deduct_credits_tx(db, uid, user_email, cost)
    if not ok:
        return jsonify({"success": False, "error": "Insufficient Vault Credits (Requires 10)."}), 402

    prompt = f"""
You are a tough Sequoia / Y Combinator partner reviewing a startup pitch deck.
Evaluate the slides below brutally and constructively. Return ONLY valid JSON:
{{
  "score": 78,
  "verdict": "Concise 1-sentence investor verdict",
  "strengths": ["Concrete strength 1", "Concrete strength 2"],
  "red_flags": ["Specific investor concern 1", "Concern 2"],
  "slide_fixes": [
    {{"slide_title": "Slide title", "issue": "What feels weak/generic", "suggested_rewrite": "Stronger concrete rewrite"}}
  ]
}}

Deck JSON:
{json.dumps(deck_data)[:8000]}
"""
    try:
        raw = generate_text(contents=prompt, temperature=0.35, response_mime_type="application/json")
        critique = json.loads(strip_code_fences(raw))
        return jsonify({
            "success": True,
            "critique": critique,
            "credits_deducted": 0 if is_admin else cost,
        })
    except Exception as e:
        print(f"[ERROR] PitchKing critique failed for {uid}: {e}")
        try:
            refund_credits_tx(db, uid, user_email, cost)
        except Exception:
            pass
        return jsonify({"success": False, "error": "Failed to generate VC critique. Credits refunded."}), 500
