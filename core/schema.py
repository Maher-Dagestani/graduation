"""Schema validation for every JSON the app accepts from the admin."""

from __future__ import annotations

import re
from datetime import datetime

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
GATE = re.compile(r"^(?P<name>.+?)\s*\((?P<id>\d+)\)$")

GRADUATE_FIELDS = {
    "graduate_id", "student_id", "name", "gender", "college", "college_code",
    "degree", "march_group", "college_order_in_march", "seat_zone", "seat_row",
    "seat_number", "guest_tickets", "gown_pickup_date", "rehearsal_date",
    "ceremony_date", "stadium_gate", "stadium_exit", "gown_pickup_location",
}
STATION_FIELDS = {
    "id", "order", "phase", "title", "question", "opens_at", "closes_at",
    "summary", "steps", "male", "female", "location", "bring", "next_deadline",
    "links", "source",
}
GENDERS = {"ذكر", "أنثى"}
DEGREES = {"بكالوريوس", "ماجستير", "دكتوراه"}
PHASE_BLOCK_KEYS = {"window", "location", "dress_code", "not_allowed", "gathering_point", "notes"}


class ValidationError(ValueError):
    def __init__(self, errors: list[str]):
        self.errors = errors
        super().__init__("; ".join(errors[:6]))


def _iso(value: str) -> datetime:
    return datetime.fromisoformat(str(value))


def _require(cond: bool, message: str, errors: list[str]) -> None:
    if not cond:
        errors.append(message)


def validate_graduates(rows, meta: dict | None = None) -> list[str]:
    errors: list[str] = []
    if not isinstance(rows, list) or not rows:
        return ["قائمة الخريجين يجب أن تكون مصفوفة غير فارغة."]

    gates = {}
    exits = set()
    if meta:
        gates = {g.get("name"): int(g.get("id", -1)) for g in meta.get("stadium_gates", [])}
        exits = set(meta.get("stadium_exits", []))

    ids, seats = set(), set()
    code_names: dict[str, set[str]] = {}
    for index, row in enumerate(rows):
        label = row.get("graduate_id") or f"سجل #{index + 1}"
        if not isinstance(row, dict):
            errors.append(f"{label}: السجل ليس كائن JSON.")
            continue
        missing = GRADUATE_FIELDS - set(row)
        if missing:
            errors.append(f"{label}: حقول ناقصة: {', '.join(sorted(missing))}")
            continue

        for field in ("graduate_id", "student_id", "name", "college", "college_code", "march_group"):
            if not isinstance(row[field], str) or not row[field].strip():
                errors.append(f"{label}: الحقل {field} مطلوب نصيًا.")
        if not re.fullmatch(r"G\d{2,3}-\d{4}", str(row["graduate_id"])):
            errors.append(f"{label}: معرّف الخريج لا يتبع الصيغة G57-NNNN.")
        if row["gender"] not in GENDERS:
            errors.append(f"{label}: الجنس يجب أن يكون ذكر أو أنثى.")
        if row["degree"] not in DEGREES:
            errors.append(f"{label}: الدرجة العلمية غير معروفة.")
        _require(isinstance(row["college_order_in_march"], int) and row["college_order_in_march"] >= 1,
                 f"{label}: ترتيب الكلية في المسيرة يجب أن يكون رقمًا موجبًا.", errors)
        _require(isinstance(row["seat_row"], int) and row["seat_row"] >= 1,
                 f"{label}: رقم الصف غير صالح.", errors)
        _require(isinstance(row["seat_number"], int) and row["seat_number"] >= 1,
                 f"{label}: رقم المقعد غير صالح.", errors)
        _require(isinstance(row["guest_tickets"], int) and 0 <= row["guest_tickets"] <= 6,
                 f"{label}: عدد الدعوات يجب أن يكون بين 0 و6.", errors)

        for field in ("gown_pickup_date", "rehearsal_date", "ceremony_date"):
            try:
                _iso(row[field])
            except Exception:
                errors.append(f"{label}: تاريخ غير صالح في {field}.")

        gate = GATE.match(str(row["stadium_gate"]))
        if not gate:
            errors.append(f"{label}: صيغة البوابة غير صحيحة.")
        elif gates:
            name, gate_id = gate["name"], int(gate["id"])
            if name not in gates:
                errors.append(f"{label}: البوابة {name} غير معروفة.")
            elif gates[name] != gate_id:
                errors.append(f"{label}: رقم البوابة لا يطابق اسمها.")
        if exits and row["stadium_exit"] not in exits:
            errors.append(f"{label}: مخرج غير معروف: {row['stadium_exit']}")

        zone = str(row["seat_zone"])
        prefix = str(row["college_code"]) + "-"
        if not zone.startswith(prefix):
            errors.append(f"{label}: منطقة المقعد لا تبدأ برمز الكلية {row['college_code']}.")
        marker = {"أنثى": "-F", "ذكر": "-M"}.get(row["gender"], "")
        if marker and marker not in zone:
            errors.append(f"{label}: منطقة المقعد لا تطابق الجنس.")

        if row["graduate_id"] in ids:
            errors.append(f"{label}: معرّف مكرر.")
        ids.add(row["graduate_id"])
        seat = (row["seat_zone"], row["seat_row"], row["seat_number"])
        if seat in seats:
            errors.append(f"{label}: المقعد {seat} محجوز لخريج آخر.")
        seats.add(seat)
        code_names.setdefault(row["college_code"], set()).add(row["college"])

        if meta:
            if row["ceremony_date"] != meta.get("ceremony", {}).get("date"):
                errors.append(f"{label}: تاريخ الحفل لا يطابق بيانات الحفل.")
            if row["rehearsal_date"] != meta.get("rehearsal", {}).get("date"):
                errors.append(f"{label}: تاريخ البروفة لا يطابق بيانات الحفل.")

    for code, names in code_names.items():
        if len(names) > 1:
            errors.append(f"الرمز {code} مرتبط بأكثر من كلية: {', '.join(sorted(names))}")
    return errors


def _validate_block(value, where: str, errors: list[str]) -> None:
    if value is None:
        return
    if not isinstance(value, dict):
        errors.append(f"{where}: يجب أن يكون كائنًا أو null.")
        return
    for key, item in value.items():
        if key == "not_allowed":
            if not isinstance(item, list) or not all(isinstance(x, str) for x in item):
                errors.append(f"{where}.not_allowed: قائمة نصوص مطلوبة.")
        elif not isinstance(item, str):
            errors.append(f"{where}.{key}: نص مطلوب.")


def validate_stations(doc) -> list[str]:
    errors: list[str] = []
    if not isinstance(doc, dict) or not isinstance(doc.get("meta"), dict):
        return ["ملف المحطات يجب أن يحتوي على meta وstations."]
    meta = doc["meta"]
    for key in ("batch", "ceremony", "rehearsal", "timezone", "stadium_gates", "stadium_exits"):
        if key not in meta:
            errors.append(f"meta: الحقل {key} مطلوب.")
    for key in ("ceremony", "rehearsal"):
        if isinstance(meta.get(key), dict):
            try:
                _iso(meta[key].get("date", ""))
            except Exception:
                errors.append(f"meta.{key}.date: تاريخ غير صالح.")

    gates = meta.get("stadium_gates") or []
    if not isinstance(gates, list) or len(gates) != 4:
        errors.append("meta.stadium_gates: يجب أن تحتوي على 4 بوابات.")
    else:
        seen = []
        for gate in gates:
            if not isinstance(gate, dict) or not isinstance(gate.get("id"), int) or not str(gate.get("name", "")).strip():
                errors.append("meta.stadium_gates: كل بوابة تحتاج id وname.")
                continue
            seen.append(gate["id"])
        if seen != sorted(set(seen)):
            errors.append("meta.stadium_gates: أرقام البوابات يجب أن تكون فريدة ومتصاعدة.")
    exits = meta.get("stadium_exits") or []
    if not isinstance(exits, list) or len(exits) != len(set(exits)) or not exits:
        errors.append("meta.stadium_exits: قائمة مخارج فريدة مطلوبة.")

    stations = doc.get("stations")
    if not isinstance(stations, list):
        return errors + ["stations: مصفوفة مطلوبة."]
    if len(stations) != 11:
        errors.append("stations: يجب أن تكون 11 محطة.")
    ids, orders = set(), set()
    for index, station in enumerate(stations):
        where = station.get("id") or f"المحطة #{index + 1}"
        if not isinstance(station, dict):
            errors.append(f"{where}: ليست كائنًا.")
            continue
        missing = STATION_FIELDS - set(station)
        if missing:
            errors.append(f"{where}: حقول ناقصة: {', '.join(sorted(missing))}")
            continue
        if station["id"] in ids:
            errors.append(f"{where}: معرّف محطة مكرر.")
        ids.add(station["id"])
        if not isinstance(station["order"], int) or station["order"] < 1:
            errors.append(f"{where}: الترتيب غير صالح.")
        elif station["order"] in orders:
            errors.append(f"{where}: ترتيب المحطة مكرر.")
        orders.add(station["order"])
        for field in ("phase", "title", "question", "summary", "source"):
            if not str(station.get(field, "")).strip():
                errors.append(f"{where}: الحقل {field} لا يمكن أن يكون فارغًا.")
        if not isinstance(station["steps"], list) or not station["steps"] or not all(
            isinstance(s, str) and s.strip() for s in station["steps"]
        ):
            errors.append(f"{where}: خطوات المحطة مطلوبة.")
        if not isinstance(station["bring"], list) or not all(isinstance(s, str) for s in station["bring"]):
            errors.append(f"{where}: قائمة ما تحضره يجب أن تكون نصوصًا.")
        try:
            opens, closes = _iso(station["opens_at"]), _iso(station["closes_at"])
            if opens >= closes:
                errors.append(f"{where}: الإغلاق قبل الفتح.")
        except Exception:
            errors.append(f"{where}: مواعيد الفتح أو الإغلاق غير صالحة.")
        deadline = station.get("next_deadline")
        if deadline is not None:
            if not isinstance(deadline, dict) or not str(deadline.get("label", "")).strip():
                errors.append(f"{where}: الموعد التالي يحتاج label وat.")
            else:
                try:
                    if _iso(deadline.get("at")) < _iso(station["opens_at"]):
                        errors.append(f"{where}: الموعد التالي قبل فتح المحطة.")
                except Exception:
                    errors.append(f"{where}: تاريخ الموعد التالي غير صالح.")
        links = station.get("links")
        if not isinstance(links, list):
            errors.append(f"{where}: links يجب أن تكون قائمة.")
        else:
            for link in links:
                if not isinstance(link, dict) or not str(link.get("label", "")).strip() or not str(link.get("url", "")).startswith(("http://", "https://")):
                    errors.append(f"{where}: كل رابط يحتاج عنوانًا وعنوان URL صحيحًا.")
        _validate_block(station.get("male"), f"{where}.male", errors)
        _validate_block(station.get("female"), f"{where}.female", errors)

    if orders and sorted(orders) != list(range(1, len(stations) + 1)):
        errors.append("ترتيب المحطات يجب أن يكون متسلسلًا من 1 إلى 11.")
    return errors


def validate_theme(theme, phases: list[str] | None = None) -> list[str]:
    errors: list[str] = []
    if not isinstance(theme, dict) or not isinstance(theme.get("brand"), dict):
        return ["ملف الهوية يجب أن يحتوي على brand وcategories."]
    brand = theme["brand"]
    for key in ("primary", "accent", "background", "background2", "text", "text2"):
        if not HEX.match(str(brand.get(key, ""))):
            errors.append(f"brand.{key}: لون hex مطلوب.")
    dark = brand.get("dark")
    if not isinstance(dark, dict):
        errors.append("brand.dark مطلوب.")
    else:
        for key in ("primary", "accent", "background", "background2", "text", "text2"):
            if not HEX.match(str(dark.get(key, ""))):
                errors.append(f"brand.dark.{key}: لون hex مطلوب.")

    cats = theme.get("categories")
    if not isinstance(cats, list) or not cats:
        return errors + ["categories: مطلوبة."]
    seen = set()
    fonts = theme.get("fonts") or {}
    ar_fonts = set(fonts.get("arabic_titles", [])) | set(fonts.get("arabic_body", []))
    en_fonts = set(fonts.get("english_titles", [])) | set(fonts.get("english_body", []))
    for cat in cats:
        if not isinstance(cat, dict):
            errors.append("كل فئة يجب أن تكون كائنًا.")
            continue
        label = str(cat.get("label", "")).strip()
        if not label:
            errors.append("الفئة تحتاج label.")
        seen.add(label)
        if not HEX.match(str(cat.get("color", ""))):
            errors.append(f"{label}: لون الفئة غير صالح.")
        if not HEX.match(str(cat.get("accent", ""))):
            errors.append(f"{label}: لون التمييز غير صالح.")
        if ar_fonts and cat.get("font_ar") not in ar_fonts:
            errors.append(f"{label}: خط عربي غير مسموح.")
        if en_fonts and cat.get("font_en") not in en_fonts:
            errors.append(f"{label}: خط إنجليزي غير مسموح.")
    if phases:
        missing = set(phases) - seen
        if missing:
            errors.append(f"categories: فئات ناقصة للمراحل: {', '.join(sorted(missing))}")
    return errors


def validate_announcements(doc, phases: list[str] | None = None) -> list[str]:
    errors: list[str] = []
    if not isinstance(doc, dict) or not isinstance(doc.get("items"), list):
        return ["ملف الإعلانات يجب أن يحتوي على items."]
    ids = set()
    allowed = set(phases or []) | {"all"}
    for item in doc["items"]:
        if not isinstance(item, dict):
            errors.append("كل إعلان يجب أن يكون كائنًا.")
            continue
        item_id = str(item.get("id", "")).strip()
        if not item_id:
            errors.append("الإعلان يحتاج id.")
        elif item_id in ids:
            errors.append(f"إعلان مكرر: {item_id}")
        ids.add(item_id)
        text = str(item.get("text", "")).strip()
        if len(text) > 400:
            errors.append(f"الإعلان {item_id}: النص أطول من 400 حرف.")
        if item.get("category") not in allowed:
            errors.append(f"الإعلان {item_id}: فئة غير معروفة.")
        if not isinstance(item.get("active"), bool):
            errors.append(f"الإعلان {item_id}: active يجب أن يكون منطقيًا.")
    return errors
