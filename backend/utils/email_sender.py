"""
email_sender.py — Non-blocking SMTP Purchase Receipt Mailer.
Uses SMTP_EMAIL and SMTP_PASSWORD from environment variables (Gmail TLS).
Fails gracefully if SMTP credentials are not configured.
"""
import html
import os
import smtplib
import threading
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from utils.security import sanitize_header_value


def send_purchase_receipt(
    to_email: str,
    item_name: str,
    amount_inr: float,
    payment_id: str,
    credits_awarded: int = 0,
    is_market_product: bool = False,
) -> bool:
    """Send a styled HTML receipt email synchronously. Returns True if sent."""
    smtp_email = os.getenv("SMTP_EMAIL", "").strip()
    smtp_pass = os.getenv("SMTP_PASSWORD", "").strip()
    to_email = sanitize_header_value(to_email, max_len=254)
    item_name = sanitize_header_value(item_name, max_len=200)
    if not smtp_email or not smtp_pass or not to_email or "@" not in to_email:
        return False

    esc = html.escape
    action_label = "Download From My Digital Vault" if is_market_product else "Open My SaaS Vault Dashboard"
    credits_row = (
        f'<p style="margin:6px 0;color:#cbd5e1;"><strong>Credits Added:</strong> +{credits_awarded:,} Vault Credits</p>'
        if credits_awarded > 0
        else ""
    )
    html_body = f"""<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#020617;font-family:Inter,Arial,sans-serif;color:#f8fafc;">
  <div style="max-width:560px;margin:0 auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;">
    <p style="margin:0 0 8px 0;font-size:12px;font-weight:800;letter-spacing:2px;color:#2dd4bf;text-transform:uppercase;">Ikkish SaaS Vault</p>
    <h1 style="margin:0 0 16px 0;font-size:24px;font-weight:800;color:#ffffff;">Payment Confirmed</h1>
    <p style="margin:0 0 20px 0;color:#94a3b8;line-height:1.6;">Thank you for your purchase! Your account has been upgraded and your access is ready.</p>
    <div style="background:#020617;border:1px solid #1e293b;border-radius:12px;padding:18px;margin-bottom:24px;">
      <p style="margin:6px 0;color:#cbd5e1;"><strong>Item:</strong> {esc(item_name)}</p>
      <p style="margin:6px 0;color:#cbd5e1;"><strong>Amount Paid:</strong> ₹{amount_inr:,.2f}</p>
      {credits_row}
      <p style="margin:6px 0;color:#94a3b8;font-size:12px;"><strong>Payment ID:</strong> {esc(payment_id)}</p>
    </div>
    <a href="https://tools.ikkish.in/user/profile" style="display:inline-block;background:#14b8a6;color:#020617;font-weight:800;text-decoration:none;padding:12px 24px;border-radius:10px;">{action_label}</a>
    <p style="margin:24px 0 0 0;font-size:12px;color:#64748b;">Need help? Reply to this email or contact ikkishprep@gmail.com</p>
  </div>
</body>
</html>"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"Receipt: {item_name} — Ikkish SaaS Vault"
    msg["From"] = f"SaaS Vault <{smtp_email}>"
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html"))

    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=10) as server:
            server.starttls()
            server.login(smtp_email, smtp_pass)
            server.sendmail(smtp_email, [to_email], msg.as_string())
        return True
    except Exception as err:
        print(f"[WARN] Failed sending purchase receipt to {to_email}: {err}")
        return False


def send_purchase_receipt_async(
    to_email: str,
    item_name: str,
    amount_inr: float,
    payment_id: str,
    credits_awarded: int = 0,
    is_market_product: bool = False,
) -> None:
    """Dispatch purchase receipt email in a background daemon thread."""
    if not to_email or "@" not in to_email:
        return
    t = threading.Thread(
        target=send_purchase_receipt,
        args=(to_email, item_name, amount_inr, payment_id, credits_awarded, is_market_product),
        daemon=True,
    )
    t.start()
