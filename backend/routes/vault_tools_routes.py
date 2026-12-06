"""
vault_tools_routes.py — AI-powered SaaS Vault Tools:
1. Senior Dev Portfolio Generator (/api/tools/dev-portfolio/generate)
2. B2B Lead Magnet Whitepaper Generator (/api/tools/lead-magnet/generate)
3. Notion Workspace Generator (/api/tools/notion-workspace/generate)
"""
import html
import json
import requests
from flask import Blueprint, request, jsonify, g
from firebase_admin import firestore
from routes.auth import require_auth
from extensions import limiter
from utils.credits import deduct_credits_tx, refund_credits_tx
from utils.gemini_client import generate_text, strip_code_fences

vault_tools_bp = Blueprint("vault_tools", __name__)


def _get_db():
    try:
        return firestore.client()
    except Exception:
        return None


def _fetch_github_context(username: str) -> dict:
    if not username:
        return {}
    clean_user = username.strip().lstrip("@")
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "SaasVault-PortfolioGen"}
    profile_data = {}
    try:
        u_res = requests.get(f"https://api.github.com/users/{clean_user}", headers=headers, timeout=5)
        if u_res.status_code == 200:
            u = u_res.json()
            profile_data["profile"] = {
                "name": u.get("name") or clean_user,
                "bio": u.get("bio") or "",
                "location": u.get("location") or "",
                "followers": u.get("followers", 0),
                "public_repos": u.get("public_repos", 0),
                "avatar_url": u.get("avatar_url") or "",
                "blog": u.get("blog") or "",
            }
        r_res = requests.get(
            f"https://api.github.com/users/{clean_user}/repos?sort=stars&per_page=10",
            headers=headers,
            timeout=5,
        )
        if r_res.status_code == 200:
            repos = [
                {
                    "name": r.get("name"),
                    "description": r.get("description") or "",
                    "language": r.get("language") or "",
                    "stars": r.get("stargazers_count", 0),
                    "url": r.get("html_url"),
                }
                for r in r_res.json()
                if not r.get("fork")
            ][:6]
            profile_data["repos"] = repos
    except Exception as gh_err:
        print(f"[WARN] GitHub fetch skipped for {clean_user}: {gh_err}")
    return profile_data


def _build_portfolio_html(portfolio: dict, theme: str = "midnight") -> str:
    palettes = {
        "midnight": {"bg": "#020617", "card": "#0f172a", "accent": "#2dd4bf", "text": "#f8fafc", "muted": "#94a3b8"},
        "emerald": {"bg": "#042f2e", "card": "#0f3d3e", "accent": "#34d399", "text": "#ecfdf5", "muted": "#a7f3d0"},
        "minimal": {"bg": "#f8fafc", "card": "#ffffff", "accent": "#0f172a", "text": "#0f172a", "muted": "#475569"},
    }
    p = palettes.get(theme, palettes["midnight"])
    esc = html.escape

    skills_html = "".join(
        f'<span class="px-3 py-1 rounded-full text-xs font-semibold border border-white/10" style="background:{p["card"]};color:{p["accent"]}">{esc(str(s))}</span>'
        for s in (portfolio.get("skills") or [])
    )
    projects_html = "".join(
        f'''<div class="p-6 rounded-2xl border border-white/10" style="background:{p["card"]}">
            <h3 class="text-lg font-bold mb-2">{esc(str(proj.get("name", "")))}</h3>
            <p class="text-sm mb-3" style="color:{p["muted"]}">{esc(str(proj.get("description", "")))}</p>
            <div class="text-xs font-semibold" style="color:{p["accent"]}">{esc(str(proj.get("impact", "")))}</div>
        </div>'''
        for proj in (portfolio.get("projects") or [])
    )
    exp_html = "".join(
        f'''<div class="p-5 rounded-xl border border-white/10" style="background:{p["card"]}">
            <div class="flex justify-between flex-wrap gap-2 mb-1">
                <strong class="font-bold">{esc(str(ex.get("role", "")))} · {esc(str(ex.get("company", "")))}</strong>
                <span class="text-xs" style="color:{p["accent"]}">{esc(str(ex.get("period", "")))}</span>
            </div>
            <p class="text-sm" style="color:{p["muted"]}">{esc(str(ex.get("summary", "")))}</p>
        </div>'''
        for ex in (portfolio.get("experience") or [])
    )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(str(portfolio.get("name", "Developer")))} — Portfolio</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body style="background:{p["bg"]};color:{p["text"]}" class="min-h-screen font-sans antialiased px-6 py-16">
  <main class="max-w-4xl mx-auto space-y-14">
    <header class="space-y-4">
      <p class="text-xs font-bold uppercase tracking-widest" style="color:{p["accent"]}">Senior Software Engineer</p>
      <h1 class="text-5xl font-black tracking-tight">{esc(str(portfolio.get("name", "")))}</h1>
      <p class="text-xl font-medium" style="color:{p["muted"]}">{esc(str(portfolio.get("headline", "")))}</p>
      <p class="text-base leading-relaxed max-w-2xl" style="color:{p["muted"]}">{esc(str(portfolio.get("about", "")))}</p>
      <div class="flex flex-wrap gap-2 pt-2">{skills_html}</div>
    </header>
    <section class="space-y-4">
      <h2 class="text-2xl font-bold">Featured Projects</h2>
      <div class="grid md:grid-cols-2 gap-5">{projects_html}</div>
    </section>
    <section class="space-y-4">
      <h2 class="text-2xl font-bold">Experience</h2>
      <div class="space-y-4">{exp_html}</div>
    </section>
    <footer class="pt-8 border-t border-white/10 text-sm" style="color:{p["muted"]}">
      {esc(str(portfolio.get("contact", "")))}
    </footer>
  </main>
</body>
</html>"""


@vault_tools_bp.route("/dev-portfolio/generate", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def generate_dev_portfolio():
    uid = g.user_id
    user_email = g.get("user_email", "").lower()
    data = request.get_json(silent=True) or {}

    github_username = (data.get("github_username") or "").strip()[:80]
    role = (data.get("role") or "Senior Full-Stack Engineer").strip()[:120]
    bio = (data.get("bio") or "").strip()[:2000]
    skills = (data.get("skills") or "").strip()[:500]
    theme = (data.get("theme") or "midnight").strip().lower()
    if theme not in ("midnight", "emerald", "minimal"):
        theme = "midnight"

    if not github_username and len(bio) < 10:
        return jsonify({"success": False, "error": "Please enter a GitHub username or a short bio."}), 400

    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    cost = 15
    ok, is_admin = deduct_credits_tx(db, uid, user_email, cost)
    if not ok:
        return jsonify({"success": False, "error": "Insufficient Vault Credits (Requires 15). Please upgrade."}), 402

    gh_context = _fetch_github_context(github_username)
    prompt = f"""
Create a senior-level software developer portfolio JSON from these inputs:
- GitHub Username: {github_username or 'Not provided'}
- Target Role: {role}
- Bio / Notes: {bio or 'Not provided'}
- Skills: {skills or 'Infer from repos/role'}
- Live GitHub Data: {json.dumps(gh_context)}

Return ONLY valid JSON with this exact schema:
{{
  "name": "Developer Name",
  "headline": "Sharp 1-line positioning statement",
  "about": "2-3 sentence executive engineering bio",
  "skills": ["Skill 1", "Skill 2", "... up to 10"],
  "projects": [
    {{"name": "Project Name", "description": "What it does and tech used", "impact": "Quantified outcome or stars", "tech": ["TS", "React"], "url": "https://github.com/..."}}
  ],
  "experience": [
    {{"role": "Role", "company": "Company", "period": "2022 - Present", "summary": "Key architecture/scale impact"}}
  ],
  "contact": "Open for senior roles & advisory — email or GitHub handle"
}}
"""
    try:
        raw = generate_text(contents=prompt, temperature=0.4, response_mime_type="application/json")
        portfolio = json.loads(strip_code_fences(raw))
        html_code = _build_portfolio_html(portfolio, theme)
        return jsonify({
            "success": True,
            "portfolio": portfolio,
            "html_code": html_code,
            "credits_deducted": 0 if is_admin else cost,
        })
    except Exception as e:
        print(f"[ERROR] Dev Portfolio generation failed: {e}")
        try:
            refund_credits_tx(db, uid, user_email, cost)
        except Exception:
            pass
        return jsonify({"success": False, "error": "Failed to generate portfolio. Credits refunded."}), 500


@vault_tools_bp.route("/lead-magnet/generate", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def generate_lead_magnet():
    uid = g.user_id
    user_email = g.get("user_email", "").lower()
    data = request.get_json(silent=True) or {}

    product_name = (data.get("product_name") or "").strip()[:120]
    target_audience = (data.get("target_audience") or "").strip()[:200]
    topic = (data.get("topic") or "").strip()[:500]
    cta = (data.get("cta") or "Book a 15-min Strategy Demo").strip()[:200]
    tone = (data.get("tone") or "Executive & Data-Driven").strip()[:80]

    if len(product_name) < 2 or len(topic) < 5:
        return jsonify({"success": False, "error": "Please provide product name and whitepaper topic."}), 400

    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    cost = 20
    ok, is_admin = deduct_credits_tx(db, uid, user_email, cost)
    if not ok:
        return jsonify({"success": False, "error": "Insufficient Vault Credits (Requires 20). Please upgrade."}), 402

    prompt = f"""
You are a B2B SaaS growth marketer and technical writer. Create a comprehensive, high-converting 6-chapter B2B Lead Magnet Whitepaper.
- Product / Brand: {product_name}
- Target Audience: {target_audience or 'B2B SaaS Founders & VPs'}
- Whitepaper Topic: {topic}
- Desired Tone: {tone}
- Call-To-Action: {cta}

Return ONLY valid JSON:
{{
  "title": "Compelling Whitepaper Title",
  "subtitle": "Value-driven subtitle",
  "executive_summary": "2-paragraph executive overview with concrete insights",
  "chapters": [
    {{
      "number": 1,
      "title": "Chapter Title",
      "key_takeaway": "1-sentence highlight",
      "body": "Detailed, authoritative 2-paragraph analysis",
      "bullets": ["Actionable point 1", "Actionable point 2", "Actionable point 3"]
    }}
  ],
  "action_checklist": ["Checklist item 1", "Checklist item 2", "Checklist item 3", "Checklist item 4", "Checklist item 5"],
  "cta_section": {{"headline": "Ready to act?", "description": "Short conversion pitch", "button_text": "{cta}"}}
}}
Include EXACTLY 6 chapters.
"""
    try:
        raw = generate_text(contents=prompt, temperature=0.5, response_mime_type="application/json")
        wp = json.loads(strip_code_fences(raw))

        md_lines = [f"# {wp.get('title', '')}", f"*{wp.get('subtitle', '')}*", "", "## Executive Summary", wp.get("executive_summary", ""), ""]
        for ch in wp.get("chapters") or []:
            md_lines.append(f"## Chapter {ch.get('number', '')}: {ch.get('title', '')}")
            md_lines.append(f"> **Key Takeaway:** {ch.get('key_takeaway', '')}")
            md_lines.append("")
            md_lines.append(ch.get("body", ""))
            md_lines.append("")
            for b in ch.get("bullets") or []:
                md_lines.append(f"- {b}")
            md_lines.append("")
        md_lines.append("## Action Checklist")
        for item in wp.get("action_checklist") or []:
            md_lines.append(f"- [ ] {item}")
        cta_sec = wp.get("cta_section") or {}
        md_lines.extend(["", f"## {cta_sec.get('headline', 'Next Steps')}", cta_sec.get("description", ""), f"**{cta_sec.get('button_text', cta)}**"])
        markdown = "\n".join(md_lines)

        esc = html.escape
        chapters_html = "".join(
            f'''<section style="margin-bottom:28px;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
                <h2 style="margin:0 0 8px 0;color:#0f172a;">Chapter {esc(str(c.get("number","")))}: {esc(str(c.get("title","")))}</h2>
                <p style="background:#f0fdfa;border-left:4px solid #0d9488;padding:10px 14px;font-weight:600;color:#115e59;">{esc(str(c.get("key_takeaway","")))}</p>
                <p style="line-height:1.7;color:#334155;">{esc(str(c.get("body","")))}</p>
                <ul>{"".join(f"<li>{esc(str(b))}</li>" for b in (c.get("bullets") or []))}</ul>
            </section>'''
            for c in (wp.get("chapters") or [])
        )
        html_code = f"""<!doctype html><html><head><meta charset="utf-8"><title>{esc(str(wp.get("title","Whitepaper")))}</title></head>
<body style="font-family:Inter,Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 24px;color:#0f172a;">
  <h1 style="font-size:36px;margin-bottom:8px;">{esc(str(wp.get("title","")))}</h1>
  <p style="font-size:18px;color:#475569;margin-bottom:28px;">{esc(str(wp.get("subtitle","")))}</p>
  <div style="background:#0f172a;color:#f8fafc;padding:24px;border-radius:14px;margin-bottom:32px;">
    <h2 style="margin-top:0;color:#2dd4bf;">Executive Summary</h2>
    <p style="line-height:1.7;">{esc(str(wp.get("executive_summary","")))}</p>
  </div>
  {chapters_html}
</body></html>"""

        return jsonify({
            "success": True,
            "whitepaper": wp,
            "markdown": markdown,
            "html_code": html_code,
            "credits_deducted": 0 if is_admin else cost,
        })
    except Exception as e:
        print(f"[ERROR] Lead magnet generation failed: {e}")
        try:
            refund_credits_tx(db, uid, user_email, cost)
        except Exception:
            pass
        return jsonify({"success": False, "error": "Failed to generate whitepaper. Credits refunded."}), 500


@vault_tools_bp.route("/notion-workspace/generate", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def generate_notion_workspace():
    uid = g.user_id
    user_email = g.get("user_email", "").lower()
    data = request.get_json(silent=True) or {}

    company_name = (data.get("company_name") or "").strip()[:120]
    industry = (data.get("industry") or "B2B SaaS").strip()[:120]
    team_size = (data.get("team_size") or "5-20").strip()[:40]
    goals = (data.get("goals") or "").strip()[:1500]

    if len(company_name) < 2:
        return jsonify({"success": False, "error": "Please enter your company or workspace name."}), 400

    db = _get_db()
    if not db:
        return jsonify({"success": False, "error": "Database not connected."}), 500

    cost = 15
    ok, is_admin = deduct_credits_tx(db, uid, user_email, cost)
    if not ok:
        return jsonify({"success": False, "error": "Insufficient Vault Credits (Requires 15). Please upgrade."}), 402

    prompt = f"""
Design an operational, Notion-import-ready company workspace blueprint:
- Company Name: {company_name}
- Industry: {industry}
- Team Size: {team_size}
- Key Goals / Workflows: {goals or 'Product roadmap, sprint tracking, CRM, onboarding SOPs, OKRs'}

Return ONLY valid JSON:
{{
  "workspace_name": "{company_name} Operating System",
  "overview": "2-sentence overview of how the workspace is structured",
  "pages": [
    {{
      "icon": "🚀",
      "title": "Page Title",
      "category": "Product | Ops | GTM | People",
      "description": "Purpose of this page",
      "markdown_content": "Rich Notion-ready Markdown with headings, callouts, and checklists"
    }}
  ],
  "databases": [
    {{
      "name": "Database Name (e.g. Product Roadmap)",
      "purpose": "What it tracks",
      "properties": [{{"name": "Status", "type": "Select"}}, {{"name": "Owner", "type": "Person"}}],
      "sample_rows": [{{"Title": "Example row", "Status": "In Progress", "Priority": "P0"}}]
    }}
  ],
  "onboarding_sops": ["Day 1 SOP", "Week 1 SOP", "Month 1 SOP"]
}}
Include 5 pages and 3 databases.
"""
    try:
        raw = generate_text(contents=prompt, temperature=0.4, response_mime_type="application/json")
        ws = json.loads(strip_code_fences(raw))

        md_parts = [f"# {ws.get('workspace_name', company_name)}", "", ws.get("overview", ""), ""]
        for page in ws.get("pages") or []:
            md_parts.append(f"## {page.get('icon', '📄')} {page.get('title', '')} ({page.get('category', '')})")
            md_parts.append(page.get("markdown_content", ""))
            md_parts.append("")
        for db_item in ws.get("databases") or []:
            md_parts.append(f"### 🗂️ Database: {db_item.get('name', '')}")
            md_parts.append(db_item.get("purpose", ""))
            props = ", ".join(f"{pr.get('name')} ({pr.get('type')})" for pr in (db_item.get("properties") or []))
            md_parts.append(f"**Properties:** {props}")
            md_parts.append("")

        return jsonify({
            "success": True,
            "workspace": ws,
            "combined_markdown": "\n".join(md_parts),
            "credits_deducted": 0 if is_admin else cost,
        })
    except Exception as e:
        print(f"[ERROR] Notion workspace generation failed: {e}")
        try:
            refund_credits_tx(db, uid, user_email, cost)
        except Exception:
            pass
        return jsonify({"success": False, "error": "Failed to generate Notion workspace. Credits refunded."}), 500
