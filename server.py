#!/usr/bin/env python3
"""pawday: a daily plan for two people. One standard-library file: routes, auth, store, validation, CLI.

Serve:  DAY_CONFIG=<config dir> DAY_DATA=<data dir> python3 server.py
Pair:   DAY_CONFIG=<config dir> DAY_DATA=<data dir> python3 server.py pair <user>   (prints a one-time link)

Listens on 127.0.0.1 only; a reverse proxy in front serves HTTPS and the public address.
"""
import datetime
import glob
import hashlib
import json
import os
import re
import secrets
import shutil
import sys
import threading
import time
import traceback
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
CONF_DIR = os.environ.get("DAY_CONFIG", os.path.join(HERE, "config"))
DATA = os.environ.get("DAY_DATA", os.path.join(HERE, "data"))
COPIES = os.path.join(DATA, "copies")
PAIR = os.path.join(DATA, "pair")
DEVICES_FILE = os.path.join(DATA, "devices.json")
FIXED_NOW = os.environ.get("DAY_NOW")  # tests only: a fixed clock in epoch seconds
BODY_SECONDS = float(os.environ.get("DAY_BODY_SECONDS", "60"))  # a whole request body must arrive within this (env: tests)

KEEP_DAILY = 30
KEEP_RESTORE = 10
LINK_LIFE = 15 * 60
MAX_LINKS = 3
MAX_DEVICES = 10
COOKIE_AGE = 34560000  # 400 days, the most browsers keep
# shortcut: one JSON file per person, rewritten whole on every change, at most 20000 days and 10 MB. A busy day is about
# 560 bytes, so the limit arrives after about 50 years of daily use (around 2076); a PATCH already takes ~50 ms at 10 years.
# Split the days into one file per year before then.
MAX_DAYS = 20000
MAX_DOC = 10 * 1024 * 1024
BODY_LIMIT = {"PATCH": 256 * 1024, "PUT": MAX_DOC}  # everything else: 4 KB
MAX_CONNECTIONS = 32  # requests served at once; the service may run 64 tasks
CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
       "font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; "
       "frame-ancestors 'none'")
SECURITY = [("Content-Security-Policy", CSP), ("X-Content-Type-Options", "nosniff"),
            ("Referrer-Policy", "no-referrer"), ("X-Robots-Tag", "noindex, nofollow"),
            ("Cross-Origin-Resource-Policy", "same-origin")]
TYPES = {".html": "text/html; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
         ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
         ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml",
         ".ico": "image/x-icon", ".woff2": "font/woff2"}
STICKER_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
STICKER_FILE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,80}")


def now():
    return float(FIXED_NOW) if FIXED_NOW else time.time()


# ---------- validation: a strict allowlist; the whole document is checked after every change ----------

KEY = re.compile(r"[a-z0-9_-]{1,24}")
JS_NAMES = {"__proto__", "constructor", "prototype"}  # pass the key pattern but are unsafe as JS object keys
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
HHMM = re.compile(r"([01]\d|2[0-3]):[0-5]\d")
URL = re.compile(r"https?://[^\s<>\"'`\x00-\x1f\x7f]+", re.I)
TOKEN = re.compile(r"[A-Za-z0-9_-]{43}")
KINDS = ("tick", "opt", "info", "list", "count", "timed", "dogs")
DEVICE_KINDS = ("phone", "tablet", "laptop", "desktop")


class Bad(ValueError):
    """Rejected input. The message names the field, never the value."""


class Status(Exception):
    def __init__(self, code, why=None, headers=()):
        super().__init__(code)
        self.code, self.why, self.headers = code, why, headers


def need(ok, where):
    if not ok:
        raise Bad(where)


def is_key(v):
    return isinstance(v, str) and KEY.fullmatch(v) is not None and v not in JS_NAMES


def is_int(v, lo, hi):
    return type(v) is int and lo <= v <= hi


def is_flag(v):
    return type(v) in (int, bool) and v in (0, 1)


def is_str(v, most):
    return isinstance(v, str) and len(v) <= most


def is_date(v):
    if not (isinstance(v, str) and DATE.fullmatch(v)):
        return False
    try:
        datetime.date.fromisoformat(v)
        return True
    except ValueError:
        return False


def is_url(v):
    return is_str(v, 300) and URL.fullmatch(v) is not None and bool(urlsplit(v).netloc)


def text(most):
    return lambda v: is_str(v, most)


def num(lo, hi):
    return lambda v: is_int(v, lo, hi)


def obj(spec, required=()):
    return lambda d: (isinstance(d, dict) and all(k in spec and spec[k](v) for k, v in d.items())
                      and all(k in d for k in required))


def kmap(val, most):
    return lambda d: isinstance(d, dict) and len(d) <= most and all(is_key(k) and val(v) for k, v in d.items())


def arr(val, most, unique=False):
    return lambda a: (isinstance(a, list) and len(a) <= most and all(val(x) for x in a)
                      and (not unique or len(set(a)) == len(a)))


def by_date(val):
    return lambda d: isinstance(d, dict) and len(d) <= MAX_DAYS and all(is_date(k) and val(v) for k, v in d.items())


def is_user(v):
    return isinstance(v, str) and v in CONF["users"]


ROW = {"l": text(40), "t": text(12), "kind": lambda v: v in KINDS, "s": text(60),
       "days": arr(num(0, 6), 7, unique=True), "types": arr(is_key, 10, unique=True), "streak": is_flag,
       "goal": num(0, 7), "items": arr(text(40), 30), "n": num(1, 30), "unit": text(16), "min": num(5, 120),
       "note": text(140), "links": arr(is_url, 5), "st": is_key,
       "at": lambda d: isinstance(d, dict) and len(d) <= 31 and all(is_date(k) and text(12)(v) for k, v in d.items()),
       "start": is_date, "end": is_date}
row = obj(ROW, ("l", "kind"))
one = lambda v: is_flag(v) and v == 1  # noqa: E731
lists = kmap(kmap(obj({"l": text(40), "on": is_flag, "o": num(0, 999)}), 60), 50)
DAY = obj({"type": is_key, "ticks": kmap(one, 100), "cnt": kmap(num(0, 99), 100), "lst": lists,
           "skip": kmap(one, 100), "moved": kmap(is_date, 100), "extra": kmap(obj({**ROW, "from": is_date},
                                                                                   ("l", "kind")), 30),
           "mood": num(0, 5), "energy": num(0, 5), "note": text(280),
           "wakeAt": lambda v: isinstance(v, str) and HHMM.fullmatch(v) is not None, "walkMin": num(0, 600),
           "sum": lambda v: arr(num(0, 999), 2)(v) and len(v) == 2})
SHARED_DAY = obj({"ticks": kmap(is_user, 100), "cnt": kmap(num(0, 99), 100), "lst": lists,
                  "paws": kmap(kmap(is_user, 30), 100)})  # outings {outingId: userId}
PREFS = obj({"theme": lambda v: v in ("dark", "light", "koma"), "flen": num(1, 120), "blen": num(1, 60)})
ENTRY = obj({"title": lambda v: is_str(v, 80) and v.strip() != "", "type": lambda v: v in ("book", "project"),
             "date": lambda v: is_date(v) and v >= "2020-01-01", "rating": num(0, 5), "note": text(200)},
            ("title", "type", "date"))
GOALS = lambda d: isinstance(d, dict) and len(d) <= 100 and all(  # noqa: E731
    isinstance(k, str) and re.fullmatch(r"20\d\d", k) and obj({"book": num(1, 99), "project": num(1, 99)})(v)
    for k, v in d.items())
CYCLE = obj({"pause": is_flag, "p": lambda d: isinstance(d, dict) and len(d) <= 600 and all(  # {first day: {e: last day}}
    is_date(k) and obj({"e": is_date})(v) and v.get("e", k) >= k for k, v in d.items())})

MONTH = re.compile(r"20\d\d-(0[1-9]|1[0-2])")
ALBUM = obj({"start": is_date, "wear": kmap(num(0, 99999), 200), "got": kmap(is_date, 1500), "use": kmap(lambda v: v in ("glitter", "holo", "gold", "heart"), 200), "pages": lambda d: isinstance(d, dict) and len(d) <= 1200 and all(  # sticker game
    MONTH.fullmatch(k) and kmap(obj({"s": is_key, "x": num(0, 1000), "y": num(0, 1000), "r": num(-180, 180),
                                     "z": num(40, 260), "o": num(0, 9999)}, ("s", "x", "y")), 40)(v) for k, v in d.items())})


def spec_for(name):
    """(field checks, required fields) for a stored document. The finished log is always accepted (shape-checked): the
    feature `log` only shows its screen, so taking the feature away never locks a document that already holds a log."""
    base = {"v": num(1, 1), "rev": num(0, 2 ** 53), "rows": kmap(row, 50 if name == "shared" else 100)}
    if name == "shared":
        return {**base, "days": by_date(SHARED_DAY)}, ("rows", "days")
    spec = {**base, "order": arr(is_key, 200, unique=True), "prefs": PREFS, "days": by_date(DAY), "log": kmap(ENTRY, 2000),
            "logGoals": GOALS, "cycle": CYCLE, "album": ALBUM}
    return spec, ("rows", "order", "prefs", "days")


def validate(name, doc):
    """Check the whole document; return it encoded, ready to write."""
    spec, required = spec_for(name)
    need(isinstance(doc, dict), "document")
    for k, v in doc.items():
        need(k in spec, k if re.fullmatch(r"[A-Za-z]{1,24}", k) else "key")
        need(spec[k](v), k)
    for k in required:
        need(k in doc, k)
    data = json.dumps(doc, separators=(",", ":")).encode()
    if len(data) > MAX_DOC:
        raise Status(413)
    return data


def parse(raw):
    def reject(_):
        raise ValueError("constant")
    try:
        return json.loads(raw, parse_constant=reject)
    except (ValueError, RecursionError):
        raise Bad("json") from None


# ---------- config ----------

def load_config():
    with open(os.path.join(CONF_DIR, "config.json"), encoding="utf-8") as f:
        c = json.load(f)
    need(isinstance(c, dict), "config")
    need(isinstance(c.get("origin"), str) and re.fullmatch(r"https?://[a-z0-9.-]+(:\d{1,5})?", c["origin"]),
         "origin")
    c.setdefault("base", "")  # empty: the app is the whole origin (its own subdomain); else a path such as /plan
    need(isinstance(c["base"], str) and re.fullmatch(r"(/[a-z0-9-]+)*", c["base"]), "base")
    need(is_int(c.get("port"), 1, 65535), "port")
    need(isinstance(c.get("users"), dict) and 1 <= len(c["users"]) <= 10, "users")
    c.setdefault("sharedStarter", [])
    c["_people"] = {}
    for u, p in c["users"].items():
        # a user id names that person's document and is stored in shared.json (who ticked, who went out): never rename
        # or remove one once there is data
        need(re.fullmatch(r"[a-z0-9]{1,20}", u) and u not in ("shared", "devices"), "user id")
        need(isinstance(p, dict) and is_str(p.get("name"), 30) and p["name"], u + ".name")
        need(p.get("style") in ("sheet", "diary"), u + ".style")
        need(isinstance(p.get("accent"), str) and re.fullmatch(r"#[0-9a-f]{6}", p["accent"]), u + ".accent")
        need(arr(lambda f: f in ("log", "stickers", "cycle"), 3, unique=True)(p.get("features")), u + ".features")
        need(arr(obj({"id": is_key, "label": text(30)}, ("id", "label")), 10)(p.get("dayTypes", [])),
             u + ".dayTypes")
        p.setdefault("stickers", [])
        need(arr(obj({"file": lambda v: isinstance(v, str) and STICKER_FILE.fullmatch(v)
                      and os.path.splitext(v)[1].lower() in STICKER_TYPES,
                      "c": lambda v: isinstance(v, list) and len(v) == 3
                      and all(type(x) in (int, float) for x in v)}, ("file", "c")), 200)(p["stickers"]),
             u + ".stickers")
        c["_people"][u] = p["name"]
    # sticker game: a picture in the folder that nobody lists joins at the end, uncropped
    folder = os.path.join(CONF_DIR, "stickers")
    listed = {s["file"] for p in c["users"].values() for s in p["stickers"]}
    more = [{"file": f, "c": [50, 50, 1]} for f in (sorted(os.listdir(folder)) if os.path.isdir(folder) else [])
            if f not in listed and STICKER_FILE.fullmatch(f) and os.path.splitext(f)[1].lower() in STICKER_TYPES]
    for p in c["users"].values():
        if "stickers" in p["features"]:
            p["stickers"] = (p["stickers"] + more)[:200]
    for where, rows in [("sharedStarter", c["sharedStarter"])] + [(u + ".starterPlan", p.get("starterPlan", []))
                                                                   for u, p in c["users"].items()]:
        need(isinstance(rows, list) and all(isinstance(r, dict) and is_key(r.get("k")) and
                                            row({k: v for k, v in r.items() if k != "k"}) for r in rows)
             and len({r["k"] for r in rows}) == len(rows), where)
    return c


def starter(rows):
    return {r["k"]: {k: v for k, v in r.items() if k != "k"} for r in rows}, [r["k"] for r in rows]


def cookie_name(user):
    # The __Secure- prefix and the Secure flag need HTTPS; a plain-http local test origin cannot use them.
    return ("day-" if LOCAL else "__Secure-day-") + user


def cookie(user, token, age=COOKIE_AGE):
    return (f"{cookie_name(user)}={token}; Path={CONF['base'] or '/'}" + ("" if LOCAL else "; Secure")
            + f"; HttpOnly; SameSite=Strict; Max-Age={age}")


def profile(user):
    p = CONF["users"][user]
    rows, order = starter(p.get("starterPlan", []))
    return {"id": user, "name": p["name"], "style": p["style"], "accent": p["accent"], "features": p["features"],
            "dayTypes": p.get("dayTypes", []), "starter": {"rows": rows, "order": order},
            "stickers": [s["c"] for s in p["stickers"]] if "stickers" in p["features"] else [],
            # a picture is known by its file name, so its place in the config may change
            "stickerIds": [sha(s["file"])[:8] for s in p["stickers"]] if "stickers" in p["features"] else [],
            "people": CONF["_people"]}


# ---------- store: one JSON document per user plus shared.json; every write is atomic ----------

LOCK = threading.Lock()  # one lock for documents, devices and rate limits: two people, tiny traffic
DOCS = {}


def write_atomic(path, data):
    tmp = path + ".tmp"
    with open(tmp, "wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)  # a crash never leaves half a file


def doc_path(name):
    return os.path.join(DATA, name + ".json")


def load(name):
    if name not in DOCS:
        try:
            with open(doc_path(name), encoding="utf-8") as f:
                DOCS[name] = json.load(f)
        except FileNotFoundError:
            rows, order = starter(CONF["sharedStarter"] if name == "shared"
                                  else CONF["users"][name].get("starterPlan", []))
            DOCS[name] = ({"v": 1, "rev": 0, "rows": rows, "days": {}} if name == "shared" else
                          {"v": 1, "rev": 0, "rows": rows, "order": order, "prefs": {}, "days": {}})
    return DOCS[name]


def keep_copy(name, tag, keep):
    path = doc_path(name)
    if not os.path.exists(path):
        return
    os.makedirs(COPIES, exist_ok=True)
    target = os.path.join(COPIES, f"{name}.json.{tag}")
    if not os.path.exists(target):
        shutil.copy2(path, target)
        pattern = "????-??-??" if tag[0].isdigit() else "pre-restore.*"
        for old in sorted(glob.glob(os.path.join(COPIES, f"{name}.json.{pattern}")))[:-keep]:
            os.remove(old)


def save(name, doc, data):
    keep_copy(name, datetime.date.fromtimestamp(now()).isoformat(), KEEP_DAILY)
    write_atomic(doc_path(name), data)
    DOCS[name] = doc


def merge(target, patch):
    """RFC 7396 JSON Merge Patch: objects merge, null deletes, anything else replaces."""
    if not isinstance(patch, dict):
        return patch
    out = dict(target) if isinstance(target, dict) else {}
    for k, v in patch.items():
        if v is None:
            out.pop(k, None)
        else:
            out[k] = merge(out.get(k), v)
    return out


def apply_patch(user, patch):
    need(isinstance(patch, dict) and patch and set(patch) <= {"me", "shared"}, "patch")
    with LOCK:
        ready = []
        for part, name, fields in (("me", user, {"rows", "order", "prefs", "days", "log", "logGoals", "cycle",
                                               "album"}),
                                   ("shared", "shared", {"rows", "days"})):
            if part in patch:
                need(isinstance(patch[part], dict) and set(patch[part]) <= fields, part)
                old = load(name)
                try:
                    doc = merge(old, patch[part])
                except RecursionError:  # nested deeper than any document field
                    raise Bad(part) from None
                doc["rev"] = old["rev"] + 1
                ready.append((name, doc, validate(name, doc)))
        for name, doc, data in ready:  # both parts valid before either is written
            save(name, doc, data)
        return {"me": load(user)["rev"], "shared": load("shared")["rev"]}


def restore(user, doc):
    """Replace the user's own document (never shared.json); the old one is kept as a pre-restore copy."""
    need(isinstance(doc, dict), "document")
    with LOCK:
        doc = {**doc, "rev": load(user)["rev"] + 1}
        doc.setdefault("v", 1)
        data = validate(user, doc)
        keep_copy(user, f"pre-restore.{int(now() * 1000):015d}", KEEP_RESTORE)
        save(user, doc, data)
        return doc["rev"]


# ---------- auth: devices, pairing links, rate limits ----------

DEVICES = {}
HITS = {}


def sha(token):
    return hashlib.sha256(token.encode()).hexdigest()


def save_devices():
    write_atomic(DEVICES_FILE, json.dumps(DEVICES, separators=(",", ":")).encode())


def find_device(user, token):
    if not (isinstance(token, str) and TOKEN.fullmatch(token)):
        return None
    hashed = sha(token)
    return next((i for i, d in DEVICES.items()
                 if d["user"] == user and secrets.compare_digest(d["hash"], hashed)), None)


def hit(key, most, window):
    # shortcut: in-memory counters reset on restart and keep one entry per IP; fine for one small process
    q = HITS.setdefault(key, deque())
    t = now()
    while q and q[0] <= t - window:
        q.popleft()
    if len(q) >= most:
        return False
    q.append(t)
    return True


def links():
    """Live pairing links as (path, record); expired ones are deleted on the way."""
    out = []
    for path in glob.glob(os.path.join(PAIR, "*.json")):
        try:
            with open(path, encoding="utf-8") as f:
                rec = json.load(f)
        except (OSError, ValueError):
            continue
        if rec["exp"] > now():
            out.append((path, rec))
        else:
            try:
                os.remove(path)
            except OSError:
                pass
    return out


def new_link(user):
    token = secrets.token_urlsafe(32)
    os.makedirs(PAIR, exist_ok=True)
    write_atomic(os.path.join(PAIR, sha(token) + ".json"),
                 json.dumps({"user": user, "exp": now() + LINK_LIFE}).encode())
    return f"{CONF['origin']}{CONF['base']}/#p={token}"


def read_link(body):
    """(path, record) of a live link, else a 404 that looks the same for every failure."""
    token = body.get("token") if isinstance(body, dict) else None
    if not (isinstance(token, str) and TOKEN.fullmatch(token)):
        raise Status(404)
    path = os.path.join(PAIR, sha(token) + ".json")
    try:
        with open(path, encoding="utf-8") as f:
            rec = json.load(f)
    except (OSError, ValueError):
        raise Status(404) from None
    if rec["exp"] <= now():
        links()  # sweeps it
        raise Status(404)
    return path, rec


# ---------- HTTP ----------

U = r"api/u/([a-z0-9]{1,20})/"
ROUTES = [(re.compile(rx), methods) for rx, methods in [
    (r"api/me", {"GET": "get_me"}),
    (r"api/pair/peek", {"POST": "peek"}),
    (r"api/pair/claim", {"POST": "claim"}),
    (U + "state", {"GET": "get_state", "PATCH": "patch_state", "PUT": "put_state"}),
    (U + "devices", {"GET": "get_devices"}),
    (U + r"devices/([0-9a-f]{16})", {"DELETE": "drop_device"}),
    (U + "pair", {"POST": "make_link"}),
    (U + "pair/cancel", {"POST": "cancel_links"}),
    (U + r"stickers/(\d{1,4})", {"GET": "sticker"}),
]]
ERRORS = {400: "bad request", 401: "not signed in", 403: "forbidden", 404: "not found", 405: "method not allowed",
          408: "too slow", 409: "conflict", 411: "length required", 413: "too large", 429: "too many tries",
          500: "server error"}


def static_files():
    """Map of URL path -> (bytes, type, ETag), built once; requests never become file paths."""
    files, root = {}, os.path.join(HERE, "static")
    for folder, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if not d.startswith(".")]
        for n in names:
            ext = os.path.splitext(n)[1]
            if n.startswith(".") or ext not in TYPES:
                continue
            path = os.path.join(folder, n)
            with open(path, "rb") as f:
                data = f.read()
            url = "static/" + os.path.relpath(path, root).replace(os.sep, "/")
            files[url] = (data, TYPES[ext], '"' + hashlib.sha256(data).hexdigest()[:20] + '"')
    if "static/index.html" in files:
        files[""] = files["static/index.html"]
    return files


class Handler(BaseHTTPRequestHandler):
    server_version = "day"  # no Python version in the Server header
    timeout = 15  # seconds per socket read; a slow client cannot hold a thread

    def do_GET(self):
        self.dispatch()

    do_HEAD = do_POST = do_PUT = do_PATCH = do_DELETE = do_GET

    def log_request(self, code="-", size="-"):
        pass  # errors only: no access log

    def log_message(self, fmt, *args):  # strings replaced: never log request lines, bodies or headers
        sys.stderr.write(fmt % tuple(a if isinstance(a, int) else "-" for a in args) + "\n")

    def version_string(self):
        return self.server_version

    def send(self, code, body=b"", ctype=None, cache="no-store", headers=()):
        self.send_response(code)
        for k, v in [*SECURITY, ("Cache-Control", cache), *headers, *self.out]:
            self.send_header(k, v)
        if code not in (204, 304):
            self.send_header("Content-Type", ctype or "application/json")
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD" and code not in (204, 304):
            self.wfile.write(body)

    def send_error(self, code, message=None, explain=None):  # malformed requests get the same headers, no HTML
        self.out, self.close_connection = [], True
        self.reply({"error": ERRORS.get(code, "error")}, code)

    def reply(self, value, code=200):
        self.send(code, json.dumps(value, separators=(",", ":")).encode())

    def dispatch(self):
        self.out = []
        try:
            self.route()
        except Status as e:
            self.send(e.code, json.dumps({"error": e.why or ERRORS[e.code]}, separators=(",", ":")).encode(),
                      headers=e.headers)
        except Bad as e:
            self.reply({"error": f"bad {e}"}, 400)
        except Exception as e:  # log the code path only: messages may hold request data
            sys.stderr.write("".join(traceback.format_tb(e.__traceback__)) + type(e).__name__ + "\n")
            self.reply({"error": ERRORS[500]}, 500)

    def route(self):
        method, base = self.command, CONF["base"]
        path = self.path.split("?", 1)[0]
        if base and path == base:
            return self.send(308, headers=[("Location", base + "/")])
        if not path.startswith(base + "/"):
            raise Status(404)
        rest = path[len(base) + 1:]
        if not rest.startswith("api/"):
            if rest not in FILES:
                raise Status(404)
            if method not in ("GET", "HEAD"):
                raise Status(405, headers=[("Allow", "GET, HEAD")])
            data, ctype, etag = FILES[rest]
            if self.headers.get("If-None-Match") == etag:
                return self.send(304, cache="no-cache", headers=[("ETag", etag)])
            return self.send(200, data, ctype, "no-cache", [("ETag", etag)])
        for rx, methods in ROUTES:
            found = rx.fullmatch(rest)
            if found:
                break
        else:
            raise Status(404)
        if method not in methods:
            raise Status(405, headers=[("Allow", ", ".join(methods))])
        # origin and cookie first: a request that will be refused never gets its body read
        if method != "GET" and not self.same_origin():
            raise Status(403)
        args = found.groups()
        if args:
            self.device = self.auth(args[0])
        raw = self.read_body(BODY_LIMIT.get(method, 4096)) if method != "GET" else b""
        return getattr(self, methods[method])(raw, *args)

    def read_body(self, limit):
        if "Transfer-Encoding" in self.headers:
            raise Status(411)
        size = self.headers.get("Content-Length", "0")
        if not re.fullmatch(r"\d{1,9}", size):
            raise Status(400)
        if int(size) > limit:
            raise Status(413)
        # one deadline for the whole body, not per read, so a client that trickles bytes cannot hold a thread for long
        n, data, end = int(size), bytearray(), time.monotonic() + BODY_SECONDS
        try:
            while len(data) < n:
                left = end - time.monotonic()
                if left <= 0:
                    raise Status(408)
                self.connection.settimeout(left)
                try:
                    chunk = self.rfile.read1(n - len(data))
                except OSError:
                    raise Status(408) from None
                if not chunk:
                    raise Status(400)
                data += chunk
        finally:
            self.connection.settimeout(self.timeout)
        return bytes(data)

    def same_origin(self):
        ctype = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        return (self.headers.get("Origin") == CONF["origin"] and ctype == "application/json"
                and self.headers.get("Sec-Fetch-Site") in (None, "same-origin"))

    def client_ip(self):
        peer = self.client_address[0]
        forwarded = self.headers.get("X-Forwarded-For")
        if peer in ("127.0.0.1", "::1") and forwarded:  # the proxy appends the real client last
            return forwarded.split(",")[-1].strip()[:64]
        return peer

    def cookie(self, name):
        for part in ";".join(self.headers.get_all("Cookie") or []).split(";"):
            k, _, v = part.strip().partition("=")
            if k == name:
                return v
        return None

    def auth(self, user):
        token = self.cookie(cookie_name(user)) if user in CONF["users"] else None
        with LOCK:
            device = find_device(user, token)
            if not device:
                raise Status(401)
            d = DEVICES[device]
            if now() - d["seen"] > 3600:  # renew the cookie and the "last seen" mark at most hourly
                d["seen"] = int(now())
                save_devices()
                self.out.append(("Set-Cookie", cookie(user, token)))
        return device

    # ----- routes -----

    def get_me(self, raw):
        with LOCK:
            mine = [u for u in CONF["users"] if find_device(u, self.cookie(cookie_name(u)))]
        self.reply([profile(u) for u in mine])

    def limit_pairing(self):
        with LOCK:
            ok = hit(("ip", self.client_ip()), 10, 15 * 60)  # per IP only: a global count would let a few IPs block pairing
        if not ok:
            raise Status(429)

    def peek(self, raw):
        self.limit_pairing()
        _, rec = read_link(parse(raw))
        self.reply({"name": CONF["users"][rec["user"]]["name"], "left": int(rec["exp"] - now())})

    def claim(self, raw):
        self.limit_pairing()
        body = parse(raw)
        need(isinstance(body, dict) and set(body) <= {"token", "name", "kind"}, "body")
        need(is_str(body.get("name"), 30) and body["name"].strip(), "name")
        need(body.get("kind") in DEVICE_KINDS, "kind")
        with LOCK:
            path, rec = read_link(body)
            user = rec["user"]
            if sum(d["user"] == user for d in DEVICES.values()) >= MAX_DEVICES:
                raise Status(409, "device limit reached: remove one first")
            try:
                os.rename(path, path + ".claimed")  # single use: only one claim can win the rename
            except OSError:
                raise Status(404) from None
            os.remove(path + ".claimed")
            token = secrets.token_urlsafe(32)
            DEVICES[secrets.token_hex(8)] = {"user": user, "name": body["name"].strip(), "kind": body["kind"],
                                             "hash": sha(token), "paired": int(now()), "seen": int(now())}
            save_devices()
        self.out.append(("Set-Cookie", cookie(user, token)))
        self.reply({"user": user})

    def get_state(self, raw, user):
        query = parse_qs(urlsplit(self.path).query)

        def rev(k):
            v = query.get(k, [""])[0]
            return int(v) if re.fullmatch(r"\d{1,15}", v) else -1
        with LOCK:
            me, shared = load(user), load("shared")
        if me["rev"] == rev("me") and shared["rev"] == rev("sh"):
            return self.send(204)
        self.reply({"me": me, "shared": shared})

    def patch_state(self, raw, user):
        self.reply(apply_patch(user, parse(raw)))

    def put_state(self, raw, user):
        self.reply({"me": restore(user, parse(raw))})

    def get_devices(self, raw, user):
        with LOCK:
            mine = [{"id": i, "name": d["name"], "kind": d["kind"], "paired": d["paired"], "seen": d["seen"],
                     "me": i == self.device} for i, d in DEVICES.items() if d["user"] == user]
        self.reply(mine)

    def drop_device(self, raw, user, device):
        with LOCK:
            if DEVICES.get(device, {}).get("user") != user:
                raise Status(404)
            del DEVICES[device]
            save_devices()
        if device == self.device:
            self.out.append(("Set-Cookie", cookie(user, "", 0)))
        self.send(204)

    def make_link(self, raw, user):
        with LOCK:
            if not hit(("link", user), 10, 3600):
                raise Status(429)
            if sum(rec["user"] == user for _, rec in links()) >= MAX_LINKS:
                raise Status(409, "three links are open: cancel one first")
            link = new_link(user)
        self.reply({"link": link, "left": LINK_LIFE})

    def cancel_links(self, raw, user):
        with LOCK:
            for path, rec in links():
                if rec["user"] == user:
                    os.remove(path)
        self.send(204)

    def sticker(self, raw, user, n):
        p = CONF["users"][user]
        if "stickers" not in p["features"] or int(n) >= len(p["stickers"]):
            raise Status(404)
        name = p["stickers"][int(n)]["file"]  # checked against a strict pattern when the config loaded
        try:
            with open(os.path.join(CONF_DIR, "stickers", name), "rb") as f:
                data = f.read()
        except OSError:
            raise Status(404) from None
        self.send(200, data, STICKER_TYPES[os.path.splitext(name)[1].lower()], "private, max-age=86400")


class Server(ThreadingHTTPServer):
    """A thread per request, at most MAX_CONNECTIONS at once; past that a new connection is closed at once."""
    daemon_threads = True
    slots = threading.BoundedSemaphore(MAX_CONNECTIONS)

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()


def main():
    global CONF, LOCAL, FILES, DEVICES
    try:
        CONF = load_config()
    except (OSError, ValueError) as e:
        sys.exit(f"config: {e}")
    LOCAL = re.fullmatch(r"http://(127\.0\.0\.1|localhost)(:\d+)?", CONF["origin"]) is not None
    os.makedirs(DATA, exist_ok=True)
    if sys.argv[1:2] == ["pair"]:
        if len(sys.argv) != 3 or sys.argv[2] not in CONF["users"]:
            sys.exit("usage: server.py pair <user>   (users: " + ", ".join(CONF["users"]) + ")")
        print(new_link(sys.argv[2]))
        return
    try:
        with open(DEVICES_FILE, encoding="utf-8") as f:
            DEVICES = json.load(f)
    except FileNotFoundError:
        DEVICES = {}
    FILES = static_files()
    Server(("127.0.0.1", CONF["port"]), Handler).serve_forever()


if __name__ == "__main__":
    main()
