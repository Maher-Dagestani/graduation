# مسار ٥٧ — KFUPM Graduation Journey

A personalised Arabic RTL graduation journey for the KFUPM Class of 2027 (Batch 57), built from the official technical-track guide and its attachments in `extra-sources/`.

**Live preview:** https://kfupm.istahdith.com

## What it does

- **Sign in / create an account** with a university ID from the mock batch, any Gmail, and a password. Later sign-in works with either the email or the university ID.
- **Opens on today's station** (Riyadh time) out of the 11 stations in `data/stations.json`; the full timeline stays visible with done/current/upcoming states.
- Shows the graduate's **name, college, category, progress, countdown to the ceremony, seat zone/row/number, gate, exit, gathering building, and march position**.
- A **Three.js stadium**: college zones, the stage, the graduate's seat pin, the route to the stage, and the march loop.
- **Admin portal** for graduates, stations, category colours/fonts, announcements, backups, and email notifications — all from the browser.
- **Offline-first frontend**: the app shell and last journey are cached; the app syncs a tiny version check every five minutes and keeps working without a connection.
- **Email** on first login and for new-station announcements through Resend.

## Demo accounts

| Account | Password | Profile |
|---|---|---|
| `demo@kfupm.edu.sa` | `demo1234` | رهف الخالدي · G57-0001 (female) |
| `male@kfupm.edu.sa` | `demo1234` | عبدالله البقمي · G57-0033 (male) |

Or use the **جرّب العرض التجريبي** button on the landing page.

> **No student emails are pre-created.** The 151 profiles in `extra-sources/.../mock_graduates.json` have no email field. A new account needs one of those mock student IDs, e.g. `s201952904`, plus any email and an 8-character password. A real university ID that is not in the mock file will be rejected. IDs already attached to an account (including the demo) cannot be registered again.

## Stack

- **Django 6** (Python 3.12) — stateless JSON API; no database, no server-side sessions.
- **Vanilla HTML/CSS/JS** frontend — no build step, local fonts, vendored Three.js r169.
- **Gunicorn** `gthread` workers behind **Caddy** with on-demand TLS.
- **Resend** for transactional email.

## Local development

```bash
python3.12 -m venv .venv
. .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # add a Resend key, admin password and secret
python manage.py runserver 127.0.0.1:8000
```

Open `http://127.0.0.1:8000/` (landing) and `http://127.0.0.1:8000/admin`.

## Tests

```bash
python -m pytest tests/ -v
```

44 tests cover the original data contract, the timeline rule, personalisation, schema validation, authentication, admin saves/backups, email payloads, and the app APIs. CI runs the same suite on pull requests and pushes to `main`.

## Data

Everything user-facing is read from `data/`:

- `graduates.json` — 151 mock graduates
- `stations.json` — 11 stations + ceremony meta, gates and exits
- `theme.json` — brand palette, per-category colours/fonts
- `announcements.json` — banners per phase
- `version.json` — public data version
- `accounts.json` — private account store (gitignored)

`extra-sources/` is never modified. Admin saves validate the whole document, copy the current file into `data/backups/<timestamp>-<reason>/`, then replace it atomically.

## Admin

Set `ADMIN_PASSWORD` in the environment (or `.env`). The admin session is a signed stateless token valid for 18 hours, stored in `sessionStorage`. The admin password is not committed.

## Deployment

`grad-journey.service` runs Gunicorn on `127.0.0.1:8010` with 2 workers × 16 threads. Caddy serves the static frontend from `/srv/sites/kfupm`, proxies `/api/*` to Gunicorn, and serves `/sw.js` and `/admin`.

Environment variables:

- `SECRET_KEY`, `ADMIN_PASSWORD`
- `PUBLIC_BASE_URL=https://kfupm.istahdith.com`
- `EMAIL_FROM`, `EMAIL_REPLY_TO`, `RESEND_API_KEY`
- `ALLOWED_HOSTS=kfupm.istahdith.com`
- `DEMO_EMAIL`, `DEMO_PASSWORD`, `DEMO_GRADUATE_ID`

## Notes

The seating/route/3D geometry is a schematic built from the official stadium/gates/march boards; the authoritative seat, gate, dates and station content come from the JSON. The mock data is for the hackathon only.

## Demo clock

Set `DEMO_NOW=2027-04-15T20:15:00+03:00` in the environment to simulate graduation night; remove it to return to the real clock. The frontend follows the server time so station selection, counts and labels stay consistent.
