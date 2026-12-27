// Browser suite "sheet": the drafting-sheet view against the real server (python tests/serve_fixture.py, no --test-view).
// Ported from the design sample's own test, plus the parts only the real app has (day types, dogs, pairing, devices).
// node tests/browser.mjs <empty profile dir> <url> sheet. With SHOTS=<dir> it also saves screenshots of every screen
// (390 and 1280 px wide, dark and light) into that folder.
import {readFileSync, writeFileSync, existsSync, appendFileSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {qrSvgPath} from "../static/qr.mjs";

export default async function sheet(T) {
  const {check, newPage, fixture, sleep, J, PROFILE, URL0} = T;
  const FX = fixture(), DAY = "2026-12-10", dl = join(PROFILE, "downloads"), SHOTS = process.env.SHOTS;
  const A = await newPage("A");
  const size = (P, w, h = 900) => P.S("Emulation.setDeviceMetricsOverride", {width: w, height: h, deviceScaleFactor: 1, mobile: w < 600});
  const has = sel => A.ev(`!!document.querySelector(${J(sel)})`);
  const pct = () => A.text(".pct b");
  const toast = () => A.ev(`(()=>{const t=document.querySelector(".toast");return !t||t.hidden?null:t.querySelector("span").textContent.replace(/^rev: /,"")})()`);
  const pressed = sel => A.ev(`(document.querySelector(${J(sel)})||{getAttribute:()=>null}).getAttribute("aria-pressed")`);
  const count = sel => A.ev(`document.querySelectorAll(${J(sel)}).length`);
  const rowText = l => A.ev(`([...document.querySelectorAll(".items>li")].find(li=>li.querySelector(".l").textContent===${J(l)})||{textContent:null}).textContent`);
  const names = sel => A.ev(`[...document.querySelectorAll(${J(sel)})].map(e=>e.textContent).join("|")`);
  const undo = () => A.click(".toast [data-a=undo]");
  const input = (sel, v) => A.ev(`(()=>{const i=document.querySelector(${J(sel)});i.value=${J(v)};i.dispatchEvent(new Event("input",{bubbles:true}));return 1})()`);
  const submit = (sel, fields) => A.submit(sel, fields);
  const synced = () => A.until(`!localStorage.getItem("pd:leon:q")`, 10000);
  const serverMe = () => A.ev(`fetch("api/u/leon/state").then(r=>r.json()).then(j=>j.me)`);

  await A.clock(DAY + "T13:00:00");
  await size(A, 390);

  // S1 pair and open the day
  await A.goto(FX.link("leon"));
  await A.until(`document.querySelector("#pair #claim")`);
  check("S1 the pairing screen names the person", await A.text("#pair h3"), "Pair this device as Leon?");
  check("S1 the kind of device is offered", await A.ev(`[...document.querySelectorAll("#pair select[name=kind] option")].map(o=>o.value)`), ["phone", "tablet", "laptop", "desktop"]);
  await A.click("#claim");
  await A.until(`document.querySelector(".app .pct")`);
  check("S1 the day opens on the sheet, dark by default", [await A.ev(`document.documentElement.dataset.style`), await A.ev(`document.documentElement.dataset.theme`), await has(".app.S .dsheet")], ["sheet", "dark", true]);
  check("S1 greeting, date and progress", [await A.text(".hi"), await A.text(".hello .date"), await pct()], ["Good afternoon, Leon", "Thursday 10 December · today", "0%"]);
  check("S1 the plan, own rows and the shared dogs row", await names(".items .l"), "Wake up|Walk the dogs|Water|Groceries|Read|Bed|Dogs out");
  check("S1 the shared row is tagged with the other person", (await rowText("Dogs out")).includes("shared with Jill"), true);
  check("S1 wake and bed times as pills", await names(".pills .pill"), "wake 7:00|bed by 22:30");

  // S2 another day: yesterday gets some ticks, then the banner offers the rest
  await A.click(".dnav [data-a=day]");
  check("S2 the previous day opens", [await A.text(".hello .date"), await A.ev(`document.querySelector('.dnav [data-a=day][aria-current]')`)], ["Wednesday 9 December", null]);
  check("S2 the words follow the day on screen", [await A.text("[data-a=add]"), await A.text(".types .lab"), await A.text(".secth p")], ["add for Wed 9", "the day was", "// parts list · the plan"]);
  for (const k of ["wake", "walk", "shop", "bed"]) await A.click(`[data-a=tick][data-k=${k}]`);
  check("S2 ticks on that day", await pct(), "40%");
  await synced();
  check("S2 quick ticks while a change is on its way all reach the server", Object.keys((await serverMe()).days["2026-12-09"].ticks), ["wake", "walk", "shop", "bed"]);
  await A.click(`.dnav [data-a=day][data-v="${DAY}"]`);
  check("S2 today again", await A.text(".hello .date"), "Thursday 10 December · today");
  check("S2 yesterday banner counts the open rows", await A.text(".yd .lk"), "yesterday: 3 left · fill in");
  await A.click("[data-a=ydopen]");
  check("S2 each open row is listed", await A.ev(`[...document.querySelectorAll(".ydp>span:not(.btns)")].map(e=>e.textContent)`),
    ["Wed 9 · Water is not ticked", "Wed 9 · Read is not ticked", "Wed 9 · Dogs out is not ticked"]);
  await A.click("[data-a=ydc][data-k=read]");
  check("S2 carry one row to today", [await toast(), (await rowText("Read")) !== null, await A.ev(`[...document.querySelectorAll(".items>li")].some(li=>li.textContent.includes("Read")&&li.textContent.includes("from Wed 9"))`)],
    ["Read carried to today", true, true]);
  await undo();
  check("S2 undo the carry", [await count(".items>li"), await A.text(".yd .lk")], [7, "yesterday: 3 left · fill in"]);
  await A.click("[data-a=ydopen]");
  await A.click(".ydp>.btns [data-a=ydo]:not([data-k])");
  check("S2 fill in all of yesterday", [await toast(), await A.text(".yd")], ["yesterday is filled in", "yesterday: nothing left open"]);

  // S3 tick, skip, undo; the dogs walk; wake time and walk length can be corrected
  // (this machine may ask for reduced motion: say no here, S18 checks the reduced case)
  const motion = (P, v) => P.S("Emulation.setEmulatedMedia", {features: [{name: "prefers-reduced-motion", value: v}]});
  await motion(A, "no-preference");
  await A.click("[data-a=tick][data-k=walk]");
  await sleep(150);
  check("S3 the dogs walk on a tick", await has(".park .dog[data-pose=walk]"), true);
  check("S3 tick", [await pct(), await pressed("[data-a=tick][data-k=walk]")], ["10%", "true"]);
  await sleep(2000);
  check("S3 the dogs sit when they arrive", await A.ev(`document.querySelector(".park .dog").dataset.pose`), "sit");
  check("S3 the walk length comes from the last walk", await A.ev(`document.querySelector("[data-a=walkset]").value`), "30");
  await A.click("[data-a=tick][data-k=wake]");
  check("S3 ticking wake records the time", [await pct(), await A.ev(`document.querySelector("[data-a=wakeset]").value`)], ["20%", "13:00"]);
  await input("[data-a=wakeset]", "06:55");
  await input("[data-a=walkset]", "45");
  await A.click("[data-a=menu][data-k=bed]");
  await A.click("[data-a=menu][data-k=bed]");
  check("S3 corrected wake time and walk length stay", [await A.ev(`document.querySelector("[data-a=wakeset]").value`), await A.ev(`document.querySelector("[data-a=walkset]").value`)], ["06:55", "45"]);
  await A.click("[data-a=menu][data-k=bed]");
  await A.click("[data-a=skip][data-k=bed]");
  check("S3 skip from the menu", [await pct(), await toast(), await has("[data-a=unskip][data-k=bed]")], ["22%", "skipped for today", true]);
  await undo();
  check("S3 undo skip", [await pct(), await toast()], ["20%", null]);
  await A.click("[data-a=tick][data-k=walk]");
  check("S3 untick", [await pct(), await toast()], ["10%", "unticked Walk the dogs"]);
  await undo();
  check("S3 undo untick", await pct(), "20%");

  // S4 a list, both directions
  const items = () => A.ev(`[...document.querySelectorAll("[data-a=item][data-k=shop]")].map(b=>b.getAttribute("aria-pressed")==="true"?1:0).join("")`);
  const shopOn = () => pressed("[data-a=tick][data-k=shop]");
  const item = i => A.ev(`document.querySelectorAll("[data-a=item][data-k=shop]")[${i}].click()`);
  await A.click("[data-a=lexp][data-k=shop]");
  check("S4 the list opens with the usual items", [await items(), await shopOn()], ["0000", "false"]);
  for (const i of [0, 1, 2]) await item(i);
  check("S4 not done at 3 of 4", [await shopOn(), await pct()], ["false", "20%"]);
  await item(3);
  check("S4 the last item ticks the task", [await shopOn(), await pct(), await toast()], ["true", "30%", "all 4 items done · Groceries ticked"]);
  await item(3);
  check("S4 unchecking an item unticks the task", [await shopOn(), await pct(), await toast()], ["false", "20%", "Groceries unticked"]);
  await A.click("[data-a=tick][data-k=shop]");
  check("S4 ticking the task ticks every item", [await items(), await shopOn(), await pct(), await toast()], ["1111", "true", "30%", "ticked Groceries and all 4 items"]);
  await undo();
  check("S4 undo puts the items back", [await items(), await shopOn(), await pct()], ["1110", "false", "20%"]);
  await A.click("[data-a=tick][data-k=shop]");
  await A.click("[data-a=tick][data-k=shop]");
  check("S4 unticking the task clears its items", [await items(), await pct(), await toast()], ["0000", "20%", "unticked Groceries and its items"]);
  await undo();
  check("S4 undo the untick", [await items(), await pct()], ["1111", "30%"]);
  await item(3);
  await submit('form[data-f=iadd][data-k=shop]', {l: "tea"});
  check("S4 add an item for today", [await items(), await A.ev(`document.querySelectorAll(".lis .iin")[4].value`)], ["11100", "tea"]);
  await A.ev(`document.querySelectorAll("[data-a=irm][data-k=shop]")[4].click()`);
  check("S4 remove an item", [await items(), await toast()], ["1110", "removed tea"]);
  await input(".lis .iin", "oat milk");
  await A.click("[data-a=lexp][data-k=shop]");
  check("S4 collapse the list", await has(".lis"), false);
  await A.click("[data-a=lexp][data-k=shop]");
  check("S4 an item renamed for today", await A.ev(`document.querySelector(".lis .iin").value`), "oat milk");
  await A.click("[data-a=lexp][data-k=shop]");

  // S5 a counter
  const cv = k => A.ev(`document.querySelector("[data-a=cinc][data-k=${k}]").closest(".ctr").querySelector(".cv").textContent`);
  const roOn = k => A.ev(`!!document.querySelector("[data-a=menu][data-k=${k}]").closest("li").querySelector(".tk.ro.on")`);
  for (let i = 0; i < 7; i++) await A.click("[data-a=cinc][data-k=water]");
  check("S5 counter 7 of 8: not yet", [await cv("water"), await roOn("water")], ["7 of 8 glasses", false]);
  await A.click("[data-a=cinc][data-k=water]");
  check("S5 the counter ticks at its goal", [await cv("water"), await roOn("water"), await pct(), await toast()], ["8 of 8 glasses", true, "30%", "8 of 8 glasses · Water ticked"]);
  await A.click("[data-a=cdec][data-k=water]");
  check("S5 below the goal unticks", [await roOn("water"), await pct()], [false, "20%"]);

  // S6 the shared dogs row: four outings on the counter
  const pawCv = () => A.ev(`document.querySelector("[data-a=paw][data-k=dogs]").closest(".ctr").querySelector(".cv").textContent`);
  const pawPlus = () => A.ev(`(()=>{const b=document.querySelectorAll("[data-a=paw][data-k=dogs]")[1];if(b.disabled)return 0;b.click();return 1})()`);
  for (let i = 0; i < 4; i++) await pawPlus();
  check("S6 four outings tick the dogs row", [await pawCv(), await roOn("dogs"), await pct(), await A.ev(`document.querySelectorAll("[data-a=paw][data-k=dogs]")[1].disabled`)],
    ["4 of 4 outings · Leon", true, "60%", true]);
  await A.click("[data-a=paw][data-k=dogs]");
  check("S6 one back", [await pawCv(), await roOn("dogs"), await pct(), await toast()], ["3 of 4 outings · Leon", false, "50%", "dog outing unticked"]);
  await synced();
  check("S6 the outings are in the shared document", await A.ev(`fetch("api/u/leon/state").then(r=>r.json()).then(j=>{const m=j.shared.days[${J(DAY)}].paws.dogs;return Object.keys(m).sort().map(i=>m[i])})`), ["leon", "leon", "leon"]);

  // S7 focus timer
  await A.click("[data-a=focus][data-k=bed]");
  check("S7 timer opens and runs", [await A.text(".over .for b"), await has(".over [data-a=tpause]"), ["25:00", "24:59"].includes(await A.text(".over .tt"))], ["Bed", true, true]);
  const t0 = await A.text(".over .tt");
  await sleep(2200);
  check("S7 the timer counts down", (await A.text(".over .tt")) !== t0, true);
  await A.click("[data-a=tpause]");
  check("S7 pause", await has("[data-a=tstart]"), true);
  await A.click("[data-a=tlen]");
  await A.click("[data-a=tinc][data-k=f]");
  check("S7 longer focus", await A.text(".over .tt"), "30:00");
  await A.click("[data-a=tdec][data-k=f]");
  check("S7 back to 25", await A.text(".over .tt"), "25:00");
  await A.key("Escape");
  check("S7 Escape closes a stopped timer", await has(".over"), false);
  await A.click("[data-a=focus][data-k=read]");
  check("S7 a timed task uses its own length", [await A.text(".over .for b"), ["20:00", "19:59"].includes(await A.text(".over .tt"))], ["Read", true]);
  await A.click("[data-a=tclose]");
  // a timed task ticks itself at the end: a timer that ends 3 s after the (fixed) clock starts again on reload
  await A.ev(`localStorage.setItem("pd:leon:timer",${J(J({k: "read", l: "Read", phase: "focus", left: 1200, run: true, end: "END", len: 20, auto: 1}))}.replace('"END"',Date.parse("${DAY}T13:00:03")))`);
  await synced();
  await A.reload();
  await A.until(`(document.querySelector(".over h4")||{}).textContent==="20 minutes on Read. Nice work."`, 10000);
  check("S7 the timed task ticked itself", [await pressed("[data-a=tick][data-k=read]"), await pct(), await toast()], ["true", "60%", "Read ticked · 20 minutes done"]);
  check("S7 the toast does not cover the timer", await A.ev(`(()=>{const a=document.querySelector(".over").getBoundingClientRect(),b=document.querySelector(".toast").getBoundingClientRect();return b.bottom<=a.top||b.top>=a.bottom})()`), true);
  await undo();
  check("S7 undo the auto-tick", [await pressed("[data-a=tick][data-k=read]"), await pct()], ["false", "50%"]);
  await A.click("[data-a=tbreak]");
  check("S7 break", await A.text(".over h4"), "break");
  await A.click("[data-a=tskip]");
  check("S7 skip the break", await A.text(".over h4"), "focus");
  await A.click("[data-a=tclose]");

  // S8 move to another day and back
  await A.click("[data-a=menu][data-k=read]");
  await A.click("[data-a=moveto][data-k=read]");
  check("S8 move to tomorrow", [await toast(), await pct(), (await rowText("Read")).includes("moved to Fri 11")], ["Read moved to Fri 11 · it shows there “from Thu”", "56%", true]);
  await A.click("[data-a=unmove][data-k=read]");
  check("S8 undo the move", await pct(), "50%");
  await A.click("[data-a=menu][data-k=read]");
  await A.click("[data-a=pickday][data-k=read]");
  check("S8 pick a day lists 7 days", await names(".dpk [data-a=moveto]"), "Fri 11|Sat 12|Sun 13|Mon 14|Tue 15|Wed 16|Thu 17");
  await A.click('[data-a=moveto][data-k=read][data-v="2026-12-14"]');
  check("S8 moved to Monday", await toast(), "Read moved to Mon 14 · it shows there “from Thu”");
  await A.click('.md[data-v="2026-12-14"]');
  check("S8 Monday shows it, tagged", [await A.text(".hello .date"), (await rowText("Read")) !== null, await A.ev(`[...document.querySelectorAll(".items>li")].filter(li=>li.textContent.includes("from Thu 10")).length`)],
    ["Monday 14 December", true, 1]);
  await A.click(`.dnav [data-a=day][data-v="${DAY}"]`);
  await A.click("[data-a=unmove][data-k=read]");
  await A.click("[data-a=menu][data-k=wake]");
  check("S8 a done task: skip but no move", [await has("[data-a=skip][data-k=wake]"), await has("[data-a=moveto][data-k=wake]")], [true, false]);
  await A.key("Escape");
  check("S8 Escape closes the menu", await has(".rmenu"), false);

  // S9 mood and energy, the week summary
  await A.click('[data-a=mood][data-k="5"]');
  check("S9 mood great", [await pressed('[data-a=mood][data-k="5"]'), await A.ev(`document.querySelector(".sum tr.cur .mm .vh").textContent`)], ["true", "great"]);
  await A.click('[data-a=mood][data-k="5"]');
  check("S9 tap again clears", await A.ev(`document.querySelector(".sum tr.cur .mm").textContent`), "–");
  await A.click('[data-a=energy][data-k="5"]');
  check("S9 energy full", await A.ev(`document.querySelectorAll(".sum tr.cur .mm")[1].textContent`), "full");
  await input("textarea[data-a=note]", "A calm day.");
  await synced();
  check("S9 the note is saved", (await serverMe()).days[DAY].note, "A calm day.");

  // S10 edit plan on a phone: compact list, one editor, every control
  await A.click("[data-a=go][data-k=edit]");
  const elist = () => names(".erow .l");
  check("S10 compact list, no editor open", [await count(".erow"), await has(".edb")], [7, false]);
  await A.ev(`(()=>{const g=document.querySelector("[data-a=grab][data-k=wake]");g.focus();g.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",bubbles:true}));return 1})()`);
  check("S10 an arrow key moves a row and keeps the focus", [(await elist()).split("|").slice(0, 2).join("|"), await A.ev(`document.activeElement.dataset.k`)], ["Walk the dogs|Wake up", "wake"]);
  await A.click("[data-a=edit][data-k=read]");
  check("S10 the editor opens under its row", [await A.ev(`document.querySelector(".erow.open").dataset.k`), await count(".edb"), await has(".erow.open .ed .edb")], ["read", 1, true]);
  await A.click("[data-a=edit][data-k=bed]");
  check("S10 one editor at a time", [await count(".edb"), await A.ev(`document.querySelector(".erow.open").dataset.k`)], [1, "bed"]);
  check("S10 the type chooser has 6 types", await count(".edb [data-a=etype]"), 6);
  await A.click("[data-a=etype][data-k=bed][data-v=opt]");
  check("S10 optional hides tracking", [await pressed("[data-a=etype][data-k=bed][data-v=opt]"), await has("[data-a=egoal][data-k=bed]")], ["true", false]);
  await A.click("[data-a=etype][data-k=bed][data-v=tick]");
  await A.click("[data-a=edit][data-k=water]");
  await A.click("[data-a=eshare][data-k=water][data-v='1']");
  const wk = await A.ev(`document.querySelector(".erow.open").dataset.k`);
  check("S10 share a row with the other person: a key of its own, the editor stays open", [wk !== "water", await has(`.erow[data-k="${wk}"] .ch.sh`), await A.text(`[data-a=eshare][data-k="${wk}"][data-v='1']`)], [true, true, "shared with Jill"]);
  await A.click(`[data-a=eshare][data-k="${wk}"][data-v='0']`);
  check("S10 and back to just me", await has(`.erow[data-k="${wk}"] .ch.sh`), false);
  await A.click("[data-a=edit][data-k=read]");
  await A.click("[data-a=edays][data-k=read][data-v=wd]");
  check("S10 quick pick weekdays", [await count(".days2 [aria-pressed=true]"), (await A.text(".erow[data-k=read] .chs")).includes("Mon–Fri")], [5, true]);
  await A.click("[data-a=edays][data-k=read][data-v=all]");
  await A.click('[data-a=egoal][data-k=read][data-v="1"]');
  check("S10 weekly goal stepper", (await A.text(".erow[data-k=read] .chs")).includes("6/week"), true);
  await A.click('[data-a=egoal][data-k=read][data-v="-1"]');
  await A.click('[data-a=emin][data-k=read][data-v="1"]');
  check("S10 timed length stepper", await A.text(".edb .stp2 b"), "25 min");
  await A.click('[data-a=emin][data-k=read][data-v="-1"]');
  // day types: a row limited to office days
  check("S10 the day types are offered", await names(".tys [data-a=etypes]"), "Home day|Office day");
  await A.click("[data-a=etypes][data-k=read][data-v=office]");
  check("S10 limit a row to office days", [await pressed("[data-a=etypes][data-k=read][data-v=office]"), (await A.text(".erow[data-k=read] .chs")).includes("Office day")], ["true", true]);
  await A.click("[data-a=go][data-k=day]");
  check("S10 a home day hides it", [await pressed("[data-a=type][data-k=home]"), await rowText("Read")], ["true", null]);
  await A.click("[data-a=type][data-k=office]");
  check("S10 an office day shows it", [await pressed("[data-a=type][data-k=office]"), (await rowText("Read")) !== null], ["true", true]);
  await A.click("[data-a=type][data-k=home]");
  await A.click("[data-a=go][data-k=edit]");
  await A.click("[data-a=edit][data-k=read]");
  await A.click("[data-a=etypes][data-k=read][data-v=office]");
  check("S10 no type picked: every day", [(await A.text(".erow[data-k=read] .chs")).includes("Office day"), await A.text(".tys + .cap")], [false, "None picked: it shows on every kind of day."]);
  // usual items, links, note, name
  await A.click("[data-a=edit][data-k=shop]");
  await submit("form[data-f=eiadd]", {l: "tea"});
  check("S10 usual list items", [await count(".tpl input[data-a=eitem]"), (await A.text(".erow[data-k=shop] .chs")).includes("5 items")], [5, true]);
  await A.ev(`document.querySelectorAll("[data-a=eirm][data-k=shop]")[4].click()`);
  await A.click("[data-a=edit][data-k=read]");
  const addLink = u => submit("form[data-f=link]", {u});
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "data:text/html,<b>x</b>", "file:///C:/x", "vbscript:x", "not a link"]) {
    await addLink(bad);
    check("S10 link refused: " + J(bad), [await count(".lks li"), await has(".err[role=alert]")], [0, true]);
  }
  await addLink("example.com/soup");
  check("S10 a bare address gets https", [await count(".lks li"), await has(".err"), await A.text(".lks li span")], [1, false, "example.com/soup"]);
  await input("textarea[data-a=ef][data-k=read]", "<img src=x id=pwn>");
  await input(".edb input[data-v=l]", "Read a book");
  await A.click(".edf [data-a=esave][data-k=read]");
  check("S10 rename", [(await elist()).includes("Read a book"), await has(".edb")], [true, false]);
  await A.click("[data-a=edit][data-k=read]");
  await input(".edb input[data-v=l]", "  ");
  await A.click(".edf [data-a=esave][data-k=read]");
  check("S10 an empty name is refused", (await elist()).includes("Read a book"), true);
  await A.click("[data-a=edit][data-k=bed]");
  await A.click("[data-a=rm][data-k=bed]");
  check("S10 delete", [await toast(), (await elist()).includes("Bed"), await has(".edb")], ["deleted Bed", false, false]);
  await undo();
  check("S10 undo delete", (await elist()).includes("Bed"), true);
  await A.click("[data-a=newrow]");
  check("S10 a new row opens its editor", [await A.text(".erow.open .l"), await has(".edb input[data-v=l]")], ["new row", true]);
  const evil = "<img src=x id=pwn>";
  await input(".edb input[data-v=l]", evil);
  await A.click(".edf [data-a=esave]");
  check("S10 markup in a name stays text", [(await elist()).includes(evil), await has("#pwn")], [true, false]);
  // the same screen on a desktop: the editor sits in the side panel
  await size(A, 1280);
  await sleep(100);
  check("S10 desktop: the side panel waits for a row", await has(".eside .eempty"), true);
  await A.click("[data-a=edit][data-k=read]");
  check("S10 desktop: editor in the side panel only", [await has(".eside .edb"), await has(".erow .ed"), await A.text(".eside .edh h4")], [true, false, "Read a book"]);
  await A.click("[data-a=edit][data-k=bed]");
  check("S10 desktop: one editor at a time", [await count(".edb"), await A.text(".eside .edh h4"), await count(".erow.open")], [1, "Bed", 1]);
  await A.click(".eside .edh [data-a=esave]");
  await size(A, 390);
  await A.click("[data-a=go][data-k=day]");
  check("S10 the day shows the edits", [(await names(".items .l")).startsWith("Walk the dogs|Wake up"), (await rowText("Read a book")) !== null, (await rowText(evil)) !== null, await has("#pwn")],
    [true, true, true, false]);
  await A.click("[data-a=notes][data-k=read]");
  check("S10 note and link on the day: text, web link only, opened safely", await A.ev(`(()=>{const a=document.querySelector(".np a");return [document.querySelector(".np .nn").textContent,a.getAttribute("href"),a.target,a.rel,!!document.querySelector("#pwn")]})()`),
    [evil, "https://example.com/soup", "_blank", "noopener noreferrer", false]);
  await A.click("[data-a=notes][data-k=read]");

  // S11 year view and CSV
  await A.click("[data-a=go][data-k=year]");
  check("S11 one heatmap cell per day of the year", [await count(".heat i"), await A.text(".hi2")], [365, "2026 at a glance"]);
  check("S11 habit names are text", [await A.ev(`[...document.querySelectorAll(".chips button")].some(b=>b.textContent===${J(evil)})`), await has("#pwn")], [true, false]);
  await A.ev(`[...document.querySelectorAll(".chips button")].find(b=>b.textContent===${J(evil)}).click()`);
  check("S11 a habit with markup in its name: heading and label stay text", [await A.text(".yg .bl span"), (await A.ev(`document.querySelector(".heat").getAttribute("aria-label")`)).includes(evil), await has("#pwn")], [evil, true, false]);
  await A.click("[data-a=habit][data-k=walk]");
  check("S11 one habit", [await count(".heat i.hd"), await A.text(".kv dt"), await A.text(".kv dd")], [2, "done", "2 of 2 days"]);
  mkdirSync(dl, {recursive: true});
  await A.downloads(dl);
  await A.click("[data-a=csv]");
  const csv = join(dl, "leon-day-2026.csv");
  for (let i = 0; i < 50 && !existsSync(csv); i++) await sleep(100);
  const lines = existsSync(csv) ? readFileSync(csv, "utf8").trim().split("\n") : [];
  check("S11 the CSV toast", await toast(), "downloaded leon-day-2026.csv · 2 days");
  check("S11 the CSV: header, one line a day, no names", [lines[0]?.startsWith("date,done_pct,walk,wake,"), lines.length, lines[2]?.split(",")[0], lines.join("").includes("Read")], [true, 3, DAY, false]);

  // S12 backup and restore: a hostile file is shown as text, Escape closes, undo restores
  await A.click("[data-a=go][data-k=day]");
  await A.click("[data-a=backup]");
  const bk = join(dl, `leon-day-backup-${DAY}.json`);
  for (let i = 0; i < 50 && !existsSync(bk); i++) await sleep(100);
  const backup = JSON.parse(readFileSync(bk, "utf8"));
  Object.assign(backup.rows.wake, {l: evil, note: "<script>alert(1)</script>", links: ["javascript:alert(1)", "https://ok.example.com/a", "data:text/html,<b>x</b>"]});
  backup.saved = "<img src=x onerror=alert(1)>";
  const hostile = join(dl, "hostile.json"), bad = join(dl, "bad.json");
  writeFileSync(hostile, J(backup));
  writeFileSync(bad, J({app: "pawday", rows: "<b>not a plan</b>", days: {}}));
  await A.setFile('input[data-f="file"]', bad);
  await A.until(`(document.querySelector(".toast span")||{}).textContent?.includes("damaged")`);
  check("S12 a broken backup is refused", [await toast(), await has("#restore")], ["That backup is damaged: it has no plan or no days.", false]);
  await A.setFile('input[data-f="file"]', hostile);
  await A.until(`document.querySelector("#restore")`);
  check("S12 the confirm shows the file as text", [await A.text("#restore .bw"), (await A.text("#restore .cap")).includes(evil), await has("#pwn")], ["<img src=x onerror=alert(1)>", true, false]);
  await A.key("Escape");
  check("S12 Escape closes the restore confirm", await has("#restore"), false);
  await A.setFile('input[data-f="file"]', hostile);
  await A.until(`document.querySelector("#restore")`);
  await A.click("[data-a=rstok]");
  await A.until(`(document.querySelector(".toast span")||{}).textContent?.startsWith("rev: restored backup from")`);
  check("S12 restored: the hostile row is plain text", [(await rowText(evil)) !== null, await rowText("Wake up"), await has("#pwn")], [true, null, false]);
  await A.click("[data-a=notes][data-k=wake]");
  check("S12 the backup's note is text, only web links survive", [await A.text(".np .nn"), await A.ev(`[...document.querySelectorAll(".np a")].map(a=>a.getAttribute("href"))`)], ["<script>alert(1)</script>", ["https://ok.example.com/a"]]);
  await undo();  // the old document goes back to the server first (PUT), then shows
  await A.until(`document.querySelectorAll(".items .l")[1]?.textContent==="Wake up"`).catch(() => 0);
  check("S12 undo the restore", (await names(".items .l")).split("|").slice(0, 2).join("|"), "Walk the dogs|Wake up");
  // undo of a restore when the document before it is bigger than a patch may be (256 KB): the old document goes back by PUT
  const big = {...backup, days: {...backup.days}}, bigf = join(dl, "big.json"), restore = async f => {
    await A.setFile('input[data-f="file"]', f);
    await A.until(`document.querySelector("#restore")`);
    await A.click("[data-a=rstok]");
    await A.until(`!document.querySelector("#restore")`);
  };
  for (let i = 0; i < 1500; i++) big.days[new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10)] = {note: "n".repeat(200)};
  writeFileSync(bigf, J(big));
  await restore(bigf);
  await restore(hostile);
  await undo();
  const ndays = () => A.ev(`fetch("api/u/leon/state").then(r=>r.json()).then(j=>Object.keys(j.me.days).length)`);
  for (let i = 0; i < 50 && await ndays() < 1500; i++) await sleep(100);
  check("S12 undo of a restore brings back a document over 256 KB", await ndays() >= 1500, true);
  await restore(bk);  // back to the plan as it was before S12

  // S13 theme: light, kept after a reload, contrast in both
  const contrast = `(()=>{const L=c=>{const m=c.match(/[\\d.]+/g).map(Number).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*m[0]+.7152*m[1]+.0722*m[2]};
   const app=document.querySelector(".app"),probe=document.createElement("i");app.appendChild(probe);
   const col=v=>{probe.style.color="var("+v+")";return getComputedStyle(probe).color};const out=[],r=(a,b)=>{a=L(col(a));b=L(col(b));return Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100};
   for(const f of ["--fg","--mut","--acc","--pink","--err"])for(const b of ["--bg","--card","--paper"])out.push([f+"/"+b,r(f,b)]);
   out.push(["--on/--acc",r("--on","--acc")]);probe.remove();return out})()`;
  for (const th of ["light", "koma", "dark"]) {
    await A.click(`[data-a=theme][data-v=${th}]`);
    await synced();
    await A.reload();
    await A.until(`document.querySelector(".app .pct")`);
    check(`S13 theme ${th} is kept after a reload`, [await A.ev(`document.documentElement.dataset.theme`), await pressed(`[data-a=theme][data-v=${th}]`)], [th, "true"]);
    const r = await A.ev(contrast);
    console.log(`     contrast ${th}: min ${Math.min(...r.map(x => x[1]))}`);
    check(`S13 contrast >= 4.5 in ${th}`, r.filter(([, v]) => v < 4.5), []);
    if (th !== "koma") { check(`S13 ${th} is the sheet`, [await has(".dsheet"), await has(".kday")], [true, false]); continue; }
    // koma has a day layout of its own: every control of the sheet is there, the dogs walk, a row ticks, the page is capped
    const acts = `[...new Set([...document.querySelectorAll("#app [data-a],#app [data-f]")].filter(e=>!e.closest(".toast")).map(e=>[e.dataset.a,e.dataset.f,e.dataset.k].join()))].sort()`;
    const koma = await A.ev(acts), done = `document.querySelector(".park svg").dataset.have`, was = await A.ev(done), row = "[data-a=tick][aria-pressed=false]";
    check("S13 koma shows the dogs", await A.ev(`document.querySelectorAll(".park .dogs .dog").length`), 2);
    const key = await A.ev(`document.querySelector("${row}").dataset.k`);
    await A.click(`[data-a=tick][data-k=${key}]`);
    check("S13 koma: a tick moves the dogs on", +await A.ev(done), +was + 1);
    await A.click(`[data-a=tick][data-k=${key}]`);
    await size(A, 2560);
    check("S13 koma is narrower than a wide window", await A.ev(`document.querySelector(".kday").offsetWidth`), 1320);
    await size(A, 390);
    check("S13 koma has no sideways scroll on a phone", await A.ev("document.documentElement.scrollWidth"), 390);
    await size(A, 1280);
    await A.click("[data-a=theme][data-v=dark]");
    check("S13 koma has every control of the sheet", (await A.ev(acts)).filter(a => !koma.includes(a)), []);
    await A.click("[data-a=theme][data-v=koma]");
    await synced();
  }

  // S14 devices: list, a pairing link with a real QR code, cancel, the remove confirm
  await A.click("[data-a=go][data-k=devices]");
  await A.until(`document.querySelectorAll("#devices li").length===1`);
  check("S14 this device is listed", (await A.text("#devices li")).includes("this device"), true);
  await A.click("[data-a=qr]");
  await A.until(`document.querySelector("#link")`);
  const link = await A.text("#link"), [vb, d] = await A.ev(`[document.querySelector("svg.qr").getAttribute("viewBox"),document.querySelector("svg.qr path").getAttribute("d")]`);
  // the shell suite decodes the app's QR; here: the sheet draws exactly the code for the link it shows
  const want = qrSvgPath(link);
  check("S14 the QR code is the link's", [link.startsWith(URL0), vb === `0 0 ${want.size} ${want.size}`, d === want.d], [true, true, true]);
  const c1 = await A.text(".qrc");
  await sleep(2200);
  check("S14 the link counts down", (await A.text(".qrc")) !== c1, true);
  await A.click("[data-a=qrx]");
  await A.until(`!document.querySelector("#link")`);
  check("S14 cancel the link", await toast(), "link cancelled");
  const mine = await A.ev(`document.querySelector("#devices li").dataset.id`);
  await A.click(`[data-a=rmdev][data-k="${mine}"]`);
  check("S14 signing out asks first", [await has(`[data-a=rmok][data-k="${mine}"]`), (await A.text("#devices .cf")).startsWith("Sign out here?")], [true, true]);
  await A.click("[data-a=rmx]");
  check("S14 keep", await has("[data-a=rmok]"), false);
  await A.click("[data-a=go][data-k=day]");

  // S15 offline: the status says so and counts what waits, then it syncs
  await FX.ctl("stop");
  await A.click("[data-a=tick][data-k=bed]");
  await A.until(`document.querySelector(".live").textContent.startsWith("offline")`);
  check("S15 offline status", [await A.text(".live"), await A.text(".tbk .w")], ["offline · 1 change will sync", "issuesaved on this device · syncs when back online"]);
  await FX.ctl("start");
  await A.until(`document.querySelector(".live").textContent==="live · in sync" && !localStorage.getItem("pd:leon:q")`, 15000);
  check("S15 back online and synced", (await serverMe()).days[DAY].ticks.bed, 1);

  // S16 a new version on the server shows a reload notice
  appendFileSync(join(FX.app, "static", "view-sheet.css"), "\n/* changed by the browser test */\n");
  await FX.ctl("restart");
  await A.ev(`dispatchEvent(new Event("focus"))`);
  await A.until(`document.querySelector(".upd")`);
  check("S16 the reload notice", (await A.text(".upd")).startsWith("A new version is ready."), true);
  await A.click(".upd [data-a=reload]");
  await sleep(300);
  await A.until(`document.querySelector(".app .pct") && !document.querySelector(".upd")`);

  // S17 the gate screens on another device: unpaired, a pasted non-link, pair, picker, not me
  const B = await newPage("B");
  await B.clock(DAY + "T09:00:00");
  await size(B, 390);
  await B.goto(URL0);
  await B.until(`document.querySelector("#unpaired")`);
  check("S17 unpaired", await B.text("#unpaired h3"), "This device isn't paired yet");
  await B.submit("#unpaired form", {link: "hello"});
  await B.until(`document.querySelector("#err")`);
  check("S17 a pasted non-link is refused", (await B.text("#err")).includes("isn't a pairing link"), true);
  await B.goto("about:blank");
  await B.goto(FX.link("jill"));
  await B.until(`document.querySelector("#pair #claim")`);
  await B.click("#claim");
  await B.until(`document.querySelector("#diarystub, .app")&&!document.querySelector("#pair")`);
  // a gate screen is drawn in the style last used here (Jill's diary now): make that the sheet again
  await B.ev(`localStorage.setItem("pd:style",'"sheet"')`);
  await B.goto("about:blank");
  await B.goto(FX.link("leon"));
  await B.until(`document.querySelector("#pair #claim")`);
  check("S17 pairing a second person", await B.text("#pair h3"), "Pair this device as Leon?");
  await B.click("#claim");
  await B.until(`document.querySelector(".app .pct")`);
  check("S17 the day greets the morning", await B.text(".hi"), "Good morning, Leon");
  await B.click("[data-a=switch]");
  await B.until(`document.querySelector("#pick")`);
  check("S17 the picker lists both people", await B.ev(`[...document.querySelectorAll("#pick [data-a=who]")].map(b=>[b.dataset.k,b.querySelector("span:not(.bal)").textContent,b.style.getPropertyValue("--c")])`),
    [["leon", "Leon", "#c6ff00"], ["jill", "Jill", "#ff8fb1"]]);
  check("S17 the picker sentence", await B.text("#pick .ft2"), "This device is paired for Leon and Jill. Nobody else can sign in.");
  const C = await newPage("C");
  await size(C, 390);
  await C.goto(FX.link("leon"));
  await C.until(`document.querySelector("#pair [data-a=notme]")`);
  await C.click("#pair [data-a=notme]");
  await C.until(`document.querySelector("#unpaired")`);
  check("S17 not me goes back to the gate", await C.ev(`fetch("api/me").then(r=>r.json())`), []);

  // S18 accessibility on every screen: tap targets on a phone, names, no sideways scroll at 360/390/1280
  const tap = P => P.ev(`(()=>{const bad=[];document.querySelectorAll("button").forEach(b=>{const r=b.getBoundingClientRect();if(r.width&&r.height&&(r.width<39.5||r.height<39.5)&&!b.closest(".lk"))bad.push(b.className+":"+(b.textContent.trim()||b.getAttribute("aria-label")).slice(0,14)+":"+Math.round(r.width)+"x"+Math.round(r.height))});return bad.slice(0,8)})()`);
  const named = P => P.ev(`[...document.querySelectorAll("button")].filter(b=>!(b.getAttribute("aria-label")||b.textContent.trim())).map(b=>b.className).slice(0,8)`);
  const wide = P => P.ev(`document.documentElement.scrollWidth>innerWidth?document.documentElement.scrollWidth:0`);
  const screens = [
    ["day", async () => { await A.click("[data-a=go][data-k=day]"); await A.click("[data-a=lexp][data-k=shop]"); await A.click("[data-a=menu][data-k=bed]"); }],
    ["timer", async () => { await A.click("[data-a=menu][data-k=bed]"); await A.click("[data-a=focus][data-k=read]"); await A.click("[data-a=tlen]"); }],
    ["year", async () => { await A.click("[data-a=tclose]"); await A.click("[data-a=go][data-k=year]"); }],
    ["edit", async () => { await A.click("[data-a=go][data-k=edit]"); await A.click("[data-a=edit][data-k=shop]"); }],
    ["devices", async () => { await A.click("[data-a=go][data-k=devices]"); await A.until(`document.querySelector("#devices li")`); await A.click("[data-a=qr]"); await A.until(`document.querySelector("#link")`); }],
  ];
  for (const [n, go] of screens) {
    await size(A, 390);
    await go();
    await sleep(50);
    check(`S18 tap targets >= 40px: ${n}`, await tap(A), []);
    check(`S18 every button has a name: ${n}`, await named(A), []);
    for (const w of [360, 390, 1280]) { await size(A, w); await sleep(50); check(`S18 no sideways scroll at ${w}: ${n}`, await wide(A), 0); }
  }
  await A.click("[data-a=qrx]");
  for (const [P, n] of [[B, "pick"], [C, "unpaired"]]) {
    check(`S18 tap targets >= 40px: ${n}`, await tap(P), []);
    check(`S18 every button has a name: ${n}`, await named(P), []);
    for (const w of [360, 1280]) { await size(P, w); await sleep(50); check(`S18 no sideways scroll at ${w}: ${n}`, await wide(P), 0); }
  }

  // reduced motion: the dogs go straight to their tile and nothing animates
  await size(A, 390);
  await motion(A, "reduce");
  await A.click("[data-a=go][data-k=day]");
  const before = await A.ev(`document.querySelector(".park svg").dataset.have`);
  await A.click("[data-a=tick][data-k=read]");
  check("S18 reduced motion: the dogs do not walk", [await A.ev(`document.querySelector(".park svg").dataset.have`) !== before, await has(".park .dog[data-pose=walk]"),
    await A.ev(`document.getAnimations().filter(a=>a.playState==="running").map(a=>a.animationName||a.constructor.name)`)], [true, false, []]);
  await A.click("[data-a=tick][data-k=read]");
  await motion(A, "no-preference");

  // screenshots for comparing with the design sample (SHOTS=<dir>)
  if (SHOTS) {
    mkdirSync(SHOTS, {recursive: true});
    const shot = async (P, name) => {
      const h = await P.ev(`Math.ceil(document.documentElement.scrollHeight)`), w = await P.ev("innerWidth");
      await size(P, w, Math.min(h, 6000));
      await sleep(400);
      const {data} = await P.S("Page.captureScreenshot", {format: "png"});
      writeFileSync(join(SHOTS, name + ".png"), Buffer.from(data, "base64"));
    };
    const D = await newPage("shots");
    await D.clock(DAY + "T13:00:00");
    await D.goto(FX.link("leon"));
    await size(D, 390);
    await D.until(`document.querySelector("#pair #claim")`);
    await shot(D, "pair-390-dark");
    await D.click("#claim");
    await D.until(`document.querySelector(".app .pct")`);
    for (const th of ["dark", "light", "koma"]) for (const w of [390, 1280]) {
      await size(D, w);
      await D.goto("about:blank"); await D.goto(URL0);
      await D.until(`document.querySelector(".app .pct")`);
      if (await D.ev(`document.documentElement.dataset.theme`) !== th) { await D.click(`[data-a=theme][data-v=${th}]`); await D.until(`!localStorage.getItem("pd:leon:q")`); }
      for (const [n, go] of [["day", "day"], ["year", "year"], ["edit", "edit"], ["devices", "devices"]]) {
        await size(D, w);
        await D.click(`[data-a=go][data-k=${go}]`);
        if (n === "edit") await D.click("[data-a=edit][data-k=read]");
        if (n === "devices") { await D.until(`document.querySelector("#devices li")`); await D.click("[data-a=qr]"); await D.until(`document.querySelector("#link")`); }
        await shot(D, `${n}-${w}-${th}`);
        if (n === "devices") await D.click("[data-a=qrx]");
      }
      await size(D, w);
      await D.click("[data-a=go][data-k=day]");
      await D.click("[data-a=focus][data-k=read]");
      await D.click("[data-a=tpause]");
      await shot(D, `timer-${w}-${th}`);
      await D.click("[data-a=tclose]");
    }
    for (const [P, n] of [[B, "pick"], [C, "unpaired"]]) for (const w of [390, 1280]) { await size(P, w); await shot(P, `${n}-${w}-dark`); }
    console.log("     screenshots in " + SHOTS);
  }
}
