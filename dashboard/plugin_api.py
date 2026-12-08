"""FileDeck workspace routes; writes are disabled unless explicitly enabled per root."""
import atexit
import base64
import binascii
from contextlib import contextmanager, suppress
from dataclasses import dataclass
import ctypes
import errno
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import stat
import sys
import tempfile
import time
from threading import current_thread, RLock, Timer
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool
from hermes_cli.plugin_host_http_auth import admitted_for_sensitive_route
from hermes_constants import get_hermes_home


router = APIRouter()
_KEY = secrets.token_bytes(32)
_ID = re.compile(r"[a-z][a-z0-9-]{0,47}\Z")
_LIMIT = 1000
_CONFIG = "filedeck-workspaces.json"
_BIN = ".filedeck-trash"
_STAGE = ".filedeck-upload-"
_UPLOAD_BYTES = 16 * 1024 * 1024
_STREAM_BYTES = 1024 ** 3
_CHUNK = 512 * 1024
_CHUNK_BASE64 = ((_CHUNK + 2) // 3) * 4
_STAGE_LOCK = RLock()
_TRANSFERS = {}
_BASE64_LIMIT = ((_UPLOAD_BYTES + 2) // 3) * 4
_REGISTRY = "filedeck-transfer-registry.json"
_REGISTRY_CAP = 256
_RECOVERY_GRACE = 7 * 86400
_RECOVERED = False
_BOOT_ID = None
_RENAME = getattr(ctypes.CDLL(None, use_errno=True), "renameat2", None) if sys.platform == "linux" else None
if _RENAME is not None:
    _RENAME.argtypes = (ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint)
    _RENAME.restype = ctypes.c_int


def authorize(request: Request, response: Response) -> None:
    if not admitted_for_sensitive_route(request):
        raise HTTPException(401, "Unauthorized")
    response.headers["Cache-Control"] = "no-store"


def components(value: str) -> tuple[str, ...]:
    parts = tuple(value.split("/")) if value else ()
    if any(not p or p in {".", "..", _BIN} or p.startswith(_STAGE) or "\\" in p or "\0" in p for p in parts):
        raise ValueError("Invalid relative location")
    return parts


def allowed_root(value: str, home: Path) -> Path:
    path = Path(value)
    if not path.is_absolute() or path.anchor != "/" or path == Path("/") or ".." in path.parts:
        raise ValueError("Expected an explicit absolute workspace root")
    protected = {home, Path.home(), Path.home() / ".hermes"}
    forbidden = {".hermes", ".ssh", ".gnupg", ".aws", _BIN}
    # A home ancestor is too broad. A normal named workspace within the home is fine.
    if any(p == path or p.is_relative_to(path) for p in protected):
        raise ValueError("Broad workspace roots are not allowed")
    if path.is_relative_to(home) or any(p in forbidden or p.startswith(_STAGE) for p in path.parts):
        raise ValueError("Protected workspace root")
    if len(path.parts) <= 2 or path.parts[1] in {"etc", "proc", "sys", "dev", "run", "boot"}:
        raise ValueError("Protected system location")
    return path


def configuration() -> tuple[dict, str]:
    home = get_hermes_home().resolve()
    try:
        with (home / _CONFIG).open("rb") as config:
            raw = config.read(65537)
    except FileNotFoundError:
        raw = b'{"roots":[]}'
    except OSError as exc:
        raise HTTPException(503, "Workspace configuration unavailable") from exc
    try:
        if len(raw) > 65536:
            raise ValueError("Configuration too large")
        roots = json.loads(raw)["roots"]
        if not isinstance(roots, list) or len(roots) > 32:
            raise ValueError("Invalid workspace configuration")
        result = {}
        for row in roots:
            key, label = row["id"], row["label"]
            if not _ID.fullmatch(key) or not isinstance(label, str) or not label.strip() or len(label) > 80 or key in result:
                raise ValueError("Invalid or duplicate workspace")
            writable = row.get("writable", False)
            if not isinstance(writable, bool):
                raise ValueError("Invalid write permission")
            result[key] = (label, allowed_root(row["path"], home), writable)
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(503, "Invalid workspace configuration") from exc
    scope = hmac.new(_KEY, os.fsencode(home) + b"\0" + raw, hashlib.sha256).hexdigest()
    return result, scope


@contextmanager
def opened_directory(root: Path, parts: tuple[str, ...]):
    # Descriptor-relative lookups refuse directory symlinks at every component.
    # No check-then-reopen of a string path; the listing uses the final open fd.
    if not hasattr(os, "O_NOFOLLOW") or os.open not in os.supports_dir_fd or os.scandir not in os.supports_fd:
        raise HTTPException(503, "Workspace listings not supported on this platform")
    anchor = os.open("/", os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC)
    try:
        with opened_descendant(anchor, (*root.parts[1:], *parts)) as directory:
            yield directory
    finally:
        os.close(anchor)


@contextmanager
def opened_descendant(anchor, parts):
    flags = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC
    fd = os.dup(anchor)
    try:
        for part in parts:
            child = os.open(part, flags, dir_fd=fd)
            os.close(fd)
            fd = child
        yield fd
    finally:
        os.close(fd)


@router.get("/workspaces", dependencies=[Depends(authorize)])
def workspaces() -> dict:
    _ensure_recovery()
    roots, scope = configuration()
    return {"scope": scope, "download": True, "chunkTransfer": True, "roots": [
        {"id": key, "name": name, **({"writable": True} if writable and _RENAME is not None else {})}
        for key, (name, _, writable) in roots.items()
    ]}


@router.get("/workspace-entries", dependencies=[Depends(authorize)])
def workspace_entries(root: str = Query(max_length=48), path: str = Query(default="", max_length=2048),
                      scope: str = Query(max_length=64)) -> dict:
    roots, current = configuration()
    if not scope.isascii() or not hmac.compare_digest(scope, current):
        return {"ok": False, "error": "scope"}
    if root not in roots:
        return {"ok": False, "error": "not-granted"}
    try:
        parts = components(path)
    except ValueError:
        return {"ok": False, "error": "invalid-path"}
    entries = []
    truncated = False
    try:
        with opened_directory(roots[root][1], parts) as fd, os.scandir(fd) as directory:
            for i, item in enumerate(directory):
                if i == _LIMIT:
                    truncated = True
                    break
                if item.name == _BIN or item.name.startswith(_STAGE) or item.is_symlink() or "\\" in item.name or any(0xD800 <= ord(c) <= 0xDFFF for c in item.name):
                    continue
                if not (item.is_dir(follow_symlinks=False) or item.is_file(follow_symlinks=False)):
                    continue
                entries.append({"name": item.name, "path": "/".join((*parts, item.name)),
                                "isDirectory": item.is_dir(follow_symlinks=False)})
    except FileNotFoundError:
        return {"ok": False, "error": "not-found"}
    except OSError:
        return {"ok": False, "error": "unavailable"}
    return {"ok": True, "entries": entries, "truncated": truncated}


class WorkspaceScope(BaseModel):
    model_config = ConfigDict(extra="forbid")
    root: str = Field(max_length=48)
    scope: str = Field(max_length=64)


class WorkspaceEntry(WorkspaceScope):
    path: str = Field(min_length=1, max_length=2048)


class RenameEntry(WorkspaceEntry):
    name: str = Field(min_length=1, max_length=255)


class TrashReceipt(WorkspaceScope):
    receipt: str = Field(pattern=r"^[0-9a-f]{32}$")


def mutable_scope(payload: WorkspaceScope):
    roots, scope = configuration()
    if not payload.scope.isascii() or not hmac.compare_digest(payload.scope, scope):
        return None, "scope"
    root = roots.get(payload.root)
    if root is None:
        return None, "not-granted"
    if not root[2]:
        return None, "read-only"
    if _RENAME is None:
        return None, "unsupported"
    return root[1], None


def rename_exclusive(source_fd, old, destination_fd, new):
    if _RENAME(source_fd, os.fsencode(old), destination_fd, os.fsencode(new), 1) != 0:
        number = ctypes.get_errno()
        raise OSError(number, os.strerror(number))


def action_error(exc):
    return {"ok": False, "error": {
        errno.EEXIST: "exists", errno.ENOTEMPTY: "exists", errno.ENOENT: "not-found",
        errno.ENOTDIR: "not-found", errno.EACCES: "denied", errno.EPERM: "denied",
        errno.EROFS: "denied", errno.EXDEV: "unsupported", errno.EOPNOTSUPP: "unsupported",
        errno.ENOSYS: "unsupported", errno.EINVAL: "unsupported", errno.ENAMETOOLONG: "invalid-path",
    }.get(exc.errno, "unavailable")}


def plain_name(name):
    return bool(name) and len(components(name)) == 1 and not any(ord(c) < 32 or 0xD800 <= ord(c) <= 0xDFFF for c in name)


@router.post("/workspace-rename", dependencies=[Depends(authorize)])
def workspace_rename(payload: RenameEntry) -> dict:
    workspace, problem = mutable_scope(payload)
    if problem:
        return {"ok": False, "error": problem}
    try:
        *parent, old = components(payload.path)
        if not plain_name(payload.name) or old == payload.name:
            raise ValueError("Expected a different plain name")
        with opened_directory(workspace, tuple(parent)) as folder:
            if not stat.S_ISREG(os.stat(old, dir_fd=folder, follow_symlinks=False).st_mode):
                return {"ok": False, "error": "not-file"}
            rename_exclusive(folder, old, folder, payload.name)
    except ValueError:
        return {"ok": False, "error": "invalid-path"}
    except OSError as exc:
        return action_error(exc)
    return {"ok": True}


class MkdirEntry(WorkspaceScope):
    path: str = Field(min_length=1, max_length=2048)


@router.post("/workspace-mkdir", dependencies=[Depends(authorize)])
def workspace_mkdir(payload: MkdirEntry) -> dict:
    # One folder level below an existing parent: folder transfers create the
    # target subtree first (no implicit mkdir inside the transfer contract).
    # An existing folder is success so a repeated preparation is harmless; a
    # file in the way, a missing parent or a reserved/traversal name is not.
    workspace, problem = mutable_scope(payload)
    if problem:
        return {"ok": False, "error": problem}
    try:
        *parent, name = components(payload.path)
        with opened_directory(workspace, tuple(parent)) as folder:
            try:
                os.mkdir(name, 0o755, dir_fd=folder)
            except FileExistsError:
                info = os.stat(name, dir_fd=folder, follow_symlinks=False)
                if not stat.S_ISDIR(info.st_mode):
                    return {"ok": False, "error": "exists"}
                return {"ok": True, "existed": True}
    except ValueError:
        return {"ok": False, "error": "invalid-path"}
    except OSError as exc:
        return action_error(exc)
    return {"ok": True}


@contextmanager
def private_directory(parent, name):
    directory = os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
    try:
        info = os.fstat(directory)
        if info.st_uid != os.geteuid() or stat.S_IMODE(info.st_mode) != 0o700:
            raise PermissionError(errno.EACCES, "Expected a private FileDeck directory")
        yield directory
    finally:
        os.close(directory)


@router.post("/workspace-trash", dependencies=[Depends(authorize)])
def workspace_trash(payload: WorkspaceEntry) -> dict:
    workspace, problem = mutable_scope(payload)
    if problem:
        return {"ok": False, "error": problem}
    try:
        *parent, old = components(payload.path)
        with opened_directory(workspace, ()) as root_fd, opened_descendant(root_fd, parent) as folder:
            if not stat.S_ISREG(os.stat(old, dir_fd=folder, follow_symlinks=False).st_mode):
                return {"ok": False, "error": "not-file"}
            return move_to_trash(root_fd, folder, old, payload.path)
    except ValueError:
        return {"ok": False, "error": "invalid-path"}
    except OSError as exc:
        return action_error(exc)


def move_to_trash(root_fd, folder, old, path):
    try:
        os.mkdir(_BIN, mode=0o700, dir_fd=root_fd)
    except FileExistsError:
        pass
    with private_directory(root_fd, _BIN) as bin_fd:
        receipt = secrets.token_hex(16)
        os.mkdir(receipt, mode=0o700, dir_fd=bin_fd)
        with private_directory(bin_fd, receipt) as entry_fd:
            fd = os.open("original.json", os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=entry_fd)
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as marker:
                    json.dump({"original": path}, marker)
                    marker.flush()
                    os.fsync(marker.fileno())
                rename_exclusive(folder, old, entry_fd, "file")
            except OSError:
                # Only discard our own bookkeeping, never the moved payload.
                with suppress(OSError):
                    os.unlink("original.json", dir_fd=entry_fd)
                    os.rmdir(receipt, dir_fd=bin_fd)
                raise
    return {"ok": True, "receipt": receipt}


@router.post("/workspace-restore", dependencies=[Depends(authorize)])
def workspace_restore(payload: TrashReceipt) -> dict:
    workspace, problem = mutable_scope(payload)
    if problem:
        return {"ok": False, "error": problem}
    try:
        with opened_directory(workspace, ()) as root_fd, private_directory(root_fd, _BIN) as bin_fd:
            with private_directory(bin_fd, payload.receipt) as entry_fd:
                fd = os.open("original.json", os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=entry_fd)
                with os.fdopen(fd, "rb") as marker:
                    if not stat.S_ISREG(os.fstat(marker.fileno()).st_mode):
                        raise ValueError("Invalid recovery record")
                    raw = marker.read(32769)
                    info = json.loads(raw) if len(raw) <= 32768 else None
                if not isinstance(info, dict) or not isinstance(info.get("original"), str):
                    raise ValueError("Invalid recovery record")
                *parent, old = components(info["original"])
                if not stat.S_ISREG(os.stat("file", dir_fd=entry_fd, follow_symlinks=False).st_mode):
                    return {"ok": False, "error": "not-file"}
                with opened_descendant(root_fd, parent) as folder:
                    rename_exclusive(entry_fd, "file", folder, old)
                with suppress(OSError):
                    os.unlink("original.json", dir_fd=entry_fd)
                    os.rmdir(payload.receipt, dir_fd=bin_fd)
    except ValueError:
        return {"ok": False, "error": "invalid-path"}
    except OSError as exc:
        return action_error(exc)
    return {"ok": True}

class UploadEntry(WorkspaceScope):
    folder: str = Field(max_length=2048)
    name: str = Field(min_length=1, max_length=255)
    data: str = Field(max_length=_BASE64_LIMIT)


@router.post("/workspace-upload", dependencies=[Depends(authorize)])
async def workspace_upload(request: Request) -> dict:
    """Small SDK-buffer transfer, not a streaming or resumable upload contract."""
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > _BASE64_LIMIT + 32768:
            return {"ok": False, "error": "too-large"}
        raw.extend(chunk)
    try:
        payload = UploadEntry.model_validate_json(raw)
    except ValueError:
        return {"ok": False, "error": "invalid-upload"}
    return await run_in_threadpool(save_upload, payload)


def save_upload(payload: UploadEntry) -> dict:
    workspace, problem = mutable_scope(payload)
    if problem:
        return {"ok": False, "error": problem}
    try:
        if not plain_name(payload.name):
            return {"ok": False, "error": "invalid-path"}
        parts = components(payload.folder)
        data = base64.b64decode(payload.data, validate=True)
    except (ValueError, binascii.Error):
        return {"ok": False, "error": "invalid-upload"}
    if len(data) > _UPLOAD_BYTES:
        return {"ok": False, "error": "too-large"}
    key = secrets.token_hex(16)
    staged = _STAGE + key
    try:
        with opened_directory(workspace, parts) as directory:
            fd = os.open(staged, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600, dir_fd=directory)
            try:
                info = os.fstat(fd)
                _record_stage({"key": key, "root": str(workspace), "folder": payload.folder,
                               "name": staged, "dev": info.st_dev, "ino": info.st_ino,
                               "pid": os.getpid(), "starttime": _starttime(os.getpid()),
                               "boot": _boot_id(), "created": time.time()})
                with os.fdopen(fd, "wb") as handle:
                    handle.write(data)
                    handle.flush()
                    os.fsync(handle.fileno())
                rename_exclusive(directory, staged, directory, payload.name)
                _forget_stage(key)
            except BaseException:
                with suppress(OSError):
                    os.unlink(staged, dir_fd=directory)
                with suppress(OSError):
                    _forget_stage(key)
                raise
    except OSError as exc:
        return action_error(exc)
    return {"ok": True, "size": len(data)}

@router.get("/workspace-download", dependencies=[Depends(authorize)])
def workspace_download(root: str = Query(max_length=48), path: str = Query(min_length=1, max_length=2048),
                       scope: str = Query(max_length=64), offset: int = Query(default=0, ge=0, le=_STREAM_BYTES),
                       version: str = Query(default="", max_length=64)) -> dict:
    roots, current = configuration()
    if not scope.isascii() or not hmac.compare_digest(scope, current):
        return {"ok": False, "error": "scope"}
    if root not in roots:
        return {"ok": False, "error": "not-granted"}
    try:
        *parent, name = components(path)
        with opened_directory(roots[root][1], tuple(parent)) as folder:
            fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=folder)
            try:
                before = os.fstat(fd)
                if not stat.S_ISREG(before.st_mode):
                    return {"ok": False, "error": "not-file"}
                if before.st_size > _STREAM_BYTES:
                    return {"ok": False, "error": "too-large"}
                stamp = download_stamp(scope, root, path, before)
                if offset > before.st_size or (offset and not version) or (version and version != stamp):
                    return {"ok": False, "error": "changed"}
                size = min(before.st_size - offset, _CHUNK)
                data = os.pread(fd, size, offset)
                after = os.fstat(fd)
                if len(data) != size or stamp != download_stamp(scope, root, path, after):
                    return {"ok": False, "error": "changed"}
            finally:
                os.close(fd)
    except ValueError:
        return {"ok": False, "error": "invalid-path"}
    except OSError as exc:
        return action_error(exc)
    return {"ok": True, "size": before.st_size, "version": stamp, "data": base64.b64encode(data).decode("ascii")}


def download_stamp(scope, root, path, info):
    fields = [scope, root, path, info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns]
    return hmac.new(_KEY, json.dumps(fields).encode(), hashlib.sha256).hexdigest()

class ChunkRequest(WorkspaceScope):
    op: Literal["begin", "chunk", "commit", "abort"]
    id: str = Field(default="", max_length=48)
    folder: str = Field(default="", max_length=2048)
    name: str = Field(default="", max_length=255)
    size: int = Field(default=0, ge=0, le=_STREAM_BYTES, strict=True)
    offset: int = Field(default=0, ge=0, le=_STREAM_BYTES, strict=True)
    data: str = Field(default="", max_length=_CHUNK_BASE64)


@router.post("/workspace-upload-chunk", dependencies=[Depends(authorize)])
async def workspace_upload_chunk(request: Request) -> dict:
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > _CHUNK_BASE64 + 32768:
            return {"ok": False, "error": "too-large"}
        raw.extend(chunk)
    try:
        msg = ChunkRequest.model_validate_json(raw)
    except ValueError:
        return {"ok": False, "error": "invalid-upload"}
    return await run_in_threadpool(upload_step, msg)


@dataclass
class UploadStage:
    scope: str
    root: str
    parts: tuple
    name: str
    temporary: str
    directory: int
    fd: int
    size: int
    received: int = 0
    timer: Timer | None = None


def same_inode(left, right):
    return (left.st_dev, left.st_ino) == (right.st_dev, right.st_ino)


def discard_upload(key):
    with _STAGE_LOCK:
        stage = _TRANSFERS.pop(key, None)
        if stage is None:
            return
        if stage.timer:
            stage.timer.cancel()
        removed = True
        try:
            info = os.stat(stage.temporary, dir_fd=stage.directory, follow_symlinks=False)
            if same_inode(info, os.fstat(stage.fd)):
                os.unlink(stage.temporary, dir_fd=stage.directory)
            else:
                removed = False
        except FileNotFoundError:
            pass
        except OSError:
            removed = False
        finally:
            os.close(stage.fd)
            os.close(stage.directory)
        if removed:
            with suppress(OSError):
                _forget_stage(key)
        # A stage that could not be removed keeps its registry entry; the next
        # recovery pass retries it once this process is gone.


@atexit.register
def discard_all_uploads():
    for key in list(_TRANSFERS):
        discard_upload(key)


def _boot_id():
    global _BOOT_ID
    if _BOOT_ID is None:
        try:
            _BOOT_ID = Path("/proc/sys/kernel/random/boot_id").read_text().strip()
        except OSError:
            _BOOT_ID = ""
    return _BOOT_ID


def _starttime(pid):
    try:
        rest = Path(f"/proc/{pid}/stat").read_bytes().rsplit(b") ", 1)[1]
        return int(rest.split()[19])
    except (OSError, IndexError, ValueError):
        return -1


def _owner_alive(entry):
    # Deletion needs proof: the same process, an unknown boot, or a missing
    # process table all count as "not proven dead".
    if entry["pid"] == os.getpid():
        return True
    boot = entry["boot"]
    if not boot:
        return True  # Cannot judge; keep.
    if boot != _boot_id():
        return False  # Previous boot: the recorded owner cannot be running.
    if not Path(f"/proc/{entry['pid']}").exists():
        return False
    return entry["starttime"] == _starttime(entry["pid"])


def _registry_file():
    return get_hermes_home().resolve() / _REGISTRY


def _read_registry():
    """Recorded stages; a damaged store is set aside and read as empty."""
    path = _registry_file()
    try:
        with open(path, "rb") as stream:
            raw = stream.read(_REGISTRY_CAP * 4096)
    except OSError:
        return []
    try:
        entries = json.loads(raw)["entries"]
        if not isinstance(entries, list) or len(entries) > _REGISTRY_CAP:
            raise ValueError("Invalid recovery registry")
        return entries
    except (ValueError, KeyError, TypeError):
        with suppress(OSError):
            os.replace(path, path.with_name(f"{_REGISTRY}.corrupt-{time.time_ns()}"))
        return []


def _write_registry(entries):
    path = _registry_file()
    temporary = None
    try:
        fd, temporary = tempfile.mkstemp(dir=str(path.parent), prefix=f".{_REGISTRY}-", suffix=".tmp")
        with os.fdopen(fd, "wb") as stream:
            stream.write(json.dumps({"version": 1, "entries": entries[-_REGISTRY_CAP:]},
                                    separators=(",", ":")).encode())
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
        temporary = None
    finally:
        if temporary:
            with suppress(OSError):
                os.unlink(temporary)


def _record_stage(entry):
    """Append one staged file; bookkeeping only, call under _STAGE_LOCK."""
    entries = [item for item in _read_registry()
               if not (isinstance(item, dict) and item.get("key") == entry["key"])]
    entries.append(entry)
    _write_registry(entries)


def _forget_stage(key):
    entries = [item for item in _read_registry()
               if not (isinstance(item, dict) and item.get("key") == key)]
    _write_registry(entries)


def _valid_entry(entry):
    if not isinstance(entry, dict):
        return False
    for key in ("key", "root", "folder", "name", "boot"):
        if not isinstance(entry.get(key), str):
            return False
    for key in ("dev", "ino", "pid", "starttime"):
        value = entry.get(key)
        if isinstance(value, bool) or not isinstance(value, int):
            return False
    created = entry.get("created")
    return isinstance(created, (int, float)) and not isinstance(created, bool)


def recover_stages():
    """Remove staging files whose recording owner is provably dead.

    Only entries of this registry are considered, and only files that still
    match exactly by device/inode are removed. Unrecorded files — including
    anything carrying the staging prefix — are never touched. Re-runnable.
    """
    home = get_hermes_home().resolve()
    kept = []
    with _STAGE_LOCK:
        for entry in _read_registry():
            if not _valid_entry(entry):
                continue
            if _owner_alive(entry):
                kept.append(entry)
                continue
            try:
                root = Path(entry["root"])
                allowed_root(str(root), home)
                with opened_directory(root, components(entry["folder"])) as directory:
                    info = os.stat(entry["name"], dir_fd=directory, follow_symlinks=False)
                    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                        continue
                    if (info.st_dev, info.st_ino) != (entry["dev"], entry["ino"]):
                        continue
                    os.unlink(entry["name"], dir_fd=directory)
            except FileNotFoundError:
                pass
            except (ValueError, OSError):
                if time.time() - entry["created"] < _RECOVERY_GRACE:
                    kept.append(entry)
        _write_registry(kept)


def _ensure_recovery():
    global _RECOVERED
    with _STAGE_LOCK:
        if not _RECOVERED:
            _RECOVERED = True
            try:
                recover_stages()
            except Exception:
                print("filedeck: startup recovery failed", file=sys.stderr)


def touch_upload(key, stage):
    if stage.timer:
        stage.timer.cancel()
    timer = Timer(60, expire_upload, (key,))
    timer.daemon = True
    stage.timer = timer
    timer.start()


def expire_upload(key):
    with _STAGE_LOCK:
        stage = _TRANSFERS.get(key)
        if stage is not None and stage.timer is current_thread():
            discard_upload(key)


def begin_upload(workspace, msg):
    _ensure_recovery()
    if len(_TRANSFERS) >= 8:
        return {"ok": False, "error": "busy"}
    if not plain_name(msg.name):
        return {"ok": False, "error": "invalid-path"}
    parts = components(msg.folder)
    with opened_directory(workspace, parts) as directory:
        try:
            os.stat(msg.name, dir_fd=directory, follow_symlinks=False)
        except FileNotFoundError:
            pass
        else:
            return {"ok": False, "error": "exists"}
        key = secrets.token_hex(24)
        temporary = _STAGE + key
        retained = os.dup(directory)
        try:
            fd = os.open(temporary, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600, dir_fd=retained)
        except OSError:
            os.close(retained)
            raise
        stage = UploadStage(msg.scope, msg.root, parts, msg.name, temporary, retained, fd, msg.size)
        _TRANSFERS[key] = stage
        info = os.fstat(fd)
        _record_stage({"key": key, "root": str(workspace), "folder": msg.folder, "name": temporary,
                       "dev": info.st_dev, "ino": info.st_ino, "pid": os.getpid(),
                       "starttime": _starttime(os.getpid()), "boot": _boot_id(), "created": time.time()})
        touch_upload(key, stage)
        return {"ok": True, "id": key, "chunkSize": _CHUNK}


def upload_step(msg):
    with _STAGE_LOCK:
        workspace, problem = mutable_scope(msg)
        if problem:
            return {"ok": False, "error": problem}
        stage = _TRANSFERS.get(msg.id)
        try:
            if msg.op == "begin":
                return begin_upload(workspace, msg)
            if stage is None or (stage.scope, stage.root) != (msg.scope, msg.root):
                return {"ok": False, "error": "not-granted"}
            if msg.op == "abort":
                discard_upload(msg.id)
                return {"ok": True}
            with opened_directory(workspace, stage.parts) as directory:
                if not same_inode(os.fstat(directory), os.fstat(stage.directory)):
                    discard_upload(msg.id)
                    return {"ok": False, "error": "changed"}
                if msg.op == "chunk":
                    block = base64.b64decode(msg.data, validate=True)
                    if not block or len(block) > _CHUNK or msg.offset != stage.received or stage.received + len(block) > stage.size:
                        return {"ok": False, "error": "invalid-upload"}
                    view = memoryview(block)
                    while view:
                        wrote = os.write(stage.fd, view)
                        if wrote <= 0:
                            raise OSError(errno.EIO, "Could not write upload chunk")
                        view = view[wrote:]
                        stage.received += wrote
                    touch_upload(msg.id, stage)
                    return {"ok": True, "received": stage.received}
                if stage.received != stage.size:
                    return {"ok": False, "error": "invalid-upload"}
                info = os.stat(stage.temporary, dir_fd=directory, follow_symlinks=False)
                if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1 or not same_inode(info, os.fstat(stage.fd)):
                    discard_upload(msg.id)
                    return {"ok": False, "error": "changed"}
                os.fsync(stage.fd)
                rename_exclusive(directory, stage.temporary, directory, stage.name)
                discard_upload(msg.id)
                return {"ok": True, "size": stage.size}
        except ValueError:
            return {"ok": False, "error": "invalid-upload"}
        except OSError as exc:
            if stage is not None and (stage.scope, stage.root) == (msg.scope, msg.root):
                discard_upload(msg.id)
            return action_error(exc)
