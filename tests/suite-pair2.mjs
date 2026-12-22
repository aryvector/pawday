// Browser suite "pair2": both people at once against one real server (serve_fixture.py, no --test-view).
// A is Leon (sheet) and B is Jill (diary), each in its own browser context, paired through its own link; C is one device
// paired for both; D and E try a pairing link. Live sync is checked without nudging: the other screen must show a change
// within 6 s (the poll runs every 4 s). The shared rows are made here, by sharing Leon's own rows in edit plan.
import {readFileSync, existsSync, mkdirSync} from "node:fs";
import {join} from "node:path";

const DAY = "2026-12-10", NEXT = "2026-12-11", SYNC = 6000;  // DAY is a Thursday

export default async function pair2(T) {
  const {check, newPage, fixture, sleep, J, PROFILE} = T;
  const FX = fixture(), dl = join(PROFILE, "downloads");
  const A = await newPage("A"), B = await newPage("B");
  A.u = "leon"; B.u = "jill";

  // ---------------- helpers, the same for both styles (they share the data attributes) ----------------
  const wait = async (P, x, ms = SYNC) => { try { await P.until(x, ms); return true; } catch { return false; } };
  const tk = k => `document.querySelector('[data-a=tick][data-k="${k}"]')`;
  const pressed = (P, k) => P.ev(`(${tk(k)}||{getAttribute:()=>null}).getAttribute("aria-pressed")`);
  const rowOf = k => `(document.querySelector('[data-k="${k}"]:is([data-a=tick],[data-a=paw],[data-a=lexp],[data-a=cinc])')?.closest("li")?.textContent??null)`;
  const row = (P, k) => P.ev(rowOf(k));
  const state = P => P.ev(`fetch("api/u/${P.u}/state").then(r=>r.json())`);
  const sday = async (P, d = DAY) => (await state(P)).shared.days[d] || {};
  const outs = m => Object.keys(m || {}).sort().map(i => m[i]);  // shared outings {outingId: userId}, ids in time order
  const mday = async (P, d = DAY) => (await state(P)).me.days[d] || {};
  const synced = (P, ms = 10000) => P.until(`!localStorage.getItem("pd:${P.u}:q") && document.querySelector(".live")?.textContent==="live · in sync"`, ms);
  const go = async (P, v) => { await P.click(`.menu [data-a=go][data-k=${v}]`); await P.until(`document.querySelector('.menu [aria-current=page]')?.dataset.k===${J(v)}`); };
  const items = (P, k) => P.text(`[data-a=lexp][data-k="${k}"]`);
  const dogsA = () => A.ev(`document.querySelector("[data-a=paw][data-k=dogs]").closest(".ctr").querySelector(".cv").textContent`);
  const dogsB = () => B.ev(`[...document.querySelectorAll("[data-a=paw][data-k=dogs]")].map(b=>b.getAttribute("aria-pressed")==="true"?(b.classList.contains("by-a")?"A":"J"):"-").join("")`);
  const plusA = () => A.ev(`document.querySelectorAll("[data-a=paw][data-k=dogs]")[1].click()`);
  const todo = P => P.ev(`(()=>{const t=[...document.querySelectorAll("[data-a=go][data-k=edit]")].map(b=>b.parentElement.textContent).find(x=>/to go|all done/.test(x))||"";const m=/(\\d+) to go/.exec(t);return m?+m[1]:t.includes("all done")?0:null})()`);
  const focus = P => P.ev(`dispatchEvent(new Event("focus"))`);
  const open = (P, who) => P.until(`document.querySelector(".hi")?.textContent.includes(${J(who)})`, 15000);

  // share one of Leon's rows (or make it personal again); returns the row's key afterwards
  async function share(k, v) {
    await go(A, "edit");
    if (!await A.ev(`!!document.querySelector('[data-a=eshare][data-k="${k}"]')`)) await A.click(`[data-a=edit][data-k="${k}"]`);
    await A.click(`[data-a=eshare][data-k="${k}"][data-v="${v}"]`);
    const nk = await A.ev(`document.querySelector('[data-a=eshare][data-v="${v}"][aria-pressed=true]')?.dataset.k||null`);
    await go(A, "day");
    await synced(A);
    return nk;
  }

  for (const P of [A, B]) await P.clock(DAY + "T09:00:00");
  await A.goto(FX.link("leon"));
  await A.until(`document.querySelector("#claim")`);
  await A.click("#claim");
  await open(A, "Leon");
  await B.goto(FX.link("jill"));
  await B.until(`document.querySelector("#claim")`);
  await B.click("#claim");
  await open(B, "Jill");
  check("P0 two people, two styles", [await A.ev(`document.documentElement.dataset.style`), await B.ev(`document.documentElement.dataset.style`)], ["sheet", "diary"]);

  /* ---------------- P1 sharing a row moves it to the shared plan, and the other person sees it ---------------- */
  const W = await share("walk", "1"), L = await share("shop", "1"), Bd = await share("bed", "1"), Rd = await share("read", "1");
  const sh = (await state(A)).shared;
  check("P1 the four rows left Leon's own plan for the shared one", [W, L, Bd, Rd].map(k => !!sh.rows[k]), [true, true, true, true]);
  check("P1 A tags them as shared with Jill", (await row(A, W) || "").includes("shared with Jill"), true);
  check("P1 B sees Leon's shared rows within 6 s, tagged", await wait(B, [W, L, Bd, Rd].map(k => `(${rowOf(k)}||"").includes("shared with Leon")`).join("&&")), true);
  check("P1 B keeps its own rows of the same name", [(await row(B, "walk") || "").includes("shared"), await B.ev(`document.querySelectorAll("[data-a=tick]").length`)], [false, 9]);

  /* ---------------- P2 a shared tick shows on the other screen, with who did it ---------------- */
  await A.click(`[data-a=tick][data-k="${W}"]`);
  check("P2 A ticks a shared row -> B sees it ticked by Leon within 6 s", await wait(B, `${tk(W)}?.getAttribute("aria-pressed")==="true" && ${rowOf(W)}.includes("ticked by Leon")`), true);
  await B.click(`[data-a=tick][data-k="${W}"]`);
  check("P2 B unticks it -> A sees it open within 6 s", await wait(A, `${tk(W)}?.getAttribute("aria-pressed")==="false"`), true);
  await B.click(`[data-a=tick][data-k="${W}"]`);
  check("P2 B ticks it -> A sees Jill's mark within 6 s", await wait(A, `${tk(W)}?.getAttribute("aria-label").endsWith(", by Jill") && ${tk(W)}.querySelector(".byr")?.textContent==="J"`), true);
  await synced(B);
  check("P2 the server holds Jill's tick", (await sday(A)).ticks[W], "jill");

  /* ---------------- P3 the shared dogs counter: both add ---------------- */
  await plusA();
  check("P3 A adds an outing -> B sees one outing by Leon within 6 s", await wait(B, `[...document.querySelectorAll("[data-a=paw][data-k=dogs]")].map(b=>b.getAttribute("aria-pressed")).join()==="true,false,false,false"`), true);
  check("P3 B names who went out", [await dogsB(), await B.ev(`document.querySelector('[data-a=paw][data-k=dogs][data-i="0"]').getAttribute("aria-label")`)], ["A---", "dog outing 1, done by Leon"]);
  await B.click(`[data-a=paw][data-k=dogs][data-i="1"]`);
  check("P3 B adds the second -> A counts both names within 6 s", await wait(A, `document.querySelector("[data-a=paw][data-k=dogs]").closest(".ctr").querySelector(".cv").textContent==="2 of 4 outings · Leon 1, Jill 1"`), true);
  await synced(B);
  check("P3 the server holds both outings in order", outs((await sday(A)).paws.dogs), ["leon", "jill"]);

  /* ---------------- P4 different shared rows ticked in the same second both survive ---------------- */
  await Promise.all([A.click(`[data-a=tick][data-k="${Bd}"]`), B.click(`[data-a=tick][data-k="${Rd}"]`)]);
  await Promise.all([synced(A), synced(B)]);
  const t4 = (await sday(A)).ticks;
  check("P4 the server holds both ticks", [t4[Bd], t4[Rd], t4[W]], ["leon", "jill", "jill"]);
  check("P4 both screens show both within 6 s", [await wait(A, `${tk(Rd)}?.getAttribute("aria-pressed")==="true"`), await wait(B, `${tk(Bd)}?.getAttribute("aria-pressed")==="true"`)], [true, true]);

  /* ---------------- P5 different items of one shared list, edited at once, both survive ---------------- */
  await A.click(`[data-a=lexp][data-k="${L}"]`);
  await B.click(`[data-a=lexp][data-k="${L}"]`);
  await Promise.all([A.click(`[data-a=item][data-k="${L}"][data-i=t0]`), B.click(`[data-a=item][data-k="${L}"][data-i=t1]`)]);
  await Promise.all([synced(A), synced(B)]);
  const l5 = (await sday(A)).lst?.[L] || {};
  check("P5 the server holds both items ticked", [!!l5.t0?.on, !!l5.t1?.on, !!l5.t2?.on, Object.keys(l5).length], [true, true, false, 4]);
  check("P5 both screens show 2 of 4 within 6 s", [await wait(A, `document.querySelector('[data-a=lexp][data-k="${L}"]').textContent.includes("2 of 4 items")`),
    await wait(B, `document.querySelector('[data-a=lexp][data-k="${L}"]').textContent.includes("2 of 4 items")`)], [true, true]);

  /* ---------------- P6 the same counter at the same moment: both outings are kept, both screens show what was stored ---------------- */
  await Promise.all([plusA(), B.click(`[data-a=paw][data-k=dogs][data-i="2"]`)]);
  await Promise.all([synced(A), synced(B)]);
  const p6 = outs((await sday(A)).paws.dogs);
  check("P6 both third outings are kept", [p6.length, p6.slice(0, 2), [...p6.slice(2)].sort()], [4, ["leon", "jill"], ["jill", "leon"]]);
  const by6 = p6.map(u => u === "leon" ? "A" : "J").join("");
  check("P6 both screens settle on the stored outings within 6 s", [await wait(A, `document.querySelector("[data-a=paw][data-k=dogs]").closest(".ctr").querySelector(".cv").textContent.startsWith("4 of 4 outings")`),
    await wait(B, `[...document.querySelectorAll("[data-a=paw][data-k=dogs]")].map(b=>b.getAttribute("aria-pressed")==="true"?(b.classList.contains("by-a")?"A":"J"):"-").join("")===${J(by6)}`)], [true, true]);

  /* ---------------- P7 undo of a shared tick keeps what the other person changed meanwhile ---------------- */
  await A.click(`[data-a=tick][data-k="${Bd}"]`);
  check("P7 A unticks a shared row and gets an undo", await A.ev(`!!document.querySelector(".toast [data-a=undo]")`), true);
  await synced(A);
  await B.click(`[data-a=paw][data-k=dogs][data-i="3"]`);  // takes the fourth outing back
  await synced(B);
  await focus(A);
  await A.until(`document.querySelector("[data-a=paw][data-k=dogs]").closest(".ctr").querySelector(".cv").textContent.startsWith("3 of 4")`);
  await A.click(".toast [data-a=undo]");
  await synced(A);
  const d7 = await sday(A);
  check("P7 the undo brings Leon's tick back and keeps Jill's change to the outings", [d7.ticks[Bd], outs(d7.paws.dogs).length, await pressed(A, Bd)], ["leon", 3, "true"]);
  check("P7 B sees the tick back within 6 s", await wait(B, `${tk(Bd)}?.getAttribute("aria-pressed")==="true"`), true);

  /* ---------------- P8 making a shared row personal again ---------------- */
  const Rd2 = await share(Rd, "0");
  const s8 = await state(A);
  check("P8 the row is Leon's own again", [Rd2, !!s8.me.rows[Rd], !!s8.shared.rows[Rd], (await row(A, Rd) || "").includes("shared")], [Rd, true, false, false]);
  check("P8 it leaves Jill's day within 6 s", await wait(B, `!${tk(Rd)}`), true);

  /* ---------------- P9 personal data stays personal ---------------- */
  const SECRETS = ["Jill private errand", "jill secret note", "Secret garden book", "jill log note"];
  await B.click("[data-a=add]");
  await B.submit("form[data-f=add]", {l: SECRETS[0]});
  await B.until(`[...document.querySelectorAll("li")].some(li=>li.textContent.includes(${J(SECRETS[0])}))`);
  check("P9 B saves its own note, mood and a finished book", await B.ev(`fetch("api/u/jill/state",{method:"PATCH",headers:{"Content-Type":"application/json"},body:${J(J({me: {days: {[DAY]: {note: SECRETS[1], mood: 4}}, log: {x1: {title: SECRETS[2], type: "book", date: DAY, rating: 5, note: SECRETS[3]}}}}))}}).then(r=>r.status)`), 200);
  await synced(B);
  await focus(A);
  await sleep(1500);
  const leaks = async () => { const h = await A.ev(`document.documentElement.outerHTML+JSON.stringify(localStorage)`) + J(await state(A)); return SECRETS.filter(x => h.includes(x)); };
  check("P9 A's day, storage and state hold none of Jill's personal data", await leaks(), []);
  check("P9 A's day shows no row of Jill's own", await A.ev(`[...document.querySelectorAll(".items .l")].some(e=>e.textContent===${J(SECRETS[0])})`), false);
  await go(A, "year");
  check("P9 A's year view neither", await leaks(), []);
  mkdirSync(dl, {recursive: true});
  await A.downloads(dl);
  await A.click("[data-a=csv]");
  const csv = join(dl, "leon-day-2026.csv");
  for (let i = 0; i < 50 && !existsSync(csv); i++) await sleep(100);
  const ctext = existsSync(csv) ? readFileSync(csv, "utf8") : "";
  check("P9 A's CSV downloads and holds nothing of Jill's", [ctext.startsWith("date,"), SECRETS.filter(x => ctext.toLowerCase().includes(x.toLowerCase()))], [true, []]);
  await go(A, "devices");
  await A.until(`document.querySelectorAll("#devices li").length===1`);
  check("P9 A's devices list only Leon's device", (await A.text("#devices")).includes("Jill"), false);
  const samDev = await B.ev(`fetch("api/u/jill/devices").then(r=>r.json()).then(a=>a[0].id)`);
  const tries = await A.ev(`(async()=>{const h={"Content-Type":"application/json"},o=[];
    for(const [m,p,b] of [["GET","state"],["PATCH","state",{me:{prefs:{theme:"dark"}}}],["PUT","state",{v:1,rows:{},order:[],prefs:{},days:{}}],["GET","devices"],["DELETE","devices/${samDev}"],["POST","pair"],["POST","pair/cancel"],["GET","stickers/0"]])
      o.push((await fetch("api/u/jill/"+p,{method:m,headers:m==="GET"?{}:h,body:b?JSON.stringify(b):undefined})).status);return o})()`);
  check("P9 A's cookie gets 401 on every one of Jill's API routes", tries, [401, 401, 401, 401, 401, 401, 401, 401]);
  check("P9 Jill's data and device are untouched by those tries", [(await mday(B)).note, await B.ev(`fetch("api/u/jill/devices").then(r=>r.json()).then(a=>a.length)`)], [SECRETS[1], 1]);
  await go(A, "day");

  /* ---------------- P10 one device paired for both: picker, own queue and timer each, sign out one ---------------- */
  const C = await newPage("C");
  await C.clock(DAY + "T09:00:00");
  for (const u of ["leon", "jill"]) {
    await C.goto("about:blank");
    await C.goto(FX.link(u));
    await C.until(`document.querySelector("#claim")`);
    await C.click("#claim");
    await open(C, u === "leon" ? "Leon" : "Jill");
  }
  await C.reload();
  await C.until(`document.querySelectorAll("[data-a=who]").length`);
  check("P10 the picker shows both", await C.ev(`[...document.querySelectorAll("[data-a=who]")].map(b=>b.dataset.k)`), ["leon", "jill"]);
  const pick = async u => { if (!await C.ev(`!!document.querySelector("[data-a=who]")`)) await C.click("[data-a=switch]"); await C.until(`document.querySelector("[data-a=who][data-k=${u}]")`); await C.click(`[data-a=who][data-k=${u}]`); };
  const ls = k => C.ev(`localStorage.getItem(${J(k)})`);
  await pick("leon");
  await open(C, "Leon");
  await C.click("[data-a=focus][data-k=wake]");
  check("P10 Leon's timer runs and is stored for Leon only", [await C.ev(`!!document.querySelector("[data-a=tclose]")`), !!await ls("pd:leon:timer"), await ls("pd:jill:timer")], [true, true, null]);
  await pick("jill");
  await open(C, "Jill");
  check("P10 Jill's day has no timer", await C.ev(`!!document.querySelector("[data-a=tclose]")`), false);
  await FX.ctl("stop");
  await C.click("[data-a=tick][data-k=bed]");
  await C.until(`document.querySelector(".live")?.textContent.startsWith("offline")`);
  check("P10 offline: Jill's change waits in Jill's queue", [J(await ls("pd:jill:q")).length > 2, await ls("pd:leon:q")], [true, null]);
  await pick("leon");
  await FX.ctl("start");
  await open(C, "Leon");
  check("P10 Leon opens; Jill's queue still waits, Leon's timer is still there", [JSON.parse(await ls("pd:jill:q") || "[]").length, await ls("pd:leon:q"), await C.ev(`!!document.querySelector("[data-a=tclose]")`)], [1, null, true]);
  check("P10 Jill's offline tick has not been sent as Leon", [(await mday(B)).ticks?.bed, (await C.ev(`fetch("api/u/leon/state").then(r=>r.json()).then(j=>j.me.days[${J(DAY)}]?.ticks?.bed??null)`))], [undefined, null]);
  await C.click("[data-a=tclose]");
  await pick("jill");
  await open(C, "Jill");
  await C.until(`!localStorage.getItem("pd:jill:q")`, 10000);
  check("P10 back on Jill, the queue is sent", (await mday(B)).ticks?.bed, 1);
  await pick("leon");
  await open(C, "Leon");
  await go(C, "devices");
  await C.until(`document.querySelectorAll("#devices li").length===2`);
  const mine = await C.ev(`[...document.querySelectorAll("#devices li")].find(li=>li.textContent.includes("this device")).dataset.id`);
  await C.click(`[data-a=rmdev][data-k="${mine}"]`);
  await C.click(`[data-a=rmok][data-k="${mine}"]`);
  await open(C, "Jill");
  check("P10 signing Leon out leaves Jill signed in", [await C.ev(`fetch("api/me").then(r=>r.json()).then(a=>a.map(p=>p.id))`), await C.ev(`Object.keys(localStorage).filter(k=>k.startsWith("pd:leon:"))`)], [["jill"], []]);
  await focus(A);
  await sleep(500);
  check("P10 A is still signed in", [await A.ev(`fetch("api/u/leon/state").then(r=>r.status)`), await A.ev(`!!document.querySelector(".hi")`)], [200, true]);

  /* ---------------- P11 both offline: changes on both sides, all of them arrive ---------------- */
  await synced(A); await synced(B);
  await FX.ctl("stop");
  await A.click("[data-a=tick][data-k=wake]");
  await A.click("[data-a=cinc][data-k=water]");
  await A.click(`[data-a=tick][data-k="${L}"]`);
  await B.click(`[data-a=tick][data-k="${W}"]`);
  await B.click("[data-a=tick][data-k=wake]");
  check("P11 both screens say offline and count their changes", [await wait(A, `document.querySelector(".live").textContent.startsWith("offline · ")`), await wait(B, `document.querySelector(".live").textContent.startsWith("offline · ")`)], [true, true]);
  await FX.ctl("start");
  await Promise.all([synced(A, 15000), synced(B, 15000)]);
  const a11 = await state(A), b11 = await state(B), sd11 = a11.shared.days[DAY];
  check("P11 the server holds every change", [a11.me.days[DAY].ticks.wake, a11.me.days[DAY].cnt.water, sd11.ticks[L], Object.values(sd11.lst[L]).every(i => i.on), sd11.ticks[W], b11.me.days[DAY].ticks.wake],
    [1, 1, "leon", true, undefined, 1]);
  check("P11 both screens show the other side's changes within 6 s", [await wait(A, `${tk(W)}.getAttribute("aria-pressed")==="false"`), await wait(B, `${tk(L)}.getAttribute("aria-pressed")==="true" && ${rowOf(L)}.includes("ticked by Leon")`)], [true, true]);

  /* ---------------- P12 removing a device in B's list signs that device out, A is not touched ---------------- */
  await go(B, "devices");
  await B.until(`document.querySelectorAll("#devices li,.dev li,[data-a=rmdev]").length>=2`);
  const other = await B.ev(`[...document.querySelectorAll("[data-a=rmdev]")].find(b=>!b.closest("li").textContent.includes("this device"))?.dataset.k`);
  await B.click(`[data-a=rmdev][data-k="${other}"]`);
  await B.click(`[data-a=rmok][data-k="${other}"]`);
  await sleep(500);
  await focus(C);
  check("P12 the removed device is back at the gate", await wait(C, `document.querySelector("input[name=link]") && document.querySelector("#err")?.textContent.includes("signed out")`), true);
  check("P12 its local data for Jill is gone", await C.ev(`Object.keys(localStorage).filter(k=>k.startsWith("pd:jill:"))`), []);
  await A.click("[data-a=tick][data-k=wake]");
  await synced(A);
  check("P12 A keeps working", [(await mday(A)).ticks?.wake, await A.ev(`!!document.querySelector(".hi")`)], [undefined, true]);
  await go(B, "day");

  /* ---------------- P13 a pairing link made by A pairs only as Leon, and only once ---------------- */
  await go(A, "devices");
  await A.click("[data-a=qr]");
  await A.until(`document.querySelector("#link")`);
  const link = await A.text("#link");
  const D = await newPage("D"), E = await newPage("E");
  await D.goto(link);
  await D.until(`document.querySelector("#claim")`);
  check("P13 the link offers Leon only", await D.ev(`document.body.textContent.includes("Pair this device as Leon?")`), true);
  await D.click("#claim");
  await open(D, "Leon");
  check("P13 D is paired as Leon, not Jill", [await D.ev(`fetch("api/me").then(r=>r.json()).then(a=>a.map(p=>p.id))`), await D.ev(`fetch("api/u/jill/state").then(r=>r.status)`)], [["leon"], 401]);
  await E.goto(link);
  check("P13 the used link fails on a second device", await wait(E, `document.querySelector("#err")?.textContent.includes("used or has run out")`), true);
  check("P13 claiming it by hand fails too", await E.ev(`fetch("api/pair/claim",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:${J(link.split("#p=")[1])},name:"x",kind:"phone"})}).then(r=>r.status)`), 404);
  await go(A, "day");

  /* ---------------- P14 midnight: both screens move to the next day ---------------- */
  const before = [await todo(A), await todo(B)];
  for (const P of [A, B]) { await P.clock(DAY + "T23:59:50"); await P.reload(); }
  await open(A, "Leon"); await open(B, "Jill");
  check("P14 just before midnight both show Thursday", [(await A.text(".hello .date")).startsWith("Thursday 10"), (await B.text(".hello .date")).startsWith("Thursday 10")], [true, true]);
  check("P14 after midnight both show Friday", [await wait(A, `document.querySelector(".hello .date").textContent.startsWith("Friday 11 December")`, 20000),
    await wait(B, `document.querySelector(".hello .date").textContent.startsWith("Friday 11 December")`, 20000)], [true, true]);
  const ydA = await A.text(".yd [data-a=ydopen]"), ydB = await B.text(".yd [data-a=ydopen]");
  check("P14 the yesterday banners count what was left on Thursday", [ydA, ydB], [`yesterday: ${before[0]} left · fill in`, `yesterday: ${before[1]} left · fill in`]);
  check("P14 the shared row starts open on Friday", [await pressed(A, W), await pressed(B, W)], ["false", "false"]);
  await A.click(`[data-a=tick][data-k="${W}"]`);
  check("P14 a Friday tick shows on B's Friday within 6 s", await wait(B, `${tk(W)}.getAttribute("aria-pressed")==="true"`), true);
  await A.click("[data-a=ydopen]");
  await A.click(`[data-a=ydo][data-k="${W}"]`);
  await synced(A);
  const sh14 = (await state(A)).shared.days;
  check("P14 each shared tick sits on its own date", [sh14[NEXT].ticks[W], sh14[DAY].ticks[W], sh14[DAY].ticks[Bd], sh14[NEXT].ticks[Bd]], ["leon", "leon", "leon", undefined]);

  /* ---------------- P15 a change made while a patch is on its way goes after it, and both reach the server ---------------- */
  // A's PATCH requests are held in the browser (CDP Fetch) until released; P16 answers them with a 400 instead
  let mode = "hold";
  const held = [];
  A.on("Fetch.requestPaused", p => {
    if (mode === "hold") held.push(p.requestId);
    else if (mode === "refuse") A.S("Fetch.fulfillRequest", {requestId: p.requestId, responseCode: 400, responseHeaders: [{name: "Content-Type", value: "application/json"}],
      body: Buffer.from(J({error: "bad days"})).toString("base64")});
    else A.S("Fetch.continueRequest", {requestId: p.requestId});
  });
  await synced(A);
  await A.S("Fetch.enable", {patterns: [{urlPattern: "*/api/u/leon/state", requestStage: "Request"}]});
  const two = await A.ev(`[...document.querySelectorAll("[data-a=tick][aria-pressed=false]")].slice(0,2).map(b=>b.dataset.k)`);
  await A.click(`[data-a=tick][data-k="${two[0]}"]`);
  for (let i = 0; i < 50 && !held.length; i++) await sleep(100);
  await A.click(`[data-a=tick][data-k="${two[1]}"]`);
  await sleep(300);
  check("P15 the first patch is held, the second waits behind it", [held.length, await A.ev(`JSON.parse(localStorage.getItem("pd:leon:q")).length`)], [1, 2]);
  mode = "pass";
  await A.S("Fetch.continueRequest", {requestId: held[0]});
  await synced(A);
  await A.S("Fetch.disable");
  const s15 = await state(A), on15 = k => !!(s15.me.days[NEXT]?.ticks?.[k] || s15.shared.days[NEXT]?.ticks?.[k]);
  check("P15 both ticks are on the server", two.map(on15), [true, true]);

  /* ---------------- P16 a refused patch: the message names what was undone, the screen shows the server's state again ---------------- */
  mode = "refuse";
  await A.S("Fetch.enable", {patterns: [{urlPattern: "*/api/u/leon/state", requestStage: "Request"}]});
  const k16 = await A.ev(`document.querySelector("[data-a=tick][aria-pressed=false]").dataset.k`);
  await A.click(`[data-a=tick][data-k="${k16}"]`);
  check("P16 the message says which day's changes were undone", await wait(A, `document.querySelector(".toast")?.textContent.includes("The server refused changes to Fri 11, so they were undone.")`), true);
  check("P16 the tick is gone again, reloaded from the server", await wait(A, `${tk(k16)}?.getAttribute("aria-pressed")==="false"`), true);
  await A.S("Fetch.disable");
  check("P16 nothing left in the queue", await A.ev(`localStorage.getItem("pd:leon:q")`), null);

  /* ---------------- P17 an own change is applied from the patch: no download of both documents afterwards ---------------- */
  await A.ev(`(()=>{const f=window.fetch;window.__full=0;window.fetch=async(...a)=>{const r=await f(...a);if(/state\\?me=/.test(String(a[0]))&&r.status===200)window.__full++;return r};return 1})()`);
  await A.click(`[data-a=tick][data-k="${await A.ev(`document.querySelector("[data-a=tick][aria-pressed=false]").dataset.k`)}"]`);
  await synced(A);
  await sleep(4500);  // one poll at least
  check("P17 after a tick no poll brought both documents again", await A.ev(`window.__full`), 0);
}
