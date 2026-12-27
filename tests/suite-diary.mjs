// Browser suite "diary": every screen of the sticker diary against the real server (serve_fixture.py, no --test-view).
// Ported from the design sample's click test. The example user Jill has the diary style, the finished log and stickers.
// SHOTS=<folder> also saves day, year, edit, log and devices at 390 and 1280 px, day and night.
import {readFileSync, writeFileSync, existsSync, mkdirSync, rmSync} from "node:fs";
import {join} from "node:path";
import {deflateSync} from "node:zlib";

const DAY = "2026-12-10", U = "jill";  // a Thursday

// a tiny PNG of one colour (made here, kept only in the fixture's temp folder)
function png(w, h, rgb) {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, "latin1"); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgb, y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

// texts whose colour against their nearest solid background is under 4.5:1
const CONTRAST = root => `(()=>{const L=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)};
 const bg=el=>{for(let e=el;e;e=e.parentElement){const m=getComputedStyle(e).backgroundColor.match(/[\\d.]+/g);if(m&&(m.length<4||+m[3]>.9))return getComputedStyle(e).backgroundColor}return getComputedStyle(document.body).backgroundColor};
 const bad=[];let n=0;document.querySelectorAll(${JSON.stringify(root)}).forEach(el=>{if(![...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim()))return;if(!el.getBoundingClientRect().width||getComputedStyle(el).visibility==="hidden")return;n++;
  const a=L(getComputedStyle(el).color),b=L(bg(el)),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4.5)bad.push(el.tagName+"."+el.className+":"+el.textContent.trim().slice(0,14)+":"+k.toFixed(2))});return n>3?bad.slice(0,8):["only "+n+" texts"]})()`;
const TAPS = `(()=>{const bad=[];document.querySelectorAll("#app button,#app input,#app select,#app label.lk").forEach(b=>{const r=b.getBoundingClientRect();if(b.classList.contains("vh"))return;
 if(r.width&&r.height&&(r.width<39.5||r.height<39.5)&&!b.closest(".nb,.lk,.md,.wd,.mnav,.iin,.iadd,.tpl,.ladd,.lform,.addf,.fld"))bad.push(b.tagName+"."+b.className+":"+(b.textContent||b.name||"").trim().slice(0,12)+":"+Math.round(r.width)+"x"+Math.round(r.height))});return bad.slice(0,8)})()`;
const NAMES = `[...document.querySelectorAll("#app button")].filter(b=>!(b.getAttribute("aria-label")||b.textContent).trim()).map(b=>b.outerHTML.slice(0,60))`;
const WIDE = `document.documentElement.scrollWidth<=innerWidth`;

export default async function diary(T) {
  const {check, newPage, fixture, sleep, J, PROFILE, URL0} = T;
  const FX = fixture(), A = await newPage("A"), dl = join(PROFILE, "downloads");
  const size = (w, h = 900) => A.S("Emulation.setDeviceMetricsOverride", {width: w, height: h, deviceScaleFactor: 1, mobile: w < 700});
  const has = sel => A.ev(`!!document.querySelector(${J(sel)})`);
  const attr = (sel, a) => A.ev(`(document.querySelector(${J(sel)})||{getAttribute:()=>null}).getAttribute(${J(a)})`);
  const count = sel => A.ev(`document.querySelectorAll(${J(sel)}).length`);
  const texts = sel => A.ev(`[...document.querySelectorAll(${J(sel)})].map(e=>e.textContent)`);
  const pct = () => A.text(".pct b");
  const toast = () => A.ev(`(()=>{const t=document.querySelector("#toast");return !t||t.hidden?null:t.querySelector("span").textContent})()`);
  const input = (sel, v) => A.ev(`(()=>{const i=document.querySelector(${J(sel)});if(!i)throw new Error("missing "+${J(sel)});i.value=${J(v)};i.dispatchEvent(new Event("input",{bubbles:true}));return 1})()`);
  const synced = () => A.until(`!localStorage.getItem("pd:${U}:q") && document.querySelector("#sync")?.textContent==="live · in sync"`);
  const server = () => A.ev(`fetch("api/u/${U}/state").then(r=>r.json())`);
  const patch = body => A.ev(`fetch("api/u/${U}/state",{method:"PATCH",headers:{"Content-Type":"application/json"},body:${J(J(body))}}).then(r=>r.status)`);
  const go = async v => { await A.click(`.menu [data-a=go][data-k=${v}]`); await A.until(`document.querySelector('.menu [aria-current=page]')?.dataset.k===${J(v)}`); };
  const pressed = sel => attr(sel, "aria-pressed");
  const reload = async () => { await A.reload(); await A.until(`document.querySelector(".hello")`); };
  const theme = async t => { if (await A.ev(`document.documentElement.dataset.theme`) !== t) await A.click("[data-a=theme]"); };
  await A.clock(DAY + "T09:00:00");
  await A.S("Emulation.setEmulatedMedia", {features: [{name: "prefers-reduced-motion", value: "no-preference"}]});
  await size(390);

  // pair Jill and seed a used yesterday (for the banner)
  await A.goto(FX.link(U));
  await A.until(`document.querySelector("#claim")`);
  check("pair screen names the person", await A.ev(`document.querySelector("h1,h3").textContent`), "Pair this device as Jill?");
  await A.click("#claim");
  await A.until(`document.querySelector(".hello")`);
  check("pair: the diary opens on the fixed day", [await A.text(".hello .hi"), await A.text(".hello .date"), await A.ev(`document.documentElement.dataset.style`)],
    ["Good morning, Jill", "Thursday 10 December · today", "diary"]);
  // a known start on a fixture other suites may have used: the starter plan, no days, only the shared dogs row
  check("reset to the starter plan", await A.ev(`(async()=>{const p=(await (await fetch("api/me")).json()).find(x=>x.id==="${U}"),sh=(await (await fetch("api/u/${U}/state")).json()).shared;
    const put=await fetch("api/u/${U}/state",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({v:1,rows:p.starter.rows,order:p.starter.order,prefs:{},days:{},log:{},logGoals:{}})});
    const rows=Object.fromEntries(Object.keys(sh.rows).filter(k=>k!=="dogs").map(k=>[k,null])),days=Object.fromEntries(Object.keys(sh.days).map(d=>[d,null]));
    rows.dogs={l:"Dogs out",t:"all day",kind:"dogs",s:"morning, lunch, evening, night",days:[0,1,2,3,4,5,6],links:[],note:"",goal:0,streak:0};
    const pa=await fetch("api/u/${U}/state",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({shared:{rows,days}})});return [put.status,pa.status]})()`), [200, 200]);
  check("patch yesterday", await patch({me: {days: {"2026-12-09": {ticks: {wake: 1}}}}}), 200);
  await reload();

  /* ---------------- the day ---------------- */
  check("D1 start: nothing done", [await pct(), await A.text(".pct span")], ["0%", "done · 0 of 10"]);
  check("D1 nav", (await texts(".menu .mi")).join(","), "today,year,finished,stickers,cycle,edit plan,my devices,night");
  check("D1 status", await A.text("#sync"), "live · in sync");
  check("D1 drawn stickers (no own pictures)", [await count("[data-a=tick] svg.st"), await count(".pst")], [5, 0]);
  await A.ev(`window.__paints=0;new MutationObserver(()=>window.__paints++).observe(document.querySelector("#app"),{childList:true});1`);
  await A.click("[data-a=tick][data-k=wake]");
  check("D2 tick wake", [await pct(), await pressed("[data-a=tick][data-k=wake]"), /^09:0\d$/.test(await A.ev(`document.querySelector("[data-a=wakeset]").value`))], ["10%", "true", true]);
  await sleep(300);
  check("D2 the dogs walk", await has(".pups.walk"), true);
  await synced();
  check("D2 one paint per change: the server's answer does not repaint", await A.ev("window.__paints"), 1);
  await A.click("[data-a=tick][data-k=walk]");
  check("D3 tick walk records the last walk length", [await pct(), await A.ev(`document.querySelector("[data-a=walkset]").value`)], ["20%", "30"]);
  await input("[data-a=walkset]", "45");  // sent while the tick is still on its way
  await synced();
  check("D3 a change made while the last one is sent reaches the server", (await server()).me.days[DAY].walkMin, 45);
  await A.click("[data-a=paw][data-k=dogs][data-i='0']"); await A.click("[data-a=paw][data-k=dogs][data-i='1']");
  check("D4 two paws", [await pct(), await count("[data-a=paw][aria-pressed=true]")], ["40%", 2]);
  await A.click("[data-a=paw][data-k=dogs][data-i='1']");
  check("D4 tap the last paw again unticks it", [await count("[data-a=paw][aria-pressed=true]"), await toast()], [1, "dog outing unticked"]);
  await A.click("[data-a=undo]");
  check("D4 undo the paw", await count("[data-a=paw][aria-pressed=true]"), 2);
  await A.click("[data-a=menu][data-k=bed]"); await A.click("[data-a=skip][data-k=bed]");
  check("D5 skip bed from the menu", [await pct(), await toast(), await has("li.skipped")], ["44%", "skipped for today", true]);
  await A.click("[data-a=undo]");
  check("D5 undo skip", [await pct(), await toast()], ["40%", null]);
  await A.click("[data-a=tick][data-k=wake]");
  check("D6 untick", [await pct(), await toast()], ["30%", "unticked Wake up"]);
  await A.click("[data-a=undo]");
  check("D6 undo untick", await pct(), "40%");

  // list task, both directions
  const items = () => A.ev(`[...document.querySelectorAll("[data-a=item][data-k=shop]")].map(b=>b.getAttribute("aria-pressed")==="true"?1:0).join("")`);
  await A.click("[data-a=lexp][data-k=shop]");
  check("D7 list opens with the usual items", [await items(), await pressed("[data-a=tick][data-k=shop]")], ["0000", "false"]);
  const itemIds = await A.ev(`[...document.querySelectorAll("[data-a=item][data-k=shop]")].map(b=>b.dataset.i)`);
  for (const i of itemIds.slice(0, 3)) await A.click(`[data-a=item][data-k=shop][data-i="${i}"]`);
  check("D7 3 of 4 is not done", [await pressed("[data-a=tick][data-k=shop]"), await pct()], ["false", "40%"]);
  await A.click(`[data-a=item][data-k=shop][data-i="${itemIds[3]}"]`);
  check("D7 the last item ticks the task", [await pressed("[data-a=tick][data-k=shop]"), await pct(), await toast()], ["true", "50%", "all 4 items done · Groceries ticked · +1 star"]);
  await A.click(`[data-a=item][data-k=shop][data-i="${itemIds[3]}"]`);
  check("D7 unticking an item unticks the task", [await pressed("[data-a=tick][data-k=shop]"), await pct(), await toast()], ["false", "40%", "Groceries unticked"]);
  await A.click("[data-a=tick][data-k=shop]");
  check("D7 ticking the task ticks every item", [await items(), await pct(), await toast()], ["1111", "50%", "ticked Groceries and all 4 items · +1 star"]);
  await A.click("[data-a=undo]");
  check("D7 undo puts the items back", [await items(), await pressed("[data-a=tick][data-k=shop]")], ["1110", "false"]);
  await A.submit("form[data-f=iadd][data-k=shop]", {l: "oat milk"});
  check("D7 add an item for today", [await items(), await A.ev(`[...document.querySelectorAll(".lis .iin")].pop().value`)], ["11100", "oat milk"]);
  const oat = await A.ev(`[...document.querySelectorAll("[data-a=irm][data-k=shop]")].pop().dataset.i`);
  await A.click(`[data-a=irm][data-k=shop][data-i="${oat}"]`);
  check("D7 remove an item", [await items(), await toast()], ["1110", "removed oat milk"]);
  await A.click("[data-a=lexp][data-k=shop]");
  check("D7 collapse the list", await has(".lis"), false);

  // counter
  for (let i = 0; i < 7; i++) await A.click("[data-a=cinc][data-k=water]");
  check("D8 counter 7 of 8: not yet", [await A.text(".ctr .cv"), await has(".tk.ro.on")], ["7 of 8 glasses", false]);
  await A.click("[data-a=cinc][data-k=water]");
  check("D8 counter at its goal ticks", [await A.text(".ctr .cv"), await has(".tk.ro.on"), await pct(), await toast()], ["8 of 8 glasses", true, "50%", "8 of 8 glasses · Water ticked · +1 star"]);
  await A.click("[data-a=cdec][data-k=water]");
  check("D8 one less unticks", [await has(".tk.ro.on"), await pct()], [false, "40%"]);

  // focus timer: a timed row runs its own length; the timer counts down in place
  await A.click("[data-a=focus][data-k=read]");
  check("D9 timed row opens its timer", [await A.text(".sheet .for b"), await A.text(".sheet .tt"), await has("[data-a=tpause]")], ["Read", "20:00", true]);
  const t0 = await A.text(".sheet .tt"); await sleep(2200);
  check("D9 the timer counts down", (await A.text(".sheet .tt")) !== t0, true);
  await A.click("[data-a=tpause]");
  await A.click("[data-a=tlen]"); await A.click("[data-a=tinc][data-k=f]");
  check("D9 paused, longer", [await has("[data-a=tstart]"), await A.text(".sheet .tt")], [true, "25:00"]);
  await A.key("Escape");
  check("D9 Escape closes a stopped timer", await has(".sheet"), false);
  await A.click("[data-a=focus][data-k=bed]");
  check("D9 any row has a 25 minute timer", [await A.text(".sheet .for b"), await A.text(".sheet .tt")], ["Bed", "25:00"]);
  await A.click("[data-a=tclose]");

  // move and carry over
  await A.click("[data-a=menu][data-k=read]"); await A.click("[data-a=pickday][data-k=read]");
  check("D10 pick a day lists 7 days", await count(".dpk [data-a=moveto]"), 7);
  await A.click(`[data-a=moveto][data-k=read][data-v="2026-12-14"]`);
  check("D10 moved to Monday", [await toast(), await pct(), await A.ev(`[...document.querySelectorAll(".items li")].find(li=>li.textContent.includes("Read")).textContent.includes("moved to Mon 14")`)],
    ["Read moved to Mon 14 · it shows there “from Thu”", "44%", true]);
  await A.click("[data-a=unmove][data-k=read]");
  check("D10 undo move", await pct(), "40%");
  await A.click("[data-a=menu][data-k=wake]");
  check("D10 a done row: skip, no move", [await has("[data-a=skip][data-k=wake]"), await has("[data-a=moveto][data-k=wake]")], [true, false]);
  await A.key("Escape");
  check("D10 Escape closes the menu", await has(".rmenu"), false);
  await A.click("[data-a=menu][data-k=read]"); await A.click(`[data-a=moveto][data-k=read][data-v="2026-12-11"]`);
  await A.click(`.dnav [data-a=day][data-v="2026-12-11"]`);
  await A.until(`document.querySelector(".hello .date").textContent.startsWith("Friday 11")`);
  check("D10 tomorrow shows it from Thu", await A.ev(`[...document.querySelectorAll(".items li")].some(li=>li.textContent.includes("Read")&&li.textContent.includes("from Thu 10"))`), true);
  check("D10 the words follow the day on screen", [await A.text("[data-a=add]"), await A.text(".types .lab"), await A.ev(`document.querySelector("textarea[data-a=note]").placeholder`)],
    ["add for Fri 11", "the day was", "How did the day go?"]);
  await A.click(`.dnav [data-a=day][data-v="${DAY}"]`);
  await A.until(`document.querySelector(".hello .date").textContent.includes("today")`);
  await A.click("[data-a=unmove][data-k=read]");

  // yesterday: fill in and carry over
  check("D11 yesterday banner", await A.text(".yd .lk"), "yesterday: 6 left · fill in");
  await A.click("[data-a=ydopen]");
  check("D11 lists the open rows", await count(".yd .ydr b"), 6);
  check("D11 the buttons say what they do", [await A.text(".yd [data-a=ydo][data-k=walk]"), await A.text(".yd [data-a=ydc][data-k=walk]"), await A.ev(`document.querySelector(".yd [data-a=ydo][data-k=walk]").getAttribute("aria-label")`)],
    ["it got done", "carry to today", "Walk the dogs got done"]);
  await A.click("[data-a=ydo][data-k=walk]");
  check("D11 done on yesterday", [await toast(), await A.text(".yd .lk")], ["Walk the dogs done on Wed 9", "yesterday: 5 left · fill in"]);
  await A.click("[data-a=ydopen]"); await A.click("[data-a=ydc][data-k=bed]");
  check("D11 carried to today", [await toast(), await A.ev(`[...document.querySelectorAll(".items li")].some(li=>li.textContent.includes("Bed")&&li.textContent.includes("from Wed 9"))`)], ["Bed carried to today", true]);
  await A.click("[data-a=undo]");
  check("D11 undo carry", await A.text(".yd .lk"), "yesterday: 5 left · fill in");

  // mood and energy, and the week summary
  await A.click("[data-a=mood][data-k='5']");
  check("D12 mood great", [await pressed("[data-a=mood][data-k='5']"), await A.text(".sum tr.cur .mm .vh")], ["true", "great"]);
  await A.click("[data-a=mood][data-k='5']");
  check("D12 tap again clears", await A.text(".sum tr.cur .mm"), "–");
  await A.click("[data-a=energy][data-k='4']");
  check("D12 energy good", await A.ev(`document.querySelectorAll(".sum tr.cur .mm")[1].textContent`), "good");
  await input("textarea[data-a=note]", "A <b>quiet</b> day");
  await synced();
  check("D12 one line about today saved", (await server()).me.days[DAY].note, "A <b>quiet</b> day");

  // add for today
  await A.click("[data-a=add]");
  await input("form[data-f=add] input[name=l]", "Water the plants");
  await A.click("[data-a=mood][data-k='3']"); await A.click("[data-a=mood][data-k='3']");
  check("D13 the typed text survives a repaint", await A.ev(`document.querySelector("form[data-f=add] input[name=l]").value`), "Water the plants");
  await A.key("Escape");
  check("D13 Escape closes the add form", await has("form[data-f=add]"), false);
  await A.click("[data-a=add]");
  await A.submit("form[data-f=add]", {l: "Water the plants", t: "18:00"});
  check("D13 added for today", [await toast(), await A.ev(`[...document.querySelectorAll(".items li")].pop().textContent.includes("today only")`)], ["added for today", true]);

  // day types
  check("D14 day types from the profile", await texts(".types .ty"), ["Home day", "Office day"]);
  await A.click("[data-a=type][data-k=office]");
  check("D14 pick a day type", [await pressed("[data-a=type][data-k=office]"), await pressed("[data-a=type][data-k=home]")], ["true", "false"]);
  await synced();
  check("D14 the type is saved", (await server()).me.days[DAY].type, "office");

  /* ---------------- edit plan ---------------- */
  await go("edit");
  const names = () => A.ev(`[...document.querySelectorAll(".erow .l")].map(e=>e.textContent).join("|")`);
  check("E1 compact list, no editor open", [await count(".erow"), await has(".edb")], [7, false]);
  await A.click("[data-a=edit][data-k=wake]");
  check("E2 phone: the editor opens under its row", [await A.ev(`document.querySelector(".erow.open").dataset.k`), await count(".edb"), await has(".erow .ed .edb")], ["wake", 1, true]);
  await A.click("[data-a=edit][data-k=bed]");
  check("E2 one editor at a time", [await count(".edb"), await A.ev(`document.querySelector(".erow.open").dataset.k`)], [1, "bed"]);
  await A.key("Escape");
  check("E2 Escape closes the editor", await has(".edb"), false);
  await A.ev(`(()=>{const g=document.querySelector("[data-a=grab][data-k=wake]");g.focus();g.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",bubbles:true}))})()`);
  check("E3 arrow key moves a row down, focus stays", [(await names()).split("|").slice(0, 2).join("|"), await A.ev(`document.activeElement.dataset.k`)], ["Walk the dogs|Wake up", "wake"]);
  await A.ev(`(()=>{const g=document.querySelector("[data-a=grab][data-k=wake]");g.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp",bubbles:true}))})()`);
  await A.click("[data-a=edit][data-k=bed]");
  await input(".edb input[data-v=l]", "Bed by eleven");
  await A.click(".edf [data-a=esave][data-k=bed]");
  check("E4 rename", [(await names()).includes("Bed by eleven"), await has(".edb")], [true, false]);
  await A.click("[data-a=edit][data-k=bed]");
  await A.click("[data-a=etype][data-k=bed][data-v=opt]");
  check("E5 optional hides tracking", [await pressed("[data-a=etype][data-k=bed][data-v=opt]"), await has("[data-a=egoal][data-k=bed]")], ["true", false]);
  await A.click("[data-a=etype][data-k=bed][data-v=tick]");
  await A.click("[data-a=eday][data-k=bed][data-v='3']");
  check("E6 repeat days", [await count(".days2 [aria-pressed=true]"), await A.ev(`document.querySelector(".erow[data-k=bed] .chs").textContent.includes("Mo Tu We Fr Sa Su")`)], [6, true]);
  await A.click("[data-a=edays][data-k=bed][data-v=all]");
  // the day-type filter: read only on office days
  await A.click("[data-a=edit][data-k=read]");
  check("E7 day types to pick", await texts(".tys .chk"), ["Home day", "Office day"]);
  await A.click("[data-a=etypes][data-k=read][data-v=office]");
  check("E7 read only on office days", [await pressed("[data-a=etypes][data-k=read][data-v=office]"), await A.ev(`document.querySelector(".erow[data-k=read] .chs").textContent.includes("Office day")`)], ["true", true]);
  await A.click("[data-a=egoal][data-k=read][data-v='1']"); await A.click("[data-a=emin][data-k=read][data-v='1']");
  check("E8 steppers", await texts(".edb .stp b"), ["25 min", "6 a week"]);
  await A.click("[data-a=emin][data-k=read][data-v='-1']"); await A.click("[data-a=egoal][data-k=read][data-v='-1']");
  // a note and links; refused links say why
  await A.click("[data-a=edit][data-k=shop]");
  const NOTE = `<b id="pwnn">bold</b> & "quotes"`;
  await input(".edb textarea[data-v=note]", NOTE);
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,<b>x</b>", "file:///C:/x", "not a link"]) {
    await A.submit("form[data-f=link]", {u: bad});
    check("E9 link refused: " + J(bad), [await count(".lks li"), await has(".err[role=alert]")], [0, true]);
  }
  await A.submit("form[data-f=link]", {u: "example.com/soup"});
  check("E9 a bare address gets https", [await count(".lks li"), await has(".err"), await A.text(".lks li span")], [1, false, "example.com/soup"]);
  await A.submit("form[data-f=link]", {u: "https://example.org/b"});
  await A.click("[data-a=elrm][data-k=shop][data-i='1']");
  check("E9 remove a link", await count(".lks li"), 1);
  await A.submit("form[data-f=eiadd][data-k=shop]", {l: "tea"});
  check("E10 usual list items", [await count(".tpl input[data-a=eitem]"), await A.ev(`document.querySelector(".erow[data-k=shop] .chs").textContent.includes("5 items")`)], [5, true]);
  await A.click("[data-a=edit][data-k=walk]"); await A.click("[data-a=rm][data-k=walk]");
  check("E11 delete a row", [await toast(), (await names()).includes("Walk the dogs")], ["deleted Walk the dogs", false]);
  await A.click("[data-a=undo]");
  check("E11 undo delete", (await names()).includes("Walk the dogs"), true);
  await A.click("[data-a=newrow]");
  check("E12 a new row opens its editor", [await A.text(".erow.open .l"), await has(".edb input[data-v=l]")], ["new row", true]);
  await A.click("[data-a=rm][data-k=" + await A.ev(`document.querySelector(".erow.open").dataset.k`) + "]");
  await size(1280);
  await A.click("[data-a=edit][data-k=wake]");
  check("E13 desktop: the editor is in the side panel", [await has(".eside .edb"), await has(".erow .ed")], [true, false]);
  await A.click(".eside [data-a=esave][data-k=wake]");
  check("E13 desktop: an empty side panel says what to do", await has(".eside .eempty"), true);
  await size(390);

  // back on the day: the edits show
  await go("day");
  check("E14 read hides on an office day? no: it shows", await A.ev(`[...document.querySelectorAll(".items .l")].some(e=>e.textContent==="Read")`), true);
  await A.click("[data-a=type][data-k=home]");
  check("E14 read hides on a home day", await A.ev(`[...document.querySelectorAll(".items .l")].some(e=>e.textContent==="Read")`), false);
  await A.click("[data-a=type][data-k=office]");
  await A.click("[data-a=notes][data-k=shop]");
  check("E15 the note shows as text, the link is safe", await A.ev(`(()=>{const a=document.querySelector(".np a");return [document.querySelector(".np .nn").textContent,!!document.querySelector("#pwnn"),a.getAttribute("href"),a.target,a.rel]})()`),
    [NOTE, false, "https://example.com/soup", "_blank", "noopener noreferrer"]);
  await A.key("Escape");
  check("E15 Escape closes the note", await has(".np"), false);

  /* ---------------- night look ---------------- */
  await A.click("[data-a=theme]");
  check("N1 night", [await A.ev(`document.documentElement.dataset.theme`), await pressed("[data-a=theme]")], ["dark", "true"]);
  await synced();
  await reload();
  check("N1 night stays after a reload", [await A.ev(`document.documentElement.dataset.theme`), (await server()).me.prefs.theme], ["dark", "dark"]);
  await A.click("[data-a=theme]");
  check("N1 back to day", await A.ev(`document.documentElement.dataset.theme`), "light");

  /* ---------------- year ---------------- */
  await go("year");
  check("Y1 heatmap: one cell a day", await count(".heat i"), 365);
  await A.click("[data-a=habit][data-k=wake]");
  check("Y2 habit view", [await count(".heat i.hd") > 0, await A.text(".kv dt")], [true, "done"]);
  await A.click("[data-a=habit][data-k=water]");
  check("Y2 a counter shows its average", await A.ev(`[...document.querySelectorAll(".kv dt")].some(d=>d.textContent==="average a day")`), true);
  mkdirSync(dl, {recursive: true});
  await A.downloads(dl);
  await A.click("[data-a=csv]");
  const csvf = join(dl, `${U}-day-2026.csv`);
  for (let i = 0; i < 50 && !existsSync(csvf); i++) await sleep(100);
  check("Y3 CSV", existsSync(csvf) && readFileSync(csvf, "utf8").split("\n")[0], "date,done_pct,wake,walk,water,shop,read,bed,dogs,water_count,shop_items_done,read_min,mood,energy");
  check("Y4 finished counts in the year", await texts(".lfy .lc"), ["Books: 0 in 2026", "Projects: 0 in 2026"]);
  await A.click(".lfy [data-a=go][data-k=log]");
  check("Y4 opens the finished log", [await has(".lyr"), await A.ev(`document.querySelector(".menu [aria-current=page]").textContent`)], [true, "finished"]);

  /* ---------------- finished log ---------------- */
  const lc = () => A.ev(`[...document.querySelectorAll(".lsum .lc")].map(e=>e.firstChild.textContent).join("|")`);
  const titles = () => texts(".llist .lti");
  check("L1 empty", [await A.text(".eempty p"), await lc()], ["Nothing finished in 2026.", "Books: 0 in 2026|Projects: 0 in 2026"]);
  await A.click("[data-a=ladd]");
  check("L2 add form: today, focus on the title, book", [await A.ev(`document.querySelector("form[data-f=log] input[name=d]").value`), await A.ev(`document.activeElement.name`), await pressed("[data-a=ltype][data-v=book]")], [DAY, "t", "true"]);
  await input("form[data-f=log] input[name=t]", "   ");
  await A.ev(`document.querySelector("form[data-f=log]").requestSubmit()`);
  check("L3 a blank title is refused", [await A.text("form[data-f=log] .err"), await count(".llist .le")], ["Give it a title.", 0]);
  await input("form[data-f=log] input[name=t]", "Fix the bike");
  await A.click("[data-a=ltype][data-v=project]"); await A.click("[data-a=lrate][data-v='4']");
  check("L4 typing, type and rating kept across repaints", [await A.ev(`document.querySelector("form[data-f=log] input[name=t]").value`), await pressed("[data-a=ltype][data-v=project]"), await count(".lrb .hf")], ["Fix the bike", "true", 4]);
  await A.click("[data-a=lrate][data-v='4']");
  check("L4 the rating again clears it", await count(".lrb .hf"), 0);
  await A.click("[data-a=lrate][data-v='3']");
  await A.ev(`(()=>{const i=document.querySelector("form[data-f=log] input[name=d]");i.removeAttribute("max");i.value="2027-01-02";i.dispatchEvent(new Event("input",{bubbles:true}));i.form.requestSubmit()})()`);
  check("L5 a future date is refused", [await A.text("form[data-f=log] .err"), await count(".llist .le")], ["Pick the day you finished it, up to today.", 0]);
  await input("form[data-f=log] input[name=d]", DAY);
  await input("form[data-f=log] textarea[name=n]", "New brakes and a bell.");
  await A.ev(`document.querySelector("form[data-f=log]").requestSubmit()`);
  check("L6 add", [await toast(), await lc(), (await titles())[0], await A.text(".llist .lno"), await attr(".llist .lhs", "aria-label"), await A.ev(`document.activeElement.dataset.a`)],
    ["added Fix the bike", "Books: 0 in 2026|Projects: 1 in 2026", "Fix the bike", "New brakes and a bell.", "3 of 5 hearts", "ladd"]);
  await A.click("[data-a=undo]");
  check("L6 undo add", await lc(), "Books: 0 in 2026|Projects: 0 in 2026");
  for (const [t, k, d] of [["Fix the bike", "project", DAY], ["Small Hours", "book", "2026-11-02"], ["Paper Boats", "book", "2026-05-11"], ["Snow Tea", "book", "2025-01-08"]]) {
    await A.click("[data-a=ladd]");
    await input("form[data-f=log] input[name=t]", t); await A.click(`[data-a=ltype][data-v=${k}]`); await input("form[data-f=log] input[name=d]", d);
    await A.ev(`document.querySelector("form[data-f=log]").requestSubmit()`);
  }
  await A.click(`[data-a=lyear][data-v="1"]`);
  check("L7 newest first", await titles(), ["Fix the bike", "Small Hours", "Paper Boats"]);
  await A.click("[data-a=lfilt][data-k=book]");
  check("L8 filter books", [await titles(), await pressed("[data-a=lfilt][data-k=book]")], [["Small Hours", "Paper Boats"], "true"]);
  await A.click("[data-a=lfilt][data-k=project]");
  check("L8 filter projects", await titles(), ["Fix the bike"]);
  await A.click("[data-a=lfilt][data-k=all]");
  const id0 = await A.ev(`document.querySelector(".llist .le").dataset.id`);
  await A.click(`[data-a=ledit][data-k="${id0}"]`);
  check("L9 edit opens in place", [await A.ev(`document.querySelector(".le.open input[name=t]").value`), await pressed("[data-a=ltype][data-v=project]"), await has("[data-a=ldel]")], ["Fix the bike", "true", true]);
  await A.key("Escape");
  check("L9 Escape closes the form", await has("form[data-f=log]"), false);
  await A.click(`[data-a=ledit][data-k="${id0}"]`);
  await input("form[data-f=log] input[name=t]", "Fix the red bike"); await input("form[data-f=log] input[name=d]", "2026-12-01"); await A.click("[data-a=lrate][data-v='5']");
  await A.ev(`document.querySelector("form[data-f=log]").requestSubmit()`);
  check("L9 edit saved", [await toast(), (await titles())[0], await A.text(".llist .le .lme span"), await attr(".llist .lhs", "aria-label")], ["saved Fix the red bike", "Fix the red bike", "project · 1 Dec", "5 of 5 hearts"]);
  await A.click("[data-a=undo]");
  check("L9 undo edit", [(await titles())[0], await A.text(".llist .le .lme span")], ["Fix the bike", "project · 10 Dec"]);
  await A.click(`[data-a=ledit][data-k="${id0}"]`); await A.click(`[data-a=ldel][data-k="${id0}"]`);
  check("L10 delete", [await toast(), (await titles()).includes("Fix the bike"), await lc()], ["deleted Fix the bike", false, "Books: 2 in 2026|Projects: 0 in 2026"]);
  await A.click("[data-a=undo]");
  check("L10 undo delete", [(await titles()).includes("Fix the bike"), await lc()], [true, "Books: 2 in 2026|Projects: 1 in 2026"]);
  // goals and the party
  await A.click("[data-a=lgset][data-k=project]");
  check("L11 set a project goal", [await lc(), await toast(), await has("[data-a=lgstep][data-k=project]")], ["Books: 2 in 2026|Projects: 1 of 4 in 2026", "goal set: 4 projects in 2026", true]);
  await A.click("[data-a=lgstep][data-k=project][data-v='1']");
  check("L11 raise the goal", await lc(), "Books: 2 in 2026|Projects: 1 of 5 in 2026");
  for (let i = 0; i < 4; i++) await A.click("[data-a=lgstep][data-k=project][data-v='-1']");
  check("L12 lowering to the count reaches the goal: party", [await lc(), await toast(), await has(".lcel .ros.win"), await count(".lcel .dog"), await A.text(".lcel p"), await A.text(".lsum .tag.ok")],
    ["Books: 2 in 2026|Projects: 1 of 1 in 2026", "1 project in 2026 · goal reached!", true, 2, "goal reached!1 project in 2026", "goal reached"]);
  await A.click("[data-a=lfilt][data-k=all]");
  check("L12 the party plays once, stays shown", [await has(".lcel"), await has(".lcel .ros.win")], [true, false]);
  await A.click("[data-a=lgclr][data-k=project]");
  check("L13 clear the goal", [await lc(), await toast(), await has(".lcel"), await has("[data-a=lgset][data-k=project]")], ["Books: 2 in 2026|Projects: 1 in 2026", "no project goal for 2026", false, true]);
  await A.click("[data-a=undo]");
  check("L13 undo clear", await lc(), "Books: 2 in 2026|Projects: 1 of 1 in 2026");
  await A.click("[data-a=lgo][data-k=project]"); await A.click("[data-a=lgclr][data-k=project]");
  // years
  await A.click(`[data-a=lyear][data-v="-1"]`);
  check("L14 previous year", [await A.text(".lyr b"), await lc(), await titles()], ["2025", "Books: 1 in 2025|Projects: 0 in 2025", ["Snow Tea"]]);
  for (let i = 0; i < 6; i++) await A.click(`[data-a=lyear][data-v="-1"]`);
  check("L14 the oldest year stops", [await A.text(".lyr b"), await A.ev(`document.querySelector('[data-a=lyear][data-v="-1"]').disabled`), await A.text(".eempty p")], ["2020", true, "Nothing finished in 2020."]);
  for (let i = 0; i < 8; i++) await A.click(`[data-a=lyear][data-v="1"]`);
  check("L14 next year stops, empty", [await A.text(".lyr b"), await A.ev(`document.querySelector('[data-a=lyear][data-v="1"]').disabled`), await A.text(".eempty p")], ["2027", true, "Nothing finished in 2027 yet."]);
  await A.click(`[data-a=lyear][data-v="-1"]`);
  // HTML in a title stays text
  const BAD = `<img src=x id=pwn12 onerror="document.body.dataset.pwn=1"> <b>not bold</b>`, BADN = `<script>alert(1)</script> & "quotes" stay text`;
  await A.click("[data-a=ladd]");
  await input("form[data-f=log] input[name=t]", BAD); await input("form[data-f=log] textarea[name=n]", BADN);
  await A.ev(`document.querySelector("form[data-f=log]").requestSubmit()`);
  await sleep(200);
  // entries of one date sort by their random id, so find this one by its title
  const bad = `[...document.querySelectorAll(".llist .le")].find(e=>e.querySelector(".lti").textContent===${J(BAD)})`;
  check("L15 an HTML title shows as text", [(await titles()).filter(t => t === BAD)[0], await A.ev(`${bad}.querySelector(".lno").textContent`), await has("#pwn12"), await A.ev(`document.body.dataset.pwn||null`), await count(".llist b,.llist img,.llist script"), await A.ev(`${bad}.querySelector("[data-a=ledit]").getAttribute("aria-label")`), await toast()],
    [BAD, BADN, false, null, 0, "edit " + BAD, "added " + BAD]);
  const hid = await A.ev(`${bad}.dataset.id`);
  await A.click(`[data-a=ledit][data-k="${hid}"]`);
  check("L15 and in the edit field", [await A.ev(`document.querySelector("form[data-f=log] input[name=t]").value`), await has("#pwn12")], [BAD, false]);
  await A.click("[data-a=lx]");
  await synced();
  check("L16 the log is on the server", Object.values((await server()).me.log).map(e => e.title).sort(), ["Fix the bike", "Paper Boats", "Small Hours", "Snow Tea", BAD].sort());

  /* ---------------- backup and restore ---------------- */
  await go("day");
  await A.click("[data-a=backup]");
  const bk = join(dl, `${U}-day-backup-${DAY}.json`);
  for (let i = 0; i < 50 && !existsSync(bk); i++) await sleep(100);
  const backup = existsSync(bk) ? JSON.parse(readFileSync(bk, "utf8")) : {};
  check("R1 the backup holds the finished log", [backup.app, Object.keys(backup.log || {}).length, !!backup.rows?.wake], ["pawday", 5, true]);
  const evil = `<img src=x id=pwn onerror=alert(1)>`;
  backup.rows.wake.l = evil;
  Object.values(backup.log)[0].title = evil;
  backup.log.zz = {title: "Restored book", type: "book", date: "2026-03-03", rating: 2, note: ""};
  const hostile = join(dl, "hostile.json");
  writeFileSync(hostile, J(backup));
  await A.setFile('input[data-f="file"]', hostile);
  await A.until(`document.querySelector("#restore")`);
  check("R2 the restore sheet counts what comes back", (await A.text("#restore p")).includes("6 finished"), true);
  await A.key("Escape");
  check("R2 Escape closes it", await has("#restore"), false);
  await A.setFile('input[data-f="file"]', hostile);
  await A.until(`document.querySelector("#restore")`);
  await A.click("[data-a=rstok]");
  await A.until(`(document.querySelector("#toast span")||{}).textContent?.startsWith("restored backup from")`);
  check("R3 a hostile label shows as text", [await A.ev(`[...document.querySelectorAll(".items .l")].some(e=>e.textContent===${J(evil)})`), await has("#pwn")], [true, false]);
  await go("log");
  check("R3 the log came back, as text", [(await titles()).includes("Restored book"), (await titles()).includes(evil), await has("#pwn")], [true, true, false]);
  check("R3 the server holds it", Object.keys((await server()).me.log).length, 6);

  /* ---------------- devices ---------------- */
  await go("devices");
  await A.until(`document.querySelectorAll(".devs li").length===1`);
  check("V1 this device is listed", (await A.text(".devs li")).includes("this device"), true);
  await A.click("[data-a=qr]");
  await A.until(`document.querySelector("#qr")`);
  check("V2 a pairing link with a QR code", [/#p=[A-Za-z0-9_-]{43}$/.test(await A.text("#link")), await has("#qr path")], [true, true]);
  const q0 = await A.text(".qrc"); await sleep(2200);
  check("V2 the link counts down", (await A.text(".qrc")) !== q0, true);
  await A.click("[data-a=qrx]");
  await A.until(`!document.querySelector("#qr")`);

  /* ---------------- gate screens in the diary look (this device last opened a diary) ---------------- */
  await A.goto(FX.link(U));
  await A.until(`document.querySelector("#claim")`);
  check("G1 pair screen", [await A.text(".gate h3"), await A.ev(`[...document.querySelectorAll("form[data-f=pair] option")].map(o=>o.textContent).join(",")`)], ["Pair this device as Jill?", "phone,tablet,laptop,desktop"]);
  check("G1 contrast", await A.ev(CONTRAST("#app *")), []);
  await A.click("[data-a=notme]");
  await A.until(`document.querySelector(".hello")`);
  await A.goto(URL0 + "#p=" + "A".repeat(43));
  await A.until(`document.querySelector("#err")`);
  check("G2 a used link shows the unpaired screen", [await A.text(".gate h3"), (await A.text("#err")).includes("used or has run out")], ["This device isn't paired yet", true]);
  await A.submit("form[data-f=paste]", {link: "hello"});
  check("G2 pasted text that is no link", (await A.text("#err")).includes("isn't a pairing link"), true);
  check("G2 contrast, tap targets, names", [await A.ev(CONTRAST("#app *")), await A.ev(TAPS), await A.ev(NAMES)], [[], [], []]);
  await A.goto(FX.link("leon"));
  await A.until(`document.querySelector("#claim")`);
  await A.click("#claim");
  await A.until(`document.querySelector("[data-a=switch]")`);
  await A.click("[data-a=switch]");
  await A.until(`document.querySelector("[data-a=who][data-k=${U}]")`);
  await A.click(`[data-a=who][data-k=${U}]`);
  await A.until(`document.querySelector(".hello")`);
  check("G3 two people on one device: switch user in the menu", (await texts(".menu .mi")).includes("switch user"), true);
  await A.click("[data-a=switch]");
  await A.until(`document.querySelector(".who")`);
  check("G3 the picker", [await texts(".who b"), await A.ev(CONTRAST("#app *")), await A.ev(TAPS), await A.ev(NAMES)], [["Leon", "Jill"], [], [], []]);
  await A.click(`[data-a=who][data-k=${U}]`);
  await A.until(`document.querySelector(".hello")`);
  // leave the other person's devices as they were
  check("G3 sign this device out for Leon again", await A.ev(`(async()=>{const d=await (await fetch("api/u/leon/devices")).json(),me=d.find(x=>x.me);
    return (await fetch("api/u/leon/devices/"+me.id,{method:"DELETE",headers:{"Content-Type":"application/json"}})).status})()`), 204);
  await reload();

  /* ---------------- accessibility, every screen, day and night ---------------- */
  const screens = [["day", null], ["year", null], ["edit", "[data-a=edit][data-k=shop]"], ["log", "[data-a=ladd]"], ["devices", null]];
  for (const t of ["light", "dark"]) {
    await theme(t);
    for (const [v, open] of screens) {
      await go(v);
      if (open) await A.click(open);
      if (v === "log") await A.click("[data-a=lgo][data-k=book]").catch(() => A.click("[data-a=lgset][data-k=book]"));
      check(`A1 contrast >= 4.5, ${v}, ${t === "dark" ? "night" : "day"}`, await A.ev(CONTRAST("#app *")), []);
    }
  }
  await theme("light");
  for (const [v, open] of screens) {
    await go(v);
    if (open) await A.click(open);
    check(`A2 phone tap targets >= 40px, ${v}`, await A.ev(TAPS), []);
    check(`A3 every button has a name, ${v}`, await A.ev(NAMES), []);
    const wide = [];
    for (const w of [360, 390, 1280]) { await size(w); await sleep(50); if (!await A.ev(WIDE)) wide.push(w); }
    await size(390);
    check(`A4 no sideways scroll at 360, 390, 1280, ${v}`, wide, []);
  }
  await go("day");
  await A.S("Emulation.setEmulatedMedia", {features: [{name: "prefers-reduced-motion", value: "reduce"}]});
  await A.click("[data-a=paw][data-k=dogs][data-i='2']");
  check("A5 reduced motion: nothing moves", [await A.ev(`getComputedStyle(document.querySelector(".dog .tl")).animationName`), await has(".pups.walk")], ["none", false]);
  await A.S("Emulation.setEmulatedMedia", {features: [{name: "prefers-reduced-motion", value: "no-preference"}]});

  /* ---------------- own stickers: served by the API, used instead of the drawn ones ---------------- */
  const cfgFile = join(FX.conf, "config.json"), cfg0 = readFileSync(cfgFile, "utf8"), cfg = JSON.parse(cfg0);
  mkdirSync(join(FX.conf, "stickers"), {recursive: true});
  writeFileSync(join(FX.conf, "stickers", "one.png"), png(8, 8, [255, 140, 170]));
  writeFileSync(join(FX.conf, "stickers", "two.png"), png(8, 8, [150, 220, 190]));
  writeFileSync(join(FX.conf, "stickers", "zz-new.png"), png(8, 8, [90, 120, 190]));
  cfg.users[U].stickers = [{file: "one.png", c: [50, 50, 1]}, {file: "two.png", c: [40, 60, 1.5]}];
  writeFileSync(cfgFile, J(cfg));
  await FX.ctl("restart");
  await reload();
  await A.until(`document.querySelectorAll(".pst.ok").length>=2`);
  check("S1 own stickers come from the API", [...new Set(await A.ev(`[...document.querySelectorAll(".items .pst img")].map(i=>i.getAttribute("src"))`))].sort(),
    [0, 1, 2].map(i => `api/u/${U}/stickers/${i}`));
  check("S1 only own stickers on the rows", await count(".items [data-a=tick] svg.st"), 0);
  check("S1 the picture is framed, not changed", await A.ev(`(()=>{const i=document.querySelector(".pst img");return [i.naturalWidth,getComputedStyle(i.parentElement).borderRadius]})()`), [8, "50%"]);
  check("S1 a picture nobody listed joins the sticker game", (await go("stickers"), await A.click("[data-a=stfilter][data-k=mine]"), await A.ev(`document.querySelectorAll(".stc li").length`)), 3);
  const pid = await A.ev(`fetch("api/me").then(r=>r.json()).then(p=>"p-"+p.find(x=>x.id==="${U}").stickerIds[0])`);
  check("S4 an earned look", await patch({me: {album: {got: {[pid + "-gold"]: "2026-12-01"}}}}), 200);
  await reload();
  await go("stickers");
  await A.click(`[data-a=stlooks][data-k=${pid}]`);
  check("S4 five looks, two to choose from", [await count("[data-a=stlook]"), await count("[data-a=stlook]:not(:disabled)")], [5, 2]);
  await A.click(`[data-a=stlook][data-v=${pid}-gold]`);
  await go("day");
  check("S4 the rows wear the chosen look", await count(".items .f-gold") > 0, true);
  await go("stickers");
  await A.click(`[data-a=stlooks][data-k=${pid}]`);
  await A.click(`[data-a=stlook][data-v=${pid}]`);
  await go("day");
  check("S4 plain puts it back", await count(".items .f-gold"), 0);
  const more = Array.from({length: 22}, (_, i) => `zz-p${10 + i}.png`), past = Array.from({length: 11}, (_, i) => new Date(Date.parse(DAY) - (i + 2) * 864e5).toISOString().slice(0, 10));
  for (const f of more) writeFileSync(join(FX.conf, "stickers", f), png(8, 8, [120, 160, 220]));
  await FX.ctl("restart");
  const keys = await A.ev(`fetch("api/u/${U}/state").then(r=>r.json()).then(x=>Object.entries(x.me.rows).map(([k,r])=>[k,r.kind,r.n]))`), full = {ticks: Object.fromEntries(keys.filter(x => x[1] !== "count").map(x => [x[0], 1])), cnt: Object.fromEntries(keys.filter(x => x[1] === "count").map(x => [x[0], x[2]]))};
  const start0 = await A.ev(`fetch("api/u/${U}/state").then(r=>r.json()).then(x=>(x.me.album||{}).start||null)`);
  check("S5 eleven good days", await patch({me: {album: {start: past[10]}, days: Object.fromEntries(past.map(d => [d, full]))}}), 200);
  await reload();
  await go("stickers");
  check("S5 enough stars", await A.ev(`+document.querySelectorAll(".gt .num")[1].textContent>=10`), true);
  await A.click("[data-a=stfilter][data-k=star]");
  await A.click("[data-a=stfilter][data-k=all]");
  await A.ev("scrollTo(0,0)");
  await A.click(".gt [data-a=stfilter]");
  await sleep(200);
  check("S5 choose one goes to the pictures", await A.ev(`(()=>{const t=document.querySelector(".coll").getBoundingClientRect().top,left=document.documentElement.scrollHeight-innerHeight-scrollY;return scrollY>100&&t>=-2&&(t<5||left<2)?"there":[scrollY,t,left].join()})()`), "there");
  const buy = await count("[data-a=stbuy]");
  await A.click("[data-a=stbuy]");
  check("S5 ten stars open the chosen picture", [buy > 0, await count(".stc li:not(.lock):not(.can)")], [true, 1]);
  check("S5 cleaned up", await patch({me: {album: {start: start0, got: null}, days: Object.fromEntries(past.map(d => [d, null]))}}), 200);
  await reload();
  const B = await newPage("B");
  await B.goto(URL0);
  await B.until(`document.readyState==="complete"`);
  check("S2 no cookie, no sticker", [401, 404].includes(await B.ev(`fetch("api/u/${U}/stickers/0").then(r=>r.status)`)), true);
  writeFileSync(cfgFile, cfg0);
  for (const f of ["one.png", "two.png", "zz-new.png", ...more]) rmSync(join(FX.conf, "stickers", f));
  await FX.ctl("restart");
  await reload();
  check("S3 without own stickers the drawn ones are back", [await count(".pst"), await count("[data-a=tick] svg.st") > 0], [0, true]);

  /* ---------------- a tick never moves the page (iPhone home-screen app) ---------------- */
  // iOS can lay the page out while a repaint has it empty, which drops the scroll position: force that here
  await A.ev(`(()=>{const r=document.getElementById("app"),d=Object.getOwnPropertyDescriptor(Element.prototype,"innerHTML");Object.defineProperty(r,"innerHTML",{configurable:true,get(){return d.get.call(r)},set(v){d.set.call(r,"");void document.documentElement.scrollHeight;scrollBy(0,0);d.set.call(r,v)}})})()`);
  const keeps = async () => A.ev(`(async()=>{const b=[...document.querySelectorAll("[data-a=tick]")].pop();b.scrollIntoView({block:"center"});const y=Math.round(scrollY);b.click();await new Promise(r=>setTimeout(r,300));const n=Math.round(scrollY);return [y>100,Math.abs(n-y)<=1]})()`);
  await go("day");
  check("Q1 ticking keeps the scroll position", await keeps(), [true, true]);
  check("Q2 unticking too", await keeps(), [true, true]);
  await A.ev(`(()=>{delete document.getElementById("app").innerHTML})()`);

  /* ---------------- sticker game (feature "stickers") ---------------- */
  const page = async () => A.ev(`fetch("api/u/${U}/state").then(r=>r.json()).then(x=>Object.values((((x.me.album||{}).pages||{})["${DAY.slice(0, 7)}"])||{}))`);
  const until = async f => { for (let i = 0; i < 40 && !await f(); i++) await sleep(150); return f(); };
  await go("stickers");
  await A.click("[data-a=stfilter][data-k=friends]");
  check("G1 the collection: 78 friends, all still in packs", [await count(".stc li"), await count(".stc li.lock")], [78, 78]);
  await A.click("[data-a=sthelp]");
  check("G1 how it works", [await count(".ghow dt") >= 4, await A.ev(`document.querySelector("[data-a=sthelp]").getAttribute("aria-expanded")`)], [true, "true"]);
  check("G1 contrast, tap targets, names", [await A.ev(CONTRAST(".ghow *, .gt *")), await A.ev(NAMES)], [[], []]);
  await A.click(".ghow [data-a=sthelp]");
  await A.click("[data-a=stpack]");
  check("G1 the gift pack holds two stickers", [await count(".gp .og"), await count("[data-a=pgadd]")], [2, 2]);
  await A.click(".gp [data-a=stpack]");
  check("G1 the pack is put away", [await count(".gp"), await count("[data-a=stpack]")], [0, 0]);
  const mine = await A.ev(`document.querySelector("[data-a=pgadd]").dataset.v`);
  check("G1 the art loads", await until(() => A.ev(`(i=>i.complete&&i.naturalWidth>0)(document.querySelector(".stc img"))`)), true);
  await A.click("[data-a=pgadd]");
  check("G2 a tap puts the sticker on the page, chosen", [await count(".sit.sel"), await count("[data-a=pgset]")], [1, 6]);
  await A.ev(`document.querySelector(".spage").scrollIntoView({block:"center"})`);
  const box = await A.ev(`(()=>{const p=document.querySelector(".spage").getBoundingClientRect(),s=document.querySelector(".sit").getBoundingClientRect();return [p.x,p.y,p.width,p.height,s.x+s.width/2,s.y+s.height/2]})()`);
  const to = [box[0] + box[2] * .7, box[1] + box[3] * .6], mouse = (type, x, y) => A.S("Input.dispatchMouseEvent", {type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1});
  await mouse("mousePressed", box[4], box[5]);
  await mouse("mouseMoved", (box[4] + to[0]) / 2, (box[5] + to[1]) / 2);
  await mouse("mouseMoved", ...to);
  await mouse("mouseReleased", ...to);
  check("G3 dragging moves it and saves the place", await until(async () => { const [q] = await page(); return !!q && Math.abs(q.x - 700) < 15 && Math.abs(q.y - 600) < 15; }), true);
  await sleep(100);
  check("G3 it stays chosen after the drop", await count(".sit.sel"), 1);
  await A.click("[data-a=pgset][data-v=big]");
  check("G4 bigger is saved", await until(async () => ((await page())[0] || {}).z === 120), true);
  await A.click("[data-a=pgset][data-v=del]");
  check("G4 take off", [await count(".sit"), await until(async () => (await page()).length === 0)], [0, true]);
  const rowK = await A.ev(`document.querySelector("[data-a=strows]").dataset.k`);
  await A.click(`[data-a=strows][data-k=${rowK}]`);
  await A.click(`[data-a=stset][data-v=${mine}]`);
  await go("day");
  check("G5 the row wears its sticker", await A.ev(`document.querySelectorAll('.tk img[src="static/st/${mine}.svg"]').length`), 1);
  check("G6 no sideways scroll on a small phone", (await size(320), await go("stickers"), await A.ev("document.documentElement.scrollWidth<=innerWidth")), true);
  await size(390);

  /* ---------------- period tracker (feature "cycle") ---------------- */
  const back = n => new Date(Date.parse(DAY) - n * 864e5).toISOString().slice(0, 10), saved = () => A.ev(`fetch("api/u/${U}/state").then(r=>r.json()).then(x=>JSON.stringify(Object.entries((x.me.cycle||{}).p||{}).sort()))`);
  const savedAs = async want => { for (let i = 0; i < 40 && await saved() !== want; i++) await sleep(150); return saved(); };
  await go("cycle");
  check("P1 a new page offers the last months, all optional", [await count(".cyn"), await count("[data-a=cyform][data-v='3']")], [0, 1]);
  await A.click("[data-a=cyform]");
  check("P2 three months, first day and how long", await A.ev(`[...document.querySelectorAll("form[data-f=cysave] input")].map(i=>i.name+(i.required?"!":"")).join()`), "s0,n0,s1,n1,s2,n2");
  const want = JSON.stringify([[back(54), {e: back(51)}], [back(25), {e: back(21)}]]);
  await A.submit("form[data-f=cysave]", {s0: back(25), n0: 5, s1: back(54), n1: 4});
  await A.until(`document.querySelectorAll(".cyn li").length===3`);
  check("P3 saved on the server", await savedAs(want), want);
  check("P4 the calendar shows logged and likely days", [await count(".cd.on") > 0 || await count(".cd.may") > 0, await count(".cyl li")], [true, 2]);
  await A.click("[data-a=cystart]");
  await A.until(`/day 1/.test(document.querySelector(".cyhead h3").textContent)`);
  await A.click("[data-a=undo]");
  await A.until(`document.querySelectorAll(".cyl li").length===2`);
  await go("day");
  check("P5 two past periods are too few for a year of dates", await count(".cyy"), 0);
  check("P5 the day page has one line about it", await count(".cyline"), 1);
  check("P6 no sideways scroll on a small phone", (await size(320), await go("cycle"), await A.ev("document.documentElement.scrollWidth<=innerWidth")), true);
  await size(390);

  /* ---------------- screenshots for a look next to the sample ---------------- */
  if (process.env.SHOTS) {
    mkdirSync(process.env.SHOTS, {recursive: true});
    for (const t of ["light", "dark"]) {
      await theme(t);
      for (const w of [390, 1280]) for (const [v] of screens) {
        await size(w); await go(v); await sleep(1300);
        const h = await A.ev(`Math.min(document.documentElement.scrollHeight,6000)`);
        const {data} = await A.S("Page.captureScreenshot", {format: "png", captureBeyondViewport: true, clip: {x: 0, y: 0, width: w, height: h, scale: 1}});
        writeFileSync(join(process.env.SHOTS, `${v}-${w}-${t === "dark" ? "night" : "day"}.png`), Buffer.from(data, "base64"));
      }
    }
    await theme("light");
  }
}
