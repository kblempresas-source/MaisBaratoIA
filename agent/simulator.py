"""Graphical dry-run contract. Only our own local sandbox is a destination."""
import re
from datetime import datetime, timezone
from agent import simulate, PREFIX

SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
UUID = re.compile(r"[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")

def validate(job, now):
    result = simulate(job)
    slug = job.get("community_slug")
    if not isinstance(slug, str) or len(slug) > 64 or not SLUG.fullmatch(slug):
        raise ValueError("Destino de teste inválido")
    if any(not isinstance(result[k], str) or not UUID.fullmatch(result[k]) for k in ("id", "lease_token")):
        raise ValueError("Identificador de tarefa inválido")
    payload = job["payload"]
    if len(payload) > 2600 or not payload.startswith(PREFIX):
        raise ValueError("Conteúdo de teste inválido")
    expiry = job.get("lease_until")
    if not isinstance(expiry, str) or not expiry.endswith("Z"):
        raise ValueError("Prazo inválido")
    try:
        limit = datetime.fromisoformat(expiry.replace("Z", "+00:00"))
    except ValueError:
        raise ValueError("Prazo inválido") from None
    if limit <= now or (limit - now).total_seconds() > 125:
        raise ValueError("Lease vencida ou inválida")
    return result, slug, payload

def graphical_transport(job, render, clock=lambda: datetime.now(timezone.utc)):
    result, slug, payload = validate(job, clock())
    # The renderer belongs to our own simulator window. No mouse, keyboard, clipboard,
    # browser, external process, URL navigation or external message is used.
    actual = render(slug, payload)
    if actual != (slug, payload):
        raise ValueError("Divergência no destino ou conteúdo simulado")
    validate(job, clock())
    return result
