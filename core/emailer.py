"""Resend-powered Arabic transactional email."""

from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request
from html import escape

from django.conf import settings

log = logging.getLogger(__name__)


def _post(path: str, payload: dict) -> dict:
    if not settings.EMAIL_ENABLED:
        return {"ok": False, "error": "email disabled"}
    if not settings.RESEND_API_KEY:
        return {"ok": False, "error": "missing RESEND_API_KEY"}
    req = urllib.request.Request(
        f"https://api.resend.com{path}",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "grad-journey/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            body = response.read().decode("utf-8")
            return {"ok": True, "data": json.loads(body) if body else {}}
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:400]
        log.warning("resend HTTP %s: %s", exc.code, detail)
        return {"ok": False, "error": f"HTTP {exc.code}: {detail}"}
    except Exception as exc:  # pragma: no cover - network
        log.warning("resend failure: %s", exc)
        return {"ok": False, "error": str(exc)}


def _recipient(email: str) -> str:
    return settings.EMAIL_TEST_OVERRIDE or email


def _wrap(title: str, preheader: str, body_html: str) -> str:
    return f"""<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title></head>
<body style="margin:0;padding:0;background:#FBF0DB;font-family:Tajawal,'Segoe UI',Tahoma,sans-serif;color:#061219">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF0DB;padding:28px 14px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fffaf0;border:1px solid #e6d7b5;border-radius:18px;overflow:hidden">
<tr><td style="background:#08483C;padding:26px 30px 22px">
  <div style="color:#E2AE3E;font-size:11px;letter-spacing:3px;font-weight:700">KFUPM · BATCH 57</div>
  <div style="color:#FCF4E4;font-size:28px;line-height:1.3;font-weight:700;margin-top:8px">مسار الخريج</div>
  <div style="height:2px;width:54px;background:#BE8C15;margin-top:16px"></div>
</td></tr>
<tr><td style="padding:30px">
{body_html}
</td></tr>
<tr><td style="padding:18px 30px 26px;background:#F5E8CC;color:#5B5A4E;font-size:12px;line-height:1.9">
  وصلتك هذه الرسالة لأنك أنشأت حسابًا في رحلة الخريج — الدفعة ٥٧.<br>
  جامعة الملك فهد للبترول والمعادن · الاستاد الرياضي (المبنى 36)
</td></tr>
</table>
</td></tr></table>
</body></html>"""


def _button(url: str, label: str) -> str:
    return (
        f'<a href="{escape(url)}" style="display:inline-block;background:#08483C;color:#FCF4E4;'
        f'text-decoration:none;padding:13px 26px;border-radius:999px;font-size:14px;font-weight:700">'
        f"{escape(label)}</a>"
    )


def _station_block(station: dict) -> str:
    deadline = station.get("deadline") or {}
    rows = [
        f'<div style="color:#BE8C15;font-size:12px;letter-spacing:2px;font-weight:700">{escape(station.get("phase", ""))}</div>',
        f'<div style="font-size:24px;font-weight:700;line-height:1.5;margin:8px 0 6px">{escape(station.get("title", ""))}</div>',
        f'<div style="color:#5B5A4E;font-size:14px;line-height:1.9">{escape(station.get("summary", ""))}</div>',
    ]
    if deadline:
        rows.append(
            f'<div style="margin-top:16px;padding:12px 14px;border-right:3px solid #BE8C15;background:#FBF0DB;font-size:13px">'
            f'<b>{escape(deadline.get("label", ""))}</b><br>{escape(deadline.get("label_date", ""))}</div>'
        )
    window = station.get("opens_label")
    return "".join(rows) + (
        f'<div style="margin-top:16px;color:#5B5A4E;font-size:12px">المحطة {station.get("order")} من 11 · {escape(window or "")}</div>'
    )


def send_welcome(account: dict, graduate: dict, station: dict) -> dict:
    name = graduate.get("name", "")
    url = f"{settings.PUBLIC_BASE_URL}/app#/journey"
    body = f"""
<h1 style="font-size:22px;margin:0 0 8px">أهلًا {escape(name)}</h1>
<p style="color:#5B5A4E;font-size:14px;line-height:1.9;margin:0 0 22px">
رحلتك إلى المنصة صارت في مكان واحد: محطتك اليوم، مقعدك، طريقك، وكل موعد تحتاج معرفته.
</p>
<div style="border:1px solid #eadfc7;border-radius:14px;padding:20px;margin-bottom:24px">
{_station_block(station)}
</div>
{_button(url, "افتح رحلتك")}
<p style="color:#8a836f;font-size:11px;margin:22px 0 0">المواعيد بتوقيت الرياض. البيانات تجريبية لأغراض الهاكاثون.</p>
"""
    html = _wrap("أهلًا بك في رحلة الخريج", f"محطتك الحالية: {station.get('title', '')}", body)
    text = (
        f"أهلًا {name}\n\nرحلتك إلى المنصة صارت في مكان واحد.\n"
        f"محطتك الحالية: {station.get('title', '')}\n{station.get('summary', '')}\n"
        f"الموعد: {station.get('opens_label', '')}\n\nافتح رحلتك: {url}\n"
    )
    return _send(account["email"], "أهلًا بك في رحلة الخريج — الدفعة ٥٧", html, text, account=account)


def send_station_notice(account: dict, graduate: dict, station: dict) -> dict:
    url = f"{settings.PUBLIC_BASE_URL}/app#/journey"
    body = f"""
<div style="color:#BE8C15;font-size:12px;letter-spacing:2px;font-weight:700">محطة جديدة</div>
<h1 style="font-size:22px;margin:8px 0 16px">{escape(station.get("title", ""))}</h1>
<p style="color:#5B5A4E;font-size:14px;line-height:1.9;margin:0 0 20px">وصلت إلى محطة جديدة في رحلتك، {escape(graduate.get('name', ''))}.</p>
<div style="border:1px solid #eadfc7;border-radius:14px;padding:20px;margin-bottom:24px">
{_station_block(station)}
</div>
{_button(url, "افتح المحطة")}
"""
    html = _wrap("محطتك الجديدة", station.get("title", ""), body)
    text = f"محطة جديدة: {station.get('title', '')}\n{station.get('summary', '')}\n\n{url}\n"
    return _send(account["email"], f"محطتك الجديدة: {station.get('title', '')}", html, text, account=account)


def send_announcement(account: dict, subject: str, text: str) -> dict:
    url = f"{settings.PUBLIC_BASE_URL}/app#/journey"
    body = f"""
<h1 style="font-size:21px;margin:0 0 14px">{escape(subject)}</h1>
<p style="color:#5B5A4E;font-size:14px;line-height:1.95;white-space:pre-line">{escape(text)}</p>
<p style="margin-top:24px">{_button(url, "افتح رحلتك")}</p>
"""
    html = _wrap(subject, subject, body)
    plain = f"{subject}\n\n{text}\n\n{url}\n"
    return _send(account["email"], subject, html, plain, account=account)


def _send(to: str, subject: str, html: str, text: str, account: dict | None = None) -> dict:
    payload = {
        "from": settings.EMAIL_FROM,
        "to": [_recipient(to)],
        "subject": subject,
        "html": html,
        "text": text,
        "reply_to": settings.EMAIL_REPLY_TO,
        "headers": {"X-Entity-Ref-ID": (account or {}).get("id", "journey")},
    }
    result = _post("/emails", payload)
    if not result.get("ok"):
        log.info("email not sent to %s: %s", to, result.get("error"))
    return result


def send_batch(items: list[dict]) -> dict:
    """Send up to 100 prepared emails in one Resend call."""
    if not items:
        return {"ok": True, "data": {"data": []}}
    payload = []
    for item in items[:100]:
        payload.append({
            "from": settings.EMAIL_FROM,
            "to": [_recipient(item["to"])],
            "subject": item["subject"],
            "html": item["html"],
            "text": item["text"],
            "reply_to": settings.EMAIL_REPLY_TO,
        })
    return _post("/emails/batch", payload)
