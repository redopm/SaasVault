import os
import sys
import json
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
from werkzeug.middleware.proxy_fix import ProxyFix

# Ensure backend directory is in path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Load Environment Variables
env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.exists(env_path):
    load_dotenv(env_path)
    print(f"[Info] Loaded .env file from {env_path}")

# Initialize Firebase Admin SDK
import firebase_admin
from firebase_admin import credentials

firebase_key_path = os.getenv("FIREBASE_ADMIN_CREDENTIALS", "firebase-adminsdk.json")
firebase_key_abs_path = os.path.join(os.path.dirname(__file__), firebase_key_path)

if not firebase_admin._apps:
    try:
        if os.path.exists(firebase_key_abs_path):
            cred = credentials.Certificate(firebase_key_abs_path)
            firebase_admin.initialize_app(cred)
            print(f"[OK] Firebase Admin initialized with {firebase_key_path}")
        else:
            env_cred = os.getenv("FIREBASE_ADMIN_CREDENTIALS_JSON")
            if env_cred:
                cred_dict = json.loads(env_cred)
                cred = credentials.Certificate(cred_dict)
                firebase_admin.initialize_app(cred)
                print("[OK] Firebase Admin initialized from Environment Variable")
    except Exception as e:
        print(f"[ERROR] Failed to initialize Firebase Admin: {e}")

# Initialize Database Module
import database as db_utils
db_utils.init_db()

# Create Flask App
app = Flask(__name__)
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

# CORS Configuration — Explicit Origin Whitelist
_default_origins = ",".join([
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://tools.ikkish.in",
    "https://www.tools.ikkish.in",
])
_allowed_origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", _default_origins).split(",")
    if o.strip()
]
CORS(app, origins=_allowed_origins, supports_credentials=True)

# Initialize Rate Limiter
from extensions import limiter
limiter.init_app(app)

# Set Maximum File Upload Size (2 MB)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024


@app.after_request
def add_security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if request.path.startswith((
        "/api/user/",
        "/api/payment/",
        "/api/saas-market/download/",
        "/api/prompt-vault/prompts",
    )):
        response.headers["Cache-Control"] = "no-store"
    return response

# ============= REGISTER BLUEPRINTS =============
from routes.pitchking_routes import pitchking_bp
from routes.saas_market_routes import saas_market_bp
from routes.prompt_vault_routes import prompt_vault_bp
from routes.payment_routes import payment_bp
from routes.user_routes import user_bp
from routes.arch_kit_routes import arch_kit_bp
from routes.vault_tools_routes import vault_tools_bp

app.register_blueprint(pitchking_bp, url_prefix="/api/pitchking")
app.register_blueprint(saas_market_bp)
app.register_blueprint(prompt_vault_bp)
app.register_blueprint(payment_bp)
app.register_blueprint(user_bp)
app.register_blueprint(arch_kit_bp, url_prefix="/api/arch-kit")
app.register_blueprint(vault_tools_bp, url_prefix="/api/tools")


# ============= HEALTH CHECK =============
@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({
        "success": True,
        "status": "ok",
    })


# ============= GLOBAL ERROR HANDLERS =============
@app.errorhandler(404)
def not_found(e):
    return jsonify({"success": False, "error": "Endpoint not found"}), 404


@app.errorhandler(413)
def payload_too_large(e):
    return jsonify({"success": False, "error": "Payload too large (max 2 MB)."}), 413


@app.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({"success": False, "error": "Rate limit exceeded. Please try again later."}), 429


@app.errorhandler(500)
def internal_error(e):
    return jsonify({"success": False, "error": "An internal error occurred."}), 500


# ============= RUN SERVER =============
if __name__ == "__main__":
    port = int(os.getenv("PORT", 10001))
    debug_mode = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_mode)
