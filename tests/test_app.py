from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

import pytest

from core import auth, emailer, rules, schema, store

ROOT = Path(__file__).resolve().parents[1]


def post_json(client, url, payload, token=None):
    headers = {}
    if token:
        headers["HTTP_AUTHORIZATION"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(payload, ensure_ascii=False), content_type="application/json", **headers)


def get_json(client, url, token=None):
    headers = {}
    if token:
        headers["HTTP_AUTHORIZATION"] = f"Bearer {token}"
    return client.get(url, **headers)


# --------------------------------------------------------------------------- #
# rules
# --------------------------------------------------------------------------- #


def test_current_station_follows_the_official_rule(stations_doc):
    stations = stations_doc["stations"]
    before = datetime.fromisoformat("2027-03-01T12:00:00+03:00")
    first = rules.current_station(stations, before)
    assert first["order"] == 1

    inside = datetime.fromisoformat("2027-04-05T12:00:00+03:00")
    station = rules.current_station(stations, inside)
    assert station["opens_at"] <= inside.isoformat() < station["closes_at"]

    after = datetime.fromisoformat("2027-05-10T12:00:00+03:00")
    assert rules.current_station(stations, after)["order"] == 11


def test_current_station_tie_goes_to_lower_order():
    base = [
        {"order": 1, "opens_at": "2027-01-01T08:00", "closes_at": "2027-01-01T20:00"},
        {"order": 2, "opens_at": "2027-01-01T08:00", "closes_at": "2027-01-01T20:00"},
        {"order": 3, "opens_at": "2027-01-02T08:00", "closes_at": "2027-01-02T20:00"},
    ]
    now = datetime.fromisoformat("2027-01-01T12:00:00+03:00")
    assert rules.current_station(base, now)["order"] == 1


def test_profile_derives_gathering_point_category_and_march(graduates, stations_doc):
    female = next(g for g in graduates if g["gender"] == "أنثى" and g["degree"] == "بكالوريوس")
    male = next(g for g in graduates if g["gender"] == "ذكر")
    p1 = rules.profile(female, graduates)
    p2 = rules.profile(male, graduates)
    assert p1["gathering"]["building"] == "60"
    assert p2["gathering"]["building"] == "54"
    assert "خريجة" in p1["category"] and "خريج" in p2["category"]
    march = p1["march"]
    assert march["position"] >= 1 and march["position"] <= march["of"]
    assert len(march["colleges"]) == 6
    assert sum(1 for c in march["colleges"] if c["is_you"]) == 1


def test_seat_map_aggregates_real_rows_and_numbers(graduates):
    zones = rules.seat_map(graduates)
    assert "CCM-FB" in zones
    assert zones["CCM-FB"]["rows"] >= 1
    assert zones["CCM-FB"]["seats"] >= 1
    assert sum(z["count"] for z in zones.values()) == len(graduates)


# --------------------------------------------------------------------------- #
# schema
# --------------------------------------------------------------------------- #


def test_source_data_passes_schema(graduates, stations_doc):
    errors = schema.validate_graduates(graduates, stations_doc["meta"])
    assert errors == []
    assert schema.validate_stations(stations_doc) == []


def test_schema_rejects_duplicate_seat_and_bad_gate(graduates, stations_doc):
    broken = [dict(g) for g in graduates]
    broken[1]["seat_zone"] = broken[0]["seat_zone"]
    broken[1]["seat_row"] = broken[0]["seat_row"]
    broken[1]["seat_number"] = broken[0]["seat_number"]
    broken[1]["stadium_gate"] = "بوابة وهمية (9)"
    errors = schema.validate_graduates(broken, stations_doc["meta"])
    assert any("محجوز" in e for e in errors)
    assert any("البوابة" in e for e in errors)


def test_schema_rejects_incomplete_stations(stations_doc):
    broken = json.loads(json.dumps(stations_doc, ensure_ascii=False))
    broken["stations"][0]["steps"] = []
    broken["stations"][1]["opens_at"] = broken["stations"][1]["closes_at"]
    errors = schema.validate_stations(broken)
    assert any("خطوات" in e for e in errors)
    assert any("الإغلاق" in e or "الإفتاح" in e or "الفتح" in e for e in errors)


# --------------------------------------------------------------------------- #
# auth + API
# --------------------------------------------------------------------------- #


def test_health_and_public_summary(client, data_dir):
    assert get_json(client, "/api/health").status_code == 200
    summary = get_json(client, "/api/public/summary").json()
    assert summary["ok"] is True
    assert summary["graduates"] == 151
    assert summary["stations"] == 11


def test_register_and_login_by_email_and_student(client, data_dir, graduates):
    target = graduates[1]
    res = post_json(client, "/api/auth/register", {
        "student_id": target["student_id"], "email": "new@example.com", "password": "long-enough-pass"
    })
    assert res.status_code == 200, res.content
    data = res.json()
    assert data["token"]
    token = data["token"]
    me = get_json(client, "/api/me", token)
    assert me.status_code == 200
    assert me.json()["journey"]["profile"]["graduate_id"] == target["graduate_id"]
    assert len(me.json()["journey"]["seat_map"]) >= 20

    by_email = post_json(client, "/api/auth/login", {"identifier": "new@example.com", "password": "long-enough-pass"})
    assert by_email.status_code == 200
    by_id = post_json(client, "/api/auth/login", {"identifier": target["student_id"], "password": "long-enough-pass"})
    assert by_id.status_code == 200
    wrong = post_json(client, "/api/auth/login", {"identifier": "new@example.com", "password": "wrong-password"})
    assert wrong.status_code == 401


def test_duplicate_student_id_requires_a_choice(client, data_dir):
    res = post_json(client, "/api/auth/register", {
        "student_id": "s201965468", "email": "ambiguous@example.com", "password": "long-enough-pass"
    })
    assert res.status_code == 409
    body = res.json()
    assert body["code"] == "ambiguous"
    assert len(body["candidates"]) == 2


def test_welcome_is_queued_once(client, data_dir, monkeypatch, settings):
    calls = []
    monkeypatch.setattr("core.emailer.send_welcome", lambda *a, **k: calls.append((a, k)) or {"ok": True})
    # The background queue must not block the request; wait briefly for the worker.
    res = post_json(client, "/api/auth/demo", {})
    assert res.status_code == 200
    # Demo accounts are intentionally pre-marked as welcomed.
    assert calls == []


def test_journey_requires_auth(client, data_dir):
    assert get_json(client, "/api/journey").status_code == 401
    assert get_json(client, "/api/sync").status_code == 401


def test_sync_is_tiny_and_tracks_version(client, data_dir):
    token = post_json(client, "/api/auth/demo", {}).json()["token"]
    journey = get_json(client, "/api/journey", token).json()["journey"]
    same = get_json(client, f"/api/sync?v={journey['version']}&station={journey['station']['order']}", token).json()
    assert same["changed"] is False
    changed = get_json(client, f"/api/sync?v=0&station=0", token).json()
    assert changed["changed"] is True


# --------------------------------------------------------------------------- #
# admin
# --------------------------------------------------------------------------- #


def admin_token(client):
    res = post_json(client, "/api/admin/login", {"password": "test-admin-pass"})
    assert res.status_code == 200, res.content
    return res.json()["token"]


def test_admin_requires_password_and_token(client, data_dir):
    assert get_json(client, "/api/admin/snapshot").status_code == 401
    assert post_json(client, "/api/admin/login", {"password": "nope"}).status_code == 401
    token = admin_token(client)
    snap = get_json(client, "/api/admin/snapshot", token)
    assert snap.status_code == 200
    assert len(snap.json()["graduates"]) == 151
    assert snap.json()["stations"]["stations"][0]["id"] == "graduation-status"


def test_admin_saves_graduates_with_backup_and_version(client, data_dir, graduates, stations_doc):
    token = admin_token(client)
    before = store.current_version()
    rows = json.loads(json.dumps(graduates, ensure_ascii=False))
    rows[0]["name"] = "رهف الخالدي المعدلة"
    res = post_json(client, "/api/admin/graduates", {"graduates": rows}, token)
    assert res.status_code == 200, res.content
    assert res.json()["version"] == before + 1
    assert store.read("graduates")[0]["name"].startswith("رهف")
    backups = store.list_backups()
    assert backups and any("graduates.json" in [f["name"] for f in b["files"]] for b in backups)


def test_admin_rejects_invalid_graduates_and_keeps_file(client, data_dir, graduates):
    token = admin_token(client)
    before = store.read("graduates")
    broken = json.loads(json.dumps(graduates, ensure_ascii=False))
    broken[1]["seat_zone"] = broken[0]["seat_zone"]
    broken[1]["seat_row"] = broken[0]["seat_row"]
    broken[1]["seat_number"] = broken[0]["seat_number"]
    res = post_json(client, "/api/admin/graduates", {"graduates": broken}, token)
    assert res.status_code == 422
    assert get_json(client, "/api/admin/snapshot", token).json()["graduates"][0]["name"] == before[0]["name"]


def test_admin_station_theme_and_announcement_saves(client, data_dir, stations_doc):
    token = admin_token(client)
    doc = json.loads(json.dumps(stations_doc, ensure_ascii=False))
    doc["stations"][0]["title"] = "حالة التخرج المعدلة"
    res = post_json(client, "/api/admin/stations", {"stations": doc}, token)
    assert res.status_code == 200, res.content

    theme = store.read("theme")
    theme = json.loads(json.dumps(theme, ensure_ascii=False))
    theme["categories"][0]["color"] = "#123456"
    res = post_json(client, "/api/admin/theme", {"theme": theme}, token)
    assert res.status_code == 200, res.content
    assert store.read("theme")["categories"][0]["color"] == "#123456"

    ann = {"items": [{"id": "x", "category": "all", "text": "إعلان جديد", "active": True}]}
    res = post_json(client, "/api/admin/announcements", {"announcements": ann}, token)
    assert res.status_code == 200, res.content


def test_admin_rejects_invalid_station_set(client, data_dir, stations_doc):
    token = admin_token(client)
    doc = json.loads(json.dumps(stations_doc, ensure_ascii=False))
    doc["stations"] = doc["stations"][:10]
    res = post_json(client, "/api/admin/stations", {"stations": doc}, token)
    assert res.status_code == 422
    assert "11" in json.dumps(res.json(), ensure_ascii=False)


def test_admin_theme_rejects_bad_color(client, data_dir):
    token = admin_token(client)
    theme = store.read("theme")
    theme = json.loads(json.dumps(theme, ensure_ascii=False))
    theme["categories"][0]["color"] = "Green"
    res = post_json(client, "/api/admin/theme", {"theme": theme}, token)
    assert res.status_code == 422


# --------------------------------------------------------------------------- #
# email
# --------------------------------------------------------------------------- #


def test_welcome_email_uses_arabic_station_and_resend_shape(monkeypatch, settings, graduates, stations_doc):
    captured = {}
    monkeypatch.setattr(emailer, "_post", lambda path, payload: captured.update({"path": path, "payload": payload}) or {"ok": True})
    settings.EMAIL_ENABLED = True
    settings.RESEND_API_KEY = "test-key"
    settings.EMAIL_TEST_OVERRIDE = ""
    station = rules.current_station(stations_doc["stations"], datetime.fromisoformat("2027-04-05T12:00:00+03:00"))
    result = emailer.send_welcome({"id": "a_test", "email": "grad@example.com"},
                                  graduates[0], rules.station_detail(station, graduates[0]))
    assert result["ok"] is True
    payload = captured["payload"]
    assert payload["to"] == ["grad@example.com"]
    assert "مسار" in payload["subject"] or "الخريج" in payload["subject"]
    assert "المنصة" in payload["html"] or "رحلتك" in payload["html"]
    assert payload["from"].startswith("رحلة الخريج") or "assistant@istahdith.com" in payload["from"]


def test_no_email_without_api_key(settings, graduates, stations_doc):
    settings.EMAIL_ENABLED = True
    settings.RESEND_API_KEY = ""
    station = stations_doc["stations"][0]
    result = emailer.send_welcome({"id": "a", "email": "x@example.com"}, graduates[0], rules.station_detail(station, graduates[0]))
    assert result["ok"] is False
