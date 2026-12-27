#!/usr/bin/env python3
"""Server tests: python tests/test_server.py  (ends with OK).

Each test class starts server.py as a subprocess on a free port, against temporary copies of
config.example/ (config, a fixture sticker) and an empty data folder. Nothing outside the temp folder is touched.
"""
import datetime
import glob
import hashlib
import http.client
import json
import os
import select
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "/plan"
PNG = b"\x89PNG\r\n\x1a\nfixture"
CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
       "font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; "
       "frame-ancestors 'none'")
SECURITY = {"content-security-policy": CSP, "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
            "x-robots-tag": "noindex, nofollow", "cross-origin-resource-policy": "same-origin"}
STATIC = {"index.html": b"<!doctype html><title>fixture</title>", "app.mjs": b"export const x = 1;\n",
          "fonts/a.woff2": b"wOF2fixture", ".hidden.mjs": b"hidden", "notes.txt": b"not served"}


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Resp:
    def __init__(self, status, headers, body):
        self.status, self.headers, self.body = status, headers, body

    def json(self):
        return json.loads(self.body)


class Server:
    """A throwaway copy of the app: <tmp>/app (server.py + fixture static), <tmp>/config, <tmp>/data."""
    ips = 0

    def __init__(self, origin=None, now=None, base=BASE):
        self.home = tempfile.mkdtemp(prefix="pawday-test-")
        self.app, self.conf, self.data = (os.path.join(self.home, d) for d in ("app", "config", "data"))
        for name, body in STATIC.items():
            path = os.path.join(self.app, "static", name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as f:
                f.write(body)
        shutil.copy(os.path.join(REPO, "server.py"), self.app)
        os.makedirs(os.path.join(self.conf, "stickers"))
        with open(os.path.join(self.conf, "stickers", "a.png"), "wb") as f:
            f.write(PNG)
        with open(os.path.join(REPO, "config.example", "config.json"), encoding="utf-8") as f:
            conf = json.load(f)
        self.port = free_port()
        self.origin = origin or f"http://127.0.0.1:{self.port}"
        conf.update(port=self.port, origin=self.origin, base=base)
        conf["users"]["jill"]["stickers"] = [{"file": "a.png", "c": [50, 40, 1.5]},
                                            {"file": "missing.png", "c": [0, 0, 1]}]
        with open(os.path.join(self.conf, "config.json"), "w", encoding="utf-8") as f:
            json.dump(conf, f)
        self.local = origin is None
        self.start(now)

    def env(self, now=None):
        env = dict(os.environ, DAY_CONFIG=self.conf, DAY_DATA=self.data)
        env.pop("DAY_NOW", None)
        if now is not None:
            env["DAY_NOW"] = str(now)
        return env

    def start(self, now=None):
        self.log = open(os.path.join(self.home, "stderr.log"), "ab")
        self.proc = subprocess.Popen([sys.executable, os.path.join(self.app, "server.py")], env=self.env(now),
                                     stdout=subprocess.DEVNULL, stderr=self.log)
        for _ in range(100):
            try:
                socket.create_connection(("127.0.0.1", self.port), timeout=0.2).close()
                return
            except OSError:
                time.sleep(0.05)
        raise RuntimeError("server did not start: " + self.stderr())

    def stop(self):
        self.proc.terminate()
        self.proc.wait()
        self.log.close()

    def close(self):
        self.stop()
        shutil.rmtree(self.home, ignore_errors=True)

    def stderr(self):
        with open(os.path.join(self.home, "stderr.log"), encoding="utf-8", errors="replace") as f:
            return f.read()

    def req(self, method, path, body=None, cookie=None, headers=None, csrf=True):
        h = {}
        if csrf and method not in ("GET", "HEAD"):
            h.update({"Origin": self.origin, "Content-Type": "application/json"})
        if cookie:
            h["Cookie"] = cookie
        for k, v in (headers or {}).items():
            if v is None:
                h.pop(k, None)
            else:
                h[k] = v
        if body is not None and not isinstance(body, bytes):
            body = json.dumps(body).encode()
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            conn.request(method, path, body=body, headers=h)
            r = conn.getresponse()
            return Resp(r.status, {k.lower(): v for k, v in r.getheaders()}, r.read())
        finally:
            conn.close()

    def headers_only(self, method, path, headers):
        """Send headers without a body, so a refused large upload does not reset the connection."""
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            conn.putrequest(method, path)
            for k, v in headers.items():
                conn.putheader(k, v)
            conn.endheaders()
            r = conn.getresponse()
            return Resp(r.status, {k.lower(): v for k, v in r.getheaders()}, r.read())
        finally:
            conn.close()

    def cli(self, *args, now=None):
        return subprocess.run([sys.executable, os.path.join(self.app, "server.py"), *args], env=self.env(now),
                              capture_output=True, text=True, timeout=30)

    def link(self, user, now=None):
        out = self.cli("pair", user, now=now)
        assert out.returncode == 0, out.stderr
        return out.stdout.strip(), out.stdout.strip().rsplit("#p=", 1)[1]

    @classmethod
    def new_ip(cls):
        cls.ips += 1
        return f"198.51.100.{cls.ips % 250 + 1}" if cls.ips < 250 else f"203.0.113.{cls.ips % 250 + 1}"

    def claim(self, token, name="phone", kind="phone", ip=None, **extra):
        return self.req("POST", BASE + "/api/pair/claim", {"token": token, "name": name, "kind": kind, **extra},
                        headers={"X-Forwarded-For": ip or self.new_ip()})

    def peek(self, token, ip=None):
        return self.req("POST", BASE + "/api/pair/peek", {"token": token},
                        headers={"X-Forwarded-For": ip or self.new_ip()})

    def pair(self, user, name="phone"):
        """Pair a new device; returns its Cookie header value."""
        r = self.claim(self.link(user)[1], name)
        assert r.status == 200, r.body
        return r.headers["set-cookie"].split(";")[0]


def state_url(user):
    return f"{BASE}/api/u/{user}/state"


def today():
    return datetime.date.today().isoformat()


class ServerCase(unittest.TestCase):
    origin = None

    @classmethod
    def setUpClass(cls):
        cls.s = Server(cls.origin)

    @classmethod
    def tearDownClass(cls):
        cls.s.close()


class Store(ServerCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.c = {"leon": cls.s.pair("leon"), "jill": cls.s.pair("jill")}

    def patch(self, body, who="leon"):
        return self.s.req("PATCH", state_url(who), body, cookie=self.c[who])

    def state(self, who="leon"):
        r = self.s.req("GET", state_url(who), cookie=self.c[who])
        self.assertEqual(r.status, 200)
        return r.json()

    def bad(self, body, who="leon", code=400):
        before = self.state(who)
        r = self.patch(body, who)
        self.assertEqual(r.status, code, (body, r.body))
        self.assertEqual(self.state(who), before, "a refused patch changes nothing")
        return r

    def test_s01_fresh_documents_come_from_the_starter_plan(self):
        """S1: a new user's first GET returns rev 0 with the starter rows in order, plus the shared starter."""
        doc = self.state("jill")
        self.assertEqual(doc["me"]["rev"], 0)
        self.assertEqual(doc["me"]["order"], ["wake", "walk", "water", "shop", "read", "bed"])
        self.assertEqual(doc["me"]["rows"]["read"], {"t": "21:00", "l": "Read", "kind": "timed", "st": "star",
                                                     "min": 20, "goal": 5})
        self.assertEqual(list(doc["shared"]["rows"]), ["dogs"])
        self.assertNotIn("k", doc["me"]["rows"]["wake"])

    def test_s02_merge_patch_merges_nested_objects(self):
        """S2: a merge patch adds nested values and keeps everything it does not name; rev goes up by one."""
        before = self.state()
        r = self.patch({"me": {"days": {"2026-12-01": {"ticks": {"wake": 1}, "note": "first"}}}})
        self.assertEqual(r.status, 200, r.body)
        self.assertEqual(r.json(), {"me": before["me"]["rev"] + 1, "shared": before["shared"]["rev"]})
        self.patch({"me": {"days": {"2026-12-01": {"ticks": {"bed": 1}}}}})
        day = self.state()["me"]["days"]["2026-12-01"]
        self.assertEqual(day, {"ticks": {"wake": 1, "bed": 1}, "note": "first"})
        self.assertEqual(self.state()["me"]["rows"], before["me"]["rows"])

    def test_s03_null_deletes(self):
        """S3: null in a patch deletes the key (RFC 7396), including whole rows."""
        self.patch({"me": {"days": {"2026-12-02": {"ticks": {"wake": 1, "bed": 1}}}}})
        self.patch({"me": {"days": {"2026-12-02": {"ticks": {"wake": None}}}, "rows": {"water": None}}})
        doc = self.state()["me"]
        self.assertEqual(doc["days"]["2026-12-02"]["ticks"], {"bed": 1})
        self.assertNotIn("water", doc["rows"])
        self.assertEqual(self.patch({"me": {"rows": None}}).status, 400, "rows are required")

    def test_s04_poll_returns_204_when_nothing_changed(self):
        """S4: GET state?me=<rev>&sh=<rev> is 204 when both revs match, 200 with both documents otherwise."""
        doc = self.state()
        url = f"{state_url('leon')}?me={doc['me']['rev']}&sh={doc['shared']['rev']}"
        r = self.s.req("GET", url, cookie=self.c["leon"])
        self.assertEqual((r.status, r.body), (204, b""))
        self.patch({"shared": {"days": {"2026-12-03": {"cnt": {"dogs": 1}}}}}, who="jill")
        r = self.s.req("GET", url, cookie=self.c["leon"])
        self.assertEqual(r.status, 200)
        self.assertEqual(set(r.json()), {"me", "shared"})
        self.assertEqual(self.s.req("GET", state_url("leon") + "?me=x&sh=-1", cookie=self.c["leon"]).status, 200)

    def test_s05_writes_are_atomic_and_persist(self):
        """S5: the file on disk equals the served document, no .tmp is left, and a restart keeps the data."""
        self.patch({"me": {"prefs": {"theme": "light"}}})
        served = self.state()["me"]
        with open(os.path.join(self.s.data, "leon.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f), served)
        self.assertEqual(glob.glob(os.path.join(self.s.data, "**", "*.tmp"), recursive=True), [])
        self.s.stop()
        self.s.start()
        self.assertEqual(self.state()["me"], served)

    def test_s06_daily_copies_keep_thirty(self):
        """S6: the first write of a day copies the old file to copies/; only the newest 30 daily copies stay."""
        self.patch({"me": {"prefs": {"flen": 25}}})
        copies = os.path.join(self.s.data, "copies")
        os.makedirs(copies, exist_ok=True)
        for p in glob.glob(os.path.join(copies, "leon.json.*")):
            os.remove(p)
        for i in range(35):
            with open(os.path.join(copies, f"leon.json.2001-01-{i + 1:02d}" if i < 31 else
                                   f"leon.json.2001-02-{i - 30:02d}"), "w") as f:
                f.write("{}")
        self.patch({"me": {"prefs": {"flen": 30}}})
        kept = sorted(os.path.basename(p) for p in glob.glob(os.path.join(copies, "leon.json.????-??-??")))
        self.assertEqual(len(kept), 30)
        self.assertEqual(kept[-1], "leon.json." + today())
        self.assertEqual(kept[0], "leon.json.2001-01-07")
        with open(os.path.join(copies, "leon.json." + today()), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["prefs"]["flen"], 25, "the copy holds the state before the write")

    def test_s07_field_limits(self):
        """S7: every field limit from the data model is enforced; a refused patch changes nothing."""
        long = {"l": "x" * 41, "t": "x" * 13, "s": "x" * 61, "unit": "x" * 17, "note": "x" * 141}
        for field, value in long.items():
            self.bad({"me": {"rows": {"r1": {"l": "ok", "kind": "tick", field: value}}}})
        for field, value in {"goal": 8, "n": 31, "min": 4, "streak": 2, "days": [7], "items": ["i"] * 31,
                             "links": ["https://example.com"] * 6, "kind": "script",
                             "types": ["Office"], "st": "Sun"}.items():
            self.bad({"me": {"rows": {"r1": {"l": "ok", "kind": "tick", field: value}}}})
        self.bad({"me": {"rows": {"r1": {"l": "ok", "kind": "tick", "days": [1, 1]}}}})
        self.bad({"me": {"rows": {"r1": {"l": "ok", "kind": "tick", "goal": True}}}})
        self.bad({"me": {"rows": {"r1": {"l": "ok", "kind": "tick", "goal": 2.0}}}})
        self.bad({"me": {"rows": {"r1": {"kind": "tick"}}}})
        day = "2026-12-04"
        for value in [{"note": "x" * 281}, {"mood": 6}, {"energy": -1}, {"wakeAt": "24:00"}, {"wakeAt": "7:00"},
                      {"walkMin": 601}, {"sum": [1]}, {"sum": [1, 2, 3]}, {"ticks": {"wake": 2}},
                      {"cnt": {"water": 100}}, {"lst": {"shop": {"i1": {"l": "x" * 41}}}},
                      {"lst": {"shop": {"i1": {"on": 2}}}}, {"extra": {"e1": {"l": "x", "kind": "tick", "from": "Tue"}}},
                      {"type": "Office day"}]:
            self.bad({"me": {"days": {day: value}}})
        self.bad({"me": {"rows": {f"r{i}": {"l": "x", "kind": "tick"} for i in range(101)}}})
        self.bad({"me": {"prefs": {"flen": 0}}})

    def test_s08_unknown_keys(self):
        """S8: an unknown key at any level is refused (top, patch part, row, day, list item, prefs)."""
        self.bad({"me": {"rows": {"r1": {"l": "ok", "kind": "tick", "html": "<b>"}}}})
        self.bad({"me": {"days": {"2026-12-05": {"evil": 1}}}})
        self.bad({"me": {"days": {"2026-12-05": {"lst": {"shop": {"i1": {"l": "a", "x": 1}}}}}}})
        self.bad({"me": {"prefs": {"font": "x"}}})
        self.bad({"me": {"extra": {}}})
        self.bad({"other": {}})
        self.assertEqual(self.bad({"me": {"rev": 99}}).json(), {"error": "bad me"})
        self.bad({"me": {"v": 2}})
        self.bad({"shared": {"order": []}})

    def test_s09_bad_dates(self):
        """S9: day keys, moved targets and extra 'from' must be real YYYY-MM-DD dates."""
        for key in ("2026-13-01", "2026-02-30", "26-01-01", "2026-1-1", "today", "2026-01-01x"):
            self.bad({"me": {"days": {key: {"note": "x"}}}})
        self.bad({"me": {"days": {"2026-12-06": {"moved": {"wake": "2026-02-31"}}}}})
        self.bad({"shared": {"days": {"2026-99-01": {}}}})
        ok = {"moved": {"wake": "2026-12-07"}, "extra": {"e1": {"l": "Post", "kind": "tick", "from": "2026-12-05"}}}
        self.assertEqual(self.patch({"me": {"days": {"2026-12-06": ok}}}).status, 200)

    def test_s10_row_keys_are_checked(self):
        """S10: row, item and log keys must match ^[a-z0-9_-]{1,24}$ and must not be JS prototype names."""
        for key in ("Bad", "a b", "x" * 25, "", "__proto__", "constructor", "prototype", "<script>"):
            self.bad({"me": {"rows": {key: {"l": "x", "kind": "tick"}}}})
        self.bad({"me": {"order": ["wake", "wake"]}})
        self.bad({"me": {"order": ["__proto__"]}})
        self.bad({"me": {"days": {"2026-12-08": {"lst": {"shop": {"__proto__": {"l": "x"}}}}}}})
        self.bad({"me": {"log": {"__proto__": {"title": "x", "type": "book", "date": "2026-01-01"}}}}, who="jill")

    def test_s11_links_must_be_http(self):
        """S11: links are http(s) URLs without spaces or quotes, at most 300 characters."""
        for url in ("javascript:alert(1)", "data:text/html,x", "//example.com", "https://", "http://a b.com",
                    'https://x.com/"onload', "https://x.com/" + "a" * 290, "ftp://x.com"):
            self.bad({"me": {"rows": {"r2": {"l": "x", "kind": "tick", "links": [url]}}}})
        r = self.patch({"me": {"rows": {"r2": {"l": "x", "kind": "tick", "links": ["https://example.com/a?b=1"]}}}})
        self.assertEqual(r.status, 200)

    def test_s11b_dated_times(self):
        """S11b: a row's dated times map real dates to text of at most 12 characters, 31 dates at most."""
        for at in ({"2026-02-30": "8:00"}, {"soon": "8:00"}, {"2026-12-23": 8}, {"2026-12-23": "x" * 13}, "8:15",
                   {f"2027-01-{d:02d}": "6:00" for d in range(1, 32)} | {"2027-02-01": "6:00"}):
            self.bad({"me": {"rows": {"r3": {"l": "x", "kind": "tick", "at": at}}}})
        r = self.patch({"me": {"rows": {"r3": {"l": "x", "kind": "tick", "t": "6:00", "at": {"2026-12-23": "8:15"}}}}})
        self.assertEqual(r.status, 200)
        for bad in ("2027-02-30", "soon", 20270104, ""):
            self.bad({"me": {"rows": {"r4": {"l": "x", "kind": "tick", "start": bad}}}})
            self.bad({"me": {"rows": {"r4": {"l": "x", "kind": "tick", "end": bad}}}})
        r = self.patch({"me": {"rows": {"r4": {"l": "x", "kind": "tick", "start": "2027-01-04", "end": "2027-02-01"}}}})
        self.assertEqual(r.status, 200)

    def test_s12_bad_bodies(self):
        """S12: non-JSON, NaN, deep nesting, a non-object and an over-256 KB PATCH are refused."""
        for body in (b"not json", b'{"me":{"prefs":{"flen":NaN}}}', b"[" * 100000 + b"]" * 100000, b"[]",
                     b'"me"', b"{}", b"\xff\xfe"):
            self.bad(body)
        r = self.s.headers_only("PATCH", state_url("leon"), {
            "Origin": self.s.origin, "Content-Type": "application/json", "Cookie": self.c["leon"],
            "Content-Length": str(256 * 1024 + 1)})
        self.assertEqual(r.status, 413)
        big = {"me": {"days": {"2026-12-09": {"note": "x" * 280}}}}
        self.assertEqual(self.patch(big).status, 200, "a normal patch well under the limit passes")

    def test_s13_me_and_shared_are_applied_together(self):
        """S13: a patch with a valid part and an invalid part changes neither document."""
        before = self.state()
        r = self.patch({"me": {"prefs": {"theme": "dark"}}, "shared": {"days": {"2026-12-10": {"ticks": {"dogs": "zed"}}}}})
        self.assertEqual(r.status, 400)
        self.assertEqual(self.state(), before)
        r = self.patch({"me": {"rows": {"dogs": None}},
                        "shared": {"rows": {"pills": {"l": "Pills", "kind": "tick"}},
                                   "days": {"2026-12-10": {"ticks": {"pills": "leon"}, "paws": {"dogs": {"o1": "leon", "o2": "jill"}}}}}})
        self.assertEqual(r.status, 200, r.body)
        self.assertEqual(r.json(), {"me": before["me"]["rev"] + 1, "shared": before["shared"]["rev"] + 1})
        self.bad({"shared": {"days": {"2026-12-10": {"paws": {"dogs": {"o1": "zed"}}}}}})
        self.bad({"shared": {"days": {"2026-12-10": {"paws": {"dogs": ["leon"]}}}}})
        self.bad({"shared": {"days": {"2026-12-10": {"mood": 3}}}})

    def test_s14_log_accepted_for_every_user(self):
        """S14: the finished log and its goals are accepted for every user (the feature only shows the screen), and
        shape-checked; a document keeps working after the feature is taken away."""
        entry = {"title": "A Book", "type": "book", "date": "2026-11-28", "rating": 5, "note": "Loved it."}
        r = self.patch({"me": {"log": {"e1": entry}, "logGoals": {"2026": {"book": 12, "project": 4}}}}, who="jill")
        self.assertEqual(r.status, 200, r.body)
        self.assertEqual(self.state("jill")["me"]["log"]["e1"], entry)
        self.assertEqual(self.patch({"me": {"log": {"e1": entry}, "logGoals": {"2026": {"book": 12}}}}).status, 200)
        self.assertEqual(self.bad({"me": {"log": {"e2": {**entry, "type": "film"}}}}).json(), {"error": "bad log"})
        self.assertEqual(self.bad({"me": {"logGoals": {"1999": {"book": 12}}}}).json(), {"error": "bad logGoals"})

    def test_s53_cycle_shape_and_privacy(self):
        """S53: period dates are checked (real dates, last day not before the first) and only reach their owner."""
        good = {"p": {"2026-11-20": {"e": "2026-11-24"}, "2026-12-18": {}}, "pause": 1}
        self.assertEqual(self.patch({"me": {"cycle": good}}, who="jill").status, 200)
        self.assertEqual(self.state("jill")["me"]["cycle"], good)
        self.assertNotIn("2026-11-20", json.dumps(self.state("leon")))
        for p in ({"2026-13-01": {}}, {"2026-11-20": {"e": "2026-11-19"}}, {"x": {}}, {"2026-10-20": {"n": "a"}}, {"2026-10-20": 5}):
            self.assertEqual(self.bad({"me": {"cycle": {"p": p}}}, who="jill").json(), {"error": "bad cycle"})
        self.assertEqual(self.patch({"me": {"cycle": {"p": {"2026-11-20": None}}}}, who="jill").status, 200)
        self.assertEqual(list(self.state("jill")["me"]["cycle"]["p"]), ["2026-12-18"])

    def test_s54_sticker_album_shape(self):
        """S54: the sticker album takes earned dates and month pages of placed stickers, nothing else."""
        item = {"s": "mochi-happy", "x": 500, "y": 200, "r": -12, "z": 120, "o": 1}
        good = {"start": "2026-12-01", "wear": {"p-abcdef00": 7}, "got": {"tofu-happy": "2026-12-01"}, "use": {"p-abcdef00": "gold"}, "pages": {"2026-12": {"a1": item}}}
        self.assertEqual(self.patch({"me": {"album": good}}, who="jill").status, 200)
        self.assertEqual(self.state("jill")["me"]["album"], good)
        for album in ({"got": {"x": "soon"}}, {"start": 5}, {"wear": {"x": -1}}, {"use": {"x": "red"}}, {"pages": {"2026-13": {}}}, {"pages": {"2026-12": {"b": {**item, "x": 1001}}}},
                      {"pages": {"2026-12": {"b": {**item, "url": "x"}}}}, {"pages": {"2026-12": {"b": {"s": "a"}}}},
                      {"pages": {"2026-12": {f"k{i}": item for i in range(41)}}}, {"more": 1}):
            self.assertEqual(self.bad({"me": {"album": album}}, who="jill").json(), {"error": "bad album"})

    def test_s47_deep_nesting_is_400(self):
        """S47: a patch nested far deeper than any field is refused with 400, not a server error."""
        deep = b'{"me":{"days":{"2026-12-10":' + b'{"a":' * 3000 + b"1" + b"}" * 3000 + b"}}}"
        self.assertEqual(self.bad(deep).status, 400)
        self.assertNotIn("RecursionError", self.s.stderr())

    def test_s15_log_entry_limits(self):
        """S15: log entries: title 1-80, type book|project, date from 2020, rating 0-5, note <= 200; goals 1-99."""
        ok = {"title": "T", "type": "project", "date": "2020-01-01", "rating": 0}
        self.assertEqual(self.patch({"me": {"log": {"e2": ok}}}, who="jill").status, 200)
        for change in ({"title": "x" * 81}, {"title": "  "}, {"type": "movie"}, {"date": "2019-12-31"},
                       {"date": "2026-02-30"}, {"rating": 6}, {"note": "x" * 201}, {"extra": 1}):
            self.bad({"me": {"log": {"e3": {**ok, **change}}}}, who="jill")
        self.bad({"me": {"log": {"e3": {"title": "T", "type": "book"}}}}, who="jill")
        for goals in ({"2026": {"book": 0}}, {"2026": {"book": 100}}, {"1999": {"book": 1}}, {"2026": {"films": 2}}):
            self.bad({"me": {"logGoals": goals}}, who="jill")

    def test_s16_types_filter_and_theme_for_every_user(self):
        """S16: rows take a per-row day-type filter and prefs.theme works for both styles."""
        for who in ("leon", "jill"):
            r = self.patch({"me": {"rows": {"lunch": {"l": "Pack lunch", "kind": "tick", "types": ["office"]}},
                                   "prefs": {"theme": "dark"}, "days": {"2026-12-11": {"type": "office"}}}}, who)
            self.assertEqual(r.status, 200, r.body)
            self.assertEqual(self.state(who)["me"]["prefs"]["theme"], "dark")
            self.patch({"me": {"prefs": {"theme": "koma"}}}, who)
            self.bad({"me": {"prefs": {"theme": "blue"}}}, who)


class Auth(ServerCase):
    def test_s17_cli_prints_a_one_time_link(self):
        """S17: `server.py pair <user>` prints <origin><base>/#p=<43 chars>; only the token's SHA-256 is on disk."""
        link, token = self.s.link("leon")
        self.assertRegex(link, r"^http://127\.0\.0\.1:\d+/plan/#p=[A-Za-z0-9_-]{43}$")
        self.assertTrue(os.path.exists(link_file(self.s, token)))
        self.assertNotIn(token, everything_on_disk(self.s.data))
        self.assertNotEqual(self.s.cli("pair", "zed").returncode, 0)
        self.assertNotEqual(self.s.cli("pair").returncode, 0)

    def test_s18_peek(self):
        """S18: peek gives the profile name and seconds left; any bad token gets the same 404 body."""
        _, token = self.s.link("jill")
        r = self.s.peek(token)
        self.assertEqual(r.status, 200)
        self.assertEqual(r.json()["name"], "Jill")
        self.assertTrue(0 < r.json()["left"] <= 900)
        bodies = {(r.status, r.body) for r in (self.s.peek("A" * 43), self.s.peek("short"), self.s.peek(None),
                                                self.s.peek(token + "x"), self.s.peek("../" * 14 + "a"))}
        self.assertEqual(bodies, {(404, b'{"error":"not found"}')})

    def test_s19_claim_sets_the_cookie_once(self):
        """S19: claim sets an HttpOnly SameSite=Strict cookie for the base path; the second claim gets 404."""
        _, token = self.s.link("leon")
        r = self.s.claim(token, "Leon laptop", "laptop")
        self.assertEqual((r.status, r.json()), (200, {"user": "leon"}))
        self.assertRegex(r.headers["set-cookie"], r"^day-leon=[A-Za-z0-9_-]{43}; Path=/plan; HttpOnly; "
                                                  r"SameSite=Strict; Max-Age=34560000$")
        device_token = r.headers["set-cookie"].split(";")[0].split("=", 1)[1]
        disk = everything_on_disk(self.s.data)
        self.assertNotIn(device_token, disk)
        self.assertIn(hashlib.sha256(device_token.encode()).hexdigest(), disk)
        self.assertEqual(self.s.claim(token).status, 404)
        self.assertEqual(self.s.peek(token).status, 404)
        self.assertFalse(os.path.exists(link_file(self.s, token)))
        self.assertEqual(self.s.req("GET", state_url("leon"), cookie=f"day-leon={device_token}").status, 200)

    def test_s20_expired_link_is_404(self):
        """S20: a link older than 15 minutes gets 404 on peek and claim, and its file is removed."""
        _, token = self.s.link("leon", now=time.time() - 16 * 60)
        self.assertEqual(self.s.peek(token).status, 404)
        self.assertEqual(self.s.claim(token).status, 404)
        self.assertFalse(os.path.exists(link_file(self.s, token)))

    def test_s21_bad_cookies_are_401(self):
        """S21: no cookie, a made-up token, junk, or a token under the wrong user's name: 401."""
        leon = self.s.pair("leon")
        token = leon.split("=", 1)[1]
        for cookie in (None, "day-leon=" + "A" * 43, "day-leon=junk", "day-jill=" + token, "day-leon=",
                       "__Secure-day-leon=" + token, "day-leon" + token):
            self.assertEqual(self.s.req("GET", state_url("leon"), cookie=cookie).status, 401, cookie)
        self.assertEqual(self.s.req("GET", state_url("leon"), cookie=f"other=1; {leon}; x=2").status, 200)

    def test_s22_removed_device_is_out_at_once(self):
        """S22: removing another device locks it out on its next request; removing yourself clears the cookie."""
        one, two = self.s.pair("leon", "one"), self.s.pair("leon", "two")
        devs = self.s.req("GET", f"{BASE}/api/u/leon/devices", cookie=one).json()
        two_id = next(d["id"] for d in devs if d["name"] == "two")
        one_id = next(d["id"] for d in devs if d["name"] == "one")
        r = self.s.req("DELETE", f"{BASE}/api/u/leon/devices/{two_id}", cookie=one)
        self.assertEqual(r.status, 204)
        self.assertNotIn("set-cookie", r.headers)
        self.assertEqual(self.s.req("GET", state_url("leon"), cookie=two).status, 401)
        r = self.s.req("DELETE", f"{BASE}/api/u/leon/devices/{one_id}", cookie=one)
        self.assertEqual(r.status, 204)
        self.assertEqual(r.headers["set-cookie"], "day-leon=; Path=/plan; HttpOnly; SameSite=Strict; Max-Age=0")
        self.assertEqual(self.s.req("GET", state_url("leon"), cookie=one).status, 401)
        self.assertEqual(self.s.req("DELETE", f"{BASE}/api/u/leon/devices/{one_id}", cookie=self.s.pair("leon")).status,
                         404, "an unknown device id is 404")

    def test_s23_me_lists_only_paired_profiles(self):
        """S23: api/me is [] unpaired and lists exactly the profiles this browser holds a valid cookie for."""
        self.assertEqual(self.s.req("GET", BASE + "/api/me").json(), [])
        leon, jill = self.s.pair("leon"), self.s.pair("jill")
        one = self.s.req("GET", BASE + "/api/me", cookie=leon).json()
        self.assertEqual([p["id"] for p in one], ["leon"])
        self.assertEqual(set(one[0]), {"id", "name", "style", "accent", "features", "dayTypes", "starter",
                                       "stickers", "stickerIds", "people"})
        self.assertEqual(one[0]["people"], {"leon": "Leon", "jill": "Jill"})
        self.assertEqual(one[0]["stickers"], [])
        both = self.s.req("GET", BASE + "/api/me", cookie=f"{leon}; {jill}").json()
        self.assertEqual([p["id"] for p in both], ["leon", "jill"])
        self.assertEqual(both[1]["stickers"], [[50, 40, 1.5], [0, 0, 1]])
        self.assertEqual((one[0]["stickerIds"], len(set(both[1]["stickerIds"]))), ([], 2))
        self.assertRegex(both[1]["stickerIds"][0], "^[0-9a-f]{8}$")
        self.assertNotIn(b"a.png", self.s.req("GET", BASE + "/api/me", cookie=jill).body, "file names stay private")

    def test_s24_link_creation_limits(self):
        """S24: a signed-in user may hold 3 live links (4th 409), cancel them all, and make 10 per hour (11th 429)."""
        jill = self.s.pair("jill")
        make = lambda: self.s.req("POST", f"{BASE}/api/u/jill/pair", {}, cookie=jill)  # noqa: E731
        self.s.req("POST", f"{BASE}/api/u/jill/pair/cancel", {}, cookie=jill)  # links from earlier tests count too
        first = make()
        self.assertEqual(first.status, 200)
        self.assertRegex(first.json()["link"], r"/plan/#p=[A-Za-z0-9_-]{43}$")
        self.assertEqual(first.json()["left"], 900)
        self.assertEqual([make().status, make().status, make().status], [200, 200, 409])
        self.assertEqual(self.s.req("POST", f"{BASE}/api/u/jill/pair/cancel", {}, cookie=jill).status, 204)
        self.assertEqual(self.s.peek(first.json()["link"].rsplit("#p=", 1)[1]).status, 404)
        codes = []
        for _ in range(2):
            codes += [make().status for _ in range(3)]
            self.s.req("POST", f"{BASE}/api/u/jill/pair/cancel", {}, cookie=jill)
        self.assertEqual(codes, [200] * 6)
        self.assertEqual(make().status, 429)

    def test_s25_device_cap(self):
        """S25: at most 10 devices per user; the 11th claim gets 409 and the link stays usable after a removal."""
        jill = self.s.pair("jill", "cap0")
        have = len(self.s.req("GET", f"{BASE}/api/u/jill/devices", cookie=jill).json())
        for i in range(10 - have):
            self.s.pair("jill", f"cap{i + 1}")
        _, token = self.s.link("jill")
        r = self.s.claim(token)
        self.assertEqual(r.status, 409)
        self.assertNotIn("set-cookie", r.headers)
        victim = self.s.req("GET", f"{BASE}/api/u/jill/devices", cookie=jill).json()[-1]["id"]
        self.s.req("DELETE", f"{BASE}/api/u/jill/devices/{victim}", cookie=jill)
        self.assertEqual(self.s.claim(token).status, 200)

    def test_s26_device_list(self):
        """S26: devices lists only the user's own devices, without hashes, marking the asking device."""
        leon = self.s.pair("leon", "list-me")
        devs = self.s.req("GET", f"{BASE}/api/u/leon/devices", cookie=leon).json()
        self.assertTrue(devs)
        for d in devs:
            self.assertEqual(set(d), {"id", "name", "kind", "paired", "seen", "me"})
        self.assertEqual([d["name"] for d in devs if d["me"]], ["list-me"])
        with open(os.path.join(self.s.data, "devices.json"), encoding="utf-8") as f:
            users = {d["user"] for i, d in json.load(f).items() if i in {x["id"] for x in devs}}
        self.assertEqual(users, {"leon"})

    def test_s27_claim_body_is_checked(self):
        """S27: claim needs a name of 1-30 characters and a known device kind; a refused claim keeps the link."""
        _, token = self.s.link("leon")
        for extra in ({"name": ""}, {"name": "x" * 31}, {"kind": "toaster"}, {"kind": None}, {"admin": True}):
            r = self.s.claim(token, **{"name": "ok", "kind": "phone", **extra})
            self.assertEqual(r.status, 400, extra)
        self.assertEqual(self.s.claim(token, "ok", "desktop").status, 200)


class Renewal(unittest.TestCase):
    def test_s28_cookie_renewed_hourly(self):
        """S28: an hour after the last visit the cookie is sent again (renewed) and the device's `seen` moves."""
        t = int(time.time())
        s = Server(now=t)
        try:
            _, token = s.link("leon", now=t)
            cookie = s.claim(token).headers["set-cookie"].split(";")[0]
            self.assertNotIn("set-cookie", s.req("GET", state_url("leon"), cookie=cookie).headers)
            s.stop()
            s.start(now=t + 7200)
            r = s.req("GET", state_url("leon"), cookie=cookie)
            self.assertEqual(r.headers["set-cookie"], cookie + "; Path=/plan; HttpOnly; SameSite=Strict; "
                                                               "Max-Age=34560000")
            self.assertNotIn("set-cookie", s.req("GET", state_url("leon"), cookie=cookie).headers)
            self.assertEqual(s.req("GET", f"{BASE}/api/u/leon/devices", cookie=cookie).json()[0]["seen"], t + 7200)
        finally:
            s.close()


class SecureCookie(ServerCase):
    origin = "https://day.example"

    def test_s29_https_origin_uses_secure_prefixed_cookie(self):
        """S29: with an https origin the cookie is __Secure-day-<user> with Secure; the unprefixed name is ignored."""
        link, token = self.s.link("jill")
        self.assertTrue(link.startswith("https://day.example/plan/#p="))
        r = self.s.claim(token)
        self.assertRegex(r.headers["set-cookie"], r"^__Secure-day-jill=[A-Za-z0-9_-]{43}; Path=/plan; Secure; "
                                                  r"HttpOnly; SameSite=Strict; Max-Age=34560000$")
        value = r.headers["set-cookie"].split(";")[0].split("=", 1)[1]
        self.assertEqual(self.s.req("GET", state_url("jill"), cookie="__Secure-day-jill=" + value).status, 200)
        self.assertEqual(self.s.req("GET", state_url("jill"), cookie="day-jill=" + value).status, 401)
        r = self.s.req("PATCH", state_url("jill"), {"me": {"prefs": {"theme": "light"}}},
                       cookie="__Secure-day-jill=" + value, headers={"Origin": "http://127.0.0.1:" + str(self.s.port)})
        self.assertEqual(r.status, 403)


class Csrf(ServerCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.leon = cls.s.pair("leon")

    def test_s30_non_get_needs_origin_json_and_same_origin_fetch(self):
        """S30: PATCH/PUT/POST/DELETE need Origin == config origin, JSON content type, Sec-Fetch-Site same-origin."""
        body = {"me": {"prefs": {"theme": "light"}}}
        for headers in ({"Origin": None}, {"Origin": "https://evil.example"}, {"Origin": "null"},
                        {"Origin": self.s.origin + "/"}, {"Content-Type": "text/plain"}, {"Content-Type": None},
                        {"Content-Type": "application/x-www-form-urlencoded"}, {"Sec-Fetch-Site": "cross-site"},
                        {"Sec-Fetch-Site": "same-site"}, {"Sec-Fetch-Site": "none"}):
            r = self.s.req("PATCH", state_url("leon"), body, cookie=self.leon, headers=headers)
            self.assertEqual(r.status, 403, headers)
        for headers in ({"Sec-Fetch-Site": "same-origin"}, {"Content-Type": "application/json; charset=utf-8"}):
            self.assertEqual(self.s.req("PATCH", state_url("leon"), body, cookie=self.leon, headers=headers).status, 200)
        _, token = self.s.link("leon")
        r = self.s.req("POST", BASE + "/api/pair/claim", {"token": token, "name": "x", "kind": "phone"},
                       headers={"Origin": "https://evil.example"})
        self.assertEqual(r.status, 403)
        self.assertEqual(self.s.peek(token).status, 200, "a refused claim does not use up the link")
        devs = self.s.req("GET", f"{BASE}/api/u/leon/devices", cookie=self.leon).json()
        r = self.s.req("DELETE", f"{BASE}/api/u/leon/devices/{devs[0]['id']}", cookie=self.leon,
                       headers={"Origin": None})
        self.assertEqual(r.status, 403)
        self.assertEqual(self.s.req("PUT", state_url("leon"), {}, cookie=self.leon, csrf=False).status, 403)


class Idor(ServerCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.leon, cls.jill = cls.s.pair("leon"), cls.s.pair("jill")
        cls.sam_device = cls.s.req("GET", f"{BASE}/api/u/jill/devices", cookie=cls.jill).json()[0]["id"]

    def routes(self, user):
        doc = {"rows": {}, "order": [], "prefs": {}, "days": {}}
        return [("GET", f"{BASE}/api/u/{user}/state", None), ("PATCH", f"{BASE}/api/u/{user}/state",
                                                               {"me": {"prefs": {"theme": "light"}}}),
                ("PUT", f"{BASE}/api/u/{user}/state", doc), ("GET", f"{BASE}/api/u/{user}/devices", None),
                ("DELETE", f"{BASE}/api/u/{user}/devices/{self.sam_device}", None),
                ("POST", f"{BASE}/api/u/{user}/pair", {}), ("POST", f"{BASE}/api/u/{user}/pair/cancel", {}),
                ("GET", f"{BASE}/api/u/{user}/stickers/0", None)]

    def test_s31_every_user_route_refuses_the_other_user(self):
        """S31: every user route and method with the other user's cookie (either name), or an unknown user: 401."""
        alex_token = self.leon.split("=", 1)[1]
        for cookie in (self.leon, "day-jill=" + alex_token, f"{self.leon}; day-jill=junk"):
            for method, path, body in self.routes("jill"):
                r = self.s.req(method, path, body, cookie=cookie)
                self.assertEqual(r.status, 401, (method, path, cookie[:8]))
        for method, path, body in self.routes("zed"):
            self.assertEqual(self.s.req(method, path, body, cookie=self.leon).status, 401, (method, path))
        self.assertEqual(self.s.req("GET", state_url("jill"), cookie=self.jill).status, 200, "jill unaffected")
        self.assertEqual(self.s.req("GET", f"{BASE}/api/u/jill/devices", cookie=self.jill).json()[0]["id"],
                         self.sam_device)

    def test_s32_cannot_remove_the_other_users_device_via_own_path(self):
        """S32: DELETE /api/u/leon/devices/<jill's device> with leon's cookie is 404 and jill stays signed in."""
        r = self.s.req("DELETE", f"{BASE}/api/u/leon/devices/{self.sam_device}", cookie=self.leon)
        self.assertEqual(r.status, 404)
        self.assertEqual(self.s.req("GET", state_url("jill"), cookie=self.jill).status, 200)

    def test_s33_restore_and_patch_never_reach_the_other_document(self):
        """S33: leon's PUT and PATCH change only leon's file and shared.json, never jill.json."""
        self.s.req("PATCH", state_url("jill"), {"me": {"prefs": {"theme": "dark"}}}, cookie=self.jill)
        before = self.s.req("GET", state_url("jill"), cookie=self.jill).json()["me"]
        self.s.req("PATCH", state_url("leon"), {"me": {"prefs": {"theme": "light"}}}, cookie=self.leon)
        self.s.req("PUT", state_url("leon"), {"rows": {}, "order": [], "prefs": {}, "days": {}}, cookie=self.leon)
        self.assertEqual(self.s.req("GET", state_url("jill"), cookie=self.jill).json()["me"], before)


class Routes(ServerCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.leon, cls.jill = cls.s.pair("leon"), cls.s.pair("jill")

    def assert_security(self, r, cache):
        for k, v in SECURITY.items():
            self.assertEqual(r.headers.get(k), v, k)
        self.assertEqual(r.headers.get("cache-control"), cache)
        self.assertEqual(r.headers.get("server"), "day", "no Python version in Server")
        self.assertNotIn("access-control-allow-origin", r.headers)

    def test_s34_stickers(self):
        """S34: stickers by config index for a user with the feature; everything else 401 or 404."""
        r = self.s.req("GET", f"{BASE}/api/u/jill/stickers/0", cookie=self.jill)
        self.assertEqual((r.status, r.body, r.headers["content-type"]), (200, PNG, "image/png"))
        self.assert_security(r, "private, max-age=86400")
        self.assertEqual(self.s.req("GET", f"{BASE}/api/u/jill/stickers/0").status, 401)
        self.assertEqual(self.s.req("GET", f"{BASE}/api/u/jill/stickers/0", cookie=self.leon).status, 401)
        self.assertEqual(self.s.req("GET", f"{BASE}/api/u/leon/stickers/0", cookie=self.leon).status, 404,
                         "leon has no stickers feature")
        for n in ("1", "2", "9999", "-1", "a.png", "../config.json", "..%2f..%2fconfig%2fconfig.json", "0/",
                  "00000", "%30"):
            self.assertEqual(self.s.req("GET", f"{BASE}/api/u/jill/stickers/{n}", cookie=self.jill).status, 404, n)

    def test_s35_static_map_only(self):
        """S35: the shell and mapped static files are served; traversal, encodings and unlisted files are 404."""
        r = self.s.req("GET", BASE + "/")
        self.assertEqual((r.status, r.body, r.headers["content-type"]),
                         (200, STATIC["index.html"], "text/html; charset=utf-8"))
        r = self.s.req("GET", BASE + "/static/fonts/a.woff2")
        self.assertEqual((r.status, r.headers["content-type"]), (200, "font/woff2"))
        self.assertEqual(self.s.req("GET", BASE + "/static/app.mjs").headers["content-type"],
                         "text/javascript; charset=utf-8")
        for path in ("/static/../server.py", "/static/..%2fserver.py", "/static/%2e%2e/server.py", "/../server.py",
                     "/server.py", "/static//etc/passwd", "/static/fonts/../app.mjs", "/static\\..\\server.py",
                     "/static/", "/static", "/static/.hidden.mjs", "/static/notes.txt", "/static/APP.mjs",
                     "/static/app.mjs/", "/static/app.mjs%00", "/index.html", "/static/%61pp.mjs",
                     "/../config/config.json", "/api", "/api/", "/api/u/leon", "/api/u/leon/state/x"):
            self.assertEqual(self.s.req("GET", BASE + path, cookie=self.leon).status, 404, path)

    def test_s36_etag_and_head(self):
        """S36: static files carry an ETag and answer If-None-Match with 304; HEAD gives headers without a body."""
        r = self.s.req("GET", BASE + "/static/app.mjs")
        etag = r.headers["etag"]
        self.assertRegex(etag, r'^"[0-9a-f]{20}"$')
        r2 = self.s.req("GET", BASE + "/static/app.mjs", headers={"If-None-Match": etag})
        self.assertEqual((r2.status, r2.body), (304, b""))
        self.assert_security(r2, "no-cache")
        h = self.s.req("HEAD", BASE + "/static/app.mjs")
        self.assertEqual((h.status, h.body, h.headers["content-length"]), (200, b"", str(len(STATIC["app.mjs"]))))

    def test_s37_exact_headers_per_route_class(self):
        """S37: every response class carries the security headers; static no-cache, API and errors no-store."""
        self.assert_security(self.s.req("GET", BASE + "/"), "no-cache")
        self.assert_security(self.s.req("GET", BASE + "/static/app.mjs"), "no-cache")
        for r in (self.s.req("GET", BASE + "/api/me"), self.s.req("GET", state_url("leon"), cookie=self.leon),
                  self.s.req("GET", state_url("leon")), self.s.req("GET", BASE + "/nope"), self.s.req("GET", "/"),
                  self.s.req("POST", BASE + "/api/me", {}), self.s.req("GET", BASE),
                  self.s.req("PATCH", state_url("leon"), b"junk", cookie=self.leon),
                  self.s.req("OPTIONS", BASE + "/api/me")):
            self.assert_security(r, "no-store")
            if r.status not in (204, 304, 308):
                self.assertEqual(r.headers["content-type"], "application/json")
        self.assertEqual(self.s.req("OPTIONS", BASE + "/api/me").status, 501)

    def test_s38_wrong_method_is_405(self):
        """S38: a known route with a method it does not take: 405 with an Allow header."""
        for method, path, allow in (("POST", "/api/me", "GET"), ("DELETE", "/api/u/leon/state", "GET, PATCH, PUT"),
                                    ("GET", "/api/pair/claim", "POST"), ("PUT", "/static/app.mjs", "GET, HEAD"),
                                    ("POST", "/", "GET, HEAD"), ("HEAD", "/api/me", "GET"),
                                    ("GET", "/api/u/leon/pair", "POST"), ("PATCH", "/api/u/leon/devices", "GET")):
            r = self.s.req(method, BASE + path, cookie=self.leon)
            self.assertEqual((r.status, r.headers.get("allow")), (405, allow), (method, path))

    def test_s39_only_the_base_path_is_served(self):
        """S39: the server strips its own base path; the base without slash redirects, anything else is 404."""
        r = self.s.req("GET", BASE)
        self.assertEqual((r.status, r.headers["location"]), (308, BASE + "/"))
        for path in ("/", "/api/me", "/planx/", "/plan-x/api/me", "/PLAN/", "/other/plan/",
                     "http://evil.example/plan/", "/static/app.mjs"):
            self.assertEqual(self.s.req("GET", path).status, 404, path)


class RootMode(unittest.TestCase):
    def test_s51_an_empty_base_serves_the_whole_origin(self):
        """S51: base "" (the app on its own subdomain): routes under /, cookie Path=/, link <origin>/#p=, no redirect."""
        s = Server(base="")
        try:
            self.assertEqual(s.req("GET", "/").body, STATIC["index.html"])
            self.assertEqual(s.req("GET", "/static/app.mjs").status, 200)
            self.assertEqual(s.req("GET", "/api/me").json(), [])
            for path in ("/plan", "/plan/", "/plan/api/me", "/static/notes.txt"):
                self.assertEqual(s.req("GET", path).status, 404, path)
            link, token = s.link("leon")
            self.assertEqual(link, f"{s.origin}/#p={token}")
            r = s.req("POST", "/api/pair/claim", {"token": token, "name": "phone", "kind": "phone"})
            self.assertEqual(r.status, 200, r.body)
            self.assertIn("; Path=/;", r.headers["set-cookie"])
            cookie = r.headers["set-cookie"].split(";")[0]
            self.assertEqual(s.req("GET", "/api/u/leon/state", cookie=cookie).status, 200)
            self.assertEqual(s.req("PATCH", "/api/u/leon/state", {"me": {"prefs": {"theme": "light"}}},
                                   cookie=cookie).status, 200)
        finally:
            s.close()


class Restore(ServerCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.leon, cls.jill = cls.s.pair("leon"), cls.s.pair("jill")

    def put(self, body, who="jill"):
        return self.s.req("PUT", state_url(who), body, cookie=self.leon if who == "leon" else self.jill)

    def get(self, who="jill"):
        return self.s.req("GET", state_url(who), cookie=self.leon if who == "leon" else self.jill).json()

    def good(self):
        return {"v": 1, "rev": 999, "rows": {"r1": {"l": "Restored <b>row</b>", "kind": "tick"}}, "order": ["r1"],
                "prefs": {"theme": "light"}, "days": {"2026-12-12": {"ticks": {"r1": 1}, "note": "<img src=x>"}},
                "log": {"e1": {"title": "Book", "type": "book", "date": "2026-01-02", "rating": 4}},
                "logGoals": {"2026": {"book": 12, "project": 4}}}

    def test_s40_valid_restore(self):
        """S40: a valid restore replaces the own document, rev = old + 1, a pre-restore copy is kept, shared untouched."""
        self.s.req("PATCH", state_url("jill"), {"me": {"prefs": {"theme": "dark"}}, "shared": {"days": {
            "2026-12-12": {"cnt": {"dogs": 2}}}}}, cookie=self.jill)
        before = self.get()
        r = self.put(self.good())
        self.assertEqual((r.status, r.json()), (200, {"me": before["me"]["rev"] + 1}))
        after = self.get()
        self.assertEqual(after["me"], {**self.good(), "rev": before["me"]["rev"] + 1})
        self.assertEqual(after["shared"], before["shared"])
        pre = glob.glob(os.path.join(self.s.data, "copies", "jill.json.pre-restore.*"))
        self.assertEqual(len(pre), 1)
        with open(pre[0], encoding="utf-8") as f:
            self.assertEqual(json.load(f), before["me"])

    def test_s41_hostile_restore(self):
        """S41: hostile or broken restores are refused with 400 and change nothing."""
        before = self.get()
        g = self.good()
        hostile = [{**g, "evil": 1}, {**g, "shared": {}}, {**g, "v": 2}, {**g, "v": "1"}, [], "x", None,
                   {k: v for k, v in g.items() if k != "days"}, {k: v for k, v in g.items() if k != "rows"},
                   {**g, "rows": {"__proto__": {"l": "x", "kind": "tick"}}},
                   {**g, "rows": {"r1": {"l": "x", "kind": "script"}}},
                   {**g, "rows": {"r1": {"l": "x", "kind": "tick", "links": ["javascript:alert(1)"]}}},
                   {**g, "days": {"2026-12-12": {"note": 5}}}, {**g, "days": {"<script>": {}}},
                   {**g, "log": {"e1": {"title": "x" * 81, "type": "book", "date": "2026-01-01"}}},
                   {**g, "prefs": {"theme": "dark", "admin": True}}]
        for body in hostile:
            self.assertEqual(self.put(body).status, 400, str(body)[:80])
        self.assertEqual(self.s.req("PUT", state_url("jill"), b"{bad", cookie=self.jill).status, 400)
        self.assertEqual(self.get(), before)

    def test_s42_restore_size_limits(self):
        """S42: a restore over 10 MB is 413; a valid one over the 256 KB patch limit is accepted."""
        r = self.s.headers_only("PUT", state_url("jill"), {
            "Origin": self.s.origin, "Content-Type": "application/json", "Cookie": self.jill,
            "Content-Length": str(10 * 1024 * 1024 + 1)})
        self.assertEqual(r.status, 413)
        big = {**self.good(), "days": {(datetime.date(2023, 1, 1) + datetime.timedelta(i)).isoformat():
                                       {"note": "n" * 280} for i in range(1100)}}
        self.assertGreater(len(json.dumps(big)), 256 * 1024)
        self.assertEqual(self.put(big).status, 200)
        many = {**self.good(), "days": {(datetime.date(1990, 1, 1) + datetime.timedelta(i)).isoformat(): {"mood": 3}
                                        for i in range(20000)}}
        self.assertEqual(self.put(many).status, 200, "20000 days fit")
        many["days"]["1980-01-01"] = {}
        self.assertEqual(self.put(many).status, 400, "20001 do not")

    def test_s43_restore_with_a_log_for_every_user(self):
        """S43: a restore with a finished log is accepted for a user without the feature too; a bad entry is refused."""
        self.assertEqual(self.put(self.good(), who="leon").status, 200)
        bad = {**self.good(), "log": {"e1": {"title": "", "type": "book", "date": "2026-01-02"}}}
        r = self.put(bad, who="leon")
        self.assertEqual((r.status, r.json()), (400, {"error": "bad log"}))

    def test_s48_refused_requests_are_answered_before_the_body(self):
        """S48: a request without a valid cookie or origin is refused at once, without waiting for its body."""
        h = {"Origin": self.s.origin, "Content-Type": "application/json", "Content-Length": str(1024 * 1024)}
        t = time.monotonic()
        self.assertEqual(self.s.headers_only("PUT", state_url("jill"), {**h, "Cookie": "day-jill=" + "A" * 43}).status, 401)
        self.assertEqual(self.s.headers_only("PUT", state_url("jill"), {**h, "Cookie": self.jill, "Origin": "null"}).status,
                         403)
        self.assertLess(time.monotonic() - t, 3)

    def test_s44_chunked_and_bad_length(self):
        """S44: chunked bodies get 411 and a non-numeric Content-Length gets 400."""
        h = {"Origin": self.s.origin, "Content-Type": "application/json", "Cookie": self.jill}
        self.assertEqual(self.s.headers_only("PUT", state_url("jill"), {**h, "Transfer-Encoding": "chunked"}).status, 411)
        self.assertEqual(self.s.headers_only("PATCH", state_url("jill"), {**h, "Content-Length": "-1"}).status, 400)


class RateLimits(ServerCase):
    def test_s45_pairing_rate_limits(self):
        """S45: peek/claim allow 10 tries per IP per 15 minutes, then 429; there is no overall limit to exhaust."""
        codes = [self.s.peek("A" * 43, ip="198.51.100.7").status for _ in range(11)]
        self.assertEqual(codes, [404] * 10 + [429])
        self.assertEqual(self.s.claim("A" * 43, ip="198.51.100.7").status, 429, "claim shares the counter")
        self.assertEqual(self.s.peek("A" * 43, ip="198.51.100.8").status, 404, "other IPs still work")
        for i in range(70):
            self.assertEqual(self.s.peek("A" * 43, ip=f"203.0.113.{i + 1}").status, 404)


class SlowClients(ServerCase):
    @classmethod
    def setUpClass(cls):
        os.environ["DAY_BODY_SECONDS"] = "1"
        try:
            super().setUpClass()
        finally:
            del os.environ["DAY_BODY_SECONDS"]
        cls.leon = cls.s.pair("leon")

    def test_s49_a_body_must_arrive_within_the_deadline(self):
        """S49: a body that trickles in is cut off after the total deadline (408), though each read is quick."""
        with socket.create_connection(("127.0.0.1", self.s.port), timeout=10) as raw:
            raw.sendall((f"PATCH {state_url('leon')} HTTP/1.1\r\nHost: x\r\nOrigin: {self.s.origin}\r\n"
                         f"Content-Type: application/json\r\nCookie: {self.leon}\r\nContent-Length: 100\r\n\r\n").encode())
            t = time.monotonic()
            for _ in range(10):  # one byte every 0.3 s until the server answers
                if select.select([raw], [], [], 0.3)[0]:
                    break
                raw.sendall(b" ")
            answer = raw.recv(4096)
        self.assertIn(b" 408 ", answer)
        self.assertLess(time.monotonic() - t, 4)

    def test_s50_connections_past_the_cap_are_closed(self):
        """S50: with 32 connections open, a 33rd is closed at once; once they go, requests work again."""
        idle = [socket.create_connection(("127.0.0.1", self.s.port), timeout=5) for _ in range(32)]
        try:
            time.sleep(0.3)
            with socket.create_connection(("127.0.0.1", self.s.port), timeout=5) as extra:
                try:
                    extra.sendall(f"GET {BASE}/api/me HTTP/1.0\r\n\r\n".encode())
                    got = extra.recv(4096)
                except OSError:
                    got = b""
            self.assertEqual(got, b"")
        finally:
            for c in idle:
                c.close()
        time.sleep(0.5)
        self.assertEqual(self.s.req("GET", BASE + "/api/me").status, 200)


class Logging(ServerCase):
    def test_s46_logs_hold_no_tokens_or_bodies(self):
        """S46: after pairing, patches and errors the server log holds no tokens, cookies or body text."""
        _, token = self.s.link("leon")
        cookie = self.s.claim(token).headers["set-cookie"].split(";")[0]
        marker = "MARKER-7f3a"
        self.s.req("PATCH", state_url("leon"), {"me": {"days": {"2026-12-13": {"note": marker}}}}, cookie=cookie)
        self.s.req("PATCH", state_url("leon"), {"me": {"evil": marker}}, cookie=cookie)
        self.s.req("PATCH", state_url("leon"), marker.encode(), cookie=cookie)
        self.s.req("GET", BASE + "/" + marker, cookie=cookie)
        with socket.create_connection(("127.0.0.1", self.s.port), timeout=5) as raw:
            raw.sendall(f"GET /{marker} BAD/9\r\nCookie: {cookie}\r\n\r\n".encode())
            raw.recv(4096)
        time.sleep(0.2)
        log = self.s.stderr()
        for secret in (token, cookie.split("=", 1)[1], marker, "Cookie"):
            self.assertNotIn(secret, log)


def link_file(server, token):
    return os.path.join(server.data, "pair", hashlib.sha256(token.encode()).hexdigest() + ".json")


def everything_on_disk(folder):
    out = []
    for path in glob.glob(os.path.join(folder, "**", "*"), recursive=True):
        if os.path.isfile(path):
            with open(path, encoding="utf-8", errors="replace") as f:
                out.append(f.read())
    return "\n".join(out)


if __name__ == "__main__":
    unittest.main(verbosity=1)
