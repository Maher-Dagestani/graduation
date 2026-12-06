"""Password auth, signed stateless tokens, and account storage."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any

from django.conf import settings

from . import store

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_attempts: dict[str, list[float]] = {}
_attempts_lock = threading.Lock()


class AuthError(Exception):
    def __init__(self, code: str, message: str, status: int = 400, extra: dict | None = None):
        self.code = code
        self.message = message
        self.status = status
        self.extra = extra or {}
        super().__init__(message)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    iterations = 260_000
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${_b64(salt)}${_b64(digest)}"


def check_password(password: str, encoded: str) -> bool:
    try:
        algorithm, iterations, salt_b64, digest_b64 = encoded.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        salt = _unb64(salt_b64)
        expected = _unb64(digest_b64)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iterations))
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _sign(payload_b64: str) -> str:
    key = settings.SECRET_KEY.encode("utf-8")
    return _b64(hmac.new(key, payload_b64.encode("ascii"), hashlib.sha256).digest())


def issue_token(subject: str, role: str = "grad", ttl: int | None = None) -> str:
    ttl = ttl if ttl is not None else (settings.TOKEN_TTL_ADMIN if role == "admin" else settings.TOKEN_TTL_GRAD)
    now = int(time.time())
    payload = {"sub": subject, "role": role, "iat": now, "exp": now + ttl, "nonce": secrets.token_hex(6)}
    payload_b64 = _b64(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    return f"{payload_b64}.{_sign(payload_b64)}"


def read_token(token: str | None, role: str | None = None) -> dict | None:
    if not token or "." not in token:
        return None
    payload_b64, signature = token.rsplit(".", 1)
    if not hmac.compare_digest(_sign(payload_b64), signature):
        return None
    try:
        payload = json.loads(_unb64(payload_b64))
    except Exception:
        return None
    if int(payload.get("exp", 0)) < int(time.time()):
        return None
    if role and payload.get("role") != role:
        return None
    return payload


def rate_limit(key: str, limit: int = 12, window: int = 600) -> None:
    now = time.time()
    with _attempts_lock:
        bucket = [t for t in _attempts.get(key, []) if now - t < window]
        if len(bucket) >= limit:
            raise AuthError("rate_limited", "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.", 429)
        bucket.append(now)
        _attempts[key] = bucket


def accounts_doc() -> dict:
    doc = store.read("accounts", {"accounts": {}, "updated_at": None})
    doc.setdefault("accounts", {})
    return doc


def accounts_list() -> list[dict]:
    return list(accounts_doc()["accounts"].values())


def find_account(account_id: str) -> dict | None:
    return accounts_doc()["accounts"].get(account_id)


def by_email(email: str) -> dict | None:
    email = email.strip().lower()
    for account in accounts_list():
        if account.get("email_norm") == email:
            return account
    return None


def by_graduate(graduate_id: str) -> dict | None:
    for account in accounts_list():
        if account.get("graduate_id") == graduate_id:
            return account
    return None


def by_student(student_id: str) -> list[dict]:
    return [a for a in accounts_list() if a.get("student_id") == student_id]


def _graduate(graduate_id: str) -> dict | None:
    for row in store.read("graduates", []):
        if row.get("graduate_id") == graduate_id:
            return row
    return None


def candidates_for_student(student_id: str) -> list[dict]:
    out = []
    for row in store.read("graduates", []):
        if row.get("student_id") == student_id:
            out.append({
                "graduate_id": row["graduate_id"],
                "name": row["name"],
                "college": row.get("college"),
                "degree": row.get("degree"),
            })
    return out


def _public_account(account: dict) -> dict:
    return {k: v for k, v in account.items() if k not in {"password_hash"}}


def register(student_id: str, email: str, password: str, graduate_id: str | None = None) -> dict:
    student_id = (student_id or "").strip()
    email = (email or "").strip().lower()
    password = password or ""
    if not student_id:
        raise AuthError("student_id_required", "الرقم الجامعي مطلوب.", 422)
    if not EMAIL_RE.match(email):
        raise AuthError("email_invalid", "أدخل بريدًا إلكترونيًا صحيحًا.", 422)
    if len(password) < 8:
        raise AuthError("password_short", "كلمة المرور يجب أن تكون 8 أحرف على الأقل.", 422)

    matches = [g for g in store.read("graduates", []) if g.get("student_id") == student_id]
    if graduate_id:
        matches = [g for g in matches if g.get("graduate_id") == graduate_id]
    if not matches:
        raise AuthError("not_found", "لم نجد رقمًا جامعيًا مطابقًا في بيانات الدفعة.", 404)
    if len(matches) > 1 and not graduate_id:
        raise AuthError(
            "ambiguous",
            "هذا الرقم مرتبط بأكثر من سجل. اختر سجلك.",
            409,
            {"candidates": [{"graduate_id": g["graduate_id"], "name": g["name"], "college": g["college"], "degree": g["degree"]} for g in matches]},
        )
    graduate = matches[0]

    if by_email(email):
        raise AuthError("email_taken", "هذا البريد مسجّل بالفعل. سجّل الدخول بدلًا من ذلك.", 409)
    if by_graduate(graduate["graduate_id"]):
        raise AuthError("already_registered", "هذا السجل أنشأ حسابًا بالفعل. سجّل الدخول.", 409)

    now = utc_now()

    def create(doc: dict) -> dict:
        # Re-check inside the write lock.
        for account in doc["accounts"].values():
            if account.get("email_norm") == email:
                raise AuthError("email_taken", "هذا البريد مسجّل بالفعل.", 409)
            if account.get("graduate_id") == graduate["graduate_id"]:
                raise AuthError("already_registered", "هذا السجل أنشأ حسابًا بالفعل.", 409)
        account = {
            "id": "a_" + uuid.uuid4().hex[:14],
            "graduate_id": graduate["graduate_id"],
            "student_id": graduate["student_id"],
            "email": email,
            "email_norm": email,
            "password_hash": hash_password(password),
            "created_at": now,
            "last_login_at": now,
            "welcome_sent_at": None,
            "last_station_order": 0,
            "last_notified_order": 0,
        }
        doc["accounts"][account["id"]] = account
        return account

    account = store.mutate_accounts(create)
    return {**_public_account(account), "token": issue_token(account["id"], "grad")}


def login(identifier: str, password: str, graduate_id: str | None = None) -> dict:
    identifier = (identifier or "").strip()
    password = password or ""
    if not identifier or not password:
        raise AuthError("missing", "أدخل بيانات الدخول.", 422)

    if "@" in identifier:
        account = by_email(identifier)
        if not account:
            raise AuthError("invalid", "البريد أو كلمة المرور غير صحيحة.", 401)
        if not check_password(password, account["password_hash"]):
            raise AuthError("invalid", "البريد أو كلمة المرور غير صحيحة.", 401)
    else:
        linked = by_student(identifier)
        if not linked:
            raise AuthError("not_registered", "لا يوجد حساب بهذا الرقم الجامعي. أنشئ حسابًا أولًا.", 404)
        if len(linked) > 1 and not graduate_id:
            candidates = []
            for a in linked:
                grad = _graduate(a["graduate_id"])
                candidates.append({
                    "graduate_id": a["graduate_id"],
                    "name": grad["name"] if grad else a["graduate_id"],
                })
            raise AuthError(
                "ambiguous",
                "هذا الرقم مرتبط بأكثر من حساب. اختر سجلك.",
                409,
                {"candidates": candidates},
            )
        if graduate_id:
            linked = [a for a in linked if a.get("graduate_id") == graduate_id]
        if not linked:
            raise AuthError("invalid", "البريد أو كلمة المرور غير صحيحة.", 401)
        account = linked[0]
        if not check_password(password, account["password_hash"]):
            raise AuthError("invalid", "الرقم الجامعي أو كلمة المرور غير صحيحة.", 401)

    now = utc_now()
    store.mutate_accounts(lambda doc: doc["accounts"][account["id"]].update({"last_login_at": now}))
    account = find_account(account["id"]) or account
    return {**_public_account(account), "token": issue_token(account["id"], "grad")}


def account_from_token(token: str | None) -> dict:
    payload = read_token(token, "grad")
    if not payload:
        raise AuthError("unauthorized", "انتهت الجلسة. سجّل الدخول من جديد.", 401)
    account = find_account(payload["sub"])
    if not account:
        raise AuthError("unauthorized", "الحساب غير موجود.", 401)
    return account


def ensure_demo_account() -> dict:
    email = settings.DEMO_EMAIL.strip().lower()
    existing = by_email(email)
    if existing:
        return existing
    graduate = _graduate(settings.DEMO_GRADUATE_ID)
    if not graduate:
        graduate = next(iter(store.read("graduates", [])), None)
    if not graduate:
        raise AuthError("no_data", "لا توجد بيانات خريجين.", 500)
    if by_graduate(graduate["graduate_id"]):
        # The demo profile was claimed; pick the next unclaimed graduate.
        claimed = {a["graduate_id"] for a in accounts_list()}
        graduate = next((g for g in store.read("graduates", []) if g["graduate_id"] not in claimed), graduate)
    now = utc_now()

    def create(doc: dict) -> dict:
        for account in doc["accounts"].values():
            if account.get("email_norm") == email:
                return account
        account = {
            "id": "a_" + uuid.uuid4().hex[:14],
            "graduate_id": graduate["graduate_id"],
            "student_id": graduate["student_id"],
            "email": email,
            "email_norm": email,
            "password_hash": hash_password(settings.DEMO_PASSWORD),
            "created_at": now,
            "last_login_at": now,
            "welcome_sent_at": now,
            "last_station_order": 0,
            "last_notified_order": 0,
        }
        doc["accounts"][account["id"]] = account
        return account

    return store.mutate_accounts(create)


def demo_login() -> dict:
    account = ensure_demo_account()
    now = utc_now()
    store.mutate_accounts(lambda doc: doc["accounts"][account["id"]].update({"last_login_at": now}))
    return {**_public_account(account), "token": issue_token(account["id"], "grad")}


def mark_welcome_sent(account_id: str) -> None:
    def update(doc: dict):
        if account_id in doc["accounts"]:
            doc["accounts"][account_id]["welcome_sent_at"] = utc_now()

    store.mutate_accounts(update)


def set_notified(account_id: str, order: int) -> None:
    def update(doc: dict):
        if account_id in doc["accounts"]:
            doc["accounts"][account_id]["last_notified_order"] = int(order)

    store.mutate_accounts(update)


def admin_check(password: str) -> bool:
    return bool(password) and hmac.compare_digest(str(password), str(settings.ADMIN_PASSWORD))


def admin_from_token(token: str | None) -> bool:
    return read_token(token, "admin") is not None


def account_count() -> int:
    return len(accounts_doc()["accounts"])
