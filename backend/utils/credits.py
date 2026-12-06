"""
credits.py — Transactional Vault Credit Deduction & Refund Helpers.
"""
from firebase_admin import firestore
from routes.auth import _ADMIN_EMAILS


def is_admin_email(email: str | None) -> bool:
    """Check whether the given email belongs to a configured admin."""
    return bool(email and email.strip().lower() in _ADMIN_EMAILS)


def deduct_credits_tx(db, uid: str, user_email: str | None, cost: int) -> tuple[bool, bool]:
    """
    Atomically verify and deduct `cost` vault_credits from `users/{uid}`.
    Returns (success, is_admin).
    Admins are never charged and always return (True, True).
    """
    if is_admin_email(user_email):
        return True, True

    if cost <= 0:
        return True, False

    user_ref = db.collection("users").document(uid)
    transaction = db.transaction()

    @firestore.transactional
    def _deduct(tx, ref):
        snap = ref.get(transaction=tx)
        if not snap.exists:
            return False
        data = snap.to_dict() or {}
        current_credits = data.get("vault_credits", 0) or 0
        if current_credits < cost:
            return False
        tx.update(ref, {"vault_credits": firestore.Increment(-cost)})
        return True

    ok = _deduct(transaction, user_ref)
    return ok, False


def refund_credits_tx(db, uid: str, user_email: str | None, amount: int) -> bool:
    """
    Refund `amount` vault_credits to `users/{uid}` unless user is admin.
    """
    if is_admin_email(user_email) or amount <= 0:
        return False
    user_ref = db.collection("users").document(uid)
    user_ref.update({"vault_credits": firestore.Increment(amount)})
    return True
