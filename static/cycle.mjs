// pawday cycle: predicts periods, fertile days and ovulation from past start dates (feature "cycle"). No DOM, no dependencies.
//
// A small Bayesian model. A person has a usual cycle length `mu` and a spread `sd` (how irregular she is); both are unknown.
// Every pair on a grid gets a starting weight (from population data), and each logged cycle re-weights the pairs. A
// prediction averages over all pairs, so two or three dates give a sensible, wide answer and more dates narrow it.
//   - A logged gap may hide a forgotten period (two cycles in one), so one missed entry hardly moves the result.
//   - Older cycles count a little less (FADE), so a slow change is followed.
//   - Days that passed without a period are ruled out, so a late period moves the forecast by itself.
// The numbers in PRIOR, LUTEAL and BLEED were fitted on the public Marquette data (Fehring 2012, 159 women, 1665 cycles) with
// the spread widened for irregular cycles. The idea of modelling skipped entries: Li, Urteaga et al., JAMIA 2022;29(1):3-11.
// Fertile window = ovulation day and the five days before it: Wilcox et al., BMJ 2000;321:1259.
// These are estimates from dates alone. They cannot confirm ovulation and are not birth control.
import {isDate} from "./core.mjs";

export const MINGAP=10,MAXGAP=130,MAXBLEED=15,STALE=100,YEAR=13; // days; STALE: no forecast this long after the last start; YEAR: starts that cover 12 months
const MUS=[...Array(44)].map((_,i)=>17+i),SDS=[.7,1,1.4,2,2.8,4,5.6,8,11];
const PRIOR={mean:28,sd:2.2,wide:.3,spread:.75,spreadSd:.7,tail:6,skew:1.25,skip:.08,irregularLonger:3},FADE=.93;
const LUTEAL={at29:13.2,slope:.2,sd:2.1}; // days after ovulation day up to the next period, so ovulation = next start - luteal - 1
const BLEED=[0,0,21,63,346,629,380,155,41,20,4,1,0,0,0,1]; // women-cycles per length in days
const serial=iso=>Math.round(Date.parse(iso+"T00:00:00Z")/864e5),iso=n=>new Date(n*864e5).toISOString().slice(0,10);
const norm=a=>{let z=0;for(const x of a)z+=x;return z?a.map(x=>x/z):a};

// chance of each cycle length in days: a skewed Student t (long cycles are commoner than short ones), summed over each day
function lengths(mu,sd){const a=new Float64Array(MAXGAP+1),{tail:nu,skew}=PRIOR;
 for(let L=MINGAP;L<=MAXGAP;L++)for(const o of [-.33,0,.33]){const x=(L+o-mu)/(L+o>mu?sd*skew:sd/skew);a[L]+=Math.pow(1+x*x/nu,-(nu+1)/2)}
 return norm(a)}
let GRID;
const grid=()=>GRID||(GRID=MUS.flatMap(mu=>SDS.map(sd=>{const P=PRIOR,ls=Math.log(sd),c=P.mean+P.irregularLonger*(ls-P.spread),bell=(m,s)=>Math.exp(-.5*((mu-m)/s)**2)/s;
 return {mu,sd,p:lengths(mu,sd),two:lengths(2*mu,sd*Math.SQRT2),lw:Math.log((1-P.wide)*bell(c,P.sd)+P.wide*bell(c+2,P.sd*2.5))-.5*((ls-P.spread)/P.spreadSd)**2}})));

function weigh(lens){const G=grid(),n=lens.length;
 const lw=G.map(g=>lens.reduce((s,L,i)=>s+Math.pow(FADE,n-1-i)*Math.log((1-PRIOR.skip)*g.p[L]+PRIOR.skip*g.two[L]+1e-12),g.lw)),top=Math.max(...lw);
 return norm(lw.map(x=>Math.exp(x-top)))}
// shortest run of days that holds the period start with 80% chance
function range(p,want=.8){let b=0,s=0,best=null;
 for(let a=0;a<p.length;a++){while(b<p.length&&s<want)s+=p[b++];if(s<want-1e-9)break;if(!best||b-a<best[1]-best[0]+1)best=[a,b-1];s-=p[a]}
 return best||[0,p.length-1]}
// the "give or take" k next to a date m. The model's own 60% holds the real start 7 times in 10, because k is rounded up to
// whole days and the model is a little careful (checked 1 to 12 starts ahead on 40 simulated histories of 30 cycles)
const near=(p,m)=>{let s=p[m],k=0;while(s<.6&&k<p.length){k++;s+=(p[m-k]||0)+(p[m+k]||0)}return k};
const middle=p=>{let s=0;for(let i=0;i<p.length;i++){s+=p[i];if(s>=.5)return i}return p.length-1};
const luteal=C=>{const a=new Float64Array(23),m=LUTEAL.at29+LUTEAL.slope*(Math.max(20,Math.min(45,C))-29);for(let l=7;l<23;l++)a[l]=Math.exp(-.5*((l-m)/LUTEAL.sd)**2)+.002;return norm(a)};
// chance that a period still bleeds on its day j (0 = the first day): population lengths, soon outweighed by her own
function bleeding(own){const w=norm(BLEED).map(x=>x*2);
 for(const n of own.slice(-12)){w[n]+=.5;w[Math.max(1,n-1)]+=.25;w[Math.min(MAXBLEED,n+1)]+=.25}
 const p=norm(w),s=[];let left=1;for(let j=0;j<MAXBLEED;j++){left-=p[j];s[j]=Math.max(0,left)}return s}

// logged periods {start: {e?: last day}} as a sorted list of {s, e, n (days bled), gap (days to the next start)}
export function periodsOf(c){const L=Object.entries((c&&c.p)||{}).filter(([s])=>isDate(s)).sort((a,b)=>a[0]<b[0]?-1:1).map(([s,x])=>({s,e:isDate(x.e)&&x.e>=s?x.e:"",n:0,gap:0}));
 L.forEach((x,i)=>{if(x.e)x.n=serial(x.e)-serial(x.s)+1;if(L[i+1])x.gap=serial(L[i+1].s)-serial(x.s)});return L}

function forecast(L,today,ahead=3){const last=L[L.length-1],lens=L.slice(0,-1).map(x=>x.gap).filter(g=>g>=MINGAP&&g<=MAXGAP).slice(-24);
 const G=grid(),w=weigh(lens),s0=serial(last.s),c=serial(today)-s0,from=Math.max(MINGAP,c),SPAN=MAXGAP*Math.max(3,Math.ceil(ahead/2))+1;
 const starts=[...Array(ahead)].map(()=>new Float64Array(SPAN));let mu=0,sd=0,late=0;
 // the starts ahead, pair by pair: a long usual cycle is long every time, so the error adds up honestly
 G.forEach((g,i)=>{mu+=w[i]*g.mu;sd+=w[i]*g.sd;if(w[i]<2e-5)return;
  let a=new Float64Array(SPAN),before=0;for(let x=MINGAP;x<=MAXGAP;x++){if(x<from)before+=g.p[x];else a[x]=w[i]*g.p[x]}late+=w[i]*before;
  for(let k=0;;k++){for(let d=0;d<SPAN;d++)starts[k][d]+=a[d];if(k===ahead-1)break;
   const b=new Float64Array(SPAN);for(let d=0;d<SPAN;d++)if(a[d]>1e-9)for(let x=MINGAP;x<=MAXGAP&&d+x<SPAN;x++)if(g.p[x]>1e-6)b[d+x]+=a[d]*g.p[x];a=b}});
 return {last,lens,s0,c,mu,sd,late,starts:starts.map(a=>norm(a))}}

let memo={};
// everything the screen needs; `today` an ISO date. null without any logged period
export function predict(c,today){const key=JSON.stringify([c&&c.p,today]);if(memo.key===key)return memo.val;
 const L=periodsOf(c).filter(x=>x.s<=today);let out=null;
 if(L.length){const F=forecast(L,today,YEAR),{s0,starts}=F,S=bleeding(L.map(x=>x.n).filter(n=>n>0&&n<=MAXBLEED)),usual=S.filter(x=>x>=.5).length,day=F.c+1,stale=F.c>=STALE;
  const at=(p,q)=>{const d=serial(q)-s0;return d>=0&&d<p.length?p[d]:0},SPAN=starts[0].length,bleed=new Float64Array(SPAN),ov=new Float64Array(SPAN),fertile=new Float64Array(SPAN);
  if(!stale){
   if(!F.last.e)for(let j=0;j<MAXBLEED;j++)if(j>=F.c)bleed[j]=S[j]/(S[Math.max(0,Math.min(F.c,MAXBLEED-1))]||1);
   starts.forEach((p,k)=>{for(let s=0;s<SPAN;s++){if(p[s]<1e-7)continue;const lu=luteal(k?F.mu:s);
    for(let j=0;j<MAXBLEED&&s+j<SPAN;j++)bleed[s+j]+=p[s]*S[j];
    for(let l=7;l<23;l++)if(s>l)ov[s-l-1]+=p[s]*lu[l]}});
   for(let d=0;d<SPAN;d++)for(let j=0;j<=5&&d+j<SPAN;j++)fertile[d]+=ov[d+j]}
  const span=p=>{const [a,b]=range(p),m=middle(p);return {lo:iso(s0+a),hi:iso(s0+b),mid:iso(s0+m),near:near(p,m)}},open=!F.last.e&&F.c<MAXBLEED&&(F.c<usual||S[F.c]>=.2);
  const year=stale?[]:starts.map(span).filter((n,i)=>i<3||serial(n.mid)-serial(today)<=366),next=year.slice(0,3);
  // ovulation of the running cycle, then of the next ones: the day with the best chance and the six fertile days around it
  const ovs=stale?[]:starts.map((p,k)=>{const o=new Float64Array(SPAN);for(let s=0;s<SPAN;s++)if(p[s]>1e-7){const lu=luteal(k?F.mu:s);for(let l=7;l<23;l++)if(s>l)o[s-l-1]+=p[s]*lu[l]}
   const m=middle(norm(o)),[a,b]=range(norm(o));return {day:iso(s0+m),lo:iso(s0+a),hi:iso(s0+b),from:iso(s0+m-5)}});
  // what the calendar marks: 2 an expected period day, 1 a day it may well move to (next three only: later it would be every day)
  const mark=q=>{const d=serial(q);if(open&&d>=s0&&d<s0+usual)return 2;let r=0;
   year.forEach((n,i)=>{const m=serial(n.mid),e=m+usual-1;if(d>=m&&d<=e)r=2;else if(!r&&i<3&&d>=m-n.near&&d<=e+n.near)r=1});return r};
  // fertile days: every likely one for the next three cycles, only the best guess after that
  const isFertile=q=>!!next.length&&(q<=next[2].mid?at(fertile,q)>=.2:ovs.some(o=>q>=o.from&&q<=o.day));
  out={n:L.length,cycles:F.lens.length,usual:Math.round(F.mu),typical:F.lens.length>2?[...F.lens].sort((a,b)=>a-b)[F.lens.length>>1]:Math.round(F.mu),spread:F.sd,bleed:usual,day,open,stale,
   next,year,ovs,mark,isFertile,late:!stale&&F.late>.9?F.c-Math.round(F.mu):0,
   until:stale?null:serial(next[0].mid)-serial(today),
   chance:q=>({bleed:Math.min(1,at(bleed,q)),fertile:Math.min(1,at(fertile,q)),ov:Math.min(1,at(ov,q))})}}
 memo={key,val:out};return out}

// how the forecast would have done on her own last 12 cycles: [starts at most 2 days off, cycles checked]
let rec={};
export function trackRecord(c){const key=JSON.stringify(c&&c.p);if(rec.key===key)return rec.val;const L=periodsOf(c),got=[];
 for(let i=Math.max(3,L.length-12);i<L.length;i++){if(L[i-1].gap>=MAXGAP)continue;const F=forecast(L.slice(0,i),L[i-1].s,1);got.push(Math.abs(L[i-1].gap-middle(F.starts[0]))<=2)}
 rec={key,val:[got.filter(Boolean).length,got.length]};return rec.val}

// things worth a question or a doctor's look. Limits: FIGO 2018 (cycles of 24 to 38 days, bleeding up to 8 days)
export function notesOf(c,today){const L=periodsOf(c),lens=L.map(x=>x.gap).filter(Boolean),out=[],p=predict(c,today);if(!p)return out;
 const mid=[...lens].sort((a,b)=>a-b)[lens.length>>1];
 L.forEach(x=>{if(lens.length>=3&&x.gap>=1.7*mid&&x.gap<=2.5*mid)out.push({k:"gap",s:x.s,e:iso(serial(x.s)+x.gap),n:x.gap})});
 const rec=L.slice(-7),g=rec.map(x=>x.gap).filter(Boolean),b=rec.map(x=>x.n).filter(Boolean),most=(a,f)=>a.length>=3&&a.filter(f).length>a.length/2;
 if(most(g,x=>x<24))out.push({k:"short"});else if(most(g,x=>x>38&&x<1.7*mid))out.push({k:"long"});
 if(b.slice(-2).some(x=>x>8))out.push({k:"heavy"});
 if(p.day>90)out.push({k:"none",n:p.day-1});
 return out}
