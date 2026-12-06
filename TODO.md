# Build plan — KFUPM Graduation Journey (Batch 57)

Source of truth: `PLAN.md`, `extra-sources/دليل المسار التقني.pdf`, and its attachments.

## Stack (as required)
- **Django 6** (Python) API, stateless, thread-safe JSON store in `data/` only.
- **HTML/CSS/JavaScript** frontend, no build step.
- **Three.js** mandatory 3D stadium / seat / march scene.
- **Gunicorn** with multiple threads, behind Caddy.
- Resend email API (existing account) for welcome + new-task mail.

## Tasks
- [x] Clone repo, read PLAN.md, guide, JSON, seating/gates/march/bus attachments.
- [x] Copy source data + boards/images into `data/` and `frontend/img/sources/`.
- [ ] Backend: store, schema validation, time rules, auth, journey payload, admin APIs.
- [ ] Email: welcome on first login, new-station notice, admin broadcast.
- [ ] Frontend design system (light/dark, RTL, KFUPM green/gold, Reem Kufi/Tajawal).
- [ ] Landing + login/register (ID or Gmail, duplicate-ID chooser, demo entry).
- [ ] App: today's station, 11-station rail, countdown, seat, march, profile, offline cache.
- [ ] Three.js stadium: bowl, pitch zones, stage, seat pin, gate-to-seat and march routes.
- [ ] Admin portal: graduates CRUD, stations editor, category colors/fonts, announcements, backups.
- [ ] Schema-validated atomic saves + automatic backups (no terminal/redeploy).
- [ ] Tests: existing data contract + rules/auth/API/schema/admin/email; CI updated.
- [x] Deploy: systemd + Caddy reverse proxy at kfupm.istahdith.com; email under istahdith.com.
- [ ] GitHub: push branch, PR, CI green, merge to main.
- [ ] Verify email delivery via Resend test address and live API.
- [ ] Independent review agent, page-by-page heuristics + minimalism report; apply edits.
- [ ] Final cross-device tests (390 / 768 / 1440), a11y, offline, no console errors.
