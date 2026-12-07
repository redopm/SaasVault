"""
Comprehensive Backend API & Utility Test Suite for SaasVault.
Uses an in-memory FakeFirestore + mocked Firebase Auth/Razorpay/Gemini so tests
run fast, deterministically, and without touching production data.
"""
import copy
import io
import json
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import pytest

# Ensure backend directory is importable
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


# ─── In-Memory Fake Firestore Implementation ───────────────────────────────────
class FakeSnapshot:
    def __init__(self, doc_id, data, reference=None):
        self.id = doc_id
        self._data = copy.deepcopy(data) if data is not None else None
        self.exists = data is not None
        self.reference = reference

    def to_dict(self):
        return copy.deepcopy(self._data) if self._data is not None else None

    def get(self, field):
        if self._data is None:
            return None
        return self._data.get(field)


class FakeDocRef:
    def __init__(self, col_dict, doc_id):
        self._col = col_dict
        self.id = doc_id

    def get(self, transaction=None):
        return FakeSnapshot(self.id, self._col.get(self.id), reference=self)

    def set(self, data, merge=False):
        existing = (self._col.get(self.id) or {}) if merge else {}
        resolved = _resolve_sentinels(data, existing)
        if merge and self.id in self._col:
            self._col[self.id].update(resolved)
        else:
            self._col[self.id] = resolved

    def update(self, data):
        if self.id not in self._col:
            raise KeyError(f"Document {self.id} not found")
        resolved = _resolve_sentinels(data, self._col[self.id])
        self._col[self.id].update(resolved)

    def delete(self):
        self._col.pop(self.id, None)


def _resolve_sentinels(data, existing):
    from firebase_admin import firestore as fb_fs
    out = {}
    for k, v in data.items():
        if v is fb_fs.SERVER_TIMESTAMP:
            out[k] = datetime.now(timezone.utc)
        elif hasattr(v, "value") and type(v).__name__ == "Increment":
            out[k] = (existing.get(k, 0) or 0) + v.value
        elif hasattr(v, "values") and type(v).__name__ == "ArrayUnion":
            cur = list(existing.get(k, []) or [])
            for item in v.values:
                if item not in cur:
                    cur.append(item)
            out[k] = cur
        else:
            out[k] = copy.deepcopy(v)
    return out


class FakeQuery:
    def __init__(self, col_dict, filters=None, limit_n=None):
        self._col = col_dict
        self._filters = filters or []
        self._limit = limit_n

    def where(self, field, op, value):
        return FakeQuery(self._col, [*self._filters, (field, op, value)], self._limit)

    def limit(self, n):
        return FakeQuery(self._col, self._filters, n)

    def _match(self):
        results = []
        for doc_id, data in self._col.items():
            ok = True
            for field, op, value in self._filters:
                if op == "==" and data.get(field) != value:
                    ok = False
                    break
            if ok:
                results.append(FakeSnapshot(doc_id, data, reference=FakeDocRef(self._col, doc_id)))
        if self._limit is not None:
            results = results[: self._limit]
        return results

    def stream(self):
        return iter(self._match())

    def get(self):
        return self._match()


class FakeCollection:
    def __init__(self, store_dict):
        self._store = store_dict

    def document(self, doc_id=None):
        if doc_id is None:
            doc_id = f"auto_{len(self._store) + 1}"
        return FakeDocRef(self._store, doc_id)

    def add(self, data):
        doc_id = f"auto_{len(self._store) + 1}"
        ref = FakeDocRef(self._store, doc_id)
        ref.set(data)
        return None, ref

    def where(self, field, op, value):
        return FakeQuery(self._store).where(field, op, value)

    def stream(self):
        return FakeQuery(self._store).stream()


class FakeTransaction:
    def get(self, doc_ref):
        return doc_ref.get()

    def set(self, doc_ref, data, merge=False):
        doc_ref.set(data, merge=merge)

    def update(self, doc_ref, data):
        doc_ref.update(data)


class FakeFirestore:
    def __init__(self):
        self.collections = {}

    def collection(self, name):
        if name not in self.collections:
            self.collections[name] = {}
        return FakeCollection(self.collections[name])

    def transaction(self):
        return FakeTransaction()


# Patch @firestore.transactional to work cleanly with FakeTransaction
from firebase_admin import firestore as _fb_fs


def _fake_transactional(fn):
    def wrapper(transaction, *args, **kwargs):
        return fn(transaction, *args, **kwargs)
    return wrapper


_fb_fs.transactional = _fake_transactional


@pytest.fixture
def fake_db():
    return FakeFirestore()


@pytest.fixture
def client(fake_db, monkeypatch):
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_test_secret")
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "whsec_test_123")
    monkeypatch.setenv("ADMIN_EMAILS", "admin@example.com")

    import app as flask_app_mod
    import routes.auth as auth_mod

    # Ensure auth uses our test admin list
    auth_mod._ADMIN_EMAILS = {"admin@example.com"}

    def _verify_token(token, check_revoked=False):
        if token == "user_token":
            return {"uid": "uid_user_1", "email": "user@example.com"}
        if token == "user2_token":
            return {"uid": "uid_user_2", "email": "user2@example.com"}
        if token == "admin_token":
            return {"uid": "uid_admin", "email": "admin@example.com"}
        raise ValueError("Invalid token")

    monkeypatch.setattr("firebase_admin.auth.verify_id_token", _verify_token)
    monkeypatch.setattr("firebase_admin.firestore.client", lambda: fake_db)

    # Clear rate limiter storage between tests
    flask_app_mod.limiter.reset()
    flask_app_mod.app.config["TESTING"] = True
    return flask_app_mod.app.test_client()


def auth_headers(token="user_token"):
    return {"Authorization": f"Bearer {token}"}


# ─── 1. Health & Auth Guard Tests ──────────────────────────────────────────────
def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.get_json()
    assert body["success"] is True
    assert body["status"] == "ok"


def test_protected_routes_require_auth(client):
    assert client.get("/api/user/profile").status_code == 401
    assert client.post("/api/arch-kit/generate", json={"description": "React + Flask"}).status_code == 401
    assert client.get("/api/prompt-vault/prompts").status_code == 401
    assert client.post("/api/tools/dev-portfolio/generate", json={"bio": "10 years exp"}).status_code == 401


# ─── 2. User Init, Profile & Contact Sales ─────────────────────────────────────
def test_user_init_grants_25_credits_once_and_contact_sales(client, fake_db):
    r1 = client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())
    assert r1.status_code == 200
    assert r1.get_json()["created"] is True
    assert r1.get_json()["data"]["vault_credits"] == 25

    # Simulate credit change; second /init must NOT reset credits
    fake_db.collections["users"]["uid_user_1"]["vault_credits"] = 100
    r2 = client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())
    assert r2.status_code == 200
    assert r2.get_json()["created"] is False
    assert r2.get_json()["data"]["vault_credits"] == 100

    # Contact sales
    cs = client.post(
        "/api/contact-sales",
        json={"name": "Bob", "email": "bob@acme.io", "company": "Acme", "team_size": "25", "message": "Need SSO plan"},
    )
    assert cs.status_code == 200
    assert len(fake_db.collections["sales_inquiries"]) == 1


# ─── 3. ArchKit Generation, Refund Exploit Prevention & History ────────────────
def test_arch_kit_refund_exploit_blocked_and_valid_refund_works(client, fake_db):
    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    # Exploit attempt: refund without a job_id
    r_no_job = client.post("/api/arch-kit/refund", json={"reason": "hack"}, headers=auth_headers())
    assert r_no_job.status_code == 400
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    # Exploit attempt: refund fake job_id
    r_fake = client.post("/api/arch-kit/refund", json={"job_id": "fake-id"}, headers=auth_headers())
    assert r_fake.status_code == 404
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    # Valid generation (deducts 15 -> leaves 10)
    with patch("routes.arch_kit_routes.generate_text", return_value="```mermaid\nflowchart TD\nA-->B\n```"):
        gen = client.post(
            "/api/arch-kit/generate",
            json={"description": "A React frontend talking to a Flask backend", "diagram_type": "flowchart"},
            headers=auth_headers(),
        )
    assert gen.status_code == 200
    gen_data = gen.get_json()
    job_id = gen_data["job_id"]
    assert gen_data["mermaid_code"].startswith("flowchart TD")
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 10

    # Cross-user refund attempt must return 403
    client.post("/api/user/init", json={"name": "Eve"}, headers=auth_headers("user2_token"))
    r_other = client.post("/api/arch-kit/refund", json={"job_id": job_id}, headers=auth_headers("user2_token"))
    assert r_other.status_code == 403

    # First valid refund succeeds (10 -> 25)
    r_ok = client.post("/api/arch-kit/refund", json={"job_id": job_id, "reason": "parse_error"}, headers=auth_headers())
    assert r_ok.status_code == 200
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    # Replay refund for same job_id must fail (credits stay 25!)
    r_replay = client.post("/api/arch-kit/refund", json={"job_id": job_id}, headers=auth_headers())
    assert r_replay.status_code == 400
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    # History endpoint lists job
    hist = client.get("/api/arch-kit/history", headers=auth_headers())
    assert hist.status_code == 200
    assert len(hist.get_json()["history"]) == 1


# ─── 4. Payments: Monthly, Yearly, Pro Unlock & Webhook ────────────────────────
def test_payment_yearly_pro_unlock_and_webhook(client, fake_db):
    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())

    fake_rzp = MagicMock()
    fake_rzp.order.create.return_value = {"id": "order_yr_9588"}
    fake_rzp.utility.verify_payment_signature.return_value = True
    fake_rzp.utility.verify_webhook_signature.return_value = True

    with patch("routes.payment_routes._get_razorpay_client", return_value=(fake_rzp, "rzp_test_key")):
        # Yearly Pro plan = 799 * 12 = 9588
        co = client.post(
            "/api/payment/create-order",
            json={"type": "credits", "amount": 9588},
            headers=auth_headers(),
        )
        assert co.status_code == 200
        assert co.get_json()["amount"] == 958800

        # Verify payment
        vp = client.post(
            "/api/payment/verify",
            json={
                "razorpay_order_id": "order_yr_9588",
                "razorpay_payment_id": "pay_12345",
                "razorpay_signature": "sig_valid",
            },
            headers=auth_headers(),
        )
        assert vp.status_code == 200

        user_doc = fake_db.collections["users"]["uid_user_1"]
        assert user_doc["vault_credits"] == 25 + 36000
        assert user_doc["isPro"] is True
        assert user_doc["plan_tier"] == "pro"
        assert len(fake_db.collections["payment_transactions"]) == 1

        # Replay via webhook must NOT double-credit!
        wh = client.post(
            "/api/payment/webhook",
            data=json.dumps({
                "event": "payment.captured",
                "payload": {"payment": {"entity": {"id": "pay_12345", "order_id": "order_yr_9588"}}},
            }),
            content_type="application/json",
            headers={"X-Razorpay-Signature": "wh_sig"},
        )
        assert wh.status_code == 200
        assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25 + 36000


# ─── 5. Prompt Vault (126 Prompts + Pro Gate) ─────────────────────────────────
def test_prompt_vault_access_and_126_prompts(client, fake_db):
    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())

    # Free user denied (403)
    res_free = client.get("/api/prompt-vault/prompts", headers=auth_headers())
    assert res_free.status_code == 403

    # Pro user allowed and receives 126 prompts
    fake_db.collections["users"]["uid_user_1"]["isPro"] = True
    res_pro = client.get("/api/prompt-vault/prompts", headers=auth_headers())
    assert res_pro.status_code == 200
    prompts = res_pro.get_json()["prompts"]
    assert len(prompts) == 126


# ─── 6. Marketplace Catalog, Purchase & Missing Blob Handling ────────────────────
def test_market_catalog_and_download_blob_check(client, fake_db):
    cat = client.get("/api/saas-market/products")
    assert cat.status_code == 200
    assert "ecommerce_ui_kit" in cat.get_json()["products"]

    # Seed purchase with 0 downloads
    fake_db.collections.setdefault("saas_vault_purchases", {})["p1"] = {
        "uid": "uid_user_1",
        "product_id": "ecommerce_ui_kit",
        "product_name": "E-commerce Dashboard UI Kit",
        "price_inr": 999,
        "download_count": 0,
    }

    mock_blob = MagicMock()
    mock_blob.exists.return_value = False
    mock_bucket = MagicMock()
    mock_bucket.blob.return_value = mock_blob

    with patch("firebase_admin.storage.bucket", return_value=mock_bucket):
        res_missing = client.get("/api/saas-market/download/ecommerce_ui_kit", headers=auth_headers())
        assert res_missing.status_code == 404
        # Missing blob must NOT consume a download slot!
        assert fake_db.collections["saas_vault_purchases"]["p1"]["download_count"] == 0

        mock_blob.exists.return_value = True
        mock_blob.generate_signed_url.return_value = "https://signed.example.com/kit.zip"
        res_ok = client.get("/api/saas-market/download/ecommerce_ui_kit", headers=auth_headers())
        assert res_ok.status_code == 200
        assert res_ok.get_json()["url"] == "https://signed.example.com/kit.zip"
        assert fake_db.collections["saas_vault_purchases"]["p1"]["download_count"] == 1


# ─── 7. PitchKing Cloud Decks + PPTX Generator (including custom & split) ──────
def test_pitchking_cloud_decks_and_pptx_generator(client, fake_db):
    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())

    sample_deck = {
        "slides": [
            {"type": "title", "companyName": "AcmeAI", "tagline": "Fast decks", "tag": "AI"},
            {"type": "split", "tag": "THE PROBLEM", "title": "Slow decks", "content": "Takes hours", "items": ["Stat 1"], "imageUrl": ""},
            {"type": "chart", "tag": "GROWTH", "title": "MoM", "chartType": "line", "data": [{"label": "Jan", "value": 10}, {"label": "Feb", "value": 25}]},
            {"type": "custom", "blocks": [{"type": "heading", "content": "Appendix"}, {"type": "text", "content": "Extra notes"}]},
        ]
    }

    # Save deck
    sv = client.post(
        "/api/pitchking/decks",
        json={"title": "Acme Seed", "theme": "aurora", "deck_data": sample_deck},
        headers=auth_headers(),
    )
    assert sv.status_code == 200
    deck_id = sv.get_json()["deck_id"]

    # List decks
    ls = client.get("/api/pitchking/decks", headers=auth_headers())
    assert ls.status_code == 200
    assert len(ls.get_json()["decks"]) == 1

    # PPTX generator works cleanly on all slide types including custom
    from utils.pptx_generator import generate_pptx
    out_path = os.path.join(tempfile.gettempdir(), "test_pitchking_out.pptx")
    try:
        assert generate_pptx(sample_deck, "aurora", out_path) is True
        assert os.path.exists(out_path) and os.path.getsize(out_path) > 5000
    finally:
        if os.path.exists(out_path):
            os.remove(out_path)

    # Delete deck
    dl = client.delete(f"/api/pitchking/decks/{deck_id}", headers=auth_headers())
    assert dl.status_code == 200


# ─── 8. Three New AI Tools (Dev Portfolio, Lead Magnet, Notion Workspace) ──────
def test_three_new_ai_tools(client, fake_db):
    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())
    fake_db.collections["users"]["uid_user_1"]["vault_credits"] = 100

    # 1. Dev Portfolio (15 credits)
    portfolio_json = json.dumps({
        "name": "Alice Dev",
        "headline": "Staff Engineer",
        "about": "Builds scalable systems.",
        "skills": ["Python", "React"],
        "projects": [{"name": "Vault", "description": "SaaS kit", "impact": "1k stars"}],
        "experience": [{"role": "Senior", "company": "Acme", "period": "2023-2026", "summary": "Led core API"}],
        "contact": "alice@example.com",
    })
    with patch("routes.vault_tools_routes._fetch_github_context", return_value={}), \
         patch("routes.vault_tools_routes.generate_text", return_value=portfolio_json):
        r1 = client.post(
            "/api/tools/dev-portfolio/generate",
            json={"github_username": "alice", "role": "Staff Engineer", "bio": "10 years building cloud infra"},
            headers=auth_headers(),
        )
    assert r1.status_code == 200
    assert "<html" in r1.get_json()["html_code"].lower()
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 85

    # 2. Lead Magnet (20 credits)
    wp_json = json.dumps({
        "title": "Churn Playbook 2026",
        "subtitle": "Retention Guide",
        "executive_summary": "Summary text",
        "chapters": [{"number": 1, "title": "Intro", "key_takeaway": "Act early", "body": "Details", "bullets": ["B1"]}],
        "action_checklist": ["Audit onboarding"],
        "cta_section": {"headline": "Talk to us", "description": "Get demo", "button_text": "Book Demo"},
    })
    with patch("routes.vault_tools_routes.generate_text", return_value=wp_json):
        r2 = client.post(
            "/api/tools/lead-magnet/generate",
            json={"product_name": "RevPulse", "topic": "Reducing B2B SaaS churn with AI"},
            headers=auth_headers(),
        )
    assert r2.status_code == 200
    assert "# Churn Playbook 2026" in r2.get_json()["markdown"]
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 65

    # 3. Notion Workspace (15 credits)
    ws_json = json.dumps({
        "workspace_name": "Acme OS",
        "overview": "Company operating system",
        "pages": [{"icon": "🚀", "title": "Roadmap", "category": "Product", "description": "Q1-Q4", "markdown_content": "# Roadmap"}],
        "databases": [{"name": "Tasks", "purpose": "Track sprints", "properties": [{"name": "Status", "type": "Select"}], "sample_rows": []}],
        "onboarding_sops": ["Day 1 setup"],
    })
    with patch("routes.vault_tools_routes.generate_text", return_value=ws_json):
        r3 = client.post(
            "/api/tools/notion-workspace/generate",
            json={"company_name": "Acme", "industry": "SaaS"},
            headers=auth_headers(),
        )
    assert r3.status_code == 200
    assert "Acme OS" in r3.get_json()["combined_markdown"]
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 50


def test_prompt_vault_preview_public(client):
    r = client.get("/api/prompt-vault/preview")
    assert r.status_code == 200
    data = r.get_json()
    assert data["success"] is True
    assert data["total_count"] >= 100
    assert len(data["free_prompts"]) == 6
    for p in data["free_prompts"]:
        assert p.get("promptText")
    assert len(data["locked_previews"]) > 0
    for locked in data["locked_previews"]:
        assert "promptText" not in locked


def test_validate_coupon_endpoint(client):
    ok = client.post(
        "/api/payment/validate-coupon",
        json={"coupon_code": "LAUNCH20", "amount": 999, "type": "credits"},
    )
    assert ok.status_code == 200
    ok_data = ok.get_json()
    assert ok_data["success"] is True
    assert ok_data["coupon_code"] == "LAUNCH20"
    assert ok_data["discount_amount"] > 0
    assert ok_data["final_amount"] < 999

    bad = client.post(
        "/api/payment/validate-coupon",
        json={"coupon_code": "DOESNOTEXIST", "amount": 999, "type": "credits"},
    )
    assert bad.status_code == 400
    assert bad.get_json()["success"] is False


def test_market_products_enriched_metadata(client):
    r = client.get("/api/saas-market/products")
    assert r.status_code == 200
    data = r.get_json()
    assert data["success"] is True
    products = data["products"]
    assert len(products) == 19
    live_products = [p for p in products.values() if not p.get("isComingSoon")]
    assert len(live_products) == 19
    assert products["landing_kit_saas"]["price_inr"] == 499
    assert products["vibe_coding_rules_pack"]["price_inr"] == 499
    assert products["n8n_ai_automation_pack"]["price_inr"] == 999
    assert products["agency_onboarding_kit"]["price_inr"] == 999
    assert products["fullstack_saas_boilerplate"]["price_inr"] == 1999
    assert products["ai_rag_saas_boilerplate"]["price_inr"] == 1999
    assert products["all_access_mega_bundle"]["price_inr"] == 2999
    assert products["all_access_mega_bundle"]["is_bundle"] is True
    assert products["saas_financial_model_kit"]["demo_url"] == "/demo/financial-simulator"
    assert products["ai_rag_saas_boilerplate"]["demo_url"] == "/demo/ai-rag-workspace"
    assert products["n8n_ai_automation_pack"]["demo_url"] == "/demo/n8n-workflows"
    assert products["vibe_coding_rules_pack"]["demo_url"] == "/demo/vibe-coding-rules"
    for prod in live_products:
        assert prod.get("preview_image", "").startswith("/previews/")
        assert prod.get("file_size_label")
        assert prod.get("category")
        assert prod.get("hours_saved")
        assert isinstance(prod.get("tech_stack"), list) and len(prod["tech_stack"]) > 0
        assert isinstance(prod.get("zip_contents"), list) and len(prod["zip_contents"]) > 0


def test_email_sender_mocked_smtp(monkeypatch):
    from utils import email_sender

    monkeypatch.setenv("SMTP_EMAIL", "test-sender@example.com")
    monkeypatch.setenv("SMTP_PASSWORD", "test-app-password")

    sent_messages = []

    class FakeSMTP:
        def __init__(self, host, port, timeout=15):
            self.host = host
            self.port = port

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def starttls(self):
            return None

        def login(self, user, pwd):
            assert user == "test-sender@example.com"
            assert pwd == "test-app-password"

        def sendmail(self, from_addr, to_addrs, raw_msg):
            sent_messages.append((from_addr, to_addrs, raw_msg))

    with patch("smtplib.SMTP", FakeSMTP):
        ok = email_sender.send_purchase_receipt(
            to_email="buyer@example.com",
            item_name="Growth Plan (500 Vault Credits)",
            amount_inr=999,
            payment_id="pay_test_123",
            credits_awarded=500,
            is_market_product=False,
        )
    assert ok is True
    assert len(sent_messages) == 1
    assert sent_messages[0][1] == ["buyer@example.com"]
    assert "Growth" in sent_messages[0][2]


def test_phase_a_tool_upgrades(client, fake_db):
    import io
    import zipfile

    # 1. Notion Export ZIP (.md pages + .csv databases)
    ws_payload = {
        "workspace_name": "Acme Vault OS",
        "overview": "Company system",
        "pages": [{"icon": "🚀", "title": "Roadmap", "markdown_content": "# Q1 Goals\n- Launch"}],
        "databases": [
            {
                "name": "CRM Leads",
                "properties": [{"name": "Company", "type": "Title"}, {"name": "Stage", "type": "Select"}],
                "sample_rows": [{"Company": "BetaCorp", "Stage": "Demo"}],
            }
        ],
    }
    zip_res = client.post("/api/tools/notion-workspace/export-zip", json={"workspace": ws_payload})
    assert zip_res.status_code == 200
    assert zip_res.mimetype == "application/zip"
    with zipfile.ZipFile(io.BytesIO(zip_res.data)) as zf:
        names = zf.namelist()
        assert "00_README_Notion_Import.md" in names
        assert any(n.startswith("pages/") and n.endswith(".md") for n in names)
        assert any(n.startswith("databases/") and n.endswith(".csv") for n in names)

    # 2. DevPortfolio returns resume_html & renders tech/url
    client.post("/api/user/init", headers=auth_headers())
    fake_db.collections["users"]["uid_user_1"]["vault_credits"] = 200
    port_json = json.dumps({
        "name": "Dev One",
        "headline": "Principal Engineer",
        "about": "Distributed systems",
        "skills": ["Python", "React"],
        "projects": [{"name": "API Gateway", "description": "Fast proxy", "impact": "10ms p99", "tech": ["Go"], "url": "https://github.com/devone/gw"}],
        "experience": [{"role": "Staff Eng", "company": "CloudCo", "period": "2024", "summary": "Led core infra"}],
        "contact": "dev@example.com",
    })
    with patch("routes.vault_tools_routes.generate_text", return_value=port_json), patch("routes.vault_tools_routes._fetch_github_context", return_value={"profile": {"avatar_url": "https://avatars.githubusercontent.com/u/1", "followers": 42, "public_repos": 12}}):
        pr = client.post("/api/tools/dev-portfolio/generate", json={"github_username": "devone"}, headers=auth_headers())
    assert pr.status_code == 200
    pr_data = pr.get_json()
    assert "resume_html" in pr_data and "Principal Engineer" in pr_data["resume_html"]
    assert "https://github.com/devone/gw" in pr_data["html_code"]
    assert "https://avatars.githubusercontent.com/u/1" in pr_data["html_code"]

    # 3. LeadMagnet returns cover-page HTML & linkedin_carousel
    lm_json = json.dumps({
        "title": "Churn Playbook",
        "subtitle": "2026 Guide",
        "executive_summary": "Reduce churn.",
        "chapters": [{"number": i, "title": f"Ch {i}", "key_takeaway": "Key", "body": "Body", "bullets": ["A"]} for i in range(1, 7)],
        "action_checklist": ["Step 1"],
        "cta_section": {"headline": "Act", "description": "Now", "button_text": "Demo"},
        "linkedin_carousel": [{"slide": i, "headline": f"H{i}", "body": f"B{i}"} for i in range(1, 6)],
    })
    with patch("routes.vault_tools_routes.generate_text", return_value=lm_json):
        lr = client.post("/api/tools/lead-magnet/generate", json={"product_name": "RevAI", "topic": "Reduce SaaS churn by 35%", "accent_color": "#2563eb"}, headers=auth_headers())
    assert lr.status_code == 200
    lr_data = lr.get_json()
    assert len(lr_data["linkedin_carousel"]) == 5
    assert "#2563eb" in lr_data["html_code"]

    # 4. ArchKit fix-syntax & spec-pack
    with patch("routes.arch_kit_routes.generate_text", return_value="flowchart TD\n  A-->B"):
        fx = client.post("/api/arch-kit/fix-syntax", json={"mermaid_code": "flowchart TD A->", "error_message": "Parse err"}, headers=auth_headers())
    assert fx.status_code == 200 and "flowchart TD" in fx.get_json()["mermaid_code"]

    spec_json = json.dumps({
        "sql_schema": "CREATE TABLE items (id INT PRIMARY KEY);",
        "api_endpoints": [{"method": "GET", "path": "/api/items", "auth": "JWT", "purpose": "List"}],
        "cloud_cost_estimate": [{"component": "API", "tier": "VPS", "monthly_usd": "$10"}],
        "scaling_notes": ["Add Redis cache"],
    })
    with patch("routes.arch_kit_routes.generate_text", return_value=spec_json):
        sp = client.post("/api/arch-kit/spec-pack", json={"description": "Simple REST API with Postgres"}, headers=auth_headers())
    assert sp.status_code == 200 and "CREATE TABLE items" in sp.get_json()["spec_pack"]["sql_schema"]

    # 5. PitchKing share deck link + public viewer + VC critique
    save_r = client.post("/api/pitchking/decks", json={"title": "Seed Deck", "deck_data": {"slides": [{"type": "title", "companyName": "SeedCo"}]}}, headers=auth_headers())
    assert save_r.status_code == 200
    deck_id = save_r.get_json()["deck_id"]

    share_r = client.post(f"/api/pitchking/decks/{deck_id}/share", headers=auth_headers())
    assert share_r.status_code == 200
    share_id = share_r.get_json()["share_id"]

    pub_r = client.get(f"/api/pitchking/shared/{share_id}")
    assert pub_r.status_code == 200
    pub_data = pub_r.get_json()
    assert pub_data["title"] == "Seed Deck"
    assert pub_data["views"] >= 1
    assert "uid" not in pub_data

    crit_json = json.dumps({"score": 82, "verdict": "Solid seed narrative", "strengths": ["Clear TAM"], "red_flags": ["Needs cohort retention"], "slide_fixes": []})
    with patch("routes.pitchking_routes.generate_text", return_value=crit_json):
        cr = client.post("/api/pitchking/critique", json={"deck_data": {"slides": [{"type": "title"}]}}, headers=auth_headers())
    assert cr.status_code == 200 and cr.get_json()["critique"]["score"] == 82


def test_mega_bundle_unlocks_all_kits_and_new_credit_plans(client, fake_db):
    from routes.saas_market_routes import fulfill_market_order_tx

    client.post("/api/user/init", headers=auth_headers())
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    fake_db.collection("pending_saas_market_orders").document("ord_bundle_1").set({
        "uid": "uid_user_1",
        "product_id": "all_access_mega_bundle",
        "amount": 299900,
        "status": "pending",
    })
    already, prod = fulfill_market_order_tx(
        fake_db,
        "ord_bundle_1",
        "pay_bundle_1",
        "uid_user_1",
        {"product_id": "all_access_mega_bundle", "amount": 299900},
    )
    assert already is False and prod["is_bundle"] is True
    assert fake_db.collections["users"]["uid_user_1"]["isPro"] is True
    assert fake_db.collections["users"]["uid_user_1"]["hasAllAccessBundle"] is True
    assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 525

    # Owning Mega Bundle authorizes downloading individual Storage kits
    class FakeBlob:
        def exists(self):
            return True

        def generate_signed_url(self, expiration):
            return "https://signed.example.com/fullstack_saas_boilerplate.zip"

    class FakeBucket:
        def blob(self, name):
            return FakeBlob()

    with patch("routes.saas_market_routes.storage.bucket", return_value=FakeBucket()):
        dl = client.get("/api/saas-market/download/fullstack_saas_boilerplate", headers=auth_headers())
    assert dl.status_code == 200
    assert "signed.example.com" in dl.get_json()["url"]

    # New credit plans (249 Weekend Pass / 699 Pro / 2499 Creator)
    fake_rzp = MagicMock()
    fake_rzp.order.create.return_value = {"id": "ord_weekend_249"}
    with patch("routes.payment_routes._get_razorpay_client", return_value=(fake_rzp, "rzp_test_1")):
        w = client.post("/api/payment/create-order", json={"amount": 249, "credits": 250, "type": "credits"}, headers=auth_headers())
    assert w.status_code == 200 and w.get_json()["amount"] == 24900


# ─── 9. Security Hardening Regression Tests ─────────────────────────────────────
def test_security_ssrf_and_github_validation():
    from utils.security import is_safe_public_http_url, validate_github_username

    # Block private, loopback, Oracle/AWS IMDS, and dangerous schemes
    assert is_safe_public_http_url("http://169.254.169.254/opc/v2/instance/") is False
    assert is_safe_public_http_url("http://127.0.0.1:10001/api/health") is False
    assert is_safe_public_http_url("http://10.0.0.1/admin") is False
    assert is_safe_public_http_url("file:///etc/passwd") is False
    assert is_safe_public_http_url("javascript:alert(1)") is False
    assert is_safe_public_http_url("https://user:pass@example.com/img.png") is False

    # Allow mocked public global IP
    fake_addr = [(2, 1, 6, "", ("151.101.1.69", 0))]
    with patch("utils.security.socket.getaddrinfo", return_value=fake_addr):
        assert is_safe_public_http_url("https://images.unsplash.com/photo-1.jpg") is True

    # GitHub username validation
    assert validate_github_username("../../orgs/evil") is None
    assert validate_github_username("user/repo") is None
    assert validate_github_username("") is None
    assert validate_github_username("redopm") == "redopm"
    assert validate_github_username("@octo-cat") == "octo-cat"


def test_security_payment_and_pro_expiry_hardening(client, fake_db):
    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())

    # 1. Empty cart must be rejected (400), never creating a FREE_ order
    fake_rzp = MagicMock()
    with patch("routes.payment_routes._get_razorpay_client", return_value=(fake_rzp, "rzp_test_key")):
        empty_cart = client.post(
            "/api/payment/create-order",
            json={"type": "cart", "items": []},
            headers=auth_headers(),
        )
        assert empty_cart.status_code == 400
        assert "pending_orders" not in fake_db.collections or len(fake_db.collections["pending_orders"]) == 0

    # 2. Webhook amount mismatch must be rejected (400) and NOT grant credits
    fake_db.collection("pending_orders").document("ord_sec_999").set({
        "uid": "uid_user_1",
        "amount": 958800,
        "expected_credits": 36000,
        "plan_months": 12,
        "grant_pro": True,
        "plan_tier": "pro",
        "type": "credits",
    })
    fake_rzp.utility.verify_webhook_signature.return_value = True
    with patch("routes.payment_routes._get_razorpay_client", return_value=(fake_rzp, "rzp_test_key")):
        wh_bad = client.post(
            "/api/payment/webhook",
            data=json.dumps({
                "event": "payment.captured",
                "payload": {"payment": {"entity": {"id": "pay_bad", "order_id": "ord_sec_999", "status": "captured", "amount": 100}}},
            }),
            content_type="application/json",
            headers={"X-Razorpay-Signature": "wh_sig"},
        )
        assert wh_bad.status_code == 400
        assert fake_db.collections["users"]["uid_user_1"]["vault_credits"] == 25

    # 3. Expired Pro status must lose Prompt Vault access unless hasAllAccessBundle=True
    fake_db.collections["users"]["uid_user_1"]["isPro"] = True
    fake_db.collections["users"]["uid_user_1"]["proExpiry"] = datetime.now(timezone.utc) - timedelta(days=2)
    r_expired = client.get("/api/prompt-vault/prompts", headers=auth_headers())
    assert r_expired.status_code == 403

    fake_db.collections["users"]["uid_user_1"]["hasAllAccessBundle"] = True
    r_bundle = client.get("/api/prompt-vault/prompts", headers=auth_headers())
    assert r_bundle.status_code == 200

    fake_db.collections["users"]["uid_user_1"]["hasAllAccessBundle"] = False
    fake_db.collections["users"]["uid_user_1"]["proExpiry"] = datetime.now(timezone.utc) + timedelta(days=10)
    r_future = client.get("/api/prompt-vault/prompts", headers=auth_headers())
    assert r_future.status_code == 200


def test_security_headers_csv_and_input_validation(client, fake_db):
    import zipfile

    client.post("/api/user/init", json={"name": "Alice"}, headers=auth_headers())

    # 1. Security headers + Cache-Control: no-store on sensitive endpoints
    prof = client.get("/api/user/profile", headers=auth_headers())
    assert prof.status_code == 200
    assert prof.headers.get("X-Content-Type-Options") == "nosniff"
    assert prof.headers.get("X-Frame-Options") == "DENY"
    assert prof.headers.get("Cache-Control") == "no-store"

    # 2. Invalid UUID rejected on print-job endpoint
    bad_job = client.get("/api/pitchking/print-job/not-a-uuid")
    assert bad_job.status_code == 400

    # 3. Path traversal deck_id and >25 slides rejected
    bad_deck_id = client.post(
        "/api/pitchking/decks",
        json={"deck_id": "../bad", "deck_data": {"slides": [{"type": "title"}]}},
        headers=auth_headers(),
    )
    assert bad_deck_id.status_code == 400

    too_many_slides = client.post(
        "/api/pitchking/decks",
        json={"deck_data": {"slides": [{"type": "list"} for _ in range(30)]}},
        headers=auth_headers(),
    )
    assert too_many_slides.status_code == 400

    # 4. CSV formula injection neutralized
    ws_payload = {
        "workspace_name": "SecTest",
        "databases": [
            {
                "name": "Leads",
                "properties": [{"name": "Formula", "type": "Text"}],
                "sample_rows": [{"Formula": '=HYPERLINK("http://evil")'}],
            }
        ],
    }
    zip_res = client.post("/api/tools/notion-workspace/export-zip", json={"workspace": ws_payload})
    assert zip_res.status_code == 200
    with zipfile.ZipFile(io.BytesIO(zip_res.data)) as zf:
        csv_name = [n for n in zf.namelist() if n.endswith(".csv")][0]
        csv_text = zf.read(csv_name).decode("utf-8")
        assert "'=HYPERLINK" in csv_text


# ─── 10. Phase A Honest Metadata & Founder Demand Radar Wishlist ───────────────
def test_phase_a_honest_metadata_and_wishlist(client):
    cat = client.get("/api/saas-market/products")
    assert cat.status_code == 200
    products = cat.get_json()["products"]
    for pid, p in products.items():
        desc = (p.get("description") or "").lower()
        feats = " ".join(p.get("features") or []).lower()
        assert "figma" not in desc, f"Misleading figma claim in {pid} description"
        assert "figma" not in feats, f"Misleading figma claim in {pid} features"

    wl = client.get("/api/saas-market/wishlist")
    assert wl.status_code == 200
    ideas = wl.get_json()["ideas"]
    assert len(ideas) == 5

    bad_vote = client.post("/api/saas-market/wishlist/vote", json={"idea_id": "nonexistent_idea"})
    assert bad_vote.status_code == 400

    first_id = ideas[0]["id"]
    first_votes = ideas[0]["votes"]
    ok_vote = client.post("/api/saas-market/wishlist/vote", json={"idea_id": first_id})
    assert ok_vote.status_code == 200
    assert ok_vote.get_json()["votes"] == first_votes + 1

    bad_req = client.post("/api/saas-market/wishlist/request", json={"title": "hi", "details": "short"})
    assert bad_req.status_code == 400

    ok_req = client.post(
        "/api/saas-market/wishlist/request",
        json={
            "title": "WhatsApp Razorpay Billing Bot",
            "details": "Send instant WhatsApp invoices and failed payment retry links automatically.",
            "email": "founder@example.com",
            "budget": "₹999 ($12)",
        },
    )
    assert ok_req.status_code == 200
    assert ok_req.get_json()["success"] is True
