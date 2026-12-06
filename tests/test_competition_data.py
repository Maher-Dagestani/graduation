"""Data contract tests for the grad-journey app.

The app has no code in this repo yet, so these tests lock down the *inputs* it
will be built on: the original competition package in ``extra-sources/``.

Everything here reads the real files shipped in the repo - no fixtures, no
mocks. They are meant to fail loudly when someone swaps the data package and
the shape drifts, which is the exact thing that breaks the app late.

Run:  python -m pytest tests/ -v
"""

from __future__ import annotations

import json
import re
from datetime import datetime
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "extra-sources"
GUIDE = SOURCES / "دليل المسار التقني.pdf"
ATTACHMENTS = SOURCES / "مرفقات المسار التقني"
DATA_DIR = ATTACHMENTS / "1 البيانات"
GRADUATES_FILE = DATA_DIR / "mock_graduates.json"
STATIONS_FILE = DATA_DIR / "stations.json"

SEATING_PLAN = ATTACHMENTS / "2 الاستاد والجلوس" / "مخطط الجلوس.pdf"
GATES_MAP = ATTACHMENTS / "2 الاستاد والجلوس" / "خريطة بوابات الاستاد.png"
MARCH_ROUTE = ATTACHMENTS / "3 المسيرة" / "مسار المسيرة.jpg"
BUSES_PLAN = ATTACHMENTS / "4 الوصول يوم الحفل" / "خطة الحافلات للدفعة 56.pdf"
VEHICLES_IN = ATTACHMENTS / "4 الوصول يوم الحفل" / "خطة دخول المركبات.jpg"
VEHICLES_OUT = ATTACHMENTS / "4 الوصول يوم الحفل" / "خطة خروج المركبات.jpg"

GRADUATE_FIELDS = {
    "graduate_id",
    "student_id",
    "name",
    "gender",
    "college",
    "college_code",
    "degree",
    "march_group",
    "college_order_in_march",
    "seat_zone",
    "seat_row",
    "seat_number",
    "guest_tickets",
    "gown_pickup_date",
    "rehearsal_date",
    "ceremony_date",
    "stadium_gate",
    "stadium_exit",
    "gown_pickup_location",
}

STATION_FIELDS = {
    "id",
    "order",
    "phase",
    "title",
    "question",
    "opens_at",
    "closes_at",
    "summary",
    "steps",
    "male",
    "female",
    "location",
    "bring",
    "next_deadline",
    "links",
    "source",
}

GENDER_ZONE = {"أنثى": "-F", "ذكر": "-M"}
GATE_WITH_ID = re.compile(r"^(?P<name>.+?)\s*\((?P<id>\d+)\)$")


def load_json(path: Path):
    if not path.is_file():
        pytest.fail(f"missing source file: {path.relative_to(ROOT)}")
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def graduates() -> list[dict]:
    data = load_json(GRADUATES_FILE)
    assert isinstance(data, list), "mock_graduates.json must be a list of graduates"
    return data


@pytest.fixture(scope="module")
def station_doc() -> dict:
    return load_json(STATIONS_FILE)


@pytest.fixture(scope="module")
def meta(station_doc) -> dict:
    return station_doc["meta"]


@pytest.fixture(scope="module")
def stations(station_doc) -> list[dict]:
    return station_doc["stations"]


@pytest.fixture(scope="module")
def gates(meta) -> dict[str, int]:
    return {g["name"]: g["id"] for g in meta["stadium_gates"]}


# --------------------------------------------------------------------------- #
# the original competition package is actually here
# --------------------------------------------------------------------------- #


def test_guide_is_a_pdf():
    assert GUIDE.is_file(), "the technical track guide must ship in extra-sources/"
    assert GUIDE.stat().st_size > 100_000
    assert GUIDE.read_bytes()[:4] == b"%PDF", "guide is not a real PDF"


@pytest.mark.parametrize(
    "path",
    [SEATING_PLAN, BUSES_PLAN, GATES_MAP, MARCH_ROUTE, VEHICLES_IN, VEHICLES_OUT],
    ids=lambda p: p.name,
)
def test_referenced_asset_present(path: Path):
    assert path.is_file(), f"missing referenced asset: {path.relative_to(ROOT)}"
    assert path.stat().st_size > 10_000


# --------------------------------------------------------------------------- #
# graduates
# --------------------------------------------------------------------------- #


def test_graduates_not_empty(graduates):
    assert len(graduates) > 0


def test_every_graduate_has_the_full_schema(graduates):
    for grad in graduates:
        missing = GRADUATE_FIELDS - set(grad)
        assert not missing, f"{grad.get('graduate_id')} is missing {sorted(missing)}"


def test_graduate_ids_are_unique_and_match_batch(graduates, meta):
    ids = [g["graduate_id"] for g in graduates]
    assert len(ids) == len(set(ids)), "duplicate graduate_id"
    prefix = f"G{meta['batch']}-"
    bad = [i for i in ids if not re.fullmatch(re.escape(prefix) + r"\d{4}", i)]
    assert not bad, f"graduate_id does not follow {prefix}NNNN: {bad[:5]}"


def test_every_seat_is_assigned_once(graduates):
    seats = [(g["seat_zone"], g["seat_row"], g["seat_number"]) for g in graduates]
    dupes = {s for s in seats if seats.count(s) > 1}
    assert not dupes, f"two graduates share a seat: {sorted(dupes)[:5]}"


def test_seat_zone_matches_college_and_gender(graduates):
    for grad in graduates:
        assert grad["seat_zone"].startswith(grad["college_code"] + "-"), (
            f"{grad['graduate_id']} sits in {grad['seat_zone']} but belongs to {grad['college_code']}"
        )
        marker = GENDER_ZONE[grad["gender"]]
        assert marker in grad["seat_zone"], (
            f"{grad['graduate_id']} ({grad['gender']}) sits in {grad['seat_zone']}"
        )


def test_college_code_maps_to_one_college_name(graduates):
    mapping: dict[str, set[str]] = {}
    for grad in graduates:
        mapping.setdefault(grad["college_code"], set()).add(grad["college"])
    ambiguous = {k: v for k, v in mapping.items() if len(v) > 1}
    assert not ambiguous, f"one code, several college names: {ambiguous}"


def test_dates_match_the_official_ceremony(graduates, meta):
    for grad in graduates:
        assert grad["ceremony_date"] == meta["ceremony"]["date"]
        assert grad["rehearsal_date"] == meta["rehearsal"]["date"]


def test_guest_tickets_are_a_sane_number(graduates):
    for grad in graduates:
        assert isinstance(grad["guest_tickets"], int)
        assert 0 <= grad["guest_tickets"] <= 6, f"{grad['graduate_id']} has {grad['guest_tickets']} tickets"


def test_stadium_gate_resolves_to_a_real_gate(graduates, gates):
    for grad in graduates:
        match = GATE_WITH_ID.match(grad["stadium_gate"])
        assert match, f"unexpected gate format: {grad['stadium_gate']!r}"
        name, gate_id = match["name"], int(match["id"])
        assert name in gates, f"gate {name!r} is not in stations.json stadium_gates"
        assert gates[name] == gate_id, f"{name} is gate {gates[name]} but was written as ({gate_id})"


def test_stadium_exit_is_a_real_exit(graduates, meta):
    exits = set(meta["stadium_exits"])
    for grad in graduates:
        assert grad["stadium_exit"] in exits, f"unknown exit {grad['stadium_exit']!r}"


# --------------------------------------------------------------------------- #
# stations / timeline
# --------------------------------------------------------------------------- #


def test_there_are_eleven_stations(stations):
    assert len(stations) == 11, "the guide specifies eleven stations"


def test_station_ids_unique_and_ordered(stations):
    ids = [s["id"] for s in stations]
    assert len(ids) == len(set(ids)), "duplicate station id"
    assert sorted(s["order"] for s in stations) == list(range(1, len(stations) + 1))


def test_station_windows_are_valid(stations):
    for station in stations:
        opens = datetime.fromisoformat(station["opens_at"])
        closes = datetime.fromisoformat(station["closes_at"])
        assert opens < closes, f"{station['id']} closes before it opens"
        deadline = station["next_deadline"]
        # the deadline can point past the station's own window (e.g. the rehearsal
        # station counts down to the ceremony), but never before it opens.
        assert deadline is None or datetime.fromisoformat(deadline["at"]) >= opens, (
            f"{station['id']} has a deadline before it even opens"
        )
        assert deadline is None or deadline["label"].strip()


def test_station_text_is_filled_in(stations):
    for station in stations:
        assert station["title"].strip(), f"{station['id']} has no title"
        assert station["question"].strip(), f"{station['id']} has no question"
        assert station["summary"].strip(), f"{station['id']} has no summary"
        assert station["steps"], f"{station['id']} has no steps"
        assert station["phase"].strip()


def test_station_payload_has_the_full_schema(stations):
    for station in stations:
        missing = STATION_FIELDS - set(station)
        assert not missing, f"{station.get('id')} is missing {sorted(missing)}"


def test_gates_and_exits_are_well_formed(meta):
    ids = [g["id"] for g in meta["stadium_gates"]]
    assert ids == sorted(set(ids)), "gate ids must be unique"
    assert len(meta["stadium_gates"]) == 4
    assert len(set(meta["stadium_exits"])) == len(meta["stadium_exits"])
