"""Stateless JSON API for the graduation journey and its admin portal."""

from __future__ import annotations

import json
import logging
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse

from . import auth, emailer, rules, schema, store

log = logging.getLogger(__name__)
_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="mail")


class ApiError(Exception):
    def __init__(self, message: str, status: int = 400, code: str = "bad_request", extra: dict | None = None):
        self.message = message
        self.status = status
        self.code = code
        self.extra = extra or {}


def _json(data, status: int = 200, headers: dict | None = None) -> HttpResponse:
    response = HttpResponse(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")),
        status=status,
        content_type="application/json; charset=utf-8",
    )
    response["Cache-Control"] = "no-store"
    response["X-Content-Type-Options"] = "nosniff"
    if headers:
        for key, value in headers.items():
            response[key] = value
    return response


def _error(message: str, status: int = 400, code: str = "bad_request", extra: dict | None = None):
    payload = {"ok": False, "error": message, "code": code}
    if extra:
        payload.update(extra)
    return _json(payload, status)


def _body(request: HttpRequest) -> dict:
    if len(request.body) > 4 * 1024 * 1024:
        raise ApiError("الطلب أكبر من الحد المسموح.", 413)
    try:
        value = json.loads(request.body.decode("utf-8") or "{}")
    except Exception:
        raise ApiError("صيغة الطلب غير صحيحة.", 400)
    if not isinstance(value, dict):
        raise ApiError("صيغة الطلب غير صحيحة.", 400)
    return value


def _ip(request: HttpRequest) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def _token(request: HttpRequest) -> str | None:
    header = request.META.get("HTTP_AUTHORIZATION", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip()
    return request.META.get("HTTP_X_TOKEN") or None


def _require_grad(request: HttpRequest) -> dict:
    return auth.account_from_token(_token(request))


def _require_admin(request: HttpRequest) -> None:
    if not auth.admin_from_token(_token(request)):
        raise ApiError("جلسة الإدارة منتهية. سجّل الدخول.", 401, "unauthorized")


def _graduate_or_404(account: dict) -> dict:
    for graduate in store.read("graduates", []):
        if graduate.get("graduate_id") == account["graduate_id"]:
            return graduate
    raise ApiError("سجل الخريج غير موجود.", 404, "graduate_missing")


def _current_station_doc(now=None):
    doc = store.read("stations", {})
    if not doc.get("stations"):
        raise ApiError("بيانات المحطات غير متاحة.", 503)
    now = now or rules.now_riyadh()
    station = rules.current_station(doc["stations"], now)
    return doc, station, now


def _station_for_email(graduate: dict, station: dict) -> dict:
    return rules.station_detail(station, graduate)


def _queue_welcome(account: dict) -> None:
    if settings.EMAIL_ENABLED is False or not settings.RESEND_API_KEY:
        return

    def job(account_id: str):
        try:
            latest = auth.find_account(account_id)
            if not latest or latest.get("welcome_sent_at"):
                return
            grad = None
            for row in store.read("graduates", []):
                if row.get("graduate_id") == latest.get("graduate_id"):
                    grad = row
                    break
            doc = store.read("stations", {})
            if not grad or not doc.get("stations"):
                return
            station = rules.current_station(doc["stations"])
            result = emailer.send_welcome(latest, grad, rules.station_detail(station, grad))
            if result.get("ok"):
                auth.mark_welcome_sent(account_id)
        except Exception as exc:  # pragma: no cover - background
            log.warning("welcome email failed: %s", exc)

    _executor.submit(job, account["id"])


# --------------------------------------------------------------------------- #
# public
# --------------------------------------------------------------------------- #


def health(request: HttpRequest):
    return _json({
        "ok": True,
        "version": store.current_version(),
        "time": rules.iso(rules.now_riyadh()),
        "graduates": len(store.read("graduates", [])),
        "stations": len(store.read("stations", {}).get("stations", [])),
    })


def public_summary(request: HttpRequest):
    return _json({"ok": True, **rules.public_summary()})


def register(request: HttpRequest):
    if request.method != "POST":
        return _error("استخدم POST.", 405)
    try:
        auth.rate_limit("register:" + _ip(request), limit=8)
        body = _body(request)
        result = auth.register(
            student_id=str(body.get("student_id", ""))[:40],
            email=str(body.get("email", ""))[:200],
            password=str(body.get("password", ""))[:200],
            graduate_id=str(body.get("graduate_id", ""))[:40] or None,
        )
        account = auth.find_account(result["id"])
        if account:
            _queue_welcome(account)
        return _json({"ok": True, "token": result["token"], "account": {k: result[k] for k in ("id", "email", "graduate_id")}, "journey": _journey(account)})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def login(request: HttpRequest):
    if request.method != "POST":
        return _error("استخدم POST.", 405)
    try:
        auth.rate_limit("login:" + _ip(request), limit=12)
        body = _body(request)
        result = auth.login(
            identifier=str(body.get("identifier", ""))[:200],
            password=str(body.get("password", ""))[:200],
            graduate_id=str(body.get("graduate_id", ""))[:40] or None,
        )
        account = auth.find_account(result["id"])
        if account:
            _queue_welcome(account)
        return _json({"ok": True, "token": result["token"], "journey": _journey(account)})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def demo_login(request: HttpRequest):
    if request.method != "POST":
        return _error("استخدم POST.", 405)
    try:
        result = auth.demo_login()
        account = auth.find_account(result["id"])
        return _json({"ok": True, "token": result["token"], "journey": _journey(account)})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def _journey(account: dict | None) -> dict:
    if not account:
        raise ApiError("الحساب غير موجود.", 401)
    graduate = _graduate_or_404(account)
    return rules.journey_payload(account, graduate)


def me(request: HttpRequest):
    try:
        account = _require_grad(request)
        return _json({"ok": True, "journey": _journey(account)})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code)
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def journey(request: HttpRequest):
    try:
        account = _require_grad(request)
        return _json({"ok": True, "journey": _journey(account)})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code)
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def station_detail(request: HttpRequest, station_id: str):
    try:
        _require_grad(request)
        doc = store.read("stations", {})
        station = next((s for s in doc.get("stations", []) if s["id"] == station_id), None)
        if not station:
            raise ApiError("المحطة غير موجودة.", 404, "station_missing")
        graduate = _graduate_or_404(_require_grad(request))
        return _json({"ok": True, "station": rules.station_detail(station, graduate)})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code)
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code)


def sync(request: HttpRequest):
    try:
        _require_grad(request)
        doc, station, now = _current_station_doc()
        version = store.current_version()
        try:
            client_version = int(request.GET.get("v", "0"))
        except ValueError:
            client_version = 0
        current_order = int(station["order"])
        try:
            client_order = int(request.GET.get("station", "0"))
        except ValueError:
            client_order = 0
        changed = version != client_version or current_order != client_order
        return _json({
            "ok": True,
            "version": version,
            "changed": changed,
            "station": current_order,
            "station_id": station["id"],
            "server_time": rules.iso(now),
        })
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code)
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code)


# --------------------------------------------------------------------------- #
# admin
# --------------------------------------------------------------------------- #


def admin_login(request: HttpRequest):
    if request.method != "POST":
        return _error("استخدم POST.", 405)
    try:
        auth.rate_limit("admin:" + _ip(request), limit=8)
        body = _body(request)
        if not auth.admin_check(str(body.get("password", ""))):
            raise ApiError("كلمة مرور الإدارة غير صحيحة.", 401, "invalid")
        return _json({"ok": True, "token": auth.issue_token("admin", "admin")})
    except auth.AuthError as exc:
        return _error(exc.message, exc.status, exc.code)
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code)


def _snapshot() -> dict:
    graduates = store.read("graduates", [], copy_result=True)
    stations = store.read("stations", {}, copy_result=True)
    theme = store.read("theme", {}, copy_result=True)
    announcements = store.read("announcements", {}, copy_result=True)
    return {
        "ok": True,
        "version": store.current_version(),
        "graduates": graduates,
        "stations": stations,
        "theme": theme,
        "announcements": announcements,
        "stats": {
            "graduates": len(graduates),
            "accounts": auth.account_count(),
            "stations": len(stations.get("stations", [])),
            "backups": len(store.list_backups()),
            "ceremony": stations.get("meta", {}).get("ceremony", {}),
            "rehearsal": stations.get("meta", {}).get("rehearsal", {}),
        },
        "backups": store.list_backups()[:12],
        "server_time": rules.iso(rules.now_riyadh()),
    }


def admin_snapshot(request: HttpRequest):
    try:
        _require_admin(request)
        return _json(_snapshot())
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code)


def _validate_theme_phases(theme: dict, stations_doc: dict) -> list[str]:
    phases = sorted({s["phase"] for s in stations_doc.get("stations", [])})
    errors = schema.validate_theme(theme, phases)
    return errors


def admin_graduates(request: HttpRequest):
    try:
        _require_admin(request)
        if request.method == "GET":
            return _json({"ok": True, "graduates": store.read("graduates", [], copy_result=True), "version": store.current_version()})
        if request.method != "POST":
            return _error("استخدم GET أو POST.", 405)
        body = _body(request)
        rows = body.get("graduates")
        stations_doc = store.read("stations", {})
        errors = schema.validate_graduates(rows, stations_doc.get("meta"))
        if errors:
            return _error("لم يتم الحفظ: البيانات لا تطابق المخطط.", 422, "schema", {"details": errors[:40]})
        version = store.save("graduates", rows, reason="graduates")
        return _json({"ok": True, "version": version, "count": len(rows)})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def admin_stations(request: HttpRequest):
    try:
        _require_admin(request)
        if request.method == "GET":
            return _json({"ok": True, "stations": store.read("stations", {}, copy_result=True), "version": store.current_version()})
        if request.method != "POST":
            return _error("استخدم GET أو POST.", 405)
        body = _body(request)
        doc = body.get("stations")
        errors = schema.validate_stations(doc)
        theme = store.read("theme", {})
        allowed_phases = {c.get("label") for c in theme.get("categories", [])}
        if not errors and allowed_phases:
            used = {s.get("phase") for s in doc.get("stations", [])}
            if not used <= allowed_phases:
                errors.append("مرحلة محطة غير موجودة في فئات الهوية. عدّل الاسم ليطابق إحدى الفئات الحالية.")
        if errors:
            return _error("لم يتم الحفظ: بيانات المحطات غير صالحة.", 422, "schema", {"details": errors[:40]})
        version = store.save("stations", doc, reason="stations")
        return _json({"ok": True, "version": version})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def admin_theme(request: HttpRequest):
    try:
        _require_admin(request)
        if request.method == "GET":
            return _json({"ok": True, "theme": store.read("theme", {}, copy_result=True)})
        if request.method != "POST":
            return _error("استخدم GET أو POST.", 405)
        theme = _body(request).get("theme")
        stations_doc = store.read("stations", {})
        errors = schema.validate_theme(theme, sorted({s["phase"] for s in stations_doc.get("stations", [])}))
        if errors:
            return _error("لم يتم الحفظ: الهوية غير صالحة.", 422, "schema", {"details": errors[:40]})
        if isinstance(theme, dict):
            theme["updated_at"] = rules.iso(rules.now_riyadh())
        version = store.save("theme", theme, reason="theme")
        return _json({"ok": True, "version": version})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def admin_announcements(request: HttpRequest):
    try:
        _require_admin(request)
        if request.method == "GET":
            return _json({"ok": True, "announcements": store.read("announcements", {}, copy_result=True)})
        if request.method != "POST":
            return _error("استخدم GET أو POST.", 405)
        doc = _body(request).get("announcements")
        stations_doc = store.read("stations", {})
        phases = sorted({s["phase"] for s in stations_doc.get("stations", [])})
        errors = schema.validate_announcements(doc, phases)
        if errors:
            return _error("لم يتم الحفظ: الإعلانات غير صالحة.", 422, "schema", {"details": errors[:40]})
        if isinstance(doc, dict):
            doc["updated_at"] = rules.iso(rules.now_riyadh())
        version = store.save("announcements", doc, reason="announcements")
        return _json({"ok": True, "version": version})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def admin_notify(request: HttpRequest):
    try:
        _require_admin(request)
        if request.method != "POST":
            return _error("استخدم POST.", 405)
        body = _body(request)
        station_id = str(body.get("station_id", ""))
        test_email = str(body.get("test_email", "")).strip() or None
        doc = store.read("stations", {})
        station = next((s for s in doc.get("stations", []) if s["id"] == station_id), None)
        if not station:
            raise ApiError("المحطة غير موجودة.", 404, "station_missing")
        graduates = {g["graduate_id"]: g for g in store.read("graduates", [])}
        accounts = [a for a in auth.accounts_list() if a.get("email")]
        if test_email:
            account = {"email": test_email, "id": "test"}
            result = emailer.send_station_notice(account, next(iter(graduates.values())), rules.station_detail(station, next(iter(graduates.values()))))
            return _json({"ok": bool(result.get("ok")), "sent": 1 if result.get("ok") else 0, "error": result.get("error")})

        def job():
            sent = 0
            for account in accounts:
                graduate = graduates.get(account.get("graduate_id"))
                if not graduate:
                    continue
                result = emailer.send_station_notice(account, graduate, rules.station_detail(station, graduate))
                if result.get("ok"):
                    auth.set_notified(account["id"], int(station["order"]))
                    sent += 1
            log.info("station notice %s sent to %s accounts", station_id, sent)

        _executor.submit(job)
        return _json({"ok": True, "queued": len(accounts), "sent": 0})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


def admin_backups(request: HttpRequest):
    try:
        _require_admin(request)
        return _json({"ok": True, "backups": store.list_backups()})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code)


def admin_restore(request: HttpRequest):
    try:
        _require_admin(request)
        if request.method != "POST":
            return _error("استخدم POST.", 405)
        body = _body(request)
        folder = str(body.get("backup", ""))
        name = str(body.get("name", ""))
        if not re.fullmatch(r"[0-9TZ\-_a-zA-Z]+", folder):
            raise ApiError("نسخة احتياطية غير صالحة.", 400, "invalid")
        if name not in {"graduates", "stations", "theme", "announcements"}:
            raise ApiError("ملف غير مدعوم.", 400, "invalid")
        backup_path = Path(settings.DATA_DIR) / "backups" / folder / f"{name}.json"
        if not backup_path.is_file():
            raise ApiError("النسخة الاحتياطية غير موجودة.", 404, "missing")
        data = json.loads(backup_path.read_text(encoding="utf-8"))
        stations_doc = store.read("stations", {})
        if name == "graduates":
            errors = schema.validate_graduates(data, stations_doc.get("meta"))
        elif name == "stations":
            errors = schema.validate_stations(data)
        elif name == "theme":
            errors = schema.validate_theme(data, sorted({s["phase"] for s in stations_doc.get("stations", [])}))
        else:
            errors = schema.validate_announcements(data, sorted({s["phase"] for s in stations_doc.get("stations", [])}))
        if errors:
            return _error("النسخة الاحتياطية لا تطابق المخطط.", 422, "schema", {"details": errors[:20]})
        store.restore(folder, name)
        return _json({"ok": True, "version": store.current_version()})
    except ApiError as exc:
        return _error(exc.message, exc.status, exc.code, exc.extra)


# --------------------------------------------------------------------------- #
# static entry points (dev; Caddy serves these in production)
# --------------------------------------------------------------------------- #


def _html(name: str) -> HttpResponse:
    path = Path(settings.FRONTEND_DIR) / name
    if not path.is_file():
        return HttpResponse("Frontend not built", status=500)
    response = HttpResponse(path.read_text(encoding="utf-8"), content_type="text/html; charset=utf-8")
    response["Cache-Control"] = "no-cache"
    return response


def frontend_index(request: HttpRequest):
    return _html("index.html")


def frontend_admin(request: HttpRequest):
    return _html("admin.html")


def service_worker(request: HttpRequest):
    path = Path(settings.FRONTEND_DIR) / "sw.js"
    if not path.is_file():
        return HttpResponse("", status=404)
    response = HttpResponse(path.read_text(encoding="utf-8"), content_type="application/javascript; charset=utf-8")
    response["Cache-Control"] = "no-cache"
    response["Service-Worker-Allowed"] = "/"
    return response
