from django.urls import path

from core import views

urlpatterns = [
    path("api/health", views.health, name="health"),
    path("api/public/summary", views.public_summary, name="public-summary"),
    path("api/auth/register", views.register, name="register"),
    path("api/auth/login", views.login, name="login"),
    path("api/auth/demo", views.demo_login, name="demo-login"),
    path("api/me", views.me, name="me"),
    path("api/journey", views.journey, name="journey"),
    path("api/station/<str:station_id>", views.station_detail, name="station-detail"),
    path("api/sync", views.sync, name="sync"),
    path("api/admin/login", views.admin_login, name="admin-login"),
    path("api/admin/snapshot", views.admin_snapshot, name="admin-snapshot"),
    path("api/admin/graduates", views.admin_graduates, name="admin-graduates"),
    path("api/admin/stations", views.admin_stations, name="admin-stations"),
    path("api/admin/theme", views.admin_theme, name="admin-theme"),
    path("api/admin/announcements", views.admin_announcements, name="admin-announcements"),
    path("api/admin/notify", views.admin_notify, name="admin-notify"),
    path("api/admin/backups", views.admin_backups, name="admin-backups"),
    path("api/admin/restore", views.admin_restore, name="admin-restore"),
    path("sw.js", views.service_worker, name="service-worker"),
    path("app", views.frontend_index, name="app"),
    path("", views.frontend_index, name="index"),
    path("admin", views.frontend_admin, name="admin-page"),
]
