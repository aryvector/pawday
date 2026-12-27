# <img src="static/icons/sheet.svg" width="34" alt=""> pawday

A daily plan for two people, on their own server. There are no accounts and no passwords. You pair a phone with a
one-time link.

<p align="center">
  <img src="docs/sheet-day.png" width="260" alt="The sheet style on a phone: 40% of today done, with two pixel dogs walking a park drawing">
  <img src="docs/diary-day.png" width="260" alt="The diary style on a phone: the same kind of day in a soft sticker-diary look">
  <img src="docs/diary-log.png" width="260" alt="The finished log: books and projects with ratings and a yearly goal">
</p>

Each person gets their own plan and their own look. Rows you both care about, like walking the dogs, are shared:
when one of you ticks one, the other's phone shows it within 4 seconds.

## How it works

```mermaid
flowchart LR
  P1["Phone A"] -- HTTPS --> C["Caddy<br/>(your domain)"]
  P2["Phone B"] -- HTTPS --> C
  C -- "127.0.0.1:8377" --> S["server.py<br/>one Python file"]
  S --> D[("JSON files<br/>+ 30 daily copies")]
```

- **One Python file, no dependencies.** `server.py` uses only the standard library and stores each person's plan as
  a JSON file.
- **No build step.** The app is plain HTML, CSS and JavaScript modules in `static/`.
- **Works offline.** Changes wait on the phone and go up when it is back online.

## Pairing a phone

```mermaid
sequenceDiagram
  participant You as You (paired phone or server)
  participant New as New phone
  participant S as pawday
  You->>S: make a pairing link
  S-->>You: one-time link + QR code (15 min)
  You->>New: open the link or scan the QR
  New->>S: claim the link
  S-->>New: device cookie (HttpOnly, 400 days)
```

The very first link comes from the server: `python3 server.py pair <user>`. After that, any paired phone can make
one under **my devices → pair a new device**, and remove a lost device from the same screen.

<p align="center"><img src="docs/pair.png" width="260" alt="The pairing screen of a phone that is not paired yet"></p>

## Try it on your computer

You need Python 3.12 or newer. In a clone of this repository:

```sh
cp -r config.example config          # two made-up people: leon (sheet) and jill (diary)
python3 server.py pair leon          # prints a one-time link
python3 server.py                    # serves http://127.0.0.1:8377
```

Open the printed link in your browser. To be jill as well, use a private window and `python3 server.py pair jill`.

## What's in it

| | |
|---|---|
| **Plan rows** | tick, optional, info, checklist, counter (glasses of water), timer (read 20 min), dog outings |
| **Habits** | streaks, weekly goals (3 of 7 days), a year view with each habit's history |
| **Each day** | add a row just for today, move or carry over a row, skip it, note, mood and energy |
| **Plans that change** | rows on chosen weekdays or kinds of day (home, office), a time that changes by date, rows that start or end on a date |
| **Two people** | shared rows, ticks show who did them, live sync every 4 seconds |
| **Your data** | backup and restore as JSON, CSV export, 30 daily copies on the server |
| **Looks** | two styles, sheet (dark, light or koma, a dating sim on an old computer) and diary (day or night), each with its own accent colour |
| **Period tracker** | optional: mark the first and last day; it forecasts a date for every period of the next 12 months, each with how far it may be off, and fertile days and ovulation, from two or three past dates. A guess from dates, not birth control. Never in the CSV |
| **Diary extras** | a finished log of books and projects with ratings, notes and a yearly goal |
| **Sticker game** | optional: good days earn stars that open pictures of your choice, streaks open pictures that lock again when the streak breaks, and a good week gives a surprise pack from 98 drawn stickers. Wearing a picture on a row earns it new looks. Decorate a page every month; "how it works" explains it all in the app |

<p align="center">
  <img src="docs/diary-stickers.png" width="260" alt="The sticker game: 12 days in a row, a pack to open and a month page decorated with drawn stickers">
  <img src="docs/diary-cycle.png" width="260" alt="The period tracker: about 12 days to go, and a calendar with logged, likely and fertile days">
</p>

<p align="center">
  <img src="docs/sheet-edit.png" width="260" alt="Edit plan: one row open with its time, kind, weekdays and kinds of day">
  <img src="docs/sheet-stats.png" width="260" alt="The year view: a heatmap of tracked days, one filter per habit and a CSV download">
</p>

<details>
<summary><b>The config file</b></summary>

Everything about the people and their starting plans lives in `config/config.json`
(see [config.example/config.json](config.example/config.json)). `config/` is git-ignored.

| Key | What it is |
|---|---|
| `origin` | the exact address people open, e.g. `https://plan.example.com`. Requests from any other origin are refused. |
| `base` | a path prefix if the app is not at the root, otherwise `""` |
| `port` | the local port, 8377 by default |
| `users.<id>` | `name`, `style` (`sheet` or `diary`), `accent` colour, `features` (`log`, `stickers`, `cycle`; the last two need the diary style), `dayTypes`, `starterPlan`, `stickers` |
| `sharedStarter` | rows both people start with, such as the dog outings |

A row in a starter plan:

```json
{"k": "wake", "t": "6:00", "l": "Wake up", "kind": "tick", "streak": 1,
 "at": {"2026-12-23": "8:15"}, "days": [0, 1, 2, 3, 4], "types": ["home"], "start": "2027-01-04", "goal": 5}
```

`k` key, `t` time text, `l` label, `kind` (`tick`, `opt`, `info`, `list`, `count`, `timed`, `dogs`), `days` weekdays
with Monday as 0, `types` kinds of day, `at` a different time on given dates, `start` and `end` the first and last
date the row shows, `goal` times a week. Rows keyed `wake` and `walk` also log when you got up and how long you walked.

"Reset to the starter plan" in edit plan reloads a person's plan from this file.

Stickers: put your own image files in `config/stickers/` and list them under the person's `stickers`
to set the crop. A picture that is not listed still joins the sticker game at the next restart. The drawn stickers come
from `tools/stickers.mjs`. Only use images you have the right to use.
</details>

<details>
<summary><b>Put it on a server</b></summary>

The server listens on 127.0.0.1 only. A reverse proxy in front of it serves HTTPS on your domain. Give pawday a
(sub)domain of its own, so it never shares an origin, and its cookies, with another site.

1. Copy the code to `/opt/pawday/current`, and your `config/` to `/etc/pawday`.
2. Install [deploy/pawday.service.example](deploy/pawday.service.example) as `/etc/systemd/system/pawday.service`. It
   runs as its own `pawday` user with a read-only system, no home folder and local network only. Then
   `systemctl enable --now pawday`.
3. Add [deploy/pawday.caddy.example](deploy/pawday.caddy.example) to Caddy with your domain, and reload Caddy.
4. Pair the first phone:
   `sudo -u pawday env DAY_CONFIG=/etc/pawday DAY_DATA=/var/lib/pawday python3 -I /opt/pawday/current/server.py pair <user>`

Data lives in `/var/lib/pawday`: one JSON file per person, a shared one, and dated copies. Back that folder up.
</details>

<details>
<summary><b>Security</b></summary>

- No accounts and no passwords to leak. A device holds a random token in an `HttpOnly`, `SameSite=Strict`,
  `Secure` cookie; the server keeps only its SHA-256 hash.
- Pairing links are single use, expire after 15 minutes, and live in the URL fragment, so they never reach logs.
- The server refuses changes from any other origin (Origin, Content-Type and Sec-Fetch-Site checks) and checks every
  change against a strict schema before storing it.
- The page has a strict Content Security Policy: no inline scripts, nothing from other sites.
- Limits on request size, body time, connections and pairing attempts per address. Writes are atomic.
- The server sends stickers only to paired devices.
</details>

<details>
<summary><b>Tests</b></summary>

```sh
python3 tests/test_server.py            # server: routes, pairing, validation, limits
node --test tests/test_core.mjs         # the model under both views (Node 22 or newer)
```

Browser tests drive headless Microsoft Edge over the DevTools protocol against a scratch server with the example
config. Set `EDGE` to the browser's path if it is not in the default place.

```sh
python3 tests/serve_fixture.py          # prints a URL; add --test-view for the shell suite
node tests/browser.mjs <empty profile dir> <url> sheet    # or: shell, diary, pair2
```
</details>

## Licence

MIT, see [LICENSE](LICENSE). Fonts and the QR code library are under their own licences, listed in
[THIRD_PARTY.md](THIRD_PARTY.md).
