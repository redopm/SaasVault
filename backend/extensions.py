"""
extensions.py — Shared Flask extensions (rate limiter) initialized in app.py.
"""
import os
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

limiter = Limiter(
    key_func=get_remote_address,
    storage_uri=os.getenv("RATELIMIT_STORAGE_URI", "memory://"),
    default_limits=["200 per hour", "60 per minute"],
)
