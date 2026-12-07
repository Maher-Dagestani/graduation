"""Timeline rules, personalisation, and the journey payload."""

from __future__ import annotations

from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from django.conf import settings

from . import store

RIYADH = ZoneInfo("Asia/Riyadh")
WEEKDAYS = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"]
MONTHS = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
]
PHASES = ["قبل الحفل", "البروفة والوصول", "داخل الاستاد وبعده"]


def now_riyadh() -> datetime:
    override = getattr(settings, "DEMO_NOW", "") or ""
    if override:
        dt = datetime.fromisoformat(override)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=RIYADH)
        return dt.astimezone(RIYADH)
    return datetime.now(tz=RIYADH)


def parse_dt(value: str | datetime) -> datetime:
    if isinstance(value, datetime):
        dt = value
    else:
        dt = datetime.fromisoformat(str(value))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=RIYADH)
    return dt.astimezone(RIYADH)


def iso(dt: datetime) -> str:
    return dt.astimezone(RIYADH).isoformat(timespec="seconds")


def date_label(value: str | datetime) -> str:
    dt = parse_dt(value) if not isinstance(value, date) or isinstance(value, datetime) else value
    if isinstance(value, str) and len(str(value)) == 10:
        dt = datetime.combine(date.fromisoformat(str(value)), time(0, 0), tzinfo=RIYADH)
    return f"{WEEKDAYS[dt.weekday()]} {dt.day} {MONTHS[dt.month - 1]} {dt.year}"


def time_label(value: str) -> str:
    try:
        hh, mm = str(value).split(":")[:2]
        hour = int(hh)
        suffix = "صباحًا" if hour < 12 else "مساءً"
        display = hour % 12 or 12
        return f"{display}:{mm} {suffix}"
    except Exception:
        return str(value)


def short_date(value: str) -> str:
    dt = parse_dt(value)
    return f"{dt.day} {MONTHS[dt.month - 1]}"


def current_station(stations: list[dict], now: datetime | None = None) -> dict:
    now = now or now_riyadh()
    ordered = sorted(stations, key=lambda s: int(s["order"]))
    active = [s for s in ordered if parse_dt(s["opens_at"]) <= now < parse_dt(s["closes_at"])]
    if active:
        latest = max(parse_dt(s["opens_at"]) for s in active)
        tied = [s for s in active if parse_dt(s["opens_at"]) == latest]
        return min(tied, key=lambda s: int(s["order"]))
    if now < parse_dt(ordered[0]["opens_at"]):
        return ordered[0]
    if now >= parse_dt(ordered[-1]["closes_at"]):
        return ordered[-1]
    # A gap between windows: stay on the most recently opened station.
    opened = [s for s in ordered if parse_dt(s["opens_at"]) <= now]
    return opened[-1] if opened else ordered[0]


def station_window(station: dict, now: datetime) -> str:
    opens, closes = parse_dt(station["opens_at"]), parse_dt(station["closes_at"])
    if now < opens:
        return "upcoming"
    if now >= closes:
        return "closed"
    return "open"


def mode_word(value: float, singular: str, dual: str, plural: str) -> str:
    n = int(value)
    if n == 1:
        return singular
    if n == 2:
        return dual
    return plural


def relative_window(station: dict, now: datetime) -> str:
    opens, closes = parse_dt(station["opens_at"]), parse_dt(station["closes_at"])
    if now < opens:
        seconds = (opens - now).total_seconds()
        days = int(seconds // 86400)
        hours = int((seconds % 86400) // 3600)
        if days >= 1:
            return f"تبدأ بعد {days} {mode_word(days, 'يوم', 'يومين', 'أيام')}"
        if hours >= 1:
            return f"تبدأ بعد {hours} {mode_word(hours, 'ساعة', 'ساعتين', 'ساعات')}"
        return "تبدأ خلال دقائق"
    if now >= closes:
        return "انتهت هذه المحطة"
    seconds = (closes - now).total_seconds()
    days = int(seconds // 86400)
    if days >= 1:
        return f"تغلق بعد {days} {mode_word(days, 'يوم', 'يومين', 'أيام')}"
    hours = int(seconds // 3600)
    if hours >= 1:
        return f"تغلق بعد {hours} {mode_word(hours, 'ساعة', 'ساعتين', 'ساعات')}"
    return "تغلق قريبًا"


def station_detail(station: dict, graduate: dict, now: datetime | None = None) -> dict:
    now = now or now_riyadh()
    gender = graduate.get("gender")
    block = station.get("female" if gender == "أنثى" else "male")
    deadline = station.get("next_deadline")
    deadline_out = None
    if deadline:
        at = parse_dt(deadline["at"])
        deadline_out = {
            "label": deadline["label"],
            "at": iso(at),
            "label_date": date_label(at),
            "passed": now >= at,
            "days_left": max(0, (at.date() - now.date()).days),
        }
    return {
        "id": station["id"],
        "order": int(station["order"]),
        "phase": station["phase"],
        "title": station["title"],
        "question": station["question"],
        "summary": station["summary"],
        "steps": station["steps"],
        "bring": station.get("bring", []),
        "location": station.get("location", ""),
        "block": block,
        "block_gender": "أنثى" if gender == "أنثى" else "ذكر",
        "links": station.get("links", []),
        "source": station.get("source", ""),
        "opens_at": iso(parse_dt(station["opens_at"])),
        "closes_at": iso(parse_dt(station["closes_at"])),
        "opens_label": date_label(station["opens_at"]),
        "closes_label": date_label(station["closes_at"]),
        "opens_time": time_label(str(station["opens_at"])[11:16]),
        "window": station_window(station, now),
        "window_label": relative_window(station, now),
        "deadline": deadline_out,
    }


def march_info(graduate: dict, graduates: list[dict]) -> dict:
    group = graduate["march_group"]
    peers = [g for g in graduates if g.get("march_group") == group]
    colleges: dict[int, dict] = {}
    for peer in peers:
        order = int(peer["college_order_in_march"])
        entry = colleges.setdefault(order, {"order": order, "college": peer["college"], "count": 0, "codes": set()})
        entry["count"] += 1
        entry["codes"].add(peer["college_code"])
    ordered = [colleges[k] for k in sorted(colleges)]
    mine = next((c for c in ordered if c["college"] == graduate["college"]), None)
    index = ordered.index(mine) if mine else 0
    for entry in ordered:
        entry["codes"] = sorted(entry["codes"])
        entry["is_you"] = entry["college"] == graduate["college"]
    return {
        "group": group,
        "group_total": len(peers),
        "position": index + 1,
        "of": len(ordered),
        "position_label": f"{index + 1} من {len(ordered)}",
        "colleges": ordered,
        "before": ordered[index - 1] if index > 0 else None,
        "after": ordered[index + 1] if index + 1 < len(ordered) else None,
        "your_count": mine["count"] if mine else 0,
    }


def gathering_point(gender: str) -> dict:
    if gender == "أنثى":
        return {"building": "60", "label": "مبنى 60", "note": "نقطة تجمع الخريجات قبل الحفل"}
    return {"building": "54", "label": "مبنى 54", "note": "نقطة تجمع الخريجين قبل الحفل"}


def profile(graduate: dict, graduates: list[dict]) -> dict:
    return {
        "graduate_id": graduate["graduate_id"],
        "student_id": graduate["student_id"],
        "name": graduate["name"],
        "gender": graduate.get("gender"),
        "college": graduate.get("college"),
        "college_code": graduate.get("college_code"),
        "degree": graduate.get("degree"),
        "major": graduate.get("major", ""),
        "category": f"{'خريجة' if graduate.get('gender') == 'أنثى' else 'خريج'} {graduate.get('degree', '')}".strip(),
        "seat": {
            "zone": graduate.get("seat_zone"),
            "row": graduate.get("seat_row"),
            "number": graduate.get("seat_number"),
            "label": f"منطقة {graduate.get('seat_zone')} · صف {graduate.get('seat_row')} · مقعد {graduate.get('seat_number')}",
        },
        "gate": graduate.get("stadium_gate"),
        "exit": graduate.get("stadium_exit"),
        "guest_tickets": graduate.get("guest_tickets"),
        "gown_pickup_date": graduate.get("gown_pickup_date"),
        "gown_pickup_label": date_label(graduate["gown_pickup_date"]),
        "gown_pickup_location": graduate.get("gown_pickup_location"),
        "rehearsal_date": graduate.get("rehearsal_date"),
        "ceremony_date": graduate.get("ceremony_date"),
        "gathering": gathering_point(graduate.get("gender")),
        "march": march_info(graduate, graduates),
    }


def active_announcements(doc: dict, phase: str) -> list[dict]:
    items = []
    for item in doc.get("items", []):
        if item.get("active") and item.get("category") in {"all", phase}:
            items.append({"id": item.get("id"), "text": item.get("text", ""), "category": item.get("category")})
    return items[:3]


def category_theme(theme: dict, phase: str) -> dict:
    for cat in theme.get("categories", []):
        if cat.get("label") == phase or cat.get("id") == phase:
            return cat
    return theme.get("categories", [{}])[0] if theme.get("categories") else {}


def ceremony_info(doc: dict) -> dict:
    meta = doc["meta"]
    date_str = meta["ceremony"]["date"]
    start = meta["ceremony"].get("start", "20:00")
    at = parse_dt(f"{date_str}T{start}:00")
    rehearsal = meta.get("rehearsal", {})
    rehearsal_at = parse_dt(f"{rehearsal.get('date')}T{rehearsal.get('start', '20:00')}:00") if rehearsal.get("date") else None
    return {
        "at": iso(at),
        "label_date": date_label(at),
        "time": time_label(start),
        "venue": meta["ceremony"].get("venue", ""),
        "rehearsal_at": iso(rehearsal_at) if rehearsal_at else None,
        "rehearsal_label": date_label(rehearsal_at) if rehearsal_at else "",
        "rehearsal_time": time_label(rehearsal.get("start", "20:00")) if rehearsal else "",
        "batch": meta.get("batch"),
        "timezone": meta.get("timezone", "Asia/Riyadh"),
    }


def timeline(doc: dict, current: dict, now: datetime) -> list[dict]:
    out = []
    for station in sorted(doc["stations"], key=lambda s: int(s["order"])):
        order = int(station["order"])
        if order < int(current["order"]):
            state = "done"
        elif order == int(current["order"]):
            state = "current"
        else:
            state = "upcoming"
        out.append({
            "id": station["id"],
            "order": order,
            "title": station["title"],
            "phase": station["phase"],
            "opens_at": iso(parse_dt(station["opens_at"])),
            "closes_at": iso(parse_dt(station["closes_at"])),
            "state": state,
        })
    return out


def seat_map(graduates: list[dict]) -> dict:
    zones: dict[str, dict] = {}
    for row in graduates:
        code = str(row.get("seat_zone", ""))
        if not code:
            continue
        entry = zones.setdefault(code, {
            "code": code,
            "college_code": row.get("college_code"),
            "gender": row.get("gender"),
            "degree": row.get("degree"),
            "rows": 1,
            "seats": 1,
            "count": 0,
        })
        entry["rows"] = max(entry["rows"], int(row.get("seat_row", 1)))
        entry["seats"] = max(entry["seats"], int(row.get("seat_number", 1)))
        entry["count"] += 1
    return zones


def journey_payload(account: dict, graduate: dict, graduates: list[dict] | None = None,
                    stations_doc: dict | None = None, now: datetime | None = None) -> dict:
    now = now or now_riyadh()
    graduates = graduates if graduates is not None else store.read("graduates", [])
    doc = stations_doc if stations_doc is not None else store.read("stations", {})
    theme = store.read("theme", {"brand": {}, "categories": []})
    announcements = store.read("announcements", {"items": []})
    current = current_station(doc["stations"], now)
    person = profile(graduate, graduates)
    phase = current["phase"]
    total = len(doc["stations"])
    order = int(current["order"])
    ceremony = ceremony_info(doc)
    detail = station_detail(current, graduate, now)
    return {
        "version": store.current_version(),
        "server_time": iso(now),
        "account": {"email": account.get("email"), "created_at": account.get("created_at")},
        "profile": person,
        "station": detail,
        "timeline": timeline(doc, current, now),
        "progress": {
            "order": order,
            "done": max(0, order - 1),
            "total": total,
            "percent": round(order / total * 100),
        },
        "ceremony": ceremony,
        "announcements": active_announcements(announcements, phase),
        "theme": {
            "brand": theme.get("brand", {}),
            "categories": theme.get("categories", []),
            "current": category_theme(theme, phase),
        },
        "meta": {
            "batch": doc["meta"].get("batch"),
            "timezone": doc["meta"].get("timezone", "Asia/Riyadh"),
            "gates": doc["meta"].get("stadium_gates", []),
            "exits": doc["meta"].get("stadium_exits", []),
            "rehearsal": doc["meta"].get("rehearsal", {}),
        },
        "seat_map": seat_map(graduates),
    }


def public_summary() -> dict:
    graduates = store.read("graduates", [])
    doc = store.read("stations", {})
    colleges = sorted({g["college"] for g in graduates})
    return {
        "batch": doc.get("meta", {}).get("batch"),
        "graduates": len(graduates),
        "colleges": colleges,
        "stations": len(doc.get("stations", [])),
        "ceremony": ceremony_info(doc) if doc else {},
        "version": store.current_version(),
    }
