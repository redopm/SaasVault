"""
vault_tools_routes.py — AI-powered SaaS Vault Tools:
1. Senior Dev Portfolio Generator (/api/tools/dev-portfolio/generate)
2. B2B Lead Magnet Whitepaper Generator (/api/tools/lead-magnet/generate)
3. Notion Workspace Generator (/api/tools/notion-workspace/generate)
"""
import csv
import html
import io
import json
import re
import zipfile
import requests
from flask import Blueprint, request, jsonify, g, send_file
from firebase_admin import firestore
from routes.auth import require_auth
from extensions import limiter
from utils.credits import deduct_credits_tx, refund_credits_tx
from utils.gemini_client import generate_text, strip_code_fences
from utils.security import validate_github_username, sanitize_csv_cell

vault_tools_bp = Blueprint("vault_tools", __name__)


def _get_db():
    try:
        return firestore.client()
    except Exception:
        return None


def _fetch_github_context(username: str) -> dict:
    clean_user = validate_github_username(username)
    if not clean_user:
        return {}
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


def _build_portfolio_html(portfolio: dict, theme: str = "midnight", github_profile: dict | None = None) -> str:
    palettes = {
        "midnight": {"bg": "#020617", "card": "#0f172a", "accent": "#2dd4bf", "text": "#f8fafc", "muted": "#94a3b8"},
        "emerald": {"bg": "#042f2e", "card": "#0f3d3e", "accent": "#34d399", "text": "#ecfdf5", "muted": "#a7f3d0"},
        "minimal": {"bg": "#f8fafc", "card": "#ffffff", "accent": "#0f172a", "text": "#0f172a", "muted": "#475569"},
    }
    p = palettes.get(theme, palettes["midnight"])
    esc = html.escape
    gh = github_profile or {}
    avatar_url = str(gh.get("avatar_url") or portfolio.get("avatar_url") or "").strip()
    followers = gh.get("followers")
    repos_count = gh.get("public_repos")

    avatar_block = (
        f'<img src="{esc(avatar_url)}" alt="{esc(str(portfolio.get("name", "Developer")))}" '
        f'class="w-20 h-20 rounded-2xl object-cover border-2" style="border-color:{p["accent"]}" />'
        if avatar_url.startswith("http")
        else ""
    )
    gh_stats_badge = (
        f'<span class="px-3 py-1 rounded-full text-xs font-semibold border border-white/10" style="background:{p["card"]};color:{p["muted"]}">'
        f'GitHub: {int(repos_count or 0)} repos · {int(followers or 0)} followers</span>'
        if gh
        else ""
    )

    skills_html = "".join(
        f'<span class="px-3 py-1 rounded-full text-xs font-semibold border border-white/10" style="background:{p["card"]};color:{p["accent"]}">{esc(str(s))}</span>'
        for s in (portfolio.get("skills") or [])
    )

    proj_cards = []
    for proj in (portfolio.get("projects") or []):
        tech_badges = "".join(
            f'<span class="px-2 py-0.5 rounded text-[11px] font-medium border border-white/10" style="color:{p["muted"]}">{esc(str(t))}</span>'
            for t in (proj.get("tech") or [])
        )
        proj_url = str(proj.get("url") or "").strip()
        link_html = (
            f'<a href="{esc(proj_url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold underline" style="color:{p["accent"]}">View Repo &rarr;</a>'
            if proj_url.startswith("http")
            else ""
        )
        proj_cards.append(
            f'''<div class="p-6 rounded-2xl border border-white/10 flex flex-col justify-between gap-3" style="background:{p["card"]}">
            <div>
              <h3 class="text-lg font-bold mb-2">{esc(str(proj.get("name", "")))}</h3>
              <p class="text-sm mb-3" style="color:{p["muted"]}">{esc(str(proj.get("description", "")))}</p>
              <div class="flex flex-wrap gap-1.5 mb-2">{tech_badges}</div>
            </div>
            <div class="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span class="text-xs font-semibold" style="color:{p["accent"]}">{esc(str(proj.get("impact", "")))}</span>
              {link_html}
            </div>
        </div>'''
        )
    projects_html = "".join(proj_cards)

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
<body style="background:{p["bg"]};color:{p["text"]}" class="min-h-screen font-sans antialiased">
  <nav class="sticky top-0 z-20 backdrop-blur-md border-b border-white/10 px-6 py-3" style="background:{p["bg"]}cc">
    <div class="max-w-4xl mx-auto flex items-center justify-between text-xs font-bold">
      <span style="color:{p["accent"]}">{esc(str(portfolio.get("name", "Developer")))}</span>
      <div class="flex gap-5" style="color:{p["muted"]}">
        <a href="#projects">Projects</a>
        <a href="#experience">Experience</a>
        <a href="#contact">Contact</a>
      </div>
    </div>
  </nav>
  <main class="max-w-4xl mx-auto space-y-14 px-6 py-14">
    <header class="space-y-4">
      <div class="flex items-center gap-5 flex-wrap">
        {avatar_block}
        <div>
          <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color:{p["accent"]}">Senior Software Engineer</p>
          <h1 class="text-5xl font-black tracking-tight">{esc(str(portfolio.get("name", "")))}</h1>
        </div>
      </div>
      <p class="text-xl font-medium" style="color:{p["muted"]}">{esc(str(portfolio.get("headline", "")))}</p>
      <p class="text-base leading-relaxed max-w-2xl" style="color:{p["muted"]}">{esc(str(portfolio.get("about", "")))}</p>
      <div class="flex flex-wrap gap-2 pt-2">{gh_stats_badge}{skills_html}</div>
    </header>
    <section id="projects" class="space-y-4">
      <h2 class="text-2xl font-bold">Featured Projects</h2>
      <div class="grid md:grid-cols-2 gap-5">{projects_html}</div>
    </section>
    <section id="experience" class="space-y-4">
      <h2 class="text-2xl font-bold">Experience</h2>
      <div class="space-y-4">{exp_html}</div>
    </section>
    <footer id="contact" class="pt-8 border-t border-white/10 text-sm" style="color:{p["muted"]}">
      {esc(str(portfolio.get("contact", "")))}
    </footer>
  </main>
</body>
</html>"""


def _build_ats_resume_html(portfolio: dict) -> str:
    esc = html.escape
    skills_line = ", ".join(esc(str(s)) for s in (portfolio.get("skills") or []))
    projects_block = "".join(
        f'''<div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;">
            <span>{esc(str(p.get("name", "")))}</span>
            <span style="color:#475569;font-weight:600;">{esc(str(p.get("impact", "")))}</span>
          </div>
          <p style="margin:2px 0 0 0;font-size:12px;color:#1e293b;">{esc(str(p.get("description", "")))}</p>
        </div>'''
        for p in (portfolio.get("projects") or [])
    )
    exp_block = "".join(
        f'''<div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px;">
            <span>{esc(str(e.get("role", "")))} — {esc(str(e.get("company", "")))}</span>
            <span style="color:#475569;font-weight:600;">{esc(str(e.get("period", "")))}</span>
          </div>
          <p style="margin:2px 0 0 0;font-size:12px;color:#1e293b;">{esc(str(e.get("summary", "")))}</p>
        </div>'''
        for e in (portfolio.get("experience") or [])
    )
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>{esc(str(portfolio.get("name", "Resume")))} — ATS Resume</title>
  <style>
    @page {{ margin: 0.6in; }}
    body {{ font-family: Arial, Helvetica, sans-serif; color: #0f172a; max-width: 780px; margin: 24px auto; padding: 0 20px; line-height: 1.45; }}
    h1 {{ font-size: 24px; margin: 0 0 4px 0; }}
    h2 {{ font-size: 12px; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1.5px solid #0f172a; padding-bottom: 3px; margin: 16px 0 8px 0; }}
  </style>
</head>
<body>
  <header>
    <h1>{esc(str(portfolio.get("name", "")))}</h1>
    <div style="font-size:13px;font-weight:600;color:#334155;">{esc(str(portfolio.get("headline", "")))}</div>
    <div style="font-size:12px;color:#475569;margin-top:4px;">{esc(str(portfolio.get("contact", "")))}</div>
  </header>
  <h2>Summary</h2>
  <p style="font-size:12px;margin:0;">{esc(str(portfolio.get("about", "")))}</p>
  <h2>Technical Skills</h2>
  <p style="font-size:12px;margin:0;">{skills_line}</p>
  <h2>Experience</h2>
  {exp_block}
  <h2>Selected Engineering Projects</h2>
  {projects_block}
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
        html_code = _build_portfolio_html(portfolio, theme, github_profile=gh_context.get("profile"))
        resume_html = _build_ats_resume_html(portfolio)
        return jsonify({
            "success": True,
            "portfolio": portfolio,
            "html_code": html_code,
            "resume_html": resume_html,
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
    allowed_colors = {"#0d9488", "#2563eb", "#7c3aed", "#e11d48", "#d97706"}
    accent_color = (data.get("accent_color") or "#0d9488").strip().lower()
    if accent_color not in allowed_colors:
        accent_color = "#0d9488"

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
  "cta_section": {{"headline": "Ready to act?", "description": "Short conversion pitch", "button_text": "{cta}"}},
  "linkedin_carousel": [
    {{"slide": 1, "headline": "Hook headline", "body": "Punchy stat or problem"}},
    {{"slide": 2, "headline": "Core insight", "body": "2-sentence breakdown"}},
    {{"slide": 3, "headline": "Framework step", "body": "Actionable tactic"}},
    {{"slide": 4, "headline": "Case proof", "body": "Before vs After impact"}},
    {{"slide": 5, "headline": "Get the full guide", "body": "{cta}"}}
  ]
}}
Include EXACTLY 6 chapters and 5 LinkedIn carousel slides.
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
        toc_rows = "".join(
            f'<li style="padding:6px 0;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;">'
            f'<span><strong>Chapter {esc(str(c.get("number","")))}:</strong> {esc(str(c.get("title","")))}</span>'
            f'<span style="color:{accent_color};font-weight:700;">p.{idx+2}</span></li>'
            for idx, c in enumerate(wp.get("chapters") or [])
        )
        chapters_html = "".join(
            f'''<section style="margin-bottom:28px;padding:24px;border:1px solid #e2e8f0;border-radius:14px;page-break-inside:avoid;">
                <p style="margin:0 0 4px 0;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:{accent_color};">Chapter {esc(str(c.get("number","")))}</p>
                <h2 style="margin:0 0 12px 0;color:#0f172a;font-size:22px;">{esc(str(c.get("title","")))}</h2>
                <p style="background:{accent_color}14;border-left:4px solid {accent_color};padding:12px 14px;font-weight:600;color:#0f172a;">{esc(str(c.get("key_takeaway","")))}</p>
                <p style="line-height:1.7;color:#334155;">{esc(str(c.get("body","")))}</p>
                <ul style="color:#334155;line-height:1.6;">{"".join(f"<li>{esc(str(b))}</li>" for b in (c.get("bullets") or []))}</ul>
            </section>'''
            for c in (wp.get("chapters") or [])
        )
        html_code = f"""<!doctype html><html><head><meta charset="utf-8"><title>{esc(str(wp.get("title","Whitepaper")))}</title>
<style>@media print {{ .cover {{ page-break-after: always; }} }}</style></head>
<body style="font-family:Inter,Arial,sans-serif;max-width:820px;margin:0 auto;padding:28px 24px;color:#0f172a;">
  <div class="cover" style="background:linear-gradient(135deg,#020617 0%,#0f172a 100%);color:#f8fafc;padding:48px 40px;border-radius:20px;border-top:6px solid {accent_color};margin-bottom:36px;">
    <p style="margin:0 0 14px 0;font-size:12px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:{accent_color};">{esc(product_name)} · B2B Executive Report</p>
    <h1 style="font-size:38px;line-height:1.15;margin:0 0 14px 0;">{esc(str(wp.get("title","")))}</h1>
    <p style="font-size:18px;color:#cbd5e1;margin:0 0 28px 0;">{esc(str(wp.get("subtitle","")))}</p>
    <p style="font-size:12px;color:#94a3b8;margin:0;">Prepared for {esc(target_audience or "SaaS Decision Makers")}</p>
  </div>
  <div style="background:#f8fafc;padding:24px;border-radius:14px;border:1px solid #e2e8f0;margin-bottom:28px;">
    <h2 style="margin-top:0;font-size:16px;text-transform:uppercase;letter-spacing:1px;color:{accent_color};">Table of Contents</h2>
    <ul style="list-style:none;padding:0;margin:0;">{toc_rows}</ul>
  </div>
  <div style="background:#0f172a;color:#f8fafc;padding:24px;border-radius:14px;margin-bottom:32px;">
    <h2 style="margin-top:0;color:{accent_color};">Executive Summary</h2>
    <p style="line-height:1.7;color:#e2e8f0;">{esc(str(wp.get("executive_summary","")))}</p>
  </div>
  {chapters_html}
</body></html>"""

        return jsonify({
            "success": True,
            "whitepaper": wp,
            "markdown": markdown,
            "html_code": html_code,
            "linkedin_carousel": wp.get("linkedin_carousel") or [],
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


@vault_tools_bp.route("/notion-workspace/export-zip", methods=["POST"])
@limiter.limit("30 per hour")
def export_notion_zip():
    """Package Notion pages (*.md) + databases (*.csv) into an import-ready ZIP archive."""
    data = request.get_json(silent=True) or {}
    ws = data.get("workspace")
    if not isinstance(ws, dict):
        return jsonify({"success": False, "error": "Missing workspace object."}), 400

    ws_name = str(ws.get("workspace_name") or "Notion Workspace")
    slug = re.sub(r"[^a-z0-9]+", "-", ws_name.lower()).strip("-") or "notion-workspace"
    buf = io.BytesIO()

    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        readme = (
            f"# {ws_name}\n\n{ws.get('overview', '')}\n\n"
            "## How to Import Into Notion in 30 Seconds\n"
            "1. Unzip this folder on your computer.\n"
            "2. Open Notion -> Settings & Members -> Import -> Markdown & CSV.\n"
            "3. Upload the `.md` files in `pages/` and `.csv` tables in `databases/` to build live linked pages & databases.\n"
        )
        zf.writestr("00_README_Notion_Import.md", readme)

        for idx, page in enumerate((ws.get("pages") or [])[:30], start=1):
            p_title = str(page.get("title") or f"Page_{idx}")
            p_slug = re.sub(r"[^a-z0-9]+", "_", p_title.lower()).strip("_") or f"page_{idx}"
            md_content = str(page.get("markdown_content", "") or "")[:25000]
            md_body = f"# {page.get('icon', '')} {p_title}\n\n{md_content}\n"
            zf.writestr(f"pages/{idx:02d}_{p_slug}.md", md_body)

        for idx, db_item in enumerate((ws.get("databases") or [])[:20], start=1):
            db_name = str(db_item.get("name") or f"Database_{idx}")
            db_slug = re.sub(r"[^a-z0-9]+", "_", db_name.lower()).strip("_") or f"db_{idx}"
            props = [str(p.get("name") or "").strip() for p in (db_item.get("properties") or []) if p.get("name")]
            sample_rows = (db_item.get("sample_rows") or [])[:200]
            row_keys = []
            for r in sample_rows:
                if isinstance(r, dict):
                    for k in r.keys():
                        if k not in row_keys:
                            row_keys.append(k)
            headers = row_keys or (["Name"] + props if "Name" not in props else props) or ["Name", "Status", "Priority"]

            csv_buf = io.StringIO()
            writer = csv.writer(csv_buf)
            writer.writerow([sanitize_csv_cell(h) for h in headers])
            for r in sample_rows:
                if isinstance(r, dict):
                    writer.writerow([sanitize_csv_cell(r.get(h, "")) for h in headers])
            if not sample_rows:
                writer.writerow([sanitize_csv_cell(f"Sample {db_name} item")] + [""] * (len(headers) - 1))
            zf.writestr(f"databases/{idx:02d}_{db_slug}.csv", csv_buf.getvalue())

    buf.seek(0)
    return send_file(
        buf,
        mimetype="application/zip",
        as_attachment=True,
        download_name=f"{slug}-notion-import.zip",
    )
