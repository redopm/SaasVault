import json
import uuid
from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, jsonify, g
from firebase_admin import firestore
from routes.auth import require_auth
from extensions import limiter
from utils.credits import deduct_credits_tx, refund_credits_tx, is_admin_email
from utils.gemini_client import generate_text, strip_code_fences
from utils.security import validate_doc_id

arch_kit_bp = Blueprint("arch_kit", __name__)

DIAGRAM_INSTRUCTIONS = {
    "flowchart": "Use 'flowchart TD' or 'flowchart LR' with descriptive subgraphs (network tiers, VPCs, layers) and FontAwesome icons (fa:fa-server, fa:fa-database, fa:fa-cloud, fa:fa-user, fa:fa-lock, fa:fa-layer-group, fa:fa-cube).",
    "architecture": "Use 'flowchart TD' or 'flowchart LR' representing enterprise cloud/system architecture with network boundary subgraphs (Client, Edge/CDN, API Gateway, Microservices, Data/Cache) and FontAwesome icons.",
    "sequence": "Use 'sequenceDiagram' with clear participants, actors, alt/opt blocks if applicable, and concise message arrows showing request/response flows.",
    "er": "Use 'erDiagram' with clear entities, typed attributes, primary/foreign key markers (PK, FK), and cardinality relationships.",
}


def _get_db():
    try:
        return firestore.client()
    except Exception:
        return None


def _serialize_timestamp(val):
    if val is None:
        return None
    if hasattr(val, "isoformat"):
        return val.isoformat()
    return str(val)


@arch_kit_bp.route("/generate", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def generate_architecture():
    uid = g.user_id
    user_email = g.get("user_email", "").lower()

    data = request.get_json(silent=True) or {}
    description = (data.get("description") or "").strip()
    diagram_type = (data.get("diagram_type") or "architecture").strip().lower()
    if diagram_type not in DIAGRAM_INSTRUCTIONS:
        diagram_type = "architecture"

    if len(description) < 5:
        return jsonify({"success": False, "error": "Description is too short (min 5 chars)."}), 400
    if len(description) > 3000:
        return jsonify({"success": False, "error": "Description is too long (max 3000 chars)."}), 400

    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    cost = 15
    try:
        ok, is_admin = deduct_credits_tx(db, uid, user_email, cost)
        if not ok:
            return jsonify({"success": False, "error": "Insufficient Vault Credits (Requires 15). Please upgrade."}), 402
    except Exception as e:
        print(f"[ERROR] Arch Kit credit deduction failed for {uid}: {e}")
        return jsonify({"success": False, "error": "Failed to process credit deduction."}), 500

    diagram_guidance = DIAGRAM_INSTRUCTIONS[diagram_type]
    system_instruction = f"""
You are an expert software architect. Convert the user's plain English system description into ONLY raw valid Mermaid.js code.
DO NOT wrap the output in markdown code blocks like ```mermaid.
DO NOT include any explanations, greetings, or commentary.

DIAGRAM FORMAT:
{diagram_guidance}

STYLING (when using flowchart):
- Define a classDef for clean dark nodes, e.g. classDef default fill:#1e293b,stroke:#334155,stroke-width:2px,color:#f8fafc;
- Ensure valid Mermaid.js syntax with properly quoted labels if they contain spaces or special characters.
ONLY return the exact Mermaid code string.
"""

    try:
        raw_output = generate_text(
            contents=description,
            system_instruction=system_instruction,
            temperature=0.2,
        )
        mermaid_code = strip_code_fences(raw_output)
        if not mermaid_code:
            raise ValueError("Empty diagram returned by AI.")

        job_id = str(uuid.uuid4())
        job_doc = {
            "job_id": job_id,
            "uid": uid,
            "cost": cost,
            "charged": not is_admin,
            "refunded": False,
            "description": description[:500],
            "diagram_type": diagram_type,
            "mermaid_code": mermaid_code,
            "created_at": firestore.SERVER_TIMESTAMP,
        }
        db.collection("arch_kit_jobs").document(job_id).set(job_doc)

        return jsonify({
            "success": True,
            "job_id": job_id,
            "mermaid_code": mermaid_code,
            "diagram_type": diagram_type,
            "credits_deducted": 0 if is_admin else cost,
        })

    except Exception as e:
        print(f"[ERROR] Arch Kit generation failed for {uid}: {e}")
        try:
            refund_credits_tx(db, uid, user_email, cost)
        except Exception as refund_err:
            print(f"[CRITICAL] Arch Kit refund failed for {uid}: {refund_err}")

        return jsonify({
            "success": False,
            "error": "Failed to generate diagram. Credits refunded.",
        }), 500


@arch_kit_bp.route("/refund", methods=["POST"])
@require_auth
@limiter.limit("15 per hour")
def refund_credits():
    uid = g.user_id
    user_email = g.get("user_email", "").lower()

    if is_admin_email(user_email):
        return jsonify({"success": True, "message": "Admin user, no refund necessary."})

    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    data = request.get_json(silent=True) or {}
    job_id = validate_doc_id(data.get("job_id"))
    reason = str(data.get("reason") or "parse_error")[:100]

    if not job_id:
        return jsonify({"success": False, "error": "Missing or invalid job_id for refund."}), 400

    job_ref = db.collection("arch_kit_jobs").document(job_id)
    user_ref = db.collection("users").document(uid)
    transaction = db.transaction()

    @firestore.transactional
    def _process_refund(tx, j_ref, u_ref):
        snap = j_ref.get(transaction=tx)
        if not snap.exists:
            return "not_found", 0

        job_data = snap.to_dict() or {}
        if job_data.get("uid") != uid:
            return "forbidden", 0
        if not job_data.get("charged", False):
            return "not_charged", 0
        if job_data.get("refunded", False):
            return "already_refunded", 0

        created_at = job_data.get("created_at")
        if isinstance(created_at, datetime):
            now = datetime.now(timezone.utc)
            created_utc = created_at if created_at.tzinfo else created_at.replace(tzinfo=timezone.utc)
            if now - created_utc > timedelta(minutes=15):
                return "expired", 0

        refund_amount = int(job_data.get("cost", 15))
        tx.update(j_ref, {
            "refunded": True,
            "refund_reason": reason,
            "refunded_at": firestore.SERVER_TIMESTAMP,
        })
        tx.update(u_ref, {"vault_credits": firestore.Increment(refund_amount)})
        return "ok", refund_amount

    try:
        status, amount = _process_refund(transaction, job_ref, user_ref)
        if status == "not_found":
            return jsonify({"success": False, "error": "Generation job not found."}), 404
        if status == "forbidden":
            return jsonify({"success": False, "error": "Unauthorized for this job."}), 403
        if status == "not_charged":
            return jsonify({"success": False, "error": "No credits were charged for this job."}), 400
        if status == "already_refunded":
            return jsonify({"success": False, "error": "Credits already refunded for this job."}), 400
        if status == "expired":
            return jsonify({"success": False, "error": "Refund window (15 minutes) has expired."}), 400

        return jsonify({
            "success": True,
            "message": f"Refunded {amount} Vault Credits.",
            "refunded_amount": amount,
        })
    except Exception as e:
        print(f"[CRITICAL] Failed to process refund for {uid}/{job_id}: {e}")
        return jsonify({"success": False, "error": "Failed to process refund."}), 500


@arch_kit_bp.route("/history", methods=["GET"])
@require_auth
def get_history():
    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    try:
        docs = db.collection("arch_kit_jobs").where("uid", "==", g.user_id).stream()
        items = []
        for doc in docs:
            d = doc.to_dict() or {}
            items.append({
                "job_id": d.get("job_id") or doc.id,
                "description": d.get("description", ""),
                "diagram_type": d.get("diagram_type", "architecture"),
                "mermaid_code": d.get("mermaid_code", ""),
                "refunded": bool(d.get("refunded", False)),
                "created_at": _serialize_timestamp(d.get("created_at")),
            })
        items.sort(key=lambda x: x.get("created_at") or "", reverse=True)
        return jsonify({"success": True, "history": items[:20]})
    except Exception as e:
        print(f"[ERROR] Arch Kit history failed: {e}")
        return jsonify({"success": False, "error": "Failed to load history."}), 500


@arch_kit_bp.route("/history/<job_id>", methods=["DELETE"])
@require_auth
def delete_history_item(job_id):
    clean_id = validate_doc_id(job_id)
    if not clean_id:
        return jsonify({"success": False, "error": "Invalid job_id."}), 400
    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    try:
        doc_ref = db.collection("arch_kit_jobs").document(clean_id)
        doc = doc_ref.get()
        if not doc.exists:
            return jsonify({"success": False, "error": "Diagram not found."}), 404
        if (doc.to_dict() or {}).get("uid") != g.user_id:
            return jsonify({"success": False, "error": "Unauthorized."}), 403
        doc_ref.delete()
        return jsonify({"success": True})
    except Exception as e:
        print(f"[ERROR] Arch Kit delete failed: {e}")
        return jsonify({"success": False, "error": "Failed to delete diagram."}), 500


@arch_kit_bp.route("/fix-syntax", methods=["POST"])
@require_auth
@limiter.limit("20 per hour")
def fix_mermaid_syntax():
    """Auto-repair invalid Mermaid.js syntax for 0 credits."""
    data = request.get_json(silent=True) or {}
    mermaid_code = (data.get("mermaid_code") or "").strip()
    error_message = (data.get("error_message") or "Parse error")[:300]
    diagram_type = (data.get("diagram_type") or "architecture").strip()[:40]

    if not mermaid_code:
        return jsonify({"success": False, "error": "Missing mermaid_code."}), 400

    prompt = (
        f"Fix the following Mermaid.js ({diagram_type}) code so it parses cleanly in Mermaid v10+.\n"
        f"Observed error: {error_message}\n"
        "Quote labels containing spaces or parentheses. Return ONLY raw valid Mermaid code with NO markdown fences.\n\n"
        f"{mermaid_code[:4000]}"
    )
    try:
        fixed = strip_code_fences(generate_text(contents=prompt, temperature=0.1))
        if not fixed:
            raise ValueError("Empty repaired syntax")
        return jsonify({"success": True, "mermaid_code": fixed})
    except Exception as e:
        print(f"[ERROR] fix_mermaid_syntax failed: {e}")
        return jsonify({"success": False, "error": "Could not auto-repair Mermaid syntax."}), 500


@arch_kit_bp.route("/spec-pack", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def generate_spec_pack():
    """Generate PostgreSQL schema, REST API endpoints & cloud cost breakdown (10 Credits)."""
    uid = g.user_id
    user_email = g.get("user_email", "").lower()
    data = request.get_json(silent=True) or {}

    description = (data.get("description") or "").strip()
    diagram_type = (data.get("diagram_type") or "architecture").strip()[:40]
    mermaid_code = (data.get("mermaid_code") or "").strip()[:3000]

    if len(description) < 5:
        return jsonify({"success": False, "error": "System description is required (min 5 chars)."}), 400

    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    cost = 10
    ok, is_admin = deduct_credits_tx(db, uid, user_email, cost)
    if not ok:
        return jsonify({"success": False, "error": "Insufficient Vault Credits (Requires 10)."}), 402

    prompt = f"""
Based on this system architecture ({diagram_type}):
Description: {description[:2000]}
Mermaid Diagram:
{mermaid_code}

Return ONLY valid JSON with a production backend specification:
{{
  "sql_schema": "-- PostgreSQL DDL CREATE TABLE statements with primary/foreign keys & indexes",
  "api_endpoints": [
    {{"method": "POST", "path": "/api/v1/resource", "auth": "Bearer JWT", "purpose": "Concise description"}}
  ],
  "cloud_cost_estimate": [
    {{"component": "Compute / API", "tier": "e.g. 2x Cloud Run / VPS", "monthly_usd": "$12–$25"}}
  ],
  "scaling_notes": ["Actionable bottleneck mitigation 1", "Bottleneck mitigation 2", "Bottleneck mitigation 3"]
}}
"""
    try:
        raw = generate_text(contents=prompt, temperature=0.25, response_mime_type="application/json")
        spec_pack = json.loads(strip_code_fences(raw))
        return jsonify({
            "success": True,
            "spec_pack": spec_pack,
            "credits_deducted": 0 if is_admin else cost,
        })
    except Exception as e:
        print(f"[ERROR] spec_pack failed for {uid}: {e}")
        try:
            refund_credits_tx(db, uid, user_email, cost)
        except Exception:
            pass
        return jsonify({"success": False, "error": "Failed to generate spec pack. Credits refunded."}), 500
