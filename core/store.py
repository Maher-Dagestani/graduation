"""Thread- and process-safe JSON store.

Everything the app reads or writes lives in ``settings.DATA_DIR``. Writes are
validated by the caller, backed up first, then atomically replaced; a global
version is bumped so clients can poll a tiny payload every five minutes.
"""

from __future__ import annotations

import copy
import fcntl
import json
import os
import shutil
import tempfile
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings

_lock = threading.RLock()
_cache: dict[str, tuple[int, int, object]] = {}
PUBLIC_FILES = {"graduates", "stations", "theme", "announcements", "version"}


def data_dir() -> Path:
    path = Path(settings.DATA_DIR)
    path.mkdir(parents=True, exist_ok=True)
    return path


def _path(name: str) -> Path:
    if name not in PUBLIC_FILES | {"accounts"}:
        raise ValueError(f"unknown data file: {name}")
    return data_dir() / f"{name}.json"


def _version_path() -> Path:
    return data_dir() / "version.json"


@contextmanager
def file_lock(exclusive: bool = True):
    """Cross-process lock; POSIX only (the deployment target)."""
    lock_path = data_dir() / ".lock"
    with open(lock_path, "a+", encoding="utf-8") as fh:
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX if exclusive else fcntl.LOCK_SH)
        try:
            yield
        finally:
            fcntl.flock(fh.fileno(), fcntl.LOCK_UN)


def _read_disk(name: str, default=None):
    path = _path(name)
    if not path.is_file():
        return copy.deepcopy(default) if default is not None else None
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def read(name: str, default=None, copy_result: bool = False):
    """Read with an mtime/size cache. Never mutate the returned object."""
    path = _path(name)
    try:
        st = path.stat()
    except FileNotFoundError:
        return copy.deepcopy(default) if default is not None else None
    key = (st.st_mtime_ns, st.st_size)
    with _lock:
        hit = _cache.get(name)
        if hit and hit[0] == key[0] and hit[1] == key[1]:
            value = hit[2]
            return copy.deepcopy(value) if copy_result else value
    with file_lock(exclusive=False):
        value = _read_disk(name, default)
    with _lock:
        _cache[name] = (key[0], key[1], value)
    return copy.deepcopy(value) if copy_result else value


def _atomic_write(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{path.name}.", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(value, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
            fh.flush()
            os.fsync(fh.fileno())
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def backup(name: str, reason: str = "save") -> Path | None:
    """Copy the current file into data/backups/<timestamp>-<reason>/."""
    src = _path(name)
    if not src.is_file():
        return None
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    safe = "".join(ch for ch in reason if ch.isalnum() or ch in "-_")[:40] or "save"
    folder = data_dir() / "backups" / f"{stamp}-{safe}"
    folder.mkdir(parents=True, exist_ok=True)
    dst = folder / src.name
    shutil.copy2(src, dst)
    _prune_backups()
    return folder


def _prune_backups() -> None:
    root = data_dir() / "backups"
    if not root.is_dir():
        return
    folders = sorted((p for p in root.iterdir() if p.is_dir()), key=lambda p: p.name)
    keep = max(1, int(getattr(settings, "MAX_BACKUPS", 30)))
    for old in folders[:-keep]:
        shutil.rmtree(old, ignore_errors=True)


def bump_version() -> int:
    current = 0
    if _version_path().is_file():
        try:
            current = int(json.loads(_version_path().read_text(encoding="utf-8")).get("version", 0))
        except Exception:
            current = 0
    value = {
        "version": current + 1,
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
    }
    _atomic_write(_version_path(), value)
    with _lock:
        _cache.pop("version", None)
    return value["version"]


def current_version() -> int:
    value = read("version", {"version": 0})
    try:
        return int(value.get("version", 0))
    except Exception:
        return 0


def save(name: str, value, reason: str = "save", bump: bool = True) -> int | None:
    """Backup, atomically replace, and bump the public version."""
    if name not in PUBLIC_FILES:
        raise ValueError("save() only accepts public data files")
    with _lock, file_lock(exclusive=True):
        backup(name, reason)
        _atomic_write(_path(name), value)
        _cache.pop(name, None)
        version = bump_version() if bump else None
    return version


def write_accounts(value) -> None:
    """Private account store: atomic, no public version bump, no backups."""
    with _lock, file_lock(exclusive=True):
        _atomic_write(_path("accounts"), value)
        _cache.pop("accounts", None)


def mutate_accounts(mutator) -> dict:
    """Read-modify-write the account store under one exclusive lock.

    ``mutator`` receives the mutable document and returns any value; the
    document is written back even if the mutator raises? No: an exception
    aborts the write so a failed send cannot half-save.
    """
    with _lock, file_lock(exclusive=True):
        doc = _read_disk("accounts", {"accounts": {}, "updated_at": None}) or {"accounts": {}}
        doc.setdefault("accounts", {})
        result = mutator(doc)
        doc["updated_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        _atomic_write(_path("accounts"), doc)
        _cache.pop("accounts", None)
        return result



def list_backups() -> list[dict]:
    root = data_dir() / "backups"
    if not root.is_dir():
        return []
    out = []
    for folder in sorted((p for p in root.iterdir() if p.is_dir()), reverse=True):
        files = []
        for f in folder.iterdir():
            if f.is_file():
                st = f.stat()
                files.append({"name": f.name, "size": st.st_size})
        out.append({"id": folder.name, "files": files})
    return out


def restore(folder_id: str, name: str) -> None:
    """Restore one file from a backup, taking a fresh backup first."""
    if name not in PUBLIC_FILES:
        raise ValueError("unknown data file")
    src = data_dir() / "backups" / folder_id / f"{name}.json"
    if not src.is_file():
        raise FileNotFoundError(folder_id)
    with _lock, file_lock(exclusive=True):
        backup(name, "before-restore")
        shutil.copy2(src, _path(name))
        _cache.pop(name, None)
        bump_version()
