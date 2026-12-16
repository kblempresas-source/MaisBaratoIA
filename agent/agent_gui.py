"""MaisBarato graphical simulator. Runs only in a window owned by this process."""
import argparse
import queue
import re
import threading
import tkinter as tk
from tkinter import ttk
import urllib.error
import uuid
from datetime import datetime, timedelta, timezone
import vault
from agent import VERSION, PREFIX, base_url, cycle
from simulator import graphical_transport

class Sandbox:
    def __init__(self, root):
        self.root = root
        root.title("MaisBarato IA — Simulador local")
        root.geometry("700x500")
        root.minsize(460, 360)
        root.configure(bg="#f3f6f3")
        frame = ttk.Frame(root, padding=20)
        frame.pack(fill="both", expand=True)
        ttk.Label(frame, text="MaisBarato IA", font=("Segoe UI", 20, "bold")).pack(anchor="w")
        ttk.Label(frame, text="SIMULAÇÃO • Nenhuma mensagem externa", foreground="#a23320").pack(anchor="w", pady=(0, 14))
        self.status = tk.StringVar(value="Inicializando")
        ttk.Label(frame, textvariable=self.status, font=("Segoe UI", 11, "bold")).pack(anchor="w")
        self.destination = tk.StringVar(value="—")
        ttk.Label(frame, text="Destino fictício da tarefa").pack(anchor="w", pady=(14, 0))
        ttk.Entry(frame, textvariable=self.destination, state="readonly").pack(fill="x")
        ttk.Label(frame, text="Prévia de conteúdo — não enviar").pack(anchor="w", pady=(12, 0))
        self.preview = tk.Text(frame, wrap="word", height=8, state="disabled", font=("Segoe UI", 10), relief="flat", padx=8, pady=8)
        self.preview.pack(fill="both", expand=True)
        ttk.Label(frame, text="A confirmação verifica somente esta janela. Não abre aplicativos externos.", wraplength=420).pack(anchor="w", pady=(8, 0))
        self.controls = ttk.Frame(frame)
        self.controls.pack(fill="x", pady=(12, 0))

    def render(self, destination, payload):
        self.destination.set(destination)
        self.preview.configure(state="normal")
        self.preview.delete("1.0", "end")
        self.preview.insert("1.0", payload)
        self.preview.configure(state="disabled")
        return self.destination.get(), self.preview.get("1.0", "end-1c")

def demo(sandbox):
    now = datetime.now(timezone.utc)
    job = {"id": str(uuid.uuid4()), "lease_token": str(uuid.uuid4()), "lease_until": (now + timedelta(seconds=60)).isoformat().replace("+00:00", "Z"), "community_slug": "grupo-ficticio", "transport": "simulation", "payload": PREFIX + "\nProduto fictício — exemplo de laboratório."}
    graphical_transport(job, sandbox.render)
    sandbox.status.set("Prévia verificada localmente • demonstração sem rede")

def run_connected(root, sandbox, saved):
    base, token = base_url(saved["origin"]), saved["token"]
    if not re.fullmatch(r"[a-f0-9]{64}", token or ""):
        raise ValueError("Credencial inválida")
    events = queue.Queue()
    stopping, paused = threading.Event(), threading.Event()
    labels = {"paused":"Pausado pelo painel ou fora da janela", "idle":"Conectado • sem tarefas", "confirmed_simulated":"Tarefa confirmada em simulação", "uncertain":"Resultado incerto • consulte a fila"}
    def render(destination, payload):
        if stopping.is_set() or paused.is_set():
            raise ValueError("Simulador interrompido")
        done, outcome = threading.Event(), {}
        events.put(("render", destination, payload, done, outcome))
        if not done.wait(8) or "value" not in outcome or stopping.is_set() or paused.is_set():
            raise ValueError("Prévia não confirmada")
        return outcome["value"]
    def worker():
        delay = 60
        while not stopping.is_set():
            if paused.is_set():
                stopping.wait(1)
                continue
            try:
                result = cycle(base, token, transport=lambda job: graphical_transport(job, render))
                events.put(("status", labels.get(result, "Estado não reconhecido")))
                delay = 60
            except urllib.error.HTTPError as exc:
                if exc.code in (401, 403):
                    events.put(("status", "Acesso bloqueado ou revogado • novo vínculo necessário"))
                    return
                events.put(("status", "Falha HTTP • consulte a fila"))
                delay = min(300, delay * 2)
            except (OSError, ValueError, KeyError, TypeError):
                events.put(("status", "Falha ou resultado incerto • sem reenvio imediato"))
                delay = min(300, delay * 2)
            stopping.wait(delay)
    def drain():
        while True:
            try:
                item = events.get_nowait()
            except queue.Empty:
                break
            if item[0] == "status":
                if not paused.is_set():
                    sandbox.status.set(item[1])
            elif item[0] == "render":
                _, destination, payload, done, outcome = item
                try:
                    if not stopping.is_set() and not paused.is_set():
                        outcome["value"] = sandbox.render(destination, payload)
                finally:
                    done.set()
        if not stopping.is_set():
            root.after(100, drain)
    def toggle():
        if paused.is_set():
            paused.clear()
            pause_button.configure(text="Pausar localmente")
            sandbox.status.set("Retomada no próximo ciclo")
        else:
            paused.set()
            pause_button.configure(text="Retomar")
            sandbox.status.set("Pausa local • uma confirmação já iniciada pode terminar")
    def close():
        stopping.set()
        root.destroy()
    pause_button = ttk.Button(sandbox.controls, text="Pausar localmente", command=toggle)
    pause_button.pack(side="left")
    ttk.Button(sandbox.controls, text="Encerrar", command=close).pack(side="right")
    root.protocol("WM_DELETE_WINDOW", close)
    threading.Thread(target=worker, daemon=True).start()
    root.after(100, drain)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true", help="Demonstração totalmente offline")
    args = parser.parse_args()
    root = tk.Tk()
    sandbox = Sandbox(root)
    if args.demo:
        ttk.Button(sandbox.controls, text="Executar demonstração", command=lambda: demo(sandbox)).pack(side="left")
        demo(sandbox)
    else:
        try:
            saved = vault.load()
            if not saved:
                raise ValueError("Sem vínculo")
            run_connected(root, sandbox, saved)
        except (OSError, ValueError, KeyError, TypeError):
            sandbox.status.set("Sem credencial válida • vincule pelo agente CLI")
    root.mainloop()

if __name__ == "__main__":
    main()
