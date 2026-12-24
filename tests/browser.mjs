// Browser tests: headless Edge driven over the DevTools protocol (CDP). Each page gets its own browser context
// (cookies and storage), so two contexts act as two devices.
// usage: node tests/browser.mjs <empty profile dir> <url> <suite>
//   url: the fixture's URL (python tests/serve_fixture.py [--test-view] prints it). Suites: shell (needs --test-view),
//   sheet and diary (tests/suite-<style>.mjs, without --test-view).
// Add a suite: write `async function name(T)` using the helpers on T, add it to SUITES. Ends with "all passed" or
// "N failed"; JS errors, console errors, dialogs and CSP violations on any page count as a failure.
import {spawn, execFileSync} from "node:child_process";
import {readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {QrCode} from "../static/qr.mjs";

const EDGE = process.env.EDGE || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const [PROFILE, URL0, SUITE] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const J = JSON.stringify;

/* ---------------- results ---------------- */
let fails = 0;
const errors = [];
function check(name, got, want) {
  const ok = J(got) === J(want);
  if (!ok) fails++;
  console.log((ok ? "ok   " : "FAIL ") + name + " got " + J(got) + (ok ? "" : " want " + J(want)));
}

/* ---------------- the browser and its pages ---------------- */
let ws, msgId = 0;
const waiting = {}, listeners = [];
const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
  const i = ++msgId;
  waiting[i] = m => m.error ? no(new Error(method + ": " + m.error.message)) : ok(m.result);
  ws.send(J({id: i, method, params, ...(sessionId ? {sessionId} : {})}));
});

async function launch() {
  if (!PROFILE || !URL0 || !SUITES[SUITE]) { console.log("usage: node tests/browser.mjs <empty profile dir> <url> <" + Object.keys(SUITES).join("|") + ">"); process.exit(2); }
  const edge = spawn(EDGE, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0",
    "--user-data-dir=" + PROFILE, "about:blank"], {stdio: "ignore"});
  const portFile = join(PROFILE, "DevToolsActivePort");
  for (let i = 0; i < 80 && !existsSync(portFile); i++) await sleep(250);
  const [port, path] = readFileSync(portFile, "utf8").split("\n");
  ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && waiting[m.id]) { waiting[m.id](m); delete waiting[m.id]; return; }
    for (const f of listeners) f(m);
  };
  return edge;
}

// a fixed clock that still runs: Date starts at `iso` (local time) and advances with real time
const dateShim = iso => `(()=>{const D=Date,t0=D.parse(${J(iso)}),p0=performance.now(),now=()=>Math.round(t0+performance.now()-p0);
  class F extends D{constructor(...a){super(...(a.length?a:[now()]))}static now(){return now()}}globalThis.Date=F})()`;

async function newPage(name) {
  const {browserContextId} = await send("Target.createBrowserContext");
  const {targetId} = await send("Target.createTarget", {url: "about:blank", browserContextId});
  const {sessionId} = await send("Target.attachToTarget", {targetId, flatten: true});
  const S = (method, params) => send(method, params, sessionId);
  listeners.push(m => {
    if (m.sessionId !== sessionId) return;
    const p = m.params;
    if (m.method === "Runtime.exceptionThrown") errors.push(`${name}: ${(p.exceptionDetails.exception?.description || p.exceptionDetails.text).split("\n")[0]}`);
    if (m.method === "Runtime.consoleAPICalled" && p.type === "error") errors.push(`${name} console: ${p.args.map(a => a.value ?? a.description).join(" ")}`);
    if (m.method === "Page.javascriptDialogOpening") { errors.push(`${name} dialog: ${p.message}`); S("Page.handleJavaScriptDialog", {accept: true}); }
  });
  await S("Runtime.enable");
  await S("Page.enable");
  await S("Page.addScriptToEvaluateOnNewDocument", {source: `addEventListener("securitypolicyviolation",e=>console.error("CSP blocked "+e.violatedDirective+" "+e.blockedURI))`});
  const ev = async x => {
    const r = await S("Runtime.evaluate", {expression: x, returnByValue: true, awaitPromise: true});
    if (r.exceptionDetails) throw new Error("eval: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]);
    return r.result.value;
  };
  const P = {
    name, S, ev, browserContextId,
    goto: url => S("Page.navigate", {url}),
    reload: () => S("Page.reload"),
    clock: iso => S("Page.addScriptToEvaluateOnNewDocument", {source: dateShim(iso)}),
    // wait until the expression is truthy; throws (ending the suite) after `ms`
    async until(x, ms = 8000) {
      const t = Date.now();
      while (Date.now() - t < ms) { try { const v = await ev(x); if (v) return v; } catch { /* page is navigating */ } await sleep(100); }
      throw new Error(`${name}: timed out waiting for ${x}`);
    },
    click: sel => ev(`(()=>{const e=document.querySelector(${J(sel)});if(!e)throw new Error("missing "+${J(sel)});e.click();return 1})()`),
    text: sel => ev(`(document.querySelector(${J(sel)})||{textContent:null}).textContent`),
    submit: (sel, fields) => ev(`(()=>{const f=document.querySelector(${J(sel)});for(const [k,v] of Object.entries(${J(fields)}))f.elements[k].value=v;f.requestSubmit();return 1})()`),
    key: key => S("Input.dispatchKeyEvent", {type: "keyDown", key, code: key, windowsVirtualKeyCode: {Escape: 27}[key] || 0}),
    async setFile(sel, file) {
      const {result} = await S("Runtime.evaluate", {expression: `document.querySelector(${J(sel)})`});
      await S("DOM.setFileInputFiles", {files: [file], objectId: result.objectId});
    },
    downloads: dir => send("Browser.setDownloadBehavior", {behavior: "allow", browserContextId, downloadPath: dir}),
    // CDP events of this page, e.g. on("Fetch.requestPaused", params => ...)
    on: (method, f) => listeners.push(m => { if (m.sessionId === sessionId && m.method === method) f(m.params); }),
  };
  return P;
}

/* ---------------- the fixture (tests/serve_fixture.py) ---------------- */
function fixture() {
  const f = join(tmpdir(), `pawday-fixture-${new URL(URL0).port}.json`);
  if (!existsSync(f)) throw new Error("no fixture on that port: start python tests/serve_fixture.py first");
  const fx = JSON.parse(readFileSync(f, "utf8"));
  return {
    ...fx,
    // a fresh one-time pairing link from the server's own CLI
    link: user => execFileSync(fx.python, ["-I", join(fx.app, "server.py"), "pair", user],
      {env: {...process.env, DAY_CONFIG: fx.conf, DAY_DATA: fx.data}, encoding: "utf8"}).trim(),
    // stop | start | restart the server; returns once done
    async ctl(cmd) {
      writeFileSync(fx.ctl, cmd);
      for (let i = 0; i < 100 && existsSync(fx.ctl); i++) await sleep(100);
      if (existsSync(fx.ctl)) throw new Error("fixture did not do " + cmd);
    },
  };
}

/* ---------------- a QR reader for a clean module grid (no image processing) ---------------- */
// Reads the format bits, unmasks, walks the zigzag, de-interleaves the blocks and parses one byte-mode segment.
// Block counts come from the encoder's tables (the standard's tables); everything else follows ISO 18004.
function qrDecode(grid) {
  const N = grid.length, ver = (N - 17) / 4, at = (x, y) => grid[y][x];
  const fpos = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  const fb = fpos.reduce((v, [x, y], i) => v | (at(x, y) ? 1 << i : 0), 0), data = (fb ^ 0x5412) >> 10;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
  if ((((data << 10) | rem) ^ 0x5412) !== fb) throw new Error("bad format bits");
  const ecl = {1: 0, 0: 1, 3: 2, 2: 3}[data >> 3], mask = data & 7;
  const fn = Array.from({length: N}, () => Array(N).fill(false));
  const mark = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) fn[y][x] = true; };
  mark(0, 0, 9, 9); mark(N - 8, 0, 8, 9); mark(0, N - 8, 9, 8); mark(6, 0, 1, N); mark(0, 6, N, 1);
  if (ver > 1) {
    const num = Math.floor(ver / 7) + 2, step = Math.floor((ver * 8 + num * 3 + 5) / (num * 4 - 4)) * 2, pos = [6];
    for (let p = N - 7; pos.length < num; p -= step) pos.splice(1, 0, p);
    for (const a of pos) for (const b of pos) if (!(a === 6 && b === 6) && !(a === 6 && b === N - 7) && !(a === N - 7 && b === 6)) mark(a - 2, b - 2, 5, 5);
  }
  if (ver >= 7) { mark(N - 11, 0, 3, 6); mark(0, N - 11, 6, 3); }
  const M = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0][mask];
  const bits = [];
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? N - 1 - v : v;
      if (!fn[y][x]) bits.push(at(x, y) !== M(x, y));
    }
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((v, b) => v * 2 + (b ? 1 : 0), 0));
  const nb = QrCode.NUM_ERROR_CORRECTION_BLOCKS[ecl][ver], ec = QrCode.ECC_CODEWORDS_PER_BLOCK[ecl][ver];
  const sd = Math.floor(bytes.length / nb) - ec, short = nb - bytes.length % nb, blocks = Array.from({length: nb}, () => []);
  let p = 0;
  for (let i = 0; i <= sd; i++) for (let j = 0; j < nb; j++) if (i < sd || j >= short) blocks[j].push(bytes[p++]);
  const d = blocks.flat();
  let bp = 0;
  const rd = n => { let v = 0; for (let i = 0; i < n; i++, bp++) v = v * 2 + ((d[bp >> 3] >> (7 - (bp & 7))) & 1); return v; };
  if (rd(4) !== 4) throw new Error("not a byte-mode segment");
  const len = rd(ver < 10 ? 8 : 16);
  return new TextDecoder().decode(new Uint8Array(Array.from({length: len}, () => rd(8))));
}
// the module grid of the SVG app.mjs draws: one "M{x},{y}h1v1h-1z" per dark module, 4 modules of quiet zone
function gridOf(viewBox, d) {
  const n = +viewBox.split(" ")[2] - 8, g = Array.from({length: n}, () => Array(n).fill(false));
  for (const [, x, y] of d.matchAll(/M(\d+),(\d+)h1v1h-1z/g)) g[y - 4][x - 4] = true;
  return g;
}

/* ---------------- suite: shell (B1-B15) ---------------- */
async function shell() {
  const FX = fixture(), A = await newPage("A"), B = await newPage("B"), DAY = "2026-12-10", dl = join(PROFILE, "downloads");
  const user = P => P.ev(`(document.querySelector("#day")||{dataset:{}}).dataset.user||null`);
  const serverDay = (P, u) => P.ev(`fetch("api/u/${u}/state").then(r=>r.json()).then(j=>(j.me.days[${J(DAY)}]||{}).ticks||{})`);
  const lsKeys = (P, u) => P.ev(`Object.keys(localStorage).filter(k=>k.startsWith("pd:${u}:"))`);
  await A.clock(DAY + "T09:00:00");

  // B1 gate on an unpaired device
  await A.goto(URL0);
  await A.until(`document.querySelector("#unpaired")`);
  check("B1 api/me is empty on an unpaired device", await A.ev(`fetch("api/me").then(r=>r.json())`), []);
  check("B1 the gate shows", await A.text("#unpaired h1"), "This device isn't paired yet");

  // B2 a pasted non-link is refused
  await A.submit("#unpaired form", {link: "hello"});
  await A.until(`document.querySelector("#err")`);
  check("B2 pasted text that is no link is refused", (await A.text("#err")).includes("isn't a pairing link"), true);

  // B3 pair by link
  const alex1 = FX.link("leon"), tok = alex1.split("#p=")[1];
  await A.goto("about:blank");
  await A.goto(alex1);
  await A.until(`document.querySelector("#pair")`);
  check("B3 the pairing screen names the person", await A.text("#pair h1"), "Pair this device as Leon?");
  check("B3 the token left the address bar", await A.ev("location.hash"), "");
  check("B3 the token is not in localStorage", await A.ev(`JSON.stringify(localStorage).includes(${J(tok)})`), false);
  await A.click("#claim");
  await A.until(`document.querySelector("#day")`);
  check("B3 the paired device opens Leon's day", await user(A), "leon");
  check("B3 the device cookie is httpOnly", await A.ev("document.cookie"), "");
  check("B3 the fixed clock sets the day", (await A.text("#day h1")).includes(DAY), true);
  check("B3 the sheet manifest and icon are in place", await A.ev(`[document.querySelector("#mf").getAttribute("href"),document.querySelector("#ico").getAttribute("href")]`),
    ["static/manifest-sheet.webmanifest", "static/icons/sheet.svg"]);

  // B4 a used link is refused on another device
  await B.goto(alex1);
  await B.until(`document.querySelector("#unpaired #err")`);
  check("B4 a used link is refused", (await B.text("#err")).includes("used or has run out"), true);

  // B5 picker with two people on one device (the second link arrives as a hash change on the open page)
  await A.goto(FX.link("jill"));
  await A.until(`document.querySelector("#pair")`);
  check("B5 the second link is for Jill", await A.text("#pair h1"), "Pair this device as Jill?");
  await A.click("#claim");
  await A.until(`document.querySelector("#day")?.dataset.user==="jill"`);
  check("B5 Jill's view and icon load", await A.ev(`[document.documentElement.dataset.style,document.querySelector("#ico").getAttribute("href")]`), ["diary", "static/icons/diary.svg"]);
  await A.reload();
  await A.until(`document.querySelector("#pick")`);
  check("B5 a device paired for two people asks who", await A.ev(`[...document.querySelectorAll("#pick button")].map(b=>b.textContent)`), ["Leon", "Jill"]);
  await A.click('[data-a=who][data-k=leon]');
  await A.until(`document.querySelector("#day")?.dataset.user==="leon"`);
  await A.click("[data-a=switch]");
  await A.until(`document.querySelector("#pick")`);
  await A.click('[data-a=who][data-k=leon]');
  await A.until(`document.querySelector("#day")?.dataset.user==="leon"`);
  check("B5 switch goes back to the picker and on", await user(A), "leon");

  // B6 a tick reaches the server
  await A.click('[data-a=tick][data-k=wake]');
  await A.until(`document.querySelector('[data-a=tick][data-k=wake]').getAttribute("aria-pressed")==="true" && !localStorage.getItem("pd:leon:q")`);
  check("B6 the tick is on the server", (await serverDay(A, "leon")).wake, 1);
  check("B6 the status says in sync", await A.text("#sync"), "live · in sync");

  // B7 offline queue: the server goes away, a change waits, the server comes back, the change is sent
  await FX.ctl("stop");
  await A.click('[data-a=tick][data-k=bed]');
  await A.until(`document.querySelector("#sync").textContent.startsWith("offline")`);
  check("B7 offline status counts the waiting change", await A.text("#sync"), "offline · 1 changes will sync");
  check("B7 the change waits in localStorage", await A.ev(`JSON.parse(localStorage.getItem("pd:leon:q")).length`), 1);
  await FX.ctl("start");
  await A.until(`document.querySelector("#sync").textContent==="live · in sync" && !localStorage.getItem("pd:leon:q")`, 15000);
  check("B7 the queued tick reached the server", (await serverDay(A, "leon")).bed, 1);

  // B8 pairing link with a real QR code
  await A.click('[data-a=go][data-k=devices]');
  await A.until(`document.querySelectorAll("#devices li").length===1`);
  check("B8 devices list this device", (await A.text("#devices li")).includes("(this device)"), true);
  await A.click("[data-a=qr]");
  await A.until(`document.querySelector("#link")`);
  const link = await A.text("#link"), [vb, d] = await A.ev(`[document.querySelector("#qr").getAttribute("viewBox"),document.querySelector("#qr path").getAttribute("d")]`);
  check("B8 the link opens this app", /^.+#p=[A-Za-z0-9_-]{43}$/.test(link) && link.startsWith(URL0), true);
  check("B8 the drawn QR code decodes to the link", qrDecode(gridOf(vb, d)) === link, true);
  const c1 = +await A.text(".qrc");
  await sleep(2200);
  check("B8 the link countdown runs", c1 - +await A.text(".qrc") >= 1, true);

  // B9 a second device pairs by pasting that link
  await B.submit("#unpaired form", {link: "  " + link + " "});
  await B.until(`document.querySelector("#pair")`);
  await B.click("#claim");
  await B.until(`document.querySelector("#day")?.dataset.user==="leon"`);
  check("B9 the pasted link pairs a second device", await user(B), "leon");

  // B10 devices: both listed, remove the other one
  await A.click('[data-a=go][data-k=day]');
  await A.click('[data-a=go][data-k=devices]');
  await A.until(`document.querySelectorAll("#devices li").length===2`);
  const other = await A.ev(`[...document.querySelectorAll("#devices li")].find(li=>!li.textContent.includes("(this device)")).dataset.id`);
  await B.ev(`localStorage.setItem("pd:leon:probe","1")`);
  await A.click(`[data-a=rmdev][data-k="${other}"]`);
  await A.click(`[data-a=rmok][data-k="${other}"]`);
  await A.until(`document.querySelectorAll("#devices li").length===1`);
  check("B10 the other device is removed", (await A.text("#toast")).startsWith("removed "), true);

  // B11 the removed device gets 401 on its next request and clears its local data
  await B.ev(`dispatchEvent(new Event("focus"))`);
  await B.until(`document.querySelector("#unpaired")`);
  check("B11 the removed device is back at the gate", (await B.text("#err")).includes("signed out"), true);
  check("B11 its local data for that person is gone", await lsKeys(B, "leon"), []);

  // B12 sign out this device for one person
  await A.click('[data-a=go][data-k=day]');
  await A.click("[data-a=switch]");
  await A.until(`document.querySelector("#pick")`);
  await A.click('[data-a=who][data-k=jill]');
  await A.until(`document.querySelector("#day")?.dataset.user==="jill"`);
  await A.click('[data-a=go][data-k=devices]');
  await A.until(`document.querySelectorAll("#devices li").length===1`);
  const mine = await A.ev(`document.querySelector("#devices li").dataset.id`);
  await A.click(`[data-a=rmdev][data-k="${mine}"]`);
  await A.click(`[data-a=rmok][data-k="${mine}"]`);
  await A.until(`document.querySelector("#day")?.dataset.user==="leon"`);
  check("B12 signing out opens the person still paired", await A.text("#toast"), "Signed out of Jill on this device.");
  check("B12 api/me lists only Leon", await A.ev(`fetch("api/me").then(r=>r.json()).then(a=>a.map(p=>p.id))`), ["leon"]);
  check("B12 Jill's local data is gone", await lsKeys(A, "jill"), []);

  // B13 a new version on the server shows a reload notice
  appendFileSync(join(FX.app, "static", "app.mjs"), "\n// changed by the browser test\n");
  await FX.ctl("restart");
  await A.ev(`dispatchEvent(new Event("focus"))`);
  await A.until(`document.querySelector("#update")`);
  check("B13 the reload notice shows", (await A.text("#update")).includes("new version"), true);
  await A.click("[data-a=reload]");
  await sleep(300);
  await A.until(`document.querySelector("#day") && !document.querySelector("#update")`);
  check("B13 after reload the notice is gone", await user(A), "leon");

  // B14 CSV and backup downloads
  mkdirSync(dl, {recursive: true});
  await A.downloads(dl);
  await A.click("[data-a=csv]");
  const csv = join(dl, "leon-day-2026.csv"), bk = join(dl, `leon-day-backup-${DAY}.json`);
  for (let i = 0; i < 50 && !existsSync(csv); i++) await sleep(100);
  check("B14 the CSV downloads", existsSync(csv) && readFileSync(csv, "utf8").startsWith("date,done_pct,"), true);
  await A.click("[data-a=backup]");
  for (let i = 0; i < 50 && !existsSync(bk); i++) await sleep(100);
  const backup = existsSync(bk) ? JSON.parse(readFileSync(bk, "utf8")) : {};
  check("B14 the backup downloads", [backup.app, !!backup.rows?.wake, (backup.days?.[DAY]?.ticks || {}).bed], ["pawday", true, 1]);

  // B15 restore: a hostile label stays text, Escape closes the confirm, the PUT replaces the document
  const evil = "<img src=x id=pwn onerror=alert(1)>";
  backup.rows.wake.l = evil;
  const hostile = join(dl, "hostile.json");
  writeFileSync(hostile, J(backup));
  await A.setFile('input[data-f="file"]', hostile);
  await A.until(`document.querySelector("#restore")`);
  await A.key("Escape");
  await A.until(`!document.querySelector("#restore")`);
  check("B15 Escape closes the restore confirm", await A.ev(`!document.querySelector("#restore")`), true);
  await A.setFile('input[data-f="file"]', hostile);
  await A.until(`document.querySelector("#restore")`);
  await A.click("[data-a=rstok]");
  await A.until(`(document.querySelector("#toast")||{}).textContent?.startsWith("restored backup from")`);
  check("B15 the hostile label shows as text", await A.text('[data-a=tick][data-k=wake]'), evil);
  check("B15 no element came out of it", await A.ev(`!!document.querySelector("#pwn")`), false);
  check("B15 the server holds the restored document", await A.ev(`fetch("api/u/leon/state").then(r=>r.json()).then(j=>j.me.rows.wake.l)`), evil);
}

const SUITES = {shell};
// the view suites live in tests/suite-<style>.mjs: export default async function (T), T holds the helpers below
const T = {check, newPage, fixture, sleep, J, send, errors, PROFILE, URL0};
for (const n of ["sheet", "diary", "pair2"]) SUITES[n] = async () => (await import(`./suite-${n}.mjs`)).default(T);

/* ---------------- run ---------------- */
const edge = await launch();
try { await SUITES[SUITE](); } catch (e) { fails++; console.log("FAIL " + (e.stack || e).toString().split("\n").slice(0, 3).join(" | ")); }
check("no JS errors, console errors, dialogs or CSP violations", errors, []);
console.log(fails ? `${fails} failed` : "all passed");
// the browser may drop the connection before it answers, so do not wait for the answer alone
try { await Promise.race([send("Browser.close"), sleep(3000)]); } catch { edge.kill(); }
process.exit(fails ? 1 : 0);
