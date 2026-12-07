import os
import datetime
import razorpay
from flask import Blueprint, request, jsonify, g
from firebase_admin import firestore, storage
from routes.auth import require_auth
from extensions import limiter
from utils.credits import is_admin_email
from utils.email_sender import send_purchase_receipt_async
from utils.security import validate_doc_id

saas_market_bp = Blueprint("saas_market_routes", __name__)


def _get_razorpay_client():
    key_id = os.getenv("RAZORPAY_KEY_ID") or os.getenv("RAZORPAY_TEST_KEY_ID")
    key_secret = os.getenv("RAZORPAY_KEY_SECRET") or os.getenv("RAZORPAY_TEST_KEY_SECRET")
    if key_id and key_secret:
        return razorpay.Client(auth=(key_id, key_secret)), key_id
    return None, None


def _serialize_timestamp(val):
    if val is None:
        return None
    if hasattr(val, "isoformat"):
        return val.isoformat()
    return str(val)


MARKET_PRODUCTS = {
    "ecommerce_ui_kit": {
        "name": "E-commerce Dashboard UI Kit",
        "description": "Production React, TypeScript & Tailwind v4 dashboard source templates for D2C brands, marketplaces, and vendors.",
        "price_inr": 999,
        "category": "boilerplates_ui",
        "hours_saved": "Saves 25+ UI dev hrs",
        "features": [
            "Admin, Vendor & Analytics Templates",
            "Fully Responsive & Dark Mode Support",
            "Built with Tailwind CSS v4",
            "Recharts Data Visualizations",
        ],
        "tech_stack": ["React", "TypeScript", "Tailwind CSS", "Recharts"],
        "file_size_label": "24 React/Tailwind Source Files",
        "zip_contents": [
            "ecommerce_ui_kit_source/index.html",
            "ecommerce_ui_kit_source/package.json",
            "ecommerce_ui_kit_source/tailwind.config.js",
            "ecommerce_ui_kit_source/src/App.tsx",
            "ecommerce_ui_kit_source/src/components/StoreAdmin.tsx",
            "ecommerce_ui_kit_source/src/components/VendorPortal.tsx",
            "ecommerce_ui_kit_source/src/components/MarketingAnalytics.tsx",
            "ecommerce_ui_kit_source/README.md",
        ],
        "preview_image": "/previews/ecommerce_ui_kit.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "saas_dashboard_ui_kit": {
        "price_inr": 999,
        "name": "SaaS Dashboard UI Kit",
        "description": "Production React, TypeScript & Tailwind CSS v4 admin & analytics dashboard source templates.",
        "category": "boilerplates_ui",
        "hours_saved": "Saves 25+ UI dev hrs",
        "features": [
            "100+ Premium Tailwind CSS Components",
            "5 Pre-built Dashboard Templates",
            "Fully Responsive & Dark Mode Support",
            "Modular React TSX Source & Reusable Layout Shells",
        ],
        "tech_stack": ["React", "TypeScript", "Tailwind CSS", "Vite"],
        "file_size_label": "24 React/Tailwind Source Files",
        "zip_contents": [
            "saas_dashboard_ui_kit/index.html",
            "saas_dashboard_ui_kit/package.json",
            "saas_dashboard_ui_kit/tailwind.config.js",
            "saas_dashboard_ui_kit/src/App.tsx",
            "saas_dashboard_ui_kit/src/templates/",
            "saas_dashboard_ui_kit/README.md",
        ],
        "preview_image": "/previews/saas_dashboard_ui_kit.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "agency_onboarding_kit": {
        "price_inr": 999,
        "name": "Agency Onboarding & Client Portal Kit",
        "description": "Deployable Client Portal web app, interactive 18% GST invoice builder, agency proposal, Notion CRM CSVs & MSA/SOW legal contracts.",
        "category": "agency_ops",
        "hours_saved": "Saves 18+ setup hrs",
        "demo_url": "/demo/agency-portal",
        "features": [
            "Deployable Interactive Client Portal Web App",
            "Auto-Calculating 18% GST Invoice & Proposal PDF Builders",
            "Notion-Importable Client CRM, Sprint Kanban & Retainer CSVs",
            "MSA + SOW Legal Templates & 7 Client Email Scripts",
        ],
        "tech_stack": ["Interactive HTML Portal", "GST Invoice PDF", "Notion CSVs", "MSA/SOW"],
        "file_size_label": "11 Portal, GST & Legal Files",
        "zip_contents": [
            "01_Client_Portal_WebApp/index.html",
            "02_Proposal_And_Invoice_Kit/agency_proposal_template.html",
            "02_Proposal_And_Invoice_Kit/gst_invoice_builder.html",
            "03_Notion_Templates/01_Client_CRM_Pipeline.csv",
            "03_Notion_Templates/02_Project_Sprint_Kanban.csv",
            "03_Notion_Templates/03_Invoices_And_Retainers.csv",
            "03_Notion_Templates/04_Master_Onboarding_SOP.md",
            "04_Contracts_And_Emails/MSA_Service_Agreement_Template.md",
            "04_Contracts_And_Emails/SOW_Scope_Of_Work_Template.md",
            "04_Contracts_And_Emails/7_Client_Email_Scripts.md",
            "README.md",
        ],
        "preview_image": "/previews/agency_onboarding_kit.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "fullstack_saas_boilerplate": {
        "price_inr": 1999,
        "name": "Full-Stack SaaS Boilerplate (React 19 + Flask + SQLAlchemy + Razorpay)",
        "description": "Pytest-verified 34-file multi-tenant SaaS starter: SQLAlchemy ORM (SQLite/Postgres), PyJWT Auth, Owner/Admin/Member RBAC, Razorpay HMAC billing, 18% GST invoices & Docker/Nginx.",
        "category": "boilerplates_ui",
        "hours_saved": "Saves 45+ dev hrs",
        "demo_url": "/demo/saas-boilerplate",
        "features": [
            "SQLAlchemy 2.0 ORM Models (Users, Organizations, RBAC, Orders, 18% GST Invoices, AuditLogs)",
            "Flask Blueprints + Idempotent Razorpay HMAC Verify & Raw-Body Webhook",
            "React 19 + TypeScript + Tailwind v4 Pages (Login, Dashboard, Team RBAC, Billing)",
            "Pytest-Verified Auth/Billing/GST Suite + Docker Compose, Nginx & Systemd Configs",
        ],
        "tech_stack": ["React 19 + Vite", "Flask + SQLAlchemy", "PyJWT + RBAC", "Razorpay + 18% GST"],
        "file_size_label": "34 Runnable Files · Pytest-Verified",
        "zip_contents": [
            "backend/app.py",
            "backend/config.py",
            "backend/models.py",
            "backend/auth.py",
            "backend/security.py",
            "backend/routes/auth_routes.py",
            "backend/routes/org_routes.py",
            "backend/routes/billing_routes.py",
            "backend/utils/mailer.py",
            "backend/tests/test_saas_starter.py",
            "frontend/src/App.tsx",
            "frontend/src/context/AuthContext.tsx",
            "frontend/src/hooks/useRazorpayCheckout.ts",
            "frontend/src/pages/DashboardPage.tsx",
            "frontend/src/pages/BillingPage.tsx",
            "frontend/src/pages/TeamPage.tsx",
            "deploy/docker-compose.yml",
            "deploy/nginx.conf",
            "Makefile",
            "README.md",
        ],
        "preview_image": "/previews/fullstack_saas_boilerplate.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "saas_financial_model_kit": {
        "price_inr": 999,
        "name": "SaaS 36M Financial Model & Investor Data Room Kit",
        "description": "Live Excel 36-month P&L/MRR & SAFE Cap Table workbooks (.xlsx) + interactive HTML Runway Simulator + 45-item Due Diligence Data Room.",
        "category": "finance_email",
        "hours_saved": "Saves 20+ modeling hrs",
        "demo_url": "/demo/financial-simulator",
        "features": [
            "Formula-Linked 5-Tab SaaS 36-Month Excel Model (.xlsx)",
            "SAFE & Seed Round Cap Table Dilution Calculator (.xlsx)",
            "Interactive Browser MRR, LTV:CAC & Cash Runway Simulator",
            "Monthly Investor Update, 45-Point DD Checklist & Cold Scripts",
        ],
        "tech_stack": ["Excel (.xlsx) Formulas", "Cap Table SAFE", "HTML Simulator", "Data Room"],
        "file_size_label": "7 Excel (.xlsx) & Data Room Files",
        "zip_contents": [
            "01_Interactive_SaaS_Financial_Simulator/index.html",
            "02_Excel_Financial_Model/SaaS_36Month_Financial_Model.xlsx",
            "02_Excel_Financial_Model/Cap_Table_And_SAFE_Calculator.xlsx",
            "03_Investor_Data_Room/Due_Diligence_Checklist_45_Items.md",
            "03_Investor_Data_Room/Monthly_Investor_Update_Template.md",
            "03_Investor_Data_Room/Seed_Outreach_Scripts.md",
            "README.md",
        ],
        "preview_image": "/previews/saas_financial_model_kit.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "saas_email_automation_kit": {
        "price_inr": 999,
        "name": "SaaS Lifecycle & Transactional Email Pack (16 Templates)",
        "description": "16 Gmail/Outlook-safe inline-CSS HTML emails covering Onboarding, OTP, Receipts, Dunning & Retention + interactive Desktop/Mobile Gallery.",
        "category": "finance_email",
        "hours_saved": "Saves 15+ design hrs",
        "demo_url": "/demo/email-gallery",
        "features": [
            "16 Responsive Table-Based Inline-CSS Email Templates",
            "Interactive Browser Gallery With Desktop/Mobile Toggle",
            "Auth, GST Receipts, Dunning Recovery, Win-Back & Changelogs",
            "Copy-Paste Resend (TS), Nodemailer & Python Flask Snippets",
        ],
        "tech_stack": ["16 HTML Emails", "Interactive Gallery", "Resend TS", "Python SMTP"],
        "file_size_label": "21 HTML Email & Integration Files",
        "zip_contents": [
            "00_Interactive_Email_Gallery/index.html",
            "01_Auth_And_Onboarding/01_welcome_founder_onboarding.html",
            "01_Auth_And_Onboarding/02_email_otp_verification.html",
            "02_Billing_And_Revenue/05_payment_receipt_gst.html",
            "02_Billing_And_Revenue/07_failed_payment_dunning_step1.html",
            "03_Lifecycle_And_Retention/09_day3_activation_nudge.html",
            "03_Lifecycle_And_Retention/11_winback_churned_user.html",
            "04_Product_And_Security/13_product_changelog_release.html",
            "05_Integration_Snippets/resend_node.ts",
            "05_Integration_Snippets/python_smtp_flask.py",
        ],
        "preview_image": "/previews/saas_email_automation_kit.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "ux_audit_checklist": {
        "price_inr": 499,
        "name": "SaaS UX/UI Conversion Audit Checklist",
        "description": "A 150-point, 10-page PDF conversion audit guide to systematically fix SaaS landing page leaks.",
        "category": "agency_ops",
        "hours_saved": "Saves 10+ audit hrs",
        "features": [
            "150-Point UX Checklist",
            "Landing Page Conversion Hacks",
            "Mobile Optimization Guide",
            "Structured Scoring Rubric & Priority Matrix",
        ],
        "tech_stack": ["10-Page PDF", "CRO Audit", "SaaS UX"],
        "file_size_label": "10-Page PDF Audit Guide",
        "zip_contents": ["SaaS_UX_Audit_Checklist.pdf"],
        "preview_image": "/previews/ux_audit_checklist.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_saas": {
        "price_inr": 499,
        "name": "SaaS Landing Page & Social Kit",
        "description": "Deployable HTML/CSS landing page + social media assets for Micro-SaaS founders. Netlify-ready in 30 seconds.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Deployable HTML/CSS Landing Page",
            "4 Social Media Assets (HTML)",
            "Decoy Pricing & Waitlist Sections",
            "CSS Variable Customization Guide",
        ],
        "tech_stack": ["HTML5", "CSS3", "Vanilla JS", "Social Templates"],
        "file_size_label": "8 HTML/CSS & Social Assets",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "01_Landing_Page/style.css",
            "01_Landing_Page/script.js",
            "02_Social_Media_Kit/01_launch_day.html",
            "02_Social_Media_Kit/02_testimonial.html",
            "02_Social_Media_Kit/03_feature_bento.html",
            "02_Social_Media_Kit/04_twitter_header.html",
            "02_Social_Media_Kit/05_linkedin_post.html",
        ],
        "preview_image": "/previews/landing_kit_saas.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_ai": {
        "price_inr": 499,
        "name": "AI Tool Landing Page Kit",
        "description": "Dark glassmorphism landing page + social kit for AI wrappers, chatbots, and generative tools. Ship your waitlist today.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Dark Glassmorphism HTML/CSS Page",
            "Animated Hero with Typing Effect",
            "4 AI-Themed Social Assets (HTML)",
            "Waitlist Capture Section Built-in",
        ],
        "tech_stack": ["HTML5", "Glassmorphism CSS", "Social Kit"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_ai.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_agency": {
        "price_inr": 499,
        "name": "Agency Portfolio & Lead Gen Kit",
        "description": "Bold editorial portfolio landing page and social authority templates for freelancers and agencies charging premium rates.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Editorial HTML/CSS Portfolio Page",
            "Case Study & Testimonial Sections",
            "4 LinkedIn Authority Post Templates",
            "Services & Pricing Section Built-in",
        ],
        "tech_stack": ["HTML5", "Editorial CSS", "LinkedIn Templates"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_agency.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_ecommerce": {
        "price_inr": 499,
        "name": "E-commerce Store & Ads Kit",
        "description": "High-conversion D2C product landing page with scarcity mechanics, trust badges, and ad creative templates.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Conversion-First HTML/CSS Store Page",
            "Urgency & Scarcity Sections Built-in",
            "4 Ad Creative Templates (HTML)",
            "Trust Badge & Review Grid Sections",
        ],
        "tech_stack": ["HTML5", "D2C CRO", "Ad Creatives"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_ecommerce.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_edtech": {
        "price_inr": 499,
        "name": "EdTech & Course Creator Kit",
        "description": "Trust-first course landing page with curriculum, instructor bio, student results sections + launch promo templates.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Course HTML/CSS Landing Page",
            "Curriculum & Enrollment Sections",
            "4 Launch Promo Templates (HTML)",
            "5-Email Nurture Sequence Guide",
        ],
        "tech_stack": ["HTML5", "Course Landing", "Promo Kit"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_edtech.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_mobile": {
        "price_inr": 499,
        "name": "Mobile App Promo Kit",
        "description": "Device-mockup landing page and App Store screenshot templates for indie developers targeting 10,000+ downloads.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "CSS Device Mockup Landing Page",
            "App Store Screenshot Templates (HTML)",
            "4 Launch Day Social Assets (HTML)",
            "Netlify Deploy Guide Included",
        ],
        "tech_stack": ["HTML5", "Device Mockups", "App Store Assets"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_mobile.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_health": {
        "price_inr": 499,
        "name": "HealthTech & Clinic Kit",
        "description": "Calm, trust-first landing page for clinics, therapists, and digital health startups with booking & credential sections.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Trust-First HTML/CSS Clinic Page",
            "Booking & FAQ Sections Built-in",
            "4 Educational Social Templates (HTML)",
            "HIPAA Disclaimer Copy Templates",
        ],
        "tech_stack": ["HTML5", "HealthTech UI", "Social Templates"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_health.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "landing_kit_fintech": {
        "price_inr": 499,
        "name": "FinTech & Web3 Startup Kit",
        "description": "Enterprise-grade deep navy landing page with security signals, data viz sections, and Twitter thread assets.",
        "category": "landing_kits",
        "hours_saved": "Saves 12+ launch hrs",
        "features": [
            "Enterprise HTML/CSS FinTech Page",
            "Security & Compliance Sections",
            "4 Twitter Thread Graphics (HTML)",
            "Investor Metrics Section Built-in",
        ],
        "tech_stack": ["HTML5", "FinTech Navy UI", "Twitter Assets"],
        "file_size_label": "HTML5 Landing + Social Kit",
        "zip_contents": [
            "01_Landing_Page/index.html",
            "02_Social_Media_Kit/social_media.html",
        ],
        "preview_image": "/previews/landing_kit_fintech.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "ai_rag_saas_boilerplate": {
        "price_inr": 1999,
        "name": "AI Agent & RAG SaaS Starter (FastAPI + pgvector + SSE + Prompt Shield)",
        "description": "Pytest-verified 35-file enterprise RAG SaaS repo: overlapping chunker, Hybrid Vector+Keyword RRF, pgvector HNSW SQL, SSE citation streaming, prompt-injection & PII shield + atomic credit ledger.",
        "category": "boilerplates_ui",
        "hours_saved": "Saves 55+ AI dev hrs",
        "demo_url": "/demo/ai-rag-workspace",
        "features": [
            "FastAPI Async SSE Streaming Chat + Grounded Inline [1] Citations",
            "Hybrid Cosine + Keyword RRF Retriever + pgvector HNSW SQL Migration",
            "Prompt-Injection & PII Shield (Blocks Before Spending Credits) + Atomic Ledger",
            "React 19 SSE Workspace UI, Sliding-Window Rate Limiter, Docker & Pytest Suite",
        ],
        "tech_stack": ["FastAPI + SSE", "pgvector HNSW", "Hybrid RRF + Shield", "React 19 + Pytest"],
        "file_size_label": "35 Runnable Files · Pytest-Verified",
        "zip_contents": [
            "backend/app/main.py",
            "backend/app/config.py",
            "backend/app/security/prompt_shield.py",
            "backend/app/rag/chunker.py",
            "backend/app/rag/embeddings.py",
            "backend/app/rag/vector_store.py",
            "backend/app/rag/streamer.py",
            "backend/app/billing/ledger.py",
            "backend/app/middleware/rate_limit.py",
            "backend/sql/001_init_pgvector.sql",
            "backend/tests/test_rag_pipeline.py",
            "frontend/src/hooks/useSSEChat.ts",
            "frontend/src/components/CitationDrawer.tsx",
            "frontend/src/components/DocumentUploader.tsx",
            "frontend/src/pages/Workspace.tsx",
            "deploy/docker-compose.yml",
            "deploy/nginx.conf",
            "Makefile",
            "README.md",
        ],
        "preview_image": "/previews/ai_rag_saas_boilerplate.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "n8n_ai_automation_pack": {
        "price_inr": 999,
        "name": "25+ n8n AI Automation Workflows (.json Pack + Explorer)",
        "description": "25 directly importable n8n JSON blueprints spanning Sales Enrichment, Razorpay GST Billing, Dunning Recovery, AI Support Triage & DevOps Monitoring.",
        "category": "agency_ops",
        "hours_saved": "Saves 45+ ops hrs",
        "demo_url": "/demo/n8n-workflows",
        "features": [
            "25 Schema-Valid Importable n8n .json Workflow Blueprints",
            "Sales Lead Enrichment, GST Billing, Dunning & MRR Slack Digest",
            "AI Ticket Triage, GitHub Bug Reporter & Reddit Keyword Watcher",
            "Interactive Browser Workflow Explorer + Setup Credentials Guide",
        ],
        "tech_stack": ["25 n8n JSONs", "Gemini AI Nodes", "RevOps + Billing", "Workflow Explorer"],
        "file_size_label": "28 n8n JSON & Setup Files",
        "zip_contents": [
            "00_Interactive_Workflow_Explorer/index.html",
            "01_Sales_And_Outbound/01_webhook_to_clearbit_crm_enricher.json",
            "02_Billing_And_RevOps/06_razorpay_capture_to_gst_invoice.json",
            "02_Billing_And_RevOps/07_failed_payment_3step_dunning.json",
            "03_Customer_Support_AI/11_ai_ticket_triage_and_draft_reply.json",
            "04_Content_And_SEO_Engine/18_reddit_saas_painpoint_monitor.json",
            "05_DevOps_And_Agency_Ops/21_uptime_5xx_spike_incident_pager.json",
            "ENV_CREDENTIALS_SETUP_GUIDE.md",
        ],
        "preview_image": "/previews/n8n_ai_automation_pack.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "vibe_coding_rules_pack": {
        "price_inr": 499,
        "name": "Production Vibe-Coding & AI Security Rules Pack",
        "description": "Battle-tested .cursorrules, CLAUDE.md, AGENTS.md, 60-point OWASP SaaS Audit, GitHub CI YAML & Python pre-commit secret scanner + live configurator.",
        "category": "boilerplates_ui",
        "hours_saved": "Saves 15+ debug hrs",
        "demo_url": "/demo/vibe-coding-rules",
        "features": [
            "Stack Rules for Next.js+Supabase, React+Flask & FastAPI+pgvector",
            "60-Point OWASP Pre-Launch Checklist & AI Security Review Prompts",
            "Runnable Python Pre-Commit Secret Scanner + GitHub CI Workflow",
            "Interactive Stack & Guardrail Rule Configurator (Download .cursorrules)",
        ],
        "tech_stack": [".cursorrules", "CLAUDE.md", "OWASP 60-Pt", "Python Secret Scanner"],
        "file_size_label": "12 Rules, OWASP & CI Files",
        "zip_contents": [
            "00_Interactive_Rule_Configurator/index.html",
            "01_Editor_Rules/nextjs_app_router_supabase.cursorrules",
            "01_Editor_Rules/react_vite_flask_saas.cursorrules",
            "01_Editor_Rules/fastapi_pgvector_ai_agent.cursorrules",
            "01_Editor_Rules/CLAUDE.md",
            "02_Security_And_Audit_Checklists/01_OWASP_SaaS_PreLaunch_Audit_60_Points.md",
            "03_Automated_Guardrails/pre_commit_secret_scanner.py",
            "03_Automated_Guardrails/github_actions_ci_fullstack.yml",
        ],
        "preview_image": "/previews/vibe_coding_rules_pack.png",
        "isComingSoon": False,
        "link": "FIREBASE_STORAGE",
    },
    "all_access_mega_bundle": {
        "price_inr": 2999,
        "name": "Founder All-Access Mega Bundle (All 18 Kits + Pro Vault)",
        "description": "Unlock every single AI boilerplate, n8n pack, UI kit, financial model, email pack, agency portal, vibe rules + 126+ Prompt Vault + 500 AI Vault Credits.",
        "category": "bundle",
        "hours_saved": "Saves 300+ hrs total",
        "is_bundle": True,
        "demo_url": "/demo/ai-rag-workspace",
        "features": [
            "Instant Access to All 18 Store Codebases & Packs (Worth ₹14,982)",
            "Includes AI RAG SaaS Boilerplate, 25 n8n Workflows & Vibe Security Rules",
            "Unlocks 126+ Battle-Tested AI Prompt Vault + 500 Bonus AI Credits",
            "Lifetime Commercial License Across Unlimited Client & SaaS Projects",
        ],
        "tech_stack": ["All 18 ZIP Archives", "126+ Prompt Vault", "500 AI Credits", "AI RAG + n8n + Flask"],
        "file_size_label": "All 18 Kits + 126 Prompts + 500 Credits",
        "zip_contents": [
            "ai_rag_saas_boilerplate.zip (FastAPI + pgvector + SSE)",
            "fullstack_saas_boilerplate.zip (React 19 + Flask + Razorpay)",
            "n8n_ai_automation_pack.zip (25 Importable Workflows)",
            "saas_financial_model_kit.zip (.xlsx + Simulator)",
            "saas_email_automation_kit.zip (16 HTML Emails)",
            "agency_onboarding_kit.zip + vibe_coding_rules_pack.zip",
            "UI Kits, UX Audit Checklist & All 8 Niche Landing Kits",
            "+ Pro Prompt Vault & 500 AI Credits Unlocked on Account",
        ],
        "preview_image": "/previews/ai_rag_saas_boilerplate.png",
        "isComingSoon": False,
        "link": "BUNDLE_ALL_ACCESS",
    },
}


def fulfill_market_order_tx(db, order_id, payment_id, uid, order_data):
    """
    Atomically verify and fulfill a marketplace digital product order.
    Returns (already_processed, product_dict_or_None).
    """
    product_id = order_data.get("product_id")
    product = MARKET_PRODUCTS.get(product_id)
    if not product:
        return False, None

    expected_amount = int(product["price_inr"] * 100)
    if order_data.get("amount") != expected_amount:
        raise ValueError("Amount mismatch detected")

    purchase_ref = db.collection("saas_vault_purchases").document(f"{uid}_{product_id}_{payment_id}")
    pending_ref = db.collection("pending_saas_market_orders").document(order_id)
    tx_log_ref = db.collection("payment_transactions").document(order_id)
    user_ref = db.collection("users").document(uid)
    is_bundle = bool(product.get("is_bundle"))
    bonus_credits = 500 if is_bundle else 0
    transaction = db.transaction()

    @firestore.transactional
    def _run(tx):
        if purchase_ref.get(transaction=tx).exists:
            return True

        user_snap = user_ref.get(transaction=tx) if is_bundle else None

        tx.set(purchase_ref, {
            "uid": uid,
            "product_id": product_id,
            "product_name": product["name"],
            "price_inr": product["price_inr"],
            "payment_id": payment_id,
            "order_id": order_id,
            "purchased_at": firestore.SERVER_TIMESTAMP,
            "access_link": product["link"],
            "download_count": 0,
        })

        tx.set(tx_log_ref, {
            "uid": uid,
            "order_id": order_id,
            "payment_id": payment_id,
            "type": "market_product",
            "product_id": product_id,
            "amount_inr": product["price_inr"],
            "credits_awarded": bonus_credits,
            "plan_tier": product["name"],
            "status": "captured",
            "created_at": firestore.SERVER_TIMESTAMP,
        })

        if is_bundle:
            bundle_fields = {
                "hasAllAccessBundle": True,
                "isPro": True,
                "plan_tier": "mega_bundle",
            }
            if user_snap is not None and user_snap.exists:
                bundle_fields["vault_credits"] = firestore.Increment(bonus_credits)
                tx.update(user_ref, bundle_fields)
            else:
                bundle_fields["vault_credits"] = bonus_credits
                tx.set(user_ref, bundle_fields, merge=True)

        tx.update(pending_ref, {
            "status": "fulfilled",
            "payment_id": payment_id,
            "fulfilled_at": firestore.SERVER_TIMESTAMP,
        })
        return False

    already = _run(transaction)
    return already, product


@saas_market_bp.route("/api/saas-market/products", methods=["GET"])
def get_products():
    """Return product catalog (without fulfillment links)."""
    safe_products = {}
    for pid, data in MARKET_PRODUCTS.items():
        safe_products[pid] = {
            "id": pid,
            "price_inr": data["price_inr"],
            "name": data["name"],
            "description": data["description"],
            "category": data.get("category", "all"),
            "hours_saved": data.get("hours_saved", ""),
            "demo_url": data.get("demo_url", ""),
            "is_bundle": bool(data.get("is_bundle", False)),
            "features": data["features"],
            "tech_stack": data.get("tech_stack", []),
            "file_size_label": data.get("file_size_label", ""),
            "zip_contents": data.get("zip_contents", []),
            "preview_image": data.get("preview_image", ""),
            "isComingSoon": data["isComingSoon"],
        }
    return jsonify({"success": True, "products": safe_products})


@saas_market_bp.route("/api/saas-market/my-purchases", methods=["GET"])
@require_auth
def get_my_purchases():
    """Return the authenticated user's purchased products with normalized timestamps."""
    try:
        db = firestore.client()
        purchases = []
        docs = db.collection("saas_vault_purchases").where("uid", "==", g.user_id).stream()
        for doc in docs:
            item = doc.to_dict() or {}
            iso_date = _serialize_timestamp(item.get("purchased_at") or item.get("created_at"))
            item["purchased_at"] = iso_date
            item["created_at"] = iso_date
            item["amount_paid"] = item.get("price_inr", item.get("amount_paid", 0))
            purchases.append(item)
        return jsonify({"success": True, "purchases": purchases})
    except Exception as e:
        print(f"[ERROR] get_my_purchases failed: {e}")
        return jsonify({"success": False, "error": "Failed to fetch purchases."}), 500


@saas_market_bp.route("/api/saas-market/create-order", methods=["POST"])
@require_auth
@limiter.limit("15 per hour")
def create_market_order():
    client, razorpay_key_id = _get_razorpay_client()
    if not client:
        return jsonify({"success": False, "error": "Razorpay keys not configured"}), 500

    try:
        data = request.get_json(silent=True) or {}
        product_id = data.get("product_id")

        if not product_id or product_id not in MARKET_PRODUCTS:
            return jsonify({"success": False, "error": "Invalid product"}), 400

        product = MARKET_PRODUCTS[product_id]
        if product.get("isComingSoon"):
            return jsonify({"success": False, "error": "Product is not available for purchase yet"}), 400

        uid = g.user_id
        db = firestore.client()
        existing_purchases = (
            db.collection("saas_vault_purchases")
            .where("uid", "==", uid)
            .where("product_id", "==", product_id)
            .limit(1)
            .get()
        )
        if len(existing_purchases) > 0:
            return jsonify({"success": False, "error": "You have already purchased this product"}), 400

        bundle_purchases = (
            db.collection("saas_vault_purchases")
            .where("uid", "==", uid)
            .where("product_id", "==", "all_access_mega_bundle")
            .limit(1)
            .get()
        )
        if len(bundle_purchases) > 0:
            return jsonify({"success": False, "error": "You already own this kit via All-Access Mega Bundle"}), 400

        amount_paise = int(product["price_inr"] * 100)
        order_data = {
            "amount": amount_paise,
            "currency": "INR",
            "payment_capture": "1",
            "notes": {
                "product_id": product_id,
                "uid": uid,
            },
        }

        order = client.order.create(data=order_data)
        razorpay_order_id = order["id"]

        db.collection("pending_saas_market_orders").document(razorpay_order_id).set({
            "amount": amount_paise,
            "product_id": product_id,
            "uid": uid,
            "status": "pending",
            "created_at": firestore.SERVER_TIMESTAMP,
        })

        return jsonify({
            "success": True,
            "order_id": razorpay_order_id,
            "amount": amount_paise,
            "key": razorpay_key_id,
            "product_name": product["name"],
        })
    except Exception as e:
        print(f"[ERROR] create_market_order failed: {e}")
        return jsonify({"success": False, "error": "Failed to create order."}), 500


@saas_market_bp.route("/api/saas-market/verify", methods=["POST"])
@require_auth
@limiter.limit("20 per hour")
def verify_market_payment():
    client, _ = _get_razorpay_client()
    if not client:
        return jsonify({"success": False, "error": "Razorpay keys not configured"}), 500

    try:
        data = request.get_json(silent=True) or {}
        razorpay_order_id = validate_doc_id(data.get("razorpay_order_id"))
        razorpay_payment_id = data.get("razorpay_payment_id")
        razorpay_signature = data.get("razorpay_signature")
        uid = g.user_id

        if not razorpay_order_id or not razorpay_payment_id or not razorpay_signature:
            return jsonify({"success": False, "error": "Missing or invalid payment verification data"}), 400

        client.utility.verify_payment_signature({
            "razorpay_order_id": razorpay_order_id,
            "razorpay_payment_id": razorpay_payment_id,
            "razorpay_signature": razorpay_signature,
        })

        db = firestore.client()
        pending_doc = db.collection("pending_saas_market_orders").document(razorpay_order_id).get()
        if not pending_doc.exists:
            return jsonify({"success": False, "error": "Order not found"}), 404

        order_data = pending_doc.to_dict() or {}
        if uid != order_data.get("uid"):
            return jsonify({"success": False, "error": "Unauthorized user for this order"}), 403

        try:
            already, product = fulfill_market_order_tx(
                db, razorpay_order_id, razorpay_payment_id, uid, order_data
            )
        except ValueError as val_err:
            return jsonify({"success": False, "error": str(val_err)}), 400

        if not product:
            return jsonify({"success": False, "error": "Product no longer exists"}), 404
        if already:
            return jsonify({"success": False, "error": "Payment already verified"}), 400

        send_purchase_receipt_async(
            to_email=g.get("user_email", ""),
            item_name=product["name"],
            amount_inr=float(product["price_inr"]),
            payment_id=razorpay_payment_id,
            credits_awarded=0,
            is_market_product=True,
        )

        return jsonify({
            "success": True,
            "payment_id": razorpay_payment_id,
            "product_id": order_data.get("product_id"),
            "access_link": product["link"],
        })

    except razorpay.errors.SignatureVerificationError:
        return jsonify({"success": False, "error": "Invalid signature"}), 400
    except Exception as e:
        print(f"[ERROR] verify_market_payment failed: {e}")
        return jsonify({"success": False, "error": "Payment verification failed."}), 500


@saas_market_bp.route("/api/saas-market/download/<product_id>", methods=["GET"])
@require_auth
@limiter.limit("20 per hour")
def download_product(product_id):
    """Secure download route for digital products."""
    try:
        if product_id not in MARKET_PRODUCTS:
            return jsonify({"success": False, "error": "Product not found"}), 404

        product = MARKET_PRODUCTS[product_id]
        user_email = g.get("user_email", "").lower()
        is_admin = is_admin_email(user_email)

        db = firestore.client()
        purchase_ref = None

        if not is_admin:
            existing_purchases = (
                db.collection("saas_vault_purchases")
                .where("uid", "==", g.user_id)
                .where("product_id", "==", product_id)
                .limit(1)
                .get()
            )
            if len(existing_purchases) > 0:
                purchase_ref = existing_purchases[0].reference
            else:
                bundle_purchases = (
                    db.collection("saas_vault_purchases")
                    .where("uid", "==", g.user_id)
                    .where("product_id", "==", "all_access_mega_bundle")
                    .limit(1)
                    .get()
                )
                user_snap = db.collection("users").document(g.user_id).get()
                has_bundle_flag = bool((user_snap.to_dict() or {}).get("hasAllAccessBundle")) if user_snap.exists else False
                if len(bundle_purchases) == 0 and not has_bundle_flag:
                    return jsonify({"success": False, "error": "Unauthorized: You have not purchased this product."}), 403

        if product.get("link") == "BUNDLE_ALL_ACCESS":
            return jsonify({"success": True, "url": "https://tools.ikkish.in/market", "is_bundle": True})

        if product.get("link") != "FIREBASE_STORAGE":
            return jsonify({"success": True, "url": product["link"]})

        bucket_name = os.getenv("FIREBASE_STORAGE_BUCKET", "ikkish-prep.firebasestorage.app")
        try:
            bucket = storage.bucket(bucket_name)
            blob = bucket.blob(f"saas_market_products/{product_id}.zip")
            if not blob.exists():
                return jsonify({
                    "success": False,
                    "error": "Product archive is currently unavailable in storage. Please contact support.",
                }), 404
            signed_url = blob.generate_signed_url(expiration=datetime.timedelta(seconds=60))
        except Exception as storage_err:
            print(f"[ERROR] Storage signed URL failed for {product_id}: {storage_err}")
            return jsonify({"success": False, "error": "Failed to prepare download link."}), 500

        if purchase_ref is not None:
            @firestore.transactional
            def _increment_download(tx, doc_ref):
                snapshot = doc_ref.get(transaction=tx)
                current_count = snapshot.get("download_count") or 0
                if current_count >= 5:
                    return False
                tx.update(doc_ref, {
                    "download_count": current_count + 1,
                    "last_downloaded_at": firestore.SERVER_TIMESTAMP,
                })
                return True

            if not _increment_download(db.transaction(), purchase_ref):
                return jsonify({"success": False, "error": "Download limit exceeded (max 5). Please contact support."}), 429

        return jsonify({"success": True, "url": signed_url})
    except Exception as e:
        print(f"[ERROR] download_product failed: {e}")
        return jsonify({"success": False, "error": "Download failed."}), 500


# ─── Founder Demand Radar (Wishlist Voting + Custom Kit Requests) ─────────────
DEFAULT_WISHLIST_IDEAS = [
    {
        "id": "nextjs_supabase_multitenant",
        "title": "Next.js 15 + Supabase Multi-Tenant SaaS Starter",
        "description": "Teams, RBAC, Stripe + Razorpay billing, org invites & Drizzle ORM.",
        "category": "Boilerplate",
        "base_votes": 42,
    },
    {
        "id": "whatsapp_ai_crm_pack",
        "title": "WhatsApp Cloud API + AI CRM Automation Pack",
        "description": "20 n8n/Python flows for lead qualification, GST billing reminders & support.",
        "category": "Automation",
        "base_votes": 38,
    },
    {
        "id": "mcp_claude_agent_starter",
        "title": "Production MCP Server & AI Tool-Use Starter",
        "description": "TypeScript + Python MCP server templates with OAuth, logging & evals.",
        "category": "AI Infra",
        "base_votes": 29,
    },
    {
        "id": "outbound_clay_growth_kit",
        "title": "B2B Cold Outbound & Founder LinkedIn Engine",
        "description": "Enrichment webhooks, 30 proven cold email sequences & reply triage.",
        "category": "GTM / Sales",
        "base_votes": 24,
    },
    {
        "id": "expo_mobile_saas_kit",
        "title": "React Native (Expo) + Subscription Paywall Starter",
        "description": "RevenueCat/Razorpay paywalls, push notifications & auth boilerplate.",
        "category": "Mobile App",
        "base_votes": 19,
    },
]
_WISHLIST_IDS = {item["id"] for item in DEFAULT_WISHLIST_IDEAS}


@saas_market_bp.route("/api/saas-market/wishlist", methods=["GET"])
def get_market_wishlist():
    """Return candidate next-kit ideas ordered by live founder upvotes."""
    vote_counts = {}
    try:
        db = firestore.client()
        for doc in db.collection("market_wishlist_votes").stream():
            d = doc.to_dict() or {}
            vote_counts[doc.id] = int(d.get("votes", 0) or 0)
    except Exception:
        pass

    ideas = []
    for item in DEFAULT_WISHLIST_IDEAS:
        votes = item["base_votes"] + vote_counts.get(item["id"], 0)
        ideas.append({
            "id": item["id"],
            "title": item["title"],
            "description": item["description"],
            "category": item["category"],
            "votes": votes,
        })
    ideas.sort(key=lambda x: x["votes"], reverse=True)
    return jsonify({"success": True, "ideas": ideas})


@saas_market_bp.route("/api/saas-market/wishlist/vote", methods=["POST"])
@limiter.limit("20 per hour")
def vote_market_wishlist():
    """Upvote a candidate digital product idea."""
    data = request.get_json(silent=True) or {}
    idea_id = validate_doc_id(data.get("idea_id"))
    if not idea_id or idea_id not in _WISHLIST_IDS:
        return jsonify({"success": False, "error": "Invalid wishlist idea ID."}), 400

    base = next(i["base_votes"] for i in DEFAULT_WISHLIST_IDEAS if i["id"] == idea_id)
    try:
        db = firestore.client()
        doc_ref = db.collection("market_wishlist_votes").document(idea_id)
        doc_ref.set({
            "votes": firestore.Increment(1),
            "updated_at": firestore.SERVER_TIMESTAMP,
        }, merge=True)
        snap = doc_ref.get()
        stored = int((snap.to_dict() or {}).get("votes", 0) or 0) if snap.exists else 1
        return jsonify({"success": True, "idea_id": idea_id, "votes": base + stored})
    except Exception as e:
        print(f"[ERROR] vote_market_wishlist failed: {e}")
        return jsonify({"success": False, "error": "Failed to record vote."}), 500


@saas_market_bp.route("/api/saas-market/wishlist/request", methods=["POST"])
@limiter.limit("5 per hour")
def request_market_wishlist_kit():
    """Allow founders to submit custom kit requests directly to Firestore."""
    data = request.get_json(silent=True) or {}
    title = str(data.get("title") or "").strip()[:120]
    details = str(data.get("details") or "").strip()[:1000]
    email = str(data.get("email") or "").strip().lower()[:150]
    budget = str(data.get("budget") or "").strip()[:40]

    if len(title) < 4 or len(details) < 8:
        return jsonify({"success": False, "error": "Please describe what kit you need (min 4 char title, 8 char details)."}), 400

    try:
        db = firestore.client()
        db.collection("market_wishlist_requests").add({
            "title": title,
            "details": details,
            "email": email,
            "budget": budget,
            "created_at": firestore.SERVER_TIMESTAMP,
        })
        return jsonify({
            "success": True,
            "message": "Request logged! We prioritize building the most requested founder kits.",
        })
    except Exception as e:
        print(f"[ERROR] request_market_wishlist_kit failed: {e}")
        return jsonify({"success": False, "error": "Failed to submit kit request."}), 500
