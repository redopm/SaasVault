import os
import secrets
from datetime import datetime, timezone
import firebase_admin.auth
import razorpay
from dateutil.relativedelta import relativedelta
from flask import Blueprint, request, jsonify, g
from firebase_admin import firestore
from routes.auth import require_auth
from extensions import limiter
from utils.security import validate_doc_id

payment_bp = Blueprint("payment_routes", __name__)


def _get_razorpay_client():
    """
    Lazily initialize Razorpay client so it reads env vars
    AFTER load_dotenv() has been called in app.py.
    """
    key_id = os.getenv("RAZORPAY_KEY_ID") or os.getenv("RAZORPAY_TEST_KEY_ID")
    key_secret = os.getenv("RAZORPAY_KEY_SECRET") or os.getenv("RAZORPAY_TEST_KEY_SECRET")
    if key_id and key_secret:
        return razorpay.Client(auth=(key_id, key_secret)), key_id
    return None, None


# Single source of truth for Credit & Pro packs: amount in INR -> plan config
CREDIT_PLANS = {
    249: {"credits": 250, "tier": "weekend_pack", "months": 0, "is_pro": False},
    499: {"credits": 1000, "tier": "starter", "months": 1, "is_pro": False},
    699: {"credits": 1500, "tier": "pro", "months": 1, "is_pro": True},
    999: {"credits": 3000, "tier": "pro", "months": 1, "is_pro": True},
    2499: {"credits": 10000, "tier": "creator", "months": 1, "is_pro": True},
    5999: {"credits": 20000, "tier": "creator", "months": 1, "is_pro": True},
    4788: {"credits": 12000, "tier": "starter", "months": 12, "is_pro": False},
    6588: {"credits": 18000, "tier": "pro", "months": 12, "is_pro": True},
    9588: {"credits": 36000, "tier": "pro", "months": 12, "is_pro": True},
    23988: {"credits": 120000, "tier": "creator", "months": 12, "is_pro": True},
    57588: {"credits": 240000, "tier": "creator", "months": 12, "is_pro": True},
}

SUBSCRIPTION_PLANS = {
    "quarterly": {"amount": 79, "months": 3, "tier": "pro", "is_pro": True},
    "halfyearly": {"amount": 149, "months": 6, "tier": "pro", "is_pro": True},
    "yearly": {"amount": 249, "months": 12, "tier": "pro", "is_pro": True},
}

# Centralized Secure Coupons
COUPONS = {
    "WELCOME50": {"type": "percent", "value": 50, "applicable_plans": ["quarterly"]},
    "IKKISH20": {"type": "percent", "value": 20, "applicable_plans": ["quarterly", "halfyearly", "yearly"]},
    "IKKISH30": {"type": "flat", "value": 20, "applicable_plans": ["yearly"]},
    "VAULT20": {"type": "percent", "value": 20, "applicable_plans": []},
    "LAUNCH20": {"type": "percent", "value": 20, "applicable_plans": []},
}


@payment_bp.route("/api/payment/validate-coupon", methods=["POST"])
@limiter.limit("20 per minute")
def validate_coupon():
    """Public helper so checkout UI can preview valid coupon discounts before Razorpay order creation."""
    data = request.get_json(silent=True) or {}
    code = (data.get("coupon_code") or "").strip().upper()
    order_type = data.get("type", "credits")
    plan = data.get("plan")
    try:
        amount = int(data.get("amount", 0))
    except (TypeError, ValueError):
        return jsonify({"success": False, "error": "Invalid amount"}), 400

    if not code or code not in COUPONS:
        return jsonify({"success": False, "error": "Invalid coupon code"}), 400
    if amount <= 0:
        return jsonify({"success": False, "error": "Invalid order amount"}), 400

    coupon = COUPONS[code]
    applicable_plans = coupon.get("applicable_plans", [])
    if applicable_plans and (order_type != "subscription" or plan not in applicable_plans):
        return jsonify({"success": False, "error": f"Coupon {code} is not valid for this plan"}), 400

    if coupon.get("type") == "percent":
        discount = round((amount * coupon.get("value", 0)) / 100)
        label = f"{coupon.get('value', 0)}% OFF"
    else:
        discount = int(coupon.get("value", 0))
        label = f"₹{discount} OFF"

    final_amount = max(0, amount - discount)
    return jsonify({
        "success": True,
        "coupon_code": code,
        "discount_amount": discount,
        "final_amount": final_amount,
        "label": label,
    })


def _apply_order_fulfillment_tx(db, order_id, payment_id, uid, pending_data):
    """
    Atomically mark order processed, grant credits/pro status, create market order
    if applicable, and record a payment_transactions entry.
    Returns True if already processed (replay), False if newly processed.
    """
    transaction = db.transaction()
    processed_ref = db.collection("processed_orders").document(order_id)
    user_ref = db.collection("users").document(uid)
    tx_log_ref = db.collection("payment_transactions").document(order_id)

    expected_credits = int(pending_data.get("expected_credits", 0) or 0)
    plan_months = int(pending_data.get("plan_months", 0) or 0)
    grant_pro = bool(pending_data.get("grant_pro", False))
    plan_tier = pending_data.get("plan_tier", "")
    order_type = pending_data.get("type", "")
    amount_inr = round((pending_data.get("amount", 0) or 0) / 100, 2)

    market_order_ref = None
    market_order_doc = None
    if order_type in ("cart", "product"):
        now = datetime.now(timezone.utc)
        order_display_id = f"IKK-{now.strftime('%Y%m')}-{str(int(now.timestamp()))[-5:]}"
        market_order_ref = db.collection("market_orders").document()
        market_order_doc = {
            "order_id": order_display_id,
            "uid": uid,
            "user_email": pending_data.get("user_email", ""),
            "user_phone": pending_data.get("user_phone", ""),
            "delivery_address": pending_data.get("delivery_address", ""),
            "items": pending_data.get("items", []),
            "total_amount": amount_inr,
            "coupon_code": pending_data.get("coupon_code", ""),
            "payment_id": payment_id,
            "status": "Processing",
            "tracking_link": "",
            "tracking_number": "",
            "courier_name": "",
            "created_at": now,
            "updated_at": now,
        }

    @firestore.transactional
    def _run(tx):
        if processed_ref.get(transaction=tx).exists:
            return True

        tx.set(processed_ref, {
            "payment_id": payment_id,
            "uid": uid,
            "credits_awarded": expected_credits,
            "plan_months": plan_months,
            "grant_pro": grant_pro,
            "processed_at": firestore.SERVER_TIMESTAMP,
        })

        tx.set(tx_log_ref, {
            "uid": uid,
            "order_id": order_id,
            "payment_id": payment_id,
            "type": order_type,
            "amount_inr": amount_inr,
            "credits_awarded": expected_credits,
            "plan_tier": plan_tier or ("pro" if grant_pro else ""),
            "status": "captured",
            "created_at": firestore.SERVER_TIMESTAMP,
        })

        if market_order_ref and market_order_doc:
            tx.set(market_order_ref, market_order_doc)

        user_doc = user_ref.get(transaction=tx)
        update_data = {}
        if expected_credits > 0:
            update_data["vault_credits"] = firestore.Increment(expected_credits)
        if grant_pro or (order_type == "subscription" and plan_months > 0):
            months_to_add = max(plan_months, 1)
            now_utc = datetime.now(timezone.utc)
            base_expiry = now_utc
            if user_doc.exists:
                existing_exp = (user_doc.to_dict() or {}).get("proExpiry")
                if isinstance(existing_exp, str) and existing_exp:
                    try:
                        existing_exp = datetime.fromisoformat(existing_exp.replace("Z", "+00:00"))
                    except ValueError:
                        existing_exp = None
                if isinstance(existing_exp, datetime):
                    exp_utc = existing_exp if existing_exp.tzinfo else existing_exp.replace(tzinfo=timezone.utc)
                    if exp_utc > now_utc:
                        base_expiry = exp_utc
            new_expiry = base_expiry + relativedelta(months=months_to_add)
            update_data["isPro"] = True
            update_data["proExpiry"] = new_expiry
        if plan_tier:
            update_data["plan_tier"] = plan_tier

        if user_doc.exists:
            if update_data:
                tx.update(user_ref, update_data)
        else:
            if "vault_credits" not in update_data:
                update_data["vault_credits"] = 0
            tx.set(user_ref, update_data)

        coupon_used = pending_data.get("coupon_code", "")
        if coupon_used:
            tx.update(user_ref, {"used_coupons": firestore.ArrayUnion([coupon_used])})

        return False

    return _run(transaction)


@payment_bp.route("/api/payment/create-order", methods=["POST"])
@limiter.limit("15 per hour")
def create_order():
    client, razorpay_key_id = _get_razorpay_client()
    if not client:
        return jsonify({"success": False, "error": "Razorpay keys not configured"}), 500

    try:
        data = request.get_json(silent=True) or {}
        order_type = data.get("type")
        plan = data.get("plan")
        items = data.get("items", [])
        coupon_code = (data.get("coupon_code") or "").strip().upper()

        user_phone = data.get("user_phone", "")
        delivery_address = data.get("delivery_address", "")
        user_email = (data.get("user_email") or "").lower()

        # Required Firebase Auth Token Extraction
        uid = None
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1].strip()
            if token:
                try:
                    decoded = firebase_admin.auth.verify_id_token(token, check_revoked=True)
                    uid = decoded.get("uid")
                    if not user_email:
                        user_email = (decoded.get("email") or "").lower()
                except Exception:
                    uid = None

        if order_type in ("credits", "subscription", "product", "cart") and not uid:
            return jsonify({"success": False, "error": "Authentication required to create an order."}), 401

        calculated_amount = 0
        plan_months = 0
        credits = 0
        grant_pro = False
        plan_tier = ""

        # SERVER-SIDE PRICE CALCULATION (Zero Trust)
        if order_type == "subscription":
            sub_cfg = SUBSCRIPTION_PLANS.get(plan)
            if not sub_cfg:
                return jsonify({"success": False, "error": "Invalid subscription plan"}), 400
            calculated_amount = sub_cfg["amount"]
            plan_months = sub_cfg["months"]
            grant_pro = sub_cfg["is_pro"]
            plan_tier = sub_cfg["tier"]

        elif order_type == "credits":
            try:
                client_amount = int(data.get("amount"))
            except (TypeError, ValueError):
                return jsonify({"success": False, "error": "Invalid credits plan"}), 400
            plan_cfg = CREDIT_PLANS.get(client_amount)
            if not plan_cfg:
                return jsonify({"success": False, "error": "Invalid credits plan"}), 400
            calculated_amount = client_amount
            credits = plan_cfg["credits"]
            plan_months = plan_cfg["months"]
            grant_pro = plan_cfg["is_pro"]
            plan_tier = plan_cfg["tier"]

        elif order_type in ("product", "cart"):
            if not isinstance(items, list) or not (1 <= len(items) <= 25):
                return jsonify({"success": False, "error": "Cart must contain between 1 and 25 items."}), 400
            db = firestore.client()
            for item in items:
                if not isinstance(item, dict):
                    return jsonify({"success": False, "error": "Invalid cart item."}), 400
                item_id = validate_doc_id(item.get("id"))
                if not item_id:
                    return jsonify({"success": False, "error": "Invalid product ID."}), 400
                item_doc = db.collection("market_items").document(item_id).get()
                if not item_doc.exists:
                    return jsonify({"success": False, "error": f"Product {item_id} not found"}), 404
                try:
                    qty = int(item.get("qty", 1))
                except (TypeError, ValueError):
                    return jsonify({"success": False, "error": f"Invalid quantity for product {item_id}"}), 400
                if not (1 <= qty <= 50):
                    return jsonify({"success": False, "error": f"Invalid quantity for product {item_id}"}), 400
                real_price = item_doc.to_dict().get("price", 0) or 0
                calculated_amount += real_price * qty
            if calculated_amount <= 0:
                return jsonify({"success": False, "error": "Order amount must be greater than zero."}), 400
        else:
            return jsonify({"success": False, "error": "Invalid order type"}), 400

        # SERVER-SIDE COUPON VALIDATION
        original_amount = calculated_amount
        if coupon_code:
            if coupon_code not in COUPONS:
                return jsonify({"success": False, "error": f"Invalid coupon code {coupon_code}"}), 400
            if not uid:
                return jsonify({"success": False, "error": "You must be logged in to use a coupon"}), 401

            db = firestore.client()
            user_doc = db.collection("users").document(uid).get()
            if user_doc.exists:
                used_coupons = user_doc.to_dict().get("used_coupons", [])
                if coupon_code in used_coupons:
                    return jsonify({"success": False, "error": f"You have already used the coupon {coupon_code}"}), 400

            coupon = COUPONS[coupon_code]
            applicable_plans = coupon.get("applicable_plans", [])
            if applicable_plans and (order_type != "subscription" or plan not in applicable_plans):
                return jsonify({"success": False, "error": f"Coupon {coupon_code} is not valid for this order"}), 400

            if coupon.get("type") == "percent":
                discount_value = round((original_amount * coupon.get("value", 0)) / 100)
            else:
                discount_value = coupon.get("value", 0)

            calculated_amount = max(0, original_amount - discount_value)

        # HANDLE 100% DISCOUNTED ORDERS
        if calculated_amount <= 0:
            if not uid:
                return jsonify({"success": False, "error": "Authentication required for free order."}), 401
            free_order_id = f"FREE_{secrets.token_urlsafe(12)}"
            db = firestore.client()
            db.collection("pending_orders").document(free_order_id).set({
                "uid": uid,
                "amount": 0,
                "expected_credits": credits,
                "plan_months": plan_months,
                "grant_pro": grant_pro,
                "plan_tier": plan_tier,
                "type": order_type,
                "items": items,
                "user_email": user_email,
                "user_phone": user_phone,
                "delivery_address": delivery_address,
                "coupon_code": coupon_code,
                "created_at": firestore.SERVER_TIMESTAMP,
            })
            return jsonify({"success": True, "is_free": True, "order_id": free_order_id})

        amount_paise = int(calculated_amount * 100)
        order_data = {
            "amount": amount_paise,
            "currency": "INR",
            "payment_capture": "1",
            "notes": {
                "uid": uid or "",
                "order_type": order_type,
                "plan_tier": plan_tier,
            },
        }

        order = client.order.create(data=order_data)
        razorpay_order_id = order["id"]

        try:
            db = firestore.client()
            db.collection("pending_orders").document(razorpay_order_id).set({
                "uid": uid,
                "amount": amount_paise,
                "expected_credits": credits,
                "plan_months": plan_months,
                "grant_pro": grant_pro,
                "plan_tier": plan_tier,
                "type": order_type,
                "items": items,
                "user_email": user_email,
                "user_phone": user_phone,
                "delivery_address": delivery_address,
                "coupon_code": coupon_code,
                "created_at": firestore.SERVER_TIMESTAMP,
            })
        except Exception:
            return jsonify({"success": False, "error": "Failed to initialize order in database"}), 500

        return jsonify({
            "success": True,
            "order_id": razorpay_order_id,
            "amount": amount_paise,
            "key": razorpay_key_id,
        })
    except Exception as e:
        print(f"[ERROR] create_order failed: {e}")
        return jsonify({"success": False, "error": "Failed to create order."}), 500


@payment_bp.route("/api/payment/verify", methods=["POST"])
@require_auth
@limiter.limit("20 per hour")
def verify_payment():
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
        pending_doc = db.collection("pending_orders").document(razorpay_order_id).get()
        if not pending_doc.exists:
            return jsonify({"success": False, "error": "Order not found in pending state"}), 404

        pending_data = pending_doc.to_dict() or {}
        if not pending_data.get("uid") or pending_data.get("uid") != uid:
            return jsonify({"success": False, "error": "Unauthorized user for this order"}), 403

        already_processed = _apply_order_fulfillment_tx(
            db, razorpay_order_id, razorpay_payment_id, uid, pending_data
        )
        if already_processed:
            print(f"[INFO] Order {razorpay_order_id} was already processed. Ignoring replay.")
        else:
            from utils.email_sender import send_purchase_receipt_async
            recipient = pending_data.get("user_email") or g.get("user_email", "")
            tier_label = (pending_data.get("plan_tier") or pending_data.get("type") or "Vault Plan").title()
            send_purchase_receipt_async(
                to_email=recipient,
                item_name=f"SaaS Vault — {tier_label}",
                amount_inr=round((pending_data.get("amount", 0) or 0) / 100, 2),
                payment_id=razorpay_payment_id,
                credits_awarded=int(pending_data.get("expected_credits", 0) or 0),
                is_market_product=pending_data.get("type") in ("cart", "product"),
            )

        return jsonify({"success": True, "payment_id": razorpay_payment_id})

    except razorpay.errors.SignatureVerificationError:
        return jsonify({"success": False, "error": "Invalid signature"}), 400
    except Exception as e:
        print(f"[ERROR] verify_payment failed: {e}")
        return jsonify({"success": False, "error": "Payment verification failed."}), 500


@payment_bp.route("/api/payment/verify-free-order", methods=["POST"])
@require_auth
@limiter.limit("10 per hour")
def verify_free_order():
    """
    Secure endpoint to process 100% discounted orders that bypassed Razorpay.
    The order must exist in pending_orders with amount == 0.
    """
    try:
        data = request.get_json(silent=True) or {}
        order_id = validate_doc_id(data.get("order_id"))
        uid = g.user_id

        if not order_id or not str(order_id).startswith("FREE_"):
            return jsonify({"success": False, "error": "Invalid free order ID"}), 400

        db = firestore.client()
        pending_doc = db.collection("pending_orders").document(order_id).get()
        if not pending_doc.exists:
            return jsonify({"success": False, "error": "Free order not found in pending state"}), 404

        pending_data = pending_doc.to_dict() or {}
        if not pending_data.get("uid") or pending_data.get("uid") != uid:
            return jsonify({"success": False, "error": "Unauthorized user for this order"}), 403
        if pending_data.get("amount") != 0:
            return jsonify({"success": False, "error": "This order requires payment"}), 400

        already = _apply_order_fulfillment_tx(db, order_id, order_id, uid, pending_data)
        if not already:
            from utils.email_sender import send_purchase_receipt_async
            recipient = pending_data.get("user_email") or g.get("user_email", "")
            tier_label = (pending_data.get("plan_tier") or pending_data.get("type") or "Vault Plan").title()
            send_purchase_receipt_async(
                to_email=recipient,
                item_name=f"SaaS Vault — {tier_label}",
                amount_inr=0,
                payment_id=order_id,
                credits_awarded=int(pending_data.get("expected_credits", 0) or 0),
                is_market_product=pending_data.get("type") in ("cart", "product"),
            )
        return jsonify({"success": True, "payment_id": order_id})

    except Exception as e:
        print(f"[ERROR] verify_free_order failed: {e}")
        return jsonify({"success": False, "error": "Failed to verify free order."}), 500


@payment_bp.route("/api/payment/webhook", methods=["POST"])
def razorpay_webhook():
    """
    Razorpay server-to-server webhook for payment.captured events.
    Ensures credits and marketplace purchases are fulfilled even if the user closes their browser.
    """
    webhook_secret = os.getenv("RAZORPAY_WEBHOOK_SECRET")
    if not webhook_secret:
        return jsonify({"success": False, "error": "Webhook secret not configured"}), 503

    client, _ = _get_razorpay_client()
    if not client:
        return jsonify({"success": False, "error": "Razorpay keys not configured"}), 500

    signature = request.headers.get("X-Razorpay-Signature", "")
    raw_body = request.get_data(as_text=True)

    try:
        client.utility.verify_webhook_signature(raw_body, signature, webhook_secret)
    except Exception:
        return jsonify({"success": False, "error": "Invalid webhook signature"}), 400

    payload = request.get_json(silent=True) or {}
    event = payload.get("event")
    if event != "payment.captured":
        return jsonify({"success": True, "ignored": event})

    payment_entity = (payload.get("payload") or {}).get("payment", {}).get("entity", {})
    payment_status = payment_entity.get("status")
    if payment_status and payment_status != "captured":
        return jsonify({"success": True, "ignored": f"status_{payment_status}"})

    order_id = validate_doc_id(payment_entity.get("order_id"))
    payment_id = payment_entity.get("id")
    paid_amount = payment_entity.get("amount")
    notes = payment_entity.get("notes") or {}
    if not order_id or not payment_id:
        return jsonify({"success": True, "ignored": "missing_ids"})

    db = firestore.client()

    # 1. Check standard credits/subscription/cart pending_orders
    pending_doc = db.collection("pending_orders").document(order_id).get()
    if pending_doc.exists:
        pending_data = pending_doc.to_dict() or {}
        if paid_amount is not None and int(paid_amount) != int(pending_data.get("amount", -1)):
            print(f"[WARN] Webhook amount mismatch for order {order_id}: paid={paid_amount}, expected={pending_data.get('amount')}")
            return jsonify({"success": False, "error": "Amount mismatch"}), 400
        uid = pending_data.get("uid") or notes.get("uid")
        if uid:
            _apply_order_fulfillment_tx(db, order_id, payment_id, uid, pending_data)
        return jsonify({"success": True, "fulfilled": "order"})

    # 2. Check SaaS Market pending orders
    market_doc = db.collection("pending_saas_market_orders").document(order_id).get()
    if market_doc.exists:
        from routes.saas_market_routes import fulfill_market_order_tx
        market_data = market_doc.to_dict() or {}
        if paid_amount is not None and int(paid_amount) != int(market_data.get("amount", -1)):
            print(f"[WARN] Webhook amount mismatch for market order {order_id}: paid={paid_amount}, expected={market_data.get('amount')}")
            return jsonify({"success": False, "error": "Amount mismatch"}), 400
        uid = market_data.get("uid") or notes.get("uid")
        if uid:
            fulfill_market_order_tx(db, order_id, payment_id, uid, market_data)
        return jsonify({"success": True, "fulfilled": "market"})

    return jsonify({"success": True, "ignored": "order_not_found"})
