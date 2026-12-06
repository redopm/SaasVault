"""
database.py — Optional MongoDB connection helper for SaasVault (PitchKing sessions).
"""
import os
import time
import certifi
from pymongo import MongoClient
from dotenv import load_dotenv

env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.exists(env_path):
    load_dotenv(env_path)

MONGO_URI = os.getenv("MONGO_URI")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "saas_vault")

client = None
db = None


def init_db():
    """Initialize MongoDB connection cleanly if MONGO_URI is configured."""
    global client, db

    if not MONGO_URI:
        print("[INFO] MONGO_URI not set — MongoDB features running in Firestore/offline mode.")
        client = None
        db = None
        return None

    max_retries = 2
    for attempt in range(max_retries):
        try:
            client = MongoClient(
                MONGO_URI,
                serverSelectionTimeoutMS=5000,
                tlsCAFile=certifi.where(),
            )
            client.admin.command("ping")
            db = client[MONGO_DB_NAME]
            print(f"[OK] MongoDB Connected Successfully (db={db.name})")
            return db
        except Exception as e:
            print(f"[WARNING] MongoDB connection attempt {attempt + 1} failed: {e}")
            if attempt + 1 < max_retries:
                time.sleep(1)

    print("[WARNING] MongoDB unavailable — continuing without MongoDB.")
    client = None
    db = None
    return None


def get_db():
    """Return active MongoDB database instance (or None if unavailable)."""
    return db
