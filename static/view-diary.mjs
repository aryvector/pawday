// pawday view "diary": the sticker diary with two kawaii cockapoos. Every character is original.
// Lifted from the approved design sample by script, bound to the s of core.mjs. The interface is at the top of app.mjs.
import {esc, safeUrl, linkLabel, hhmm, rows, counted, isDone, away, cnt, prog, left, LI, dayLbl, dayIso, yearStats,
  ALL, DAYN, LK, LT, lyear, lcnt, lgoal, won, nOf, role, tOf, dayName, round1 as f, mmss, MON, MH, mIso, timerLen as flen, daysTxt, spanTxt, lvl, addDays, weekday, lbl} from "./core.mjs";
import {catalog, isEarned, isOpen, isStreak, LOOKS, lookOf, PACK, PRICE, ruleTxt, WEEK, wornCount} from "./album.mjs";
import {predict, periodsOf, trackRecord, notesOf} from "./cycle.mjs";

/* ---------------- drawing helpers ---------------- */
// scalloped ellipse: n curls around (cx,cy); b = how far each curl bulges; rot in degrees
function sc(cx,cy,rx,ry,n,b,rot=0){const r=rot*Math.PI/180,P=(a,k)=>{const x=rx*k*Math.cos(a),y=ry*k*Math.sin(a);return f(cx+x*Math.cos(r)-y*Math.sin(r))+" "+f(cy+x*Math.sin(r)+y*Math.cos(r))};
 let d="M"+P(0,1);for(let i=1;i<=n;i++){const a=i*2*Math.PI/n;d+="Q"+P(a-Math.PI/n,1+b)+" "+P(a,1)}return d+"Z"}
const rr=(x,y,w,h,r)=>`M${x+r} ${y}h${w-2*r}a${r} ${r} 0 0 1 ${r} ${r}v${h-2*r}a${r} ${r} 0 0 1 -${r} ${r}h-${w-2*r}a${r} ${r} 0 0 1 -${r} -${r}v-${h-2*r}a${r} ${r} 0 0 1 ${r} -${r}z`;
const el=(cx,cy,rx,ry)=>`M${f(cx-rx)} ${f(cy)}a${rx} ${ry} 0 1 0 ${f(2*rx)} 0a${rx} ${ry} 0 1 0 ${f(-2*rx)} 0z`;

/* ---------------- the dogs: two original kawaii cockapoos ---------------- */
const COAT={
 brown:{fur:"#c98b58",shade:"#a66d40",ear:"#935a33",muz:"#f2d0aa",line:"#5b3523",col:"#5fcfae",big:1},
 cream:{fur:"#fffaf1",shade:"#ead9c3",ear:"#f0d8bb",muz:"#ffffff",line:"#7d5c4b",col:"#ff8fb1"}};
const EYE="#2a1a15";
// outline pass then fill pass, so overlapping curls share one outer line
function two(S,L,W){return `<g fill="${L}" stroke="${L}" stroke-width="${W}" stroke-linejoin="round">${S.map(([d,,k])=>`<path${k?` class="${k}"`:""} d="${d}"/>`).join("")}</g>${S.map(([d,c,k])=>`<path${k?` class="${k}"`:""} d="${d}" fill="${c}"/>`).join("")}`}
const HAT=(x,y,r)=>`<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-11 0L0-26L11 0Q0 4-11 0z" fill="#ffd36b" stroke="#5b3523" stroke-width="2" stroke-linejoin="round"/><path d="M-7-8L4-17M-4 0L7-9" stroke="#ff8fb1" stroke-width="3" stroke-linecap="round"/><circle cy="-27" r="4" fill="#ff8fb1" stroke="#5b3523" stroke-width="1.6"/></g>`;
function dogSide(c,o={}){const L=c.line;
 const S=[[c.big?sc(20,37,8.5,20,8,.3,-38):sc(28,47,5.5,7.5,5,.4,-30),c.fur,"tl"],[rr(40,62,11,29,5.5),c.shade,"lgB"],[rr(70,62,11,29,5.5),c.shade,"lgA"],
  [sc(54,60,31,19,13,.2),c.fur],[rr(28,64,12,28,6),c.fur,"lgA"],[rr(79,64,12,28,6),c.fur,"lgB"],
  [sc(87,38,24,22,12,.16),c.fur],[el(102,45,11,8.5),c.muz]];
 return `<g class="bd">${two(S,L,5.4)}
 <path d="M40 57q3-4 6 0M54 52q3-4 6 0M46 67q3-4 6 0M60 64q3-4 6 0M82 24q3-4 6 0" fill="none" stroke="${c.shade}" stroke-width="1.8" stroke-linecap="round"/>
 <path d="M68 52Q77 63 93 59" fill="none" stroke="${L}" stroke-width="8" stroke-linecap="round"/><path d="M68 52Q77 63 93 59" fill="none" stroke="${c.col}" stroke-width="5" stroke-linecap="round"/><circle cx="81" cy="63" r="3.4" fill="#ffd86b" stroke="${L}" stroke-width="1.3"/>
 <path d="${sc(73,45,8.5,16,7,.3,12)}" fill="${c.ear}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/>
 <path d="M70 38q3 3 0 6M75 47q3 3 0 6" fill="none" stroke="${c.shade}" stroke-width="1.5" stroke-linecap="round"/>
 <ellipse cx="110" cy="41" rx="4.4" ry="3.4" fill="#3b2420"/><ellipse cx="108.7" cy="39.8" rx="1.4" ry=".8" fill="#fff" opacity=".75"/>
 <circle cx="94" cy="33" r="3.7" fill="${EYE}"/><circle cx="95.4" cy="31.6" r="1.35" fill="#fff"/>
 <path d="M101.6 49.4q2.3 2.6 4.6 0q2.3 2.6 4.6 0" fill="none" stroke="${L}" stroke-width="1.7" stroke-linecap="round"/>
 <ellipse cx="90" cy="45.5" rx="5.2" ry="3.1" fill="#ff8fb1" opacity=".6"/>${o.hat?HAT(86,18,14):""}</g>`}
function dogFront(c,o={}){const L=c.line;
 const S=[[c.big?sc(80,70,7.5,16,8,.3,35):sc(77,87,5,6.5,5,.4,40),c.fur,"tl"],[sc(50,77,25,21,12,.18),c.fur],[el(39,95,8.5,6),c.fur],[el(61,95,8.5,6),c.fur],[sc(50,42,28,25,13,.14),c.fur]];
 const ear=(x,r)=>`<path d="${sc(x,50,9,18,7,.3,r)}" fill="${c.ear}" stroke="${L}" stroke-width="2.2" stroke-linejoin="round"/>`;
 return `<g class="bd">${two(S,L,5.4)}
 <path d="M36 86q3-4 6 0M56 80q3-4 6 0M45 22q3-4 6 0" fill="none" stroke="${c.shade}" stroke-width="1.8" stroke-linecap="round"/>
 <path d="M37 98v-4M41 98v-4M59 98v-4M63 98v-4" stroke="${c.shade}" stroke-width="1.6" stroke-linecap="round"/>
 ${ear(22,10)}${ear(78,-10)}
 <path d="M33 65Q50 73 67 65" fill="none" stroke="${L}" stroke-width="8" stroke-linecap="round"/><path d="M33 65Q50 73 67 65" fill="none" stroke="${c.col}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="73" r="3.6" fill="#ffd86b" stroke="${L}" stroke-width="1.3"/>
 <ellipse cx="50" cy="54" rx="12" ry="9" fill="${c.muz}"/>
 <ellipse cx="50" cy="49.5" rx="4.7" ry="3.6" fill="#3b2420"/><ellipse cx="48.6" cy="48.3" rx="1.5" ry=".8" fill="#fff" opacity=".75"/>
 <circle cx="38" cy="41" r="3.9" fill="${EYE}"/><circle cx="39.4" cy="39.6" r="1.4" fill="#fff"/><circle cx="62" cy="41" r="3.9" fill="${EYE}"/><circle cx="63.4" cy="39.6" r="1.4" fill="#fff"/>
 <path d="M44.5 55.6q2.75 3 5.5 0q2.75 3 5.5 0" fill="none" stroke="${L}" stroke-width="1.7" stroke-linecap="round"/>
 <ellipse cx="31" cy="51" rx="5.5" ry="3.3" fill="#ff8fb1" opacity=".6"/><ellipse cx="69" cy="51" rx="5.5" ry="3.3" fill="#ff8fb1" opacity=".6"/>${o.hat?HAT(50,19,8):""}</g>`}
const frontDog=(coat,o)=>`<svg class="dog front" viewBox="-2 -22 104 124" aria-hidden="true" overflow="visible">${dogFront(COAT[coat],o||{})}</svg>`;
const HEART="M0 6C-5 3-8 0-7.5-3.5-7-6.5-3.5-7.5 0-4.5 3.5-7.5 7-6.5 7.5-3.5 8 0 5 3 0 6z";
// a walking pair: brown dog in front, cream dog behind; the group's origin is the brown dog's feet
function pups(s,pos,p,o={}){const w=o.w||72,h=w*108/124,a=pos(s.lastP==null?p:s.lastP),b=pos(p),T=q=>`translate(${f(q.x)}px,${f(q.y)}px) scale(${f(q.s||1)})`;
 const moved=a.x!==b.x||a.y!==b.y,hat=p>=100;
 return `<g class="pups${s.bump?" hop":""}" style="transform:${T(a)}" data-to="${T(b)}" data-moved="${moved?1:""}">
 <svg class="dog d1" x="${f(-w*.43-w*.86)}" y="${f(-h*.95)}" width="${f(w*.94)}" height="${f(h*.94)}" viewBox="0 -14 124 108" overflow="visible">${dogSide(COAT.cream,{hat})}</svg>
 <svg class="dog d0" x="${f(-w*.43)}" y="${f(-h*.97)}" width="${w}" height="${f(h)}" viewBox="0 -14 124 108" overflow="visible">${dogSide(COAT.brown,{hat})}</svg>
 ${s.bump?`<g class="pop" fill="#ff6f9c"><path d="${HEART}" transform="translate(${f(w*.3)} ${f(-h*1.05)}) scale(1.2)"/><path d="${HEART}" transform="translate(${f(-w*.62)} ${f(-h*1.02)})"/></g>`:""}</g>`}

/* ---------------- original kawaii stickers ---------------- */
const INK="#3b2430";
function face(x,y,k=1,sleepy){const e=sleepy?`<path d="M${f(x-4.6*k)} ${f(y-.4*k)}q${f(1.6*k)} ${f(1.5*k)} ${f(3.2*k)} 0M${f(x+1.4*k)} ${f(y-.4*k)}q${f(1.6*k)} ${f(1.5*k)} ${f(3.2*k)} 0" fill="none" stroke="${INK}" stroke-width="${f(1.1*k)}" stroke-linecap="round"/>`
 :`<circle cx="${f(x-3.2*k)}" cy="${f(y)}" r="${f(1.35*k)}" fill="${INK}"/><circle cx="${f(x+3.2*k)}" cy="${f(y)}" r="${f(1.35*k)}" fill="${INK}"/>`;
 return e+`<path d="M${f(x-1.3*k)} ${f(y+1.7*k)}q${f(1.3*k)} ${f(1.4*k)} ${f(2.6*k)} 0" fill="none" stroke="${INK}" stroke-width="${f(1*k)}" stroke-linecap="round"/><ellipse cx="${f(x-5.6*k)}" cy="${f(y+1.9*k)}" rx="${f(1.9*k)}" ry="${f(1.15*k)}" fill="#ff6f9c" opacity=".5"/><ellipse cx="${f(x+5.6*k)}" cy="${f(y+1.9*k)}" rx="${f(1.9*k)}" ry="${f(1.15*k)}" fill="#ff6f9c" opacity=".5"/>`}
const starPath=(R,r)=>{let d="";for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r:R;d+=(i?"L":"M")+f(q*Math.cos(a))+" "+f(q*Math.sin(a))}return d+"Z"};
const CH={
 sun:`<g fill="#ffc94d">${[...Array(8)].map((_,i)=>`<circle cx="${f(14.5*Math.cos(i*Math.PI/4))}" cy="${f(14.5*Math.sin(i*Math.PI/4))}" r="3.8"/>`).join("")}</g><circle r="12" fill="#ffe27a" stroke="#f2b632" stroke-width="1.4"/>${face(0,1,1.1)}`,
 bone:`<g fill="#d8b384" stroke="#d8b384" stroke-width="3"><circle cx="-11" cy="-4" r="5"/><circle cx="-11" cy="4" r="5"/><circle cx="11" cy="-4" r="5"/><circle cx="11" cy="4" r="5"/><rect x="-11" y="-5.5" width="22" height="11"/></g><g fill="#fff2da"><circle cx="-11" cy="-4" r="5"/><circle cx="-11" cy="4" r="5"/><circle cx="11" cy="-4" r="5"/><circle cx="11" cy="4" r="5"/><rect x="-11" y="-5.5" width="22" height="11"/></g>${face(0,-.5,.9)}`,
 straw:`<path d="M0 15C-9 11-13 3-12-3c1-5 7-6 12-4.5C5-9 11-8 12-3c1 6-3 14-12 18z" fill="#ff7d9c" stroke="#e0567c" stroke-width="1.3"/><g fill="#fff3b0"><ellipse cx="-7" cy="5" rx=".9" ry="1.3"/><ellipse cx="7" cy="5" rx=".9" ry="1.3"/><ellipse cx="0" cy="10" rx=".9" ry="1.3"/><ellipse cx="-4" cy="-3" rx=".9" ry="1.3"/><ellipse cx="5" cy="-3" rx=".9" ry="1.3"/></g><path d="M-8-9l4 1.5L0-13l4 5.5L8-9l-2 4.5h-12z" fill="#7ccf8e" stroke="#4fae68" stroke-width="1" stroke-linejoin="round"/>${face(0,2.5,.95)}`,
 star:`<path d="${starPath(15,7.2)}" fill="#ffd84d" stroke="#f2b632" stroke-width="2.6" stroke-linejoin="round"/>${face(0,1.5,.95)}`,
 moon:`<path d="M4-14A14 14 0 1 0 13 8 11 11 0 0 1 4-14z" fill="#ffe9a3" stroke="#e5c35e" stroke-width="1.4"/>${face(-3,1,.9,true)}`,
 heart:`<path d="M0 13C-9 7-14 2-13-4-12-9-6-10-2-7L0-5 2-7C6-10 12-9 13-4 14 2 9 7 0 13z" fill="#ff8fb1" stroke="#e8628d" stroke-width="1.3"/>${face(0,0,1)}`,
 cloud:`<path d="${sc(0,2,13,8.5,7,.38)}" fill="#ffffff" stroke="#b6d6ec" stroke-width="1.4"/>${face(0,3,.95)}`,
 rosette:`<path d="M-8 10L-13 28-6 24-2 30 0 12zM8 10L13 28 6 24 2 30 0 12z" fill="#ff8fb1" stroke="#e8628d" stroke-width="1.2" stroke-linejoin="round"/><path d="${sc(0,0,19,19,14,.18)}" fill="#ffd84d" stroke="#f0ad2e" stroke-width="1.6"/><circle r="13" fill="#fff4c2"/>${face(0,1,1.25)}`};
// Stickers: the drawn originals (CH), or the person's own pictures (s.stickers, served by the API to that person only).
// With own pictures, only those are used. A picture is never changed: its round frame crops and zooms it by CSS.
let PRIV=[]; // [{id:"p0", src, c:[x%, y%, zoom]}], from s.stickers on every render
const stk=id=>CH[id]?{id,svg:CH[id]}:PRIV.find(x=>x.id===id)||{id};
const YS_FRAME=`<path d="${sc(0,0,30,30,12,.12)}" fill="#fff" stroke="#b99fb5" stroke-width="1.8" stroke-dasharray="4 4"/><path d="${sc(0,0,24,24,12,.12)}" fill="url(#ysP)"/><text y="-1" text-anchor="middle">your</text><text y="12" text-anchor="middle">sticker</text>`;
const art=id=>{const s=stk(id);return s.svg?`<g filter="url(#dc)">${s.svg}</g>`:YS_FRAME};
const sticker=(k,cls="st")=>`<svg class="${cls}" viewBox="-21 -21 42 42" aria-hidden="true" overflow="visible">${art(k)}</svg>`;
const sparkle=(x,y,r,c)=>`<path d="M${x} ${y-r}C${x+r*.15} ${y-r*.15} ${x+r*.15} ${y-r*.15} ${x+r} ${y} ${x+r*.15} ${y+r*.15} ${x+r*.15} ${y+r*.15} ${x} ${y+r} ${x-r*.15} ${y+r*.15} ${x-r*.15} ${y+r*.15} ${x-r} ${y} ${x-r*.15} ${y-r*.15} ${x-r*.15} ${y-r*.15} ${x} ${y-r}z" fill="${c}"/>`;

/* ---------------- icons ---------------- */
const PAW='<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><circle cx="6" cy="10" r="2.2"/><circle cx="10" cy="6.5" r="2.2"/><circle cx="14" cy="6.5" r="2.2"/><circle cx="18" cy="10" r="2.2"/></svg>';
const I={chevL:'<path d="M15 5l-7 7 7 7"/>',chevR:'<path d="M9 5l7 7-7 7"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 down:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',up:'<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>'};
const ic=(n,c="ic")=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
/* 14-day wake chart, one shape per direction */
function wakeChart(s){const WAKE=s.WAKE,G=s.wakeGoal==null?450:s.wakeGoal,base=108,X=i=>14+i*18.6,H=v=>Math.min(92,Math.max(8,(600-v)/150*80)),gy=base-H(G);
 let g="";
 WAKE.forEach((v,i)=>{const x=X(i);if(v==null){g+=`<text x="${f(x)}" y="${base-4}" text-anchor="middle">–</text>`;return}const h=H(v),y=base-h,ok=v<=G;
  g+=`<rect x="${f(x-7)}" y="${f(y)}" width="14" height="${f(h)}" fill="url(#${ok?"wtp":"wtl"})" transform="rotate(${i%2?1.5:-1.5} ${f(x)} ${base})" opacity=".95"/>`});
 if(s.wakeGoal!=null)g+=`<path class="gl" d="M4 ${f(gy)}H316"/><text x="316" y="${f(gy-5)}" text-anchor="end">goal ${hhmm(G)}</text>`;g+=`<text x="4" y="124">${dayLbl(s,-13)}</text><text x="316" y="124" text-anchor="end">${s.isToday?"today":dayLbl(s,0)}</text>`;
 return `<svg viewBox="0 0 320 128" role="img" aria-label="Wake time for the last 14 days; taller is earlier${s.wakeGoal==null?"":`; ${WAKE.filter(v=>v!=null&&v<=G).length} of ${WAKE.filter(v=>v!=null).length} on time`}">${g}</svg>`}
/* ---------------- 1 · sticker diary ---------------- */
function d1Scene(s,p,nw){const W=nw?165:122,A=Math.max(176,1.3*W),X0=20,X1=580,T=x=>178-16*Math.sin((x-X0)/(X1-X0)*Math.PI*2),DX=q=>A+(516-A)*q/100;
 const line=(a,b)=>{let d="";for(let x=a;x<=b+.01;x+=6)d+=(d?"L":"M")+f(x)+" "+f(T(x));return d||`M${a} ${f(T(a))}`};
 let g=`<g opacity=".9">${sparkle(118,30,8,"#ffd84d")}${sparkle(480,22,6,"#b9a4ff")}${sparkle(300,230,7,"#9fe3c6")}${sparkle(214,96,5,"#ff8fb1")}</g>
 <path d="M92 112q4-9 13-4 6-7 13 0 9-1 7 8H92z" fill="none" stroke="var(--mut)" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1 4"/>
 <path class="tape" d="${line(X0,X1)}"/><path class="tape on" d="${line(X0,DX(p))}"/>`;
 [[25,"straw",-10,40],[50,"star",8,30],[75,"cloud",-6,44]].forEach(([m,c,rot,y])=>{const x=170+m*3.3,got=p>=m;
  g+=`<g transform="translate(${f(x)} ${y}) rotate(${rot})">${got?`<g transform="scale(1.3)" filter="url(#dc)">${CH[c]}</g>`:`<circle r="19" class="spot"/><text y="5" text-anchor="middle" class="mut" style="font-size:14px">${m}%</text>`}</g>`});
 g+=`<g transform="translate(44 48) scale(1.35)" filter="url(#dc)">${CH.sun}</g><g transform="translate(556 50) scale(1.35) rotate(-8)" filter="url(#dc)">${CH.moon}</g>
 <text x="${X0}" y="${f(T(X0)+38)}">${tOf(s,"wake")?"wake "+esc(tOf(s,"wake")):""}</text><text x="${X1}" y="${f(T(X1)+38)}" text-anchor="end">${tOf(s,"bed")?"bed "+esc(tOf(s,"bed")):""}</text>`;
 if(p>=100)g+=`<g class="win" transform="translate(150 92)"><g transform="scale(1.8)" filter="url(#dc)">${CH.rosette}</g></g><text x="150" y="30" text-anchor="middle" style="font-size:24px">all done!</text><g fill="#ff8fb1">${[[92,70],[208,66],[96,128],[214,124]].map(([x,y])=>`<path d="${HEART}" transform="translate(${x} ${y})"/>`).join("")}</g>`;
 g+=pups(s,q=>({x:DX(q),y:T(DX(q))+8}),p,{w:W});
 return `<svg viewBox="0 0 600 240" role="img" aria-label="Sticker map of the day: the two dogs are ${p}% of the way along the tape from wake-up to bed">${g}</svg>`}
const D1={logo:`<svg viewBox="-21 -21 42 42" aria-hidden="true"><g filter="url(#dc)">${CH.heart}</g></svg>`,
 h:t=>`<h4 class="sh tp${{"streaks and goals":" m","wake time":" y","this week":" v","week summary":" y"}[t]||(/^[A-Z][a-z]+ \d{4}$/.test(t)?" m":"")}">${t}</h4>`,
 tok:(on,i)=>on?`<svg viewBox="-16 -16 32 32"><g transform="rotate(${(i*29)%30-15})"><path d="M0 11C-8 6-12 2-11-3-10-8-5-9-2-6L0-4 2-6C5-9 10-8 11-3 12 2 8 6 0 11z" fill="#ff8fb1" stroke="#fff" stroke-width="3" paint-order="stroke"/></g></svg>`:`<svg viewBox="-16 -16 32 32"><circle r="10" class="e"/></svg>`,
 wake:s=>wakeChart(s),
 mk:(lv,i)=>lv==="f"?`<svg viewBox="-16 -16 32 32" aria-hidden="true"><path d="M0 12C-9 6-13 2-12-4-11-9-5-10-2-7L0-5 2-7C5-10 11-9 12-4 13 2 9 6 0 12z" class="mkh" transform="rotate(${(i*23)%24-12})"/></svg>`:lv==="h"?`<svg viewBox="-16 -16 32 32" aria-hidden="true"><path d="M0 12C-9 6-13 2-12-4-11-9-5-10-2-7L0-5V12z" class="mkh"/></svg>`:"",
 legend:`<p class="legend"><span><svg viewBox="-16 -16 32 32"><path d="M0 12C-9 6-13 2-12-4-11-9-5-10-2-7L0-5 2-7C5-10 11-9 12-4 13 2 9 6 0 12z" class="mkh"/></svg>60% or more</span><span><svg viewBox="-16 -16 32 32"><path d="M0 12C-9 6-13 2-12-4-11-9-5-10-2-7L0-5V12z" class="mkh"/></svg>some</span><span>blank: none</span></p>`};
Object.assign(I,{timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2M9.5 3h5M18.5 6.5l1.5-1.5"/>',play:'<path d="M8 5.5v13l10.5-6.5z"/>',pause:'<path d="M8.5 5.5v13M15.5 5.5v13"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',pen:'<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',trash:'<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
 reset:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v3.5H8"/>',chevU:'<path d="M5 15l7-7 7 7"/>',chevD:'<path d="M5 9l7 7 7-7"/>',
 phone:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',laptop:'<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/>',tablet:'<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M11 18h2"/>',
 copy:'<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',skipf:'<path d="M6 5.5v13l9-6.5zM18 5.5v13"/>',
 dots:'<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',list:'<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4 6.5l1 1 1.8-2M4 11.5l1 1 1.8-2"/><circle cx="5" cy="17" r=".9"/>',
 count:'<path d="M12 3.5c3.6 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.4-6.4 6-11z"/><path d="M12 11v6M9 14h6"/>',info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
 opt:'<circle cx="12" cy="12" r="8.5" stroke-dasharray="3 3.2"/><path d="M8.5 12.2l2.5 2.5 4.5-5"/>',tick:'<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.5 2.5 4.5-5"/>',
 clip:'<path d="M15.5 7.5l-6.8 6.8a2 2 0 0 0 2.8 2.8l7.4-7.4a4 4 0 0 0-5.7-5.7l-7.6 7.6a6 6 0 0 0 8.5 8.5l5.4-5.4"/>',link:'<path d="M10 14a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
 move:'<path d="M4 12h12M12 7l5 5-5 5M20 5v14"/>',cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>'});
const GRIP='<svg viewBox="0 0 14 22" aria-hidden="true"><circle cx="4" cy="4" r="1.8"/><circle cx="10" cy="4" r="1.8"/><circle cx="4" cy="11" r="1.8"/><circle cx="10" cy="11" r="1.8"/><circle cx="4" cy="18" r="1.8"/><circle cx="10" cy="18" r="1.8"/></svg>';
const RC=["#ffb3c9","#9fe3c6","#ffe07a","#cbb8ff","#ffc09e","#a9d8ff","#ffb3c9"];
const MOODS=[["rough","#a9c7ff"],["meh","#cbb8ff"],["okay","#ffe07a"],["good","#ffc09e"],["great","#ffb3c9"]];
const ENERGY=["very low","low","okay","good","full"];
const PST={}; // id -> "ok" | "miss"
const pst=(id,cls="st")=>{const x=stk(id),q=PST[x.src];return `<span class="pst ${cls}${q==="ok"?" ok":""}" aria-hidden="true"><svg class="ysf" viewBox="-36 -36 72 72" overflow="visible">${YS_FRAME}</svg>${q==="miss"?"":`<span class="pc" style="--x:${+x.c[0]}%;--y:${+x.c[1]}%;--z:${+x.c[2]}"><img src="${esc(x.src)}" alt="" data-pid="${esc(x.src)}"></span>`}</span>`};
const stArt=(id,cls="st")=>stk(id).src?pst(id,cls):sticker(id,cls);
const rowSt=(r,i)=>PRIV.length?PRIV[i%PRIV.length].id:(CH[r.st]?r.st:"heart");
const openIt=(s,x)=>isOpen(x,s.stats,s.album);
const looked=(s,x)=>lookOf(x,s.stats,s.album);
const rowArt=(s,r,i)=>{const x=s.hasStickers&&catalog(s).by.get(s.worn[r.k]);return x&&(x.src||PRIV[x.pic])?catArt(looked(s,x)):stArt(rowSt(r,i))};
const catArt=(x,cls="st")=>x.src?`<span class="og ${cls}" aria-hidden="true"><img src="${x.src}" alt="" draggable="false"></span>`:x.fin?`<span class="pe f-${x.fin} ${cls}" aria-hidden="true">${pst("p"+x.pic,"x")}</span>`:pst("p"+x.pic,cls);
// a picture that loaded hides its dashed frame; one that failed keeps it (the CSP allows no inline handlers)
document.addEventListener("load",e=>{const u=e.target.dataset&&e.target.dataset.pid,p=u&&e.target.closest(".pst");if(u){PST[u]="ok";if(p)p.classList.add("ok")}},true);
document.addEventListener("error",e=>{const u=e.target.dataset&&e.target.dataset.pid;if(u){PST[u]="miss";e.target.remove()}},true);
/* ---------------- faces for mood, batteries for energy ---------------- */
function moodFace(i){const m=["M-6 7q6-6 12 0","M-6 5.5h12","M-5 4.5q5 3 10 0","M-6 3.5q6 6 12 0","M-7 2.5q7 10 14 0z"][i];
 return `<svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="13.5" fill="${MOODS[i][1]}" stroke="#3b2430" stroke-opacity=".55" stroke-width="1.5"/><circle cx="-4.6" cy="-2" r="1.8" fill="#3b2430"/><circle cx="4.6" cy="-2" r="1.8" fill="#3b2430"/><path d="${m}" fill="${i===4?"#3b2430":"none"}" stroke="#3b2430" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="-8.4" cy="3.4" rx="2.5" ry="1.5" fill="#ff6f9c" opacity=".5"/><ellipse cx="8.4" cy="3.4" rx="2.5" ry="1.5" fill="#ff6f9c" opacity=".5"/></svg>`}
const BC=["#ff8fb1","#ffc09e","#ffe07a","#9fe3c6","#6fd3a0"];
const batt=i=>`<svg class="bt" viewBox="0 0 34 20" aria-hidden="true"><rect x="1.5" y="2.5" width="27" height="15" rx="4.5" fill="#fff" stroke="#3b2430" stroke-opacity=".6" stroke-width="1.6"/><rect x="29.5" y="7" width="3" height="6" rx="1.4" fill="#3b2430" fill-opacity=".6"/>${[...Array(i+1)].map((_,j)=>`<rect x="${4+j*4.8}" y="5" width="3.6" height="10" rx="1.4" fill="${BC[i]}"/>`).join("")}</svg>`;
const ICON=(bg,fg="#0e0e0e")=>`<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" fill="${bg}"/><g fill="${fg}"><ellipse cx="204" cy="160" rx="32" ry="42"/><ellipse cx="308" cy="160" rx="32" ry="42"/><ellipse cx="124" cy="236" rx="29" ry="38"/><ellipse cx="388" cy="236" rx="29" ry="38"/><path d="M256 240C330 240 382 302 382 354C382 394 342 406 302 398C282 394 272 390 256 390C240 390 230 394 210 398C170 406 130 394 130 354C130 302 182 240 256 240Z"/></g><polyline points="200,318 238,356 314,280" fill="none" stroke="${bg}" stroke-width="26" stroke-linecap="square"/></svg>`;
const PINK="#ff8fb1";

/* ---------------- small helpers on the s of core.mjs ---------------- */
// day types a row can be limited to: the person's own list, or the built-in weekday and weekend kinds
const UPD=`<p class="upd" id="update" role="status">A new version is ready.<button class="btn sm pri" data-a="reload">reload</button></p>`;
const pillsV=s=>{const w=tOf(s,"wake"),b=tOf(s,"bed");return w||b?`<p class="pills">${w?`<span class="pill">wake ${esc(w)}</span>`:""}${b?`<span class="pill">bed by ${esc(b)}</span>`:""}</p>`:""};
// yesterday: rows still open there, each done after all or carried over to this day
const ydV=s=>s.yd?`<div class="yd"><button class="lk" data-a="ydopen" aria-expanded="${!!s.ydOpen}">yesterday: ${s.yd} left · fill in</button>${s.ydOpen?`<div class="sub rmenu" role="group" aria-label="still open on ${esc(s.ydLbl)}">${s.ydRows.map(r=>`<p class="ydr"><b>${esc(r.l)}</b><button class="btn" data-a="ydo" data-k="${r.k}" aria-label="${esc(r.l)} got done">${ic("check")}it got done</button><button class="btn" data-a="ydc" data-k="${r.k}" aria-label="carry ${esc(r.l)} to ${dayName(s)}">${ic("move")}carry to ${dayName(s)}</button></p>`).join("")}${s.yd>1?`<p class="ydr"><button class="btn pri" data-a="ydo">${ic("check")}all got done</button><button class="btn" data-a="ydc">${ic("move")}carry all to ${dayName(s)}</button></p>`:""}</div>`:""}</div>`:"";

const rcls=(s,r)=>[r.kind==="info"&&"info",counted(r)&&isDone(s,r)&&"done",away(s,r)&&"skipped",r.now&&!s.wkend&&"now",r.kind==="dogs"&&"dogsrow"].filter(Boolean).join(" ");
const H=t=>D1.h(t);
const nOf2=(n,w)=>n+" "+w+(n===1?"":"s");
const nav=s=>`<button class="nb" data-a="day" data-v="${dayIso(s,-1)}" aria-label="Previous day">${ic("chevL")}</button><button class="nb" data-a="day" data-v="${s.today}">today</button><button class="nb" data-a="day" data-v="${dayIso(s,1)}" aria-label="Next day">${ic("chevR")}</button>`;
const mnav=s=>`<span class="mnav"><button class="nb" data-a="day" data-v="${mIso(s,-1)}" aria-label="previous month">${ic("chevL")}</button><button class="nb" data-a="day" data-v="${s.today}">this month</button><button class="nb" data-a="day" data-v="${mIso(s,1)}" aria-label="next month">${ic("chevR")}</button></span>`;

/* ---------------- shared bits ---------------- */
const liveP=s=>s.sync.live==="on"?`<span class="live on" id="sync" role="status"><i></i>live · in sync</span>`:`<span class="live off" id="sync" role="status"><i></i>${s.sync.live==="busy"?"server busy":"offline"}${s.sync.queue?` · ${s.sync.queue} change${s.sync.queue>1?"s":""} will sync`:""}</span>`;
const MENU=s=>[["day","today"],["year","year"],...(s.hasLog?[["log","finished"]]:[]),...(s.hasStickers?[["stickers","stickers"]]:[]),...(s.hasCycle?[["cycle","cycle"]]:[]),["edit","edit plan"],["devices","my devices"]];
const topBar=(s,cur)=>`<header class="top"><p class="brand">${D1.logo}<span>${esc(s.name.toLowerCase())}<i>/</i>day</span></p>${liveP(s)}<nav class="menu" aria-label="${esc(s.name)}'s day">${MENU(s).map(([v,l])=>`<button class="mi" data-a="go" data-k="${v}"${cur===v?' aria-current="page"':""}>${l}</button>`).join("")}${s.profiles.length>1?`<button class="mi" data-a="switch">switch user</button>`:""}<button class="mi" data-a="theme" aria-pressed="${s.theme==="dark"}">night</button></nav></header>`;
const CK=`<svg class="ck" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${I.check}</svg>`;
function ctl(s,r,i){
 if(r.kind==="info")return "";
 if(s.skip[r.k])return `<button class="lk" data-a="unskip" data-k="${r.k}">undo skip</button>`;
 if(s.moved[r.k])return `<button class="lk" data-a="unmove" data-k="${r.k}">undo move</button>`;
 const on=isDone(s,r),L=esc(r.l),menu=`<button class="mo" data-a="menu" data-k="${r.k}" aria-expanded="${s.menu===r.k}" aria-label="more for ${L}: skip or move to another day">${ic("dots")}</button>`;
 if(r.kind==="dogs"){const n=s.paws[r.k]||0,by=s.pawBy[r.k]||[];
  return `<span class="paws">${[0,1,2,3].map(j=>{const on=j<n,a=on&&by[j]!==s.me,who=s.people[by[j]]||"";return `<button class="paw${a?" by-a":""}" data-a="paw" data-k="${r.k}" data-i="${j}" aria-pressed="${on}" aria-label="dog outing ${j+1}${a?", done by "+esc(who):""}">${PAW}${a?`<i class="bya" aria-hidden="true">${esc(who.slice(0,1))}</i>`:""}</button>`}).join("")}</span>`+menu}
 let h="";
 if(role(r,"wake")&&on)h+=`<input class="val vin" type="time" data-a="wakeset" value="${esc(s.wakeAt)}" aria-label="woke up at" title="woke up at">`;
 if(role(r,"walk")&&on)h+=`<span class="val" title="minutes walked"><input class="vin vn" type="number" min="0" max="600" data-a="walkset" value="${s.walkMin}" aria-label="minutes walked"><small> min</small></span>`;
 if(!on&&r.kind==="timed")h+=`<button class="fo" data-a="focus" data-k="${r.k}" aria-label="start the ${r.min} minute timer for ${L}">${ic("play")}</button>`;
 else if(!on&&r.kind!=="count")h+=`<button class="fo" data-a="focus" data-k="${r.k}" aria-label="focus timer for ${L}">${ic("timer")}</button>`;
 // a counter ticks itself at its goal, so its sticker only shows the state
 if(r.kind==="count")return h+menu+`<span class="tk ro${on?" on":""}${on&&s.newK===r.k?" new":""}" aria-hidden="true">${rowArt(s,r,i)}${CK}</span>`;
 return h+menu+`<button class="tk${on?" on":""}${on&&s.newK===r.k?" new":""}" data-a="tick" data-k="${r.k}" aria-pressed="${on}" aria-label="${L} done${r.kind==="list"?", ticks every item":""}">${rowArt(s,r,i)}${CK}</button>`}
const DROP='<path d="M12 2.5c3.8 4.8 6.5 8.4 6.5 11.6a6.5 6.5 0 0 1-13 0c0-3.2 2.7-6.8 6.5-11.6z"/>';
// the text column of a row: name, tags, list and note toggles
function rowTx(s,r){const L=r.kind==="list"?LI(s,r):null,lk=(r.links||[]).filter(safeUrl).length,hasN=r.note||lk;
 const meta=[L?`<button class="lk" data-a="lexp" data-k="${r.k}" aria-expanded="${!!s.exp[r.k]}">${ic("list")}${L.filter(x=>x.on).length} of ${L.length} items<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true">${I.chevD}</svg></button>`:"",
  hasN?`<button class="lk" data-a="notes" data-k="${r.k}" aria-expanded="${s.nopen===r.k}">${ic("clip")}${[r.note&&"note",lk&&lk+" link"+(lk>1?"s":"")].filter(Boolean).join(" · ")}</button>`:""].join("");
 const sm=r.kind==="timed"?`${r.min} min timer`:r.kind==="count"?"":r.s||"";
 return `<span class="l">${esc(r.l)}</span>${r.now&&!s.wkend?'<em class="nowtag">now</em>':""}${r.kind==="opt"?'<em class="tag">optional</em>':""}${r.from?`<em class="tag fr">from ${esc(r.from)}</em>`:r.today?'<em class="tag">today only</em>':""}${s.moved[r.k]?`<em class="tag fr">moved to ${esc(s.moved[r.k])}</em>`:""}${r.shared?`<em class="tag shr">shared${s.other?" with "+esc(s.other.name):""}</em>`:""}${s.by[r.k]?`<em class="tag shr">ticked by ${esc(s.people[s.by[r.k]]||"")}</em>`:""}${sm?`<small>${esc(sm)}</small>`:""}${meta?`<span class="meta2">${meta}</span>`:""}`}
// what opens under a row: the more menu, the counter, the list, the note and links
function rowSub(s,r){if(away(s,r))return "";let h="";const L=esc(r.l);
 if(s.menu===r.k){const on=isDone(s,r);h+=`<div class="sub rmenu" role="group" aria-label="more for ${L}"><button class="btn" data-a="skip" data-k="${r.k}">${ic("skipf")}${s.isToday?"skip today":"skip this day"}</button>${on?"":`<button class="btn" data-a="moveto" data-k="${r.k}" data-v="${dayIso(s,1)}">${ic("move")}move to tomorrow</button><button class="btn" data-a="pickday" data-k="${r.k}" aria-expanded="${!!s.pickDay}">${ic("cal")}pick a day</button>`}
  ${!on&&s.pickDay?`<div class="dpk" role="group" aria-label="move ${L} to">${[1,2,3,4,5,6,7].map(i=>`<button class="btn" data-a="moveto" data-k="${r.k}" data-v="${dayIso(s,i)}">${dayLbl(s,i)}</button>`).join("")}</div>`:""}</div>`}
 if(r.kind==="count"){const c=s.cnt[r.k]||0,show=Math.min(r.n,12);
  h+=`<div class="sub ctr"><button class="ib cb" data-a="cdec" data-k="${r.k}" aria-label="one less"${c?"":" disabled"}>−</button><span class="drops" aria-hidden="true">${[...Array(show)].map((_,j)=>`<svg viewBox="0 0 24 24"><g class="${j<Math.round(c*show/r.n)?"f":"e"}">${DROP}</g></svg>`).join("")}</span><button class="ib cb" data-a="cinc" data-k="${r.k}" aria-label="one more">+</button><span class="cv" role="status">${c} of ${r.n} ${esc(r.unit)}</span></div>`}
 if(r.kind==="list"&&s.exp[r.k]){const IT=LI(s,r);
  h+=`<div class="sub lis" role="group" aria-label="items for ${L}">${IT.map((x,j)=>`<div class="it${x.on?" on":""}"><button class="ibx" data-a="item" data-k="${r.k}" data-i="${esc(x.id)}" aria-pressed="${!!x.on}" aria-label="${esc(x.l)}"><i>${`<svg viewBox="0 0 24 24" aria-hidden="true">${I.check}</svg>`}</i></button><input class="iin" data-a="iname" data-k="${r.k}" data-i="${esc(x.id)}" value="${esc(x.l)}" maxlength="40" aria-label="rename item ${j+1}"><button class="ib ix" data-a="irm" data-k="${r.k}" data-i="${esc(x.id)}" aria-label="remove ${esc(x.l)}">${ic("x")}</button></div>`).join("")}
  <form class="iadd" data-f="iadd" data-k="${r.k}"><input name="l" data-k="${r.k}" maxlength="40" placeholder="add an item" aria-label="add an item to ${L}"><button class="ib" type="submit" aria-label="add the item">${ic("plus")}</button></form><p class="cap">Changes here are for ${s.isToday?"today":"this day"}. Edit plan keeps the usual list.</p></div>`}
 if(s.nopen===r.k){const ls=(r.links||[]).map(safeUrl).filter(Boolean);
  h+=`<div class="sub np">${r.note?`<p class="nn">${esc(r.note)}</p>`:""}${ls.length?`<ul>${ls.map(u=>`<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic("link")}${esc(linkLabel(u))}</a></li>`).join("")}</ul>`:""}</div>`}
 return h}
const toastV=s=>`<div class="toast" id="toast" role="status"${s.toast?"":" hidden"}><span>${esc(s.toast&&s.toast.m)}</span>${s.toast&&s.toast.undo?'<button class="lk" data-a="undo">undo</button>':""}</div>`;
/* ---------------- 1-4, 7 · the day ---------------- */
function dayView(s,nw){const p=prog(s),lf=left(s),{have,need}=cnt(s),R=rows(s),wp=s.weekP,K=s.kinds;
 const plan=`<div class="planh">${H(s.isToday?"today's plan":"the plan")}<span class="meta">${R.length} row${R.length===1?"":"s"} · <b>${lf?lf+" to go":"all done"}</b> · <button class="lk" data-a="go" data-k="edit">edit plan</button></span></div>
  <p class="hint">Add something for this day with “add for ${dayName(s)}”, or change every day with “edit plan”. The clock starts a focus timer; the ⋯ button skips a row or moves it to another day.</p>
  <ul class="items">${R.map((r,i)=>`<li class="${rcls(s,r)}" style="--rc:${RC[i%7]}"><span class="tm">${esc(r.t)}</span><span class="tx">${rowTx(s,r)}</span><span class="c">${ctl(s,r,i)}</span>${rowSub(s,r)}</li>`).join("")}</ul>
  ${s.addOpen?`<form class="addf" data-f="add"><label>what<input name="l" data-a="adddraft" maxlength="40" required placeholder="e.g. water the plants" value="${esc(s.addDraft)}"></label><label><span>time <small>(optional)</small></span><input name="t" maxlength="12" placeholder="e.g. 6:00"></label><div class="btns"><button class="btn pri" type="submit">${ic("plus")}add for ${dayName(s)}</button><button class="btn" type="button" data-a="addx">cancel</button></div><p class="cap" style="margin:0">${s.isToday?"Only today":"Only this day"}. To have it every day, use edit plan.</p></form>`:`<button class="add" data-a="add">${ic("plus")}add for ${dayName(s)}</button>`}`;
 const mood=`${H(s.isToday?"how's today?":"how was the day?")}<div class="mrow" role="group" aria-label="mood today"><span class="lab">mood</span>${MOODS.map((m,i)=>`<button class="mb" data-a="mood" data-k="${i+1}" aria-pressed="${s.mood===i+1}" aria-label="mood: ${m[0]}">${moodFace(i)}</button>`).join("")}</div>
  <div class="mrow" role="group" aria-label="energy today"><span class="lab">energy</span>${ENERGY.map((m,i)=>`<button class="mb e" data-a="energy" data-k="${i+1}" aria-pressed="${s.energy===i+1}" aria-label="energy: ${m}">${batt(i)}</button>`).join("")}</div>
  <p class="cap" style="margin:0">${s.mood?"mood: "+MOODS[s.mood-1][0]:"tap a face"} · ${s.energy?"energy: "+ENERGY[s.energy-1]:"tap a battery"} · one tap a day, tap again to clear</p>`;
 const avgM=s.moodAvg,avgE=s.energyAvg;
 const streaks=`${H("streaks and goals")}<dl class="kv">${s.streakL.map(([l,v])=>`<div><dt>${esc(l)}</dt><dd>${v} day${v===1?"":"s"} in a row</dd><span class="tok" aria-hidden="true">${[...Array(7)].map((_,i)=>D1.tok(i<v,i)).join("")}${v>7?`<em>+${v-7}</em>`:""}</span></div>`).join("")}
  ${s.goalL.map(([l,v,g])=>`<div><dt>${esc(l)}</dt><dd>${v}/${g} this week</dd><span class="tok" aria-hidden="true">${[...Array(g)].map((_,i)=>D1.tok(i<v,i)).join("")}</span></div>`).join("")}
  ${rows(s).filter(r=>r.kind==="count").map(r=>`<div><dt>${esc(r.l)} today</dt><dd>${s.cnt[r.k]||0} of ${r.n} ${esc(r.unit)}</dd><span class="bar" aria-hidden="true"><i style="width:${Math.min(100,Math.round(100*(s.cnt[r.k]||0)/r.n))}%"></i></span></div>`).join("")}
  ${s.walkWeek?`<div><dt>walks this week</dt><dd>${s.walkWeek} min</dd></div>`:""}
  <div><dt>mood this week</dt><dd>${avgM?"mostly "+MOODS[avgM-1][0]:"–"}</dd><span class="tok" aria-hidden="true">${wp.map(w=>w.mood?moodFace(w.mood-1):`<svg viewBox="-16 -16 32 32"><circle r="10" class="e"/></svg>`).join("")}</span></div>
  <div><dt>energy this week</dt><dd>average ${avgE} of 5</dd></div></dl><p class="cap">Streaks count days in a row. Weekly goals reset on Monday.</p>`;
 const week=`${H("this week")}<div class="week">${wp.map(w=>`<button class="wd${w.cur?" cur":""}" data-a="day" data-v="${w.iso}" aria-label="${w.d} ${w.n}, ${w.p}% done${w.mood?", mood "+MOODS[w.mood-1][0]:""}">${w.d}<small>${w.n}</small><span class="fb"><i style="width:${w.p}%"></i></span><small>${w.p}%</small><span class="wm" aria-hidden="true">${w.mood?moodFace(w.mood-1):""}</span></button>`).join("")}</div>`;
 const sum=`${H("week summary")}<table class="sum"><thead><tr><th>day</th><th>done</th><th>up at</th><th>walk</th><th>mood</th><th>energy</th>${nw?"":"<th>note</th>"}</tr></thead><tbody>${wp.map(w=>`<tr${w.cur?' class="cur"':""}><td>${w.d}</td><td>${w.cur||w.past?w.p+"%":"–"}</td><td>${w.up}</td><td>${w.walk?w.walk+"m":"–"}</td><td class="mm">${w.mood?moodFace(w.mood-1)+`<span class="vh">${MOODS[w.mood-1][0]}</span>`:"–"}</td><td class="mm">${w.energy?batt(w.energy-1)+`<span class="vh">${ENERGY[w.energy-1]}</span>`:"–"}</td>${nw?"":`<td class="n">${esc(w.note)}</td>`}</tr>`).join("")}</tbody></table><p class="sumtot">${s.goalL.map(([l,v,g])=>`${esc(l)} ${v}/${g}`).join(" · ")}${s.goalL.length?" · ":""}walked ${s.walkWeek} min · average wake ${s.WAVG}</p>`;
 const month=`<div class="mh">${H(s.mtxt)}${mnav(s)}</div><div class="month">${MH.map(x=>`<span class="h" aria-hidden="true">${x}</span>`).join("")}${"<span></span>".repeat(s.mlead)}${s.mdays.map((q,i)=>{const d=i+1,cur=d===s.dom,lv=q>=60?"f":q>0?"h":"";
  return `<button class="md ${lv}${cur?" cur":""}" data-a="day" data-v="${s.date.slice(0,8)+String(d).padStart(2,"0")}" aria-label="${s.mtxt.split(" ")[0]} ${d}, ${q}% done"><span>${d}</span>${D1.mk(lv,i)}</button>`}).join("")}</div>${D1.legend}`;
 const sheet=`${H("sticker sheet")}<div class="sheetx" aria-hidden="true">${(PRIV.length?PRIV.map(x=>x.id):Object.keys(CH)).slice(0,20).map((id,i)=>`<span class="ss" style="--r:${(i*37)%30-15}deg">${stArt(id,"x")}</span>`).join("")}</div><p class="cap">${PRIV.length?"Your own stickers, framed for the page. The pictures stay as they are.":"Tick a row and its sticker goes on the page."}</p>${s.hasStickers?`<button class="btn sm" data-a="go" data-k="stickers">open the sticker book${s.wallet.packs?" · a pack is waiting":PRIV.length&&s.wallet.stars>=PRICE?" · choose a picture":""}</button>`:""}`;
 const ft=`<footer class="ft"><span>${s.sync.live==="on"?"saved and synced":"saved on this device · syncs when back online"}</span><span class="btns"><button class="lk" data-a="backup">${ic("down")}download backup</button><label class="lk">${ic("up")}restore backup<input type="file" accept=".json,application/json" class="vh" data-f="file"></label></span></footer>`;
 return `<div class="book"><span class="rings" aria-hidden="true"></span>
 <div class="pg l"><span class="wt c" aria-hidden="true"></span>${topBar(s,"day")}
  <div class="hello"><div class="hrow"><p class="date">${esc(s.dateTxt)}${s.isToday?" · today":""}</p><nav class="dnav" aria-label="Day">${nav(s)}</nav></div><h3 class="hi">Good ${s.part}, ${esc(s.name)}</h3>${pillsV(s)}${ydV(s)}</div>
  <figure class="scene">${d1Scene(s,p,nw)}</figure>
  <p class="pct"><b>${p}%</b><span>done · ${have} of ${need}</span></p>
  <div class="types" role="group" aria-label="Kind of day"><span class="lab">${!s.isToday?"the day was":s.wkend?"weekend":"today is"}</span>${K.map(([v,l])=>`<button class="ty" data-a="type" data-k="${esc(v)}" aria-pressed="${s.type===v}">${esc(l)}</button>`).join("")}</div>
  <div class="planbox">${plan}</div></div>
 <div class="pg r"><span class="wt a" aria-hidden="true"></span><span class="wt b" aria-hidden="true"></span><div class="rgrid">
  <section class="full moodc" aria-label="mood and energy">${mood}</section>${s.hasCycle?cycleLine(s):""}
  <section aria-label="streaks">${streaks}</section><section aria-label="wake time">${H("wake time")}<div class="wk">${D1.wake(s)}</div><p class="cap">last 14 days · average ${s.WAVG}${s.wakeGoal==null?"":" · goal "+hhmm(s.wakeGoal)} · taller = earlier</p></section>
  <section class="full" aria-label="one line about ${s.isToday?"today":"the day"}">${H("one line about "+(s.isToday?"today":"the day"))}<textarea class="note" data-a="note" maxlength="280" aria-label="one line about ${s.isToday?"today":"the day"}" placeholder="How did ${s.isToday?"today":"the day"} go?">${esc(s.note)}</textarea></section>
  <section class="full" aria-label="this week">${week}${sum}</section>
  <section aria-label="month">${month}</section><section aria-label="stickers">${sheet}</section>
  <div class="full">${ft}</div></div></div></div>`}
/* focus timer sheet */
function timerV(s){const t=s.timer;if(!t)return "";
 const fl=flen(s,t),tot=(t.phase==="break"?s.blen:fl)*60,fr=t.phase==="focus"||t.phase==="break"?1-t.left/tot:1,C=2*Math.PI*56;
 const ring=`<div class="ring"><svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="56" fill="none" stroke="var(--line)" stroke-width="10"/><circle class="rg" cx="64" cy="64" r="56" fill="none" stroke="${t.phase==="break"?"#9fe3c6":"#ff8fb1"}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${f(C)}" stroke-dashoffset="${f(C*(1-fr))}" transform="rotate(-90 64 64)"/></svg>${sticker(t.phase==="break"?"cloud":"sun","face")}<span class="tt" role="timer" aria-label="time left">${mmss(t.left)}</span></div>`;
 const r=rows(s).find(x=>x.k===t.k),done=r&&isDone(s,r);
 let body;
 if(t.phase==="done")body=`<div class="tmr done"><svg class="win2" viewBox="-30 -30 60 70" aria-hidden="true" overflow="visible"><g filter="url(#dc)" transform="scale(1.3)">${CH.rosette}</g></svg><div><h4>${fl} minutes on ${esc(t.l)}. Lovely!</h4><p class="for">${t.auto&&done?"It's ticked for you. ":""}Time for a ${s.blen}-minute break.</p></div>
  <div class="btns full">${done?`<span class="tag shr">${esc(t.l)} is ticked</span>`:`<button class="btn pri" data-a="ttick">${ic("check")}tick ${esc(t.l)}</button>`}<button class="btn" data-a="tbreak">take a ${s.blen} min break</button><button class="btn" data-a="tagain">focus again</button></div></div>`;
 else if(t.phase==="bdone")body=`<div class="tmr done">${sticker("cloud","win2")}<div><h4>Break over.</h4><p class="for">Back to ${esc(t.l)} when you are ready.</p></div><div class="btns full"><button class="btn pri" data-a="tagain">${ic("play")}focus ${fl} min</button><button class="btn" data-a="tclose">close</button></div></div>`;
 else body=`<div class="tmr">${ring}<div><h4>${t.phase==="break"?"break":"focus"}</h4><p class="for">for: <b>${esc(t.l)}</b></p><p class="for">${t.run?"running":"paused"} · ${fl}/${s.blen} min${t.auto?" · ticks itself at the end":""}</p></div>
  <div class="btns full"><button class="btn pri" data-a="${t.run?"tpause":"tstart"}">${ic(t.run?"pause":"play")}${t.run?"pause":"start"}</button><button class="btn" data-a="treset">${ic("reset")}reset</button>${t.phase==="break"?`<button class="btn" data-a="tskip">${ic("skipf")}skip break</button>`:""}<button class="lk" data-a="tlen" aria-expanded="${!!t.edit}">change lengths</button></div>
  ${t.edit?`<div class="full" style="display:grid;gap:6px">${[["f","focus",fl],["b","break",s.blen]].map(([k,l,v])=>`<div class="stp"><span class="lab">${l}</span><button class="ib" data-a="tdec" data-k="${k}" aria-label="shorter ${l}">−</button><b>${v} min</b><button class="ib" data-a="tinc" data-k="${k}" aria-label="longer ${l}">+</button></div>`).join("")}</div>`:""}</div>`;
 return `<section class="sheet" aria-label="focus timer"><span class="wt" aria-hidden="true"></span><button class="ib xb" data-a="tclose" aria-label="close timer">${ic("x")}</button>${body}</section>`}
// every second while the timer runs or a pairing link counts down: text in place, no repaint
export function tick(root,s){const t=s.timer;
 if(t){const tot=(t.phase==="break"?s.blen:flen(s,t))*60,C=2*Math.PI*56;
  root.querySelectorAll(".sheet").forEach(el=>{const a=el.querySelector(".tt"),r=el.querySelector(".rg");if(a)a.textContent=mmss(t.left);if(r)r.style.strokeDashoffset=f(C*t.left/tot)})}
 const q=root.querySelector(".qrc");if(q&&s.pairLink)q.textContent=mmss(s.pairLink.left)}

/* restore confirm sheet */
const restoreV=s=>s.restore?`<section class="sheet" id="restore" aria-label="restore backup"><span class="wt" aria-hidden="true"></span><h4 class="sh tp y">restore this backup?</h4><p style="margin-top:10px">Backup from <b>${esc(s.restore.when)}</b>: ${nOf2(Object.keys(s.restore.doc.rows).length,"plan row")}, ${nOf2(Object.keys(s.restore.doc.days).length,"day")}${s.restore.doc.log?`, ${Object.keys(s.restore.doc.log).length} finished`:""}.</p><p class="cap">It replaces your plan and every day${s.hasLog?", and your finished log":""}, then syncs. You can undo straight after.</p><div class="btns" style="margin-top:10px"><button class="btn pri" data-a="rstok">restore</button><button class="btn" data-a="rstx">cancel</button></div></section>`:"";
/* ---------------- 5 · year ---------------- */
function yearView(s){const Y=s.yearOf,HAB=s.HAB,hi=HAB.findIndex(x=>x[0]===s.habit),h=hi<0?"all":s.habit,col=hi<0?"":RC[hi%7],st=yearStats(Y,h);
 let cells="";for(let d=1;d<=31;d++)cells+=`<span class="dl" aria-hidden="true">${d%5===1||d===31?d:""}</span>`;
 const by={};Y.forEach(e=>by[e.m*100+e.d]=e);
 let grid=`<span></span>${cells}`;
 MON.forEach((mn,m)=>{const dim=new Date(Date.UTC(s.year,m+1,0)).getUTCDate();grid+=`<span class="ml">${mn}</span>`;
  for(let d=1;d<=31;d++){const e=by[m*100+d];if(d>dim){grid+="<span></span>";continue}
   grid+=e?`<i class="${h==="all"?"h"+lvl(e.pct):e.hb[h]==null?"h0":e.hb[h]?"hd":"hm"}${e.td?" td":""}"></i>`:`<i class="hf"></i>`}});
 const {n,avg,perfect,best}=st;
 const am=st.mood,aE=st.energy;
 const label=hi<0?"done % per day":esc(HAB[hi][1])+": done or missed";
 return `${topBar(s,"year")}<div class="pg one" style="margin-top:14px"><span class="wt a" aria-hidden="true"></span>
 <div class="mh"><h3 class="hi sm" style="margin:0">${s.year} at a glance</h3><button class="btn pri" data-a="csv">${ic("down")}download CSV</button></div>
 <div class="chips" role="group" aria-label="show">${[["all","every habit"],...HAB].map(([k,l])=>`<button data-a="habit" data-k="${esc(k)}" aria-pressed="${h===k}">${esc(l)}</button>`).join("")}</div>
 <div class="yg"><section aria-label="year heatmap"><div class="heat" role="img" aria-label="${s.year}, ${label}; ${n} days tracked" style="--rcx:${col||"#ff7fa6"}">${grid}</div>
  <p class="hleg">${hi<0?`less <i style="background:var(--line)"></i><i style="background:var(--hm1)"></i><i style="background:var(--hm2)"></i><i style="background:var(--hm3)"></i><i style="background:var(--hm4)"></i> more · outlined = not tracked or still to come`:`<i style="background:${col}"></i> done <i style="background:var(--line)"></i> missed or not due · outlined = not tracked or still to come`}</p></section>
 <section aria-label="year stats">${H(hi<0?"the year so far":esc(HAB[hi][1]))}<dl class="kv">${hi<0?`<div><dt>days tracked</dt><dd>${n}</dd></div><div><dt>average done</dt><dd>${avg}%</dd></div><div><dt>perfect days</dt><dd>${perfect}</dd></div><div><dt>best run of 80%+ days</dt><dd>${best}</dd></div>`
  :`<div><dt>done</dt><dd>${st.done} of ${st.due} days</dd></div><div><dt>this year</dt><dd>${st.pct}%</dd></div><div><dt>best streak</dt><dd>${best} days</dd></div><div><dt>current streak</dt><dd>${s.curOf(h)} days</dd></div>${HAB[hi][2]?`<div><dt>average a day</dt><dd>${st.avgV.toFixed(1)} ${esc(HAB[hi][4])}</dd></div>`:""}`}
  <div><dt>average mood</dt><dd>${am?MOODS[am-1][0]:"–"}</dd>${am?`<span class="tok" aria-hidden="true">${moodFace(am-1)}</span>`:""}</div><div><dt>average energy</dt><dd>${aE==="–"?aE:aE+" of 5"}</dd></div></dl>
  <p class="cap">The CSV has one line a day: date, done %, each habit (1 done, 0 not, blank when not due), the amounts for counters, lists and timed rows, mood and energy. Names and notes stay out.</p>
  ${s.hasLog?`<div class="lfy">${H("finished in "+s.year)}${LK.map(k=>ltRow(s,s.year,k)).join("")}<button class="btn sm" data-a="go" data-k="log">${ic("list")}open the finished log</button></div>`:""}</section></div></div>`}
/* ---------------- finished log: books and projects finished, by year (feature "log") ---------------- */
const LOGST={book:`<rect x="-11" y="-14" width="26" height="30" rx="3.5" fill="#fff6e0" stroke="#e5c78f" stroke-width="1.3"/><path d="M-9 13.5h22M-9 10.5h22" stroke="#e5c78f" stroke-width="1"/><rect x="-15" y="-17" width="26" height="30" rx="3.5" fill="#b9a4ff" stroke="#8c74d9" stroke-width="1.4"/><rect x="-15" y="-17" width="6" height="30" rx="2.5" fill="#9d86ec"/><rect x="-5" y="-12" width="12" height="3.2" rx="1.6" fill="#fff" opacity=".75"/><path d="M4 12v9l2.4-2.2 2.4 2.2v-9z" fill="#ff8fb1" stroke="#e8628d" stroke-width="1" stroke-linejoin="round"/>${face(1,1,.95)}`,
 project:`<path d="M-6-9v-4.5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3V-9" fill="none" stroke="#3f9b78" stroke-width="2.8" stroke-linecap="round"/><rect x="-17" y="-9" width="34" height="23" rx="5" fill="#9fe3c6" stroke="#3f9b78" stroke-width="1.4"/><path d="M-17-2h34" stroke="#3f9b78" stroke-width="1.3"/><rect x="-3.5" y="-5" width="7" height="5.5" rx="1.6" fill="#ffd84d" stroke="#d9a82a" stroke-width="1"/>${face(0,7,.95)}${sparkle(15,-14,5,"#ffd84d")}`};
const lsticker=(k,tilt)=>`<svg class="lsk"${tilt?` style="--r:${tilt}deg"`:""} viewBox="-21 -21 42 42" aria-hidden="true" overflow="visible"><g filter="url(#dc)">${LOGST[k]}</g></svg>`;
const heart=on=>`<svg viewBox="-13 -11 26 24" aria-hidden="true"><path d="M0 11C-8 6-12 2-11-3-10-8-5-9-2-6L0-4 2-6C5-9 10-8 11-3 12 2 8 6 0 11z" class="${on?"hf":"he"}"/></svg>`;
const ltxt=(s,y,k)=>{const c=lcnt(s,y,k),g=lgoal(s,y,k);return `${LT[k][2]}: ${c}${g?` of ${g}`:""} in ${y}`};
const ldate=d=>`${+d.slice(8,10)} ${MON[+d.slice(5,7)-1]}`;
// one type's count, goal bar and (in the log) goal controls
function ltRow(s,y,k,ctl){const c=lcnt(s,y,k),g=lgoal(s,y,k);
 return `<div class="lt">${lsticker(k)}<div><p class="lc">${ltxt(s,y,k)}${g&&c>=g?`<span class="tag ok">goal reached</span>`:""}</p>${g?`<span class="bar" role="img" aria-label="${Math.min(c,g)} of ${g} ${LT[k][1]}"><i style="width:${Math.min(100,Math.round(100*c/g))}%"></i></span>`:""}</div>
 ${ctl?`<div class="lgc">${g?`<button class="btn sm" data-a="lgo" data-k="${k}" aria-expanded="${s.lgo===k}">${ic("pen")}change ${LT[k][0]} goal</button>`:`<button class="btn sm" data-a="lgset" data-k="${k}">${ic("plus")}set a ${LT[k][0]} goal</button>`}
 ${g&&s.lgo===k?`<div class="stp"><button class="ib sb" data-a="lgstep" data-k="${k}" data-v="-1" aria-label="lower the ${LT[k][0]} goal"${g>1?"":" disabled"}>−</button><b>${nOf(g,k)}</b><button class="ib sb" data-a="lgstep" data-k="${k}" data-v="1" aria-label="raise the ${LT[k][0]} goal"${g<99?"":" disabled"}>+</button></div><button class="btn sm" data-a="lgclr" data-k="${k}">no goal</button>`:""}</div>`:""}</div>`}
const lrow=(e,i)=>`<li class="le" data-id="${esc(e.id)}">${lsticker(e.k,i%2?5:-6)}<div><p class="lti">${esc(e.t)}</p><p class="lme"><span>${LT[e.k][0]} · ${ldate(e.d)}</span>${e.r?`<span class="lhs" role="img" aria-label="${e.r} of 5 hearts">${[1,2,3,4,5].map(j=>heart(j<=e.r)).join("")}</span>`:""}</p>${e.n?`<p class="lno">${esc(e.n)}</p>`:""}</div><button class="ib" data-a="ledit" data-k="${esc(e.id)}" aria-label="edit ${esc(e.t)}"><span class="pen">${ic("pen")}</span></button></li>`;
function lform(s){const d=s.ldraft,ed=!!d.id;
 return `<form class="addf lform" data-f="log" aria-label="${ed?"edit this entry":"add a finished book or project"}"><p class="gl" style="margin:0">${ed?"edit":"just finished"}</p>
 <label>title<input name="t" data-a="ldin" data-f="t" maxlength="80" required autocomplete="off" placeholder="e.g. The Lighthouse Baker" value="${esc(d.t)}"></label>
 <div class="lfr"><div class="seg" role="group" aria-label="type">${LK.map(k=>`<button type="button" data-a="ltype" data-v="${k}" aria-pressed="${d.k===k}">${LT[k][0]}</button>`).join("")}</div>
 <label>date finished<input type="date" name="d" data-a="ldin" data-f="d" required min="${s.lymin}-01-01" max="${s.today}" value="${esc(d.d)}"></label></div>
 <div><span class="lab2">rating <small>(optional, tap again to clear)</small></span><div class="lrt" role="group" aria-label="rating">${[1,2,3,4,5].map(j=>`<button type="button" class="lrb" data-a="lrate" data-v="${j}" aria-pressed="${d.r===j}" aria-label="${j} heart${j>1?"s":""}">${heart(j<=d.r)}</button>`).join("")}</div></div>
 <label><span>note <small>(optional)</small></span><textarea name="n" data-a="ldin" data-f="n" maxlength="200" rows="2" placeholder="what you thought, in a line or two">${esc(d.n)}</textarea></label>
 ${s.lgerr?`<p class="err" role="alert">${esc(s.lgerr)}</p>`:""}
 <div class="btns"><button class="btn pri" type="submit">${ic("check")}${ed?"save":"add it"}</button><button class="btn" type="button" data-a="lx">cancel</button>${ed?`<button class="btn dng" type="button" data-a="ldel" data-k="${esc(d.id)}" style="margin-left:auto">${ic("trash")}delete</button>`:""}</div></form>`}
function logView(s){const y=s.ly,f=s.lf,inY=s.log.filter(e=>lyear(e)===y),L=inY.filter(e=>f==="all"||e.k===f).sort((a,b)=>b.d.localeCompare(a.d)||(a.id<b.id?1:-1)),W=LK.filter(k=>won(s,y,k)),dr=s.ldraft;
 const empty=()=>`<div class="eempty"><div class="pdogs">${frontDog("brown")}${frontDog("cream")}</div><p style="margin:0">${inY.length?`No ${LT[f][1]} finished in ${y}.`:`Nothing finished in ${y}${y>+s.today.slice(0,4)?" yet":""}.`}</p><p class="cap" style="margin:0">Add a book or a project the day you finish it.</p></div>`;
 return `${topBar(s,"log")}<div class="pg one" style="margin-top:14px"><span class="wt c" aria-hidden="true"></span>
 <div class="mh"><h3 class="hi sm" style="margin:0">finished</h3><span class="lyr" role="group" aria-label="year"><button class="nb" data-a="lyear" data-v="-1" aria-label="previous year"${y>s.lymin?"":" disabled"}>${ic("chevL")}</button><b>${y}</b><button class="nb" data-a="lyear" data-v="1" aria-label="next year"${y<s.lymax?"":" disabled"}>${ic("chevR")}</button></span></div>
 ${W.length?`<div class="lcel"><svg class="ros${s.lwin?" win":""}" viewBox="-24 -24 48 56" aria-hidden="true" overflow="visible"><g filter="url(#dc)">${CH.rosette}</g></svg><p><b>goal reached!</b>${W.map(k=>`${nOf(lcnt(s,y,k),k)} in ${y}`).join(" and ")}</p><span class="pdogs" aria-hidden="true">${frontDog("brown",{hat:1})}${frontDog("cream",{hat:1})}</span></div>`:""}
 <div class="lg"><section class="lsum" aria-label="counts and goals for ${y}"><span class="wt b" aria-hidden="true"></span>${H(y+" so far")}${LK.map(k=>ltRow(s,y,k,1)).join("")}<p class="cap">Goals are optional, one per type for each year.</p></section>
 <div class="lmain"><div class="lbar"><div class="chips" role="group" aria-label="show">${[["all","all"],["book","books"],["project","projects"]].map(([k,l])=>`<button data-a="lfilt" data-k="${k}" aria-pressed="${f===k}">${l}</button>`).join("")}</div><button class="btn pri" data-a="ladd">${ic("plus")}add one</button></div>
 ${dr&&!dr.id?lform(s):""}${L.length?`<ul class="llist" aria-label="finished in ${y}, newest first">${L.map((e,i)=>dr&&dr.id===e.id?`<li class="le open">${lform(s)}</li>`:lrow(e,i)).join("")}</ul>`:empty()}</div></div></div>`}
/* ---------------- sticker game (feature "stickers"): the month page, a sticker per row, the collection ---------------- */
const STF=[["all","all"],["open","unlocked"],["star","for stars"],["streak","streak"],["mine","my pictures"],["friends","friends"],["things","little things"]];
const HOW=s=>[["Good days",`Do at least half of your plan${s.hasCycle?", or one thing on a period day":""}. Everything else grows from good days.`],
 ...PRIV.length?[["Stars",`A good day gives 1 star, a day with everything done gives 2. ${PRICE} stars open any picture marked with stars. You choose which, and it stays yours.`],
 ["Streaks","Pictures with a dashed border open when you have enough good days in a row. If the streak breaks they lock, and a new streak opens them again."]]:[],
 ["Rest days","Every 7 days of a streak earn a rest day, and you can keep 2. If you miss a day, one is used and your streak goes on."],
 ["Surprise packs",`${WEEK} good days in one week, Monday to Sunday, give you a pack with ${PACK} new stickers. You never get the same one twice. The first pack is a gift.`],
 ...PRIV.length?[["Looks",`Tick a row and the picture on it is worn once more. After ${LOOKS.glitter} times it gets glitter, then holo at ${LOOKS.holo}, gold at ${LOOKS.gold} and a heart at ${LOOKS.heart}. Tap "looks" under a picture to pick one.`]]:[],
 ["Your page","Every month has an empty page. Tap a sticker to add it, then drag it. What is on a page stays there."]];
function stickerView(s){const all=catalog(s).list.filter(x=>x.set!=="mine"||PRIV[x.pic]),L=all.filter(x=>!x.base),lk=all.filter(x=>x.base&&openIt(s,x)).length,by=catalog(s).by,st=s.stats,op=L.filter(x=>openIt(s,x)),n=st.streak,W=s.wallet,nx=L.find(x=>isStreak(x)&&!openIt(s,x)),stl=L.some(x=>x.rule[0]==="star"&&!openIt(s,x));
 const m=(s.pgm||s.today).slice(0,7),page=Object.entries((s.album.pages||{})[m]||{}).filter(([,q])=>by.has(q.s)&&(by.get(q.s).src||PRIV[by.get(q.s).pic])).sort((a,b)=>(a[1].o||0)-(b[1].o||0)),sel=page.find(([i])=>i===s.pgi);
 const pageV=`<section aria-label="sticker page"><div class="mh">${H(`${MON[+m.slice(5)-1]} ${m.slice(0,4)}`)}<span class="mnav"><button class="nb" data-a="pgmonth" data-v="-1" aria-label="previous month">${ic("chevL")}</button><button class="nb" data-a="pgmonth" data-v="1" aria-label="next month"${m<s.today.slice(0,7)?"":" disabled"}>${ic("chevR")}</button></span></div>
 <div class="spage">${page.length?"":`<p>An empty page. Tap a sticker below to put it here, then drag it.</p>`}${page.map(([i,q])=>`<button class="sit${i===s.pgi?" sel":""}" data-drag data-a="pgsel" data-i="${esc(i)}" aria-pressed="${i===s.pgi}" aria-label="${esc(by.get(q.s).name)}, arrow keys move it" style="left:${q.x/10}%;top:${q.y/10}%;--r:${q.r||0}deg;--z:${(q.z||100)/100}">${catArt(by.get(q.s),"x")}</button>`).join("")}</div>
 <div class="btns stt" role="group" aria-label="the chosen sticker">${sel?[["big","bigger"],["small","smaller"],["left","turn left"],["right","turn right"],["front","to front"],...((by.get(sel[1].s).base||by.get(sel[1].s)).looks||[]).filter(y=>openIt(s,y)).length>1?[["look","next look"]]:[],["del","take off"]].map(([v,l])=>`<button class="btn sm" data-a="pgset" data-v="${v}">${l}</button>`).join(""):`<p class="cap" style="margin:0">${page.length?"Tap a sticker to resize or turn it.":`${op.length} stickers to choose from.`}</p>`}</div>
 <div class="tray" data-keep="tray" role="group" aria-label="unlocked stickers">${op.map(x=>looked(s,x)).map(x=>`<button data-a="pgadd" data-v="${x.id}" aria-label="add ${esc(x.name)}">${catArt(x,"x")}</button>`).join("")}</div></section>`;
 const rowsV=`<section aria-label="sticker of each row">${H("which sticker goes where")}<ul class="strl">${s.plan.filter(r=>r.kind!=="info"&&r.kind!=="dogs").map((r,i)=>{const x=r.st&&by.get(r.st),o=s.strk===r.k,L=esc(r.l);
  return `<li><div><span class="tst">${rowArt(s,r,i)}</span><p><b>${L}</b><small>${x?openIt(s,x)?esc(x.name):`${esc(x.name)} is locked: ${ruleTxt(x)}`:"automatic"}</small></p><button class="btn sm" data-a="strows" data-k="${esc(r.k)}" aria-expanded="${o}" aria-label="change the sticker of ${L}">change</button></div>${o?`<div class="tray wrap" data-keep="pick" role="group" aria-label="sticker for ${L}"><button data-a="stset" data-k="${esc(r.k)}" data-v="">auto</button>${op.map(y=>`<button data-a="stset" data-k="${esc(r.k)}" data-v="${y.id}" aria-pressed="${r.st===y.id}" aria-label="${esc(y.name)}">${catArt(looked(s,y),"x")}</button>`).join("")}</div>`:""}</li>`}).join("")}</ul></section>`;
 const f=STF.some(x=>x[0]===s.stf)?s.stf:"all",show=f==="open"?op:f==="star"?L.filter(x=>x.rule[0]==="star"):f==="streak"?L.filter(isStreak):f==="all"?L:L.filter(x=>x.set===f);
 // the looks of one picture: tap an earned one to use it everywhere
 const bar=x=>{const [k,n]=x.rule,v=Math.min(n,k==="streak"?st.streak:k==="star"?W.stars:wornCount(x,s.album));return n?`<span class="bar" role="img" aria-label="${v} of ${n}"><i style="width:${Math.round(100*v/n)}%"></i></span>`:""};
 const looks=x=>`<li class="lks"><b>Which look of ${esc(x.name)}?</b><div>${x.looks.map(y=>{const o=openIt(s,y),u=looked(s,x)===y,n=y.fin||"plain";return `<button class="${o?"":"lock"}" data-a="stlook" data-v="${y.id}" aria-pressed="${u}"${o?"":" disabled"}>${catArt(y,"x")}<b>${n}</b><small>${o?u?"in use":"use this":isEarned(y,st,s.album)?"open the picture first":ruleTxt(y)}</small>${isEarned(y,st,s.album)?"":bar(y)}</button>`}).join("")}</div></li>`;
 const cell=x=>{const o=openIt(s,x),k=isStreak(x),can=!o&&x.rule[0]==="star"&&W.stars>=PRICE;return `<li class="${o?"":can?"can":"lock"}${k?" sk":""}">${catArt(looked(s,x),"x")}<b>${esc(x.name)}</b><small>${o&&!k?x.rule[0]==="open"?"from the start":"yours to keep":ruleTxt(x)}</small>${o?k?`<small class="tag ok">while it lasts</small>`:"":bar(x)}${can?`<button class="btn sm pri" data-a="stbuy" data-v="${x.id}" aria-label="open ${esc(x.name)} for ${PRICE} stars">open it</button>`:""}${x.looks&&o?`<button class="btn sm" data-a="stlooks" data-k="${x.id}" aria-expanded="${s.stv===x.id}" aria-label="looks of ${esc(x.name)}">looks ${x.looks.filter(y=>openIt(s,y)).length}/${x.looks.length}</button>`:""}</li>${x.looks&&o&&s.stv===x.id?looks(x):""}`};
 return `${topBar(s,"stickers")}<div class="pg one" style="margin-top:14px"><span class="wt c" aria-hidden="true"></span>
 <div class="gt">
 <div><span class="big num">${n}</span><p><b>${n===1?"day":"days"} in a row</b><small>${st.rested&&st.rested>=addDays(s.today,-2)?"a rest day saved your streak":`${st.rest} of 2 rest days`}${nx?`<br>${nx.rule[1]-n} more ${nx.rule[1]-n===1?"day opens":"days open"} ${esc(nx.name)}`:""}</small></p></div>
 ${PRIV.length?`<div><span class="big num">${W.stars}</span><p><b>${W.stars===1?"star":"stars"}</b><small>${!stl?"every star picture is yours":W.stars>=PRICE?"enough for a picture":`${PRICE-W.stars} more for a picture`}</small>${stl&&W.stars>=PRICE?`<button class="btn sm pri" data-a="stfilter" data-k="star" data-to=".coll">choose one</button>`:""}</p></div>`:""}
 <div><span class="big num">${W.packs||Math.min(WEEK,st.week)+"/"+WEEK}</span><p><b>${W.packs?W.packs===1?"pack to open":"packs to open":"good days this week"}</b><small>${W.packs?"2 surprise stickers inside":`${WEEK} give a surprise pack`}</small>${W.packs?`<button class="btn sm pri" data-a="stpack">open a pack</button>`:""}</p></div></div>
 ${s.stpk?`<div class="gp" role="status"><b>You got</b><div>${s.stpk.map(i=>by.get(i)).filter(Boolean).map(x=>`<span>${catArt(x,"x")}${esc(x.name)}</span>`).join("")}</div><button class="btn sm" data-a="stpack" data-v="x">put them in my book</button></div>`:""}
 <div class="gh"><p class="cap">${op.length} of ${L.length} stickers unlocked${PRIV.length?` · ${lk} ${lk===1?"look":"looks"}`:""}</p><button class="btn sm" data-a="sthelp" aria-expanded="${!!s.sthp}">how it works</button></div>
 ${s.sthp?`<section class="ghow" aria-label="how it works"><dl>${HOW(s).map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl><p class="cap">Counting since ${ldate(st.start)}.</p><button class="btn sm" data-a="sthelp">got it</button></section>`:""}
 <div class="stg">${pageV}${rowsV}</div>
 <section class="coll" aria-label="collection">${H("collection")}<div class="chips" role="group" aria-label="show">${STF.filter(([k])=>k!=="mine"||PRIV.length).map(([k,l])=>`<button data-a="stfilter" data-k="${k}" aria-pressed="${f===k}">${l}</button>`).join("")}</div><ul class="stc">${show.map(cell).join("")}</ul></section></div>`}
/* ---------------- period tracker (feature "cycle"): the model is cycle.mjs, this only shows it ---------------- */
const cdate=d=>`${DAYN[weekday(d)]} ${ldate(d)}`,crange=(a,b)=>a===b?ldate(a):a.slice(0,7)===b.slice(0,7)?`${+a.slice(8)}–${ldate(b)}`:`${ldate(a)} – ${ldate(b)}`,pct=x=>x>0&&x<.01?"under 1%":Math.round(100*x)+"%";
const CDROP=`<svg class="cdrop" viewBox="0 0 24 24" aria-hidden="true">${DROP}</svg>`;
const give=n=>`give or take ${nOf2(n.near,"day")}`;
// [headline, detail] for today
function cycleNow(s){const p=s.cycle.pause?null:predict(s.cycle,s.today),L=periodsOf(s.cycle);
 if(!L.length)return ["Your cycle","Add the last 2 or 3 months for a good first forecast, or just start with this month."];
 if(!p)return ["Forecast is paused","You can still log periods."];
 if(p.stale)return ["No forecast right now",`Your last logged period started ${p.day-1} days ago. Log the latest one to start again.`];
 const n=p.next[0],r=`best guess ${cdate(n.mid)}, ${give(n)}`;
 if(p.open)return [`Period, day ${p.day}`,`Yours usually last about ${nOf2(p.bleed,"day")}.`];
 if(p.late>0)return [`${nOf2(p.late,"day")} later than usual`,"It could start any day. If it came and you forgot, add it below."];
 if(p.until<=1)return ["Could start any day now",r];
 const fe=p.chance(s.today).fertile;return [`About ${p.until} days to go`,r+(fe>=.5?" · probably a fertile day today":fe>=.2?" · possibly a fertile day today":"")]}
const cycleLine=s=>{const [h,d]=cycleNow(s);return `<section class="full cyline" aria-label="cycle">${CDROP}<p><b>${esc(h)}</b><span>${esc(d)}</span></p><button class="btn sm" data-a="go" data-k="cycle">open</button></section>`};
function cycleForm(s){const d=s.cydraft,many=d.rows.length>1;
 return `<form class="addf cyf" data-f="cysave" aria-label="${d.id?"edit this period":"add past periods"}"><p class="gl" style="margin:0">${d.id?"edit":many?"your last periods":"add a period"}</p>
 ${many?`<p class="cap" style="margin:0">The last 2 or 3 months make the first forecast much better. Everything here is optional: rough dates are fine, and you can leave rows empty.</p>`:""}
 ${d.rows.map((q,i)=>`<div class="cyr"><label>${many?["latest: ","one before: ","before that: "][i]||"":""}first day<input type="date" name="s${i}" data-a="cyin" data-i="${i}" data-f="s" max="${s.today}" value="${esc(q.s)}"${many?"":" required"}></label>${many?`<label><span>days it lasted <small>(optional)</small></span><input type="number" inputmode="numeric" name="n${i}" data-a="cyin" data-i="${i}" data-f="n" min="1" max="15" value="${esc(q.n)}"></label>`:`<label><span>last day <small>(optional)</small></span><input type="date" name="e${i}" data-a="cyin" data-i="${i}" data-f="e" max="${s.today}" value="${esc(q.e)}"></label>`}</div>`).join("")}
 ${s.cyerr?`<p class="err" role="alert">${esc(s.cyerr)}</p>`:""}
 <div class="btns"><button class="btn pri" type="submit">${ic("check")}save</button><button class="btn" type="button" data-a="cyx">${many?"skip, start from this month":"cancel"}</button>${d.id?`<button class="btn dng" type="button" data-a="cydel" data-k="${esc(d.id)}" style="margin-left:auto">${ic("trash")}delete</button>`:""}</div></form>`}
function cycleMonth(s,p,L){const m=(s.cym||s.today).slice(0,8)+"01",y=+m.slice(0,4),mo=+m.slice(5,7),n=new Date(Date.UTC(y,mo,0)).getUTCDate();
 const logged=d=>L.find((x,i)=>d>=x.s&&(x.e?d<=x.e:d===x.s||p&&p.open&&i===L.length-1&&d<=s.today)),ovd=p?p.ovs.map(o=>o.day):[];
 const cells=[...Array(n)].map((_,i)=>{const d=m.slice(0,8)+String(i+1).padStart(2,"0"),on=logged(d),c=p&&d>=L[L.length-1].s?p.chance(d):{bleed:0,fertile:0,ov:0},mk=on||!p||d<s.today?0:p.mark(d),fe=on||!p||!p.isFertile(d)?0:c.fertile,ov=ovd.includes(d)&&!on;
  const say=[on?"period":"",mk?mk>1?"period expected":"period possible":"",fe?`fertile ${pct(c.fertile)} likely`:"",ov?"best guess for ovulation":""].filter(Boolean).join(", ");
  return `<button class="cd${on?" on":mk>1?" exp":mk?" may":""}${d===s.today?" today":""}${s.cyd===d?" sel":""}" data-a="cyday" data-v="${d}" aria-pressed="${s.cyd===d}" aria-label="${cdate(d)}${say?": "+say:""}" style="--fe:${Math.min(1,.25+fe).toFixed(2)}"><span>${i+1}</span>${ov?`<i class="ov" aria-hidden="true"></i>`:fe?`<i class="fe" aria-hidden="true"></i>`:""}</button>`}).join("");
 const q=s.cyd,on=q&&logged(q),c=q&&p&&q>=L[L.length-1].s?p.chance(q):null,last=L[L.length-1];
 const sel=q?`<div class="cysel"><p><b>${cdate(q)}</b>${on?"A logged period day.":c?`Period ${pct(c.bleed)} · fertile ${pct(c.fertile)} · ovulation ${pct(c.ov)}`:"Nothing logged on this day."}</p>${q<=s.today?`<div class="btns">${on?`<button class="btn sm" data-a="cyform" data-k="${on.s}">${ic("pen")}edit this period</button>`:`<button class="btn sm" data-a="cystart" data-v="${q}">period started here</button>`}${last&&!last.e&&q>=last.s?`<button class="btn sm" data-a="cyend" data-v="${q}">this was the last day</button>`:""}</div>`:""}</div>`:`<p class="cap">Tap a day to see its chances or to log it.</p>`;
 return `<div class="mh">${H(MON[mo-1]+" "+y)}<span class="mnav"><button class="nb" data-a="cymonth" data-v="-1" aria-label="previous month">${ic("chevL")}</button><button class="nb" data-a="cymonth" data-v="1" aria-label="next month">${ic("chevR")}</button></span></div>
 <div class="month cym">${MH.map(x=>`<span class="h" aria-hidden="true">${x}</span>`).join("")}${"<span></span>".repeat(weekday(m))}${cells}</div>
 <p class="cyleg" aria-hidden="true"><span><i class="k on"></i>logged</span><span><i class="k exp"></i>expected</span><span><i class="k may"></i>may move to</span><span><i class="k fe"></i>fertile</span><span><i class="k ov"></i>ovulation, best guess</span></p>${sel}`}
const CNOTE={gap:x=>`${x.n} days between ${ldate(x.s)} and ${ldate(x.e)}. Did you forget to log one in between? The forecast already allows for it.`,
 short:()=>"Most of your cycles are under 24 days. That is shorter than usual, so it is worth mentioning to a doctor.",
 long:()=>"Most of your cycles are over 38 days. That is longer than usual, so it is worth mentioning to a doctor.",
 heavy:()=>"A recent period lasted more than 8 days. If that keeps happening, it is worth mentioning to a doctor.",
 none:x=>`No period logged for ${x.n} days. If you didn't just forget to log it, it is worth seeing a doctor.`};
function cycleView(s){const L=periodsOf(s.cycle),p=s.cycle.pause?null:predict(s.cycle,s.today),[h,d]=cycleNow(s),last=L[L.length-1],[hit,of]=p?trackRecord(s.cycle):[0,0],N=notesOf(s.cycle,s.today),dr=s.cydraft;
 const acts=`<div class="btns">${!last||last.s<=addDays(s.today,-10)?`<button class="btn pri" data-a="cystart">${CDROP}it started today</button>`:""}${last&&!last.e&&last.s>addDays(s.today,-15)?`<button class="btn pri" data-a="cyend">today is the last day</button>`:""}<button class="btn" data-a="cyform"${L.length?"":' data-v="3"'}>${ic("plus")}add past ${L.length?"period":"periods"}</button></div>`;
 return `${topBar(s,"cycle")}<div class="pg one" style="margin-top:14px"><span class="wt c" aria-hidden="true"></span>
 <div class="cyhead"><span class="big" aria-hidden="true">${CDROP}</span><div><h3 class="hi sm" style="margin:0">${esc(h)}</h3><p>${esc(d)}</p></div></div>${acts}${dr&&!dr.id?cycleForm(s):""}
 <div class="cyg"><section aria-label="calendar">${cycleMonth(s,p,L)}</section>
 <div class="cyside">${p&&!p.stale?`<section aria-label="coming up">${H("coming up")}<ol class="cyn">${p.next.map((n,i)=>`<li><b>${cdate(n.mid)}</b><span>${give(n)}</span>${p.ovs[i].day<s.today?"":`<small>fertile around ${crange(p.ovs[i].from,p.ovs[i].day)} · ovulation near ${ldate(p.ovs[i].day)}</small>`}</li>`).join("")}</ol>
 <p class="cap">About 7 times in 10 the real start is no further off than that. Fertile days and ovulation are a guess from dates only: <b>not birth control</b>.</p></section>`:""}
 ${p&&p.cycles>=3&&p.year.length>3?`<section aria-label="the year ahead">${H("the year ahead")}<ol class="cyy">${p.year.map(n=>`<li><b>${cdate(n.mid)}</b><small>${n.mid.slice(0,4)} · ± ${nOf2(n.near,"day")}</small></li>`).join("")}</ol>
 <p class="cap">First days. The further away, the rougher; every period you log moves the rest and makes them closer.</p></section>`:""}
 ${p?`<section aria-label="your pattern">${H("your pattern")}<dl class="kv"><div><dt>usual cycle</dt><dd>${p.cycles?`about ${p.typical} days`:"not known yet"}</dd></div><div><dt>usual period</dt><dd>about ${nOf2(p.bleed,"day")}</dd></div><div><dt>changes by</dt><dd>${p.cycles<2?"not known yet":p.spread<2?"very little":p.spread<4?"a few days":"a lot, so the dates are rough"}</dd></div>${of>=2?`<div><dt>past forecasts</dt><dd>${hit} of ${of} within 2 days</dd></div>`:""}</dl>${p.cycles<3?`<p class="cap">Based on ${nOf2(p.n,"period")}. More past dates make it sharper.</p>`:""}</section>`:""}
 ${N.length?`<section aria-label="worth a look">${H("worth a look")}<ul class="cynotes">${N.map(x=>`<li>${esc(CNOTE[x.k](x))}</li>`).join("")}</ul></section>`:""}
 ${L.length?`<section aria-label="logged periods">${H("logged")}<ul class="cyl">${[...L].reverse().map(x=>dr&&dr.id===x.s?`<li class="open">${cycleForm(s)}</li>`:`<li><span><b>${crange(x.s,x.e||x.s)}</b> ${x.s.slice(0,4)}<small>${[x.n?nOf2(x.n,"day"):"no last day",x.gap?`next one ${x.gap} days later`:""].filter(Boolean).join(" · ")}</small></span><button class="ib" data-a="cyform" data-k="${x.s}" aria-label="edit the period of ${ldate(x.s)}"><span class="pen">${ic("pen")}</span></button></li>`).join("")}</ul></section>
 <p class="cap">Only phones paired as you show this page. It is not in the CSV; the backup file does include it. <button class="lk" data-a="cypause">${s.cycle.pause?"resume the forecast":"pause the forecast"}</button></p>`:""}</div></div></div>`}
/* ---------------- 6 · edit plan: one line per row, one editor at a time ---------------- */
const KT=[["tick","tick","tick"],["list","list","list"],["count","counter","count"],["timed","timed","timer"],["opt","optional","opt"],["info","no tick","info"]];
const KTD=[...KT,["dogs","dog paws","paw"]]; // the shared dogs row: offered only on a row that is one
const kic=k=>`<span class="kic" aria-hidden="true">${k==="dogs"?PAW:ic((KT.find(x=>x[0]===k)||KT[0])[2])}</span>`;
const BX=`<span class="bx"><svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I.check}</svg></span>`;
function chipsOf(s,r){const c=[],lk=(r.links||[]).length;
 if(r.kind==="list")c.push(`${(r.items||[]).length} items`);if(r.kind==="count")c.push(`${r.n} ${esc(r.unit)}`);if(r.kind==="timed")c.push(`${r.min} min`);
 if(r.kind==="opt")c.push("optional");if(r.kind==="info")c.push("no tick");
 if(counted(r)&&r.streak)c.push("streak");if(counted(r)&&r.goal)c.push(`${r.goal}/week`);if(r.start||r.end)c.push(spanTxt(r));
 const d=daysTxt(r.days);if(d!=="every day")c.push(d);if(r.types&&r.types.length)c.push(esc(r.types.map(t=>(s.types.find(x=>x[0]===t)||[t,t])[1]).join(" / ")));if(r.note)c.push("note");if(lk)c.push(lk+" link"+(lk>1?"s":""));
 return c.map(x=>`<i class="ch">${x}</i>`).join("")+(r.shared?'<i class="ch sh">shared</i>':"")}
const step=(a,k,lab,val,dec,inc)=>`<div class="stp"><span class="lab">${lab}</span><button class="ib sb" data-a="${a}" data-k="${k}" data-v="-1" aria-label="less: ${lab}"${dec?"":" disabled"}>−</button><b>${val}</b><button class="ib sb" data-a="${a}" data-k="${k}" data-v="1" aria-label="more: ${lab}"${inc?"":" disabled"}>+</button></div>`;
function editor(s,r,inline){const k=r.k,L=esc(r.l),d=r.days||ALL,dj=d.join(""),lk=r.links||[];
 const spec=r.kind==="list"?`<p class="gl" style="text-transform:none;letter-spacing:0">usual items · each day starts with these</p><div class="tpl">${(r.items||[]).map((x,j)=>`<div class="row"><input data-a="eitem" data-k="${k}" data-i="${j}" value="${esc(x)}" maxlength="40" aria-label="item ${j+1}"><button class="ib" data-a="eirm" data-k="${k}" data-i="${j}" aria-label="remove ${esc(x)}">${ic("x")}</button></div>`).join("")}
   <form class="row" data-f="eiadd" data-k="${k}"><input name="l" data-k="${k}" maxlength="40" placeholder="add an item" aria-label="add a usual item"><button class="ib" type="submit" aria-label="add the item">${ic("plus")}</button></form></div>`
  :r.kind==="count"?`${step("egn",k,"goal",`${r.n} a day`,r.n>1,r.n<30)}<label class="fld">counting<input data-a="ef" data-k="${k}" data-v="unit" maxlength="16" value="${esc(r.unit)}" placeholder="e.g. glasses"></label>`
  :r.kind==="timed"?`${step("emin",k,"length",`${r.min} min`,r.min>5,r.min<120)}<p class="cap" style="margin:0">The ▶ button runs the timer; the row ticks itself when it ends.</p>`
  :r.kind==="dogs"?`<p class="cap" style="margin:0">Four paws a day: morning, lunch, after work, before bed.</p>`:"";
 return `<div class="edb">${inline?"":`<div class="edh"><h4>${L||"new row"}</h4><button class="ib" data-a="esave" data-k="${k}" aria-label="close the editor">${ic("x")}</button></div>`}
 <div class="eg1"><label class="fld">name<input data-a="ef" data-k="${k}" data-v="l" maxlength="40" required value="${L}"></label><label class="fld">time<input data-a="ef" data-k="${k}" data-v="t" maxlength="12" value="${esc(r.t)}" placeholder="any time"></label></div>
 <section class="grp" aria-label="type"><h5 class="gl">type</h5><div class="kinds" role="group" aria-label="type of ${L}">${(r.kind==="dogs"?KTD:KT).map(([v,l])=>`<button class="kb" data-a="etype" data-k="${k}" data-v="${v}" aria-pressed="${r.kind===v}">${kic(v)}${l}</button>`).join("")}</div>${spec}</section>
 ${counted(r)?`<section class="grp" aria-label="tracking"><h5 class="gl">tracking</h5><button class="chk" data-a="eflag" data-k="${k}" data-v="streak" aria-pressed="${!!r.streak}">${BX}count it for a streak</button>${step("egoal",k,"weekly goal",r.goal?`${r.goal} a week`:"off",r.goal>0,(r.goal||0)<7)}</section>`:""}
 <section class="grp" aria-label="repeats"><h5 class="gl">repeats</h5><div class="seg" role="group" aria-label="quick pick">${[["all","every day","0123456"],["wd","weekdays","01234"],["we","weekends","56"]].map(([v,l,j])=>`<button data-a="edays" data-k="${k}" data-v="${v}" aria-pressed="${dj===j}">${l}</button>`).join("")}</div>
  <div class="days2" role="group" aria-label="days for ${L}">${DAYN.map((x,j)=>`<button data-a="eday" data-k="${k}" data-v="${j}" aria-pressed="${d.includes(j)}" aria-label="${x}">${x.slice(0,2)}</button>`).join("")}</div></section>
 <section class="grp" aria-label="day types"><h5 class="gl">day types</h5><p class="cap" style="margin:0">Show it only on these kinds of day. None ticked: every kind.</p><div class="tys" role="group" aria-label="day types for ${L}">${s.types.map(([v,l])=>`<button class="chk" data-a="etypes" data-k="${k}" data-v="${esc(v)}" aria-pressed="${(r.types||[]).includes(v)}">${BX}${esc(l)}</button>`).join("")}</div></section>
 ${s.other||r.shared?`<section class="grp" aria-label="who sees it"><h5 class="gl">who sees it</h5><div class="seg" role="group" aria-label="who sees ${L}"><button data-a="eshare" data-k="${k}" data-v="0" aria-pressed="${!r.shared}">just me</button><button data-a="eshare" data-k="${k}" data-v="1" aria-pressed="${!!r.shared}">shared${s.other?" with "+esc(s.other.name):""}</button></div></section>`:""}
 <section class="grp" aria-label="note and links"><h5 class="gl">note and links</h5><textarea data-a="ef" data-k="${k}" data-v="note" maxlength="140" aria-label="note for ${L}" placeholder="something to remember, e.g. what to buy it for">${esc(r.note)}</textarea>
  ${lk.length?`<ul class="lks">${lk.map((u,j)=>`<li><span>${esc(linkLabel(u))}</span><button class="ib" data-a="elrm" data-k="${k}" data-i="${j}" aria-label="remove link ${esc(linkLabel(u))}">${ic("x")}</button></li>`).join("")}</ul>`:""}
  <form class="ladd" data-f="link" data-k="${k}"><input name="u" data-a="lin" data-k="${k}" inputmode="url" autocomplete="off" maxlength="300" placeholder="paste a link" aria-label="add a link"${s.lerr?' aria-invalid="true" aria-describedby="lerr"':""}><button class="btn sm" type="submit">${ic("link")}add link</button></form>
  ${s.lerr?`<p class="err" id="lerr" role="alert">${esc(s.lerr)}</p>`:""}</section>
 <div class="edf"><button class="btn dng sm" data-a="rm" data-k="${k}">${ic("trash")}delete row</button><button class="btn pri" data-a="esave" data-k="${k}">${ic("check")}done</button></div></div>`}
function erow(s,r,i,nw){const ed=s.editing===r.k,L=esc(r.l);
 return `<li class="erow${ed?" open":""}${s.dragK===r.k?" drag":""}" data-k="${r.k}" style="--rc:${RC[i%7]}"><button class="grab" data-a="grab" data-k="${r.k}" aria-label="move ${L}: drag, or use the up and down arrow keys">${GRIP}</button>
 <button class="eopen" data-a="edit" data-k="${r.k}" aria-expanded="${ed}" aria-label="edit ${L}"><span class="tm">${esc(r.t)||"any time"}</span>${kic(r.kind)}<span class="l">${L}</span><span class="chs">${chipsOf(s,r)}</span><span class="pen" aria-hidden="true">${ic("pen")}</span></button>
 ${ed&&nw?`<div class="ed">${editor(s,r,1)}</div>`:""}</li>`}
function editView(s,nw){const cur=s.plan.find(r=>r.k===s.editing);
 return `${topBar(s,"edit")}<div class="pg one" style="margin-top:14px"><span class="wt a" aria-hidden="true"></span>
 <div class="eh"><h3 class="hi sm" style="margin:0">edit plan</h3><p class="hint" style="margin:0">Tap a row to change it. Drag the dots to move it. Changes show on every day, past days too. Done % for days more than a week old stays as it was.${s.other?` A row shared with ${esc(s.other.name)} shows on both plans.`:""}</p>
 <div class="btns"><button class="btn pri" data-a="go" data-k="day">${ic("check")}back to today</button><button class="btn" data-a="reset">${ic("reset")}reset to the starter plan</button></div></div>
 <div class="eg"><div><ol class="elist">${s.plan.map((r,i)=>erow(s,r,i,nw)).join("")}</ol><button class="add" data-a="newrow">${ic("plus")}add a row</button></div>
 ${nw?"":`<aside class="eside" aria-label="row editor"><span class="wt" aria-hidden="true"></span>${cur?editor(s,cur):`<div class="eempty"><div class="pdogs">${frontDog("brown")}${frontDog("cream")}</div><p style="margin:0">Pick a row on the left to change it.</p></div>`}</aside>`}</div></div>`}
/* ---------------- 8-10 · picker, pairing, devices ---------------- */
const pickView=s=>`<div class="pk"><div class="pkpg"><span class="rings" aria-hidden="true"></span><span class="wt a" aria-hidden="true"></span><h3>Who's planning today?</h3><div class="pdogs">${frontDog("brown")}${frontDog("cream")}</div>
 <div class="who">${s.profiles.map((p,i)=>`<button class="${i%2?"r":"a"}" data-a="who" data-k="${esc(p.id)}"><span class="av">${sticker(p.style==="diary"?"heart":"star","x")}</span><b>${esc(p.name)}</b><small>open ${esc(p.name)}'s day</small></button>`).join("")}</div>
 <p class="ft2">This device is paired for ${s.profiles.map(p=>esc(p.name)).join(" and ")}. Nobody else can sign in.</p></div></div>`;
const gateLogo=`<span class="big">${ICON(PINK)}</span>`;
const unpairedView=s=>`<div class="pg one gate"><span class="wt a" aria-hidden="true"></span>${gateLogo}<h3 class="hi">This device isn't paired yet</h3><div class="pdogs">${frontDog("brown")}${frontDog("cream")}</div>
 <p>This app only opens on devices that someone with access has paired. There is no sign-up and no password to remember.</p>
 <ol class="steps"><li>Ask someone who has access for a pairing link.</li><li>They make one in <b>my devices → pair a new device</b>.</li><li>Open the link, or scan its QR code, on this device. Or paste it here.</li></ol>
 <form class="addf" data-f="paste"><label>pairing link<input name="link" autocomplete="off" required placeholder="paste the link"${s.gate.bad?' aria-invalid="true" aria-describedby="err"':""}></label>${s.gate.err?`<p class="err" id="err" role="alert">${esc(s.gate.err)}</p>`:""}<div class="btns"><button class="btn pri" type="submit">${ic("check")}open the link</button></div></form></div>`;
const pairView=s=>`<div class="pg one gate"><span class="wt a" aria-hidden="true"></span>${gateLogo}<h3 class="hi">Pair this device as ${esc(s.pair.name)}?</h3>
 <p>Someone with access made this link for <b>${esc(s.pair.name)}</b>. It works once and runs out in ${nOf2(Math.max(1,Math.ceil(s.pair.left/60)),"minute")}.</p>
 <form class="addf" data-f="pair"><label>name this device<input name="dn" maxlength="30" required value="${esc(s.pair.dn)}"></label><label>kind of device<select name="kind">${s.pair.kinds.map(k=>`<option${k===s.pair.kind?" selected":""}>${esc(k)}</option>`).join("")}</select></label><div class="btns"><button class="btn pri" type="submit" id="claim"${s.gate.busy?" disabled":""}>${ic("check")}pair this device</button><button class="btn" type="button" data-a="notme">not me</button></div></form>
 <p class="cap">After pairing, this device stays signed in. Remove it any time in “my devices”.</p></div>`;
const qrPanel=s=>{const q=s.pairLink,link=q.link;return `<section class="qrp" aria-label="pairing link">${q.out?`<h4 class="sh tp y">this link ran out</h4><p>Make a new one when the other device is ready.</p><button class="btn pri" data-a="qr">${ic("reset")}make a new link</button>`
 :`<h4 class="sh tp">scan on the new device</h4><svg class="qr" id="qr" viewBox="0 0 ${s.qr.size} ${s.qr.size}" shape-rendering="crispEdges" role="img" aria-label="QR code of the pairing link"><path d="${s.qr.d}" fill="#2a1a24"/></svg><p class="code" id="link">${esc(link)}</p><p style="margin:0;font-weight:700">for ${esc(s.name)} · works once · runs out in <b class="qrc">${mmss(q.left)}</b></p><div class="btns" style="justify-content:center"><button class="btn pri" data-a="qrcopy">${ic("copy")}copy link</button><button class="btn" data-a="qrx">cancel link</button></div><p class="cap" style="margin:0">Anyone with the link can pair once, so send it only to the device you mean.</p>`}</section>`};
const devView=s=>`${topBar(s,"devices")}<div class="pg one" style="margin-top:14px;max-width:760px"><span class="wt a" aria-hidden="true"></span><h3 class="hi sm" style="margin:0">my devices</h3>
 <p class="hint" style="margin:0">Devices that can open ${esc(s.name)}'s day. You only see and remove your own${s.other?`; ${esc(s.other.name)} manages theirs`:""}. Removing a device signs it out at once.</p>
 ${s.devices?"":`<p class="cap" role="status">${s.devices===false?"Can't load your devices. Check your connection; the list loads when you're back online.":"loading the list…"}</p>`}<ul class="devs">${(s.devices||[]).map(d=>`<li data-id="${esc(d.id)}"><span class="dic">${ic(d.kind==="desktop"?"laptop":d.kind)}</span><span><b>${esc(d.name)}</b>${d.me?'<em class="tag shr">this device</em>':""}<small>last seen ${esc(d.seen)} · paired ${esc(d.paired)}</small></span><span class="c">${s.rm===d.id?`<span class="cf">${d.me?"Sign out here?":"Remove it?"} It needs a new pairing link to get back in. <button class="btn dng sm" data-a="rmok" data-k="${esc(d.id)}">${d.me?"sign out":"remove"}</button><button class="btn sm" data-a="rmx" data-k="${esc(d.id)}">keep</button></span>`:`<button class="btn sm" data-a="rmdev" data-k="${esc(d.id)}" aria-label="${d.me?"sign out this device":"remove "+esc(d.name)}">${d.me?"sign out":"remove"}</button>`}</span></li>`).join("")}</ul>
 ${s.pairLink?qrPanel(s):`<button class="add" data-a="qr">${ic("plus")}pair a new device</button>`}</div>`;

/* ---------------- the app ---------------- */
const DEFS=`<svg width="0" height="0" style="position:absolute" aria-hidden="true">
 <defs>
  <filter id="dc" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
   <feMorphology in="SourceAlpha" operator="dilate" radius="2.4" result="d"/>
   <feOffset in="d" dy="1.6" result="o"/><feGaussianBlur in="o" stdDeviation="1.4" result="b"/>
   <feFlood flood-color="#5a2a44" flood-opacity=".28"/><feComposite in2="b" operator="in" result="sh"/>
   <feFlood flood-color="#ffffff"/><feComposite in2="d" operator="in" result="w"/>
   <feMerge><feMergeNode in="sh"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <pattern id="tp1" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#ffd3e1"/><rect width="7" height="14" fill="#ffbdd1"/></pattern>
  <pattern id="tp2" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#ffb3c9"/><rect width="7" height="14" fill="#ff8fb1"/></pattern>
  <pattern id="wtp" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#ffc6d7"/><rect width="4" height="8" fill="#ff9fbd"/></pattern>
  <pattern id="wtl" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#ddd2f5"/><circle cx="3.5" cy="3.5" r="1.3" fill="#fff"/></pattern>
  <pattern id="ysP" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#fff4f8"/><rect width="4" height="8" fill="#f6e6f3"/></pattern>
 </defs>
</svg>`;
let last=null; // the day and its done % at the last paint, so the dogs walk from there
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
export function render(s,nw){const v=s.view;
 PRIV=(s.stickers||[]).map((x,i)=>({id:"p"+i,src:x.url,c:x.c}));
 if(v==="day")s.lastP=last&&last.date===s.date?last.p:null;
 const body=v==="year"?yearView(s):v==="log"&&s.hasLog?logView(s):v==="cycle"&&s.hasCycle?cycleView(s):v==="stickers"&&s.hasStickers?stickerView(s):v==="edit"?editView(s,nw):v==="devices"?devView(s):v==="pick"?pickView(s):v==="unpaired"?unpairedView(s):v==="pair"?pairView(s):dayView(s,nw);
 return DEFS+`<div class="frame"><div class="d1 app"><div class="scr">${s.update?UPD:""}${body}</div>${v==="day"?timerV(s)+restoreV(s):""}${toastV(s)}</div></div>`}
export function afterPaint(root,s,prev){
 // the dogs walk from where they were to the new spot
 root.querySelectorAll(".pups").forEach(g=>{if(reduce()||!g.dataset.moved){g.style.transform=g.dataset.to;return}getComputedStyle(g).transform;// flush the start spot so the move transitions
  g.classList.add("walk");g.style.transform=g.dataset.to;setTimeout(()=>g.classList.remove("walk"),1100)});
 if(s.view==="day")last={date:s.date,p:prog(s)};
 const same=prev&&prev.view===s.view&&prev.date===s.date;
 // a paw the other person just added snaps in
 if(same&&s.view==="day")for(const [k,by] of Object.entries(s.pawBy))by.forEach((u,j)=>{if(u!==s.me&&!(prev.pawBy[k]||[])[j]){const b=root.querySelector(`[data-a=paw][data-k="${k}"][data-i="${j}"]`);if(b)b.classList.add("new")}});
 // finished log: the title gets focus when the form opens or refuses, the add button when it closes
 if(same&&s.view==="log"){const fo=x=>{const e=root.querySelector(x);if(e)e.focus()};
  if(s.ldraft&&(!prev.ldraft||s.lgerr&&s.lgerr!==prev.lgerr))fo("form[data-f=log] input[name=t]");else if(prev.ldraft&&!s.ldraft)fo("[data-a=ladd]")}}

