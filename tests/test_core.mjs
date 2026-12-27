// node --test tests/test_core.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import * as C from "../static/core.mjs";
import * as L from "../static/album.mjs";
const {act,applyPatch,diff,viewOf,UI0,addDays} = C;

/* ---------------- fixtures: made-up people and plans ---------------- */
const T0="2026-12-10";                                   // a Thursday
const NOW=new Date(2026,11,10,12,48).getTime();          // 12:48 local time on T0
const row=(l,o={})=>({l,t:"",kind:"tick",s:"",days:[0,1,2,3,4,5,6],streak:0,goal:0,note:"",links:[],...o});
const people={leon:"Leon",jill:"Jill"},starter={rows:{wake:row("Get up",{t:"7:00",streak:1}),tea:row("Tea")},order:["wake","tea"]};
// the profile shape GET api/me returns
const A={id:"leon",name:"Leon",style:"sheet",accent:"#336699",features:[],dayTypes:[],starter,stickers:[],people};
const B={id:"jill",name:"Jill",style:"diary",accent:"#993366",features:["log"],dayTypes:[],starter,stickers:[],people};
const ROWS={wake:row("Wake up",{t:"6:45",streak:1}),walk:row("Morning walk",{t:"7:00–7:30",streak:1}),
 water:row("Water",{kind:"count",n:8,unit:"glasses",streak:1}),work:row("Work",{kind:"info",t:"9:00–5:00",days:[0,1,2,3,4]}),
 focus:row("Focus block",{goal:3,days:[0,1,2,3,4]}),shop:row("Groceries",{kind:"list",items:["milk","eggs","rice"]}),
 read:row("Read",{kind:"timed",min:20,goal:5}),str:row("Stretch",{kind:"opt"}),lunch:row("Pack lunch",{types:["office","office-full"]}),
 bed:row("Bed",{streak:1})};
const SROWS={dogs:row("Dogs out",{kind:"dogs"}),feed:row("Feed the cat")};
const docs=()=>({me:{v:1,rev:3,rows:structuredClone(ROWS),order:Object.keys(ROWS),prefs:{},days:{}},shared:{v:1,rev:1,rows:structuredClone(SROWS),days:{}}});
const mk=(o={})=>{const d=docs();return {me:d.me,shared:d.shared,profile:A,date:T0,today:T0,ui:UI0(T0),...o}};
const run=(st,...as)=>as.reduce((x,a)=>act(x,{now:NOW,...a}),st);
const V=(st,now=NOW)=>viewOf(st,now);
const day=(st,d=T0)=>st.me.days[d]||{};
const R=(s,k)=>C.rows(s).find(r=>r.k===k);

/* ---------------- model ---------------- */
test("C1 dates: local today, add days across month, year and DST, Monday first, strict ISO check",()=>{
 assert.equal(C.isoOf(NOW),T0);
 assert.equal(addDays("2026-12-31",1),"2027-01-01");
 assert.equal(addDays("2026-03-01",-1),"2026-02-28");
 assert.equal(addDays("2026-03-28",2),"2026-03-30");
 assert.equal(addDays("2026-10-24",2),"2026-10-26");
 assert.equal(C.weekday("2026-12-07"),0);assert.equal(C.weekday("2026-12-13"),6);
 for(const ok of ["2026-02-28","2024-02-29"])assert.ok(C.isDate(ok));
 for(const bad of ["2026-02-30","2026-2-1","2025-02-29","","2026-12-10T00:00",null,20261210])assert.ok(!C.isDate(bad),String(bad));
});

test("C2 plan order: own order, then own rows not in the order, then shared; shared marked; dangling keys skipped",()=>{
 const st=mk();st.me.order=["bed","gone","wake"];
 const P=C.planOf(st.me,st.shared),ks=P.map(r=>r.k);
 assert.deepEqual(ks.slice(0,3),["bed","wake","walk"]);
 assert.deepEqual(ks.slice(-2),["dogs","feed"]);
 assert.ok(!ks.includes("gone"));
 assert.equal(P.find(r=>r.k==="feed").shared,1);assert.equal(P.find(r=>r.k==="wake").shared,undefined);
});

test("C3 rows for a day: weekday filter, extra rows after the plan with their tags",()=>{
 const st=mk();st.me.days["2026-12-12"]={extra:{x1:row("Call the plumber"),c2:{...row("Return parcel"),from:"2026-12-08"}}};
 const sat=V({...st,date:"2026-12-12"});
 assert.equal(sat.wkend,1);
 assert.ok(!R(sat,"work")&&!R(sat,"focus"));
 assert.deepEqual(C.rows(sat).map(r=>r.k).slice(-2),["x1","c2"]);
 assert.equal(R(sat,"x1").today,1);assert.equal(R(sat,"c2").from,"Tue 8");assert.equal(R(sat,"c2").fromDate,"2026-12-08");
 const thu=V(st);assert.ok(R(thu,"work")&&R(thu,"focus"));assert.equal(thu.wkend,0);
});

test("C4 day types: default first kind, per-row filter, bad type refused, weekend kinds, profile list",()=>{
 let st=mk();
 assert.equal(V(st).type,"home");assert.ok(!R(V(st),"lunch"));
 st=run(st,{a:"type",k:"office"});
 assert.equal(day(st).type,"office");assert.ok(R(V(st),"lunch"));
 assert.equal(run(st,{a:"type",k:"<b>"}),st);
 assert.equal(run(st,{a:"type",k:"out-all"}),st,"a weekend kind on a weekday");
 const sat=mk({date:"2026-12-12"});assert.deepEqual(V(sat).kinds.map(x=>x[0]),["home","out-half","out-all"]);
 assert.equal(day(run(sat,{a:"type",k:"out-all"}),"2026-12-12").type,"out-all");
 const custom=mk({profile:{...A,dayTypes:[{id:"calm",label:"calm day"},{id:"busy",label:"busy day"}]}});
 assert.deepEqual(V(custom).kinds,[["calm","calm day"],["busy","busy day"]]);assert.equal(V(custom).type,"calm");
 assert.deepEqual(V({...custom,date:"2026-12-12"}).kinds.map(x=>x[0]),["calm","busy"],"one list for every day");
 assert.deepEqual(run(custom,{a:"etypes",k:"wake",v:"busy"}).me.rows.wake.types,["busy"]);
 assert.equal(run(custom,{a:"etypes",k:"wake",v:"office"}),custom,"a type not in this profile");
});

test("C5 progress: counted rows only, skip and move leave the count, dogs count 4 outings",()=>{
 let st=mk();let s=V(st);
 assert.deepEqual(C.cnt(s),{have:0,need:12});      // 7 own counted rows + dogs (4) + feed
 st=run(st,{a:"tick",k:"wake"},{a:"tick",k:"str"},{a:"paw",k:"dogs",i:1});s=V(st);
 assert.deepEqual(C.cnt(s),{have:3,need:12});assert.equal(C.prog(s),25);assert.equal(C.left(s),8);
 st=run(st,{a:"skip",k:"walk"},{a:"moveto",k:"bed",v:"2026-12-11"});s=V(st);
 assert.deepEqual(C.cnt(s),{have:3,need:10});
 assert.ok(C.away(s,R(s,"walk"))&&C.away(s,R(s,"bed")));
});

test("C6 list task: ticking it ticks every item, unticking clears them, undo restores",()=>{
 let st=mk();st=run(st,{a:"item",k:"shop",i:"t0"});
 st=run(st,{a:"tick",k:"shop"});let s=V(st);
 assert.equal(s.ticks.shop,1);assert.ok(s.lst.shop.every(x=>x.on));assert.equal(s.toast.m,"ticked Groceries and all 3 items");
 st=run(st,{a:"tick",k:"shop"});s=V(st);
 assert.ok(!s.ticks.shop);assert.ok(s.lst.shop.every(x=>!x.on));assert.equal(s.toast.m,"unticked Groceries and its items");
 st=run(st,{a:"undo"});s=V(st);assert.equal(s.ticks.shop,1);assert.ok(s.lst.shop.every(x=>x.on));
 assert.equal(run(st,{a:"undo"}),st,"nothing left to undo");
});

test("C7 list items: the last item ticks the task, one item off unticks it, both with undo",()=>{
 let st=mk();st=run(st,{a:"item",k:"shop",i:"t0"},{a:"item",k:"shop",i:"t1"});
 assert.ok(!V(st).ticks.shop);
 st=run(st,{a:"item",k:"shop",i:"t2"});let s=V(st);
 assert.equal(s.ticks.shop,1);assert.equal(s.toast.m,"all 3 items done · Groceries ticked");assert.equal(s.newK,"shop");
 st=run(st,{a:"item",k:"shop",i:"t1"});s=V(st);assert.ok(!s.ticks.shop);assert.equal(s.toast.m,"Groceries unticked");
 st=run(st,{a:"undo"});assert.equal(V(st).ticks.shop,1);
 assert.equal(run(st,{a:"item",k:"shop",i:"nope"}),st);assert.equal(run(st,{a:"item",k:"wake",i:"t0"}),st);
});

test("C8 list edits stay on that day: add, rename, remove; the usual list is untouched",()=>{
 let st=mk();st=run(st,{a:"iadd",k:"shop",l:"  bread  "},{a:"iname",k:"shop",i:"t0",l:"oat milk"});
 const L=V(st).lst.shop;assert.deepEqual(L.map(x=>x.l),["oat milk","eggs","rice","bread"]);
 assert.ok(C.okKey(L[3].id));assert.deepEqual(st.me.rows.shop.items,["milk","eggs","rice"]);
 assert.equal(V({...st,date:"2026-12-11"}).lst.shop,undefined,"next day starts from the usual items");
 st=run(st,{a:"item",k:"shop",i:"t0"},{a:"item",k:"shop",i:"t1"},{a:"item",k:"shop",i:"t2"});
 assert.ok(!V(st).ticks.shop);
 st=run(st,{a:"irm",k:"shop",i:L[3].id});assert.equal(V(st).ticks.shop,1,"removing the only open item finishes the task");
 assert.equal(V(st).toast.m,"removed bread");
 assert.equal(run(st,{a:"iname",k:"shop",i:"t0",l:"   "}),st);assert.equal(run(st,{a:"iadd",k:"shop",l:""}),st);
 for(let i=0;i<40;i++)st=run(st,{a:"iadd",k:"shop",l:"x"+i});
 assert.equal(V(st).lst.shop.length,30);
 assert.equal(V(run(st,{a:"iname",k:"shop",i:"t0",l:"y".repeat(99)})).lst.shop[0].l.length,40);
});

test("C9 counter: ticks itself at the goal, clamps 0-99, undo",()=>{
 let st=mk();for(let i=0;i<7;i++)st=run(st,{a:"cinc",k:"water"});
 let s=V(st);assert.ok(!C.isDone(s,R(s,"water")));
 st=run(st,{a:"cinc",k:"water"});s=V(st);
 assert.ok(C.isDone(s,R(s,"water")));assert.equal(s.toast.m,"8 of 8 glasses · Water ticked");assert.ok(s.toast.undo);
 st=run(st,{a:"undo"});assert.equal(V(st).cnt.water,7);
 st=run(st,{a:"cdec",k:"water"});assert.equal(V(st).cnt.water,6);
 let z=mk();z=run(z,{a:"cdec",k:"water"});assert.equal(V(z).cnt.water,0);
 for(let i=0;i<120;i++)z=run(z,{a:"cinc",k:"water"});assert.equal(V(z).cnt.water,99);
 assert.equal(run(z,{a:"cinc",k:"wake"}),z);assert.equal(run(z,{a:"tick",k:"water"}),z,"a counter has no tick box");
});

test("C10 timed task and focus timer: end time, pause, resume, self-tick at the end, manual tick",()=>{
 const st=run(mk(),{a:"focus",k:"read"});
 assert.deepEqual({...st.ui.timer,end:0},{k:"read",d:T0,l:"Read",phase:"focus",left:1200,len:20,auto:1,run:true,end:0});
 assert.equal(V(st,NOW+60000).timer.left,1140);
 assert.equal(act(st,{a:"tdue",now:NOW+1000}),st,"not due yet");
 const done=act(st,{a:"tdue",now:NOW+1200000}),s=V(done);
 assert.equal(s.ticks.read,1);assert.equal(s.timer.phase,"done");assert.equal(s.toast.m,"Read ticked · 20 minutes done");
 let f=run(mk(),{a:"focus",k:"wake"});assert.equal(f.ui.timer.left,1500);assert.equal(f.ui.timer.auto,undefined);
 f=act(f,{a:"tpause",now:NOW+100000});assert.equal(f.ui.timer.left,1400);assert.equal(f.ui.timer.run,false);
 f=act(f,{a:"tstart",now:NOW+200000});assert.equal(f.ui.timer.end,NOW+200000+1400000);
 const d2=act(f,{a:"tdue",now:NOW+1600000});assert.equal(V(d2).timer.phase,"done");assert.ok(!V(d2).ticks.wake,"plain focus does not tick");
 f=run(f,{a:"ttick"});assert.equal(V(f).ticks.wake,1);assert.equal(V(f).toast.m,"Wake up ticked");
 f=run(f,{a:"tbreak"});assert.equal(f.ui.timer.phase,"break");assert.equal(f.ui.timer.left,300);
 f=run(f,{a:"tskip"});assert.equal(f.ui.timer.phase,"focus");assert.equal(f.ui.timer.run,false);
 f=run(f,{a:"treset"});assert.equal(f.ui.timer.left,1500);
 f=run(f,{a:"tlen"});assert.equal(f.ui.timer.edit,true);
 f=run(f,{a:"tclose"});assert.equal(f.ui.timer,null);
 assert.equal(run(f,{a:"tstart"}),f);
});

test("C11 streaks: open today keeps it, a miss breaks it, skipped, moved and unscheduled days are passed over",()=>{
 const st=mk(),D=st.me.days,sk=s=>Object.fromEntries(s.streakL);
 D["2026-12-05"]={};D["2026-12-07"]={ticks:{wake:1}};D["2026-12-08"]={ticks:{wake:1}};D["2026-12-09"]={ticks:{wake:1}};
 assert.equal(sk(V(st))["Wake up"],3,"today open, 6th missing");
 assert.equal(sk(V(run(st,{a:"tick",k:"wake"})))["Wake up"],4);
 D["2026-12-08"]={skip:{wake:1}};assert.equal(sk(V(st))["Wake up"],2,"skip neither counts nor breaks");
 D["2026-12-08"]={moved:{wake:"2026-12-11"}};assert.equal(sk(V(st))["Wake up"],2,"moved neither counts nor breaks");
 const w=mk();w.me.rows.focus.streak=1;
 for(const d of ["2026-12-04","2026-12-07","2026-12-08","2026-12-09"])w.me.days[d]={ticks:{focus:1}};
 assert.equal(sk(V(w))["Focus block"],4,"the weekend is not due for a weekday row");
 assert.deepEqual(V(mk()).streakL.map(x=>x[1]),[0,0,0,0],"new person: no history");
});

test("C12 weekly goals: Monday to Sunday, reset on Monday, capped, skipped days do not count",()=>{
 const st=mk(),D=st.me.days,g=s=>Object.fromEntries(s.goalL.map(([l,v,n])=>[l,[v,n]]));
 for(const d of ["2026-12-03","2026-12-04","2026-12-07","2026-12-08"])D[d]={ticks:{focus:1}};
 assert.deepEqual(g(V(st))["Focus block"],[2,3]);
 assert.deepEqual(g(V(run(st,{a:"tick",k:"focus"})))["Focus block"],[3,3]);
 D["2026-12-09"]={ticks:{focus:1}};D["2026-12-10"]={ticks:{focus:1}};assert.deepEqual(g(V(st))["Focus block"],[3,3],"capped at the goal");
 assert.deepEqual(g(V({...st,date:"2026-12-14"}))["Focus block"],[0,3],"Monday starts a new week");
 assert.deepEqual(g(V({...st,date:"2026-12-13"}))["Focus block"],[3,3],"Sunday is still the same week");
 D["2026-12-07"]={ticks:{focus:1},skip:{focus:1}};D["2026-12-09"]={};D["2026-12-10"]={};
 assert.deepEqual(g(V(st))["Focus block"],[1,3]);
 assert.deepEqual(Object.keys(g(V(st))),["Focus block","Read"]);
});

test("C13 week: Monday to Sunday with current and past days, wake time, walk, mood",()=>{
 const st=mk();st.me.days["2026-12-08"]={ticks:{wake:1,walk:1},wakeAt:"06:41",walkMin:35,mood:4,energy:3,note:"ok day"};
 const w=V(st).weekP;
 assert.deepEqual(w.map(x=>x.d),C.DAYN);assert.deepEqual(w.map(x=>x.n),[7,8,9,10,11,12,13]);
 assert.deepEqual(w.map(x=>x.cur),[false,false,false,true,false,false,false]);
 assert.deepEqual(w.map(x=>x.past),[true,true,true,false,false,false,false]);
 assert.deepEqual({up:w[1].up,walk:w[1].walk,mood:w[1].mood,energy:w[1].energy,note:w[1].note},{up:"6:41",walk:35,mood:4,energy:3,note:"ok day"});
 assert.equal(w[1].p,Math.round(100*2/12));assert.equal(w[5].p,0);assert.equal(w[0].up,"–");
 assert.equal(V(st).walkWeek,35);
});

test("C14 month: one value per day, weekday of the 1st, future days empty",()=>{
 const s=V(mk());assert.equal(s.mdays.length,31);assert.equal(s.mlead,1);assert.equal(s.mtxt,"December 2026");
 assert.ok(s.mdays.slice(10).every(v=>v===0));
 const f=V(mk({date:"2026-02-10"}));assert.equal(f.mdays.length,28);assert.equal(f.mlead,6);
});

test("C15 old days read their sum, recent days are counted live; a change writes the sum at any age; the last 7 days are refreshed",()=>{
 const st=mk();st.me.days["2026-11-20"]={sum:[1,4]};st.me.days["2026-12-08"]={sum:[9,9]};
 const by=Object.fromEntries(V(st).yearOf.map(e=>[e.iso,e.pct]));
 assert.equal(by["2026-11-20"],25);assert.equal(by["2026-12-08"],0);
 let t=run(mk(),{a:"tick",k:"wake"});assert.deepEqual(day(t).sum,[1,12]);
 t=run(mk({date:"2026-11-20"}),{a:"tick",k:"wake"});assert.deepEqual(day(t,"2026-11-20").sum,[1,12],"a day 20 days back is written too");
 assert.equal(V({...t,date:T0}).yearOf.find(e=>e.iso==="2026-11-20").pct,8,"and the year shows it");
 // the other person's shared tick lands after my last action; my next action anywhere refreshes the last 7 days
 const o=run(mk({date:"2026-12-04"}),{a:"tick",k:"wake"});o.shared.days["2026-12-04"]={ticks:{feed:"jill"}};
 const r=run(o,{a:"mood",k:"3"});assert.deepEqual(day(r,"2026-12-04").sum,[2,12]);
 assert.equal(day(run(mk(),{a:"mood",k:"3"}),"2026-12-02").sum,undefined,"no day is made just for a sum");
});

test("C16 wake and walk: ticking records them, unticking clears, values can be corrected",()=>{
 let st=run(mk(),{a:"tick",k:"wake"});assert.equal(day(st).wakeAt,"12:48");assert.equal(V(st).weekP[3].up,"12:48");
 st=run(st,{a:"tick",k:"wake"});assert.equal(day(st).wakeAt,undefined);
 st=run(st,{a:"tick",k:"walk"});assert.equal(day(st).walkMin,30,"no earlier walk: 30");
 const h=mk();h.me.days["2026-12-08"]={ticks:{walk:1},walkMin:45};
 assert.equal(day(run(h,{a:"tick",k:"walk"})).walkMin,45,"last walk length");
 st=run(st,{a:"wakeset",v:"06:30"},{a:"walkset",v:50});assert.equal(day(st).wakeAt,"06:30");assert.equal(day(st).walkMin,50);
 for(const v of ["6:30","24:00","06:60","x"])assert.equal(run(st,{a:"wakeset",v}),st);
 for(const v of [-1,601,1.5,"40"])assert.equal(run(st,{a:"walkset",v}),st);
 const y=run(mk({date:"2026-12-09"}),{a:"tick",k:"wake"});assert.equal(day(y,"2026-12-09").wakeAt,undefined,"no clock time for another day");
 const w=mk();w.me.days["2026-12-01"]={wakeAt:"06:40"};w.me.days["2026-12-09"]={wakeAt:"06:50"};w.me.days["2026-11-26"]={wakeAt:"05:00"};
 const s=V(w);assert.equal(s.WAKE.length,14);assert.equal(s.WAKE[12],410);assert.equal(s.WAKE[13],null);assert.equal(s.WAKE[4],400);
 assert.equal(s.WAVG,"6:45");assert.equal(s.wakeGoal,405);assert.equal(V(mk()).WAVG,"–");
});

test("C17 year: from the first recorded day to today, not-due habits left out, amounts",()=>{
 const st=mk();st.me.days["2026-12-01"]={ticks:{wake:1},cnt:{water:5},mood:4,energy:2};
 st.me.days["2026-12-05"]={ticks:{shop:1},lst:{shop:{t0:{l:"milk",on:1,o:0},t1:{l:"eggs",on:1,o:1}}}};
 const Y=V(st).yearOf;assert.equal(Y.length,10);assert.equal(Y[0].iso,"2026-12-01");assert.equal(Y.at(-1).td,1);assert.equal(Y[0].td,0);
 assert.equal(Y[0].hb.wake,1);assert.equal(Y[0].v.water,5);assert.equal(Y[0].mood,4);
 assert.equal(Y[4].hb.focus,undefined,"Saturday: weekday row not due");assert.equal(Y[3].hb.focus,0);
 assert.equal(Y[4].v.shop,2);assert.equal(Y[4].hb.lunch,undefined,"home day: office row not due");
 assert.equal(V(mk()).yearOf.length,1,"new person: only today");
 assert.equal(V({...st,date:"2025-06-01"}).yearOf.length,0,"a year before any record");
 assert.equal(V(st).HAB.find(h=>h[0]==="water").join("|"),"water|Water|water_count|8|glasses");
});

test("C18 year stats: all habits and one habit, best and current streak, average",()=>{
 const e=(pct,hb,o={})=>({iso:"",m:0,d:1,hb,v:{},pct,mood:0,energy:0,td:0,...o});
 const Y=[e(100,{a:1}),e(90,{a:1}),e(10,{a:0}),e(85,{}),e(80,{a:1},{mood:4,energy:3}),e(50,{a:0},{td:1,mood:2})];
 const all=C.yearStats(Y,"all");
 assert.deepEqual({n:all.n,best:all.best,cur:all.cur,perfect:all.perfect,avg:all.avg},{n:6,best:2,cur:2,perfect:1,avg:69});
 const a=C.yearStats(Y,"a");
 assert.deepEqual({done:a.done,due:a.due,best:a.best,cur:a.cur,pct:a.pct,mood:a.mood,energy:a.energy},{done:3,due:5,best:2,cur:1,pct:60,mood:3,energy:"3.0"});
 assert.equal(C.yearStats([],"all").energy,"–");
});

test("C19 CSV: one line a day, numbers and checked keys only, no names or notes",()=>{
 const st=mk();st.me.rows.wake.l="<script>x</script>";st.me.rows.wake.note="secret";
 st.me.days["2026-12-09"]={ticks:{wake:1},cnt:{water:3},mood:2,note:"private note"};
 const s=V(st),csv=C.csvOf(s),lines=csv.trimEnd().split("\n");
 assert.equal(lines[0],"date,done_pct,wake,walk,water,focus,shop,read,lunch,bed,dogs,feed,water_count,shop_items_done,read_min,mood,energy");
 assert.equal(lines.length,3);assert.equal(lines[1],"2026-12-09,8,1,0,0,0,0,0,,0,0,0,3,0,0,2,");
 for(const l of lines.slice(1))assert.match(l,/^[0-9,-]+$/);
 assert.ok(!/script|secret|private|Wake/.test(csv));
 s.HAB.push(["<b>","bad"],["-x","dash"],["__proto__","proto"]);const head=C.csvOf(s).split("\n")[0];
 assert.ok(!head.includes("<b>")&&!head.includes("proto"));assert.ok(head.includes(",k-x,"));
});

test("C20 shared rows: my tick is stored with my id, the other person's tick shows who, both can untick",()=>{
 const st=run(mk(),{a:"tick",k:"feed"});
 assert.equal(st.shared.days[T0].ticks.feed,"leon");assert.equal(day(st).ticks?.feed,undefined);
 const sb={...st,profile:B,ui:UI0(T0)},s=V(sb);
 assert.equal(s.ticks.feed,1);assert.equal(s.by.feed,"leon");assert.equal(V(st).by.feed,undefined);
 const un=run(sb,{a:"tick",k:"feed"});assert.equal(un.shared.days[T0].ticks.feed,undefined);
 const re=run(un,{a:"tick",k:"feed"});assert.equal(re.shared.days[T0].ticks.feed,"jill");
});

test("C21 dogs: tap an outing to fill up to it, tap the last again to take it back, shared marks who",()=>{
 const out=st=>{const m=st.shared.days[T0].paws.dogs;return Object.keys(m).sort().map(i=>m[i])};
 let st=run(mk(),{a:"paw",k:"dogs",i:2});assert.deepEqual(out(st),["leon","leon","leon"]);assert.ok(Object.keys(st.shared.days[T0].paws.dogs).every(C.okKey));
 st=run(st,{a:"paw",k:"dogs",i:2});assert.deepEqual(out(st),["leon","leon"]);assert.equal(V(st).toast.m,"dog outing unticked");
 const s=V(run({...st,profile:B,ui:UI0(T0)},{a:"paw",k:"dogs",i:3}));
 assert.deepEqual(s.pawBy.dogs,["leon","leon","jill","jill"]);assert.ok(C.isDone(s,R(s,"dogs")));
 assert.equal(run(st,{a:"paw",k:"dogs",i:4}),st);assert.equal(run(st,{a:"paw",k:"feed",i:0}),st);
 const p=mk();p.me.rows.pups=row("Puppy out",{kind:"dogs"});p.me.order.push("pups");
 const q=run(p,{a:"paw",k:"pups",i:1});assert.equal(day(q).cnt.pups,2);assert.deepEqual(V(q).pawBy.pups,["leon","leon"]);
});

test("C22 yesterday: open rows of a used day, fill in or carry to today",()=>{
 const st=mk();st.me.days["2026-12-09"]={ticks:{wake:1,walk:1,focus:1,read:1,bed:1},cnt:{water:8},lst:{shop:{t0:{l:"milk",on:1,o:0}}}};
 st.shared.days["2026-12-09"]={ticks:{feed:"jill"},paws:{dogs:{o1:"jill",o2:"jill",o3:"jill",o4:"jill"}}};
 let s=V(st);assert.equal(s.yd,1);assert.deepEqual(s.ydRows,[{k:"shop",l:"Groceries"}]);assert.equal(s.ydLbl,"Wed 9");
 const done=run(st,{a:"ydo",k:"shop"});assert.equal(day(done,"2026-12-09").ticks.shop,1);assert.equal(V(done).yd,0);
 assert.ok(Object.values(day(done,"2026-12-09").lst.shop).every(i=>i.on));assert.equal(V(done).toast.m,"Groceries done on Wed 9");
 const car=run(st,{a:"ydc"});assert.equal(day(car,"2026-12-09").moved.shop,T0);
 s=V(car);const x=R(s,"m1209-shop");assert.equal(x.from,"Wed 9");assert.equal(x.kind,"list");assert.equal(s.yd,0);
 assert.equal(s.toast.m,"1 carried to today");
 assert.equal(V(mk()).yd,0,"an unused yesterday asks nothing");
 const m=mk();assert.equal(act(m,{a:"ydo",now:NOW}),m);assert.equal(act(m,{a:"ydc",now:NOW}),m);
});

test("C23 the row whose time range holds now is marked, only when looking at today",()=>{
 const st=mk();st.me.rows.focus.t="12:30–13:00";
 const p=k=>V(st).plan.find(r=>r.k===k).now;
 assert.equal(p("focus"),1);assert.equal(p("work"),1,"9:00–5:00 reads as 9 to 17");assert.equal(p("walk"),undefined);
 assert.equal(V({...st,date:"2026-12-09"}).plan.find(r=>r.k==="focus").now,undefined);
});

test("C24 finished log fields only for people with the log feature",()=>{
 const st=mk({profile:B});st.me.log={e1:{title:"Book one",type:"book",date:"2026-03-01",rating:4,note:"good"}};st.me.logGoals={"2026":{book:12}};
 const s=V(st);assert.deepEqual(s.log,[{id:"e1",t:"Book one",k:"book",d:"2026-03-01",r:4,n:"good"}]);
 assert.deepEqual(s.goals,{"2026":{book:12}});assert.equal(s.lymax,2027);assert.equal(s.lymin,2020);
 const a=V({...st,profile:A});assert.equal(a.log,undefined);assert.equal(a.goals,undefined);
});

test("C25 view basics: names, date text, theme default per style, part of day",()=>{
 const s=V(mk());
 assert.deepEqual({me:s.me,name:s.name,other:s.other,style:s.style,dateTxt:s.dateTxt,theme:s.theme,isToday:s.isToday,part:s.part,dom:s.dom,flen:s.flen,blen:s.blen},
  {me:"leon",name:"Leon",other:{id:"jill",name:"Jill"},style:"sheet",dateTxt:"Thursday 10 December",theme:"dark",isToday:true,part:"afternoon",dom:10,flen:25,blen:5});
 assert.equal(V(mk({profile:B})).theme,"light");assert.equal(V(mk({profile:{...A,people:{leon:"Leon"}}})).other,null);
 assert.equal(C.dayLbl(s,1),"Fri 11");assert.equal(C.dayIso(s,7),"2026-12-17");
});

/* ---------------- reducer ---------------- */
test("C26 skip and unskip, with undo",()=>{
 let st=run(mk(),{a:"menu",k:"walk"},{a:"skip",k:"walk"});
 assert.equal(day(st).skip.walk,1);assert.equal(st.ui.menu,null);assert.equal(V(st).toast.m,"skipped for today");
 assert.ok(!day(run(st,{a:"undo"})).skip?.walk);
 st=run(st,{a:"unskip",k:"walk"});assert.ok(!day(st).skip.walk);
 assert.equal(run(st,{a:"unskip",k:"walk"}),st);assert.equal(run(st,{a:"skip",k:"nope"}),st);
});

test("C27 move to a later day: the row leaves today and shows there with a from tag; undo move removes the copy",()=>{
 const st=run(mk(),{a:"moveto",k:"focus",v:"2026-12-14"});
 assert.equal(day(st).moved.focus,"2026-12-14");assert.equal(V(st).moved.focus,"Mon 14");
 assert.equal(V(st).toast.m,"Focus block moved to Mon 14 · it shows there “from Thu”");
 const mon=V({...st,date:"2026-12-14"}),copy=R(mon,"m1210-focus");
 assert.equal(copy.from,"Thu 10");assert.equal(copy.l,"Focus block");assert.equal(copy.shared,undefined);assert.ok(R(mon,"focus"),"the plan row is due there too");
 const back=run(st,{a:"unmove",k:"focus"});assert.ok(!day(back).moved.focus);assert.equal(day(back,"2026-12-14").extra["m1210-focus"],undefined);
 assert.ok(!day(run(st,{a:"undo"})).moved?.focus);
 const m=mk();for(const v of [T0,"2026-12-09","soon","2026-12-40"])assert.equal(act(m,{a:"moveto",k:"focus",v,now:NOW}),m,v);
 const sh=run(mk(),{a:"moveto",k:"feed",v:"2026-12-11"});assert.equal(day(sh,"2026-12-11").extra["m1210-feed"].l,"Feed the cat");
 assert.equal(sh.shared.days[T0],undefined,"moving is personal");
 assert.equal(run(st,{a:"unmove",k:"walk"}),st);
});

test("C28 mood and energy: one tap a day, tap again to clear",()=>{
 let st=run(mk(),{a:"mood",k:"4"},{a:"energy",k:"2"});assert.equal(day(st).mood,4);assert.equal(day(st).energy,2);
 st=run(st,{a:"mood",k:"5"});assert.equal(day(st).mood,5);
 st=run(st,{a:"mood",k:"5"});assert.equal(day(st).mood,undefined);
 for(const k of ["0","6","x"])assert.equal(run(st,{a:"mood",k}),st);
});

test("C29 one line about today: kept to 280 characters, empty clears it",()=>{
 let st=run(mk(),{a:"note",v:"Rainy. <b>Good</b> soup."});assert.equal(day(st).note,"Rainy. <b>Good</b> soup.");
 st=run(st,{a:"note",v:"x".repeat(400)});assert.equal(day(st).note.length,280);
 st=run(st,{a:"note",v:""});assert.equal(day(st).note,undefined);
});

test("C30 add for today only: a tick row in the day's extra, not in the plan; 30 at most",()=>{
 let st=run(mk(),{a:"add"},{a:"adddraft",v:"Call the bank"},{a:"addrow",l:"  Call the bank ",t:"3:00pm-ish too long",st:"heart"});
 const [k,x]=Object.entries(day(st).extra)[0];
 assert.ok(C.okKey(k));assert.deepEqual(x,{l:"Call the bank",t:"3:00pm-ish t",kind:"tick",st:"heart"});
 assert.equal(st.ui.addOpen,0);assert.equal(st.ui.addDraft,"");assert.equal(R(V(st),k).today,1);assert.equal(Object.keys(st.me.rows).length,10);
 assert.equal(run(st,{a:"addrow",l:"   "}),st);
 assert.equal(Object.values(day(run(mk(),{a:"addrow",l:"y".repeat(99)})).extra)[0].l.length,40);
 assert.equal(Object.values(day(run(mk(),{a:"addrow",l:"z",st:"<x>"})).extra)[0].st,undefined);
 for(let i=0;i<35;i++)st=run(st,{a:"addrow",l:"r"+i});
 assert.equal(Object.keys(day(st).extra).length,30);assert.match(V(st).toast.m,/30 extra rows at most/);
 const full=run({...st,date:"2026-12-09"},{a:"moveto",k:"wake",v:T0});assert.equal(day(full,"2026-12-09").moved,undefined);assert.match(full.ui.toast.m,/Thu 10 is full/);
});

test("C31 edit plan: new row, field edits with limits, blank name and unknown fields refused, save trims, 100 rows at most",()=>{
 let st=run(mk(),{a:"newrow",st:"star"});const k=st.ui.editing;
 assert.ok(C.okKey(k));assert.equal(st.me.order.at(-1),k);assert.equal(st.me.rows[k].st,"star");
 st=run(st,{a:"ef",k,f:"l",v:"  Tidy desk  "},{a:"ef",k,f:"t",v:"8:00–8:15 and more"},{a:"ef",k,f:"note",v:"n".repeat(200)},{a:"ef",k,f:"unit",v:"u".repeat(30)});
 const r=st.me.rows[k];assert.equal(r.t.length,12);assert.equal(r.note.length,140);assert.equal(r.unit.length,16);
 assert.equal(run(st,{a:"ef",k,f:"l",v:"   "}),st);
 for(const f of ["kind","__proto__","days","constructor"])assert.equal(run(st,{a:"ef",k,f,v:"x"}),st,f);
 st=run(st,{a:"esave",k});assert.equal(st.me.rows[k].l,"Tidy desk");assert.equal(st.ui.editing,null);
 st=run(st,{a:"edit",k:"wake"});assert.equal(st.ui.editing,"wake");st=run(st,{a:"edit",k:"wake"});assert.equal(st.ui.editing,null);
 assert.equal(({}).polluted,undefined);
 const cap=mk();cap.me.rows=Object.fromEntries([...Array(100)].map((_,i)=>["z"+i,row("Z")]));
 const nc=run(cap,{a:"newrow"});assert.equal(Object.keys(nc.me.rows).length,100);assert.equal(nc.ui.toast.m,"100 rows at most");
});

test("C32 reorder: up and down over the whole plan, ends refused",()=>{
 let st=run(mk(),{a:"down",k:"wake"});assert.deepEqual(st.me.order.slice(0,2),["walk","wake"]);
 st=run(st,{a:"up",k:"feed"});assert.deepEqual(st.me.order.slice(-2),["feed","dogs"]);
 const m=mk();assert.equal(act(m,{a:"up",k:"wake"}),m);assert.equal(act(m,{a:"down",k:"feed"}),m);assert.equal(act(m,{a:"up",k:"nope"}),m);
});

test("C33 remove a row, undo brings it back",()=>{
 let st=run(mk(),{a:"edit",k:"bed"},{a:"rm",k:"bed"});
 assert.equal(st.me.rows.bed,undefined);assert.ok(!st.me.order.includes("bed"));assert.equal(st.ui.editing,null);assert.equal(V(st).toast.m,"deleted Bed");
 st=run(st,{a:"undo"});assert.deepEqual(st.me.rows.bed,ROWS.bed);assert.ok(st.me.order.includes("bed"));
 assert.equal(run(mk(),{a:"rm",k:"feed"}).shared.rows.feed,undefined);
});

test("C34 row type and numbers: defaults, clamps, days, day types",()=>{
 let st=run(mk(),{a:"etype",k:"bed",v:"count"});assert.deepEqual([st.me.rows.bed.n,st.me.rows.bed.unit],[8,"times"]);
 st=run(st,{a:"etype",k:"bed",v:"list"});assert.deepEqual(st.me.rows.bed.items,[]);
 st=run(st,{a:"etype",k:"bed",v:"timed"});assert.equal(st.me.rows.bed.min,20);
 st=run(st,{a:"etype",k:"bed",v:"dogs"});assert.equal(st.me.rows.bed.kind,"dogs");
 assert.equal(run(st,{a:"etype",k:"bed",v:"evil"}),st);
 for(let i=0;i<9;i++)st=run(st,{a:"egoal",k:"bed",v:"1"});assert.equal(st.me.rows.bed.goal,7);
 for(let i=0;i<9;i++)st=run(st,{a:"egoal",k:"bed",v:"-1"});assert.equal(st.me.rows.bed.goal,0);
 for(let i=0;i<40;i++)st=run(st,{a:"egn",k:"water",v:"1"});assert.equal(st.me.rows.water.n,30);
 for(let i=0;i<40;i++)st=run(st,{a:"egn",k:"water",v:"-1"});assert.equal(st.me.rows.water.n,1);
 for(let i=0;i<40;i++)st=run(st,{a:"emin",k:"read",v:"1"});assert.equal(st.me.rows.read.min,120);
 for(let i=0;i<40;i++)st=run(st,{a:"emin",k:"read",v:"-1"});assert.equal(st.me.rows.read.min,5);
 st=run(st,{a:"edays",k:"wake",v:"we"});assert.deepEqual(st.me.rows.wake.days,[5,6]);
 st=run(st,{a:"eday",k:"wake",v:"2"});assert.deepEqual(st.me.rows.wake.days,[2,5,6]);
 st=run(st,{a:"eday",k:"wake",v:"5"},{a:"eday",k:"wake",v:"6"});assert.deepEqual(st.me.rows.wake.days,[2]);
 st=run(st,{a:"eday",k:"wake",v:"2"});assert.deepEqual(st.me.rows.wake.days,[2]);assert.equal(V(st).toast.m,"a row needs at least one day");
 assert.equal(run(st,{a:"eday",k:"wake",v:"7"}),st);
 st=run(st,{a:"edays",k:"wake",v:"all"});assert.deepEqual(st.me.rows.wake.days,C.ALL);
 st=run(st,{a:"etypes",k:"wake",v:"office"});assert.deepEqual(st.me.rows.wake.types,["office"]);
 st=run(st,{a:"etypes",k:"wake",v:"out-all"});assert.deepEqual(st.me.rows.wake.types,["office","out-all"]);
 st=run(st,{a:"etypes",k:"wake",v:"office"},{a:"etypes",k:"wake",v:"out-all"});assert.equal(st.me.rows.wake.types,undefined);
 assert.equal(run(st,{a:"etypes",k:"wake",v:"<b>"}),st);
});

test("C35 usual list items and links: add, rename, remove, web links only, at most 5",()=>{
 let st=run(mk(),{a:"eiadd",k:"shop",l:" bread "},{a:"eitem",k:"shop",i:"0",l:"oat milk"},{a:"eirm",k:"shop",i:"1"});
 assert.deepEqual(st.me.rows.shop.items,["oat milk","rice","bread"]);
 assert.equal(run(st,{a:"eirm",k:"shop",i:"9"}),st);assert.equal(run(st,{a:"eiadd",k:"wake",l:"x"}),st);
 st=run(st,{a:"link",k:"shop",u:"javascript:alert(1)"});assert.match(st.ui.lerr,/Only web links/);assert.deepEqual(st.me.rows.shop.links,[]);
 st=run(st,{a:"lin"});assert.equal(st.ui.lerr,"");
 st=run(st,{a:"link",k:"shop",u:"https://example.com/it's"});assert.match(st.ui.lerr,/Only web links/,"a quote the server refuses");
 for(let i=0;i<5;i++)st=run(st,{a:"link",k:"shop",u:`example.com/${i}`});
 assert.deepEqual(st.me.rows.shop.links,[0,1,2,3,4].map(i=>`https://example.com/${i}`));assert.equal(st.ui.lerr,"");
 st=run(st,{a:"link",k:"shop",u:"https://example.org"});assert.equal(st.ui.lerr,"Up to 5 links on a row.");
 st=run(st,{a:"elrm",k:"shop",i:"0"});assert.equal(st.me.rows.shop.links.length,4);
 assert.equal(run(st,{a:"link",k:"shop",u:"   "}),st);
 st=run(st,{a:"esave",k:"shop"});assert.deepEqual(st.me.rows.shop.items,["oat milk","rice","bread"]);
});

test("C36 streak flag allowlist; sharing moves a row between documents and keeps its history; 50 shared at most",()=>{
 let st=run(mk(),{a:"eflag",k:"read",v:"streak"});assert.equal(st.me.rows.read.streak,1);
 assert.equal(run(st,{a:"eflag",k:"read",v:"__proto__"}),st);assert.equal(run(st,{a:"eflag",k:"read",v:"goal"}),st);
 st=run(st,{a:"tick",k:"wake"},{a:"eshare",k:"wake",v:"1"});
 const w=st.me.order[0];assert.equal(st.me.rows.wake,undefined);assert.equal(st.shared.rows[w].l,"Wake up");assert.notEqual(w,"wake");
 const s=V(st);assert.equal(R(s,w).shared,1);assert.equal(s.ticks[w],1,"today's tick stays visible");
 st=run(st,{a:"tick",k:w});assert.ok(!V(st).ticks[w],"untick clears it from both documents");
 st=run(st,{a:"eshare",k:w,v:"0"});assert.equal(st.shared.rows[w],undefined);assert.equal(st.me.rows[w].l,"Wake up");
 assert.equal(run(st,{a:"eshare",k:w,v:"0"}),st);
 const full=mk();for(let i=0;i<47;i++)full.shared.rows["s"+i]=row("S");
 const f=run(full,{a:"eshare",k:"bed",v:"1"});assert.equal(f.me.rows.bed,undefined,"49 before, 50 after");
 const f2=run(f,{a:"eshare",k:"wake",v:"1"});assert.ok(f2.me.rows.wake);assert.equal(f2.ui.toast.m,"50 shared rows at most");
});

test("C37 reset to the starter plan: own rows from the profile, shared rows kept, undo",()=>{
 let st=run(mk(),{a:"reset"});
 assert.deepEqual(Object.keys(st.me.rows),["wake","tea"]);assert.equal(st.me.rows.wake.l,"Get up");
 assert.deepEqual(st.me.order,["wake","tea","dogs","feed"]);assert.notEqual(st.me.rows.wake,A.starter.rows.wake,"a copy");
 st=run(st,{a:"undo"});assert.deepEqual(st.me.rows,ROWS);assert.deepEqual(st.me.order,Object.keys(ROWS));
});

test("C38 theme: set, toggle, invalid value toggles, unchanged value is a no-op",()=>{
 let st=run(mk(),{a:"theme",v:"light"});assert.equal(st.me.prefs.theme,"light");assert.equal(V(st).theme,"light");
 st=run(st,{a:"theme"});assert.equal(st.me.prefs.theme,"dark");
 assert.equal(run(st,{a:"theme",v:"dark"}),st);
 assert.equal(run(st,{a:"theme",v:"<x>"}).me.prefs.theme,"light");
 assert.equal(run(mk({profile:B}),{a:"theme"}).me.prefs.theme,"dark","night look for the diary");
 st=run(mk(),{a:"theme",v:"koma"});assert.equal(V(st).theme,"koma");assert.equal(run(st,{a:"theme",v:"dark"}).me.prefs.theme,"dark");
 st=mk({profile:B});assert.equal(run(st,{a:"theme",v:"koma"}).me.prefs.theme,"dark","koma is for the sheet");st.me.prefs={theme:"koma"};assert.equal(V(st).theme,"light");
});

test("C39 timer lengths: focus 5-90 and break 1-30 saved in prefs, a timed task changes only its own length",()=>{
 let st=run(mk(),{a:"focus",k:"wake"},{a:"tpause"});
 for(let i=0;i<30;i++)st=run(st,{a:"tinc",k:"f"});assert.equal(st.me.prefs.flen,90);assert.equal(st.ui.timer.left,90*60);
 for(let i=0;i<30;i++)st=run(st,{a:"tdec",k:"f"});assert.equal(st.me.prefs.flen,5);
 for(let i=0;i<40;i++)st=run(st,{a:"tinc",k:"b"});assert.equal(st.me.prefs.blen,30);
 for(let i=0;i<40;i++)st=run(st,{a:"tdec",k:"b"});assert.equal(st.me.prefs.blen,1);
 const t=run(mk(),{a:"focus",k:"read"},{a:"tinc",k:"f"});assert.equal(t.ui.timer.len,25);assert.equal(t.me.prefs.flen,undefined);
 assert.equal(V(st).flen,5);
});

test("C40 undo reverts only what that action changed, not changes synced in since",()=>{
 let st=mk();st.me.days[T0]={mood:1};st=run(st,{a:"skip",k:"wake"});
 st={...st,shared:applyPatch(st.shared,{days:{[T0]:{ticks:{feed:"jill"}}}}),me:applyPatch(st.me,{days:{[T0]:{mood:3},"2026-12-09":{note:"x"}}})};
 st=run(st,{a:"undo"});const s=V(st);
 assert.ok(!s.skip.wake);assert.equal(s.ticks.feed,1);assert.equal(s.mood,3);assert.equal(day(st,"2026-12-09").note,"x");
 assert.equal(st.ui.undo,null);assert.equal(st.ui.toast,null);
});

test("C41 view-only actions change only the UI state",()=>{
 const st=mk(),ui=(...as)=>run(st,...as).ui;
 assert.equal(ui({a:"menu",k:"walk"}).menu,"walk");assert.equal(ui({a:"menu",k:"walk"},{a:"menu",k:"walk"}).menu,null);
 assert.equal(ui({a:"menu",k:"walk"},{a:"pickday"}).pickDay,1);
 assert.equal(ui({a:"notes",k:"shop"}).nopen,"shop");assert.equal(ui({a:"lexp",k:"shop"}).exp.shop,true);
 assert.equal(ui({a:"add"}).addOpen,1);assert.equal(ui({a:"add"},{a:"addx"}).addOpen,0);
 assert.deepEqual([ui({a:"go",k:"year"}).view,ui({a:"habit",k:"wake"}).habit,ui({a:"ydopen"}).ydOpen],["year","wake",1]);
 assert.equal(ui({a:"rmdev",k:"d1"}).rm,"d1");assert.equal(ui({a:"rmdev",k:"d1"},{a:"rmx"}).rm,null);
 assert.equal(ui({a:"restore",data:{when:"x",doc:{}}},{a:"rstx"}).restore,null);
 for(const a of ["menu","notes","lexp","add","go","habit","ydopen","edit","pickday"]){const nx=run(st,{a,k:"walk"});assert.deepEqual(diff(st.me,nx.me),{},a);assert.deepEqual(diff(st.shared,nx.shared),{},a)}
 assert.equal(run(st,{a:"nope"}),st);
});

/* ---------------- merge patches ---------------- */
test("C42 diff and applyPatch round-trip: nested maps, deletes as null, arrays replaced whole",()=>{
 const a={v:1,rows:{x:{l:"a",days:[0,1]},y:{l:"b"}},days:{"2026-12-10":{ticks:{x:1},note:"n"}},prefs:{}};
 const b={v:1,rows:{x:{l:"a2",days:[1]},z:{l:"c",items:["p"]}},days:{"2026-12-10":{ticks:{},mood:2},"2026-12-11":{}},order:["x","z"]};
 const p=diff(a,b);
 assert.deepEqual(p,{rows:{x:{l:"a2",days:[1]},y:null,z:{l:"c",items:["p"]}},days:{"2026-12-10":{ticks:{x:null},note:null,mood:2},"2026-12-11":{}},prefs:null,order:["x","z"]});
 assert.deepEqual(applyPatch(a,p),b);assert.deepEqual(diff(b,b),{});assert.deepEqual(applyPatch(b,{}),b);
 assert.deepEqual(applyPatch(a,diff(a,{})),{});
 assert.deepEqual(applyPatch({a:1},{a:{b:{c:null,d:1}}}),{a:{b:{d:1}}},"object onto a scalar");
 assert.deepEqual(applyPatch({a:{b:1}},{a:[1,2]}),{a:[1,2]});
 const o=applyPatch({},JSON.parse('{"__proto__":{"polluted":1},"ok":1}'));
 assert.equal(o.ok,1);assert.equal(({}).polluted,undefined);assert.equal(Object.getPrototypeOf(o),Object.prototype);
 const src={k:{x:1}},out=applyPatch(src,{k:{y:2}});assert.deepEqual(src,{k:{x:1}},"input not changed");assert.deepEqual(out,{k:{x:1,y:2}});
});

test("C43 offline queue: patches folded exactly, a delete followed by a re-create stays separate",()=>{
 const targets=[{},{a:{x:1,y:2},b:5},{a:7,c:{z:1}},{a:{x:{q:1}},b:{}}];
 const seq=[{a:{x:2}},{b:null},{a:{y:null,w:3}},{c:{z:2}},{a:null},{a:{n:1}},{b:{m:{k:1}}},{b:{m:null}}];
 let q=[];for(const p of seq)q=C.queuePatch(q,p);
 assert.equal(q.length,2,"the re-create after a delete is not folded");
 for(const t of targets)assert.deepEqual(q.reduce(applyPatch,t),seq.reduce(applyPatch,t),JSON.stringify(t));
 assert.deepEqual(C.queuePatch([{a:1}],{}),[{a:1}]);
 assert.deepEqual(C.queuePatch([{a:{x:1}}],{a:{y:2},b:3}),[{a:{x:1,y:2},b:3}]);
 assert.equal(C.composePatch({a:null},{a:{x:1}}),undefined);assert.equal(C.composePatch({a:3},{a:{x:1}}),undefined);
 assert.deepEqual(C.composePatch({a:{x:1}},{a:null}),{a:null});
});

test("C44 every action's patch round-trips onto the old documents and only touches fields the server takes",()=>{
 let st=mk({profile:B});st.me.log={};
 const steps=[{a:"tick",k:"wake"},{a:"tick",k:"shop"},{a:"item",k:"shop",i:"t1"},{a:"iadd",k:"shop",l:"bread"},{a:"cinc",k:"water"},{a:"paw",k:"dogs",i:3},
  {a:"tick",k:"feed"},{a:"skip",k:"walk"},{a:"moveto",k:"focus",v:"2026-12-12"},{a:"mood",k:"3"},{a:"note",v:"hi"},{a:"addrow",l:"Extra"},{a:"newrow"},
  {a:"eshare",k:"bed",v:"1"},{a:"down",k:"wake"},{a:"rm",k:"str"},{a:"theme"},{a:"ladd"},{a:"lsave",t:"A book",d:"2026-12-01"},{a:"lgset",k:"book"},
  {a:"unmove",k:"focus"},{a:"tick",k:"shop"},{a:"undo"},{a:"reset"},{a:"ydc"}];
 const ME=["rows","order","prefs","days","log","logGoals"],SH=["rows","days"];
 for(const a of steps){const nx=run(st,a),pm=diff(st.me,nx.me),ps=diff(st.shared,nx.shared);
  assert.deepEqual(applyPatch(st.me,pm),nx.me,a.a);assert.deepEqual(applyPatch(st.shared,ps),nx.shared,a.a);
  assert.ok(Object.keys(pm).every(k=>ME.includes(k)),a.a+": "+Object.keys(pm));assert.ok(Object.keys(ps).every(k=>SH.includes(k)),a.a);
  assert.ok(!JSON.stringify(nx.me).includes("null")&&!JSON.stringify(nx.shared).includes("null"),a.a+": no null stored");st=nx}
});

/* ---------------- untrusted input ---------------- */
test("C45 safeUrl and webUrl: web links only, bare domains get https, characters the server refuses",()=>{
 for(const u of ["javascript:alert(1)","JavaScript:alert(1)","  javascript:alert(1)","java\nscript:alert(1)","java\tscript:alert(1)","\u0000javascript:alert(1)",
  "javascript://example.com/%0aalert(1)","data:text/html,<script>alert(1)</script>","file:///etc/passwd","vbscript:msgbox(1)","ftp://example.com",
  "plain text here","localhost","https://localhost","",null,undefined,"https://"+"a".repeat(300)+".com"]){assert.equal(C.safeUrl(u),null,JSON.stringify(u));assert.equal(C.webUrl(u),null)}
 assert.equal(C.safeUrl("example.com"),"https://example.com/");assert.equal(C.safeUrl(" example.com/a b "),"https://example.com/a%20b");
 assert.equal(C.safeUrl("http://example.com/a?b=1"),"http://example.com/a?b=1");assert.equal(C.safeUrl("HTTPS://Example.com"),"https://example.com/");
 assert.equal(C.safeUrl("https://example.com/it's"),"https://example.com/it's");assert.equal(C.webUrl("https://example.com/it's"),null);
 assert.equal(C.webUrl("example.com/a b"),"https://example.com/a%20b");
 assert.equal(C.linkLabel("https://www.example.com/recipes/soup"),"example.com/recipes/soup");
});

test("C46 esc: all five HTML characters, null and numbers",()=>{
 assert.equal(C.esc(`<a href="x" title='y'>&</a>`),"&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;");
 assert.equal(C.esc(null),"");assert.equal(C.esc(undefined),"");assert.equal(C.esc(5),"5");
});

const EVIL=()=>JSON.parse(JSON.stringify({app:"pawday",saved:"<img src=x onerror=alert(1)>",extraTop:"x",rev:99,
 rows:{a1:{l:"<img src=x id=pwn onerror=alert(1)>"+"x".repeat(50),t:"<b>9</b> and more",kind:"<script>",s:"s".repeat(500),note:"<script>alert(1)</script>"+"n".repeat(200),
   links:["javascript:alert(1)","https://ok.example.com/a","data:text/html,<b>x</b>"," JaVaScRiPt:alert(1)","vbscript:x","file:///etc/passwd"],
   days:[1,9,-1,"2",1.5,1],types:["office","<b>","nope"],goal:99,streak:"yes",evil:"x",onclick:"x",st:"<x>",n:5},
  "BAD KEY":{l:"x"},"a\"><svg onload=alert(1)>":{l:"x"},Upper:{l:"x"},constructor:{l:"x"},a2:{l:"list",kind:"list",items:["<i>x</i>",{},"y".repeat(100),...Array(40).fill("z")]},a3:"not an object",
  a4:{kind:"count",n:500,unit:"u".repeat(40)},a5:{kind:"timed",min:1}},
 order:["a1","<b>",7,"a2","a1",null,"prototype"],prefs:{theme:"<style>",flen:9999,blen:-5,x:1},
 days:{"2026-12-10":{ticks:{a1:true,"<b>":1,a2:"yes"},cnt:{a1:1000,a2:"5"},mood:9,energy:-1,note:"<script>".repeat(100),wakeAt:"25:00",walkMin:99999,sum:[1,2,3],
   moved:{a1:"javascript:",a2:"2026-12-11"},lst:{a2:{i1:{l:"<b>x</b>",on:"yes",o:"1"},"bad key":{l:"x"}}},extra:{x1:{l:"<img>",kind:"tick",from:"not a date",onload:"x"}},type:"<b>",unknown:1},
  "2026-13-40":{},"not a date":{},"2026-12-09":"text"},
 log:{e1:{title:"<img src=x onerror=alert(1)>",type:"book",date:"2026-12-01",rating:9,note:"<script>"+"n".repeat(300)},e2:{title:"   ",type:"book",date:"2026-12-01"},
  e3:{title:"x",type:"movie",date:"2026-12-01"},e4:{title:"x",type:"book",date:"2019-12-31"},"<e5>":{title:"x",type:"book",date:"2026-12-01"}},
 logGoals:{"2026":{book:500,project:0,x:1},"abcd":{book:1},"1999":{book:2},"2027":{project:3}}}));

test("C47 backup sanitiser: hostile fixture comes out clean",()=>{
 const r=C.sanitiseBackup(EVIL(),B);assert.equal(typeof r,"object");const d=r.doc;
 assert.equal(r.when,"<img src=x onerror=alert(1)>");
 assert.deepEqual(Object.keys(d).sort(),["days","log","logGoals","order","prefs","rows","v"]);
 assert.deepEqual(Object.keys(d.rows),["a1","a2","a4","a5"]);
 const a1=d.rows.a1;
 assert.deepEqual(Object.keys(a1).sort(),["days","goal","kind","l","links","note","s","streak","t","types"]);
 assert.deepEqual([a1.l.length,a1.t,a1.kind,a1.s.length,a1.note.length,a1.goal,a1.streak],[40,"<b>9</b> and","tick",60,140,7,1]);
 assert.deepEqual(a1.days,[1]);assert.deepEqual(a1.types,["office","nope"]);assert.deepEqual(a1.links,["https://ok.example.com/a"]);
 assert.equal(d.rows.a2.items.length,30);assert.ok(d.rows.a2.items.every(x=>typeof x==="string"&&x&&x.length<=40));
 assert.deepEqual([d.rows.a4.n,d.rows.a4.unit.length,d.rows.a5.min],[30,16,5]);
 assert.deepEqual(d.order,["a1","a2"]);assert.deepEqual(d.prefs,{flen:120,blen:1});
 assert.deepEqual(Object.keys(d.days),["2026-12-10"]);
 assert.deepEqual(d.days["2026-12-10"],{ticks:{a1:1},cnt:{a1:99},moved:{a2:"2026-12-11"},lst:{a2:{i1:{l:"<b>x</b>",on:1,o:0}}},
  extra:{x1:{...C.cleanRow({kind:"tick"}),l:"<img>"}},mood:5,note:"<script>".repeat(35),walkMin:600});
 assert.deepEqual(Object.keys(d.log),["e1"]);assert.deepEqual([d.log.e1.rating,d.log.e1.note.length],[5,200]);
 assert.deepEqual(d.logGoals,{"2026":{book:99},"2027":{project:3}});
 const all=JSON.stringify(d);assert.ok(!/javascript|vbscript|data:|file:|onclick|onload|evil|unknown|extraTop|"rev"/i.test(all));
 const keys=[];(function walk(o){for(const [k,v] of Object.entries(o)){keys.push(k);if(v&&typeof v==="object")walk(v)}})(d);
 for(const k of keys)assert.ok(C.okKey(k.toLowerCase())||/^\d{4}(-\d{2}-\d{2})?$/.test(k)||/^\d+$/.test(k),k);
 const p=C.sanitiseBackup(JSON.parse('{"app":"pawday","rows":{"__proto__":{"l":"x"},"ok":{"l":"y"}},"days":{"2026-12-10":{"ticks":{"__proto__":1}}},"__proto__":{"polluted":1}}'),A);
 assert.deepEqual(Object.keys(p.doc.rows),["ok"]);assert.equal(Object.getPrototypeOf(p.doc.rows),Object.prototype);assert.equal(({}).polluted,undefined);
 assert.deepEqual(p.doc.days["2026-12-10"],{});
 assert.equal(C.sanitiseBackup(EVIL(),A).doc.log,undefined,"no log for a person without the feature");
});

test("C48 backup sanitiser: wrong files refused with a message; caps match the server",()=>{
 for(const o of [null,"x",[],{},{app:"other-app",rows:{},days:{}},{app:"pawday"},{app:"pawday",rows:[],days:{}},{app:"pawday",rows:{},days:"x"}])
  assert.equal(typeof C.sanitiseBackup(o,A),"string",JSON.stringify(o));
 const rows=n=>Object.fromEntries([...Array(n)].map((_,i)=>["r"+i,{l:"x",kind:"tick"}]));
 assert.equal(typeof C.sanitiseBackup({app:"pawday",rows:rows(100),days:{}},A),"object");
 assert.match(C.sanitiseBackup({app:"pawday",rows:rows(101),days:{}},A),/100 rows/);
 const long={app:"pawday",rows:{},days:{}};for(let i=0;i<20001;i++)long.days[addDays("1970-01-01",i)]={};assert.match(C.sanitiseBackup(long,A),/20000 days/);
 const logs={app:"pawday",rows:{},days:{},log:Object.fromEntries([...Array(2001)].map((_,i)=>["e"+i,{title:"x",type:"book",date:"2026-01-01"}]))};
 assert.match(C.sanitiseBackup(logs,B),/2000/);assert.equal(typeof C.sanitiseBackup(logs,A),"object");
 const dense={app:"pawday",rows:{},days:{"2026-12-10":{ticks:Object.fromEntries([...Array(120)].map((_,i)=>["k"+i,1])),
  lst:Object.fromEntries([...Array(55)].map((_,i)=>["l"+i,Object.fromEntries([...Array(70)].map((_,j)=>["i"+j,{l:"x",on:0,o:j}]))])),
  extra:Object.fromEntries([...Array(40)].map((_,i)=>["x"+i,{l:"x",kind:"tick"}]))}}};
 const dd=C.sanitiseBackup(dense,A).doc.days["2026-12-10"];
 assert.deepEqual([Object.keys(dd.ticks).length,Object.keys(dd.lst).length,Object.keys(dd.lst.l0).length,Object.keys(dd.extra).length],[100,50,60,30]);
});

test("C49 backup round-trip and restore with undo",()=>{
 const st=mk({profile:B});st.me.days[T0]={ticks:{wake:1},cnt:{water:2},lst:{shop:{t0:{l:"milk",on:1,o:0}}},mood:3,note:"fine",wakeAt:"06:40",walkMin:30,sum:[1,11],skip:{walk:1}};
 st.me.days["2026-12-09"]={extra:{x1:{...row("Extra"),from:"2026-12-08"}},moved:{bed:"2026-12-11"},type:"office",sum:[0,13]};
 st.me.prefs={theme:"dark",flen:30};st.me.log={e1:{title:"Book",type:"book",date:"2026-05-01",rating:3,note:"n"}};st.me.logGoals={"2026":{book:12}};
 const file=JSON.parse(JSON.stringify(C.backupOf(st.me,"2026-12-10T16:05")));
 assert.equal(file.rev,undefined);assert.equal(file.app,"pawday");
 const r=C.sanitiseBackup(file,B),{rev,...want}=st.me;assert.deepEqual(r.doc,want);assert.equal(r.when,"2026-12-10T16:05");
 let x=run(st,{a:"restore",data:{...r,doc:{...r.doc,rows:{only:row("Only row")},order:["only"]}}});assert.ok(x.ui.restore);
 x=run(x,{a:"rstok"});assert.deepEqual(Object.keys(x.me.rows),["only"]);assert.equal(x.me.rev,3);assert.equal(x.ui.restore,null);
 assert.equal(V(x).toast.m,"restored backup from 2026-12-10T16:05");assert.deepEqual(x.shared,st.shared,"shared untouched");
 x=run(x,{a:"undo"});assert.deepEqual(x.me,st.me);
 assert.equal(run(st,{a:"rstok"}),st);
});

/* ---------------- finished log ---------------- */
test("C50 finished log: add with checks, edit, rate, delete with undo",()=>{
 let st=mk({profile:B});st=run(st,{a:"lfilt",k:"project"},{a:"ladd"});
 assert.deepEqual(st.ui.ldraft,{t:"",k:"project",d:T0,r:0,n:""});
 const err=(t,d)=>run(st,{a:"lsave",t,d,n:""}).ui.lgerr;
 assert.equal(err("   ",T0),"Give it a title.");
 for(const d of ["2026-12-11","2019-12-31","2026-02-30","","x"])assert.equal(err("Ok",d),"Pick the day you finished it, up to today.",d);
 const bad=run(st,{a:"lsave",t:"Kept",d:"2026-12-11",n:"note"});assert.deepEqual([bad.ui.ldraft.t,bad.ui.ldraft.d,bad.ui.ldraft.n],["Kept","2026-12-11","note"]);
 assert.deepEqual(bad.me,st.me);
 st=run(st,{a:"ltype",v:"book"},{a:"lrate",v:"4"},{a:"lrate",v:"4"},{a:"lrate",v:"3"},{a:"lsave",t:"Shelf build "+"x".repeat(90),d:"2026-11-02",n:"fun "+"n".repeat(300)});
 const [id,e]=Object.entries(st.me.log)[0];
 assert.ok(C.okKey(id));assert.deepEqual([e.type,e.date,e.rating,e.title.length,e.note.length],["book","2026-11-02",3,80,200]);
 assert.equal(e.title.slice(0,11),"Shelf build");assert.equal(st.ui.ldraft,null);assert.equal(V(st).toast.m,"added "+e.title);
 st=run(st,{a:"ledit",k:id});assert.equal(st.ui.ldraft.id,id);
 st=run(st,{a:"ldin",f:"t",v:"Shelf"},{a:"ltype",v:"project"},{a:"lsave",d:"2025-06-01"});
 assert.deepEqual(Object.keys(st.me.log),[id]);assert.equal(st.me.log[id].title,"Shelf");assert.equal(st.me.log[id].type,"project");
 assert.equal(st.ui.ly,2025);assert.equal(V(st).toast.m,"saved Shelf");
 st=run(st,{a:"ldel",k:id});assert.deepEqual(st.me.log,{});assert.equal(V(st).toast.m,"deleted Shelf");
 st=run(st,{a:"undo"});assert.equal(st.me.log[id].title,"Shelf");
 assert.equal(run(st,{a:"ldel",k:"nope"}),st);assert.equal(run(st,{a:"ltype",v:"movie"}),st);assert.equal(run(st,{a:"ledit",k:"nope"}),st);
 const a=mk();for(const x of ["ladd","lsave","lgset","lyear","ldel"])assert.equal(act(a,{a:x,k:"book",v:"1",now:NOW}),a,"no log for "+x);
});

test("C51 finished log: goals per type per year, counts, goal reached, clear, year steps",()=>{
 let st=mk({profile:B});st.me.log={};
 for(let i=0;i<12;i++)st.me.log["b"+i]={title:"B"+i,type:"book",date:"2026-0"+(1+i%9)+"-01",rating:0,note:""};
 st.me.log.p1={title:"P",type:"project",date:"2025-04-01",rating:0,note:""};
 const s=V(st);assert.equal(C.lcnt(s,2026,"book"),12);assert.equal(C.lcnt(s,2025,"project"),1);assert.equal(C.won(s,2026,"book"),false);
 st=run(st,{a:"lgset",k:"book"});assert.equal(st.me.logGoals["2026"].book,13,"one more than done so far");assert.equal(V(st).toast.m,"goal set: 13 books in 2026");
 st=run(st,{a:"lgset",k:"project"});assert.equal(st.me.logGoals["2026"].project,4);
 st=run(st,{a:"lgstep",k:"book",v:"-1"});assert.equal(st.me.logGoals["2026"].book,12);assert.equal(st.ui.lwin,"book");assert.equal(V(st).toast.m,"12 books in 2026 · goal reached!");
 for(let i=0;i<200;i++)st=run(st,{a:"lgstep",k:"project",v:"1"});assert.equal(st.me.logGoals["2026"].project,99);
 for(let i=0;i<200;i++)st=run(st,{a:"lgstep",k:"project",v:"-1"});assert.equal(st.me.logGoals["2026"].project,1);
 st=run(st,{a:"lgclr",k:"project"},{a:"lgclr",k:"book"});assert.equal(st.me.logGoals["2026"],undefined);assert.equal(V(st).toast.m,"no book goal for 2026");
 st=run(st,{a:"undo"});assert.equal(st.me.logGoals["2026"].book,12);
 assert.equal(run(st,{a:"lgstep",k:"project",v:"1"}),st,"no goal to step");assert.equal(run(st,{a:"lgset",k:"movie"}),st);
 let g=mk({profile:B});g.me.log={x:{title:"X",type:"book",date:"2026-01-01",rating:0,note:""}};g.me.logGoals={"2026":{book:2}};
 g=run(g,{a:"ladd"},{a:"lsave",t:"Two",d:"2026-02-01"});assert.equal(V(g).toast.m,"2 books in 2026 · goal reached!");assert.equal(g.ui.lwin,"book");
 let y=mk({profile:B});for(let i=0;i<10;i++)y=run(y,{a:"lyear",v:"-1"});assert.equal(y.ui.ly,2020);
 for(let i=0;i<10;i++)y=run(y,{a:"lyear",v:"1"});assert.equal(y.ui.ly,2027);
 y=run(y,{a:"lgo",k:"book"});assert.equal(y.ui.lgo,"book");y=run(y,{a:"lyear",v:"-1"});assert.equal(y.ui.lgo,null);
});

test("C52 small helpers: new keys, features, unsafe key names",()=>{
 const ks=new Set([...Array(500)].map(C.newKey));assert.equal(ks.size,500);for(const k of ks)assert.match(k,/^r[a-z0-9]{7}$/);
 assert.ok(C.hasLog({features:["log"]})&&C.hasLog({features:{log:1}}));assert.ok(!C.hasLog({features:[]})&&!C.hasLog({}));
 for(const k of ["__proto__","constructor","prototype","A","a b",""," ","x".repeat(25),null,5])assert.ok(!C.okKey(k),String(k));
 assert.ok(C.okKey("a-b_9"));
});

test("C53 sharing gives the row a key of its own, so the other person's row of the same key does not hide it; history moves along",()=>{
 const y=addDays(T0,-1);let st=run(mk({date:y}),{a:"tick",k:"walk"});st=run({...st,date:T0},{a:"tick",k:"walk"},{a:"edit",k:"walk"},{a:"eshare",k:"walk",v:"1"});
 const nk=Object.keys(st.shared.rows).find(k=>st.shared.rows[k].l==="Morning walk");
 assert.ok(nk&&nk!=="walk"&&C.okKey(nk),"a fresh key");assert.equal(st.me.rows.walk,undefined);assert.equal(st.shared.rows.walk,undefined);
 assert.equal(st.me.order[1],nk);assert.equal(st.ui.editing,nk,"the editor stays open");
 assert.equal(V(st).ticks[nk],1,"today's tick moved along");assert.equal(V({...st,date:y}).ticks[nk],1,"and yesterday's");
 assert.ok(!Object.values(st.me.days).some(d=>d.ticks&&"walk" in d.ticks),"nothing left under the old key");
 // Jill has a personal row under the old key: both show on Jill's day
 const jill={...mk({profile:B}),shared:st.shared},sv=V(jill);
 assert.equal(R(sv,"walk").shared,undefined);assert.equal(R(sv,nk).shared,1);assert.equal(R(sv,nk).l,"Morning walk");
 const t=run(jill,{a:"tick",k:nk});assert.equal(t.shared.days[T0].ticks[nk],"jill");assert.equal(t.me.days[T0]?.ticks?.walk,undefined);
 // personal again: the key stays
 st=run(st,{a:"eshare",k:nk,v:"0"});assert.equal(st.me.rows[nk].l,"Morning walk");assert.equal(st.shared.rows[nk],undefined);assert.equal(V(st).ticks[nk],1);
});

test("C54 two devices tick different items of an untouched list at once: both merge patches keep both items",()=>{
 for(const sh of [0,1]){const st0=mk();if(sh){st0.shared.rows.shop=st0.me.rows.shop;delete st0.me.rows.shop}
  const doc=sh?"shared":"me",a=run(st0,{a:"item",k:"shop",i:"t0"}),b=run(st0,{a:"item",k:"shop",i:"t2"});
  const pa=diff(st0[doc],a[doc]),pb=diff(st0[doc],b[doc]);
  for(const both of [applyPatch(applyPatch(st0[doc],pa),pb),applyPatch(applyPatch(st0[doc],pb),pa)]){
   const on=V({...st0,[doc]:both}).lst.shop.map(x=>x.on);assert.deepEqual(on,[1,0,1],doc)}}
 // untick stores no `on:0`, so it cannot undo another device's item either
 const st=run(mk(),{a:"tick",k:"shop"},{a:"tick",k:"shop"});assert.ok(Object.values(st.me.days[T0].lst.shop).every(i=>!("on" in i)));
 assert.ok(!("on" in Object.values(run(mk(),{a:"iadd",k:"shop",l:"tea"}).me.days[T0].lst.shop).pop()));
});

/* ---------------- review fixes ---------------- */
test("C55 undo keeps what came after the action: a later own tick, the other person's tick, and a fresh sum",()=>{
 let st=run(mk(),{a:"skip",k:"wake"},{a:"tick",k:"walk"});assert.ok(st.ui.undo,"the skip's undo is still offered");
 st=run(st,{a:"undo"});assert.ok(!V(st).skip.wake);assert.equal(day(st).ticks.walk,1,"the later tick stays");assert.deepEqual(day(st).sum,[1,12]);
 const s0=mk();s0.shared.rows.water={...s0.me.rows.water,n:1};delete s0.me.rows.water;
 let t=run(s0,{a:"cinc",k:"water"});assert.ok(t.ui.undo);
 t={...t,shared:applyPatch(t.shared,{days:{[T0]:{ticks:{feed:"jill"}}}})};t=run(t,{a:"undo"});
 assert.equal(t.shared.days[T0].ticks.feed,"jill","Jill's tick stays");assert.equal(t.shared.days[T0].cnt,undefined);
 const p=run(mk(),{a:"skip",k:"wake"},{a:"undo"});assert.equal(p.me.days[T0],undefined,"nothing else there: the day goes as before");
});

test("C56 a row moved on many times keeps a key of its own each day; unmove takes back every copy",()=>{
 let st=mk();st.me.rows.focuz={...st.me.rows.focus,l:"Focus two"};st.me.order.push("focuz");
 const keyOn=(st,d,l)=>V({...st,date:d}).extra.find(r=>r.l===l&&r.fromDate===addDays(d,-1)).k;
 for(let i=0;i<6;i++){const d=addDays(T0,i);for(const l of ["Focus block","Focus two"]){
  const k=i?keyOn(st,d,l):l==="Focus block"?"focus":"focuz";assert.ok(C.okKey(k),k);st=run({...st,date:d},{a:"moveto",k,v:addDays(d,1)})}}
 const last=V({...st,date:addDays(T0,6)});assert.deepEqual(last.extra.map(r=>r.l).sort(),["Focus block","Focus two"]);
 st=run({...st,date:T0},{a:"unmove",k:"focus"});
 for(let i=1;i<=6;i++)assert.ok(!V({...st,date:addDays(T0,i)}).extra.some(r=>r.l==="Focus block"),"no copy left on day "+i);
 assert.ok(V({...st,date:addDays(T0,6)}).extra.some(r=>r.l==="Focus two"));
});

test("C57 the focus timer ticks the day it was started on, not the day on screen",()=>{
 const y=addDays(T0,-1);let st=run(mk({date:y}),{a:"focus",k:"read"});st={...st,date:T0};
 const d=act(st,{a:"tdue",now:NOW+1200000});assert.equal(day(d,y).ticks.read,1);assert.equal(day(d).ticks?.read,undefined);
 let f=run(mk({date:y}),{a:"focus",k:"wake"});f=run({...f,date:T0},{a:"ttick"});assert.equal(day(f,y).ticks.wake,1);assert.equal(day(f).ticks?.wake,undefined);
});

test("C58 making a shared row personal again keeps what was done while shared; outings become a count",()=>{
 const y=addDays(T0,-1);let st=run(mk({date:y}),{a:"paw",k:"dogs",i:2});
 st={...st,date:T0,shared:applyPatch(st.shared,{days:{[y]:{ticks:{feed:"jill"}}}})};st=run(st,{a:"paw",k:"dogs",i:0});
 st=run(st,{a:"eshare",k:"dogs",v:"0"},{a:"eshare",k:"feed",v:"0"});
 assert.equal(V(st).paws.dogs,1);assert.equal(V({...st,date:y}).paws.dogs,3);assert.equal(V({...st,date:y}).ticks.feed,1);
 assert.equal(day(st,y).cnt.dogs,3);assert.ok(day(st,y).sum,"the day's sum is written");
});

test("C59 a shared or moved wake or walk row keeps its extras: wake time, walk minutes, walk column, wake goal",()=>{
 let st=run(mk(),{a:"eshare",k:"walk",v:"1"},{a:"eshare",k:"wake",v:"1"});
 const wk=st.me.order.find(k=>k.startsWith("walk-")),wa=st.me.order.find(k=>k.startsWith("wake-"));assert.ok(wk&&wa&&C.okKey(wk)&&C.okKey(wa));
 assert.ok(C.role({k:wk},"walk")&&!C.role({k:"sidewalk"},"walk")&&C.role({k:"m1210-walk"},"walk"));
 st=run(st,{a:"tick",k:wk},{a:"tick",k:wa});assert.equal(day(st).walkMin,30);assert.equal(day(st).wakeAt,"12:48");
 const s=V(st);assert.equal(s.weekP[3].walk,30);assert.equal(s.wakeGoal,405);
 st=run(st,{a:"tick",k:wk});assert.equal(day(st).walkMin,undefined);
 let m=run(mk(),{a:"moveto",k:"walk",v:"2026-12-11"});const ck=V({...m,date:"2026-12-11"}).extra[0].k;
 m=run({...m,date:"2026-12-11"},{a:"tick",k:ck});assert.equal(day(m,"2026-12-11").walkMin,30);
});

test("C60 two people tapping a shared dogs outing at once both keep it",()=>{
 const st0=mk(),a=run(st0,{a:"paw",k:"dogs",i:0}),b=run({...st0,profile:B,ui:UI0(T0)},{a:"paw",k:"dogs",i:0});
 const pa=diff(st0.shared,a.shared),pb=diff(st0.shared,b.shared);
 for(const both of [applyPatch(applyPatch(st0.shared,pa),pb),applyPatch(applyPatch(st0.shared,pb),pa)]){
  const s=V({...st0,shared:both});assert.equal(s.paws.dogs,2);assert.deepEqual([...s.pawBy.dogs].sort(),["jill","leon"])}
});

test("C61 a streak row that is never due stops looking back after a year without a due day",()=>{
 const st=mk();st.me.rows.wake.types=["never"];st.me.days["1996-01-01"]={};let n=0;
 const get=d=>{n++;return C.dayOf(st.me,st.shared,A,d)};assert.equal(C.streakOf(get,{...st.me.rows.wake,k:"wake"},T0,"1996-01-01"),0);
 assert.ok(n<=368,String(n));
});

test("C62 the year view's current streak carries over 1 January, like the day view",()=>{
 const N2=new Date(2027,0,3,12).getTime(),st=mk({date:"2027-01-03",today:"2027-01-03",ui:UI0("2027-01-03")});
 for(let i=0;i<10;i++)st.me.days[addDays("2026-12-25",i)]={ticks:{wake:1}};
 const s=V(st,N2);assert.equal(s.curOf("wake"),10);assert.equal(Object.fromEntries(s.streakL)["Wake up"],10);
});

test("C63 toasts name the day on screen when it is not today, and the row that was unticked",()=>{
 const y=addDays(T0,-1),p=mk({date:y});
 assert.equal(V(run(p,{a:"skip",k:"wake"})).toast.m,"skipped for Wed 9");assert.equal(V(run(mk(),{a:"skip",k:"wake"})).toast.m,"skipped for today");
 assert.equal(V(run(p,{a:"addrow",l:"Call"})).toast.m,"added for Wed 9");
 assert.equal(V(run(mk(),{a:"tick",k:"wake"},{a:"tick",k:"wake"})).toast.m,"unticked Wake up");
 assert.equal(C.dayName(V(p)),"Wed 9");assert.equal(C.dayName(V(mk())),"today");
 const f=mk({date:y});for(let i=0;i<30;i++)f.me.days[y]={...f.me.days[y],extra:{...(f.me.days[y]||{}).extra,["x"+i]:row("x")}};
 assert.equal(V(run(f,{a:"addrow",l:"One more"})).toast.m,"Wed 9 is full: 30 extra rows at most");
});

test("C64 shared view helpers: kinds of day each once, week averages, dropped action names",()=>{
 assert.deepEqual(C.typesOf(A).map(x=>x[0]),["home","office","office-full","out-half","out-all"]);
 const P2={...A,dayTypes:[{id:"x",label:"X"},{id:"y",label:"Y"}]};assert.deepEqual(C.typesOf(P2),[["x","X"],["y","Y"]]);assert.deepEqual(V({...mk(),profile:P2}).types,C.typesOf(P2));
 const st=mk();st.me.days["2026-12-07"]={mood:4,energy:3};st.me.days["2026-12-08"]={mood:1,energy:4};
 const s=V(st);assert.equal(s.moodAvg,3);assert.equal(s.energyAvg,"3.5");assert.equal(V(mk()).moodAvg,0);assert.equal(V(mk()).energyAvg,"–");
 const m=mk();assert.equal(act(m,{a:"look",now:NOW}),m);
 assert.deepEqual([C.round1(2.345),C.mmss(125),C.daysTxt([5,6]),C.lvl(70),C.mIso({date:T0},1)],["2.3","2:05","weekends",3,"2027-01-01"]);
});

test("C65 dated times: a row shows its time for that date, the wake goal follows, a hand edit of the time clears them, backups keep them",()=>{
 const st=mk();st.me.rows.wake={...st.me.rows.wake,at:{[T0]:"8:15","2026-12-11":"8:00"}};
 assert.equal(R(V(st),"wake").t,"8:15");assert.equal(V(st).wakeGoal,495);
 assert.equal(R(V({...st,date:"2026-12-11"}),"wake").t,"8:00");
 assert.equal(R(V({...st,date:"2026-12-12"}),"wake").t,"6:45");assert.equal(V({...st,date:"2026-12-12"}).wakeGoal,405);
 assert.equal(st.me.rows.wake.t,"6:45");
 const ed=run(st,{a:"edit",k:"wake"},{a:"ef",k:"wake",f:"t",v:"7:00"});
 assert.equal(ed.me.rows.wake.at,undefined);assert.equal(R(V(ed),"wake").t,"7:00");
 assert.deepEqual(C.cleanRow({l:"w",at:{[T0]:"8:15","bad":"x","2026-02-30":"1",[T0.replace("10","11")]:5}}).at,{[T0]:"8:15"});
 assert.equal(C.cleanRow({l:"w",at:{bad:"x"}}).at,undefined);assert.equal(C.cleanRow({l:"w",at:"8:15"}).at,undefined);
});

test("C66 show from / until: a row is on only inside its dates, streaks skip the days outside, the chip names the dates, backups keep valid dates",()=>{
 const st=mk();st.me.rows.tea={...st.me.rows.tea,start:"2026-12-11",end:"2026-12-12"};st.me.rows.bed={...st.me.rows.bed,end:"2026-12-09"};
 assert.ok(!R(V(st),"tea"));assert.ok(R(V({...st,date:"2026-12-11"}),"tea"));assert.ok(R(V({...st,date:"2026-12-12"}),"tea"));
 assert.ok(!R(V({...st,date:"2026-12-13"}),"tea"));assert.ok(!R(V(st),"bed"));assert.ok(R(V({...st,date:"2026-12-09"}),"bed"));
 assert.deepEqual([C.spanTxt({start:"2027-01-04"}),C.spanTxt({end:"2027-01-03"}),C.spanTxt({start:"2026-12-11",end:"2026-12-12"}),C.spanTxt({})],["from 4 Jan","until 3 Jan","from 11 Dec to 12 Dec",""]);
 const w={...mk()};w.me.rows.wake={...w.me.rows.wake,start:"2026-12-09"};w.me.days["2026-12-08"]={};w.me.days["2026-12-09"]={ticks:{wake:1}};w.me.days[T0]={ticks:{wake:1}};
 assert.equal(V(w).streakL.find(x=>x[0]==="Wake up")[1],2);
 const c=C.cleanRow({l:"x",start:"2027-01-04",end:"soon"});assert.equal(c.start,"2027-01-04");assert.equal(c.end,undefined);
});

/* ---------------- period tracker ---------------- */
const CY=await import("../static/cycle.mjs"),CP={...B,features:["log","cycle"]};
const cyc=(...d)=>({p:Object.fromEntries(d.map(x=>Array.isArray(x)?[x[0],{e:x[1]}]:[x,{}]))}),dd=(a,b)=>(Date.parse(b)-Date.parse(a))/864e5;
test("C67 cycle forecast: three dates give a sane next period, ovulation about two weeks before it, wider ranges further out",()=>{
 const p=CY.predict(cyc("2026-10-20","2026-11-18","2026-12-20"),"2026-12-24"),w=p.next.map(n=>dd(n.lo,n.hi));
 assert.ok(Math.abs(dd("2026-12-20",p.next[0].mid)-30)<=1,p.next[0].mid);assert.ok(w[0]<w[1]&&w[1]<w[2],String(w));
 for(const n of p.next)assert.ok(n.lo<=n.mid&&n.mid<=n.hi);
 const o=dd(p.ovs[0].day,p.next[0].mid);assert.ok(o>=12&&o<=16,"ovulation "+o);assert.equal(dd(p.ovs[0].from,p.ovs[0].day),5);
 for(let i=0;i<120;i++){const c=p.chance(C.addDays("2026-12-20",i));for(const v of Object.values(c))assert.ok(v>=0&&v<=1)}});
test("C67b cycle forecast: a year of dates, each with a give or take that grows, and a calendar that marks few days",()=>{
 const T="2026-06-01",L=[];let d=T;for(const x of [27,30,28,26,29,31,28,27,30,28]){d=C.addDays(d,-x);L.unshift([d,C.addDays(d,4)])}
 const c=cyc(...L,T),p=CY.predict(c,T),y=p.year,gaps=y.slice(1).map((n,i)=>dd(y[i].mid,n.mid));
 assert.ok(y.length>=12&&y.length<=14,String(y.length));assert.ok(gaps.every(g=>g>=26&&g<=31),String(gaps));assert.deepEqual(p.next,y.slice(0,3));
 assert.ok(y[0].near>=1&&y[0].near<=3,"near "+y[0].near);assert.ok(y.every((n,i)=>!i||n.near>=y[i-1].near));assert.ok(y.at(-1).near<=12,"near "+y.at(-1).near);
 assert.equal(p.mark(y[5].mid),2);assert.equal(p.mark(C.addDays(y[5].mid,-1)),0);assert.equal(p.mark(C.addDays(y[0].mid,-1)),1);assert.equal(p.mark(C.addDays(T,14)),0);assert.equal(p.mark(C.addDays(T,3)),2,"the running period");
 assert.ok(p.isFertile(p.ovs[0].day)&&p.isFertile(p.ovs[8].from)&&!p.isFertile(y[8].mid));
 assert.equal(p.typical,28);let fe=0;for(let i=0;i<28;i++)fe+=p.isFertile(C.addDays(T,i));assert.ok(fe>=6&&fe<=13,"fertile days marked "+fe);
 const [hit,of]=CY.trackRecord(c);assert.ok(of===8&&hit>=4&&hit<=of,hit+"/"+of)});
test("C68 cycle forecast: a forgotten entry hardly moves it, irregular cycles widen it, a late period moves it on",()=>{
 const T="2026-06-01",mk2=(...g)=>{let d=T;const L=[];for(const x of g.reverse()){d=C.addDays(d,-x);L.unshift(d)}return cyc(...L,T)},f=(c,t=T)=>CY.predict(c,t);
 const a=f(mk2(28,29,28,29)),b=f(mk2(28,57,29));assert.ok(Math.abs(dd(a.next[0].mid,b.next[0].mid))<=2);
 const irr=f(mk2(24,38,27,41));assert.ok(dd(irr.next[0].lo,irr.next[0].hi)>dd(a.next[0].lo,a.next[0].hi)+3);
 const day=C.addDays(T,35),l=f(mk2(28,29,28,29),day);assert.ok(l.next[0].lo>=day&&l.late>=5,JSON.stringify(l.next[0])+l.late);
 assert.equal(f(mk2(28,29),C.addDays(T,150)).stale,true);assert.equal(CY.predict({},T),null);assert.equal(f(cyc(T)).cycles,0)});
test("C69 cycle notes: a gap that looks like a missed entry, and the FIGO limits",()=>{
 assert.deepEqual(CY.notesOf(cyc("2026-01-01","2026-01-29","2026-02-26","2026-04-23"),"2026-04-25").map(x=>x.k),["gap"]);
 assert.deepEqual(CY.notesOf(cyc("2026-01-01","2026-01-22","2026-02-12",["2026-03-05","2026-03-14"]),"2026-03-15").map(x=>x.k),["short","heavy"]);
 assert.deepEqual(CY.notesOf(cyc("2026-01-01","2026-01-29"),"2026-02-01"),[])});
test("C70 cycle actions: log, end, edit, refuse bad dates, delete with undo; only with the feature",()=>{
 let st=mk({profile:CP});const t=st.today,go=(a,x={})=>st=C.act(st,{a,...x}),P=()=>(st.me.cycle||{}).p||{},ago=n=>C.addDays(t,-n);
 go("cystart");assert.deepEqual(P(),{[t]:{}});go("cystart",{v:ago(4)});assert.deepEqual(P(),{[t]:{}});assert.match(st.ui.toast.m,/Too close/);
 go("cyend");assert.deepEqual(P(),{[t]:{e:t}});
 go("cyform",{v:"3"});assert.equal(st.ui.cydraft.rows.length,3);go("cysave",{s0:ago(29),e0:ago(25),s1:ago(58),e1:"",s2:"",e2:""});
 assert.deepEqual(P(),{[t]:{e:t},[ago(29)]:{e:ago(25)},[ago(58)]:{}});
 go("cyform");for(const [x,re] of [[{s0:C.addDays(t,1)},/still to come/],[{s0:ago(90),e0:ago(95)},/before the first/],[{s0:ago(90),e0:ago(60)},/More than/],[{s0:ago(31)},/Too close/],[{s0:""},/at least one/],[{s0:"nope"},/first day/]]){go("cysave",{e0:"",...x});assert.match(st.ui.cyerr,re)}
 assert.equal(Object.keys(P()).length,3);go("cyx");go("cyform",{k:ago(58)});go("cysave",{s0:ago(57),e0:""});assert.ok(P()[ago(57)]&&!P()[ago(58)]);
 go("cydel",{k:ago(57)});assert.equal(Object.keys(P()).length,2);go("undo");assert.equal(Object.keys(P()).length,3);
 // the first form: how many days it lasted, every row optional
 st=mk({profile:CP});go("cyform",{v:"3"});go("cysave",{s0:ago(30),n0:"5",s1:ago(59),n1:"",s2:"",n2:""});assert.deepEqual(P(),{[ago(30)]:{e:ago(26)},[ago(59)]:{}});
 st=mk({profile:CP});go("cyform",{v:"3"});go("cysave",{s0:ago(2),n0:"6"});assert.deepEqual(P(),{[ago(2)]:{}},"still running: no last day yet");
 for(const n of ["0","20","x","2.5"]){st=mk({profile:CP});go("cyform",{v:"3"});go("cysave",{s0:ago(40),n0:n});assert.match(st.ui.cyerr,/1 to 15|More than/,n);assert.deepEqual(P(),{})}
 go("cyx");go("cystart");assert.equal(CY.predict(st.me.cycle,t).next.length,3,"starting with this month alone still forecasts");
 const off=mk({profile:B});assert.equal(C.act(off,{a:"cystart"}),off)});
test("C71 cycle data: in the backup, checked on restore, never in the CSV",()=>{
 const st=mk({profile:CP});st.me.cycle=cyc(["2026-01-05","2026-01-09"],"2026-02-02");
 assert.ok(!/cycle|period|2026-01-05/.test(C.csvOf(V(st)).split("\n")[0]));assert.equal(C.csvOf(V(st)),C.csvOf(V({...st,me:{...st.me,cycle:undefined}})));
 const o=JSON.parse(JSON.stringify(C.backupOf(st.me,"now")));assert.deepEqual(C.sanitiseBackup(o,CP).doc.cycle,st.me.cycle);
 o.cycle={pause:"x",p:{"2026-01-05":{e:"2025-01-01",z:1},bad:{},"2026-03-01":7}};assert.deepEqual(C.sanitiseBackup(o,CP).doc.cycle,{pause:1,p:{"2026-01-05":{}}});
 assert.equal(C.sanitiseBackup(o,B).doc.cycle,undefined)});

/* ---------------- sticker game ---------------- */
const IDS=Array.from({length:50},(_,i)=>"abcdef"+String(i).padStart(2,"0")),SP={...B,features:["log","cycle","stickers"],stickerIds:IDS};
const SR={a:row("Wake up"),b:row("Tea"),c:row("Read",{kind:"timed",min:5}),d:row("Bed")};
// n good days in a row that end `gap` days before today; the game began 60 days ago
const sk=(n,gap=0,album={})=>{const days={};for(let i=0;i<n;i++)days[addDays(T0,-i-gap)]={ticks:{a:1,b:1}};return mk({profile:SP,shared:{v:1,rev:1,rows:{},days:{}},me:{v:1,rev:1,rows:structuredClone(SR),order:Object.keys(SR),prefs:{},days,album:{start:addDays(T0,-60),...album}}})};
const stats=st=>C.statsOf(st.me,st.shared,st.profile,T0),open=(st,id)=>L.isOpen(L.catalog(SP).by.get(id),stats(st),st.me.album),purse=st=>L.wallet(SP,stats(st),st.me.album);
test("C72 the catalogue: 50 pictures (22 open, 14 for stars, 14 on a streak) with 5 looks each, 98 originals in packs, every file there",()=>{
 const {list}=L.catalog(SP),base=list.filter(x=>x.looks),n=m=>base.filter(x=>x.rule[0]===m).length;assert.equal(new Set(list.map(x=>x.id)).size,348);
 assert.deepEqual([base.length,n("open"),n("star"),n("streak")],[50,22,14,14]);assert.deepEqual(base.filter(L.isStreak).map(x=>x.rule[1]),[3,5,7,9,11,13,15,17,19,21,23,25,28,30]);
 const own=list.filter(x=>x.src);assert.equal(own.length,98);for(const x of own)assert.ok(x.rule[0]==="pack"&&existsSync(new URL("../"+x.src,import.meta.url)),x.src);
 assert.equal(L.catalog(B).list.length,98);for(const x of list)assert.ok(L.ruleTxt(x)&&!/undefined|NaN/.test(L.ruleTxt(x)),x.id)});
test("C73 streak: half a day counts, an open today does not break it, a missed day does, a day with nothing due is skipped",()=>{
 assert.equal(stats(sk(5)).streak,5);assert.equal(stats(sk(5,1)).streak,5);assert.equal(stats(sk(5,2)).streak,0);
 const one=sk(3);one.me.days[addDays(T0,-1)]={ticks:{a:1}};assert.equal(stats(one).streak,1);
 one.me={...one.me,cycle:{p:{[addDays(T0,-2)]:{}}}};assert.equal(stats(one).streak,3,"one tick is enough on a period day");
 const wk=sk(0);for(const r of Object.values(wk.me.rows))r.days=[0,1,2,3,4];for(const d of ["2026-12-03","2026-12-04","2026-12-07","2026-12-08","2026-12-09"])wk.me.days[d]={ticks:{a:1,b:1}};assert.equal(stats(wk).streak,5)});
test("C74 rest days: one per 7 streak days, 2 at most, a missed day uses one; without one the streak pictures lock",()=>{
 assert.deepEqual([6,7,14,30].map(n=>stats(sk(n)).rest),[0,1,2,2]);
 let q=stats(sk(7,2));assert.deepEqual([q.streak,q.rest,q.rested],[7,0,addDays(T0,-1)]);assert.equal(stats(sk(7,3)).streak,0,"two missed days, one rest day");assert.equal(stats(sk(14,3)).streak,14);
 assert.ok(open(sk(5),"p-abcdef25"));assert.ok(!open(sk(5),"p-abcdef27"));assert.ok(!open(sk(5,2),"p-abcdef25"));assert.ok(open(sk(0),"p-abcdef00"))});
test("C75 stars: 1 for a good day, 2 for a full one, 10 open a picture of choice, undo gives them back",()=>{
 assert.equal(stats(sk(5)).stars,5);const full=sk(5);full.me.days[T0].ticks={a:1,b:1,c:1,d:1};assert.equal(stats(full).stars,6);
 assert.equal(run(sk(9),{a:"stbuy",v:"p-abcdef40"}).me.album.got,undefined,"too few stars");assert.ok(!open(run(sk(20),{a:"stbuy",v:"p-abcdef25"}),"p-abcdef49"),"streak pictures are not for sale");
 let st=run(sk(12),{a:"stbuy",v:"p-abcdef40"});assert.ok(open(st,"p-abcdef40"));assert.equal(purse(st).stars,2);assert.ok(!open(run(st,{a:"stbuy",v:"p-abcdef22"}),"p-abcdef22"));
 st=run(st,{a:"undo"});assert.ok(!open(st,"p-abcdef40"));assert.equal(purse(st).stars,12)});
test("C76 packs: the first is a gift, then one per week with 5 good days; 2 stickers, never the same twice",()=>{
 assert.equal(purse(sk(0)).packs,1);assert.equal(purse(sk(4,3)).packs,1);const w=sk(0);for(let i=0;i<5;i++)w.me.days[addDays("2026-11-30",i)]={ticks:{a:1,b:1}};assert.equal(purse(w).packs,2);
 let st=run(w,{a:"stpack"});assert.equal(st.ui.stpk.length,2);assert.equal(purse(st).packs,1);assert.ok(st.ui.stpk.every(i=>open(st,i)));
 st=run(st,{a:"stpack",v:"x"},{a:"stpack"},{a:"stpack",v:"x"});assert.equal(Object.keys(st.me.album.got).length,4);assert.equal(run(st,{a:"stpack"}),st,"no pack left")});
test("C77 wear: a tick counts for the picture on the row, unticking takes it back, enough ticks give the look for good",()=>{
 const G="p-abcdef00-glitter";let st=run(sk(0,0,{wear:{"p-abcdef00":5}}),{a:"tick",k:"a"});assert.equal(st.me.album.wear["p-abcdef00"],6);
 st=run(st,{a:"tick",k:"a"});assert.equal(st.me.album.wear["p-abcdef00"],5);st=run(st,{a:"stset",k:"b",v:"p-abcdef00"},{a:"tick",k:"a"},{a:"tick",k:"b"});
 assert.equal(st.me.album.wear["p-abcdef00"],7);assert.ok(open(st,G));assert.ok(/new: my picture 1, glitter/.test(st.ui.toast.m),st.ui.toast.m);assert.ok(open(run(st,{a:"tick",k:"b"}),G),"it stays");
 const look=q=>L.lookOf(L.catalog(SP).by.get("p-abcdef00"),stats(q),q.me.album).id;assert.equal(look(run(st,{a:"stlook",v:"p-abcdef00-heart"})),"p-abcdef00","not earned");
 st=run(st,{a:"stlook",v:G});assert.equal(look(st),G);assert.equal(look(run(st,{a:"stlook",v:"p-abcdef00"})),"p-abcdef00");
 const lock=sk(0,0,{got:{"p-abcdef25-gold":"2026-01-01"}});assert.ok(!open(lock,"p-abcdef25-gold"),"a look needs its picture open")});
test("C78 the game counts from its first day: older days open nothing",()=>{
 let st=sk(40,1);delete st.me.album;assert.deepEqual([stats(st).streak,stats(st).stars],[0,0]);st=run(st,{a:"tick",k:"a"},{a:"tick",k:"b"});
 assert.equal(st.me.album.start,T0);assert.deepEqual([stats(st).streak,stats(st).stars],[1,1]);assert.ok(/\+1 star/.test(st.ui.toast.m))});
test("C79 only an open sticker goes on a row or a page; a page holds 40; places stay inside the page",()=>{
 let st=run(sk(1),{a:"stset",k:"a",v:"mochi-fancy"},{a:"pgadd",v:"mochi-fancy"});assert.equal(st.me.rows.a.st,undefined);assert.equal(st.me.album.pages,undefined);
 st=run(st,{a:"stset",k:"a",v:"p-abcdef03"});assert.equal(st.me.rows.a.st,"p-abcdef03");st=run(st,{a:"stset",k:"a",v:""});assert.ok(!("st" in st.me.rows.a));
 for(let i=0;i<41;i++)st=run(st,{a:"pgadd",v:"p-abcdef01"});const pg=()=>st.me.album.pages[T0.slice(0,7)];assert.equal(Object.keys(pg()).length,40);
 const i=Object.keys(pg())[0];st=run(st,{a:"pgmove",i,x:-50,y:2000});assert.deepEqual([pg()[i].x,pg()[i].y],[0,1000]);
 const same=mk({profile:B});assert.equal(run(same,{a:"pgadd",v:"p-abcdef01"}),same)});
test("C80 the album is in the backup and checked on restore",()=>{
 const st=run(sk(3),{a:"pgadd",v:"p-abcdef01"},{a:"tick",k:"c"}),o=JSON.parse(JSON.stringify(C.backupOf(st.me,"now"))),r=C.sanitiseBackup(o,SP).doc.album;assert.deepEqual([r.pages,r.start,r.wear],[st.me.album.pages,st.me.album.start,st.me.album.wear]);
 o.album={start:"soon",wear:{a:-1,b:2.5,c:3},got:{a:"x",b:"2026-01-01"},use:{q:"gold",w:"toString"},pages:{bad:{},"2026-01":{q:{s:"tofu-happy",x:9e9,html:"<b>"},w:5}}};
 assert.deepEqual(C.sanitiseBackup(o,SP).doc.album,{wear:{c:3},got:{b:"2026-01-01"},use:{q:"gold"},pages:{"2026-01":{q:{s:"tofu-happy",x:1000,y:500,r:0,z:100,o:0}}}})});
