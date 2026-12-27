// pawday view "sheet": the drafting sheet, dark or light, and "koma", a dating sim on an old computer (its own block below). Lifted from the approved design sample, bound to
// the real `s` (core.mjs viewOf + the fields app.mjs adds; both documented at the top of app.mjs). Interface: render, afterPaint, tick.
// Every user-made string goes through esc(); data-k/data-v/data-i values too.
import {esc,safeUrl,linkLabel,hhmm,counted,isDone,away,cnt,prog,left,rows,LI,dayLbl,dayIso,yearStats,DAYN,ALL,role,rowOf,tOf,dayName,round1 as f,mmss,MON,MH,mIso,timerLen as flen,daysTxt,spanTxt,lvl} from "./core.mjs";
/* ---------------- icons: one stroke family ---------------- */
const I={chevL:'<path d="M15 5l-7 7 7 7"/>',chevR:'<path d="M9 5l7 7-7 7"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 down:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',up:'<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
 timer:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 10v3.5l2.5 2M9.5 3h5M18.5 6.5l1.5-1.5"/>',play:'<path d="M8 5.5v13l10.5-6.5z"/>',pause:'<path d="M8.5 5.5v13M15.5 5.5v13"/>',
 pen:'<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',trash:'<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',reset:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v3.5H8"/>',chevD:'<path d="M5 9l7 7 7-7"/>',
 phone:'<rect x="7" y="3" width="10" height="18"/><path d="M11 18h2"/>',laptop:'<rect x="4" y="5" width="16" height="11"/><path d="M2 19h20"/>',tablet:'<rect x="5" y="3" width="14" height="18"/><path d="M11 18h2"/>',desktop:'<rect x="3" y="4" width="18" height="12"/><path d="M9 20h6M12 16v4"/>',
 copy:'<rect x="8" y="8" width="12" height="12"/><path d="M16 8V4H4v12h4"/>',skipf:'<path d="M6 5.5v13l9-6.5zM18 5.5v13"/>',
 dots:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',list:'<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4 6.5l1 1 1.8-2M4 11.5l1 1 1.8-2"/><path d="M4.5 17h1"/>',
 count:'<path d="M12 3.5c3.6 4.6 6 8 6 11a6 6 0 0 1-12 0c0-3 2.4-6.4 6-11z"/><path d="M12 11v6M9 14h6"/>',info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>',
 opt:'<rect x="4" y="4" width="16" height="16" stroke-dasharray="3 3"/><path d="M8.5 12.2l2.5 2.5 4.5-5"/>',tick:'<rect x="4" y="4" width="16" height="16"/><path d="M8.5 12.2l2.5 2.5 4.5-5"/>',
 clip:'<path d="M15.5 7.5l-6.8 6.8a2 2 0 0 0 2.8 2.8l7.4-7.4a4 4 0 0 0-5.7-5.7l-7.6 7.6a6 6 0 0 0 8.5 8.5l5.4-5.4"/>',link:'<path d="M10 14a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
 move:'<path d="M4 12h12M12 7l5 5-5 5M20 5v14"/>',cal:'<rect x="4" y="5.5" width="16" height="14.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>'};
const ic=(n,c="ic")=>`<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const CKS=`<svg viewBox="0 0 24 24" aria-hidden="true">${I.check}</svg>`;
const GRIP='<svg viewBox="0 0 14 22" aria-hidden="true"><rect x="2" y="2" width="3.4" height="3.4"/><rect x="8.6" y="2" width="3.4" height="3.4"/><rect x="2" y="9.3" width="3.4" height="3.4"/><rect x="8.6" y="9.3" width="3.4" height="3.4"/><rect x="2" y="16.6" width="3.4" height="3.4"/><rect x="8.6" y="16.6" width="3.4" height="3.4"/></svg>';
const REV='<svg class="rv" viewBox="0 0 16 14" aria-hidden="true"><path d="M8 1L15 13H1Z" fill="none" stroke="currentColor"/></svg>';
/* ---------------- the icon: paw check, lime ---------------- */
const LIME="#c6ff00";
const ICON=(bg,fg="#0e0e0e")=>`<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" fill="${bg}"/><g fill="${fg}"><ellipse cx="204" cy="160" rx="32" ry="42"/><ellipse cx="308" cy="160" rx="32" ry="42"/><ellipse cx="124" cy="236" rx="29" ry="38"/><ellipse cx="388" cy="236" rx="29" ry="38"/><path d="M256 240C330 240 382 302 382 354C382 394 342 406 302 398C282 394 272 390 256 390C240 390 230 394 210 398C170 406 130 394 130 354C130 302 182 240 256 240Z"/></g><polyline points="200,318 238,356 314,280" fill="none" stroke="${bg}" stroke-width="26" stroke-linecap="square"/></svg>`;
const LOGO=`<span class="lg" aria-hidden="true">${ICON(LIME)}</span>`;
/* ---------------- the dogs: "Pixel pups, hi-res" from the dogs sample, code reused as is ---------------- */
const TAU=Math.PI*2,D2R=Math.PI/180,n1=v=>+v.toFixed(1);
// units: the dog faces right, paws on y=0, about 66 wide and 50 tall
const ell=(cx,cy,rx,ry,rot=0)=>({cx,cy,rx,ry,rot});
const leg=(px,py,a,L,w)=>{const r=a*D2R;return ell(px+L/2*Math.sin(r),py+L/2*Math.cos(r),w,L/2+1,-a)}; // hangs from a hip
const limb=(bx,by,a,L,w)=>{const r=a*D2R;return ell(bx+L/2*Math.sin(r),by-L/2*Math.cos(r),w,L/2,a)};   // grows up from a base
const rotP=(x,y,cx,cy,d)=>{const r=d*D2R,c=Math.cos(r),s=Math.sin(r);return[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]};
const FL={body:[.95,4.2],chest:[.9,3.4],head:[.9,3.5],leg:[.7,2.9],paw:[.45,2.4],muz:[.55,2.5],ear:[1.15,2.9],tail:[1.25,3.1]};
const POSES=["w0","w1","w2","w3","sit","joy"];
function rig(k,pose){
 const P=[],add=(e,tone,fl,cu=0,hint)=>P.push({e,tone,fl,cu,hint});let hx,hy,er,tilt=0;const joy=pose==="joy",W=k?1:0;
 if(pose[0]==="w"){const fr=+pose[1],b=[0,-1,0,-1][fr],A=[[18,-14,-16,14],[4,0,-2,2],[-14,18,14,-16],[0,4,2,-2]][fr];
  add(leg(35,-15+b,A[1],14,4),"far",FL.leg);add(leg(15,-15+b,A[3],14,4),"far",FL.leg);
  add(ell(27,-22+b,17.5-W,10.5,-4),"coat",FL.body,1);
  add(leg(39,-14+b,A[0],14,4.3),"coat",FL.leg);add(leg(19,-14+b,A[2],14,4.3),"coat",FL.leg);
  add(ell(44,-24+b,7.5,9,15),"coat",FL.chest,.4);
  hx=50;hy=-37+b;er=14+[-5,0,5,0][fr];
 }else{const o=5;
  add(ell(30.5+o,-8.5,3.8,8,-4),"far",FL.leg);
  add(ell(25+o,-18,13.5,12.5,-50),"coat",FL.body,.8);
  add(ell(19+o,-9,11,8.5,-10),"coat",FL.body,.5,[195,330]);
  add(ell(28+o,-2.8,6,3),"coat",FL.paw);
  add(ell(34.5+o,-8.5,4.3,8.5,-4),"coat",FL.leg,0,[150,215]);
  add(ell(34+o,-24,7,9,10),"coat",FL.chest,.4);
  hx=36.5+o;hy=-40;er=joy?30:12;tilt=joy?-10:0;
 }
 const nk=[hx-6,hy+8],rt=([x,y])=>rotP(x,y,nk[0],nk[1],tilt),re=e=>{const[c,d]=rt([e.cx,e.cy]);return ell(c,d,e.rx,e.ry,e.rot+tilt)};
 add(re(ell(hx,hy,11+W*.6,10.5+W*.5)),"coat",FL.head,.6);
 add(re(ell(hx+9.4,hy+4.2,5.6,4.6)),"coat",FL.muz);
 add(re(ell(hx-3.5,hy+6,5.2,10.5-W,er)),"ear",FL.ear,.8);
 const F={eye:rt([hx+4.6,hy-1.6]),nose:rt([hx+14.3,hy+2.6]),joy,tilt,band:[rt([hx-.5,hy+12.6]),rt([hx+5.2,hy+13.4])],tag:rt([hx+5,hy+16.2])};
 return scaleRig({parts:P,face:F},k)}
function tailRig(k,kind,ab){const T={stand:[12,-29,[-30,-10],17],sit:[15,-12,[-72,-52],15],joy:[16,-15,[-32,-4],17]}[kind];
 // brown: long full plume; white: short round tuft
 const L=T[3]*(k?.6:1.3),w=k?4.4:6.2,fl=k?[1,2.6]:[1.5,3.4];
 return scaleRig({parts:[{e:limb(T[0],T[1],T[2][ab==="a"?0:1],L,w),tone:"coat",fl,cu:.4}],face:null},k)}
// the white pup is a touch smaller and rounder
function scaleRig(R,k){if(!k)return R;const s=.93,X=x=>32+(x-32)*s,pt=([x,y])=>[X(x),y*s];
 R.parts.forEach(p=>{const e=p.e;p.e=ell(X(e.cx),e.cy*s,e.rx*s,e.ry*s,e.rot)});
 if(R.face){const F=R.face;F.eye=pt(F.eye);F.nose=pt(F.nose);F.tag=pt(F.tag);F.band=F.band.map(pt)}return R}
const CC=new Map();
function cont(e){const key=[e.cx,e.cy,e.rx,e.ry,e.rot].map(n1).join();if(CC.has(key))return CC.get(key);
 const n=96,c=Math.cos(e.rot*D2R),s=Math.sin(e.rot*D2R),pts=[];
 for(let i=0;i<n;i++){const t=i/n*TAU+Math.PI/2,lx=e.rx*Math.cos(t),ly=e.ry*Math.sin(t);let nx=Math.cos(t)/e.rx,ny=Math.sin(t)/e.ry;const m=Math.hypot(nx,ny);nx/=m;ny/=m;
  pts.push({x:e.cx+lx*c-ly*s,y:e.cy+lx*s+ly*c,nx:nx*c-ny*s,ny:nx*s+ny*c})}
 let L=0;pts.forEach((p,i)=>{p.u=L;const q=pts[(i+1)%n];L+=Math.hypot(q.x-p.x,q.y-p.y)});const C={pts,L};CC.set(key,C);return C}
function at(C,u){const P=C.pts,n=P.length;u=((u%C.L)+C.L)%C.L;let lo=0,hi=n-1;while(lo<hi){const m=(lo+hi+1)>>1;if(P[m].u<=u)lo=m;else hi=m-1}
 const a=P[lo],b=P[(lo+1)%n],seg=(lo+1<n?b.u:C.L)-a.u,t=seg?(u-a.u)/seg:0;let nx=a.nx+(b.nx-a.nx)*t,ny=a.ny+(b.ny-a.ny)*t;const m=Math.hypot(nx,ny);
 return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,nx:nx/m,ny:ny/m}}
const pd=(pts,close=1)=>"M"+pts.map(p=>n1(p[0])+" "+n1(p[1])).join("L")+(close?"Z":"");
function fluff(e,amp,lam,off=0,dx=0,dy=0){const C=cont(e),m=Math.max(4,Math.round(C.L/lam)),l=C.L/m,o=[];
 for(let j=0;j<m*6;j++){const s=(j%6)/6,q=at(C,j*l/6),r=off+amp*4*s*(1-s);o.push([q.x+q.nx*r+dx,q.y+q.ny*r+dy])}return pd(o)}
const mouthD=([x,y],joy)=>joy?`M${n1(x-.8)} ${n1(y+1.8)}q.3 4.2-3.1 4.5q-2.3.1-2.6-2.5z`:`M${n1(x-.6)} ${n1(y+1.6)}q0 1.7-1.7 2.2q-1.3.3-2.1-.6`;
const happyEye=([x,y])=>`M${n1(x-2.1)} ${n1(y+.9)}q2.1-3.2 4.2 0`;
const PAL=[{out:"#3b2416",deep:"#5e3a22",shade:"#8a5733",base:"#b27a47",light:"#d39c62",nose:"#24160f",eye:"#160f0b"},
           {out:"#6a635a",deep:"#aca393",shade:"#d3cabb",base:"#efe9df",light:"#fdfbf6",nose:"#2a2420",eye:"#15110e"}];
function flatOps(R,k){const p=PAL[k],ops=[];
 R.parts.forEach(q=>{const far=q.tone!=="coat",[a,l]=q.fl; // far legs and the ear sit one tone darker
  ops.push({d:fluff(q.e,a,l),f:far?p.deep:p.shade});
  ops.push({d:fluff(q.e,a*.85,l,-1.15,-.45,-.75),f:far?p.shade:p.base});
  if(q.cu>=.6&&!far)ops.push({d:fluff(ell(q.e.cx-q.e.rx*.18,q.e.cy-q.e.ry*.3,q.e.rx*.5,q.e.ry*.42,q.e.rot),a*.6,l*.8),f:p.light})});
 const F=R.face;if(!F)return ops;
 ops.push({d:pd(F.band,0),s:`var(--c${k})`,w:1.9});
 if(F.joy)ops.push({d:happyEye(F.eye),s:p.eye,w:1});else ops.push({c:[...F.eye,2],f:p.eye,eye:1});
 ops.push({c:[F.eye[0]+1.2,F.eye[1]+4.1,1.7],f:"#ff8fb1",o:.35,nopix:1});
 ops.push({d:fluff(ell(F.nose[0],F.nose[1],2.2,1.75,F.tilt),.15,2),f:p.nose});
 if(F.joy){ops.push({d:mouthD(F.nose,1),f:p.eye});ops.push({d:fluff(ell(F.nose[0]-2.7,F.nose[1]+5.1,1.4,1.7,10),0,2),f:"#ff7aa0"})}
 else ops.push({d:mouthD(F.nose,0),s:p.eye,w:.75});
 ops.push({c:[...F.tag,1.5],f:`var(--c${k})`});
 return ops}
// pixel art: rasterise the flat shapes, then outline, shade and curl
const CMAP={"var(--c0)":"#c6ff00","var(--c1)":"#ff8fb1"};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const CURL=["011000","100000","011000","000011","000100","000011"]; // staggered small "c" shapes: the curls in the coat
function raster(ops,k,cell){const X0=-10,Y0=-60,w=Math.ceil(86/cell),h=Math.ceil(64/cell),cv=document.createElement("canvas");cv.width=w;cv.height=h;
 const g=cv.getContext("2d",{willReadFrequently:true});g.setTransform(1/cell,0,0,1/cell,-X0/cell,-Y0/cell);const cols=new Set();
 const eyes=[];ops.forEach(o=>{if(o.nopix)return;if(o.eye){eyes.push(o.c);return}const c=CMAP[o.f||o.s]||o.f||o.s;cols.add(c);
  if(o.c){g.beginPath();g.arc(o.c[0],o.c[1],Math.max(o.c[2],cell*.55),0,TAU);g.fillStyle=c;g.fill();return}
  const p=new Path2D(o.d);if(o.f){g.fillStyle=c;g.fill(p)}else{g.strokeStyle=c;g.lineWidth=Math.max(o.w,cell*.95);g.lineCap="round";g.stroke(p)}});
 const P=PAL[k],pal=[...cols],rgb=pal.map(hex),D=g.getImageData(0,0,w,h).data,G=new Array(w*h).fill(-1);
 for(let i=0;i<w*h;i++){if(D[i*4+3]<120)continue;let b=0,bd=1e9;rgb.forEach((c,j)=>{const d=(c[0]-D[i*4])**2+(c[1]-D[i*4+1])**2+(c[2]-D[i*4+2])**2;if(d<bd){bd=d;b=j}});G[i]=b}
 const coat=new Set([P.deep,P.shade,P.base,P.light].map(c=>pal.indexOf(c)).filter(i=>i>=0)),ix=c=>{let i=pal.indexOf(c);if(i<0){pal.push(c);i=pal.length-1}return i};
 const OUT=ix(P.out),SH=ix(P.shade),BA=ix(P.base),H=G.slice();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=G[i];if(v<0||!coat.has(v))continue;
  const e=(xx,yy)=>xx<0||yy<0||xx>=w||yy>=h||G[yy*w+xx]<0;
  if(e(x-1,y)||e(x+1,y)||e(x,y-1)||e(x,y+1)){H[i]=OUT;continue}
  if(v===BA&&CURL[y%6][x%6]==="1")H[i]=SH}
 eyes.forEach(([ex,ey])=>{const cx=Math.round((ex-X0)/cell-.5),cy=Math.round((ey-Y0)/cell-1),E=ix(P.eye||"#160f0b");for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)H[(cy+dy)*w+cx+dx]=E});
 let s="";for(let y=0;y<h;y++){let x=0;while(x<w){const v=H[y*w+x];if(v<0){x++;continue}let n=1;while(x+n<w&&H[y*w+x+n]===v)n++;
  s+=`<rect x="${x}" y="${y}" width="${n+.03}" height="1.03" fill="${pal[v]}"/>`;x+=n}}
 return `<g shape-rendering="crispEdges" transform="translate(${X0} ${Y0}) scale(${+cell.toFixed(4)})">${s}</g>`}
// one drawing per pose and size, defined once and reused with <use>
const DET={desk:.76*.95,ph:.6*.975};
const sid=(k,p,D)=>`pup-${k}-${p}-${D}`;
const shadow=(sit,D)=>{const c=1/DET[D],x=sit?20:12,w=sit?28:40;return `<g shape-rendering="crispEdges" style="fill:var(--shd)"><rect x="${x}" y="${n1(-c*.5)}" width="${w}" height="${n1(c)}"/><rect x="${n1(x+c*3)}" y="${n1(c*.5)}" width="${n1(w-c*6)}" height="${n1(c)}"/></g>`};
let DEFS="";
for(const D in DET){const cell=1/DET[D];DEFS+=`<g id="${sid(0,"shw",D)}">${shadow(0,D)}</g><g id="${sid(0,"shs",D)}">${shadow(1,D)}</g>`;
 for(const k of[0,1]){POSES.forEach(p=>DEFS+=`<g id="${sid(k,p,D)}">${raster(flatOps(rig(k,p),k),k,cell)}</g>`);
  ["stand","sit","joy"].forEach(t=>["a","b"].forEach(ab=>DEFS+=`<g id="${sid(k,"t"+t+ab,D)}">${raster(flatOps(tailRig(k,t,ab),k),k,cell)}</g>`))}}
// the drawings and hatch patterns live once in the page, outside the app root that is repainted
if(!document.getElementById("sheetdefs"))document.body.insertAdjacentHTML("beforeend",`<svg id="sheetdefs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>

<pattern id="phat" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V5" style="stroke:var(--pacc)" stroke-width="1.1"/></pattern>
<pattern id="hA" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V5" style="stroke:var(--pacc)" stroke-width="1.4"/></pattern>
<pattern id="hG" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V5" style="stroke:var(--pmut)" stroke-width="1"/></pattern>
</defs><defs>${DEFS}</defs></svg>`);
const U=(k,p,D,c="")=>`<use${c?` class="${c}"`:""} href="#${sid(k,p,D)}"/>`;
const tails=(k,t,D)=>U(k,"t"+t+"a",D,"ta")+U(k,"t"+t+"b",D,"tb");
const dogG=(k,D,pose="sit")=>`<g class="dog d${k}" data-pose="${pose}">`
 +`<g class="pose pw">${U(0,"shw",D)}<g class="hop">${tails(k,"stand",D)}${[0,1,2,3].map(fr=>U(k,"w"+fr,D,"wf w"+fr)).join("")}</g></g>`
 +`<g class="pose ps">${U(0,"shs",D)}<g class="hop">${tails(k,"sit",D)}${U(k,"sit",D)}</g></g>`
 +`<g class="pose pj">${U(0,"shs",D)}<g class="hop">${tails(k,"joy",D)}${U(k,"joy",D)}</g></g></g>`;
// the pair side by side: white pup behind, brown pup in front
const pupPair=(cls,pose="sit",D="desk")=>`<svg class="${cls}" viewBox="-8 -60 134 64" aria-hidden="true" overflow="visible"><g transform="translate(58 0)">${dogG(1,D,pose)}</g>${dogG(0,D,pose)}</svg>`;
const HEART=[".hh.hh.","hhhhhhh","hhhhhhh",".hhhhh.","..hhh..","...h..."];
const heart=(x,y,s)=>`<g class="float"><g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(s)})" shape-rendering="crispEdges">${HEART.map((r,yy)=>[...r].map((c,xx)=>c==="h"?`<rect x="${xx}" y="${yy}" width="1.02" height="1.02" fill="#ff8fb1"/>`:"").join("")).join("")}</g></g>`;
const MOODS=["rough","meh","okay","good","great"],ENERGY=["very low","low","okay","good","full"];
/* ---------------- the dog bar: a park, one tile per task ----------------
   From the "Wireframe park" (progress-bar sample, design 4). Each tick fills the next tile and the
   dogs walk onto it; at 100% they reach home and its window lights up. Drawn in thin lines with dimensions. */
const pathOf=N=>{const P=[[0,0]];let i=0,j=0;for(let n=1;n<=N;n++){if(n%3===0)j--;else i++;P.push([i,j])}return P};
const arrow=(x,y,dir,cls)=>`<path class="${cls||"fgf"}" d="M${n1(x)} ${n1(y)}l${dir*8} -3v6z"/>`;
function park(s,W,D){const {have,need}=cnt(s),N=need,p=prog(s),end=N>0&&have>=N,wide=W>500,H=wide?300:316;
 const ox=wide?W-370:70,oy=wide?150:200,tw=Math.min(wide?56:44,2*(W-ox-34)/(N+2.6)),th=tw/2,k=tw/56,ds=DET[D];
 const P=(i,j)=>[ox+(i-j)*tw/2,oy+(i+j)*th/2],PA=pathOf(N);
 const pts=a=>a.map(q=>q.map(n1).join(",")).join(" "),poly=a=>`<polygon points="${pts(a)}"/>`;
 const box=(i,j,w,d,h)=>{const A=P(i,j),B=P(i+w,j),C=P(i+w,j+d),Dd=P(i,j+d),u=q=>[q[0],q[1]-h];return poly([B,C,u(C),u(B)])+poly([Dd,C,u(C),u(Dd)])+poly([u(A),u(B),u(C),u(Dd)])};
 const iMax=PA[N][0]+3,jMin=PA[N][1]-3;let g="";
 {for(let i=-1;i<=iMax;i++){const[a,b]=P(i,jMin),[c,d]=P(i,2);g+=`<line class="gd" x1="${n1(a)}" y1="${n1(b)}" x2="${n1(c)}" y2="${n1(d)}"/>`}
  for(let j=jMin;j<=2;j++){const[a,b]=P(-1,j),[c,d]=P(iMax,j);g+=`<line class="gd" x1="${n1(a)}" y1="${n1(b)}" x2="${n1(c)}" y2="${n1(d)}"/>`}}
 PA.forEach(([i,j],n)=>g+=`<polygon class="tile${n?"":" org"}${n&&n<=have?" done":""}${n===have+1?" next":""}" data-n="${n}" points="${pts([P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)])}"/>`);
 const call=(on,x1,y1,x2,y2,txt)=>`<g class="call${on?" on":""}"><line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}"/><text x="${n1(x2)}" y="${n1(y2+(y2<y1?-5:12))}" text-anchor="middle">${txt}</text></g>`;
 // landmarks beside the path: a tree, a bench and a pond, lit once the dogs pass them
 const pick=(t,bad)=>{const n=Math.round(t*N);for(const d of[0,1,-1,2,-2]){const m=n+d;if(m>=1&&m<N&&!bad(m))return m}return Math.max(1,Math.min(N-1,n))};
 const pc=n=>Math.round(100*n/N)+"%";
 if(N>=4){const ti=pick(.3,m=>m%3===2),bi=pick(.5,m=>m%3===0),qi=pick(.7,m=>m%3===2);
  const[tx,ty]=P(PA[ti][0]+.5,PA[ti][1]-.5),[qx,qy]=P(PA[qi][0]+.5,PA[qi][1]-.5),[bx,by]=P(PA[bi][0]+.5,PA[bi][1]+1.7);
  g+=`<g class="obj${have>=ti?" on":""}"><ellipse cx="${n1(tx)}" cy="${n1(ty)}" rx="${n1(12*k)}" ry="${n1(6*k)}" stroke-dasharray="2 3"/><line x1="${n1(tx)}" y1="${n1(ty)}" x2="${n1(tx)}" y2="${n1(ty-16*k)}"/>${poly([[tx-17*k,ty-12*k],[tx+17*k,ty-12*k],[tx,ty-40*k]])}${poly([[tx-13*k,ty-30*k],[tx+13*k,ty-30*k],[tx,ty-56*k]])}</g>`;
  g+=`<g class="obj${have>=qi?" on":""}"><ellipse cx="${n1(qx)}" cy="${n1(qy)}" rx="${n1(tw*.42)}" ry="${n1(th*.42)}"/><ellipse cx="${n1(qx)}" cy="${n1(qy)}" rx="${n1(tw*.24)}" ry="${n1(th*.24)}" stroke-dasharray="3 3"/></g>`;
  g+=`<g class="obj${have>=bi?" on":""}">${box(PA[bi][0]+.15,PA[bi][1]+1.25,.7,.1,15*k)}${box(PA[bi][0]+.15,PA[bi][1]+1.35,.7,.35,7*k)}</g>`;
  g+=call(have>=ti,tx,ty-58*k,tx,ty-76*k,"tree · "+pc(ti))+call(have>=qi,qx,qy-th*.42,qx,qy-60*k,"pond · "+pc(qi))+call(have>=bi,bx,by,bx,by+30*k,"bench · "+pc(bi))}
 // home, one cell past the last tile
 const cI=PA[N][0]+1,cJ=PA[N][1],hh=th*1.15,[ax,ay]=P(cI+.5,cJ+.5),B=P(cI+.9,cJ+.1),C=P(cI+.9,cJ+.9),Dh=P(cI+.1,cJ+.9),u=q=>[q[0],q[1]-hh],apex=[ax,ay-hh-th*.95];
 const wf=(a,b)=>[B[0]+(C[0]-B[0])*a,B[1]+(C[1]-B[1])*a-hh*b];
 g+=`<g class="obj home${end?" lit on":""}">${box(cI+.1,cJ+.1,.8,.8,hh)}${poly([u(B),u(C),apex])}${poly([u(Dh),u(C),apex])}<polygon class="win" points="${pts([wf(.3,.35),wf(.7,.35),wf(.7,.72),wf(.3,.72)])}"/></g>`;
 g+=call(end,apex[0],apex[1],apex[0],apex[1]-22*k,"home");
 // the log in the corner: a note block
 const lx=wide?24:16,ly=wide?40:26,lh=wide?20:17,sq=Math.min(13,(wide?300:220)/Math.max(N,1));
 const L1=[isK(s)?"the way home":"detail a · park walk",`1 tile = 1 row · ${N} tiles`];
 g+=`<g><text class="fgt" x="${lx}" y="${ly}">${L1[0]}</text><text x="${lx}" y="${ly+lh}">${L1[1]}</text><text class="fgt" x="${lx}" y="${ly+lh*2}">walked ${have} of ${N}</text>`
  +[...Array(N)].map((_,n)=>`<rect class="sqx${n<have?" on":""}" x="${n1(lx+n*sq)}" y="${ly+lh*3-9}" width="${n1(sq-4)}" height="9"/>`).join("")
  +`<text class="act" x="${lx}" y="${ly+lh*4}">${end?"status: home · good day.":p+"% done"}</text></g>`;
 if(wide){const xa=P(0,1)[0],xb=P(cI+.9,cJ+.1)[0],yd=H-12,wk=tOf(s,"wake"),bd=tOf(s,"bed");
  g+=`<path class="th" d="M${n1(xa)} ${yd-14}V${yd+5}M${n1(xb)} ${yd-14}V${yd+5}"/><path class="ln" d="M${n1(xa)} ${yd}H${n1(xb)}"/>${arrow(xa,yd,1)}${arrow(xb,yd,-1)}<text class="fgt" x="${n1((xa+xb)/2)}" y="${yd-5}" text-anchor="middle">${esc([wk&&"wake "+wk,N+" rows",bd&&"bed "+bd].filter(Boolean).join(" · "))}</text>`}
 if(end)g+=`<g>${heart(apex[0]-46*k,apex[1]-18*k,2*k)}${heart(apex[0]-30*k,apex[1]-30*k,1.6*k)}</g>`;
 const bln=d=>`<g class="bln"><line x1="0" y1="${n1(-50*ds)}" x2="0" y2="${n1(-62*ds)}"/><circle cy="${n1(-62*ds-7)}" r="7"/><text y="${n1(-62*ds-3.5)}" text-anchor="middle">${d+1}</text></g>`;
 g+=`<g class="dogs">${[1,0].map(d=>`<g class="dp dp${d}"><g class="flip"><g transform="translate(${n1(-32*ds)} ${n1(3*ds)}) scale(${ds})">${dogG(d,D,end?"joy":"sit")}</g></g>${bln(d)}</g>`).join("")}</g>`;
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dog walk: ${have} of ${N} tiles, ${p}% done${end?"; the dogs are home and the light is on":""}" data-ox="${n1(ox)}" data-oy="${n1(oy)}" data-tw="${+tw.toFixed(3)}" data-n="${N}" data-have="${have}">${g}</svg>`}
/* ---------------- faces for mood, batteries for energy ---------------- */
const MM=["M-6 7q6-6 12 0","M-6 5.5h12","M-5 4.5q5 3 10 0","M-6 3.5q6 6 12 0","M-7 2.5q7 10 14 0z"];
const moodFace=i=>`<svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="12.5" class="fc"/><circle cx="-4.5" cy="-3" r="1.7" class="fe"/><circle cx="4.5" cy="-3" r="1.7" class="fe"/><path d="${MM[i]}" class="fm${i===4?" f":""}"/></svg>`;
const batt=i=>`<svg class="bt" viewBox="0 0 34 20" aria-hidden="true"><rect x="1.5" y="2.5" width="27" height="15" class="bo"/><rect x="29.5" y="7" width="3" height="6" class="bn"/>${[...Array(i+1)].map((_,j)=>`<rect x="${4+j*4.8}" y="5" width="3.4" height="10" class="bb"/>`).join("")}</svg>`;

/* ---------------- shared bits ---------------- */
const isK=s=>s.theme==="koma";
const dateTxt=s=>esc(s.dateTxt)+(s.isToday?" · today":"");
const nav=s=>`<button class="nb" data-a="day" data-v="${dayIso(s,-1)}" aria-label="Previous day">${ic("chevL")}</button><button class="nb" data-a="day" data-v="${s.today}"${s.isToday?' aria-current="date"':""}>today</button><button class="nb" data-a="day" data-v="${dayIso(s,1)}" aria-label="Next day">${ic("chevR")}</button>`;
const mnav=s=>`<span class="mnav"><button class="nb" data-a="day" data-v="${mIso(s,-1)}" aria-label="previous month">${ic("chevL")}</button><button class="nb" data-a="day" data-v="${mIso(s,1)}" aria-label="next month">${ic("chevR")}</button></span>`;
const liveP=s=>s.sync.live==="on"?`<span class="live on" role="status"><i></i>live · in sync</span>`:`<span class="live off" role="status"><i></i>${s.sync.live==="busy"?"server busy":"offline"}${s.sync.queue?` · ${s.sync.queue} change${s.sync.queue>1?"s":""} will sync`:""}</span>`;
const MENU=[["day","today"],["year","year"],["edit","edit plan"],["devices","my devices"]];
const lookV=s=>`<div class="look"><span>theme</span><span class="seg" role="group" aria-label="theme">${["dark","light","koma"].map(v=>`<button data-a="theme" data-v="${v}" aria-pressed="${s.theme===v}">${v}</button>`).join("")}</span></div>`;
const brandN=s=>s.name?esc(s.name.toLowerCase()):"paw";
const updV=s=>s.update?`<p class="upd" role="status">A new version is ready. <button class="lk" data-a="reload">reload</button></p>`:"";
const topBar=(s,cur)=>`<header class="top"><p class="brand">${LOGO}<span>${brandN(s)}<i>/</i>day<i class="blink">_</i></span></p>${liveP(s)}<nav class="menu" aria-label="${brandN(s)}/day">${MENU.map(([v,l])=>`<button class="mi" data-a="go" data-k="${v}"${cur===v?' aria-current="page"':""}>${l}</button>`).join("")}${s.profiles.length>1?'<button class="mi" data-a="switch">switch user</button>':""}</nav>${lookV(s)}${updV(s)}</header>`;
const head=(t,sub,b="")=>`<p class="bl"><span>${b?`<b>${b}</b> · `:""}${t}</span><span>${sub}</span></p>`;
const syncTxt=s=>s.sync.live==="on"?"saved and synced":"saved on this device · syncs when back online";
const backupBtns=`<button class="lk" data-a="backup">${ic("down")}download backup</button><label class="lk">${ic("up")}restore backup<input type="file" accept=".json,application/json" class="vh" data-f="file"></label>`;
/* ---------------- plan rows ---------------- */
const rcls=(s,r)=>[r.kind==="info"&&"info",counted(r)&&isDone(s,r)&&"done",away(s,r)&&"skipped",r.now&&"now"].filter(Boolean).join(" ");
const who=(s,id)=>String(s.people[id]||id||"?"); // a user id -> that person's name
// who took the dogs out: "Leon", or "Leon 3, Jill 1" once both did
const pawWho=(s,by)=>{const n={};by.forEach(u=>n[u]=(n[u]||0)+1);const ks=Object.keys(n);return ks.map(u=>esc(who(s,u))+(ks.length>1?" "+n[u]:"")).join(", ")};
function ctl(s,r){const K=esc(r.k);
 if(r.kind==="info")return '<span class="ref">ref</span>';
 if(s.skip[r.k])return `<button class="lk" data-a="unskip" data-k="${K}">undo skip</button>`;
 if(s.moved[r.k])return `<button class="lk" data-a="unmove" data-k="${K}">undo move</button>`;
 const on=isDone(s,r),L=esc(r.l),by=on&&s.by[r.k]&&who(s,s.by[r.k]),menu=`<button class="ib mo" data-a="menu" data-k="${K}" aria-expanded="${s.menu===r.k}" aria-label="more for ${L}: skip or move to another day">${ic("dots")}</button>`;
 let h="";
 // tap the value to correct it: the wake time and the walk length are filled in by the tick
 if(role(r,"wake")&&on&&s.wakeAt)h+=`<input class="val" type="time" data-a="wakeset" value="${esc(s.wakeAt)}" aria-label="woke up at">`;
 if(role(r,"walk")&&on&&s.walkMin)h+=`<label class="val"><input type="number" data-a="walkset" min="0" max="600" value="${+s.walkMin||0}" aria-label="walk minutes"><small>min</small></label>`;
 if(!on&&r.kind==="timed")h+=`<button class="ib fo" data-a="focus" data-k="${K}" aria-label="start the ${r.min} minute timer for ${L}">${ic("play")}</button>`;
 else if(!on&&r.kind!=="count"&&r.kind!=="dogs")h+=`<button class="ib fo" data-a="focus" data-k="${K}" aria-label="focus timer for ${L}">${ic("timer")}</button>`;
 const box=`<i>${CKS}</i>${by?`<b class="byr" aria-hidden="true">${esc(by.slice(0,1).toUpperCase())}</b>`:""}`,cls=`tk${on?" on":""}${on&&s.newK===r.k?" new":""}`;
 // a counter (and the dogs' outings) ticks itself at its goal, so its box only shows the state
 if(r.kind==="count"||r.kind==="dogs")return h+menu+`<span class="${cls} ro" aria-hidden="true">${box}</span>`;
 return h+menu+`<button class="${cls}" data-a="tick" data-k="${K}" aria-pressed="${on}" aria-label="${L} done${by?", by "+esc(by):""}${r.kind==="list"?", ticks every item":""}">${box}</button>`}
// the text column of a row: name, tags, list and note toggles
function rowTx(s,r){const K=esc(r.k),L=r.kind==="list"?LI(s,r):null,lk=(r.links||[]).filter(safeUrl).length,hasN=r.note||lk;
 const tags=[r.kind==="opt"&&'<em class="tag">optional</em>',r.from&&`<em class="tag fr">from ${esc(r.from)}</em>`,!r.from&&r.today&&'<em class="tag">today only</em>',s.moved[r.k]&&`<em class="tag fr">moved to ${esc(s.moved[r.k])}</em>`,r.shared&&`<em class="tag shr">shared${s.other?" with "+esc(s.other.name):""}</em>`].filter(Boolean).join("");
 const meta=[L?`<button class="lk" data-a="lexp" data-k="${K}" aria-expanded="${!!s.exp[r.k]}">${ic("list")}${L.filter(x=>x.on).length} of ${L.length} items${ic("chevD","ic chev")}</button>`:"",
  hasN?`<button class="lk" data-a="notes" data-k="${K}" aria-expanded="${s.nopen===r.k}">${ic("clip")}${[r.note&&"note",lk&&lk+" link"+(lk>1?"s":"")].filter(Boolean).join(" · ")}</button>`:""].join("");
 const sm=r.kind==="timed"?`${r.min} min timer`:r.kind==="count"?"":r.s||"";
 return `<span class="ln1"><span class="l">${esc(r.l)}</span>${r.now?'<em class="nowtag">now</em>':""}<i class="ld" aria-hidden="true"></i></span>${tags?`<span class="tags">${tags}</span>`:""}${sm?`<small>${esc(sm)}</small>`:""}${meta?`<span class="meta2">${meta}</span>`:""}`}
// what opens under a row: the more menu, the counter, the list, the note and links
function rowSub(s,r){if(away(s,r))return "";let h="";const L=esc(r.l),K=esc(r.k);
 if(s.menu===r.k){const on=isDone(s,r);h+=`<div class="sub rmenu" role="group" aria-label="more for ${L}"><button class="btn sm" data-a="skip" data-k="${K}">${ic("skipf")}${s.isToday?"skip today":"skip this day"}</button>${on?"":`<button class="btn sm" data-a="moveto" data-k="${K}" data-v="${dayIso(s,1)}">${ic("move")}move to tomorrow</button><button class="btn sm" data-a="pickday" data-k="${K}" aria-expanded="${!!s.pickDay}">${ic("cal")}pick a day</button>`}
  ${!on&&s.pickDay?`<div class="dpk" role="group" aria-label="move ${L} to">${[1,2,3,4,5,6,7].map(i=>`<button class="btn sm" data-a="moveto" data-k="${K}" data-v="${dayIso(s,i)}">${dayLbl(s,i)}</button>`).join("")}</div>`:""}</div>`}
 if(r.kind==="count"){const c=s.cnt[r.k]||0,show=Math.min(r.n,12);
  h+=`<div class="sub ctr"><button class="ib cb" data-a="cdec" data-k="${K}" aria-label="one less: ${L}"${c?"":" disabled"}>−</button><span class="drops" aria-hidden="true">${[...Array(show)].map((_,j)=>`<i${j<Math.round(c*show/r.n)?' class="f"':""}></i>`).join("")}</span><button class="ib cb" data-a="cinc" data-k="${K}" aria-label="one more: ${L}">+</button><span class="cv" role="status">${c} of ${r.n} ${esc(r.unit)}</span></div>`}
 // the dogs' four outings reuse the counter: − takes the last one back, + adds the next; the status says who went out
 if(r.kind==="dogs"){const c=s.paws[r.k]||0,by=s.pawBy[r.k]||[];
  h+=`<div class="sub ctr"><button class="ib cb" data-a="paw" data-k="${K}" data-i="${c-1}" aria-label="one less outing: ${L}"${c?"":" disabled"}>−</button><span class="drops" aria-hidden="true">${[0,1,2,3].map(j=>`<i${j<c?' class="f"':""}></i>`).join("")}</span><button class="ib cb" data-a="paw" data-k="${K}" data-i="${c}" aria-label="one more outing: ${L}"${c<4?"":" disabled"}>+</button><span class="cv" role="status">${c} of 4 outings${r.shared&&by.length?" · "+pawWho(s,by):""}</span></div>`}
 if(r.kind==="list"&&s.exp[r.k]){const IT=LI(s,r);
  h+=`<div class="sub lis" role="group" aria-label="items for ${L}">${IT.map((x,j)=>`<div class="it${x.on?" on":""}"><button class="ibx" data-a="item" data-k="${K}" data-i="${esc(x.id)}" aria-pressed="${!!x.on}" aria-label="${esc(x.l)}"><i>${CKS}</i></button><input class="iin" data-a="iname" data-k="${K}" data-i="${esc(x.id)}" value="${esc(x.l)}" maxlength="40" aria-label="rename item ${j+1}"><button class="ib ix" data-a="irm" data-k="${K}" data-i="${esc(x.id)}" aria-label="remove ${esc(x.l)}">${ic("x")}</button></div>`).join("")}
  <form class="iadd" data-f="iadd" data-k="${K}"><input name="l" maxlength="40" placeholder="add an item" aria-label="add an item to ${L}"><button class="ib" type="submit" aria-label="add the item">${ic("plus")}</button></form><p class="cap">Changes here are for ${s.isToday?"today":"this day"}. Edit plan keeps the usual list.</p></div>`}
 if(s.nopen===r.k){const ls=(r.links||[]).map(safeUrl).filter(Boolean);
  h+=`<div class="sub np">${r.note?`<p class="nn">${esc(r.note)}</p>`:""}${ls.length?`<ul>${ls.map(u=>`<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic("link")}${esc(linkLabel(u))}</a></li>`).join("")}</ul>`:""}</div>`}
 return h}
const toastV=s=>`<div class="toast" role="status"${s.toast?"":" hidden"}>${REV}<span>${isK(s)?"":"rev: "}${esc(s.toast&&s.toast.m)}</span>${s.toast&&s.toast.undo?'<button class="lk" data-a="undo">undo</button>':""}</div>`;
const addV=s=>s.addOpen?`<form class="addf" data-f="add"><label>what<input name="l" data-a="adddraft" maxlength="40" required placeholder="e.g. water the plants" value="${esc(s.addDraft)}"></label><label><span>time (optional)</span><input name="t" maxlength="12" placeholder="e.g. 6:00"></label><div class="btns"><button class="btn pri" type="submit">${ic("plus")}add for ${dayName(s)}</button><button class="btn" type="button" data-a="addx">cancel</button></div><p class="cap" style="margin:0">${s.isToday?"Only today":"Only this day"}. To have it every day, use edit plan.</p></form>`:`<button class="add" data-a="add">${ic("plus")}add for ${dayName(s)}</button>`;
function planV(s){const R=rows(s),lf=left(s);
 return `<div class="secth"><p>// parts list · ${s.isToday?"today's plan":"the plan"}</p><span>${R.length} items · ${lf?lf+" to go":"all done"} · <button class="lk" data-a="go" data-k="edit">edit plan</button></span></div>
 <p class="hint">The clock starts a focus timer; ⋯ skips a row or moves it to another day.</p>
 <div class="bomh" aria-hidden="true"><span>item</span><span>time</span><span>description</span><span>status</span></div>
 ${listV(s,R)}`}
const listV=(s,R)=>`<ul class="items">${R.map((r,i)=>`<li class="${rcls(s,r)}"><span class="bal" aria-hidden="true">${i+1}</span><span class="tm">${esc(r.t)}</span><span class="tx">${rowTx(s,r)}</span><span class="c">${ctl(s,r)}</span>${rowSub(s,r)}</li>`).join("")}</ul>${addV(s)}`;
// one line per row still open yesterday; with more than one, the buttons above them do all at once
const ydBtns=(s,k,l)=>`<span class="btns"><button class="btn sm" data-a="ydo"${k?` data-k="${esc(k)}"`:""}${l?` aria-label="${l} got done"`:""}>${ic("check")}${k?"it got done":"all got done"}</button><button class="btn sm" data-a="ydc"${k?` data-k="${esc(k)}"`:""}${l?` aria-label="carry ${l} to ${dayName(s)}"`:""}>${ic("move")}${k?"carry to "+dayName(s):"carry all to "+dayName(s)}</button></span>`;
const ydV=s=>s.yd?`<div class="yd"><button class="lk" data-a="ydopen" aria-expanded="${!!s.ydOpen}">yesterday: ${s.yd} left · fill in</button>${s.ydOpen?`<div class="ydp" role="group" aria-label="left from yesterday">${s.yd>1?ydBtns(s):""}${s.ydRows.map(r=>`<span>${esc(s.ydLbl)} · <b>${esc(r.l)}</b> is not ticked</span>${ydBtns(s,r.k,s.yd>1?esc(r.l):"")}`).join("")}</div>`:""}</div>`:`<p class="yd cap">yesterday: nothing left open</p>`;
const typesV=s=>`<div class="types" role="group" aria-label="Kind of day"><span class="lab">${s.isToday?"today is":"the day was"}</span>${s.kinds.map(([v,l],i)=>`<button class="ty" data-a="type" data-k="${esc(v)}" aria-pressed="${s.type===v}"><b aria-hidden="true">${String.fromCharCode(65+i%26)}</b>${esc(l)}</button>`).join("")}</div>`;
const moodV=s=>`<div class="mrow" role="group" aria-label="mood today"><span class="lab">mood</span>${MOODS.map((m,i)=>`<button class="mb" data-a="mood" data-k="${i+1}" aria-pressed="${s.mood===i+1}" aria-label="mood: ${m}">${moodFace(i)}</button>`).join("")}</div>
 <div class="mrow" role="group" aria-label="energy today"><span class="lab">energy</span>${ENERGY.map((m,i)=>`<button class="mb e" data-a="energy" data-k="${i+1}" aria-pressed="${s.energy===i+1}" aria-label="energy: ${m}">${batt(i)}</button>`).join("")}</div>
 <p class="cap">${s.mood?"mood: "+MOODS[s.mood-1]:"tap a face"} · ${s.energy?"energy: "+ENERGY[s.energy-1]:"tap a battery"} · one tap a day, tap again to clear</p>`;
/* ---------------- side panels of the day ---------------- */
const wakeH=(v,max)=>Math.min(max,Math.max(4,(540-v)/180*max)); // taller = earlier; 6:00 or earlier is full height
const MON3=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"],short=iso=>+iso.slice(8)+" "+MON3[+iso.slice(5,7)-1];
function wakeS(s){const base=112,W=s.WAKE,goal=s.wakeGoal,ok=v=>goal!=null&&v<=goal;let g=`<path class="ln" d="M6 ${base}H300"/>`;
 W.forEach((v,i)=>{const x=10+i*20.5;if(v==null){g+=`<text x="${x+3}" y="${base+14}">–</text>`;return}const h=wakeH(v,92);g+=`<rect x="${x}" y="${n1(base-h)}" width="13" height="${n1(h)}" fill="url(#${ok(v)?"hA":"hG"})" class="ln"/>`});
 const gy=base-wakeH(goal,92);if(goal!=null)g+=`<path class="acd" d="M6 ${n1(gy)}H300"/><path class="acf" d="M10 ${n1(gy-1)}l-5 -8h10z"/><text class="a" x="18" y="${n1(gy-6)}">goal ${hhmm(goal)}</text>`;
 g+=`<text x="6" y="${base+26}">${short(dayIso(s,-13))}</text><text x="300" y="${base+26}" text-anchor="end">${s.isToday?"today":short(s.date)}</text>`;
 return `<svg viewBox="0 0 306 142" role="img" aria-label="Wake time, last 14 days; taller is earlier${goal!=null?`; ${W.filter(ok).length} of ${W.filter(v=>v!=null).length} on time`:""}">${g}</svg>`}
const dimBar=(n,max,unit)=>{const x1=6+196*Math.min(n,max)/max;return `<svg viewBox="0 0 300 22" aria-hidden="true"><path class="th" d="M6 16H202"/>${[...Array(15)].map((_,i)=>`<path class="th" d="M${6+i*14} 13v6"/>`).join("")}${n?`<path class="ac" d="M6 9H${n1(x1)}"/>${arrow(6,9,1,"acf")}${arrow(x1,9,-1,"acf")}`:""}<text x="${n1(x1+6)}" y="12">${n}${unit}</text></svg>`};
function streaksV(s){const wp=s.weekP,avgM=s.moodAvg,avgE=s.energyAvg;
 const C=rows(s).filter(r=>r.kind==="count");
 return `${head("detail · streaks and goals","scale 14 days","c")}
  ${s.streakL.map(([l,n])=>`<div class="dim"><span>${esc(l)}</span>${dimBar(n,14," d in a row")}</div>`).join("")}
  ${s.goalL.map(([l,v,g])=>`<div class="dim"><span>${esc(l)}</span><span><span class="sq" aria-hidden="true">${[...Array(g)].map((_,i)=>`<i${i<v?' class="f"':""}></i>`).join("")}</span>${v}/${g} this week</span></div>`).join("")}
  ${C.map(r=>`<div class="dim"><span>${esc(r.l)} today</span>${dimBar(s.cnt[r.k]||0,r.n,` of ${r.n} ${esc(r.unit)}`)}</div>`).join("")}
  <div class="dim"><span>mood this week</span><span>${avgM?"mostly "+MOODS[avgM-1]:"–"}</span></div><div class="dim"><span>energy this week</span><span>average ${avgE} of 5</span></div>`}
const weekV=s=>`<div class="week">${s.weekP.map(w=>`<button class="wd${w.cur?" cur":""}" data-a="day" data-v="${w.iso}" aria-label="${w.d} ${w.n}, ${w.p}% done${w.mood?", mood "+MOODS[w.mood-1]:""}"><span>${w.d} ${w.n}</span><span class="bx" style="--p:${w.p}"><i></i></span><small>${w.p}%</small><span class="wm" aria-hidden="true">${w.mood?moodFace(w.mood-1):""}</span></button>`).join("")}</div>`;
const sumV=(s,nw)=>{const wp=s.weekP,gl=s.goalL;return `<table class="sum"><thead><tr><th>day</th><th>done</th><th>up at</th><th>walk</th><th>mood</th><th>energy</th>${nw?"":"<th>note</th>"}</tr></thead><tbody>${wp.map(w=>`<tr${w.cur?' class="cur"':""}><td>${w.d}</td><td>${w.cur||w.past?w.p+"%":"–"}</td><td>${w.up}</td><td>${w.walk?w.walk+"m":"–"}</td><td class="mm">${w.mood?moodFace(w.mood-1)+`<span class="vh">${MOODS[w.mood-1]}</span>`:"–"}</td><td class="mm">${w.energy?batt(w.energy-1)+`<span class="vh">${ENERGY[w.energy-1]}</span>`:"–"}</td>${nw?"":`<td class="n">${esc(w.note)}</td>`}</tr>`).join("")}</tbody></table><p class="sumtot">${gl.map(([l,v,g])=>`${esc(l)} ${v}/${g}`).join(" · ")}${gl.length?" · ":""}walked ${s.walkWeek} min · average wake ${s.WAVG}</p>`};
const monthV=s=>{const mn=s.mtxt.split(" ")[0],m0=s.date.slice(0,8);return `<div class="month">${MH.map(x=>`<span class="h" aria-hidden="true">${x}</span>`).join("")}${"<span></span>".repeat(s.mlead)}${s.mdays.map((q,i)=>{const d=i+1,cur=d===s.dom;
 return `<button class="md${cur?" cur":""}" data-a="day" data-v="${m0+String(d).padStart(2,"0")}" style="--o:${(q/100).toFixed(2)}" aria-label="${mn} ${d}, ${q}% done"><span>${d}</span></button>`}).join("")}</div>
 <p class="cap">${isK(s)?"brighter":"denser hatch"} = more done</p>`};
const noteV=s=>`<textarea class="note" data-a="note" maxlength="280" aria-label="one line about ${s.isToday?"today":"the day"}" placeholder="How did ${s.isToday?"today":"the day"} go?">${esc(s.note)}</textarea>`;
/* ---------------- the day, as a sheet ---------------- */
const pillsV=s=>{const wk=tOf(s,"wake"),bd=tOf(s,"bed");return wk||bd?`<p class="pills">${wk?`<span class="pill${s.ticks[rowOf(s,"wake").k]?" on":""}">wake ${esc(wk)}</span>`:""}${bd?`<span class="pill${s.ticks[rowOf(s,"bed").k]?" on":""}">bed by ${esc(bd)}</span>`:""}</p>`:""};
function dayView(s,nw){if(isK(s))return komaDay(s,nw);const p=prog(s),{have,need}=cnt(s),hi=`Good ${s.part}, ${esc(s.name)}`;
 return `<div class="day"><div class="dsheet">
 <div class="zt" aria-hidden="true">${[1,2,3,4,5,6].map(i=>`<span>${i}</span>`).join("")}</div><div class="zs" aria-hidden="true">${[..."ABCDE"].map(i=>`<span>${i}</span>`).join("")}</div>
 <div class="bk hd">${topBar(s,"day")}</div>
 <div class="bk tt"><div class="hello"><p class="date">${dateTxt(s)}</p><h3 class="hi">${hi}</h3>${pillsV(s)}${ydV(s)}</div>
  <div class="ttr"><nav class="dnav" aria-label="Day">${nav(s)}</nav><p class="pct"><b>${p}%</b><span>done · ${have} of ${need}</span></p>${typesV(s)}</div></div>
 <figure class="bk el park">${head("elevation · the day's walk","1 tile = 1 row","a")}${park(s,nw?400:800,nw?"ph":"desk")}<figcaption><span>1 brown pup · 2 white pup</span><span>tick a row and they walk one tile</span></figcaption></figure>
 <section class="bk bo planbox" aria-label="${s.isToday?"today's plan":"the plan"}">${planV(s)}</section>
 <section class="bk md moodc" aria-label="mood and energy">${head(s.isToday?"how's today?":"how was the day?","one tap a day","b")}${moodV(s)}</section>
 <section class="bk de" aria-label="streaks">${streaksV(s)}</section>
 <section class="bk se" aria-label="wake time">${head("section · wake time","avg "+s.WAVG,"d")}<div class="wk">${wakeS(s)}</div><p class="cap">taller = earlier${s.wakeGoal!=null?" · hatch = on time":""}</p></section>
 <section class="bk vw" aria-label="this week">${head("views · this week","")}${weekV(s)}</section>
 <section class="bk ca" aria-label="month"><div class="bl"><span>// ${esc(s.mtxt.toLowerCase())}</span>${mnav(s)}</div>${monthV(s)}</section>
 <section class="bk nt" aria-label="one line about the day">${head(`notes · one line about ${s.isToday?"today":"the day"}`,"")}${noteV(s)}</section>
 <section class="bk gn" aria-label="week summary">${head("general notes · week summary","for Sunday's review")}${sumV(s,nw)}</section>
 <div class="tbk" role="group" aria-label="title block"><div><span class="k">project</span>${brandN(s)}/day_</div><div><span class="k">drawn by</span>${esc(s.name)}</div><div><span class="k">date</span>${s.date}</div><div><span class="k">status</span>${p}% done</div>
  <div class="w"><span class="k">issue</span>${syncTxt(s)}</div><div class="w">${backupBtns}</div></div>
 </div></div>`}
// every other screen sits on one drawing sheet with a title block
const page=(s,cur,inner,sheetNo)=>isK(s)?komaPage(s,cur,inner):`<div class="pgw"><div class="dsheet one"><div class="bk">${topBar(s,cur)}</div><div class="bk">${inner}</div><div class="tbk" role="group" aria-label="title block"><div><span class="k">project</span>${brandN(s)}/day_</div><div><span class="k">drawn by</span>${esc(s.name)}</div><div><span class="k">sheet</span>${sheetNo} of 4</div><div><span class="k">status</span>${s.sync.live==="on"?"in sync":s.sync.live==="busy"?"server busy":"offline"}</div></div></div></div>`;
/* ---------------- koma: the same day as a dating sim on an old computer ----------------
   Windows with title strips, a scene with somebody in it, hearts for what is measured, stars for what is done.
   Same data and controls as the sheet; the pictures are in static/koma (credits: THIRD_PARTY.md). */
const KSCENE={morning:["books","corner"],afternoon:["wave","hill"],evening:["cardigan","train"]};
const KPAGE={year:["year.sav","every day so far","cardigan","comet"],edit:["plan.txt","what a day is made of","books","corner"],devices:["phones.lst","who may come in","coffee","train"]};
const her=n=>`<i class="her h-${n}" aria-hidden="true"></i>`;
// on a wide screen somebody stands on either side of the page, never the one from the scene
const sides=(a,b)=>her(a+" side l")+her(b+" side");
const hearts=(n,max)=>`<span class="hts" aria-hidden="true">${[...Array(max)].map((_,i)=>`<i class="ht${i<n?" f":""}"></i>`).join("")}</span>`;
const win=(cls,label,t,sub,body)=>`<section class="kw ${cls}" aria-label="${label}"><p class="kt"><b>${t}</b><span>${sub}</span><i class="ht f" aria-hidden="true"></i></p><div class="kin">${body}</div></section>`;
function lineV(s,have,need){const n=rows(s).find(r=>counted(r)&&!isDone(s,r)&&!away(s,r));
 return !need?"Nothing on the list. The day is yours.":!n?"All done. Come and sit down!":s.isToday?`${left(s)} to go. Next: ${esc(n.l)}${/\d/.test(n.t)?", "+esc(n.t):""}.`:`${have} of ${need} done.`}
const skyV=s=>`<svg class="sky" viewBox="0 0 20 20" aria-hidden="true" shape-rendering="crispEdges">${s.part==="evening"?'<path d="M9 3h4v1h-2v2h-1v6h1v2h2v1h3v1h-2v1H9v-1H7v-2H6V7h1V5h2z"/><path d="M15 5h1v3h-1zM14 6h3v1h-3z"/>':'<path d="M7 6h6v1h1v6h-1v1H7v-1H6V7h1zM9 2h2v2H9zM9 16h2v2H9zM2 9h2v2H2zM16 9h2v2h-2zM4 4h1v1H4zM15 4h1v1h-1zM4 15h1v1H4zM15 15h1v1h-1z"/>'}</svg>`;
const slotsV=s=>`<div class="slots">${s.weekP.map((w,i)=>`<button class="slot${w.cur?" cur":""}" data-a="day" data-v="${w.iso}" aria-label="${w.d} ${w.n}, ${w.p}% done${w.mood?", mood "+MOODS[w.mood-1]:""}">${w.cur||w.past?`<i class="pic" style="--i:${i}"></i>`:'<i class="pic none">no data</i>'}<b>${w.d} ${w.n}</b>${hearts(Math.round(w.p/20),5)}<small>${w.cur||w.past?w.p+"%":"empty"}</small></button>`).join("")}</div>`;
function komaDay(s,nw){const p=prog(s),{have,need}=cnt(s),[who1,place]=KSCENE[s.part]||KSCENE.evening,[wd,dn,mon]=s.dateTxt.split(" ");
 const meter=(l,n,max,txt)=>`<div class="mt"><span>${esc(l)}</span>${hearts(n,max)}<small>${txt}</small></div>`;
 return `${sides("office",who1==="cardigan"?"books":"cardigan")}<div class="kday"><div class="kbar">${topBar(s,"day")}</div>
 <section class="kw scene s-${place}" aria-label="the day"><p class="kt"><b>our-day.scn</b><span>${esc(s.dateTxt.toLowerCase())}, ${s.part}</span><i class="ht f" aria-hidden="true"></i></p>
  <div class="kin"><p class="pct"><b>${p}%</b><span>done · ${have} of ${need}</span></p>${her(who1)}
  <div class="say"><h3 class="tag3">Good ${s.part}, ${esc(s.name)}${hearts(Math.round(p/100*3),3)}</h3><p class="line">${lineV(s,have,need)}</p><nav class="dnav" aria-label="Day">${nav(s)}</nav></div></div></section>
 <section class="calc" aria-label="date"><p class="cm">${esc(mon)}</p><div class="cd"><p class="cn"><b>${esc(dn)}</b><span>${esc(wd)}</span></p>${skyV(s)}<ul class="cp" aria-hidden="true">${["morning","afternoon","evening"].map(x=>`<li${x===s.part?' class="on"':""}>${x}</li>`).join("")}</ul></div>${pillsV(s)}${typesV(s)}${ydV(s)}</section>
 ${win("status","streaks","status","hearts in a row",`${s.streakL.map(([l,n])=>meter(l,Math.min(n,7),7,`${n} d`)).join("")}${s.goalL.map(([l,v,g])=>meter(l,v,g,`${v}/${g} week`)).join("")}${rows(s).filter(r=>r.kind==="count").map(r=>{const c=s.cnt[r.k]||0,m=Math.min(r.n,8);return meter(r.l,Math.round(c*m/r.n),m,`${c}/${r.n} today`)}).join("")}`)}
 <figure class="kw walk park" aria-label="the day's walk"><p class="kt"><b>walk.map</b><span>tick a row and they walk one tile</span><i class="ht f" aria-hidden="true"></i></p><div class="kin">${her("dogs")}${park(s,nw?400:600,nw?"ph":"desk")}</div></figure>
 <div class="kl">${win("plan",s.isToday?"today's plan":"the plan","star.map",`${left(s)?left(s)+" to go":"all done"}`,`${listV(s,rows(s))}<button class="lk" data-a="go" data-k="edit">${ic("pen")}edit plan</button>`)}
 ${win("note",`one line about ${s.isToday?"today":"the day"}`,"diary.txt","one line about the day",noteV(s))}</div>
 <div class="kr">${win("mood","mood and energy","mood",s.isToday?"how's today?":"how was the day?",moodV(s)+her("coffee"))}
 ${win("wakew","wake time","alarm.log","avg "+s.WAVG,`<div class="wk">${wakeS(s)}</div><p class="cap">taller = earlier${s.wakeGoal!=null?" · bright = on time":""}</p>`)}
 <section class="kw cal" aria-label="month"><div class="kt"><b>days</b><span>${esc(s.mtxt.toLowerCase())}</span>${mnav(s)}</div><div class="kin">${monthV(s)}</div></section></div>
 ${win("weekw","this week","load.sav","seven days, pick one",slotsV(s))}
 ${win("sums","week summary","week.log","for Sunday's review",sumV(s,nw))}
 <p class="kf"><span>${syncTxt(s)}</span>${backupBtns}</p></div>`}
const komaPage=(s,cur,inner)=>{const [t,sub,who1,place]=KPAGE[cur];return `${sides("office","wave")}<div class="kday"><div class="kbar">${topBar(s,cur)}</div><section class="kw kpage"><p class="kt"><b>${t}</b><span>${sub}</span><i class="ht f" aria-hidden="true"></i></p><div class="ban s-${place}" aria-hidden="true">${her(who1)}</div><div class="kin">${inner}</div></section></div>`};
/* focus timer */
const frOf=(s,t)=>{const tot=(t.phase==="break"?s.blen:flen(s,t))*60;return t.phase==="focus"||t.phase==="break"?1-t.left/tot:1};
function ringV(s,t){const on=Math.round(frOf(s,t)*60);let g="";
 for(let i=0;i<60;i++){const a=i/60*TAU-Math.PI/2,c=Math.cos(a),sn=Math.sin(a),r0=i%5?51:46;
  g+=`<path class="mk${i<on?" on":""}" d="M${f(64+r0*c)} ${f(64+r0*sn)}L${f(64+59*c)} ${f(64+59*sn)}" stroke-width="${i%5?1:1.8}"/>`}
 return `<div class="ring"><svg viewBox="0 0 128 128" aria-hidden="true">${g}</svg><span class="tt" role="timer" aria-label="time left">${mmss(t.left)}</span><span class="rp" aria-hidden="true">${t.phase}</span></div>`}
function timerV(s){const t=s.timer;if(!t)return "";
 const fl=flen(s,t),r=rows(s).find(x=>x.k===t.k),done=r&&isDone(s,r);let body;
 if(t.phase==="done")body=`<div class="tmr done">${pupPair("win2","joy")}<div><h4>${fl} minutes on ${esc(t.l)}. Nice work.</h4><p class="for">${t.auto&&done?"It's ticked for you. ":""}Time for a ${s.blen}-minute break.</p></div>
  <div class="btns full">${done?`<span class="tag shr">${esc(t.l)} is ticked</span>`:`<button class="btn pri" data-a="ttick">${ic("check")}tick ${esc(t.l)}</button>`}<button class="btn" data-a="tbreak">take a ${s.blen} min break</button><button class="btn" data-a="tagain">focus again</button></div></div>`;
 else if(t.phase==="bdone")body=`<div class="tmr done">${pupPair("win2","sit")}<div><h4>Break over.</h4><p class="for">Back to ${esc(t.l)} when you are ready.</p></div><div class="btns full"><button class="btn pri" data-a="tagain">${ic("play")}focus ${fl} min</button><button class="btn" data-a="tclose">close</button></div></div>`;
 else body=`<div class="tmr">${ringV(s,t)}<div><h4>${t.phase==="break"?"break":"focus"}</h4><p class="for">for: <b>${esc(t.l)}</b></p><p class="for">${t.run?"running":"paused"} · ${fl}/${s.blen} min${t.auto?" · ticks itself at the end":""}</p></div>
  <div class="btns full"><button class="btn pri" data-a="${t.run?"tpause":"tstart"}">${ic(t.run?"pause":"play")}${t.run?"pause":"start"}</button><button class="btn" data-a="treset">${ic("reset")}reset</button>${t.phase==="break"?`<button class="btn" data-a="tskip">${ic("skipf")}skip break</button>`:""}<button class="lk" data-a="tlen" aria-expanded="${!!t.edit}">change lengths</button></div>
  ${t.edit?`<div class="full" style="display:grid;gap:6px">${[["f","focus",fl],["b","break",s.blen]].map(([k,l,v])=>`<div class="stp2"><span class="lab">${l}</span><button class="ib sb" data-a="tdec" data-k="${k}" aria-label="shorter ${l}">−</button><b>${v} min</b><button class="ib sb" data-a="tinc" data-k="${k}" aria-label="longer ${l}">+</button></div>`).join("")}</div>`:""}</div>`;
 return `<section class="over" aria-label="focus timer"><p class="ohd"><b>e</b> · detail · focus timer</p><button class="ib xb" data-a="tclose" aria-label="close timer">${ic("x")}</button>${body}</section>`}
// the clock: time left and the ring, in place
export function tick(root,s){const t=s.timer;
 if(t){const on=Math.round(frOf(s,t)*60);root.querySelectorAll(".over").forEach(el=>{const a=el.querySelector(".tt");if(a)a.textContent=mmss(t.left);el.querySelectorAll(".mk").forEach((m,i)=>m.classList.toggle("on",i<on))})}
 const q=root.querySelector(".qrc");if(q&&s.pairLink)q.textContent=mmss(s.pairLink.left)}
/* restore confirm; a backup file is untrusted, so every value in it is shown as text */
const restoreV=s=>{if(!s.restore)return "";const d=s.restore.doc,R=d.rows||{},ks=[...new Set([...(d.order||[]).filter(k=>R[k]),...Object.keys(R)])],nd=Object.keys(d.days||{}).length;
 return `<section class="over" id="restore" aria-label="restore backup"><p class="ohd"><b>f</b> · revision · restore</p><h4 class="hi2" style="font-size:22px">Restore this backup?</h4><p style="margin-top:8px">Backup from <b class="bw">${esc(s.restore.when)}</b>: ${ks.length} plan row${ks.length===1?"":"s"}, ${nd} day${nd===1?"":"s"}.</p><p class="cap">Rows: ${ks.slice(0,4).map(k=>`“${esc(R[k].l)}”`).join(", ")}${ks.length>4?" …":""}</p><p class="cap">It replaces your plan and every day saved here, then syncs. You can undo straight after.</p><div class="btns" style="margin-top:10px"><button class="btn pri" data-a="rstok">restore</button><button class="btn" data-a="rstx">cancel</button></div></section>`};
/* ---------------- 5 · year ---------------- */
function yearView(s){const Y=s.yearOf,HAB=s.HAB,h=s.habit,hi=HAB.findIndex(x=>x[0]===h),yr=s.year;
 let grid=`<span></span>`;for(let d=1;d<=31;d++)grid+=`<span class="dl" aria-hidden="true">${d%5===1||d===31?d:""}</span>`;
 const by={};Y.forEach(e=>by[e.m*100+e.d]=e);
 // filled: done % (or done / missed for one habit); outlined: not tracked, not due that day, or still to come
 MON.forEach((mn,m)=>{const dim=new Date(Date.UTC(yr,m+1,0)).getUTCDate();grid+=`<span class="ml">${mn}</span>`;
  for(let d=1;d<=31;d++){const e=by[m*100+d];if(d>dim){grid+="<span></span>";continue}
   grid+=e&&(hi<0||e.hb[h]!=null)?`<i class="${hi<0?"h"+lvl(e.pct):e.hb[h]?"hd":"hm"}${e.td?" td":""}"></i>`:`<i class="hf${e&&e.td?" td":""}"></i>`}});
 const S=yearStats(Y,hi<0?"all":h),n=S.n,HN=hi<0?"":esc(HAB[hi][1]);
 const label=hi<0?"done % per day":HN+": done or missed";
 return page(s,"year",`<div class="mh"><h3 class="hi2">${yr} at a glance</h3><button class="btn pri" data-a="csv">${ic("down")}download CSV</button></div>
 <div class="chips" role="group" aria-label="show">${[["all","every habit"],...HAB].map(([k,l])=>`<button data-a="habit" data-k="${esc(k)}" aria-pressed="${(hi<0?"all":h)===k}">${esc(l)}</button>`).join("")}</div>
 <div class="yg"><section aria-label="year heatmap"><div class="heat" role="img" aria-label="${yr}, ${label}; ${n} days tracked">${grid}</div>
  <p class="hleg">${hi<0?`less <i></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> more · outlined = not tracked or still to come`:`<i class="h4"></i> done <i></i> missed · outlined = not due, not tracked or still to come`}</p></section>
 <section aria-label="year stats">${head(hi<0?"the year so far":HN,yr)}<dl class="kv">${hi<0?`<div><dt>days tracked</dt><dd>${n}</dd></div><div><dt>average done</dt><dd>${S.avg}%</dd></div><div><dt>perfect days</dt><dd>${S.perfect}</dd></div><div><dt>best run of 80%+ days</dt><dd>${S.best}</dd></div>`
  :`<div><dt>done</dt><dd>${S.done} of ${S.due} days</dd></div><div><dt>this year</dt><dd>${S.pct}%</dd></div><div><dt>best streak</dt><dd>${S.best} days</dd></div><div><dt>current streak</dt><dd>${s.curOf(h)} days</dd></div>${HAB[hi][2]?`<div><dt>average a day</dt><dd>${S.avgV.toFixed(1)} ${esc(HAB[hi][4]||"")}</dd></div>`:""}`}
  <div><dt>average mood</dt><dd>${S.mood?MOODS[S.mood-1]:"–"}</dd></div><div><dt>average energy</dt><dd>${S.energy} of 5</dd></div></dl>
  <p class="cap">The CSV has one line a day: date, done %, each habit (1 done, 0 not), the amounts for counters, lists and timed rows, mood and energy. Names and notes stay out of it.</p></section></div>`,1)}
/* ---------------- 6 · edit plan: one line per row, one editor at a time ---------------- */
const KT=[["tick","tick","tick"],["list","list","list"],["count","counter","count"],["timed","timed","timer"],["opt","optional","opt"],["info","no tick","info"]];
const KTD=[...KT,["dogs","4 outings","count"]]; // the shared dogs row: offered only on a row that is one
const kic=k=>`<span class="kic" aria-hidden="true">${ic((KTD.find(x=>x[0]===k)||KT[0])[2])}</span>`;
const BX=`<span class="bx">${CKS}</span>`;
// every kind of day a row can be limited to: the profile's own list, or the built-in weekday and weekend kinds
function chipsOf(s,r){const c=[],lk=(r.links||[]).length,ty=r.types||[];
 if(r.kind==="list")c.push(`${(r.items||[]).length} items`);if(r.kind==="count")c.push(`${r.n} ${esc(r.unit)}`);if(r.kind==="timed")c.push(`${r.min} min`);if(r.kind==="dogs")c.push("4 outings");
 if(r.kind==="opt")c.push("optional");if(r.kind==="info")c.push("no tick");
 if(counted(r)&&r.streak)c.push("streak");if(counted(r)&&r.goal)c.push(`${r.goal}/week`);
 const d=daysTxt(r.days);if(d!=="every day")c.push(d);if(r.start||r.end)c.push(spanTxt(r));if(ty.length)c.push(esc(s.types.filter(x=>ty.includes(x[0])).map(x=>x[1]).join(" / ")||"some days"));
 if(r.note)c.push("note");if(lk)c.push(lk+" link"+(lk>1?"s":""));
 return c.map(x=>`<i class="ch">${x}</i>`).join("")+(r.shared?'<i class="ch sh">shared</i>':"")}
const step=(a,k,lab,val,dec,inc)=>`<div class="stp2"><span class="lab">${lab}</span><button class="ib sb" data-a="${a}" data-k="${k}" data-v="-1" aria-label="less: ${lab}"${dec?"":" disabled"}>−</button><b>${val}</b><button class="ib sb" data-a="${a}" data-k="${k}" data-v="1" aria-label="more: ${lab}"${inc?"":" disabled"}>+</button></div>`;
function editor(s,r,inline){const k=esc(r.k),L=esc(r.l),d=r.days||ALL,dj=d.join(""),lk=r.links||[],ty=r.types||[],TY=s.types;
 const spec=r.kind==="list"?`<p class="gl">usual items · each day starts with these</p><div class="tpl">${(r.items||[]).map((x,j)=>`<div class="row"><input data-a="eitem" data-k="${k}" data-i="${j}" value="${esc(x)}" maxlength="40" aria-label="item ${j+1}"><button class="ib" data-a="eirm" data-k="${k}" data-i="${j}" aria-label="remove ${esc(x)}">${ic("x")}</button></div>`).join("")}
   <form class="row" data-f="eiadd" data-k="${k}"><input name="l" maxlength="40" placeholder="add an item" aria-label="add a usual item"><button class="ib" type="submit" aria-label="add the item">${ic("plus")}</button></form></div>`
  :r.kind==="count"?`${step("egn",k,"goal",`${r.n} a day`,r.n>1,r.n<30)}<label class="fld">counting<input data-a="ef" data-k="${k}" data-v="unit" maxlength="16" value="${esc(r.unit)}" placeholder="e.g. glasses"></label>`
  :r.kind==="timed"?`${step("emin",k,"length",`${r.min} min`,r.min>5,r.min<120)}<p class="cap" style="margin:0">The ▶ button runs the timer; the row ticks itself when it ends.</p>`:"";
 return `<div class="edb">${inline?"":`<div class="edh"><h4>${L||"new row"}</h4><button class="ib" data-a="esave" data-k="${k}" aria-label="close the editor">${ic("x")}</button></div>`}
 <div class="eg1"><label class="fld">name<input data-a="ef" data-k="${k}" data-v="l" maxlength="40" required value="${L}"></label><label class="fld">time<input data-a="ef" data-k="${k}" data-v="t" maxlength="12" value="${esc(r.t)}" placeholder="any time"></label></div>
 <section class="grp" aria-label="type"><h5 class="gl">type</h5><div class="kinds" role="group" aria-label="type of ${L}">${(r.kind==="dogs"?KTD:KT).map(([v,l])=>`<button class="kb" data-a="etype" data-k="${k}" data-v="${v}" aria-pressed="${r.kind===v}">${kic(v)}${l}</button>`).join("")}</div>${spec}</section>
 ${counted(r)?`<section class="grp" aria-label="tracking"><h5 class="gl">tracking</h5><button class="chk" data-a="eflag" data-k="${k}" data-v="streak" aria-pressed="${!!r.streak}">${BX}count it for a streak</button>${step("egoal",k,"weekly goal",r.goal?`${r.goal} a week`:"off",r.goal>0,(r.goal||0)<7)}</section>`:""}
 <section class="grp" aria-label="repeats"><h5 class="gl">repeats</h5><div class="seg" role="group" aria-label="quick pick">${[["all","every day","0123456"],["wd","weekdays","01234"],["we","weekends","56"]].map(([v,l,j])=>`<button data-a="edays" data-k="${k}" data-v="${v}" aria-pressed="${dj===j}">${l}</button>`).join("")}</div>
  <div class="days2" role="group" aria-label="days for ${L}">${DAYN.map((x,j)=>`<button data-a="eday" data-k="${k}" data-v="${j}" aria-pressed="${d.includes(j)}" aria-label="${x}">${x.slice(0,2)}</button>`).join("")}</div></section>
 <section class="grp" aria-label="day types"><h5 class="gl">day types</h5><div class="chips tys" role="group" aria-label="kinds of day for ${L}">${TY.map(([v,l])=>`<button data-a="etypes" data-k="${k}" data-v="${esc(v)}" aria-pressed="${ty.includes(v)}">${BX}${esc(l)}</button>`).join("")}</div>
  <p class="cap" style="margin:0">${ty.length?"Shows only on the kinds of day picked here.":"None picked: it shows on every kind of day."}</p></section>
 ${s.other?`<section class="grp" aria-label="who sees it"><h5 class="gl">who sees it</h5><div class="seg" role="group" aria-label="who sees ${L}"><button data-a="eshare" data-k="${k}" data-v="0" aria-pressed="${!r.shared}">just me</button><button data-a="eshare" data-k="${k}" data-v="1" aria-pressed="${!!r.shared}">shared with ${esc(s.other.name)}</button></div></section>`:""}
 <section class="grp" aria-label="note and links"><h5 class="gl">note and links</h5><textarea data-a="ef" data-k="${k}" data-v="note" maxlength="140" aria-label="note for ${L}" placeholder="something to remember, e.g. what to buy it for">${esc(r.note)}</textarea>
  ${lk.length?`<ul class="lks">${lk.map((u,j)=>`<li><span>${esc(linkLabel(u))}</span><button class="ib" data-a="elrm" data-k="${k}" data-i="${j}" aria-label="remove link ${esc(linkLabel(u))}">${ic("x")}</button></li>`).join("")}</ul>`:""}
  <form class="ladd" data-f="link" data-k="${k}"><input name="u" data-a="lin" data-k="${k}" inputmode="url" autocomplete="off" maxlength="300" placeholder="paste a link" aria-label="add a link"${s.lerr?' aria-invalid="true" aria-describedby="lerr"':""}><button class="btn sm" type="submit">${ic("link")}add link</button></form>
  ${s.lerr?`<p class="err" id="lerr" role="alert">${esc(s.lerr)}</p>`:""}</section>
 <div class="edf"><button class="btn dng sm" data-a="rm" data-k="${k}">${ic("trash")}delete row</button><button class="btn pri" data-a="esave" data-k="${k}">${ic("check")}done</button></div></div>`}
function erow(s,r,nw){const ed=s.editing===r.k,L=esc(r.l),K=esc(r.k);
 return `<li class="erow${ed?" open":""}${s.dragK===r.k?" drag":""}" data-k="${K}"><button class="grab" data-a="grab" data-k="${K}" aria-label="move ${L}: drag, or use the up and down arrow keys">${GRIP}</button>
 <button class="eopen" data-a="edit" data-k="${K}" aria-expanded="${ed}" aria-label="edit ${L}"><span class="tm">${esc(r.t)||"any time"}</span>${kic(r.kind)}<span class="l">${L}</span><span class="chs">${chipsOf(s,r)}</span><span class="pen" aria-hidden="true">${ic("pen")}</span></button>
 ${ed&&nw?`<div class="ed">${editor(s,r,1)}</div>`:""}</li>`}
function editView(s,nw){const cur=s.plan.find(r=>r.k===s.editing);
 return page(s,"edit",`<div class="eh"><h3 class="hi2">Edit plan</h3><p class="hint" style="margin:0">Tap a row to change it. Drag the dots to move it. Changes show on every day, past days too. Done % for days more than a week old stays as it was.${s.other?` A row shared with ${esc(s.other.name)} shows on both plans.`:""}</p>
 <div class="btns"><button class="btn pri" data-a="go" data-k="day">${ic("check")}back to today</button><button class="btn" data-a="reset">${ic("reset")}reset to the starter plan</button></div></div>
 <div class="eg"><div><ol class="elist">${s.plan.map(r=>erow(s,r,nw)).join("")}</ol><button class="add" data-a="newrow">${ic("plus")}add a row</button></div>
 ${nw?"":`<aside class="eside" aria-label="row editor">${cur?editor(s,cur):`<div class="eempty">${pupPair("pkp")}<p style="margin:0">Pick a row on the left to change it.</p></div>`}</aside>`}</div>`,2)}
/* ---------------- 8-10 · picker, pairing, devices ---------------- */
const accent=p=>/^#[0-9a-f]{3,8}$/i.test(p.accent||"")?p.accent:"var(--acc)"; // config value into a style attribute: colours only
const names=s=>{const n=s.profiles.map(p=>esc(p.name));return n.length>1?n.slice(0,-1).join(", ")+" and "+n[n.length-1]:n[0]||""};
const pickView=s=>`<div class="pk" id="pick"><div class="dsheet one"><div class="bk"><p class="bl"><span>// drawn by</span><span>paw/day_</span></p><div class="pkh">${pupPair("pkp")}</div><h3>Who's planning today?</h3>
 <div class="who">${s.profiles.map(p=>`<button style="--c:${accent(p)}" data-a="who" data-k="${esc(p.id)}"><span class="bal">${esc(p.name.slice(0,1).toUpperCase())}</span><span>${esc(p.name)}</span><small>open ${esc(p.name)}'s day</small></button>`).join("")}</div>
 <p class="ft2">This device is paired for ${names(s)}. Nobody else can sign in.</p></div></div></div>`;
const gate=(id,inner)=>`<div class="pk gate" id="${id}"><div class="dsheet one"><div class="bk">${inner}</div></div></div>`;
const gateLogo=`<span class="big">${ICON(LIME)}</span>`;
const unpairedView=s=>gate("unpaired",`${gateLogo}<h3 class="hi2">This device isn't paired yet</h3>${pupPair("pkp")}
 ${s.gate.err?`<p class="err" id="err" role="alert">${esc(s.gate.err)}</p>`:""}
 <p>This day planner only opens on devices its people have paired. There is no sign-up and no password to remember.</p>
 <ol class="steps"><li>Ask someone who uses it for a pairing link.</li><li>They make one in <b>my devices → pair a new device</b>.</li><li>Open the link, or scan its QR code, on this device. Or paste the link here:</li></ol>
 <form class="addf" data-f="paste"><label>pairing link<input name="link" autocomplete="off" inputmode="url" required placeholder="paste the whole link"></label><div class="btns"><button class="btn pri" type="submit">${ic("link")}open the link</button></div></form>`);
const pairView=s=>{const P=s.pair||{},m=Math.max(1,Math.ceil((P.left||0)/60));return gate("pair",`${gateLogo}<h3 class="hi2">Pair this device as ${esc(P.name)}?</h3>
 <p>Someone with access made this link for <b>${esc(P.name)}</b>. It works once and runs out in ${m} minute${m===1?"":"s"}.</p>
 <form class="addf" data-f="pair"><label>name this device<input name="dn" maxlength="30" required value="${esc(P.dn)}"></label><label>kind of device<select name="kind">${(P.kinds||[]).map(k=>`<option value="${esc(k)}"${k===P.kind?" selected":""}>${esc(k)}</option>`).join("")}</select></label><div class="btns"><button class="btn pri" type="submit" id="claim"${s.gate.busy?" disabled":""}>${ic("check")}pair this device</button><button class="btn" type="button" data-a="notme">not me</button></div></form>
 <p class="cap">After pairing, this device stays signed in. Remove it any time in “my devices”.</p>`)};
const qrPanel=s=>{const q=s.pairLink;return `<section class="qrp" aria-label="pairing link">${q.out?`<p class="ohd" style="margin:0">// this link ran out</p><p>Make a new one when the other device is ready.</p><button class="btn pri" data-a="qr">${ic("reset")}make a new link</button>`
 :`<p class="ohd" style="margin:0">// scan on the new device</p>${s.qr?`<svg class="qr" viewBox="0 0 ${+s.qr.size} ${+s.qr.size}" shape-rendering="crispEdges" role="img" aria-label="QR code of the pairing link"><path fill="#0e0e0e" d="${esc(s.qr.d)}"/></svg>`:""}<p class="code" id="link">${esc(q.link)}</p><p style="margin:0">for ${esc(s.name)} · works once · runs out in <b class="qrc">${mmss(q.left)}</b></p><div class="btns" style="justify-content:center"><button class="btn pri" data-a="qrcopy">${ic("copy")}copy link</button><button class="btn" data-a="qrx">cancel link</button></div><p class="cap" style="margin:0">Anyone with the link can pair once, so send it only to the device you mean.</p>`}</section>`};
const devView=s=>page(s,"devices",`<h3 class="hi2">My devices</h3>
 <p class="hint" style="margin:4px 0 0">Devices that can open ${esc(s.name)}'s day. You only see and remove your own${s.other?`; ${esc(s.other.name)} manages theirs`:""}. Removing a device signs it out at once.</p>
 ${s.devices?`<ul class="devs" id="devices">${s.devices.map(d=>{const D=esc(d.id);return `<li data-id="${D}"><span class="dic">${ic(I[d.kind]?d.kind:"laptop")}</span><span><b>${esc(d.name)}</b>${d.me?'<em class="tag shr">this device</em>':""}<small>last seen ${esc(d.seen)} · paired ${esc(d.paired)}</small></span><span class="c">${s.rm===d.id?`<span class="cf">${d.me?"Sign out here?":"Remove it?"} It needs a new pairing link to get back in. <button class="btn dng sm" data-a="rmok" data-k="${D}">${d.me?"sign out":"remove"}</button><button class="btn sm" data-a="rmx" data-k="${D}">keep</button></span>`:`<button class="btn sm" data-a="rmdev" data-k="${D}" aria-label="${d.me?"sign out this device":"remove "+esc(d.name)}">${d.me?"sign out":"remove"}</button>`}</span></li>`}).join("")}</ul>`:`<p class="cap" role="status">${s.devices===false?"Can't load your devices. Check your connection; the list loads when you're back online.":"loading the list…"}</p>`}
 ${s.pairLink?qrPanel(s):`<button class="add" data-a="qr">${ic("plus")}pair a new device</button>`}`,3);
/* ---------------- one app frame ---------------- */
export function render(s,nw){const v=s.view;
 const body=v==="year"?yearView(s):v==="edit"?editView(s,nw):v==="devices"?devView(s):v==="pick"?pickView(s):v==="unpaired"?unpairedView(s):v==="pair"?pairView(s):dayView(s,nw);
 const gated=v==="pick"||v==="unpaired"||v==="pair";
 return `<div class="app S${isK(s)?" K":""}">${gated?updV(s):""}${body}${v==="day"?timerV(s):""}${gated?"":restoreV(s)}${toastV(s)}</div>`}
// the dogs walk tile by tile from where they were to the new tile; the white one trails behind
const GAP=.8;
const W0={wpos:null,raf:0,date:null}; // where the dogs stand between paints
export function afterPaint(root,s,prev){const st=W0;if(s.date!==st.date||(prev&&prev.view!==s.view))st.wpos=null;st.date=s.date;walkers(root,st,!!s.bump)}
function walkers(root,s,bump){const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches,svgs=[...root.querySelectorAll(".park svg")];cancelAnimationFrame(s.raf);s.raf=0;if(!svgs.length)return;
 const I=svgs.map(svg=>{const d=svg.dataset,ox=+d.ox,oy=+d.oy,tw=+d.tw,N=+d.n;return {svg,N,PA:pathOf(N),P:(i,j)=>[ox+(i-j)*tw/2,oy+(i+j)*tw/4],dp:[0,1].map(k=>svg.querySelector(".dp"+k))}});
 const N=I[0].N,tgt=+svgs[0].dataset.have,end=N>0&&tgt>=N;
 const xy=(q,t)=>{const c=m=>q.P(q.PA[m][0]+.5,q.PA[m][1]+.5);if(q.N<1){const a=c(0);return [a[0]+t*20,a[1]]}if(t<0){const a=c(0),b=c(1);return[a[0]+(a[0]-b[0])*-t,a[1]+(a[1]-b[1])*-t]}
  const a=Math.min(q.N-1,Math.floor(t)),fr=t-a,A=c(a),B=c(a+1);return[A[0]+(B[0]-A[0])*fr,A[1]+(B[1]-A[1])*fr]};
 const place=pos=>I.forEach(q=>{const ys=[0,1].map(k=>{const t=pos-.3*Math.max(0,pos-(q.N-1))-(k?GAP:0),[x,y]=xy(q,t);q.dp[k].setAttribute("transform",`translate(${n1(x)} ${n1(y)})`);return y});
  const g=q.dp[0].parentNode;if((ys[0]>=ys[1])!==(g.lastElementChild===q.dp[0]))g.appendChild(ys[0]>=ys[1]?q.dp[0]:q.dp[1])});
 const pose=(p,back)=>I.forEach(q=>q.dp.forEach(d=>{d.querySelector(".dog").dataset.pose=p;d.querySelector(".flip").setAttribute("transform",back?"scale(-1 1)":"")}));
 const arrive=()=>{pose(end?"joy":"sit",0);if(bump&&!end&&!reduce)I.forEach(q=>q.dp.forEach((d,k)=>{d.querySelectorAll(".ps .hop").forEach(h=>h.animate([{transform:"translateY(0)"},{transform:"translateY(-7px)",offset:.35},{transform:"translateY(0)"}],{duration:420,delay:k*120,easing:"ease-out"}));
  const g=d.querySelector(".dog");g.classList.add("wag");setTimeout(()=>g.classList.remove("wag"),1300)}))};
 if(bump&&!reduce)I.forEach(q=>{const tl=q.svg.querySelector(`.tile[data-n="${tgt}"]`);if(tl&&tgt)tl.animate([{transform:"translateY(-14px)",opacity:0},{transform:"translateY(0)",opacity:1}],{duration:520,easing:"cubic-bezier(.2,1.4,.4,1)"})});
 let pos=s.wpos==null?tgt:Math.max(0,Math.min(s.wpos,N));
 if(reduce||Math.abs(tgt-pos)<1e-3){s.wpos=tgt;place(tgt);arrive();return}
 const sp=Math.abs(tgt-pos)>2.5?3.4:1.7;I.forEach(q=>q.svg.style.setProperty("--step",(.5*1.7/sp).toFixed(3)+"s"));
 let last=0;const step=now=>{const dt=last?Math.min(.05,(now-last)/1000):0;last=now;const d=tgt-pos;
  if(Math.abs(d)<1e-3){pos=tgt;s.wpos=pos;place(pos);arrive();s.raf=0;return}
  pos+=Math.sign(d)*Math.min(Math.abs(d),sp*dt);s.wpos=pos;pose("walk",d<0);place(pos);s.raf=requestAnimationFrame(step)};
 place(pos);pose("walk",tgt<pos);s.raf=requestAnimationFrame(step)}
