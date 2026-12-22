#!/usr/bin/env python3
"""Test server: a scratch copy of the app with the example config on a free port.

usage: python tests/serve_fixture.py [--test-view]
  --test-view   serve tests/fixtures/view-test.mjs as both styles' view (browser suite "shell")

Prints the URL and one pairing link per example user, then serves until Ctrl+C or "quit" (below). Everything lives in
one temp folder (app copy, config, data), deleted on exit; a hard kill leaves it behind.

Control for tests/browser.mjs: <temp>/pawday-fixture-<port>.json holds {url, app, conf, data, python, ctl}. Write
"stop", "start", "restart" or "quit" into the ctl file; the file disappears once done. "restart" re-reads the static
files, like a new deploy. The server runs in this process (server.main() in a thread), so it stops when this does.
"""
import importlib.util
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_port(port, up=True):
    for _ in range(100):
        try:
            socket.create_connection(("127.0.0.1", port), timeout=0.2).close()
            if up:
                return
        except OSError:
            if not up:
                return
        time.sleep(0.05)
    sys.exit(f"fixture: port {port} did not come {'up' if up else 'down'}")


def main():
    test_view = sys.argv[1:] == ["--test-view"]
    if sys.argv[1:] not in ([], ["--test-view"]):
        sys.exit(__doc__)
    tmp = tempfile.mkdtemp(prefix="pawday-")
    stop = None
    app, conf, data = (os.path.join(tmp, d) for d in ("app", "conf", "data"))
    port = free_port()
    url = f"http://127.0.0.1:{port}"
    pointer = os.path.join(tempfile.gettempdir(), f"pawday-fixture-{port}.json")
    try:
        shutil.copytree(os.path.join(REPO, "static"), os.path.join(app, "static"))
        shutil.copy2(os.path.join(REPO, "server.py"), app)
        for style in ("sheet", "diary"):
            mjs, css = (os.path.join(app, "static", f"view-{style}.{x}") for x in ("mjs", "css"))
            if test_view:
                shutil.copy2(os.path.join(HERE, "fixtures", "view-test.mjs"), mjs)
                open(css, "w").close()
            elif not os.path.exists(mjs):
                sys.exit(f"fixture: static/view-{style}.mjs is missing (use --test-view for the shell suite)")
        with open(os.path.join(REPO, "config.example", "config.json"), encoding="utf-8") as f:
            cfg = json.load(f)
        cfg.update(origin=url, port=port)
        os.makedirs(conf)
        with open(os.path.join(conf, "config.json"), "w", encoding="utf-8") as f:
            json.dump(cfg, f)
        os.environ.update(DAY_CONFIG=conf, DAY_DATA=data)
        links = {u: subprocess.run([sys.executable, "-I", os.path.join(app, "server.py"), "pair", u], check=True,
                                   capture_output=True, text=True).stdout.strip() for u in cfg["users"]}

        spec = importlib.util.spec_from_file_location("server", os.path.join(app, "server.py"))
        server = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(server)
        httpd = []

        class Recorded(server.ThreadingHTTPServer):  # main() builds its own server; keep a handle to stop it
            def __init__(self, *a, **k):
                super().__init__(*a, **k)
                httpd.append(self)
        server.ThreadingHTTPServer = Recorded

        def start():
            if httpd:
                return
            server.DOCS.clear()
            server.HITS.clear()  # like a fresh process: documents re-read, rate limits reset
            threading.Thread(target=server.main, daemon=True).start()
            wait_port(port)

        def stop():
            while httpd:
                h = httpd.pop()
                h.shutdown()
                h.server_close()
            wait_port(port, up=False)

        start()
        ctl = os.path.join(tmp, "ctl")
        with open(pointer, "w", encoding="utf-8") as f:
            json.dump({"url": url + cfg["base"] + "/", "app": app, "conf": conf, "data": data,
                       "python": sys.executable, "ctl": ctl}, f)
        print(url + cfg["base"] + "/")
        for u, link in links.items():
            print(f"{u} {link}")
        sys.stdout.flush()

        def bye(*_):
            raise SystemExit(0)
        signal.signal(signal.SIGTERM, bye)
        if hasattr(signal, "SIGBREAK"):
            signal.signal(signal.SIGBREAK, bye)
        while True:
            time.sleep(0.2)
            try:
                with open(ctl, encoding="utf-8") as f:
                    cmd = f.read().strip()
            except FileNotFoundError:
                continue
            if cmd == "quit":
                return
            if cmd in ("stop", "restart"):
                stop()
            if cmd in ("start", "restart"):
                start()
            os.remove(ctl)
    except KeyboardInterrupt:
        pass
    finally:
        if stop:
            stop()
        try:
            os.remove(pointer)
        except OSError:
            pass
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
