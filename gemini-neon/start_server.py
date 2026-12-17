#!/usr/bin/env python3
"""文明VI 绿色便携版 - 本地独立窗口启动器 (Python 3 零依赖)"""
import http.server
import json
import mimetypes
import os
import platform
import re
import shutil
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
SAVES_DIR = ROOT_DIR / "saves"
SAVES_DIR.mkdir(parents=True, exist_ok=True)
ENTRY_FILE = ROOT_DIR / "index.html"

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/json", ".json")

SAFE_RE = re.compile(r"[^a-zA-Z0-9_\-\u4e00-\u9fff]+")
def sanitize(n: str) -> str:
    return SAFE_RE.sub("_", n.strip())[:64] or f"save_{int(time.time())}"


class PortableHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, fmt, *args):
        if args and isinstance(args[0], str) and ("/api/" in args[0] or not str(args[1]).startswith("2")):
            super().log_message(fmt, *args)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def _json(self, obj, status=200):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        p = urllib.parse.urlparse(self.path).path
        if p in ("/", "/index.html"):
            data = ENTRY_FILE.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if p == "/api/saves":
            saves = []
            for f in sorted(SAVES_DIR.glob("*.json"), key=lambda x: x.stat().st_mtime, reverse=True):
                try:
                    meta = json.loads(f.read_text("utf-8")).get("meta", {})
                    saves.append({
                        "id": f.stem, "name": meta.get("name", f.stem),
                        "civName": meta.get("civName", "未知文明"), "leaderName": meta.get("leaderName", ""),
                        "turn": meta.get("turn", 1), "year": meta.get("year", ""),
                        "difficulty": meta.get("difficulty", "王子"), "savedAt": meta.get("savedAt", ""),
                        "sizeKB": round(f.stat().st_size / 1024, 1),
                    })
                except Exception:
                    pass
            return self._json({"saves": saves})
        if p.startswith("/api/saves/"):
            target = SAVES_DIR / f"{sanitize(urllib.parse.unquote(p[11:]))}.json"
            if not target.exists():
                return self._json({"error": "存档不存在"}, 404)
            return self._json(json.loads(target.read_text("utf-8")))
        return super().do_GET()

    def do_POST(self):
        if urllib.parse.urlparse(self.path).path == "/api/saves":
            raw = self.rfile.read(int(self.headers.get("Content-Length", "0")))
            body = json.loads(raw.decode("utf-8"))
            sid = sanitize(body.get("name", f"save_{int(time.time())}"))
            (SAVES_DIR / f"{sid}.json").write_text(json.dumps(body, ensure_ascii=False), encoding="utf-8")
            return self._json({"ok": True, "id": sid, "path": f"saves/{sid}.json"})
        self._json({"error": "Not found"}, 404)

    def do_DELETE(self):
        p = urllib.parse.urlparse(self.path).path
        if p.startswith("/api/saves/"):
            target = SAVES_DIR / f"{sanitize(urllib.parse.unquote(p[11:]))}.json"
            if target.exists():
                target.unlink()
            return self._json({"ok": True})
        self._json({"error": "Not found"}, 404)


def open_window(url: str):
    webbrowser.open(url)


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 18766
    no_win = "--no-window" in sys.argv
    url = f"http://127.0.0.1:{port}"
    with Server(("127.0.0.1", port), PortableHandler) as httpd:
        print(f"《文明VI 绿色便携版》已启动: {url}")
        print(f"本地存档目录: {SAVES_DIR}")
        print("按 Ctrl+C 停止本地服务")
        if not no_win:
            threading.Timer(0.35, lambda: open_window(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
