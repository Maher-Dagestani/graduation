"""Django settings — stateless JSON-backed API for the graduation journey."""

from __future__ import annotations

import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("DATA_DIR", BASE_DIR / "data"))
FRONTEND_DIR = BASE_DIR / "frontend"


def _load_env(path: Path) -> None:
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env(BASE_DIR / ".env")
_load_env(Path("/etc/grad-journey.env"))


def _secret_key() -> str:
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fp = DATA_DIR / ".secret"
    if fp.is_file():
        return fp.read_text(encoding="utf-8").strip()
    value = secrets.token_hex(40)
    fp.write_text(value, encoding="utf-8")
    fp.chmod(0o600)
    return value


SECRET_KEY = _secret_key()
DEBUG = os.environ.get("DEBUG", "0") in {"1", "true", "yes"}
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("ALLOWED_HOSTS", "*").split(",") if h.strip()]
USE_X_FORWARDED_HOST = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

INSTALLED_APPS = [
    "django.contrib.staticfiles",
    "core",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.gzip.GZipMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "gradjourney.urls"
WSGI_APPLICATION = "gradjourney.wsgi.application"

DATABASES = {
    "default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}
}

LANGUAGE_CODE = "ar"
TIME_ZONE = "Asia/Riyadh"
USE_I18N = True
USE_TZ = True
APPEND_SLASH = False

STATIC_URL = "/static/"
STATICFILES_DIRS = [FRONTEND_DIR]
STATIC_ROOT = BASE_DIR / "staticfiles"

DATA_UPLOAD_MAX_MEMORY_SIZE = 8 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 8 * 1024 * 1024

# ---------------------------------------------------------------- app config
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "change-me-now")
DEMO_EMAIL = os.environ.get("DEMO_EMAIL", "demo@kfupm.edu.sa")
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD", "demo1234")
DEMO_GRADUATE_ID = os.environ.get("DEMO_GRADUATE_ID", "G57-0001")
DEMO_NOW = os.environ.get("DEMO_NOW", "")

PUBLIC_BASE_URL = os.environ.get("PUBLIC_BASE_URL", "https://kfupm.istahdith.com").rstrip("/")
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
EMAIL_FROM = os.environ.get(
    "EMAIL_FROM", "رحلة الخريج — جامعة الملك فهد <assistant@istahdith.com>"
)
EMAIL_REPLY_TO = os.environ.get("EMAIL_REPLY_TO", "assistant@istahdith.com")
EMAIL_ENABLED = os.environ.get("EMAIL_ENABLED", "1") not in {"0", "false", "no"}
EMAIL_TEST_OVERRIDE = os.environ.get("EMAIL_TEST_OVERRIDE", "")

TOKEN_TTL_GRAD = 60 * 60 * 24 * 45
TOKEN_TTL_ADMIN = 60 * 60 * 18
MAX_BACKUPS = int(os.environ.get("MAX_BACKUPS", "30"))
ALLOWED_FONTS_AR = ["Reem Kufi", "Tajawal", "IBM Plex Sans Arabic"]
ALLOWED_FONTS_EN = ["Orbitron", "Space Grotesk"]

CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(asctime)s %(levelname)s %(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
REFERRER_POLICY = "same-origin"
