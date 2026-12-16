"""MaisBarato desktop agent — local simulation only. No WhatsApp operations."""
import argparse
import getpass
import json
import os
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

VERSION = "0.5.0"
PREFIX = "[SIMULAÇÃO — NÃO ENVIAR]"

def base_url(raw):
    u = urlsplit(raw)
    if u.username or u.password or u.query or u.fragment or u.path not in ("", "/"):
        raise ValueError("Use apenas a origem")
    if u.scheme != "https" and not (u.scheme == "http" and u.hostname in ("localhost", "127.0.0.1", "::1")):
        raise ValueError("HTTPS obrigatório fora do computador local")
    if not u.hostname:
        raise ValueError("Origem inválida")
    return raw.rstrip("/")

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def request(base, path, data, token=None):
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(base + path, json.dumps(data).encode(), headers, method="POST")
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=15) as response:
        raw = response.read(32769)
        if len(raw) > 32768:
            raise ValueError("Resposta excede limite")
        return json.loads(raw)

def simulate(job):
    if job.get("transport") != "simulation" or not isinstance(job.get("payload"), str) or not job["payload"].startswith(PREFIX):
        raise ValueError("Transporte não autorizado")
    # Intentionally no interaction with any external application.
    return {"id": job["id"], "lease_token": job["lease_token"], "result": "simulated"}

def cycle(base, token, call=request):
    health = call(base, "/api/devices/heartbeat", {"version": VERSION}, token)
    if health.get("transport") != "simulation":
        raise ValueError("Transporte não autorizado")
    if health.get("enabled") is not True:
        return "paused"
    job = call(base, "/api/devices/claim", {}, token).get("job")
    if not job:
        return "idle"
    result = simulate(job)
    # Never retry a finish after ambiguous network failure. Server marks expired lease uncertain.
    response = call(base, "/api/devices/finish", result, token)
    return "confirmed_simulated" if response.get("confirmed") is True else "uncertain"

def main():
    p = argparse.ArgumentParser()
    p.add_argument("origin")
    p.add_argument("--pair", action="store_true")
    p.add_argument("--once", action="store_true")
    args = p.parse_args()
    base = base_url(args.origin)
    token = os.environ.get("MAISBARATO_DEVICE_TOKEN") or None
    if args.pair:
        code = getpass.getpass("Código temporário: ")
        token = request(base, "/api/devices/pair", {"code": code})["token"]
    if not token:
        token = getpass.getpass("Credencial do dispositivo: ")
    if not token:
        raise SystemExit("Credencial ausente")
    delay = 60
    while True:
        try:
            print(cycle(base, token), flush=True)
            delay = 60
        except urllib.error.HTTPError as exc:
            print("HTTP", exc.code, flush=True)
            if exc.code in (401, 403):
                break
            delay = min(300, delay * 2)
        except (OSError, ValueError, KeyError, TypeError):
            print("Falha de comunicação ou validação", flush=True)
            delay = min(300, delay * 2)
        if args.once:
            break
        time.sleep(delay)

if __name__ == "__main__":
    main()
