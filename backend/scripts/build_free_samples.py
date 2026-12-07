"""
build_free_samples.py — Generates zero-login free downloadable sample artifacts
into frontend/public/samples/ so prospective buyers can inspect real quality:
  1. TraceFlow_YC_Seed_Deck.pptx (12-slide YC Seed Standard PowerPoint)
  2. SaasVault_Free_Starter_Sample.zip (5 real developer/automation starter files)
"""
import json
import os
import sys
import zipfile

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT_DIR = os.path.dirname(BACKEND_DIR)
SAMPLES_DIR = os.path.join(ROOT_DIR, "frontend", "public", "samples")

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from pptx import Presentation
from utils.pptx_generator import generate_pptx


TRACEFLOW_DECK = {
    "slides": [
        {
            "type": "title",
            "companyName": "TraceFlow",
            "tagline": "Autonomous Cloud & GPU Cost Autopilot for AI-First Startups.",
            "tag": "YC SEED FRAMEWORK · AI INFRASTRUCTURE",
        },
        {
            "type": "split",
            "tag": "THE PROBLEM",
            "title": "38% of Cloud & GPU Spend Is Pure Waste",
            "content": "Growing AI & SaaS startups over-provision GPUs, leave staging clusters idle 16 hrs/day, and lack automated Kubernetes rightsizing.",
            "items": [
                "$380K+/yr burned on idle cloud & GPU instances per 50-person SaaS team",
                "14+ hours/week of senior DevOps time wasted debugging billing spikes",
                "Passive visibility tools (CloudHealth, Kubecost) only alert—they never fix",
            ],
            "imageUrl": "",
        },
        {
            "type": "split",
            "tag": "THE SOLUTION",
            "title": "Cut Cloud Spend 34% in 12 Minutes",
            "content": "TraceFlow installs a read-only eBPF + IAM autopilot that safely hibernates idle clusters, consolidates spot GPUs, and auto-opens Terraform PRs.",
            "items": [
                "12-minute zero-downtime onboarding via IAM role + Terraform PRs",
                "34% median cloud bill reduction verified across 22 production workspaces",
                "Rollback-safe guardrails with Slack approval before every production change",
                "SOC 2 Type II ready — never touches customer PII or payload data",
            ],
            "imageUrl": "",
        },
        {
            "type": "list",
            "tag": "WHY NOW",
            "title": "Why 2025-2026 Is the Inflection Window",
            "items": [
                "Inference + vector DB workloads pushed average SaaS COGS up 19% in 2024-2025",
                "Boardrooms & Series A VCs now mandate >78% software gross margins before funding",
                "eBPF kernel telemetry matured in Linux 6.x — zero sidecar CPU overhead",
                "Infrastructure-as-Code adoption crossed 84%, enabling automated PR remediation",
            ],
        },
        {
            "type": "metrics",
            "tag": "TRACTION",
            "title": "$48K MRR · Growing 26% MoM",
            "content": "22 paying engineering teams converted from free 7-day savings audit. 0 churned logos in 8 months.",
            "metrics": [
                {"label": "MRR", "value": "$48K", "desc": "+26% MoM organic"},
                {"label": "Net Retention", "value": "118%", "desc": "Usage expansion"},
                {"label": "CAC Payback", "value": "4.1 mo", "desc": "PLG audit funnel"},
                {"label": "Paid Teams", "value": "22", "desc": "Avg ACV $26.2K"},
            ],
        },
        {
            "type": "chart",
            "tag": "GROWTH",
            "title": "3.2x MRR Expansion in 6 Months ($K)",
            "content": "Driven 100% by GitHub/CLI Savings Audit self-serve signups and founder referrals.",
            "chartType": "line",
            "data": [
                {"label": "M1", "value": 15},
                {"label": "M2", "value": 19},
                {"label": "M3", "value": 24},
                {"label": "M4", "value": 30},
                {"label": "M5", "value": 38},
                {"label": "M6", "value": 48},
            ],
        },
        {
            "type": "list",
            "tag": "HOW IT WORKS",
            "title": "From IAM Connect to Verified Savings",
            "items": [
                "Step 1: Connect read-only AWS/GCP IAM role — instant waste audit in 90 seconds",
                "Step 2: TraceFlow simulates pod bin-packing & GPU spot migration risk-free",
                "Step 3: One-click Slack approval merges automated Terraform & K8s PRs",
                "Step 4: Live FinOps ledger certifies monthly dollar savings directly in Slack",
            ],
        },
        {
            "type": "metrics",
            "tag": "BUSINESS MODEL",
            "title": "Platform Base + % of Verified Savings",
            "content": "Risk-free ROI: customers earn 4x-8x their TraceFlow subscription in net cloud savings within Month 1.",
            "metrics": [
                {"label": "Growth Tier", "value": "$1.5K/mo", "desc": "Up to $50K/mo spend"},
                {"label": "Scale Tier", "value": "$3.5K/mo", "desc": "Up to $200K/mo + GPU"},
                {"label": "Gross Margin", "value": "84%", "desc": "Low eBPF infra cost"},
                {"label": "LTV : CAC", "value": "11 : 1", "desc": "$5.8K blended CAC"},
            ],
        },
        {
            "type": "chart",
            "tag": "BOTTOM-UP MARKET",
            "title": "$14.9B Bottom-Up Market (Accounts x ACV)",
            "content": "Beachhead: 25,000 VC-backed AI & SaaS startups x $26K ACV = $650M immediate ICP.",
            "chartType": "horizontalBar",
            "data": [
                {"label": "Beachhead (25K x $26K) $B", "value": 0.65},
                {"label": "Mid-Market (90K x $32K) $B", "value": 2.88},
                {"label": "Enterprise (190K x $60K) $B", "value": 11.4},
            ],
        },
        {
            "type": "chart",
            "tag": "COMPETITIVE LANDSCAPE",
            "title": "Execution Beats Passive Dashboards",
            "content": "Automated savings captured in first 30 days (normalized 0-100 pilot benchmark).",
            "chartType": "bar",
            "data": [
                {"label": "TraceFlow", "value": 94},
                {"label": "Cast.ai", "value": 68},
                {"label": "Kubecost", "value": 41},
                {"label": "AWS Cost Exp.", "value": 22},
            ],
        },
        {
            "type": "list",
            "tag": "THE TEAM",
            "title": "Infra Engineers Who Built This at Scale",
            "items": [
                "Rohan Verma · CEO — Former Staff Infra Eng at Razorpay; managed $14M/yr K8s + ML spend",
                "Elena Rostova · CTO — Ex-Datadog distributed tracing core; 4.2K-star eBPF profiler",
                "Shipped TraceFlow v1 to 22 paid engineering orgs in 8 months with zero outside capital",
                "Full technical founder-market fit — 100% core IP engineered in-house",
            ],
        },
        {
            "type": "list",
            "tag": "THE ASK",
            "title": "Raising $1.5M Seed (Post-Money SAFE)",
            "items": [
                "55% Engineering — multi-cloud Azure/GCP & automated GPU spot orchestration",
                "30% Go-To-Market — developer-led FinOps audit campaigns & solutions engineering",
                "15% Compliance & Ops — SOC 2 Type II certification + 22 months cash runway",
                "18-Month Series A Milestone: $200K MRR ($2.4M ARR) · 75+ Teams · 120% NRR",
            ],
        },
    ]
}


N8N_WORKFLOW_SAMPLE = {
    "name": "Ikkish SaaS Vault — Razorpay Payment Captured to 18% GST Invoice + Email",
    "nodes": [
        {
            "parameters": {"httpMethod": "POST", "path": "razorpay-payment-captured", "responseMode": "lastNode"},
            "id": "webhook-1",
            "name": "Razorpay Webhook Trigger",
            "type": "n8n-nodes-base.webhook",
            "typeVersion": 2,
            "position": [220, 300],
        },
        {
            "parameters": {
                "jsCode": "const crypto = require('crypto');\nconst payload = $input.first().json;\nconst body = payload.body || payload;\nconst entity = body?.payload?.payment?.entity || {};\nconst totalInr = (entity.amount || 0) / 100;\nconst baseInr = +(totalInr / 1.18).toFixed(2);\nconst gstInr = +(totalInr - baseInr).toFixed(2);\nreturn [{ json: { payment_id: entity.id || 'pay_sample', email: entity.email || 'founder@startup.in', total_inr: totalInr, taxable_value: baseInr, cgst_9: +(gstInr / 2).toFixed(2), sgst_9: +(gstInr / 2).toFixed(2), invoice_no: `IKK-${Date.now().toString().slice(-6)}` } }];"
            },
            "id": "code-gst",
            "name": "Compute 18% GST Split (CGST + SGST)",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [480, 300],
        },
        {
            "parameters": {
                "fromEmail": "billing@yourcompany.com",
                "toEmail": "={{ $json.email }}",
                "subject": "GST Invoice {{ $json.invoice_no }} — Payment Confirmed",
                "html": "<h2>Payment Receipt & Tax Invoice</h2><p>Invoice: {{ $json.invoice_no }} | Payment: {{ $json.payment_id }}</p><p>Taxable: INR {{ $json.taxable_value }} | CGST (9%): INR {{ $json.cgst_9 }} | SGST (9%): INR {{ $json.sgst_9 }}</p><p><strong>Total Paid: INR {{ $json.total_inr }}</strong></p>",
            },
            "id": "email-send",
            "name": "Send GST Receipt Email",
            "type": "n8n-nodes-base.emailSend",
            "typeVersion": 2,
            "position": [740, 300],
        },
    ],
    "connections": {
        "Razorpay Webhook Trigger": {"main": [[{"node": "Compute 18% GST Split (CGST + SGST)", "type": "main", "index": 0}]]},
        "Compute 18% GST Split (CGST + SGST)": {"main": [[{"node": "Send GST Receipt Email", "type": "main", "index": 0}]]},
    },
    "active": False,
    "settings": {"executionOrder": "v1"},
}


WELCOME_EMAIL_HTML = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Welcome to Your SaaS Workspace</title></head>
<body style="margin:0;padding:24px;background:#020617;font-family:Inter,Arial,sans-serif;color:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;text-align:left;">
        <tr><td>
          <p style="margin:0 0 8px 0;font-size:12px;font-weight:800;letter-spacing:2px;color:#2dd4bf;text-transform:uppercase;">SaaS Onboarding</p>
          <h1 style="margin:0 0 16px 0;font-size:24px;font-weight:800;color:#ffffff;">Your account is live — ship step 1 in 90 seconds</h1>
          <p style="margin:0 0 18px 0;color:#94a3b8;font-size:15px;line-height:1.6;">Most founders connect their API key and deploy their first workflow in under 2 minutes. Here is your 3-step quickstart:</p>
          <ul style="margin:0 0 24px 0;padding-left:20px;color:#cbd5e1;font-size:14px;line-height:1.8;">
            <li><strong>Step 1:</strong> Verify your workspace environment variables</li>
            <li><strong>Step 2:</strong> Run the sample automation or export your first deliverable</li>
            <li><strong>Step 3:</strong> Invite your engineering/ops teammate</li>
          </ul>
          <a href="https://tools.ikkish.in/market" style="display:inline-block;background:#14b8a6;color:#020617;font-weight:800;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:14px;">Open SaaS Vault Dashboard &rarr;</a>
          <p style="margin:24px 0 0 0;font-size:12px;color:#64748b;">Sample template from SaaS Lifecycle Email Pack · https://tools.ikkish.in</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
"""


OWASP_CHECKLIST_MD = """# OWASP SaaS Pre-Launch Top 15 Security Checklist (Sample)
> Excerpt from Production Vibe-Coding & Security Rules Pack — https://tools.ikkish.in/product/vibe_coding_rules_pack

- [ ] **1. Zero Trust Pricing:** Compute order totals server-side from DB/catalog; never trust client `amount`.
- [ ] **2. Webhook HMAC Verification:** Verify Razorpay/Stripe webhook signature against raw request body (`request.get_data(as_text=True)`).
- [ ] **3. Webhook Idempotency:** Use atomic transactions keyed by `order_id` or `event_id` so replays cannot double-credit users.
- [ ] **4. Revoked Token Enforcement:** Pass `check_revoked=True` when verifying Firebase/JWT ID tokens on payment & admin routes.
- [ ] **5. SSRF Guard on External Fetchers:** Block loopback (`127.0.0.1`), RFC1918, and cloud IMDS (`169.254.169.254`) on PDF/image fetchers.
- [ ] **6. ProxyFix Behind Nginx:** Configure `ProxyFix(app.wsgi_app, x_for=1)` + Nginx `X-Forwarded-For $remote_addr` so rate limits cannot be spoofed.
- [ ] **7. Security Response Headers:** Serve `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, and `Cache-Control: no-store` on auth/payment routes.
- [ ] **8. Hide Server Version:** Set `server_tokens off;` in Nginx and avoid exposing stack traces in 500 JSON responses.
- [ ] **9. Payload Caps:** Enforce `client_max_body_size 2M` in Nginx and `MAX_CONTENT_LENGTH` in Flask/FastAPI.
- [ ] **10. Strict ID Validation:** Validate Firestore/SQL document IDs with `[A-Za-z0-9_-]{1,64}` to stop path traversal.
- [ ] **11. Dotfile Blocking:** Block `/.env`, `/.git`, and backup files (`location ~ /\\.(?!well-known) { deny all; return 404; }`).
- [ ] **12. Secret File Permissions:** Lock `.env` and service account keys to `chmod 600` on production servers.
- [ ] **13. CSV Formula Neutralization:** Prefix `=`, `+`, `-`, `@` cells with `'` in exported CSVs.
- [ ] **14. Pro Expiry Enforcement:** Verify subscription expiry timestamp server-side rather than trusting a boolean flag alone.
- [ ] **15. Atomic Frontend Deploys:** Swap build directories atomically instead of `rm -rf` on live web roots.
"""


CURSORRULES_SAMPLE = """# Production React + Flask SaaS Rules (Sample)
# Excerpt from Vibe-Coding Rules Pack — https://tools.ikkish.in/product/vibe_coding_rules_pack

1. **Preserve Working Logic:** Analyze existing payment, auth, and webhook handlers before refactoring.
2. **Server-Side Authority:** Never read prices, roles, or credit counts from request JSON or localStorage.
3. **Atomic Credits & Fulfillment:** Always use transactional increments/decrements (`@firestore.transactional` or SQL `FOR UPDATE`).
4. **TypeScript Strictness:** Keep `verbatimModuleSyntax` clean (`import { type MyType }`) and run `tsc -b` before deploys.
5. **Regression Tests First:** Every bugfix or security patch requires a deterministic unit/API test in `backend/tests/`.
"""


README_SAMPLE = """# Ikkish SaaS Vault — Free Starter Sample Pack

Thank you for inspecting our code & asset quality before buying!

## Included Files
1. `01_n8n_razorpay_capture_to_gst_invoice.json` — Ready-to-import n8n workflow computing 9% CGST + 9% SGST and sending a tax invoice email.
2. `02_welcome_founder_onboarding_email.html` — Dark-mode Gmail/Outlook-safe inline-CSS transactional email template.
3. `03_owasp_saas_top15_prelaunch_checklist.md` — 15 actionable security checks verified against real SaaS vulnerabilities.
4. `04_react_flask_saas.cursorrules` — Production Cursor/Claude AI engineering ruleset.

## Explore Full Kits & Live Demos
- Store & Live Interactive Demos: https://tools.ikkish.in/market
- Founder All-Access Mega Bundle (All 18 Kits + Pro Vault): https://tools.ikkish.in/product/all_access_mega_bundle
- PitchKing AI YC Seed Deck Builder: https://tools.ikkish.in/pitchking
"""


def main():
    os.makedirs(SAMPLES_DIR, exist_ok=True)

    pptx_path = os.path.join(SAMPLES_DIR, "TraceFlow_YC_Seed_Deck.pptx")
    generate_pptx(TRACEFLOW_DECK, "midnight_vc", pptx_path)
    prs = Presentation(pptx_path)
    assert len(prs.slides) == 12, f"Expected 12 slides, got {len(prs.slides)}"

    zip_path = os.path.join(SAMPLES_DIR, "SaasVault_Free_Starter_Sample.zip")
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("README.md", README_SAMPLE)
        zf.writestr("01_n8n_razorpay_capture_to_gst_invoice.json", json.dumps(N8N_WORKFLOW_SAMPLE, indent=2))
        zf.writestr("02_welcome_founder_onboarding_email.html", WELCOME_EMAIL_HTML)
        zf.writestr("03_owasp_saas_top15_prelaunch_checklist.md", OWASP_CHECKLIST_MD)
        zf.writestr("04_react_flask_saas.cursorrules", CURSORRULES_SAMPLE)

    with zipfile.ZipFile(zip_path, "r") as zf:
        names = zf.namelist()
        assert len(names) == 5, f"Expected 5 sample files, got {names}"

    print(f"Generated PPTX ({os.path.getsize(pptx_path)} bytes, {len(prs.slides)} slides)")
    print(f"Generated ZIP  ({os.path.getsize(zip_path)} bytes, {len(names)} files)")


if __name__ == "__main__":
    main()
