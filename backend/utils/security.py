"""
security.py — Shared SSRF protection, input validation, CSV/header sanitization helpers.
"""
import ipaddress
import json
import re
import socket
import urllib.parse
import requests


def _is_global_hostname(hostname: str) -> bool:
    """Resolve hostname and ensure every resolved IP address is globally routable."""
    if not hostname:
        return False
    try:
        # Handle literal IPv6 brackets if present
        clean_host = hostname.strip("[]")
        infos = socket.getaddrinfo(clean_host, None)
        if not infos:
            return False
        for info in infos:
            ip_str = info[4][0].split("%")[0]
            ip_obj = ipaddress.ip_address(ip_str)
            if not ip_obj.is_global:
                return False
        return True
    except (socket.gaierror, ValueError, OSError):
        return False


def is_safe_public_http_url(url: str) -> bool:
    """
    Validate that URL is HTTP/HTTPS without embedded credentials and resolves ONLY
    to globally routable public IPs (blocking loopback, RFC1918, IMDS 169.254.169.254, etc.).
    """
    if not url or not isinstance(url, str):
        return False
    try:
        parsed = urllib.parse.urlparse(url.strip())
    except Exception:
        return False
    if parsed.scheme not in ("http", "https"):
        return False
    if parsed.username or parsed.password:
        return False
    if not parsed.hostname:
        return False
    return _is_global_hostname(parsed.hostname)


def safe_fetch_public_image(url: str, max_bytes: int = 8 * 1024 * 1024, timeout: int = 5) -> bytes | None:
    """
    Safely download an external public image URL with SSRF validation on initial
    request and up to 2 redirects, enforcing image/* Content-Type and max_bytes.
    """
    current_url = (url or "").strip()
    for _ in range(3):
        if not is_safe_public_http_url(current_url):
            return None
        try:
            resp = requests.get(
                current_url,
                timeout=timeout,
                allow_redirects=False,
                stream=True,
                headers={"User-Agent": "PitchKing-Exporter/1.0"},
            )
        except Exception:
            return None

        if resp.status_code in (301, 302, 303, 307, 308):
            loc = resp.headers.get("Location")
            resp.close()
            if not loc:
                return None
            current_url = urllib.parse.urljoin(current_url, loc)
            continue

        if resp.status_code != 200:
            resp.close()
            return None

        ctype = (resp.headers.get("Content-Type") or "").lower().split(";")[0].strip()
        if not ctype.startswith("image/"):
            resp.close()
            return None

        chunks = []
        total = 0
        try:
            for chunk in resp.iter_content(chunk_size=65536):
                if not chunk:
                    continue
                total += len(chunk)
                if total > max_bytes:
                    return None
                chunks.append(chunk)
        finally:
            resp.close()
        return b"".join(chunks)

    return None


def validate_doc_id(val: str | None, max_len: int = 64) -> str | None:
    """Validate Firestore/Razorpay document IDs against path traversal and malformed chars."""
    if not val or not isinstance(val, str):
        return None
    cleaned = val.strip()
    if re.fullmatch(rf"[A-Za-z0-9_-]{{1,{max_len}}}", cleaned):
        return cleaned
    return None


def validate_github_username(username: str | None) -> str | None:
    """Validate GitHub username (alphanumeric and single hyphens, max 39 chars)."""
    if not username or not isinstance(username, str):
        return None
    cleaned = username.strip().lstrip("@")
    if re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})", cleaned):
        return cleaned
    return None


def _is_safe_slide_image_url(url) -> bool:
    """Fast structural/literal check for slide imageUrl strings without DNS blocking."""
    if not isinstance(url, str):
        return False
    s = url.strip()
    if not s.lower().startswith("https://"):
        return False
    try:
        parsed = urllib.parse.urlparse(s)
    except Exception:
        return False
    host = (parsed.hostname or "").strip("[]").lower()
    if not host or parsed.username or parsed.password:
        return False
    if host in ("localhost", "ip6-localhost") or host.endswith(".local") or host.endswith(".internal"):
        return False
    try:
        ip_obj = ipaddress.ip_address(host)
        if not ip_obj.is_global:
            return False
    except ValueError:
        pass
    return True


def sanitize_deck_data(deck_data, max_slides: int = 25, max_bytes: int = 250_000) -> tuple[bool, str]:
    """
    Validate structure and size of PitchKing deck_data and strip unsafe imageUrl fields.
    """
    if not isinstance(deck_data, dict):
        return False, "deck_data must be an object."

    slides = deck_data.get("slides")
    if slides is not None:
        if not isinstance(slides, list):
            return False, "slides must be a list."
        if len(slides) > max_slides:
            return False, f"Too many slides (max {max_slides})."

    try:
        encoded_size = len(json.dumps(deck_data, default=str).encode("utf-8"))
    except Exception:
        return False, "Invalid deck_data structure."
    if encoded_size > max_bytes:
        return False, "Deck payload too large."

    if isinstance(slides, list):
        for slide in slides:
            if not isinstance(slide, dict):
                continue
            if "imageUrl" in slide and slide["imageUrl"]:
                if not _is_safe_slide_image_url(slide["imageUrl"]):
                    slide["imageUrl"] = ""
            blocks = slide.get("blocks")
            if isinstance(blocks, list):
                for block in blocks:
                    if isinstance(block, dict) and block.get("imageUrl"):
                        if not _is_safe_slide_image_url(block["imageUrl"]):
                            block["imageUrl"] = ""

    return True, ""


def sanitize_csv_cell(val) -> str:
    """Neutralize CSV formula injection (=, +, -, @, tab, CR) by prefixing single quote."""
    if val is None:
        return ""
    s = str(val)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


def sanitize_header_value(val: str | None, max_len: int = 200) -> str:
    """Strip CR/LF characters to prevent SMTP/HTTP header injection."""
    if not val:
        return ""
    return str(val).replace("\r", "").replace("\n", "").strip()[:max_len]
