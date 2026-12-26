"""Windows user-bound DPAPI credential storage. Not an encryption implementation."""
import ctypes
import json
import os
from pathlib import Path
from ctypes import wintypes
class Blob(ctypes.Structure):
    _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_ubyte))]
def _path():
    root = os.environ.get("LOCALAPPDATA")
    if os.name != "nt" or not root:
        raise OSError("Windows credential storage required")
    return Path(root) / "MaisBaratoIA" / "agent.dpapi"
def _transform(data, protect):
    if os.name != "nt":
        raise OSError("DPAPI available on Windows only")
    crypt = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.LocalFree.argtypes = [ctypes.c_void_p]
    kernel.LocalFree.restype = ctypes.c_void_p
    buf = ctypes.create_string_buffer(data)
    source = Blob(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_ubyte)))
    target = Blob()
    common = [ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(Blob)]
    fn = crypt.CryptProtectData if protect else crypt.CryptUnprotectData
    fn.argtypes = common
    fn.restype = wintypes.BOOL
    if not fn(ctypes.byref(source), None, None, None, None, 0x1, ctypes.byref(target)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(target.pbData, target.cbData)
    finally:
        kernel.LocalFree(ctypes.cast(target.pbData, ctypes.c_void_p))
def save(origin, token):
    path = _path()
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps({"origin":origin,"token":token}).encode()
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(_transform(payload, True))
    os.replace(tmp, path)
def load():
    path = _path()
    if not path.is_file():
        return None
    raw = path.read_bytes()
    if len(raw) > 32768:
        raise ValueError("Arquivo inválido")
    value = json.loads(_transform(raw, False))
    if not isinstance(value, dict) or not isinstance(value.get("origin"), str) or not isinstance(value.get("token"), str):
        raise ValueError("Credencial inválida")
    return value
def clear():
    path = _path()
    if path.exists():
        path.unlink()
