from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest
from django.conf import settings as django_settings

from core import auth, store

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture()
def data_dir(tmp_path, settings):
    for name in ("graduates", "stations", "theme", "announcements", "version"):
        shutil.copy2(ROOT / "data" / f"{name}.json", tmp_path / f"{name}.json")
    settings.DATA_DIR = tmp_path
    settings.EMAIL_ENABLED = False
    settings.RESEND_API_KEY = ""
    settings.ADMIN_PASSWORD = "test-admin-pass"
    settings.SECRET_KEY = "test-secret-key-for-jwt"
    store._cache.clear()
    auth._attempts.clear()
    yield tmp_path
    store._cache.clear()
    auth._attempts.clear()


@pytest.fixture()
def graduates(data_dir):
    return json.loads((data_dir / "graduates.json").read_text(encoding="utf-8"))


@pytest.fixture()
def stations_doc(data_dir):
    return json.loads((data_dir / "stations.json").read_text(encoding="utf-8"))
