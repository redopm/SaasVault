import json
import os
from datetime import datetime, timezone
from flask import Blueprint, jsonify, current_app, g
from firebase_admin import firestore
from routes.auth import require_auth, _ADMIN_EMAILS

prompt_vault_bp = Blueprint("prompt_vault_routes", __name__)


def _load_prompts():
    file_path = os.path.join(current_app.root_path, "data", "prompts.json")
    if not os.path.exists(file_path):
        return None
    with open(file_path, "r", encoding="utf-8") as f:
        return json.load(f)


@prompt_vault_bp.route("/api/prompt-vault/preview", methods=["GET"])
def get_prompts_preview():
    """
    Public freemium teaser: returns 6 full free sample prompts across categories
    plus 12 locked preview titles/descriptions (without promptText) so visitors
    can evaluate prompt quality before upgrading.
    """
    try:
        prompts = _load_prompts()
        if prompts is None:
            return jsonify({"success": False, "error": "Prompts database not found"}), 404

        free_prompts = []
        seen_cats = set()
        used_ids = set()

        # Pick 1 prompt from up to 6 distinct categories first
        for p in prompts:
            cat = p.get("category", "General")
            if cat not in seen_cats and len(free_prompts) < 6:
                free_prompts.append(p)
                seen_cats.add(cat)
                used_ids.add(p.get("id"))

        # Top up to 6 if fewer than 6 categories exist
        for p in prompts:
            if len(free_prompts) >= 6:
                break
            if p.get("id") not in used_ids:
                free_prompts.append(p)
                used_ids.add(p.get("id"))

        locked_previews = []
        for p in prompts:
            if p.get("id") in used_ids:
                continue
            locked_previews.append({
                "id": p.get("id"),
                "category": p.get("category", "General"),
                "title": p.get("title", ""),
                "description": p.get("description", ""),
            })
            if len(locked_previews) >= 12:
                break

        categories = sorted({p.get("category", "General") for p in prompts})
        return jsonify({
            "success": True,
            "total_count": len(prompts),
            "categories": categories,
            "free_prompts": free_prompts,
            "locked_previews": locked_previews,
        })
    except Exception as e:
        print(f"Error loading prompt preview: {e}")
        return jsonify({"success": False, "error": "Failed to load prompt previews"}), 500


@prompt_vault_bp.route("/api/prompt-vault/prompts", methods=["GET"])
@require_auth
def get_prompts():
    """
    Returns all 126+ premium prompts if the user has Pro access or is an admin.
    """
    try:
        user_email = g.get("user_email", "").lower()
        uid = g.get("user_id", "")

        has_access = False
        if user_email in _ADMIN_EMAILS:
            has_access = True

        if not has_access and uid:
            db = firestore.client()
            user_doc = db.collection("users").document(uid).get()
            if user_doc.exists:
                user_data = user_doc.to_dict() or {}
                if user_data.get("isPro", False) is True:
                    has_access = True
                    if not user_data.get("hasAllAccessBundle"):
                        pro_expiry = user_data.get("proExpiry")
                        if isinstance(pro_expiry, str) and pro_expiry:
                            try:
                                pro_expiry = datetime.fromisoformat(pro_expiry.replace("Z", "+00:00"))
                            except ValueError:
                                pro_expiry = None
                        if isinstance(pro_expiry, datetime):
                            exp_utc = pro_expiry if pro_expiry.tzinfo else pro_expiry.replace(tzinfo=timezone.utc)
                            if exp_utc < datetime.now(timezone.utc):
                                has_access = False

        if not has_access:
            return jsonify({"success": False, "error": "Unauthorized. Purchase required."}), 403

        prompts = _load_prompts()
        if prompts is None:
            return jsonify({"success": False, "error": "Prompts database not found"}), 404

        return jsonify({"success": True, "prompts": prompts})
    except Exception as e:
        print(f"Error fetching prompts: {e}")
        return jsonify({"success": False, "error": "Failed to fetch prompts."}), 500
