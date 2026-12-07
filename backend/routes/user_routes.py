from flask import Blueprint, jsonify, request, g
from firebase_admin import firestore
from routes.auth import require_auth
from extensions import limiter
from utils.credits import is_admin_email

user_bp = Blueprint("user", __name__)


def _serialize_timestamp(val):
    if val is None:
        return None
    if hasattr(val, "isoformat"):
        return val.isoformat()
    return str(val)


@user_bp.route("/api/user/init", methods=["POST"])
@require_auth
@limiter.limit("20 per hour")
def init_user_profile():
    """
    Idempotently initialize a user document on the server so clients never write
    vault_credits directly from the browser. Grants 25 free onboarding credits once.
    """
    try:
        uid = g.user_id
        user_email = g.get("user_email", "").lower()
        data = request.get_json(silent=True) or {}
        display_name = str(data.get("name") or "").strip()[:100]

        db = firestore.client()
        user_ref = db.collection("users").document(uid)
        transaction = db.transaction()

        @firestore.transactional
        def _create_if_missing(tx, ref):
            snap = ref.get(transaction=tx)
            if snap.exists:
                return snap.to_dict() or {}, False
            new_doc = {
                "username": display_name or (user_email.split("@")[0] if user_email else "User"),
                "name": display_name,
                "email": user_email,
                "createdAt": firestore.SERVER_TIMESTAMP,
                "isPro": False,
                "plan_tier": "free",
                "vault_credits": 25,
            }
            tx.set(ref, new_doc)
            return new_doc, True

        user_data, created = _create_if_missing(transaction, user_ref)
        is_admin = is_admin_email(user_email)

        return jsonify({
            "success": True,
            "created": created,
            "data": {
                "vault_credits": user_data.get("vault_credits", 25 if created else 0),
                "name": user_data.get("name") or user_data.get("username", ""),
                "email": user_data.get("email") or user_email,
                "isAdmin": is_admin,
                "isPro": bool(user_data.get("isPro", False)),
                "plan_tier": user_data.get("plan_tier", "free"),
                "proExpiry": _serialize_timestamp(user_data.get("proExpiry")),
            },
        })
    except Exception as e:
        print(f"[ERROR] init_user_profile failed: {e}")
        return jsonify({"success": False, "error": "Failed to initialize user profile."}), 500


@user_bp.route("/api/user/profile", methods=["GET"])
@require_auth
@limiter.limit("60 per minute")
def get_user_profile():
    try:
        uid = g.get("user_id")
        user_email = g.get("user_email", "")
        if not uid:
            return jsonify({"success": False, "error": "Unauthorized"}), 401

        db = firestore.client()
        user_ref = db.collection("users").document(uid)
        user_doc = user_ref.get()
        is_admin = is_admin_email(user_email)

        transactions = []
        try:
            tx_docs = db.collection("payment_transactions").where("uid", "==", uid).stream()
            for tx_doc in tx_docs:
                t = tx_doc.to_dict() or {}
                transactions.append({
                    "order_id": t.get("order_id") or tx_doc.id,
                    "payment_id": t.get("payment_id", ""),
                    "type": t.get("type", ""),
                    "amount_inr": t.get("amount_inr", 0),
                    "credits_awarded": t.get("credits_awarded", 0),
                    "plan_tier": t.get("plan_tier", ""),
                    "status": t.get("status", "captured"),
                    "created_at": _serialize_timestamp(t.get("created_at")),
                })
            transactions.sort(key=lambda x: x.get("created_at") or "", reverse=True)
            transactions = transactions[:20]
        except Exception as tx_err:
            print(f"[WARN] Failed loading payment_transactions for {uid}: {tx_err}")

        if not user_doc.exists:
            return jsonify({
                "success": True,
                "data": {
                    "vault_credits": 0,
                    "name": "",
                    "email": user_email,
                    "isAdmin": is_admin,
                    "isPro": False,
                    "plan_tier": "free",
                    "proExpiry": None,
                    "transactions": transactions,
                },
            })

        user_data = user_doc.to_dict() or {}
        return jsonify({
            "success": True,
            "data": {
                "vault_credits": user_data.get("vault_credits", 0),
                "name": user_data.get("name") or user_data.get("username", ""),
                "email": user_data.get("email") or user_email,
                "isAdmin": is_admin,
                "isPro": bool(user_data.get("isPro", False)),
                "plan_tier": user_data.get("plan_tier", "free"),
                "proExpiry": _serialize_timestamp(user_data.get("proExpiry")),
                "transactions": transactions,
            },
        })
    except Exception as e:
        print(f"Error fetching user profile: {e}")
        return jsonify({"success": False, "error": "Failed to fetch profile."}), 500


@user_bp.route("/api/contact-sales", methods=["POST"])
@limiter.limit("5 per hour")
def contact_sales():
    """Store enterprise/team sales inquiries cleanly in Firestore."""
    try:
        data = request.get_json(silent=True) or {}
        name = str(data.get("name") or "").strip()[:100]
        email = str(data.get("email") or "").strip().lower()[:150]
        company = str(data.get("company") or "").strip()[:150]
        team_size = str(data.get("team_size") or "").strip()[:50]
        message = str(data.get("message") or "").strip()[:1500]

        if len(name) < 2 or "@" not in email or len(message) < 5:
            return jsonify({"success": False, "error": "Please provide valid name, email, and message."}), 400

        db = firestore.client()
        db.collection("sales_inquiries").add({
            "name": name,
            "email": email,
            "company": company,
            "team_size": team_size,
            "message": message,
            "created_at": firestore.SERVER_TIMESTAMP,
        })
        return jsonify({"success": True, "message": "Thanks! Our team will reach out within 24 hours."})
    except Exception as e:
        print(f"[ERROR] contact_sales failed: {e}")
        return jsonify({"success": False, "error": "Failed to submit inquiry."}), 500
