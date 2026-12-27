// pawday shell: boot, pairing, user picker, view loading, sync loop, downloads, event wiring.
// The model lives in core.mjs; the look lives in view-<style>.mjs. Only this file talks to the server or to storage.
//
// ---------------- VIEW MODULE INTERFACE ----------------
// static/view-<style>.mjs + static/view-<style>.css, style "sheet" or "diary" (the profile's style; nothing else loads).
//   export function render(s, narrow)       HTML string for the whole app; app.mjs sets it as the app root's innerHTML.
//                                           narrow: the app root is under 700 px wide. Pick the screen by s.view.
//   export function afterPaint(root, s, prev)  after every paint (animations such as the dog walk). prev: the s of the last
//                                           paint, or null. Optional.
//   export function tick(root, s)           every second while the focus timer runs or a pairing link counts down: update
//                                           text in place (s.timer.left, s.pairLink.left). Optional.
// A view never touches the network, storage or files. Every user-made string goes through core esc(), every link through
// core safeUrl and gets rel="noopener noreferrer". The app root has container-type:inline-size (base.css).
// <html> carries data-style="sheet|diary" and data-theme="dark|light|koma" (koma: sheet only).
//
// s.view  gate screens, no person open: "unpaired" | "pair" | "pick". Only the fields marked [gate] exist there.
//         a person is open: "day" | "year" | "edit" | "devices" | "log" | "cycle" | "stickers" (these three only with their feature). s is core viewOf()
//         (fields at the top of core.mjs; UI state such as s.menu, s.timer, s.restore, s.rm, s.toast is flat on s, see core UI0)
//         plus the fields below.
// Fields app.mjs adds:
//   [gate] view        as above
//   [gate] theme       "dark" | "light" | "koma" (on gate screens: the last theme used on this device)
//   [gate] toast       {m, undo} | null; hidden after 6.5 s
//   [gate] sync        {live: "on" | "off" | "busy", queue: changes waiting to be sent}. Status text: "live · in sync" when on,
//                      "offline · N changes will sync" when off, "server busy · N changes will sync" when the server
//                      answers 5xx or 429 (no " · N changes will sync" part when nothing waits)
//   [gate] update      1 when a new version is on the server: show a notice with a data-a="reload" button
//   [gate] profiles    [{id, name, style, accent}] people this device is paired for. Picker list; offer a data-a="switch"
//                      button when there is more than one
//   [gate] gate        {err: message for the unpaired screen or "", busy: 1 while pairing runs, bad: 1 when err is about
//                      the pasted link (mark that field invalid)}
//   [gate] pair        view "pair": {name: whose link it is, left: seconds the link lives, dn: suggested device name,
//                      kind: suggested kind, kinds: ["phone","tablet","laptop","desktop"]}
//   devices            [{id, name, kind, me: 1 on this device, seen, paired}], null while loading, false when it could not
//                      load (it loads again when the device is back online); seen "now" |
//                      "today 14:05" | "yesterday 21:40" | "3 Dec" (| "3 Dec 2025"), paired "3 Dec"
//   pairLink           {link, left: seconds, out: 1 once it ran out} | null
//   qr                 the pairing link as a QR code {size, d}: <svg viewBox="0 0 size size"><path d="d"/></svg> | null
//   stickers           [{url, c: [x%, y%, zoom]}] (feature "stickers"), url "api/u/<user>/stickers/<n>"; [] without it
//   bump               1 for one paint after an action raised the day's progress (party hats, hop)
//   dragK              key of the row being dragged in edit plan, else null
//   newK, lwin (core)  cleared after one paint
//
// ---------------- EVENTS ----------------
// One delegated listener per event type on the app root; data attributes name the action, core act() runs it.
//   click   [data-a] that is not a form field: {a: data-a, k: data-k, v: data-v, i: data-i, f: data-f}
//   input   input/textarea with data-a: {a, k, i, f: data-f or data-v, v: value (an integer for type=number), l: value}.
//           Repaints only when UI state other than drafts changed, so the caret stays put.
//   change  select / checkbox / radio with data-a: {a, k, i, f, v: the select's value or data-v}
//           input[type=file][data-f="file"]: read a backup, then the view shows s.restore (confirm: rstok, cancel: rstx)
//   submit  form[data-a], or form[data-f] (add -> addrow, log -> lsave, other names as they are): {a, k, i, ...named fields}
//   keydown ArrowUp/ArrowDown on [data-a="grab"]: up/down. Pointer drag on a grab handle reorders li[data-k] rows.
//   Escape closes the top overlay (restore, device remove, menu, log form, goal, notes, add form, editor, stopped timer).
//   [data-keep="name"] on an element that scrolls sideways: a repaint keeps its position.
// App actions (the rest go to core act): who k=<user>, notme, switch, day v=<YYYY-MM-DD>, reload, csv, backup,
//   rmok k=<device id>, qr, qrx, qrcopy, rstok; forms pair (fields dn, kind) and paste (field link).
import {act, viewOf, diff, applyPatch, queuePatch, UI0, isoOf, addDays, isDate, prog, sanitiseBackup, backupOf, csvOf, lbl, MON} from "./core.mjs";
import {qrSvgPath} from "./qr.mjs";

const root = document.getElementById("app");
const POLL = 4000, VCHECK = 60000, TOAST = 6500, NARROW = 700, MAXFILE = 20 * 1024 * 1024;  // a backup is the 10 MB document at most, with line breaks
const KINDS = ["phone", "tablet", "laptop", "desktop"];
const NET = "Can't reach the server. Try again in a moment.";
const USED = "This pairing link has been used or has run out. Ask for a new one.";
const TRIES = "Too many tries. Wait 15 minutes, then try again.";

let profiles = [], P = null, V = null, style = null, pick = null;   // P: the open person's profile, V: the view module
let st = null, server = null, queue = [], waiting = 0;             // st: core reducer state; server: last docs from the server
let flushing = null, polling = false, gen = 0;                      // gen counts sent patches, so a stale poll is not applied
let live = "on", update = 0, etags = {}, vbusy = false;  // etags: file -> ETag when first seen
let G = {view: "unpaired", err: "", busy: 0}, gToast = null, pairTok = null, pairInfo = null;
let devices = null, pairLink = null, qr = null, dragK = null, prevS = null, acted = 0, toastT = 0, wasNarrow = null;

/* ---------------- storage: per person "pd:<user>:<what>", never tokens (the cookie is httpOnly) ---------------- */
const key = (u, k) => `pd:${u}:${k}`;
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: the queue stays in memory */ } };
const forget = u => { for (const k of Object.keys(localStorage)) if (k.startsWith(`pd:${u}:`)) localStorage.removeItem(k); };

/* ---------------- network ---------------- */
class Gone extends Error {}  // 401: this device is no longer paired for that person
const api = (method, url, body) => fetch(url, {method, cache: "no-store", credentials: "same-origin",
  headers: method === "GET" || method === "HEAD" ? {} : {"Content-Type": "application/json"}, body: body === undefined ? undefined : JSON.stringify(body)});
async function userApi(method, path, body) {
  const u = P && P.id;
  if (!u) throw new Gone();
  const r = await api(method, `api/u/${u}/${path}`, body);
  if (r.status === 401) {
    forget(u);
    if (P && P.id === u) { pick = null; boot(`${P.name} is signed out on this device. Ask for a new pairing link to get back in.`); }
    throw new Gone();
  }
  return r;
}
function setLive(v) { if (live !== v) { live = v; paint(); } }

/* ---------------- boot, gate, picker ---------------- */
function readHash() {
  const m = /^#p=([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);  // the token never stays in the address bar
  if (m) pairTok = m[1];
  return !!m;
}

function closeUser() {
  P = st = server = devices = pairLink = qr = prevS = null;
  queue = []; waiting = 0;
}

async function boot(msg) {
  closeUser();
  let list;
  try { const r = await api("GET", "api/me"); if (!r.ok) throw new Error(); list = await r.json(); }
  catch { root.innerHTML = `<p class="boot" role="status">Can't reach the server. Trying again…</p>`; setTimeout(() => boot(msg), POLL); return; }
  profiles = Array.isArray(list) ? list : [];
  if (pairTok) return openPair();
  if (!profiles.length) return gate("unpaired", msg);
  const id = profiles.length === 1 ? profiles[0].id : profiles.some(p => p.id === pick) ? pick : null;
  if (id) return openUser(id, msg);
  gate("pick", msg);
}

async function gate(view, msg) {
  closeUser();
  G = {view, err: view === "unpaired" ? msg || "" : "", busy: 0};
  if (msg && view !== "unpaired") say(msg, false);
  await loadView(lsGet("pd:style", "sheet"));
  paint();
}

const guessKind = () => /iPad|Tablet/i.test(navigator.userAgent) ? "tablet" : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "phone" : "laptop";

async function openPair() {
  let r;
  try { r = await api("POST", "api/pair/peek", {token: pairTok}); } catch { pairTok = null; return gate("unpaired", NET); }
  if (!r.ok) { pairTok = null; return gate("unpaired", r.status === 429 ? TRIES : USED); }
  const j = await r.json(), kind = guessKind();
  pairInfo = {name: j.name, end: Date.now() + j.left * 1000, dn: `${j.name}'s ${kind}`.slice(0, 30), kind};
  gate("pair");
}

async function loadView(sty) {
  sty = sty === "diary" ? "diary" : "sheet";  // the allowlist: two styles, nothing else is ever imported
  if (V && style === sty) return;
  let css = document.getElementById("vcss");
  if (!css) { css = document.createElement("link"); css.rel = "stylesheet"; css.id = "vcss"; document.head.append(css); }
  const loaded = new Promise(ok => { css.onload = css.onerror = ok; });
  css.href = `static/view-${sty}.css`;
  [V] = await Promise.all([sty === "diary" ? import("./view-diary.mjs") : import("./view-sheet.mjs"), loaded]);
  style = sty;
  lsSet("pd:style", sty);
  document.documentElement.dataset.style = sty;
  document.getElementById("ico").href = `static/icons/${sty}.svg`;
  document.getElementById("tico").href = `static/icons/${sty}-180.png`;
  document.getElementById("mf").href = `static/manifest-${sty}.webmanifest`;
  checkVersion();  // note this style's files as they are now
}

async function openUser(id, msg) {
  const p = profiles.find(x => x.id === id);
  if (!p) return boot();
  closeUser();
  await loadView(p.style);
  P = p; pick = id;
  queue = lsGet(key(id, "q"), []);
  if (!Array.isArray(queue)) queue = [];
  waiting = queue.length;
  let r;
  try { r = await userApi("GET", "state"); if (!r.ok) throw new Error(); server = await r.json(); }
  catch (e) { if (e instanceof Gone) return; P = null; root.innerHTML = `<p class="boot" role="status">Can't reach the server. Trying again…</p>`; setTimeout(() => openUser(id, msg), POLL); return; }
  if (!P || P.id !== id) return;
  const today = isoOf(Date.now());
  st = {me: null, shared: null, profile: p, date: today, today, ui: {...UI0(today), timer: lsGet(key(id, "timer"), null)}};
  rebuild();
  document.title = `${p.name.toLowerCase()}/day`;
  live = "on";
  if (msg) say(msg); else paint();
  flush();
}

/* ---------------- sync: local state = server docs + queued merge patches ---------------- */
function rebuild() {
  let me = server.me, sh = server.shared;
  for (const p of queue) { if (p.me) me = applyPatch(me, p.me); if (p.shared) sh = applyPatch(sh, p.shared); }
  st = {...st, me, shared: sh};
}

function saveQueue() { lsSet(key(P.id, "q"), queue.length ? queue : null); if (!queue.length) waiting = 0; }

// what a refused patch held, in the user's words (days whose only change is their sum are left out)
function lost(p) {
  const me = p.me || {}, sh = p.shared || {}, days = new Set();
  for (const x of [me.days, sh.days]) for (const [d, v] of Object.entries(x || {})) if (!v || Object.keys(v).some(f => f !== "sum")) days.add(d);
  const what = [...[...days].sort().map(lbl), ...(me.rows || me.order || sh.rows ? ["the plan"] : []), ...(me.prefs ? ["settings"] : []),
    ...(me.log || me.logGoals ? ["the finished log"] : [])];
  return `The server refused changes to ${what.join(", ") || "this page"}, so they were undone.`;
}

// one patch at a time, oldest first; resolves when the queue is empty or the server cannot be reached
function flush() {
  if (flushing || !queue.length || !P) return flushing || Promise.resolve();
  return flushing = (async () => {
    let stale = 0;
    try {
      while (queue.length && P) {
        const u = P.id, p = queue[0];
        let r;
        try { r = await userApi("PATCH", "state", p); } catch (e) { if (!(e instanceof Gone)) setLive("off"); return; }
        if (!P || P.id !== u) return;
        if (r.status >= 500 || r.status === 429) { setLive("busy"); return; }  // the server is there but busy: try again later
        queue = queue.slice(1); saveQueue(); gen++;
        if (r.ok) {
          // nothing else changed on the server (each sent part is one rev on): apply the patch here instead of downloading
          // both whole documents again
          const j = await r.json().catch(() => ({}));
          if (["me", "shared"].every(d => j[d] === server[d].rev + (p[d] ? 1 : 0)))
            server = {me: p.me ? {...applyPatch(server.me, p.me), rev: j.me} : server.me, shared: p.shared ? {...applyPatch(server.shared, p.shared), rev: j.shared} : server.shared};
          else stale = 1;
        } else { server = {...server, me: {...server.me, rev: -1}}; stale = 1; say(lost(p), false); }  // refused: reload the truth
        setLive("on");
      }
    } finally { flushing = null; if (stale) poll(); }
  })();
}

// shortcut: polling every 4 s while visible, SSE when edits must show on the other screen in under a second
async function poll() {
  if (!P || !server || polling) return;
  polling = true;
  const g = gen, u = P.id;
  let again = false;
  try {
    const r = await userApi("GET", `state?me=${server.me.rev}&sh=${server.shared.rev}`);
    if (!P || P.id !== u) return;
    if (r.status === 200) {
      const j = await r.json();
      if (g === gen && !flushing) {
        server = j;
        // only a real change repaints: a new rev alone (the answer to our own patch) would cut running animations short
        const docs = () => JSON.stringify([{...st.me, rev: 0}, {...st.shared, rev: 0}]), before = docs();
        rebuild();
        if (docs() !== before) { live = "on"; paint(); }
      } else if (!flushing) again = true;  // a patch landed meanwhile, so this answer may predate it (a running flush polls when done)
    } else if (r.status >= 500 || r.status === 429) { setLive("busy"); return; }
    else if (r.status !== 204) throw new Error(String(r.status));
    setLive("on");
  } catch (e) { if (!(e instanceof Gone)) setLive("off"); }
  finally { polling = false; }
  if (queue.length) flush();
  if (again) poll();
}

// a new version on the server: any file this page runs has a new ETag
async function checkVersion() {
  if (update || vbusy) return;
  vbusy = true;
  try {
    const files = ["./", "static/app.mjs", "static/core.mjs", "static/qr.mjs", "static/base.css", ...(style ? [`static/view-${style}.mjs`, `static/view-${style}.css`] : [])];
    const tags = await Promise.all(files.map(async f => (await fetch(f, {method: "HEAD", cache: "no-store"})).headers.get("ETag")));
    let changed = false;
    files.forEach((f, i) => { if (!tags[i]) return; if (!(f in etags)) etags[f] = tags[i]; else if (etags[f] !== tags[i]) changed = true; });
    if (changed) { update = 1; paint(); }
  } catch { /* offline: the poll shows it */ }
  vbusy = false;
}

/* ---------------- state for the view, paint ---------------- */
const left = end => Math.max(0, Math.ceil((end - Date.now()) / 1000));
const pad = n => String(n).padStart(2, "0");
const dayTxt = d => `${d.getDate()} ${MON[d.getMonth()]}` + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "");
function seen(sec) {
  const d = new Date(sec * 1000), t = isoOf(Date.now()), x = isoOf(d), hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
  return Date.now() - d < 120000 ? "now" : x === t ? "today " + hm : x === addDays(t, -1) ? "yesterday " + hm : dayTxt(d);
}
const fmtDev = d => ({id: d.id, name: d.name, kind: d.kind, me: d.me ? 1 : 0, seen: seen(d.seen), paired: dayTxt(new Date(d.paired * 1000))});
const linkState = () => pairLink && {link: pairLink.link, left: pairLink.out ? 0 : left(pairLink.end), out: pairLink.out ? 1 : 0};

function viewState() {
  const common = {sync: {live, queue: waiting}, update, profiles: profiles.map(({id, name, style, accent}) => ({id, name, style, accent}))};
  if (!st) return {...common, view: G.view, theme: lsGet("pd:theme", style === "diary" ? "light" : "dark"), toast: gToast,
    gate: {err: G.err, busy: G.busy, bad: G.bad ? 1 : 0}, pair: pairInfo && {...pairInfo, left: left(pairInfo.end), kinds: KINDS}};
  const s = viewOf(st, Date.now());
  return Object.assign(s, common, {devices, pairLink: linkState(), qr: pairLink && !pairLink.out ? qr : null, dragK, bump: 0,
    stickers: (P.stickers || []).map((c, i) => ({url: `api/u/${P.id}/stickers/${i}`, c}))});
}

const FATTR = ["a", "k", "i", "v", "f"];
function focusKey() {
  const el = document.activeElement;
  if (!el || !root.contains(el)) return null;
  const part = x => FATTR.map(n => x.dataset[n] != null ? `[data-${n}="${CSS.escape(x.dataset[n])}"]` : "").join("");
  let sel = el.tagName.toLowerCase() + part(el) + (el.name ? `[name="${CSS.escape(el.name)}"]` : "");
  if (el.form) sel = "form" + part(el.form) + " " + sel;
  if (!sel.includes("[")) return null;
  let a = null, b = null;
  try { a = el.selectionStart; b = el.selectionEnd; } catch { /* no caret in this kind of field */ }
  return {sel, a, b};
}

let paints = 0, drag = 0;
function paint() {
  if (!V || drag === 1) return drag && (drag = 2);  // a sticker is being dragged: paint when it is dropped
  const s = viewState(), f = focusKey(), narrow = root.clientWidth < NARROW;
  if (acted && prevS && st && prevS.date === s.date && prevS.view === s.view && s.view === "day" && prog(s) > prog(prevS)) s.bump = 1;
  acted = 0;
  // an iPhone may lay the page out while it is being replaced; a shorter page then drops the scroll position. Hold the
  // height until the new page has been drawn, and put the position back
  const same = prevS && s.view === prevS.view && s.date === prevS.date, y = scrollY, back = () => { if (same && scrollY < y - 1) scrollTo(0, y); };
  const side = [...root.querySelectorAll("[data-keep]")].map(e => [e.dataset.keep, e.scrollLeft]);
  root.style.minHeight = root.offsetHeight + "px";
  root.innerHTML = V.render(s, narrow);
  for (const [k, x] of side) { const e = x && root.querySelector(`[data-keep="${CSS.escape(k)}"]`); if (e) e.scrollLeft = x; }
  const turn = ++paints;
  requestAnimationFrame(() => requestAnimationFrame(() => { if (turn !== paints) return; root.style.minHeight = ""; back(); }));
  wasNarrow = narrow;
  document.documentElement.dataset.theme = s.theme;
  if (st) lsSet("pd:theme", s.theme);
  if (prevS && !same) scrollTo(0, 0); else back();
  const el = f && root.querySelector(f.sel);
  if (el) { el.focus({preventScroll: true}); try { if (f.a != null) el.setSelectionRange(f.a, f.b); } catch { /* not a text field */ } }
  if (V.afterPaint) V.afterPaint(root, s, prevS);
  prevS = s;
  if (st && (st.ui.newK || st.ui.lwin)) st = {...st, ui: {...st.ui, newK: null, lwin: null}};
  const bg = getComputedStyle(document.body).backgroundColor;
  if (bg && bg !== "rgba(0, 0, 0, 0)") document.getElementById("tc").content = bg;
}

function armToast() {
  clearTimeout(toastT);
  toastT = setTimeout(() => { gToast = null; if (st && st.ui.toast) st = {...st, ui: {...st.ui, toast: null}}; paint(); }, TOAST);
}
function say(m, repaint = true) {
  if (st) st = {...st, ui: {...st.ui, toast: {m, undo: false, at: Date.now()}}}; else gToast = {m, undo: false};
  armToast();
  if (repaint) paint();
}
const setUi = o => { st = {...st, ui: {...st.ui, ...o}}; };

/* ---------------- actions ---------------- */
function commit(next, repaint = true) {
  const p = {}, m = diff(st.me, next.me), sh = diff(st.shared || {}, next.shared || {});
  if (Object.keys(m).length) p.me = m;
  if (Object.keys(sh).length) p.shared = sh;
  // queue[0] is on its way while a flush runs: fold only into patches not sent yet, or the change is lost
  if (p.me || p.shared) { queue = flushing && queue.length === 1 ? [...queue, p] : queuePatch(queue, p); waiting++; saveQueue(); }
  const was = st;
  st = next;
  if (JSON.stringify(next.ui.timer) !== JSON.stringify(was.ui.timer)) lsSet(key(P.id, "timer"), next.ui.timer);
  if (next.ui.toast && !next.ui.toast.at) { next.ui.toast.at = Date.now(); armToast(); }
  if (next.ui.view === "devices" && was.ui.view !== "devices") loadDevices();
  if (repaint) paint();
  if (p.me || p.shared) flush();
}

function dispatch(a, input = false) {
  if (Object.hasOwn(APP, a.a)) return APP[a.a](a);
  if (a.a === "undo" && st && st.ui.undo && st.ui.undo.put) return unrestore();
  if (!st) return;
  const next = act(st, {...a, now: Date.now()});
  if (next === st) return;
  acted = 1;
  const ui = u => JSON.stringify({...u, addDraft: 0, ldraft: 0, cydraft: 0});
  commit(next, !input || ui(st.ui) !== ui(next.ui));
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

async function loadDevices() {
  try {
    const r = await userApi("GET", "devices");
    if (!r.ok) throw new Error(String(r.status));
    devices = (await r.json()).sort((a, b) => b.me - a.me || b.seen - a.seen).map(fmtDev);
  } catch (e) { if (e instanceof Gone) return; devices = false; }
  paint();
}

async function readBackup(input) {
  const file = input.files[0];
  input.value = "";
  if (!file || !st) return;
  if (file.size > MAXFILE) return say("That file is too big for a backup.");
  let o;
  try { o = JSON.parse(await file.text()); } catch { return say("That file is not a pawday backup."); }
  const x = sanitiseBackup(o, P);
  if (typeof x === "string") return say(x);
  dispatch({a: "restore", data: x});
}

// the whole own document by PUT (a restore and its undo: as a PATCH it could pass the 256 KB limit); true once stored
async function putMe(me, refused) {
  const {rev, ...doc} = me;
  gen++;  // polls already running may hold the old document: ignore them
  let r;
  try { r = await userApi("PUT", "state", doc); } catch (e) { if (!(e instanceof Gone)) say(NET); return false; }
  if (!r.ok) { say(r.status >= 500 || r.status === 429 ? "Can't reach the server. Nothing changed; try again in a moment." : refused); return false; }
  const nrev = (await r.json()).me;
  gen++;
  server = {...server, me: {...structuredClone(doc), rev: nrev}};
  return true;
}

// undo of a restore puts back the document from before it
async function unrestore() {
  await flush();
  if (queue.length) return say("Undoing needs a connection. Try again when you're back online.");
  if (!await putMe(st.ui.undo.put, "The server refused that. Nothing changed.")) return;
  st = {...st, ui: {...st.ui, undo: null, toast: null}};
  rebuild();
  paint();
}

const APP = {
  who: a => profiles.some(p => p.id === a.k) && openUser(a.k),
  notme: () => { pairTok = pairInfo = null; boot(); },
  switch: () => { if (profiles.length > 1) { pick = null; gate("pick"); } },
  day: a => { if (!st || !isDate(a.v)) return; st = {...st, date: a.v, ui: {...st.ui, view: "day", menu: null, pickDay: 0, ydOpen: 0}}; paint(); },
  reload: () => location.reload(),
  csv: () => { if (!st) return; const s = viewOf(st, Date.now()), name = `${P.id}-day-${s.year}.csv`; download(name, csvOf(s), "text/csv"); say(`downloaded ${name} · ${s.yearOf.length} days`); },
  backup: () => {
    if (!st) return;
    const d = new Date(), name = `${P.id}-day-backup-${st.today}.json`;
    download(name, JSON.stringify(backupOf(st.me, `${dayTxt(d)} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`), null, 1), "application/json");
    say("downloaded " + name);
  },
  async rmok(a) {
    const d = (devices || []).find(x => x.id === a.k);
    if (!d) return;
    let r;
    try { r = await userApi("DELETE", `devices/${encodeURIComponent(d.id)}`); } catch (e) { if (!(e instanceof Gone)) say(NET); return; }
    if (d.me && r.ok) { const n = P.name; forget(P.id); pick = null; return boot(`Signed out of ${n} on this device.`); }
    setUi({rm: null});
    say(r.ok ? "removed " + d.name : r.status === 404 ? "That device is already gone." : NET);
    loadDevices();
  },
  async qr() {
    let r;
    try { r = await userApi("POST", "pair"); } catch (e) { if (!(e instanceof Gone)) say(NET); return; }
    if (!r.ok) return say(r.status === 409 ? "Three pairing links are still open. They run out within 15 minutes; make a new one then." : r.status === 429 ? "Too many links this hour. Try again later." : NET);
    const j = await r.json();
    pairLink = {link: j.link, end: Date.now() + j.left * 1000, out: 0};
    qr = qrSvgPath(j.link);
    paint();
  },
  async qrx() {
    try { const r = await userApi("POST", "pair/cancel"); if (!r.ok) throw new Error(); } catch (e) { if (!(e instanceof Gone)) say(NET); return; }
    pairLink = qr = null;
    say("link cancelled");
  },
  qrcopy: () => { if (pairLink) navigator.clipboard.writeText(pairLink.link).then(() => say("link copied"), () => say("Could not copy: select the link and copy it.")); },
  // restore replaces the whole own document with a PUT, after everything queued has been sent
  async rstok() {
    if (!st || !st.ui.restore) return;
    await flush();
    if (queue.length) return say("Restoring needs a connection. Try again when you're back online.");
    const old = st.me, next = act(st, {a: "rstok", now: Date.now()});
    if (!await putMe(next.me, "The server refused that backup. Nothing changed.")) return;
    st = {...st, ui: {...next.ui, undo: {put: old}}};
    rebuild();
    if (st.ui.toast) { st.ui.toast.at = Date.now(); armToast(); }
    acted = 1;
    paint();
  },
  async pair(a) {
    const name = String(a.dn || "").trim().slice(0, 30), kind = KINDS.includes(a.kind) ? a.kind : pairInfo && pairInfo.kind;
    if (!pairTok || !name || G.busy) return;
    G.busy = 1; paint();
    let r;
    try { r = await api("POST", "api/pair/claim", {token: pairTok, name, kind}); } catch { G.busy = 0; say(NET); return; }
    // the link is still good when the device limit refused it: stay here, so pairing can go on once a device is removed
    if (r.status === 409) { G.busy = 0; return say(`${pairInfo.name} already has 10 devices. Ask them to remove one in my devices, then try again.`); }
    pairTok = pairInfo = null;
    if (r.ok) { pick = (await r.json()).user; return boot(); }
    boot(r.status === 429 ? TRIES : USED);
  },
  paste: a => {
    const t = String(a.link || "").trim(), m = /#p=([A-Za-z0-9_-]{43})$/.exec(t) || /^([A-Za-z0-9_-]{43})$/.exec(t);
    if (!m) { G.err = "That isn't a pairing link. Copy the whole link and paste it again."; G.bad = 1; return paint(); }
    pairTok = m[1]; G.err = ""; G.bad = 0;
    openPair();
  },
};

/* ---------------- events ---------------- */
const FORMS = {add: "addrow", log: "lsave"};
root.addEventListener("click", e => {
  const b = e.target.closest("[data-a]");
  if (!b || !root.contains(b) || b.disabled || b.matches("input,textarea,select,form")) return;
  const d = b.dataset;
  dispatch({a: d.a, k: d.k, v: d.v, i: d.i, f: d.f});
  if (d.to) root.querySelector(d.to)?.scrollIntoView();
});
root.addEventListener("input", e => {
  const t = e.target, d = t.dataset;
  if (!d.a || t.matches("select,[type=checkbox],[type=radio],[type=file]")) return;
  dispatch({a: d.a, k: d.k, i: d.i, f: d.f ?? d.v, v: t.type === "number" ? (t.value === "" ? null : Math.trunc(+t.value)) : t.value, l: t.value}, true);
});
root.addEventListener("change", e => {
  const t = e.target, d = t.dataset;
  if (t.matches('input[type=file][data-f="file"]')) return readBackup(t);
  if (!d.a || !t.matches("select,[type=checkbox],[type=radio]")) return;
  dispatch({a: d.a, k: d.k, i: d.i, f: d.f, v: t.matches("select") ? t.value : d.v ?? t.value});
});
root.addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, d = f.dataset, a = d.a || FORMS[d.f] || d.f;
  if (!a) return;
  const x = Object.fromEntries([...new FormData(f)].filter(([, v]) => typeof v === "string"));
  dispatch({...x, a, k: d.k ?? x.k, i: d.i ?? x.i});
});
// edit plan: arrow keys on the dots move a row, dragging the dots moves it too
root.addEventListener("keydown", e => {
  const g = e.target.closest('[data-a="grab"]');
  if (!g || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
  e.preventDefault();
  dispatch({a: e.key === "ArrowUp" ? "up" : "down", k: g.dataset.k});
});
root.addEventListener("pointerdown", e => {
  const g = e.target.closest('[data-a="grab"]');
  if (!g || e.button || !st) return;
  e.preventDefault();
  const k = g.dataset.k;
  dragK = k; paint();
  const mid = el => { const b = el.getBoundingClientRect(); return b.top + b.height / 2; };
  const mv = ev => {
    const li = [...root.querySelectorAll("li[data-k]")].filter(x => x.querySelector('[data-a="grab"]')), i = li.findIndex(x => x.dataset.k === k);
    if (li[i - 1] && ev.clientY < mid(li[i - 1])) dispatch({a: "up", k});
    else if (li[i + 1] && ev.clientY > mid(li[i + 1])) dispatch({a: "down", k});
  };
  const end = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); dragK = null; paint(); };
  addEventListener("pointermove", mv); addEventListener("pointerup", end); addEventListener("pointercancel", end);
});
// sticker page: drag a sticker, or move the chosen one with the arrow keys
root.addEventListener("pointerdown", e => {
  const g = e.target.closest("[data-drag]");
  if (!g || e.button || !st || drag) return;
  const box = g.parentElement.getBoundingClientRect(), i = g.dataset.i, x0 = e.clientX, y0 = e.clientY, l = parseFloat(g.style.left), t = parseFloat(g.style.top);
  let at = null;
  const lim = v => Math.max(0, Math.min(100, v));
  const mv = ev => {
    if (ev.pointerId !== e.pointerId || !at && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
    drag = drag || 1;
    at = [lim(l + 100 * (ev.clientX - x0) / box.width), lim(t + 100 * (ev.clientY - y0) / box.height)];
    g.style.left = at[0] + "%"; g.style.top = at[1] + "%";
  };
  const end = ev => {
    if (ev.pointerId !== e.pointerId) return;
    removeEventListener("pointermove", mv); removeEventListener("pointerup", end); removeEventListener("pointercancel", end);
    if (!at) return;
    const late = drag === 2;
    drag = 0;
    addEventListener("click", c => { c.stopPropagation(); c.preventDefault(); }, {capture: true, once: true});  // the drop is not a tap
    setTimeout(() => dispatchEvent(new MouseEvent("click", {cancelable: true})), 60);  // no click followed: use the listener up
    dispatch({a: "pgsel", i, v: "1"});
    dispatch({a: "pgmove", i, x: at[0] * 10, y: at[1] * 10});
    if (late) paint();
  };
  addEventListener("pointermove", mv); addEventListener("pointerup", end); addEventListener("pointercancel", end);
});
root.addEventListener("keydown", e => {
  const g = e.target.closest("[data-drag]"), d = {ArrowUp: [0, -20], ArrowDown: [0, 20], ArrowLeft: [-20, 0], ArrowRight: [20, 0]}[e.key];
  if (!g || !d) return;
  e.preventDefault();
  dispatch({a: "pgmove", i: g.dataset.i, x: parseFloat(g.style.left) * 10 + d[0], y: parseFloat(g.style.top) * 10 + d[1]});
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !st) return;
  const u = st.ui, close = u.restore ? {a: "rstx"} : u.rm ? {a: "rmx"} : u.menu ? {a: "menu", k: u.menu} : u.ldraft ? {a: "lx"} : u.cydraft ? {a: "cyx"} : u.sthp ? {a: "sthelp"} : u.strk ? {a: "strows", k: u.strk} : u.pgi ? {a: "pgsel"}
    : u.lgo ? {a: "lgo", k: u.lgo} : u.nopen ? {a: "notes", k: u.nopen} : u.ydOpen ? {a: "ydopen"} : u.addOpen ? {a: "addx"}
    : u.editing ? {a: "edit", k: u.editing} : u.timer && !u.timer.run ? {a: "tclose"} : null;
  if (close) { e.preventDefault(); dispatch(close); }
});

/* ---------------- clocks ---------------- */
setInterval(() => {
  if (!st || !V) return;
  const t = st.ui.timer, now = Date.now(), today = isoOf(now);
  if (today !== st.today) { st = {...st, today, date: st.date === st.today ? today : st.date}; return paint(); }  // midnight
  if (t && t.run && t.end <= now) return dispatch({a: "tdue"});
  if (pairLink && !pairLink.out && pairLink.end <= now) { pairLink.out = 1; return paint(); }
  if (prevS && V.tick && ((t && t.run) || (pairLink && !pairLink.out)))
    V.tick(root, {...prevS, timer: t && {...t, left: t.run ? left(t.end) : t.left}, pairLink: linkState()});
}, 1000);
setInterval(() => { if (document.visibilityState === "visible") poll(); }, POLL);
setInterval(() => { if (document.visibilityState === "visible") checkVersion(); }, VCHECK);
const wake = () => { poll(); checkVersion(); if (st && st.ui.view === "devices" && devices === false) loadDevices(); };
addEventListener("focus", wake);
addEventListener("online", wake);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wake(); });
addEventListener("resize", () => { if ((root.clientWidth < NARROW) !== wasNarrow) paint(); });
addEventListener("hashchange", () => { if (readHash()) openPair(); });

readHash();
boot().then(checkVersion);
