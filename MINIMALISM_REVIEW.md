# Minimalism Review — kfupm.istahdith.com

**Review type:** read-only UX/copy audit. No application code or data was edited.
**Final capture:** 6 Dec 2026, 20:22 CET (live site).
**Viewports:** desktop 1440×900; mobile 390×844 (DPR 2), Arabic RTL.
**Access:** logged in through the live “جرّب العرض التجريبي” button; admin reviewed against the same code on a local server with a temporary test password.
**Screenshots:** `/tmp/minimal-review/f-d-*.png`, `/tmp/minimal-review/f-m-*.png`, `/tmp/minimal-review/admin-*.png`.

---

## 0. Verdict first

The public site is **already minimal**. At the final capture the five screens plus the two auth tabs contain **234 visible words total** (desktop; mobile identical). That is roughly **21–24% of the pre-minimisation version** that was live when this review started, not 100%.

A literal further cut to **10% of the current 234 words = 23 words** is arithmetically impossible without deleting required actions. The station steps alone are 21 words; the login form labels are 13; the seat/gate/exit strip is 11. One cannot keep a usable login, read one station, and know one seat in 23 words.

The real remaining bloat is **in the admin**, not on public pages. The public site has also been **over-cut**: during the audit the Profile page and the three stadium modes were removed completely. That is deletion of function, not deletion of copy.

**Recommended public floor: ~156 words (a further 33% cut), not 23.** The exact deletions to reach that floor are below.

---

## 1. Important: the live site changed during the audit

This matters because the brief asks for pages that no longer exist.

| Time (CET) | State |
|---|---|
| 20:00 | Rich version still live: marketing landing, 3 stadium modes, 2-card Profile, 7 source tabs, long route cards. |
| 20:06 | First minimal pass: landing 38 words, journey 87, stadium 53, march 44, profile 65, sources 17. |
| 20:15–20:17 | Final pass: Profile route removed; stadium mode switcher removed; header identity/menu removed; source tabs reduced from 7 to 3; station steps kept. |
| 20:22 | Final audited state used in this report: landing 32, login 32, register 28, journey 72, stadium 30, march 31, sources 9. |
| 20:27 | Stadium pin/route geometry, service-worker cache, and one stray header `</div>` changed. No visible copy changed; all counts and deletion lists below still apply. |

**Consequence:** “the profile page” and “the stadium page in all three modes” cannot be reviewed as live pages in the final state. `#/profile` now redirects to `#/journey`, and the stadium has no mode control. I review the last known three-mode copy further below, and mark the removal as an over-cut.

A previous 55-line report was already in this file. It describes an earlier intermediate state (footer, demo hint, seven source tabs, stadium switch still present). Those items have since been deleted; this report supersedes it.

---

## 2. Word budget

Counts are **whole visible page**, not just the content card: header, nav, progress pill, and page body. Hidden forms, `noscript`, skip links and ARIA-only text are excluded. Arabic tokens are split on whitespace, so `CCM-FB · ١-١` counts as three tokens.

| Surface | Final visible words | Proposed floor | Cut vs final | Note |
|---|---:|---:|---:|---|
| Landing | 32 | 13 | −59% | Delete tagline + stadium caption; shorten controls |
| Login tab | 32 | 13 | −59% | Same page as landing |
| Register tab | 28 | 10 | −64% | Delete tagline + stadium caption; shorten labels |
| Journey | 72 | 51 | −29% | Remove duplicated seat strip; keep steps |
| Stadium | 30 | 30 | 0% | Every remaining word is a label or a value |
| March | 31 | 32 | +3% | Add one missing label (`ترتيبك`) |
| Sources modal | 9 | 7 | −22% | Delete duplicated eyebrow |
| **Total** | **234** | **156** | **−33%** | Still ~14–16% of the pre-minimisation baseline |

If the owner insists on keeping seat/gate/exit on the Journey, the floor is 167 words (−29%). If the three stadium modes are restored, add 7–10 words.

### Why “under 10%” cannot be met

- 10% of the **current** 234 words = **23 words**.
- Minimum non-deletable words: login/register controls 10 + one station title and steps 23 + deadline 7 + confirmation buttons 5 + seat/gate/exit 11 + march position/neighbours 14 = **70 words**.
- 70 words is already **30% of the current page set**.
- 10% of the **pre-minimisation** baseline (~990–1,100 words) is ~100 words. That is close to the 70-word theoretical minimum, but reaching it would mean collapsing the surfaces into bare labels; with the current page structure and navigation, 156 is the practical floor.

**Conclusion:** the 1/10 target was a useful direction against the old marketing-heavy site, but it is now the wrong target. The public UI is at its action floor. Freeze deletion and restore the two features that were removed to chase the number.

---

## 3. Landing page

**Final visible copy (32 words):**

`مسار ٥٧` · `من أول خطوة` / `إلى المنصة` · `تسجيل الدخول` · `حساب جديد` · `البريد الإلكتروني أو الرقم الجامعي` · `كلمة المرور` · `إظهار` · `ادخل إلى رحلتك` · `جرّب العرض التجريبي` · `الاستاد الرياضي · ١٥ أبريل` · `٨:٠٠ مساءً`

Placeholders are also visible: `example@kfupm.edu.sa أو s2020…`, `••••••••`.

### Delete

| Exact copy | Location | Why | Words saved |
|---|---|---|---:|
| `من أول خطوة` / `إلى المنصة` | H1 above the auth card | The last pure marketing sentence on the site. Brand `مسار ٥٧` + the form already say what this is. On mobile it consumes the top 160 px before the login. | 6 |
| `الاستاد الرياضي · ١٥ أبريل` | 3D stage overlay | Event decoration; not needed to sign in. The date is not actionable at this point. | 4 |
| `٨:٠٠ مساءً` | 3D stage overlay | Same. | 2 |
| `تسجيل الدخول` | Login tab | Shorten to `دخول`. | 1 |
| `حساب جديد` | Register tab | Shorten to `جديد`. | 1 |
| `البريد الإلكتروني أو الرقم الجامعي` | Login field label | Shorten to `البريد أو الرقم الجامعي`. | 1 |
| `ادخل إلى رحلتك` | Submit button | Shorten to `دخول`. | 2 |
| `جرّب العرض التجريبي` | Demo link | Shorten to `تجريبي`. | 2 |
| `example@kfupm.edu.sa أو s2020…` | Login placeholder | Shorten to `s2020… أو البريد`; the long KFUPM example is visual noise. | 0 (placeholder) |

**Total deleted/shortened: 19 words.**

### Keep (minimum text)

`مسار ٥٧` · `دخول` · `جديد` · `البريد أو الرقم الجامعي` · `كلمة المرور` · `إظهار` · `دخول` · `تجريبي`

**Proposed: 13 visible words.** The 3D stadium can stay as a wordless visual; if it stays, it should not carry text.

### Do not delete

- `إظهار` / `إخفاء` — password visibility is a real control. Replace with an eye icon only if it keeps an accessible label.
- `كلمة المرور` — placeholder-only labels are not an acceptable accessibility trade-off.
- Demo entry — this is how a reviewer/owner enters without credentials.

### Mobile note

Deleting the H1 and stage text moves the form to roughly the top third of a 390×844 screen. The 3D can remain below the form without delaying login.

---

## 4. Login / Register tabs

The two tabs share the same landing shell, so the H1 and stage-overlay deletions apply to both.

### Login

Current: 32 words. Delete/shorten exactly the same items as the landing table. Proposed: **13 words**:

`مسار ٥٧` · `دخول` · `جديد` · `البريد أو الرقم الجامعي` · `كلمة المرور` · `إظهار` · `دخول` · `تجريبي`

Do **not** keep a second helper sentence under the demo link. There is none in the final build; keep it that way.

### Register

Current: 28 words:

`مسار ٥٧` · H1 · `تسجيل الدخول` · `حساب جديد` · `الرقم الجامعي` · `البريد الإلكتروني (Gmail)` · `كلمة مرور جديدة` · `أنشئ حسابي` · stage overlay (2 lines)

**Delete / shorten:**

| Exact copy | Action | Words saved |
|---|---|---:|
| `من أول خطوة` / `إلى المنصة` | Delete | 6 |
| `الاستاد الرياضي · ١٥ أبريل` + `٨:٠٠ مساءً` | Delete | 6 |
| `تسجيل الدخول` | → `دخول` | 1 |
| `حساب جديد` | → `جديد` | 1 |
| `البريد الإلكتروني (Gmail)` | → `البريد` | 2 |
| `كلمة مرور جديدة` | → `كلمة المرور` | 1 |
| `أنشئ حسابي` | → `إنشاء` | 1 |

**Total saved: 18 words. Proposed: 10 words:**

`مسار ٥٧` · `دخول` · `جديد` · `الرقم الجامعي` · `البريد` · `كلمة المرور` · `إنشاء`

The old helper `من بيانات الدفعة التجريبية. جرّب رقمًا مثل s201952904.` is already deleted in the final build. It should not come back; the inline demo link and placeholder are enough.

---

## 5. Journey page

**Final visible copy (72 words):** includes 8 words of global chrome (brand + three nav labels + `١ / ١١`).

Page-specific copy:

`كلية الحوسبة والرياضيات · ١٣٠ يومًا` · `مساء الخير، رهف.` · `قبل الحفل` · `حالة التخرج` · 3 steps · `آخر موعد لتأكيد الحضور` · `الخميس ١ أبريل ٢٠٢٧` · `باقي ١١٧ يوم` · `تأكيد الحضور` · `استبيان المقاس والضيوف` · strip: `مقعدك / CCM-FB · ١-١` · `البوابة / البوابة الشرقية (3)` · `المخرج / مخرج الخريجات`

The three steps are content, not chrome:

1. `تحقق من ظهور اسمك وكليتك ودرجتك العلمية في بياناتك.` (9)
2. `أكّد حضورك للحفل عبر نموذج تأكيد الحضور.` (7)
3. `عبّئ استبيان المقاس وعدد الضيوف.` (5)

Do **not** delete or paginate these. A transient build during this audit turned the three steps into a 1/3 arrow carousel; that hides required instructions behind taps and should not ship.

### Delete / shorten

| Exact copy | Action | Why | Words saved |
|---|---|---|---:|
| `مساء الخير،` in `مساء الخير، رهف.` | Keep only `رهف.` | Greeting is decorative; the first name is the identity the PLAN requires. | 2 |
| `قبل الحفل` | Delete phase badge | The station title and deadline already establish timing; it is a decorative category pill. | 2 |
| `آخر موعد لتأكيد الحضور` | → `آخر موعد` | The date and action button supply the rest. | 2 |
| `باقي ١١٧ يوم` | → `١١٧ يوم` | The deadline card already shows the date; “remaining” is implied. | 1 |
| Entire day strip: `مقعدك / CCM-FB · ١-١`, `البوابة / البوابة الشرقية (3)`, `المخرج / مخرج الخريجات` | Delete all three cards | Duplicate of the stadium map strip and the seat page. `مقعدي` is one tap in the nav. This is the biggest duplicate card on the public site. | 11 |
| `كلية الحوسبة والرياضيات` in the eyebrow | Keep | It is now the only place the college appears; required by the PLAN. | 0 |
| `١٣٠ يومًا` | Keep, but add the date if possible (`١٥ أبريل · ١٣٠ يومًا`) | After the Profile page was removed, the ceremony date disappeared from the logged-in app. A countdown without a date is not actionable. | +3 (restore) |

**Proposed (seat strip removed): 51 words** — an 18-word cut. If the owner wants seat/gate/exit on the Journey as a PLAN safety net, keep the strip and the floor is **62 words** (still a 14% cut).

### Duplicate verdict

The day strip is the only true duplicate card: the same seat, gate and exit are on the Stadium page in a larger, interactive form. Choose one home. Recommended home: Stadium (`مقعدي` in the nav), because that is where the route and the plan are.

---

## 6. Stadium page (all three modes)

**Final live state:** no mode switcher. The page mounts in stage mode only. `[data-map-mode]` count = 0. This is an over-cut, not a copy win: the brief asked for three modes, and the PLAN asks for the route to the stage.

**Final visible copy (30 words):**

`مقعدك` (H1) · map labels `مقعدك`, `المنصة`, `من مقعدك إلى المنصة` · `اسحب للتدوير` · strip `مقعدك / CCM-FB · ١-١`, `البوابة / البوابة الشرقية (3)`, `المخرج / مخرج الخريجات`

Every remaining word is either a label, a data value, or an interaction hint. There is **nothing safe to delete** except the duplicate H1/strip wording.

### If the three modes are restored (recommended)

Restore only the control and one line per mode; do not restore the old long route cards.

| Mode | Minimal copy to keep | Delete |
|---|---|---|
| `مقعدي` | No route line. The strip already gives gate, seat and exit; the map pin shows the seat. | Old line `من البوابة الشرقية (3) إلى مقعدك.` — duplicates the strip. |
| `المنصة` | `انتظر دور كليتك.` (3 words) or `اتبع المسار إلى المنصة.` (4) | Old 4-step route card, `الوقت المتوقع ٨–١٢ دقيقة`, and the explanatory `نقطة التجمع تظهر حسب الجنس…` note. |
| `المسيرة` | No route line. The March page owns the route. | Old line `مسار المسيرة حول الملعب.` and the old 5-step march card. |

**Copy cost of restoring modes: ~7 words** (three mode labels + one stage line). Result: ~37 words, still less than the 53-word intermediate version.

### Do not delete

- `مقعدك` map pin — without it the gold pin is unidentifiable.
- Strip labels `مقعدك / البوابة / المخرج` — values alone are cryptic.
- `اسحب للتدوير` — on touch this is the only discoverable gesture hint. If removed, replace with a gesture icon and an `aria-label`.

---

## 7. March page

**Final visible copy (31 words):**

`المسيرة` · `ترتيب الكليات` · map labels `بداية المسيرة`, `المنصة`, `بوابة الخروج` · `اسحب للتدوير` · `١` / `من ٦` · `قبلك: —` · `كلية الحوسبة والرياضيات` · `بعدك: كلية الهندسة والفيزياء`

This is already at the floor. There are no paragraphs, no badges, no duplicate cards. The official full college order is behind one action (`ترتيب الكليات`); immediate neighbours are visible.

### Fix, do not delete

| Item | Change | Reason |
|---|---|---|
| `١` / `من ٦` | Add `ترتيبك` before the number (`ترتيبك ١ من ٦`) | Without a label the big `١` is ambiguous: first what? One word buys the entire meaning. |
| `اسحب للتدوير` | Keep on mobile; optional delete on desktop | Gesture hint; not marketing. |
| `بداية المسيرة` | Ensure it is visible on mobile | In the final 390×844 capture the label is clipped/off-canvas; only `المنصة` and `بوابة الخروج` are visible. This is a rendering bug, not copy. |

**Proposed: 32 words** (+1). Do not cut further. Deleting `ترتيب الكليات` would remove the only way to see the full lineup, which the PLAN requires.

---

## 8. Profile page

**Final live state: removed.** `#/profile` redirects to `#/journey`; the header menu, desktop profile chip, and mobile `حسابي` tab are gone. Current visible copy: **0 words**.

This is an over-cut, not a copy win.

- The PLAN requires the graduate to see name, college, progress, seat, gate, exit, gathering point and guest count. Most survive on Journey/Stadium, but **student ID, registered email, gown-pickup date/location, and rehearsal date** now have no screen.
- The old Profile was 113 words and did duplicate the ceremony card. It did not need to be deleted; it needed to be reduced.

### If restored, use one card and six rows

Minimal copy:

`ملفي` · `الاسم` · `الرقم الجامعي` · `البريد` · `المقعد` · `البوابة` · `المخرج` · `البروفة` · `الزي` · `خروج`

That is **~11 labels + values (~18 words with typical data)**. Delete everything else from the old design:

| Old copy / block | Action |
|---|---|
| `كل ما تحمله معك يوم الحفل: موعدك، زيارة الزي، دعواتك، ومقعدك.` | Delete — marketing lead. |
| Second card `يوم الحفل` with `البروفة / الحفل / استلام الزي / الاستاد` | Delete as a separate card; fold only `البروفة` and `الزي` into the six rows. |
| `محطتك الآن` block | Delete; Journey owns the current station. |
| `الوضع الليلي · الجلسة محفوظة على جهازك` + `تبديل` row | Delete; theme is already an icon in the header. |
| `افتح مقعدي` / `المسيرة` buttons | Delete; both are in the nav. |
| `تريد الخروج من حسابك؟` | Delete; one `خروج` action is enough. |
| Guest tickets / degree / category duplicates | Delete; not needed day-of. |

If the owner intentionally wants no Profile, document that the account data lives nowhere; do not call the removal a copy edit.

---

## 9. Sources modal

**Final visible copy (9 words):**

`المصادر الرسمية` · `المخططات` · `مخطط الجلوس` · `البوابات والمخارج` · `اصطفاف الخريجات`

The reduction from 7 tabs to the 3 relevant tabs is good. Captions and the old caveat paragraph are gone — keep them gone.

### Delete

| Exact copy | Action | Words saved |
|---|---|---:|
| `المصادر الرسمية` | Delete eyebrow | 2 |

**Keep:** `المخططات` + the three tab labels. **Proposed: 7 words.** This is the only public surface that approaches a 10% cut, and even here 10% (0.9 words) is impossible because the tabs are the content.

Do not add captions back. The official image is the content; the tab label names it.

---

## 10. Admin

The admin is functional and is where the remaining copy bloat actually lives. Counts below are visible words in each section (from the same code, local review):

| Section | Visible words | Redundant copy to mark/delete |
|---|---:|---|
| Login | 31 | ~15 |
| Overview | 63 | ~18 |
| Graduates | 295 (table data dominates) | ~12 chrome words |
| Stations | 120 | ~27 helper words |
| Theme | 87 | ~20 repeated labels |
| Announcements | 52 | ~29 repeated subtitles |
| Backups | 22 | ~14 explanatory words |

### 10.1 Admin login

Current: `ADMIN ACCESS` · `لوحة الإدارة` · `هذه المساحة لفريق التنظيم. تعديل المحطات والبيانات يصبح مباشرًا في رحلة الخريجين بعد الحفظ.` · `كلمة مرور الإدارة` · `دخول اللوحة` · `الجلسة تنتهي تلقائيًا بعد ١٨ ساعة.` · `العودة إلى الموقع`

**Delete:**

- `ADMIN ACCESS` — decorative English eyebrow. Saves 2.
- The whole sentence `هذه المساحة لفريق التنظيم. تعديل المحطات والبيانات يصبح مباشرًا في رحلة الخريجين بعد الحفظ.` — 15 words of explanation. Saves 15.
- `الجلسة تنتهي تلقائيًا بعد ١٨ ساعة.` — admin does not need this on every login. Saves 6.
- `لوحة إدارة الرحلة` in the dark visual panel — duplicate of the H1. Saves 3.

**Shorten:** `كلمة مرور الإدارة` → `كلمة المرور`; `دخول اللوحة` → `دخول`; `العودة إلى الموقع` → `الموقع` or an icon.

**Keep:** H1 `لوحة الإدارة`, password field, submit, one way back.

### 10.2 Overview

**Delete:**

- `قبل الحفل → ما بعد الحفل` under the stations stat — decorative range. Saves 5.
- `آخر نسخة قبل كل حفظ` under backups — explanation. Saves 5.
- Timestamp `2026-12-06 · 22:08` under the data version — server noise. Saves 2.
- `من ملف المحطات` next to `يوم الحفل` — provenance note. Saves 3.
- Row `الرابط العام` / `/app` — internal path, not a business fact. Saves 2.
- `تلقائي` in `آخر النسخ` — decorative. Saves 1.
- Entire `آخر النسخ` card — duplicates the Backups section. Saves 5 + the raw backup row.
- Sidebar `متصل` — the green dot already says connected. Saves 1.
- Toast `مرحبًا بك في لوحة الإدارة` — transient greeting. Saves 4.

**Keep:** four stat numbers with one-word labels; `يوم الحفل` event rows; four quick actions; sidebar version, view-site, logout.

The raw backup row `announcements` + `20261206 190150` should be formatted or moved to Backups, not duplicated on Overview.

### 10.3 Graduates

**Delete/mark:**

- Breadcrumb `إدارة سجلات الخريجين` — duplicates the H1 `الخريجون`. Saves 3.
- Graduate ID subline `G57-0001` — student ID already identifies the record; the internal graduate ID is only needed in the edit dialog. Saves 1 per row.
- College code `CCM` under the college name — the name is enough in the table. Saves 1 per row.
- `بحث` label — the placeholder `الاسم، الرقم الجامعي، المقعد…` already labels the field. Saves 1.
- Pager `١٥١ سجل · صفحة ١ من ٩` → `١٥١ · ١ / ٩`. Saves 2.
- Empty `لا توجد نتائج مطابقة.` → `لا نتائج`. Saves 1.
- Dialog eyebrow `سجل خريج` — duplicates `إضافة خريج` / `تعديل سجل الخريج`. Saves 2.

**Keep all 21 field labels** in the add/edit dialog; they are functional. Group them under 3 headings (الهوية، المسيرة والمقعد، يوم الحفل) instead of deleting them.

### 10.4 Stations

**Delete:**

- Latin station IDs in the left list: `graduation`, `gown`, `invitations`, `rehearsal`, `parking`, `buses`, `gate`, `seating`, `certificate`, `after` — internal jargon, one per row. Saves 10.
- Editor subline `graduation-status · ترتيب ١` — the title and numbered list already identify the station. Saves 3.
- `أزرار تظهر أسفل المحطة.` — explains the obvious. Saves 4.
- `يظهر كعدّاد تنازلي داخل المحطة.` — explains the obvious. Saves 5.
- `بيانات تظهر فقط لهذه الفئة.` ×2 — repeated under male/female. Saves 12.
- `سطر لكل خطوة` and `سطر لكل عنصر` — can be placeholders or one-time hints. Saves 6.

**Keep:** every field label, `يوجد موعد`, `يوجد محتوى`, `رفع`, `إنزال`, `إشعار الخريجين`, `حفظ المحطات`.

### 10.5 Theme

**Delete:**

- `تطبق على الواجهة` — obvious. Saves 3.
- Six repeated `(ليلي)` labels — use one row heading `فاتح` and one `ليلي`. Saves 5 repeated words.
- Repeated preview label: category name appears twice per card. Delete the small copy. Saves 3.
- Repeated `اللون` / `التمييز` / `خط عربي` / `خط إنجليزي` ×3 — use one table header. Saves ~8.

**Replace, do not delete:** English keys `primary`, `accent`, `background`, `background2`, `text`, `text2` → Arabic `أساسي`, `ذهبي`, `خلفية`, `خلفية ٢`, `نص`, `نص ٢`. The admin is Arabic; the internal names are jargon.

### 10.6 Announcements

**Delete:**

- `يظهر لكل الخريجين` — one line at most, not per card. Saves 3.
- `يظهر لمن محطته في هذه المرحلة` ×3 — replace with one global line, or nothing; the card title already says the phase. Saves 18.
- `نص الإعلان` ×4 — the textarea and placeholder make it obvious. Saves 8.

**Keep:** card titles, toggles, counters `٠ / ٤٠٠`, `حفظ الإعلانات`.

### 10.7 Backups

**Delete:**

- `آخر ١ نسخة` — the count is evident. Saves 3.
- `تُنشأ نسخة تلقائيًا قبل كل حفظ. الاستعادة تأخذ نسخة من الحالة الحالية أولًا.` — 11 words of explanation. Saves 11.
- Raw `announcements.json · 0KB` — replace with a human label (`إعلانات`) and hide file size/extension. Saves 2.

**Keep:** backup timestamp/ID (human-formatted), restore action, empty state shortened to `لا نسخ`.

### 10.8 Admin mobile

At 390×844 the admin page is **569 px wide** and horizontally scrolls; the sidebar collapses into a crowded top strip. This is not a copy issue, but it fails “the admin can stay functional” on a phone. Either declare admin desktop-only or add a single-column layout.

---

## 11. Cross-page duplicate inventory

| Duplicate | Where it appears | Keep | Delete |
|---|---|---|---|
| Seat / gate / exit trio | Journey day strip + Stadium map strip | Stadium | Journey strip |
| Seat wording `مقعدك` | Stadium H1 + map pin + strip label | H1 + pin + strip (different roles) | None; wording reuse is acceptable |
| Source title | `المصادر الرسمية` eyebrow + `المخططات` title | `المخططات` | Eyebrow |
| Ceremony date | Landing stage overlay + Journey eyebrow/countdown + Profile (old) | Journey (add date) | Landing overlay, Profile card |
| Event time | Landing overlay + Journey muted line (old) | Journey | Landing overlay |
| College name | Header (removed) + Journey eyebrow + Profile (removed) | Journey | Header/Profile duplicates |
| `آخر النسخ` | Admin Overview card + Backups section | Backups | Overview card |
| Day-of data | Admin Overview card + Stations data | Stations | Overview provenance/`/app` rows |
| Theme light/dark controls | Two six-input grids | One labeled pair of rows | Repeated `(ليلي)` labels |
| Announcement scope | Subtitle under every card | One global line | 3 repeated subtitles |
| Profile day card | Profile + Journey/Stadium | Journey/Stadium | Profile card (if restored, fold 2 rows) |

---

## 12. What was over-deleted (restore, with minimal copy)

1. **Profile page.** `#/profile` redirects. Student ID, email, gown pickup and rehearsal are gone. Restore the six-row card above (~18 words), not the old 113-word page.
2. **Stadium modes.** The control is gone; the page cannot show the march mode or an explicit route-to-stage instruction. Restore a three-button control (`مقعدي / المنصة / المسيرة`) and one line for the stage mode. Cost ~7 words.
3. **Ceremony date after login.** The Journey eyebrow now shows `كلية … · ١٣٠ يومًا` but no date. Add `١٥ أبريل` (2 words) or replace the countdown with the date. A countdown alone is not a date.
4. **March start label on mobile.** `بداية المسيرة` is clipped/off-canvas at 390 px; the map shows only stage and exit. Fix the label placement, not the copy.
5. **College order context.** The March page now shows only immediate neighbours and a `ترتيب الكليات` button. That satisfies “before and after”, but the big `١` needs `ترتيبك`.

---

## 13. Recommended next move

1. **Freeze the public copy at the 156-word floor.** Do not chase 23 words; it would remove the login labels or the station steps.
2. **Restore the Profile and the stadium mode control** at the minimal counts above. They were removed to reduce a number, not to improve the graduate’s day.
3. **Apply the admin cuts** (~150 words, ~23% of admin chrome) — the admin is the only place where explanatory copy is still dense.
4. **Do not paginate steps or hide instructions behind arrows.** Visible-word counts are not a UX metric if the words are replaced by taps.
5. **Fix the two mobile defects:** the clipped March start label and the 569 px admin overflow.
6. **Keep the 3-tab sources modal.** It is the best copy decision in the current build.

---

## 14. Bottom line

| Question | Answer |
|---|---|
| Is the public site still copy-heavy? | No. 234 visible words across five screens and two auth tabs; 32–72 words per page. |
| Can it reach 10% of its current words? | No. 23 words is less than one login form plus one station step. |
| What is the honest floor? | ~156 words (−33%), or ~167 if seat/gate/exit stay on Journey. |
| Where is the remaining bloat? | Admin helper sentences, repeated theme labels, repeated announcement subtitles. |
| What did the minimal pass get wrong? | It deleted the Profile and the stadium modes, and it briefly hid station steps behind pagination. |
| What should be deleted next? | Landing tagline/stage text; Journey greeting/phase/seat strip; Sources eyebrow; admin explanations. |
| What should be kept? | Login labels, station steps, deadline, confirmation buttons, seat/gate/exit, march neighbours, official plans. |
