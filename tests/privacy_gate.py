#!/usr/bin/env python3
"""Privacy gate: run before every push. Prints OK (exit 0), each hit (exit 1) or a setup error (exit 2).

Scans every git-tracked file and file name for the private terms in config/privacy-words.txt (git-ignored,
one term per line, # comments, whole word, any case) and for generic leaks: LAN addresses, Windows user
folders other than C:\\Users\\you, and email addresses other than GitHub noreply ones.
A private term is printed only as [private term N], so the output never repeats the list.
"""
import os
import re
import struct
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORDS = os.path.join(ROOT, "config", "privacy-words.txt")
GENERIC = [
    ("LAN address", re.compile(r"\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b")),
    ("user folder", re.compile(r"\b[a-z]:[\\/]+users[\\/]+(?!you\b)[^\\/\s\"'<>]+", re.I)),
    ("email", re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")),
]


def readable(data):
    """A PNG's compressed pixels (IDAT) are not text and match short terms by chance: drop them, keep the other chunks."""
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        return data
    out, pos = [], 8
    while pos + 8 <= len(data):
        size, kind = struct.unpack(">I4s", data[pos:pos + 8])
        if kind != b"IDAT":
            out.append(data[pos + 4:pos + 8 + size])
        pos += 12 + size
    return b"\n".join(out)


def allowed_email(addr):
    return addr.lower().endswith("@users.noreply.github.com") or addr.lower().startswith("noreply@")


def main():
    try:
        with open(WORDS, encoding="utf-8") as f:
            terms = [t.strip() for t in f if t.strip() and not t.strip().startswith("#")]
    except FileNotFoundError:
        print("privacy gate: config/privacy-words.txt is missing (one private term per line)")
        return 2
    if not terms:
        print("privacy gate: config/privacy-words.txt holds no terms")
        return 2
    private = [re.compile(r"(?<!\w)" + re.escape(t) + r"(?!\w)", re.I) for t in terms]
    files = subprocess.run(["git", "-C", ROOT, "ls-files", "-z"], capture_output=True, check=True).stdout
    hits = []
    for path in filter(None, files.decode("utf-8").split("\0")):
        try:
            with open(os.path.join(ROOT, path), "rb") as f:
                text = readable(f.read()).decode("utf-8", errors="replace")
        except FileNotFoundError:
            continue
        for no, line in enumerate([path] + text.splitlines()):  # line 0 is the file name itself
            hits += [f"{path}:{no}: [private term {i + 1}]" for i, rx in enumerate(private) if rx.search(line)]
            for label, rx in GENERIC:
                hits += [f"{path}:{no}: [{label}] {m}" for m in rx.findall(line)
                         if label != "email" or not allowed_email(m)]
    print("\n".join(hits) if hits else "OK")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
