// pawday core: the model under both views. No DOM, no dependencies.
//
// DOCUMENTS (server-stored, changed only by RFC 7396 merge patches; they never hold null, a patch null means "delete")
//   me      {v, rev, rows:{k:row}, order:[k], prefs:{theme,flen,blen}, days:{date:day}, log?:{id:entry}, logGoals?:{"2026":{book,project}},
//            cycle?:{pause?:1, p:{firstDay:{e?:lastDay}}}}   (feature "cycle"; predictions live in cycle.mjs, never stored)
//            album?:{start:date the game began, wear:{pictureId:ticks}, got:{stickerId:dateEarned}, use:{pictureId:"glitter"|"holo"|"gold"|"heart"}, pages:{"2026-12":{itemId:{s:stickerId,x,y (0-1000),r (deg),z (percent),o (layer)}}}}   (sticker game, album.mjs)
//   row     {l, t, kind: tick|opt|info|list|count|timed|dogs, s, days:[0..6, Mon=0], types?:[dayType], streak 0|1, goal 0-7,
//            items?:[text] (list), n?, unit? (count), min? (timed), note, links:[url], st? (sticker id),
//            at?:{date:t} (a different time on those dates, e.g. a wake time that moves earlier day by day)}
//   day     {type, ticks:{k:1}, cnt:{k:n}, lst:{k:{itemId:{l,on,o}}}, skip:{k:1}, moved:{k:date}, extra:{k:row+{from?:date}},
//            mood 0-5, energy 0-5, note, wakeAt "HH:MM", walkMin, sum:[have,need]}
//   entry   {title, type: book|project, date, rating 0-5, note}
//   shared  {v, rev, rows:{k:row}, days:{date:{ticks:{k:userId}, cnt:{k:n}, lst:{k:{itemId:{l,on,o}}}, paws:{k:{outingId:userId}}}}}
//   A shared row's day state lives in shared.days; a personal row's in me.days. A personal `dogs` row keeps its outings in cnt.
//
// PROFILE (GET api/me) {id, name, style: sheet|diary, accent, features:["log","stickers","cycle"], dayTypes:[{id,label}] (empty: built-in
//          weekday and weekend kinds), starter:{rows,order}, stickers, people:{id:name}}
//
// VIEW STATE `s` = buildView(me, shared, profile, date, now); viewOf(st, now) adds the UI state on top.
// Sample constants and helpers become fields of the same shape (view edit: `weekP(s)` -> `s.weekP`, `TDN(s)` -> `s.dom`).
//   me, name, other:{id,name}|null, people, style, theme ("dark"|"light", and "koma" on a sheet), flen, blen, hasLog, today, isToday, part (morning|afternoon|evening)
//   date, wd (0=Mon), wkend 0|1, dom (day of month), dateTxt ("Thursday 10 December"), type, kinds:[[value,label]],
//   types:[[value,label]] (every kind a row can be limited to, typesOf)
//   plan:[row+{k, shared?:1, now?:1}]   the whole plan in order, own and shared rows (edit plan lists it; rows(s) filters it)
//   extra:[row+{k, from?:"Tue 9", fromDate?, today?:1}]
//   ticks:{k:1}, by:{k:otherUserId}, cnt:{k:n}, lst:{k:[{id,l,on,o}]}, paws:{k:n}, pawBy:{k:[userId]}, skip:{k:1},
//   moved:{k:"Fri 11"} (label), movedTo:{k:date}, mood, energy, note, wakeAt "HH:MM"|"", walkMin
//   yd (open rows yesterday), ydRows:[{k,l}], ydDate, ydLbl
//   streakL:[[l,days]], goalL:[[l,done,goal]]          (sample streakL(s), goalL(s))
//   weekP:[{d,n,iso,cur,past,p,up,walk,note,mood,energy}] Mon..Sun   (sample weekP(s)), moodAvg (0 none), energyAvg ("3.5"|"–")
//   mdays:[pct per day of month], mlead (weekday of the 1st), mtxt ("December 2026")   (sample mdays(s))
//   WAKE:[14 x minutes|null ending at date], WAVG "h:mm"|"–", wakeGoal minutes|null, walkWeek (minutes)
//   HAB:[[k, l, csvColumn?, full?, unit?]], yearOf:[{iso,m,d,hb:{k:1|0},v:{k:n},pct,mood,energy,td}], year
//      (hb has no key on a day the habit was not due: unscheduled, skipped or moved)
//   hasStickers, stats (statsOf), album, stickerIds, wallet, worn {rowKey: stickerId}                         (only with feature "stickers")
//   hasCycle, cycle:{pause?, p}                                             (only with feature "cycle"; not in the CSV)
//   log:[{id,t,k,d,r,n}], goals:{year:{book,project}}, lymin, lymax          (only with feature "log")
// View helpers on `s`: rows, counted, isDone, away, LI, cnt, prog, left, dayLbl, dayIso, yearStats, csvOf, lcnt, lgoal, won, nOf.
//
// REDUCER st = {me, shared, profile, date, today, ui}; act(st, action) returns a new st (docs cloned, never mutated).
// The app sends diff(st.me, next.me) and diff(st.shared, next.shared). Undo applies the inverse patches kept in ui.undo,
// so it only reverts what that action changed, not what synced in since.
// Action fields: {a, k (row key / log id / type), v, i (item id or index), l (text), f (field), u (link), now (ms), st (sticker)}.

import {catalog,isEarned,isOpen,isStreak,LOOKS,PACK,PRICE,WEEK,wallet,wornCount,wornOf} from "./album.mjs";
export const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const safeUrl=v=>{let u=String(v==null?"":v).trim();if(!u||u.length>300)return null;if(!/^[a-z][a-z0-9+.-]*:/i.test(u))u="https://"+u;try{const x=new URL(u);return (x.protocol==="https:"||x.protocol==="http:")&&x.hostname.includes(".")?x.href:null}catch(e){return null}};
export const linkLabel=u=>{const x=new URL(u),p=x.pathname.length>1?x.pathname:"";return (x.hostname.replace(/^www\./,"")+p).slice(0,48)};
export const hhmm=m=>Math.floor(m/60)+":"+String(Math.round(m%60)).padStart(2,"0");
export const counted=r=>r.kind!=="info"&&r.kind!=="opt";
export const isDone=(s,r)=>r.kind==="dogs"?(s.paws[r.k]||0)>=4:r.kind==="count"?(s.cnt[r.k]||0)>=r.n:!!s.ticks[r.k];
export const away=(s,r)=>s.skip[r.k]||s.moved[r.k]; // skipped today, or moved to another day
export function cnt(s){let have=0,need=0;rows(s).forEach(r=>{if(!counted(r)||away(s,r))return;if(r.kind==="dogs"){need+=4;have+=s.paws[r.k]||0}else{need++;if(isDone(s,r))have++}});return {have,need}}
export const prog=s=>{const {have,need}=cnt(s);return need?Math.round(100*have/need):0};
export const left=s=>rows(s).filter(r=>counted(r)&&!away(s,r)&&!isDone(s,r)).length;
export const LK=["book","project"],LT={book:["book","books","Books"],project:["project","projects","Projects"]};
export const LGD={book:12,project:4}; // first goal offered when setting one
export const lyear=e=>+e.d.slice(0,4);
export const lcnt=(s,y,k)=>s.log.filter(e=>e.k===k&&lyear(e)===y).length;
export const lgoal=(s,y,k)=>(s.goals[y]||{})[k]||0;
export const won=(s,y,k)=>{const g=lgoal(s,y,k);return !!g&&lcnt(s,y,k)>=g};
export const nOf=(c,k)=>c+" "+LT[k][c===1?0:1];

export const ALL=[0,1,2,3,4,5,6],DAYN=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const FULLD=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const FULLM=["January","February","March","April","May","June","July","August","September","October","November","December"];
export const KINDS0={wd:[["home","home"],["office","office · midday"],["office-full","office · full day"]],we:[["home","at home"],["out-half","out half the day"],["out-all","out all day"]]};
export const KEY=/^[a-z0-9_-]{1,24}$/;
// these fit KEY but are unsafe as JS property names (the server refuses them too)
const JS_NAMES=["__proto__","constructor","prototype"];
export const okKey=k=>typeof k==="string"&&KEY.test(k)&&!JS_NAMES.includes(k);
// a link the server accepts: safeUrl, then the server's own pattern
export const webUrl=v=>{const u=safeUrl(v);return u&&u.length<=300&&/^https?:\/\/[^\s<>"'`\x00-\x1f\x7f]+$/i.test(u)?u:null};
export const ROWKINDS=["tick","opt","info","list","count","timed","dogs"];
export const LYMIN=2020;
const FIELDS={l:40,t:12,s:60,unit:16,note:140};

/* ---------------- dates: ISO strings, the client's local calendar ---------------- */
const pad=n=>String(n).padStart(2,"0");
export const isoOf=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const msOf=iso=>Date.UTC(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10));
export const addDays=(iso,n)=>new Date(msOf(iso)+n*864e5).toISOString().slice(0,10);
export const weekday=iso=>(new Date(msOf(iso)).getUTCDay()+6)%7;
export const isDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&addDays(v,0)===v;
export const lbl=iso=>DAYN[weekday(iso)]+" "+(+iso.slice(8));
const clock=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())};
const mins=v=>{const m=/^(\d{1,2}):(\d{2})/.exec(v||"");return m?+m[1]*60+ +m[2]:null};
export const dayLbl=(s,i)=>lbl(addDays(s.date,i));
export const dayIso=(s,i)=>addDays(s.date,i);
export const dayName=s=>s.isToday?"today":lbl(s.date); // the day on screen, for "add for today" / "add for Tue 9"

/* ---------------- text and number helpers both views use ---------------- */
export const round1=n=>(Math.round(n*10)/10).toString();
export const mmss=v=>Math.floor(v/60)+":"+String(v%60).padStart(2,"0");
export const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],MH=["M","T","W","T","F","S","S"];
export const mIso=(s,n)=>new Date(Date.UTC(+s.date.slice(0,4),+s.date.slice(5,7)-1+n,1)).toISOString().slice(0,10); // the 1st of the month n months away
export const timerLen=(s,t)=>t&&t.len||s.flen; // a timed row brings its own length
export const spanTxt=r=>[r.start&&"from ",r.start,r.end&&(r.start?" to ":"until "),r.end].filter(Boolean).map(x=>isDate(x)?+x.slice(8)+" "+MON[+x.slice(5,7)-1]:x).join("");
export const daysTxt=d=>{const j=(d||ALL).join("");return j==="0123456"?"every day":j==="01234"?"Mon–Fri":j==="56"?"weekends":(d||ALL).map(x=>DAYN[x].slice(0,2)).join(" ")};
export const lvl=p=>p<=0?0:p<40?1:p<70?2:p<100?3:4; // heatmap shade of a done %

/* ---------------- small helpers ---------------- */
const isObj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const str=(v,n)=>typeof v==="string"?v.slice(0,n):typeof v==="number"?String(v).slice(0,n):"";
const int=(v,a,b,d)=>Number.isInteger(v)?Math.max(a,Math.min(b,v)):d;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sign=v=>+v<0?-1:1;
const map=(o,f)=>o[f]||(o[f]={});
export const newKey=()=>"r"+[...crypto.getRandomValues(new Uint8Array(7))].map(x=>"abcdefghijklmnopqrstuvwxyz0123456789"[x%36]).join("");
export const hasLog=p=>{const f=p&&p.features;return Array.isArray(f)?f.includes("log"):!!(f&&f.log)};
export const hasCycle=p=>!!p&&Array.isArray(p.features)&&p.features.includes("cycle");
export const hasStickers=p=>!!p&&Array.isArray(p.features)&&p.features.includes("stickers");
const kindsOf=(p,wd)=>{const t=p&&p.dayTypes;return t&&t.length?t.map(x=>[x.id,x.label]):KINDS0[wd>4?"we":"wd"]};
// every kind of day a row can be limited to: the profile's own, or the built-in weekday and weekend kinds, each id once
export const typesOf=p=>{const L=[...kindsOf(p,0),...kindsOf(p,5)];return L.filter((x,i)=>L.findIndex(y=>y[0]===x[0])===i)};
const otherOf=p=>{const o=Object.entries((p&&p.people)||{}).find(([id])=>id!==p.id);return o?{id:o[0],name:o[1]}:null};
const EXTRA=30,ROWS_ME=100,ROWS_SHARED=50; // server caps
// a moved or carried copy gets its own key on the new day, so it never clashes with the plan row that is due there too;
// a key too long for that gets a short hash of the whole key instead (deterministic, so unmove finds the copy again)
const h36=k=>{let h=2166136261;for(let i=0;i<k.length;i++)h=Math.imul(h^k.charCodeAt(i),16777619)>>>0;return h.toString(36)};
const mvKey=(from,k)=>{const x="m"+from.slice(5,7)+from.slice(8)+"-";return (x+k).length<=24?x+k:x+h36(k)};
// the special rows (wake, walk, bed) keep their part of the key when shared (walk-ab12) or moved (m1210-walk)
export const role=(r,n)=>("-"+r.k+"-").includes("-"+n+"-");
export const rowOf=(s,n)=>s.plan.find(r=>role(r,n)),tOf=(s,n)=>(rowOf(s,n)||{}).t||"";
const bare=r=>{const {k,shared,now,from,fromDate,today,...f}=r;return f};

/* ---------------- one day as the views see it ---------------- */
export function planOf(me,shared){const mr=me.rows||{},sr=(shared&&shared.rows)||{},seen=new Set(),out=[];
 const put=k=>{if(seen.has(k))return;const r=mr[k]||sr[k];if(!r)return;seen.add(k);out.push(mr[k]?{...r,k}:{...r,k,shared:1})};
 (me.order||[]).forEach(put);Object.keys(mr).forEach(put);Object.keys(sr).forEach(put);return out}
const onDay=(s,r)=>(r.days||ALL).includes(s.wd)&&(!(r.types&&r.types.length)||r.types.includes(s.type))&&!(r.start>s.date)&&!(r.end<s.date);
const tOn=(r,d)=>(r.at&&r.at[d])||r.t;
export const rows=s=>[...s.plan.filter(r=>onDay(s,r)).map(r=>r.at&&r.at[s.date]?{...r,t:r.at[s.date]}:r),...s.extra];
// a list task's items for the day: the usual items until the day's own copy exists
export const LI=(s,r)=>s.lst[r.k]||(s.lst[r.k]=(r.items||[]).map((l,i)=>({id:"t"+i,l,on:0,o:i})));
const itemsOf=m=>Object.entries(m).map(([id,x])=>({id,l:x.l,on:x.on?1:0,o:x.o||0})).sort((a,b)=>a.o-b.o);

export function dayOf(me,shared,profile,date,plan=planOf(me,shared)){
 const md=(me.days||{})[date]||{},sd=((shared&&shared.days)||{})[date]||{},wd=weekday(date),kinds=kindsOf(profile,wd),uid=profile.id;
 const s={date,wd,wkend:wd>4?1:0,dom:+date.slice(8),kinds,type:md.type||kinds[0][0],plan,
  extra:Object.entries(md.extra||{}).map(([k,r])=>({...r,k,...(r.from?{from:lbl(r.from),fromDate:r.from}:{today:1})})),
  ticks:{...md.ticks},by:{},cnt:{...md.cnt},lst:{},paws:{},pawBy:{},skip:{...md.skip},moved:{},movedTo:{...md.moved},
  mood:md.mood||0,energy:md.energy||0,note:md.note||"",wakeAt:md.wakeAt||"",walkMin:md.walkMin||0,sum:md.sum};
 for(const [k,v] of Object.entries(s.movedTo))s.moved[k]=lbl(v);
 for(const r of [...plan,...s.extra]){const k=r.k;
  if(r.shared){const t=(sd.ticks||{})[k];if(t){s.ticks[k]=1;if(t!==uid)s.by[k]=t}if((sd.cnt||{})[k]!=null)s.cnt[k]=sd.cnt[k]}
  if(r.kind==="dogs"){const o=(sd.paws||{})[k]||{},p=r.shared?Object.keys(o).sort().map(i=>o[i]).slice(0,4):Array(clamp(s.cnt[k]||0,0,4)).fill(uid);s.paws[k]=p.length;s.pawBy[k]=p}
  if(r.kind==="list"){const m=(r.shared&&(sd.lst||{})[k])||(md.lst||{})[k];if(m)s.lst[k]=itemsOf(m)}}
 return s}
// progress older than 7 days is the `sum` the client wrote (on every change of that day, and for the last 7 days on every
// action); recent days are counted live with today's plan
const dayPct=(s,today)=>s.sum&&s.date<addDays(today,-7)?(s.sum[1]?Math.round(100*s.sum[0]/s.sum[1]):0):prog(s);
const amount=(s,r)=>r.kind==="count"?s.cnt[r.k]||0:r.kind==="list"?LI(s,r).filter(x=>x.on).length:r.kind==="timed"?(isDone(s,r)?r.min:0):isDone(s,r)?1:0;

/* ---------------- streaks and weekly goals ---------------- */
// days in a row up to `date`; a skipped, moved or unscheduled day neither counts nor breaks it, an open `date` does not break it
// shortcut: a moved copy ticked on its new day does not count for the row it came from, until copies carry their source key
export function streakOf(get,r,date,first){let n=0,gap=0;
 for(let d=date;d>=first;d=addDays(d,-1)){const s=get(d);if(!onDay(s,r)||away(s,r)){if(++gap>366)break;continue}gap=0;if(isDone(s,r))n++;else if(d!==date)break}
 return n}
// times done in the Monday-to-Sunday week holding `date`
export function weekDone(get,r,date){const mon=addDays(date,-weekday(date));let n=0;
 for(let i=0;i<7;i++){const s=get(addDays(mon,i));if(onDay(s,r)&&!away(s,r)&&isDone(s,r))n++}
 return n}

/* ---------------- the view ---------------- */
const themesOf=P=>P.style==="diary"?["light","dark"]:["dark","light","koma"]; // the first is the default
const themeOf=(P,prefs)=>themesOf(P).includes(prefs.theme)?prefs.theme:themesOf(P)[0];
export function buildView(me,shared,profile,date,now){shared=shared||{};
 const today=isoOf(now),plan=planOf(me,shared),wk=plan.find(r=>role(r,"walk")),cache=new Map(),get=d=>{if(!cache.has(d))cache.set(d,dayOf(me,shared,profile,d,plan));return cache.get(d)};
 const s=get(date),days=Object.keys(me.days||{}).filter(isDate).sort(),first=days[0]&&days[0]<date?days[0]:date,prefs=me.prefs||{},hour=new Date(now).getHours();
 Object.assign(s,{me:profile.id,name:profile.name,types:typesOf(profile),other:otherOf(profile),people:profile.people||{},style:profile.style,hasLog:hasLog(profile),
  theme:themeOf(profile,prefs),flen:prefs.flen||25,blen:prefs.blen||5,
  today,isToday:date===today,part:hour<12?"morning":hour<18?"afternoon":"evening",dateTxt:`${FULLD[s.wd]} ${s.dom} ${FULLM[+date.slice(5,7)-1]}`});
 if(s.isToday){const m=new Date(now).getHours()*60+new Date(now).getMinutes();
  for(const r of plan){const x=/^(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(r.t||"");if(!x)continue;
   const a=+x[1]*60+ +x[2];let b=+x[3]*60+ +x[4];if(b<=a)b+=720;if(m>=a&&m<b)r.now=1}}
 // yesterday: rows still open on a day that was used
 const yd=addDays(date,-1),yx=(me.days||{})[yd]?get(yd):null;
 s.ydRows=yx?rows(yx).filter(r=>counted(r)&&!away(yx,r)&&!isDone(yx,r)).map(r=>({k:r.k,l:r.l})):[];
 Object.assign(s,{yd:s.ydRows.length,ydDate:yd,ydLbl:lbl(yd)});
 s.streakL=plan.filter(r=>r.streak&&counted(r)).map(r=>[r.l,streakOf(get,r,date,first)]);
 s.goalL=plan.filter(r=>r.goal&&counted(r)).map(r=>[r.l,Math.min(r.goal,weekDone(get,r,date)),r.goal]);
 const mon=addDays(date,-s.wd);
 s.weekP=DAYN.map((d,i)=>{const iso=addDays(mon,i),x=get(iso),cur=iso===date,past=!cur&&iso<=today,w=mins(x.wakeAt);
  return {d,n:x.dom,iso,cur,past,p:cur||past?dayPct(x,today):0,up:w==null?"–":hhmm(w),walk:wk&&x.ticks[wk.k]?x.walkMin:0,note:x.note,mood:x.mood,energy:x.energy}});
 s.walkWeek=s.weekP.reduce((a,w)=>a+w.walk,0);
 const wm=s.weekP.filter(w=>w.mood),we=s.weekP.filter(w=>w.energy);
 s.moodAvg=wm.length?Math.round(wm.reduce((a,w)=>a+w.mood,0)/wm.length):0;s.energyAvg=we.length?(we.reduce((a,w)=>a+w.energy,0)/we.length).toFixed(1):"–";
 const y=+date.slice(0,4),m=+date.slice(5,7),dim=new Date(Date.UTC(y,m,0)).getUTCDate(),m0=date.slice(0,8);
 s.mdays=[...Array(dim)].map((_,i)=>{const iso=m0+pad(i+1);return iso<=today||iso===date?dayPct(get(iso),today):0});
 Object.assign(s,{mlead:weekday(m0+"01"),mtxt:`${FULLM[m-1]} ${y}`});
 s.WAKE=[...Array(14)].map((_,i)=>mins(get(addDays(date,i-13)).wakeAt));
 const wg=s.WAKE.filter(v=>v!=null);s.WAVG=wg.length?hhmm(Math.round(wg.reduce((a,b)=>a+b,0)/wg.length)):"–";
 s.wakeGoal=(r=>r?mins(tOn(r,date)):null)(plan.find(r=>role(r,"wake")));
 s.HAB=plan.filter(counted).map(r=>[r.k,r.l,...(r.kind==="count"?[r.k+"_count",r.n,r.unit]:r.kind==="list"?[r.k+"_items_done",(r.items||[]).length,"items"]:r.kind==="timed"?[r.k+"_min",r.min,"min"]:[])]);
 s.year=y;s.yearOf=[];
 const end=today<y+"-12-31"?today:y+"-12-31";
 const y0=days[0]||today;
 for(let d=y0>y+"-01-01"?y0:y+"-01-01";d<=end;d=addDays(d,1)){const x=get(d),hb={},v={};
  for(const r of plan){if(!counted(r))continue;if(onDay(x,r)&&!away(x,r))hb[r.k]=isDone(x,r)?1:0;v[r.k]=amount(x,r)}
  s.yearOf.push({iso:d,m:+d.slice(5,7)-1,d:x.dom,hb,v,pct:dayPct(x,today),mood:x.mood,energy:x.energy,td:d===today?1:0})}
 // a habit's current streak in the year view: the day view's count, so it carries over 1 January
 s.curOf=h=>{const r=plan.find(x=>x.k===h);return r?streakOf(get,r,end,days[0]||end):0};
 s.hasStickers=hasStickers(profile);if(s.hasStickers){const q=statsOf(me,shared,profile,today);Object.assign(s,{stats:q,album:me.album||{},stickerIds:profile.stickerIds||[],wallet:wallet(profile,q,me.album),worn:wornOf(profile,[...s.plan,...s.extra],q,me.album)})}
 s.hasCycle=hasCycle(profile);if(s.hasCycle)s.cycle=me.cycle||{};
 if(s.hasLog){s.log=Object.entries(me.log||{}).map(([id,e])=>({id,t:e.title,k:e.type,d:e.date,r:e.rating||0,n:e.note||""}));
  Object.assign(s,{goals:me.logGoals||{},lymin:LYMIN,lymax:+today.slice(0,4)+1})}
 return s}

// the numbers the sticker rules look at, from album.start on. A good day: at least half done (on a logged period day one tick is
// enough). A day without anything due neither counts nor breaks the streak, and today only breaks it once it is over. Every 7
// streak days earn a rest day (2 at most); a missed day uses one instead of breaking the streak
let statMemo=[];
export function statsOf(me,shared,profile,today){const key=[me,shared,profile,today];if(key.every((x,i)=>x===statMemo[i]))return statMemo[4];
 const plan=planOf(me,shared||{}),A=me.days||{},live=addDays(today,-7),per=hasCycle(profile)?Object.entries((me.cycle||{}).p||{}):[],start=(me.album||{}).start||today,weeks={};
 const o={start,streak:0,rest:0,rested:null,stars:0,packs:1,week:0},mon=d=>addDays(d,-weekday(d));
 for(let d=start;d<=today;d=addDays(d,1)){const x=(A[d]||{}).sum,c=x&&d<live?null:cnt(dayOf(me,shared||{},profile,d,plan)),[h,n]=c?[c.have,c.need]:x;if(!n)continue;
  if(h*2>=n||h>0&&per.some(([s,q])=>d>=s&&d<=(q.e||addDays(s,4)))){o.stars+=h>=n?2:1;weeks[mon(d)]=(weeks[mon(d)]||0)+1;if(++o.streak%7===0)o.rest=Math.min(2,o.rest+1)}
  else if(d!==today){if(o.rest){o.rest--;o.rested=d}else o.streak=0}}
 o.packs+=Object.values(weeks).filter(n=>n>=WEEK).length;o.week=weeks[mon(today)]||0;
 statMemo=[...key,o];return o}

// year numbers for one habit (`h` a row key) or "all"; an open today does not break the current streak
export function yearStats(Y,h){const all=h==="all",ok=e=>all?e.pct>=80:e.hb[h]===1,due=e=>all||e.hb[h]!=null,S=Y.filter(due);
 const avg=(a,f)=>a.length?a.reduce((x,e)=>x+f(e),0)/a.length:0,mY=Y.filter(e=>e.mood),eY=Y.filter(e=>e.energy);
 let best=0,run=0,cur=0;for(const e of S){run=ok(e)?run+1:0;best=Math.max(best,run)}
 for(let i=S.length-1;i>=0;i--){if(ok(S[i]))cur++;else if(!S[i].td)break}
 const done=all?0:S.filter(ok).length;
 return {n:Y.length,avg:Math.round(avg(Y,e=>e.pct)),perfect:Y.filter(e=>e.pct===100).length,best,cur,done,due:S.length,
  pct:S.length?Math.round(100*done/S.length):0,avgV:avg(S,e=>e.v[h]||0),mood:Math.round(avg(mY,e=>e.mood)),energy:eY.length?avg(eY,e=>e.energy).toFixed(1):"–"}}

// one line a day; numbers and checked keys only, never names or notes
export function csvOf(s){const H=s.HAB.filter(h=>okKey(h[0])),HV=H.filter(h=>h[2]),col=k=>/^[a-z0-9]/.test(k)?k:"k"+k,num=v=>Number.isFinite(v)?String(v):"";
 return [["date","done_pct",...H.map(h=>col(h[0])),...HV.map(h=>col(h[2])),"mood","energy"].join(","),
  ...s.yearOf.map(e=>[e.iso,num(e.pct),...H.map(([k])=>num(e.hb[k])),...HV.map(([k])=>num(e.v[k])),e.mood?num(e.mood):"",e.energy?num(e.energy):""].join(","))].join("\n")+"\n"}

/* ---------------- merge patches (RFC 7396) ---------------- */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function diff(a,b){const p={};a=a||{};
 for(const k of Object.keys(a))if(b[k]===undefined)p[k]=null;
 for(const [k,y] of Object.entries(b)){const x=a[k];if(y===undefined)continue;
  if(isObj(x)&&isObj(y)){const d=diff(x,y);if(Object.keys(d).length)p[k]=d}else if(!same(x,y))p[k]=structuredClone(y)}
 return p}
export function applyPatch(t,p){if(!isObj(p))return structuredClone(p);const o=isObj(t)?{...t}:{};
 for(const [k,v] of Object.entries(p)){if(k==="__proto__")continue;if(v===null)delete o[k];else o[k]=applyPatch(o[k],v)}
 return o}
// a then b as one patch; undefined when b writes into something a deleted or replaced (one merge patch cannot say "replace")
export function composePatch(a,b){const o={...a};
 for(const [k,v] of Object.entries(b)){if(k==="__proto__")continue;
  if(!isObj(v)||!(k in o))o[k]=v;else if(!isObj(o[k]))return;else{const c=composePatch(o[k],v);if(!c)return;o[k]=c}}
 return o}
// offline queue: patches waiting to be sent, folded together where that is exact
export function queuePatch(q,p){if(!Object.keys(p).length)return q;const last=q[q.length-1],c=last&&composePatch(last,p);return c?[...q.slice(0,-1),c]:[...q,p]}

/* ---------------- backups: untrusted files, rebuilt from an allowlist ---------------- */
const ents=(o,max)=>isObj(o)?Object.entries(o).filter(([k])=>okKey(k)).slice(0,max):[];
const fill=(d,f,v)=>{if(isObj(v)?Object.keys(v).length:v)d[f]=v};
export function cleanRow(r){const kind=ROWKINDS.includes(r.kind)?r.kind:"tick",arr=v=>Array.isArray(v)?v:[];
 const days=[...new Set(arr(r.days).filter(d=>Number.isInteger(d)&&d>=0&&d<7))].sort(),types=[...new Set(arr(r.types).filter(okKey))].slice(0,10);
 return {l:str(r.l,40).trim()||"row",t:str(r.t,12),kind,s:str(r.s,60),days:days.length?days:ALL.slice(),...(types.length?{types}:{}),streak:r.streak?1:0,goal:int(r.goal,0,7,0),
  ...(kind==="list"?{items:arr(r.items).map(x=>str(x,40).trim()).filter(Boolean).slice(0,30)}:{}),...(kind==="count"?{n:int(r.n,1,30,8),unit:str(r.unit,16)||"times"}:{}),...(kind==="timed"?{min:int(r.min,5,120,20)}:{}),
  note:str(r.note,140),links:arr(r.links).slice(0,5).map(webUrl).filter(Boolean),...(okKey(r.st)?{st:r.st}:{}),
  ...(isDate(r.start)?{start:r.start}:{}),...(isDate(r.end)?{end:r.end}:{}),
  ...(isObj(r.at)?(at=>Object.keys(at).length?{at}:{})(Object.fromEntries(Object.entries(r.at).filter(([d,v])=>isDate(d)&&typeof v==="string").slice(0,31).map(([d,v])=>[d,str(v,12)]))):{})}}
function cleanDay(x){const d={},flags=o=>Object.fromEntries(ents(o,100).filter(([,v])=>v===1||v===true).map(([k])=>[k,1]));
 if(okKey(x.type))d.type=x.type;
 fill(d,"ticks",flags(x.ticks));fill(d,"skip",flags(x.skip));
 fill(d,"cnt",Object.fromEntries(ents(x.cnt,100).filter(([,v])=>Number.isInteger(v)).map(([k,v])=>[k,clamp(v,0,99)])));
 fill(d,"moved",Object.fromEntries(ents(x.moved,100).filter(([,v])=>isDate(v))));
 fill(d,"lst",Object.fromEntries(ents(x.lst,50).filter(([,m])=>isObj(m)).map(([k,m])=>[k,Object.fromEntries(ents(m,60).filter(([,i])=>isObj(i)).map(([id,i],j)=>[id,{l:str(i.l,40)||"item",on:i.on?1:0,o:int(i.o,0,999,j)}]))])));
 fill(d,"extra",Object.fromEntries(ents(x.extra,EXTRA).filter(([,r])=>isObj(r)).map(([k,r])=>[k,{...cleanRow(r),...(isDate(r.from)?{from:r.from}:{})}])));
 fill(d,"mood",int(x.mood,0,5,0));fill(d,"energy",int(x.energy,0,5,0));fill(d,"note",str(x.note,280));
 if(typeof x.wakeAt==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x.wakeAt))d.wakeAt=x.wakeAt;
 fill(d,"walkMin",int(x.walkMin,0,600,0));
 if(Array.isArray(x.sum)&&x.sum.length===2&&x.sum.every(v=>Number.isInteger(v)&&v>=0&&v<1000))d.sum=x.sum.slice();
 return d}
export const backupOf=(me,saved)=>{const {rev,...doc}=me;return {app:"pawday",saved,...doc}};
// returns {when, doc} (doc is a whole own document, ready to PUT) or an error message
export function sanitiseBackup(o,profile){
 if(!isObj(o)||o.app!=="pawday")return "That file is not a pawday backup.";
 if(!isObj(o.rows)||!isObj(o.days))return "That backup is damaged: it has no plan or no days.";
 const rk=Object.keys(o.rows).filter(k=>okKey(k)&&isObj(o.rows[k])),dk=Object.keys(o.days).filter(d=>isDate(d)&&isObj(o.days[d]));
 if(rk.length>ROWS_ME)return "That backup has more than 100 rows.";
 if(dk.length>20000)return "That backup has more than 20000 days.";
 const rows={},days={},p=isObj(o.prefs)?o.prefs:{},prefs={};
 for(const k of rk)rows[k]=cleanRow(o.rows[k]);
 for(const d of dk)days[d]=cleanDay(o.days[d]);
 if(["dark","light","koma"].includes(p.theme))prefs.theme=p.theme;fill(prefs,"flen",int(p.flen,1,120,0));fill(prefs,"blen",int(p.blen,1,60,0));
 const doc={v:1,rows,order:[...new Set((Array.isArray(o.order)?o.order:[]).filter(okKey))].slice(0,200),prefs,days};
 if(hasLog(profile)){const L=ents(o.log,5000);if(L.length>2000)return "That backup has more than 2000 finished entries.";
  doc.log={};for(const [id,e] of L){if(!isObj(e))continue;const title=str(e.title,80).trim();
   if(title&&LK.includes(e.type)&&isDate(e.date)&&e.date>=LYMIN+"-01-01")doc.log[id]={title,type:e.type,date:e.date,rating:int(e.rating,0,5,0),note:str(e.note,200)}}
  doc.logGoals={};for(const [y,g] of Object.entries(isObj(o.logGoals)?o.logGoals:{})){if(!/^20\d\d$/.test(y)||!isObj(g))continue;
   const c={};for(const k of LK)if(Number.isInteger(g[k])&&g[k]>=1)c[k]=Math.min(g[k],99);if(Object.keys(c).length)doc.logGoals[y]=c}}
 if(hasCycle(profile)&&isObj(o.cycle)){const p={};
  for(const [d,x] of Object.entries(isObj(o.cycle.p)?o.cycle.p:{}))if(isDate(d)&&isObj(x)&&Object.keys(p).length<600)p[d]=isDate(x.e)&&x.e>=d?{e:x.e}:{};
  doc.cycle={...(o.cycle.pause?{pause:1}:{}),p}}
 if(hasStickers(profile)&&isObj(o.album)){const g=isObj(o.album.pages)?o.album.pages:{},pages={};
  for(const [m,L] of Object.entries(g)){if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(m)||!isObj(L))continue;const q={};
   for(const [i,x] of ents(L,40))if(isObj(x)&&okKey(x.s))q[i]={s:x.s,x:int(x.x,0,1000,500),y:int(x.y,0,1000,500),r:int(x.r,-180,180,0),z:int(x.z,40,260,100),o:int(x.o,0,9999,0)};pages[m]=q}
  doc.album={...isDate(o.album.start)?{start:o.album.start}:{},wear:Object.fromEntries(ents(o.album.wear,200).filter(([,v])=>Number.isInteger(v)&&v>=0&&v<=99999)),got:Object.fromEntries(ents(o.album.got,1500).filter(([,v])=>isDate(v))),use:Object.fromEntries(ents(o.album.use,200).filter(([,v])=>Object.hasOwn(LOOKS,v))),pages}}
 return {when:str(o.saved,40)||"an unknown date",doc}}

/* ---------------- the reducer ---------------- */
export const UI0=today=>({view:"day",menu:null,pickDay:0,nopen:null,exp:{},addOpen:0,addDraft:"",editing:null,lerr:"",habit:"all",timer:null,toast:null,undo:null,
 newK:null,restore:null,ydOpen:0,ly:+today.slice(0,4),lf:"all",ldraft:null,lgerr:"",lgo:null,lwin:null,rm:null,cym:null,cyd:null,cydraft:null,cyerr:"",pgm:null,pgi:null,strk:null,stf:"all",stv:null,stpk:null,sthp:0});
// why a period {s, e} cannot be saved next to the others, or "". `id`: the start of the period being edited
const CYGAP=10,CYMAX=15;
function cycleErr(p,id,x,today){if(!isDate(x.s))return "Pick the first day.";if(x.s>today||x.e>today)return "Those days are still to come.";if(x.s<"2000-01-01")return "Pick a date after 2000.";
 if(x.e&&(!isDate(x.e)||x.e<x.s))return "The last day is before the first day.";if(x.e&&x.e>=addDays(x.s,CYMAX))return `More than ${CYMAX} days. Check the last day.`;
 for(const [s,q] of Object.entries(p)){if(s===id)continue;const [a,b]=s<x.s?[{s,e:q.e},x]:[x,{s,e:q.e}];
  if(b.s<addDays(a.s,CYGAP)||a.e&&a.e>=b.s)return `Too close to the one that started ${lbl(s)} ${MON[+s.slice(5,7)-1]}. Edit that one instead.`}
 return ""}
const remaining=(t,now)=>t.run?Math.max(0,Math.ceil((t.end-now)/1000)):t.left;
export const viewOf=(st,now)=>({...buildView(st.me,st.shared,st.profile,st.date,now),...st.ui,timer:st.ui.timer&&{...st.ui.timer,left:remaining(st.ui.timer,now)}});
const logView=me=>({log:Object.values(me.log||{}).map(e=>({k:e.type,d:e.date})),goals:me.logGoals||{}});

// the undo patch for the documents as they are now: where the action created a map that has gained keys since (a later
// action, the other person), it deletes only the keys the action wrote, not the whole map
const covered=(c,f)=>Object.keys(c).every(j=>Object.hasOwn(f,j)&&(!isObj(c[j])||!isObj(f[j])||covered(c[j],f[j])));
function narrow(inv,fwd,cur){const o={};
 for(const [k,v] of Object.entries(inv)){const f=isObj(fwd)?fwd[k]:undefined,c=isObj(cur)?cur[k]:undefined;
  o[k]=v===null&&isObj(f)&&isObj(c)&&!covered(c,f)?narrow(Object.fromEntries(Object.keys(f).map(j=>[j,null])),f,c):isObj(v)&&isObj(f)?narrow(v,f,c):v}
 return o}
// each changed day of any age carries its own [have, need]; the last 7 days are refreshed on every action, so a day leaves
// the live window with the right numbers (a tick the other person made since counts too)
function sums(me,sh,P,today,touched){for(let i=0;i<=7;i++)touched.add(addDays(today,-i));
 for(const d of touched)if((me.days||{})[d]){const c=cnt(dayOf(me,sh,P,d));me.days[d].sum=[c.have,c.need]}}

export function act(st,a){
 if(a.a==="undo"){const u=st.ui.undo;if(!u)return st;
  const me=structuredClone(applyPatch(st.me,narrow(u.me,u.fme,st.me))),sh=structuredClone(applyPatch(st.shared,narrow(u.shared,u.fsh,st.shared||{})));
  sums(me,sh,st.profile,st.today,new Set([...Object.keys(u.me.days||{}),...Object.keys(u.shared.days||{})]));
  return {...st,me,shared:sh,ui:{...st.ui,undo:null,toast:null}}}
 const me=structuredClone(st.me),sh=structuredClone(st.shared||{}),ui=structuredClone(st.ui),P=st.profile,uid=P.id,date=st.date,today=st.today,now=a.now??Date.now(),k=a.k;
 const plan=planOf(me,sh),s=dayOf(me,sh,P,date,plan),R=key=>[...s.plan,...s.extra].find(r=>r.k===key),def=key=>(me.rows||{})[key]||(sh.rows||{})[key];
 const touched=new Set(),MD=(d=date)=>{touched.add(d);return map(map(me,"days"),d)},SD=(d=date)=>{touched.add(d);return map(map(sh,"days"),d)},T=(r,d)=>r.shared?SD(d):MD(d);
 let undo=0;const say=(m,u)=>{ui.toast={m,undo:!!u};if(u)undo=1},dn=date===today?"today":lbl(date);
 const pf=()=>me.prefs||{},flen=t=>t&&t.len||pf().flen||25,blen=()=>pf().blen||5,tm=ui.timer;
 const run=(t,on)=>{t.run=on;if(on)t.end=now+t.left*1000;else delete t.end};
 // the timer ticks the day it was started on, whatever day is on screen now
 const tday=()=>{const d=isDate(tm.d)?tm.d:date,x=d===date?s:dayOf(me,sh,P,d,plan);return {d,x,q:[...plan,...x.extra].find(r=>r.k===tm.k)}};
 // list items: the day's own copy, made from the usual items the first time something changes. `on` is stored only when
 // set, so two devices making the copy at once never write each other's items back to open
 const mat=(d,x,r)=>{const L=map(T(r,d),"lst");if(!L[r.k])L[r.k]=Object.fromEntries(LI(x,r).map((it,j)=>[it.id,{l:it.l,o:j,...(it.on?{on:1}:{})}]));return L[r.k]};
 const unset=(d,f,key)=>{touched.add(d);for(const t of [(me.days||{})[d],(sh.days||{})[d]])if(t&&t[f])delete t[f][key]};
 const tickOn=(d,r)=>map(T(r,d),"ticks")[r.k]=r.shared?uid:1;
 const syncList=(d,x,r)=>{const L=Object.values(mat(d,x,r)),on=L.length>0&&L.every(i=>i.on);if(on)tickOn(d,r);else unset(d,"ticks",r.k);return on};
 // shared outings are a map {outingId: userId}, so two people tapping at once both keep their outing. An id is a running
 // number after the highest one there (device clocks differ) plus a random part, so the order holds and ids never clash
 const setPaws=(d,r,n)=>{if(!r.shared){map(MD(d),"cnt")[r.k]=n;return}const m=map(map(SD(d),"paws"),r.k),ids=Object.keys(m).sort(),top=parseInt((ids[ids.length-1]||"").slice(1,3),10)||0;
  for(let i=ids.length;i<n;i++)m["o"+String(top+1+i-ids.length).padStart(2,"0")+newKey().slice(1,5)]=uid;for(const id of ids.slice(n))delete m[id]};
 const lastWalk=d=>{const ds=me.days||{},w=Object.keys(ds).filter(x=>x<d&&ds[x].walkMin).sort().pop();return w?ds[w].walkMin:30};
 const setOn=(d,x,r)=>{if(r.kind==="count"){map(T(r,d),"cnt")[r.k]=Math.max(r.n,x.cnt[r.k]||0);return}if(r.kind==="dogs"){setPaws(d,r,4);return}
  if(r.kind==="list")for(const i of Object.values(mat(d,x,r)))i.on=1;
  tickOn(d,r);if(role(r,"wake")&&d===today&&!MD(d).wakeAt)MD(d).wakeAt=clock(now);if(role(r,"walk")&&!MD(d).walkMin)MD(d).walkMin=lastWalk(d)};
 const setOff=(d,x,r)=>{unset(d,"ticks",r.k);if(r.kind==="list")for(const i of Object.values(mat(d,x,r)))delete i.on;if(role(r,"wake"))delete MD(d).wakeAt;if(role(r,"walk"))delete MD(d).walkMin};
 const room=(d,n)=>Object.keys(((me.days||{})[d]||{}).extra||{}).length+n<=EXTRA;
 const move=(from,to,r)=>{map(MD(from),"moved")[r.k]=to;map(MD(to),"extra")[mvKey(from,r.k)]={...bare(r),from}};
 const yd=addDays(date,-1),yx=()=>(me.days||{})[yd]?dayOf(me,sh,P,yd,plan):null,ydOpen=x=>x?rows(x).filter(r=>counted(r)&&!away(x,r)&&!isDone(x,r)&&(!k||r.k===k)):[];
 const r=k!=null?R(k):null,dr=k!=null?def(k):null,L=logView(me),y=ui.ly;
 if(["lyear","lfilt","ladd","ledit","lx","ltype","lrate","ldin","lsave","ldel","lgo","lgset","lgstep","lgclr"].includes(a.a)&&!hasLog(P))return st;
 if(/^cy/.test(a.a)&&!hasCycle(P)||/^(pg|st[^a])/.test(a.a)&&!hasStickers(P))return st;
 switch(a.a){
 // the day
 case "tick":{if(!r||r.kind==="info"||r.kind==="count"||r.kind==="dogs")return st;const isL=r.kind==="list",IL=isL?LI(s,r):null;
  if(s.ticks[k]){setOff(date,s,r);say(isL?`unticked ${r.l} and its items`:`unticked ${r.l}`,1)}
  else{setOn(date,s,r);ui.newK=k;if(isL&&IL.some(x=>!x.on))say(`ticked ${r.l} and all ${IL.length} items`,1)}break}
 case "item":{if(!r||r.kind!=="list")return st;const m=mat(date,s,r);if(!m[a.i])return st;if(m[a.i].on)delete m[a.i].on;else m[a.i].on=1;const was=!!s.ticks[k],on=syncList(date,s,r);
  if(!was&&on){ui.newK=k;say(`all ${Object.keys(m).length} items done · ${r.l} ticked`,1)}else if(was&&!on)say(`${r.l} unticked`,1);break}
 case "irm":{if(!r||r.kind!=="list")return st;const m=mat(date,s,r),it=m[a.i];if(!it)return st;delete m[a.i];syncList(date,s,r);say("removed "+it.l,1);break}
 case "iadd":{const l=str(a.l,40).trim();if(!r||r.kind!=="list"||!l)return st;const m=mat(date,s,r),v=Object.values(m);if(v.length>=30)return st;
  m[newKey()]={l,o:v.reduce((x,i)=>Math.max(x,i.o+1),0)};syncList(date,s,r);break}
 case "iname":{const l=str(a.l,40);if(!r||r.kind!=="list"||!l.trim())return st;const m=mat(date,s,r);if(!m[a.i])return st;m[a.i].l=l;break}
 case "cinc":case "cdec":{if(!r||r.kind!=="count")return st;const c=s.cnt[k]||0,nc=clamp(c+(a.a==="cinc"?1:-1),0,99);map(T(r),"cnt")[k]=nc;
  if(c<r.n&&nc>=r.n){ui.newK=k;say(`${nc} of ${r.n} ${r.unit} · ${r.l} ticked`,1)}break}
 case "paw":{const i=+a.i+1;if(!r||r.kind!=="dogs"||!(i>=1&&i<=4))return st;const was=s.paws[k]||0,n=was===i?i-1:i;setPaws(date,r,n);if(n<was)say("dog outing unticked",1);break}
 case "moveto":{if(!r||!isDate(a.v)||a.v<=date)return st;if(!room(a.v,1)){say(`${lbl(a.v)} is full: ${EXTRA} extra rows at most`);break}move(date,a.v,r);ui.menu=null;ui.pickDay=0;say(`${r.l} moved to ${lbl(a.v)} · it shows there “from ${DAYN[s.wd]}”`,1);break}
 case "unmove":{let to=s.movedTo[k],from=date,key=k;if(!to)return st;unset(date,"moved",k);
  // a copy that was moved on again goes too, so the row never shows twice
  while(to){const ck=mvKey(from,key),t=(me.days||{})[to];touched.add(to);if(!t)break;const nx=(t.moved||{})[ck];
   for(const f of ["extra","ticks","cnt","lst","skip","moved"])if(t[f])delete t[f][ck];from=to;key=ck;to=nx}break}
 case "skip":if(!r)return st;map(MD(),"skip")[k]=1;ui.menu=null;say(`skipped for ${dn}`,1);break;
 case "unskip":if(!s.skip[k])return st;unset(date,"skip",k);break;
 case "type":if(!s.kinds.some(x=>x[0]===k))return st;MD().type=k;break;
 case "mood":case "energy":{const n=+k;if(!(n>=1&&n<=5))return st;if(s[a.a]===n)delete MD()[a.a];else MD()[a.a]=n;break}
 case "note":{const v=str(a.v,280);if(v)MD().note=v;else delete MD().note;break}
 case "wakeset":if(typeof a.v!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.v))return st;MD().wakeAt=a.v;break;
 case "walkset":if(!Number.isInteger(a.v)||a.v<0||a.v>600)return st;MD().walkMin=a.v;break;
 case "addrow":{const l=str(a.l,40).trim();if(!l)return st;if(!room(date,1)){say(`${dn} is full: ${EXTRA} extra rows at most`);break}map(MD(),"extra")[newKey()]={l,t:str(a.t,12).trim(),kind:"tick",...(okKey(a.st)?{st:a.st}:{})};
  ui.addOpen=0;ui.addDraft="";say(`added for ${dn}`,1);break}
 case "ydo":{const x=yx(),open=ydOpen(x);if(!open.length)return st;open.forEach(q=>setOn(yd,x,q));ui.ydOpen=0;say(k?`${open[0].l} done on ${lbl(yd)}`:"yesterday is filled in",1);break}
 case "ydc":{const x=yx(),open=ydOpen(x);if(!open.length)return st;if(!room(date,open.length)){say(`${dn} is full: ${EXTRA} extra rows at most`);break}open.forEach(q=>move(yd,date,q));ui.ydOpen=0;say(k?`${open[0].l} carried to ${dn}`:`${open.length} carried to ${dn}`,1);break}
 case "theme":{const cur=themeOf(P,pf()),v=themesOf(P).includes(a.v)?a.v:cur==="dark"?"light":"dark";if(v===cur)return st;map(me,"prefs").theme=v;break}
 // ui only
 case "lexp":ui.exp[k]=!ui.exp[k];break;
 case "menu":ui.menu=ui.menu===k?null:k;ui.pickDay=0;break;
 case "pickday":ui.pickDay=ui.pickDay?0:1;break;
 case "notes":ui.nopen=ui.nopen===k?null:k;break;
 case "add":ui.addOpen=1;break;
 case "addx":ui.addOpen=0;ui.addDraft="";break;
 case "adddraft":ui.addDraft=str(a.v,40);break;
 case "ydopen":ui.ydOpen=ui.ydOpen?0:1;break;
 case "go":Object.assign(ui,{view:k,rm:null,editing:null,ldraft:null,lgo:null,cydraft:null,cyerr:"",cyd:null,cym:null,pgm:null,pgi:null,strk:null,stv:null,stpk:null,sthp:0});break;
 case "habit":ui.habit=k;break;
 case "edit":ui.editing=ui.editing===k?null:k;ui.lerr="";break;
 case "lin":ui.lerr="";break;
 case "rmdev":ui.rm=k;break;
 case "rmx":ui.rm=null;break;
 case "restore":ui.restore=a.data;break;
 case "rstx":ui.restore=null;break;
 // focus timer: runs from an end time on this device, never synced
 case "focus":{if(!r)return st;const t=r.kind==="timed";ui.timer={k,d:date,l:r.l,phase:"focus",left:(t?r.min:flen())*60,...(t?{len:r.min,auto:1}:{})};run(ui.timer,true);break}
 case "tstart":if(!tm)return st;run(tm,true);break;
 case "tpause":if(!tm)return st;tm.left=remaining(tm,now);run(tm,false);break;
 case "treset":if(!tm)return st;tm.left=(tm.phase==="break"?blen():flen(tm))*60;run(tm,false);break;
 case "tskip":case "tagain":if(!tm)return st;Object.assign(tm,{phase:"focus",left:flen(tm)*60});run(tm,a.a==="tagain");break;
 case "tbreak":if(!tm)return st;Object.assign(tm,{phase:"break",left:blen()*60});run(tm,true);break;
 case "tlen":if(!tm)return st;tm.edit=!tm.edit;break;
 case "tinc":case "tdec":{if(!tm)return st;const d=a.a==="tinc"?1:-1;if(k==="f"&&tm.len)tm.len=clamp(tm.len+5*d,5,120);else if(k==="f")map(me,"prefs").flen=clamp(flen()+5*d,5,90);else map(me,"prefs").blen=clamp(blen()+d,1,30);
  if(!tm.run&&(tm.phase==="focus"||tm.phase==="break"))tm.left=(tm.phase==="break"?blen():flen(tm))*60;break}
 case "tclose":ui.timer=null;break;
 case "ttick":{if(!tm)return st;const {d,x,q}=tday();if(!q)return st;setOn(d,x,q);ui.newK=q.k;say(tm.l+" ticked",1);break}
 case "tdue":{if(!tm||!tm.run||remaining(tm,now)>0)return st;tm.left=0;run(tm,false);const {d,x,q}=tday();
  if(tm.phase==="focus"&&tm.auto&&q&&!isDone(x,q)&&!away(x,q)){setOn(d,x,q);ui.newK=q.k;say(`${tm.l} ticked · ${tm.len} minutes done`,1)}
  tm.phase=tm.phase==="break"?"bdone":"done";break}
 // edit plan
 case "esave":if(!dr)return st;dr.l=dr.l.trim()||"row";dr.t=dr.t.trim();if(dr.items)dr.items=dr.items.map(x=>x.trim()).filter(Boolean);ui.editing=null;ui.lerr="";break;
 case "up":case "down":{const ks=plan.map(q=>q.k),i=ks.indexOf(k),j=a.a==="up"?i-1:i+1;if(i<0||j<0||j>=ks.length)return st;[ks[i],ks[j]]=[ks[j],ks[i]];me.order=ks;break}
 case "rm":{if(!dr)return st;if((me.rows||{})[k])delete me.rows[k];else delete sh.rows[k];me.order=plan.map(q=>q.k).filter(x=>x!==k);if(ui.editing===k)ui.editing=null;say("deleted "+dr.l,1);break}
 case "etype":{if(!dr||!ROWKINDS.includes(a.v))return st;dr.kind=a.v;if(a.v==="list"&&!dr.items)dr.items=[];if(a.v==="count"&&!dr.n){dr.n=8;dr.unit=dr.unit||"times"}if(a.v==="timed"&&!dr.min)dr.min=20;break}
 case "egoal":if(!dr)return st;dr.goal=clamp((dr.goal||0)+sign(a.v),0,7);break;
 case "egn":if(!dr||!dr.n)return st;dr.n=clamp(dr.n+sign(a.v),1,30);break;
 case "emin":if(!dr||!dr.min)return st;dr.min=clamp(dr.min+5*sign(a.v),5,120);break;
 case "edays":if(!dr)return st;dr.days=a.v==="wd"?[0,1,2,3,4]:a.v==="we"?[5,6]:ALL.slice();break;
 case "eday":{const d=+a.v,days=dr&&(dr.days||ALL.slice());if(!dr||!ALL.includes(d))return st;if(days.includes(d)&&days.length===1){say("a row needs at least one day");break}
  dr.days=days.includes(d)?days.filter(x=>x!==d):[...days,d].sort();break}
 case "etypes":{if(!dr||!typesOf(P).some(x=>x[0]===a.v))return st;const t=dr.types||[];dr.types=t.includes(a.v)?t.filter(x=>x!==a.v):[...t,a.v];if(!dr.types.length)delete dr.types;break}
 case "eirm":if(!dr||!dr.items||!(+a.i in dr.items))return st;dr.items.splice(+a.i,1);break;
 case "eiadd":{const l=str(a.l,40).trim();if(!dr||!dr.items||!l||dr.items.length>=30)return st;dr.items.push(l);break}
 case "eitem":if(!dr||!dr.items||!(+a.i in dr.items))return st;dr.items[+a.i]=str(a.l,40);break;
 case "elrm":if(!dr||!dr.links||!(+a.i in dr.links))return st;dr.links.splice(+a.i,1);break;
 case "link":{if(!dr||!str(a.u,2000).trim())return st;const u=webUrl(a.u);
  if(!u)ui.lerr="That link can't be saved. Only web links (http:// or https://) work here.";else if((dr.links||[]).length>=5)ui.lerr="Up to 5 links on a row.";else{dr.links=[...(dr.links||[]),u];ui.lerr=""}break}
 case "eflag":if(!dr||a.v!=="streak")return st;dr.streak=dr.streak?0:1;break;
 case "eshare":{if(a.v==="1"&&(me.rows||{})[k]&&Object.keys(sh.rows||{}).length>=ROWS_SHARED){say(`${ROWS_SHARED} shared rows at most`);break}
  // a shared row gets a fresh key: the other person may have a row of their own under this one (starter keys such as walk).
  // The new key starts with the old one, so a wake or walk row keeps its extras (role)
  let nk=k;if(a.v==="1"&&(me.rows||{})[k]){nk=k.slice(0,19)+"-"+newKey().slice(1,5);map(sh,"rows")[nk]=me.rows[k];delete me.rows[k];
   for(const d of Object.values(me.days||{}))for(const f of ["ticks","cnt","lst","skip","moved"])if(d[f]&&Object.hasOwn(d[f],k)){d[f][nk]=d[f][k];delete d[f][k]}}
  else if(a.v==="0"&&(sh.rows||{})[k]){map(me,"rows")[k]=sh.rows[k];delete sh.rows[k];
   // what was done while it was shared comes along into my days (outings become a count)
   for(const [d,x] of Object.entries(sh.days||{})){const g=f=>(x[f]||{})[k],p=g("paws");
    for(const [f,y] of Object.entries({ticks:g("ticks")&&1,cnt:p?Object.keys(p).length:g("cnt"),lst:g("lst")}))if(y!=null)map(MD(d),f)[k]=structuredClone(y)}}
  else return st;
  me.order=plan.map(q=>q.k===k?nk:q.k);if(ui.editing===k)ui.editing=nk;break}
 case "ef":{const max=Object.hasOwn(FIELDS,a.f)&&FIELDS[a.f],v=str(a.v,max||0);if(!dr||!max||a.f==="l"&&!v.trim())return st;dr[a.f]=v;if(a.f==="t")delete dr.at;break}
 case "newrow":{if(Object.keys(me.rows||{}).length>=ROWS_ME){say(`${ROWS_ME} rows at most`);break}const key=newKey();map(me,"rows")[key]={l:"new row",t:"",kind:"tick",s:"",days:ALL.slice(),streak:0,goal:0,note:"",links:[],...(okKey(a.st)?{st:a.st}:{})};
  me.order=[...plan.map(q=>q.k),key];ui.editing=key;break}
 case "reset":{const S=P.starter||{},rs=structuredClone(S.rows||{});
  me.rows=rs;me.order=[...new Set([...(S.order||[]).filter(x=>rs[x]),...Object.keys(rs),...plan.filter(q=>q.shared).map(q=>q.k)])];ui.editing=null;say("plan reset to the starter plan",1);break}
 case "rstok":{const x=ui.restore;if(!x)return st;for(const f of Object.keys(me))if(!["v","rev"].includes(f))delete me[f];Object.assign(me,structuredClone(x.doc),{v:st.me.v,rev:st.me.rev});
  ui.restore=null;say("restored backup from "+x.when,1);break}
 // finished log
 case "lyear":ui.ly=clamp(y+sign(a.v),LYMIN,+today.slice(0,4)+1);Object.assign(ui,{ldraft:null,lgo:null,lgerr:""});break;
 case "lfilt":if(!["all",...LK].includes(k))return st;ui.lf=k;break;
 case "ladd":ui.ldraft={t:"",k:ui.lf==="project"?"project":"book",d:today,r:0,n:""};ui.lgerr="";break;
 case "ledit":{const e=(me.log||{})[k];if(!e)return st;ui.ldraft={id:k,t:e.title,k:e.type,d:e.date,r:e.rating||0,n:e.note||""};ui.lgerr="";break}
 case "lx":ui.ldraft=null;ui.lgerr="";break;
 case "ltype":if(!ui.ldraft||!LK.includes(a.v))return st;ui.ldraft.k=a.v;break;
 case "lrate":{const n=+a.v;if(!ui.ldraft||!(n>=1&&n<=5))return st;ui.ldraft.r=ui.ldraft.r===n?0:n;break}
 case "ldin":if(!ui.ldraft||!["t","d","n"].includes(a.f))return st;ui.ldraft[a.f]=str(a.v,a.f==="n"?200:80);ui.lgerr="";break;
 case "lsave":{const d0=ui.ldraft;if(!d0)return st;const t=str(a.t??d0.t,80).trim(),d=a.d??d0.d,n=str(a.n??d0.n,200).trim();
  ui.lgerr=!t?"Give it a title.":!isDate(d)||d<LYMIN+"-01-01"||d>today?"Pick the day you finished it, up to today.":"";
  if(ui.lgerr){Object.assign(d0,{t:str(a.t??d0.t,80),d:str(d,10),n:str(a.n??d0.n,200)});break}
  const id=d0.id&&(me.log||{})[d0.id]?d0.id:newKey(),old=id===d0.id,type=LK.includes(d0.k)?d0.k:"book",ey=+d.slice(0,4),w0=won(L,ey,type);
  map(me,"log")[id]={title:t,type,date:d,rating:int(d0.r,0,5,0),note:n};const L2=logView(me);Object.assign(ui,{ldraft:null,lgerr:"",ly:ey});
  if(!w0&&won(L2,ey,type)){ui.lwin=type;say(`${nOf(lcnt(L2,ey,type),type)} in ${ey} · goal reached!`,1)}else say((old?"saved ":"added ")+t,1);break}
 case "ldel":{const e=(me.log||{})[k];if(!e)return st;delete me.log[k];ui.ldraft=null;say("deleted "+e.title,1);break}
 case "lgo":ui.lgo=ui.lgo===k?null:k;break;
 case "lgset":{if(!LK.includes(k))return st;const g=Math.min(99,Math.max(LGD[k],lcnt(L,y,k)+1));map(map(me,"logGoals"),y)[k]=g;ui.lgo=k;say(`goal set: ${nOf(g,k)} in ${y}`,1);break}
 case "lgstep":{const g=lgoal(L,y,k);if(!LK.includes(k)||!g)return st;const w0=won(L,y,k);me.logGoals[y][k]=clamp(g+sign(a.v),1,99);const L2=logView(me);
  if(!w0&&won(L2,y,k)){ui.lwin=k;say(`${nOf(lcnt(L2,y,k),k)} in ${y} · goal reached!`,1)}break}
 case "lgclr":{if(!LK.includes(k)||!lgoal(L,y,k))return st;delete me.logGoals[y][k];if(!Object.keys(me.logGoals[y]).length)delete me.logGoals[y];ui.lgo=null;say(`no ${LT[k][0]} goal for ${y}`,1);break}
 // sticker game (feature "stickers"): the month pages and the sticker of a row
 case "stfilter":ui.stf=k;ui.stv=null;break;
 case "sthelp":ui.sthp=ui.sthp?0:1;break;
 case "stbuy":{const x=catalog(P).by.get(a.v),al=me.album||{};if(!x||x.rule[0]!=="star"||(al.got||{})[x.id]||wallet(P,statsOf(st.me,st.shared,P,today),al).stars<PRICE)return st;map(map(me,"album"),"got")[x.id]=today;say(`${x.name} is yours`,1);break}
 case "stpack":{if(ui.stpk&&a.v==="x"){ui.stpk=null;break}const al=me.album||{},q=catalog(P).list.filter(x=>x.rule[0]==="pack"&&!(al.got||{})[x.id]);if(!wallet(P,statsOf(st.me,st.shared,P,today),al).packs)return st;
  ui.stpk=[];while(ui.stpk.length<PACK&&q.length){const [x]=q.splice(Math.floor(Math.random()*q.length),1);map(map(me,"album"),"got")[x.id]=today;ui.stpk.push(x.id)}if(!me.album.start)me.album.start=today;break}
 case "stlooks":ui.stv=ui.stv===k?null:k;break;
 case "stlook":{const x=catalog(P).by.get(a.v);if(!x||x.set!=="mine"||!isOpen(x,statsOf(st.me,st.shared,P,today),me.album))return st;const u=map(map(me,"album"),"use");if(x.base)u[x.base.id]=x.fin;else delete u[x.id];break}
 case "strows":ui.strk=ui.strk===k?null:k;break;
 case "stset":{const x=a.v&&catalog(P).by.get(a.v);if(!dr||a.v&&!(x&&isOpen(x,statsOf(st.me,st.shared,P,today),me.album)))return st;if(x)dr.st=(x.base||x).id;else delete dr.st;ui.strk=null;break}
 case "pgmonth":{const m=(ui.pgm||today).slice(0,7)+"-01",v=sign(a.v)>0?addDays(m,32):addDays(m,-1);if(v.slice(0,7)>today.slice(0,7))return st;ui.pgm=v.slice(0,7)+"-01";ui.pgi=null;break}
 case "pgsel":ui.pgi=a.i==null||ui.pgi===a.i&&a.v!=="1"?null:a.i;break;
 case "pgadd":case "pgmove":case "pgset":{const pm=(ui.pgm||today).slice(0,7),g=map(map(map(me,"album"),"pages"),pm),top=Object.values(g).reduce((n,q)=>Math.max(n,q.o||0),0);
  if(a.a==="pgadd"){const x=catalog(P).by.get(a.v),n=Object.keys(g).length;if(!x||!isOpen(x,statsOf(st.me,st.shared,P,today),me.album))return st;if(n>=40){say("this page is full: 40 stickers at most");break}
   const id=newKey();g[id]={s:x.id,x:200+n*173%600,y:220+n*97%560,r:n*37%24-12,z:100,o:Math.min(9999,top+1)};ui.pgi=id;break}
  const q=g[a.i??ui.pgi];if(!q)return st;
  if(a.a==="pgmove"){if(![a.x,a.y].every(Number.isFinite))return st;q.x=clamp(Math.round(a.x),0,1000);q.y=clamp(Math.round(a.y),0,1000);break}
  const r=q.r||0,z=q.z||100;if(a.v==="del"){delete g[a.i??ui.pgi];ui.pgi=null;say("sticker taken off",1)}else if(a.v==="front")q.o=Math.min(9999,top+1);
  else if(a.v==="look"){const x=catalog(P).by.get(q.s),L=((x&&(x.base||x).looks)||[]).filter(y=>isOpen(y,statsOf(st.me,st.shared,P,today),me.album));if(L.length<2)return st;q.s=L[(L.indexOf(x)+1)%L.length].id}
  else if(a.v==="big")q.z=clamp(Math.round(z*1.2),40,260);else if(a.v==="small")q.z=clamp(Math.round(z/1.2),40,260);else if(a.v==="left"||a.v==="right"){const w=r+(a.v==="left"?-15:15);q.r=w>180?w-360:w<-180?w+360:w}else return st;break}
 // period tracker (feature "cycle")
 case "cystart":{const d=a.v||today,p=map(map(me,"cycle"),"p"),err=cycleErr(p,null,{s:d},today);if(err){say(err);break}p[d]={};ui.cydraft=null;say(`period started ${d===today?"today":lbl(d)}`,1);break}
 case "cyend":{const d=a.v||today,p=map(map(me,"cycle"),"p"),s0=Object.keys(p).filter(x=>x<=d).sort().pop();if(!s0)return st;const err=cycleErr(p,s0,{s:s0,e:d},today);if(err){say(err);break}p[s0]={e:d};say(`last day saved: ${d===today?"today":lbl(d)}`,1);break}
 case "cyform":{const q=k&&((me.cycle||{}).p||{})[k];if(k&&!q)return st;ui.cydraft={id:k||null,rows:q?[{s:k,e:q.e||""}]:[...Array(a.v==="3"?3:1)].map(()=>({s:"",e:"",n:""}))};ui.cyerr="";break}
 case "cyx":ui.cydraft=null;ui.cyerr="";break;
 case "cyin":{const q=ui.cydraft&&ui.cydraft.rows[+a.i];if(!q||!["s","e","n"].includes(a.f))return st;q[a.f]=str(a.v,10);ui.cyerr="";break}
 case "cysave":{const d0=ui.cydraft;if(!d0)return st;const p={...((me.cycle||{}).p||{})},L=d0.rows.map((q,i)=>({s:str(a["s"+i]??q.s,10),e:str(a["e"+i]??q.e,10),n:str(a["n"+i]??q.n,10)}));d0.rows=L;ui.cyerr="";
  if(d0.id)delete p[d0.id];// the first form asks how many days it lasted, which is easier to remember than the last day; one still running has none yet
  const full=L.filter(q=>q.s||q.e||q.n).map(q=>{const n=+q.n;if(!q.n||!isDate(q.s))return q;if(!Number.isInteger(n)||n<1||n>CYMAX)return {s:q.s,e:"",bad:1};const e=addDays(q.s,n-1);return {s:q.s,e:e>today?"":e}});if(!full.length)ui.cyerr="Pick at least one first day, or cancel to start from this month.";
  for(const q of full){if(ui.cyerr)break;ui.cyerr=q.bad?"Days it lasted: a number from 1 to 15.":cycleErr(p,null,q,today);if(!ui.cyerr)p[q.s]=q.e?{e:q.e}:{}}
  if(ui.cyerr)break;map(me,"cycle").p=p;ui.cydraft=null;ui.cyd=null;say(full.length>1?`${full.length} periods saved`:"period saved",1);break}
 case "cydel":{const p=(me.cycle||{}).p||{};if(!p[k])return st;delete p[k];ui.cydraft=null;say("period deleted",1);break}
 case "cypause":if((me.cycle||{}).pause)delete me.cycle.pause;else map(me,"cycle").pause=1;break;
 case "cymonth":{const m=(ui.cym||today).slice(0,7)+"-01",v=sign(a.v)>0?addDays(m,32):addDays(m,-1);ui.cym=v.slice(0,7)+"-01";ui.cyd=null;break}
 case "cyday":if(!isDate(a.v))return st;ui.cyd=ui.cyd===a.v?null:a.v;break;
 default:return st}
 sums(me,sh,P,today,touched);
 // sticker game: count what the ticked rows wear, write down new looks, and say what this action brought
 if(hasStickers(P)&&touched.size){const was=statsOf(st.me,st.shared,P,today),L=catalog(P),al=map(me,"album"),got=()=>al.got||{};if(!al.start)al.start=today;
  for(const d of touched){if(d<al.start||d>today)continue;const x=dayOf(st.me,st.shared||{},P,d),y=dayOf(me,sh,P,d),worn=wornOf(P,[...x.plan,...x.extra],was,st.me.album);
   for(const r of rows(y)){const b=L.by.get(worn[r.k]),n=isDone(y,r)-isDone(x,r);if(b&&b.looks&&n)map(al,"wear")[b.id]=Math.max(0,wornCount(b,al)+n)}}
  const now1=statsOf(me,sh,P,today),fresh=L.list.filter(x=>isStreak(x)?x.rule[1]>was.streak&&x.rule[1]<=now1.streak:x.rule[0]==="wear"&&!got()[x.id]&&isEarned(x,now1,al));
  for(const x of fresh)if(!isStreak(x))map(al,"got")[x.id]=today;
  const n=now1.stars-was.stars,m=[n>0&&(n>1?`+${n} stars`:"+1 star"),now1.packs>was.packs&&"a sticker pack is waiting",fresh.length&&(fresh.length>1?`${fresh.length} new stickers!`:`new: ${fresh[0].name}!`)].filter(Boolean).join(" · ");
  if(m)ui.toast=ui.toast&&ui.toast!==st.ui.toast&&!ui.toast.at?{...ui.toast,m:ui.toast.m+" · "+m}:{m,undo:false}}
 if(undo)ui.undo={me:diff(me,st.me),shared:diff(sh,st.shared||{}),fme:diff(st.me,me),fsh:diff(st.shared||{},sh)};
 return {...st,me,shared:sh,ui}}
