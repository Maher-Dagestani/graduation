# Minimalism review — Masar 57 public pages

Scope: current `frontend/` files plus `m-*` and `f-*` screenshots. No code changed.

## Landing — minimal enough (two cuts)

One headline, one auth card, one visual. Right shape.

- Cut the footer `جامعة الملك فهد · الدفعة ٥٧`. It repeats the brand.
- There are two demo entrances: the `جرّب العرض التجريبي` button and the register hint `من بيانات الدفعة التجريبية. جرّب رقمًا مثل s201952904` with its inline fill. Keep the button; delete the hint.
- The two-line stadium caption (`الاستاد الرياضي · ١٥ أبريل` / `٨:٠٠ مساءً`) is decoration, not sign-in information. Tolerable.

Verdict: yes, after the footer and demo hint.

## Journey — almost

- Two clocks compete: the deadline card shows `باقي ١١٧ يوم`, the strip shows `للحفل ١٣٠ يوم`. Different dates, same weight. Keep the deadline card and put the ceremony countdown (or its date) in the eyebrow; never both.
- `مخرج الخريجين · ٨:٠٠ مساءً` glues an exit and a time under one label. Exit belongs to the stadium page; time belongs in the eyebrow. Delete the line.
- Steps echo the buttons nearly verbatim: `عبر نموذج تأكيد الحضور` / `تأكيد الحضور`, and `استبيان المقاس وعدد الضيوف` / `استبيان المقاس والضيوف`. Trim each step to the action; let the button name the form.
- The seat/gate/ceremony strip duplicates the `مقعدي` page, but three short cells are acceptable as a glance summary.
- The captured `m-journey` still shows a one-step pager (`١ / ١`) over a three-step station. The current `app.js` removed the pager and shows all steps; that is correct. Do not restore it.

Verdict: close. Remove one countdown and the orphan exit/time line, and it passes.

## Stadium — no

- Eyebrow `الجلوس` + title `مقعدك`: cut the eyebrow.
- The `مقعدي / المنصة / المسيرة` switch duplicates the page title, the app nav, and the march page, while changing only one caption. Remove the switch.
- The gate is repeated three times: strip (`البوابة الشرقية (3)`), map label, and route line. The zone is repeated in the strip and the seat pin. Pick one place each.
- `من البوابة الشرقية (3) إلى مقعدك` is generic and a third gate mention. Delete it.
- Five cells become a 3 + 2 orphan row on mobile. Collapse to three: zone-row-seat, gate, exit. Drop the repeated `البوابة`/`المخرج` words from the values.
- `المخطط` is a second map on a page dominated by a map. Drop it or fold it into the map toolbar.
- `اسحب للتدوير` is a fair one-time hint; keep it.

Verdict: no. This is the heaviest page left. The map is the content; everything else should be one line.

## March — minimal enough

- The segmented control has a single option, `المسار`, and switches nothing. Delete the whole segmented control; keep only the reset button.
- Eyebrow `الاصطفاف` adds little over `المسيرة`; minor cut.
- `المخطط` opens the official lineup, which the 3D map does not show, so it is useful. Rename it `ترتيب الكليات` so it does not read as a third generic map.

Verdict: yes, after removing the dead segmented control.

## Profile (f-profile) and global chrome

The profile page is gone from the routes and navigation, the largest win; its eight-cell grid is not missed. Remaining global fat:

- The progress pill labels a fraction with `محطتك`; a progress count is not a station. Drop the word or label it `مكتمل`.
- The avatar opens a menu whose only item is `تسجيل الخروج`. A one-item menu is an extra click, no choice. Make the avatar logout directly or remove it.
- The source modal behind `المخطط` still has seven tabs, including `ليلة الحفل` and `خطة الحافلات` from batches 55/56, plus paragraph captions. Hidden, but now the least minimal surface. Reduce it to the plans the journey actually links to: seating, gates, lineup.

## Overall

The copy cut is real: pages read fast and no landing/journey paragraph survives that should not. What remains is not extra prose, it is duplicated controls and repeated facts — especially on stadium. Landing and march pass, journey is one edit away, stadium still fails. Remove those eight items and all public pages are genuinely minimal.
