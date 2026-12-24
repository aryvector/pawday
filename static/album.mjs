// pawday sticker game (feature "stickers", diary style): which stickers exist and what opens each one. No DOM.
//
// One rule per kind, all counted from album.start (the first day the game was used):
//   open    the first 22 own pictures
//   star    pictures bought with stars, any order: a good day gives 1 star, a full day 2
//   streak  pictures that are open only while the streak is long enough: when it breaks they lock again
//   pack    the drawn originals, 2 random ones per pack: 5 good days in a week (Monday to Sunday) give a pack, the first is a gift
//   wear    looks of an own picture, by ticks on a row that wears it
// What was bought, unpacked or worn enough stays for good (album.got). Stars and packs left are worked out from the days and album.got.
// The originals are static/st/<id>.svg (drawn by tools/stickers.mjs). A person's own pictures come from the private config.
export const POSES=["happy","sleepy","party","rainy","snack","fancy"],PRICE=10,PACK=2,WEEK=5;
const WHO={mochi:"Mochi",pip:"Pip",tofu:"Tofu",biscuit:"Biscuit",fern:"Fern",boba:"Boba",plum:"Plum",dango:"Dango",maple:"Maple",pebble:"Pebble",clover:"Clover",nori:"Nori",peach:"Peach"};
const THINGS={book:"Book",tea:"Tea cup",candle:"Candle",pencil:"Pencil",palette:"Palette",trophy:"Trophy",acorn:"Acorn",leaf:"Leaf",shroom:"Mushroom",mountain:"Mountain",bone:"Bone",ball:"Ball",kennel:"Kennel",
 letter:"Letter",photo:"Photo",ink:"Ink pot",snowglobe:"Snow globe",blossom:"Blossom",melon:"Melon",pumpkin:"Pumpkin"};
const ART=[...POSES.flatMap(p=>Object.entries(WHO).map(([w,n])=>({id:w+"-"+p,name:`${n}, ${p}`,set:"friends"}))),...Object.entries(THINGS).map(([id,name])=>({id,name,set:"things"}))]
 .map(x=>({...x,rule:["pack",0],fin:"",src:`static/st/${x.id}.svg`}));
// looks of an own picture: the picture stays as it is, only its frame changes. The number is how many ticks it takes
export const LOOKS={glitter:7,holo:21,gold:45,heart:90};
const STREAK=[3,5,7,9,11,13,15,17,19,21,23,25,28,30];
// every sticker of a person: {id, name, set: mine|friends|things, rule: [kind, number], fin, src? (original), pic? (own picture)}.
// An own picture has looks: [itself, ...its looks]; a look has base: the picture it belongs to
let memo={};
export function catalog(profile){const ids=(profile&&profile.stickerIds)||[],key=ids.join();if(memo.key===key)return memo.val;
 const own=ids.map((x,i)=>({id:"p-"+x,name:`my picture ${i+1}`,set:"mine",rule:i<22?["open",0]:i%2&&i<50?["streak",STREAK[(i-23)/2]]:["star",PRICE],fin:"",pic:i}));
 for(const b of own)b.looks=[b,...Object.entries(LOOKS).map(([fin,n])=>({id:b.id+"-"+fin,name:`${b.name}, ${fin}`,set:"mine",rule:["wear",n],fin,pic:b.pic,base:b}))];
 const list=[...own.flatMap(b=>b.looks),...ART],val={list,by:new Map(list.map(x=>[x.id,x]))};memo={key,val};return val}
export const isStreak=x=>x.rule[0]==="streak";
export const wornCount=(x,album)=>((album||{}).wear||{})[(x.base||x).id]||0;
// own rule met? st: the numbers from core statsOf
export const isEarned=(x,st,album)=>{const [m,n]=x.rule;return m==="open"||(m==="streak"?st.streak>=n:!!((album||{}).got||{})[x.id]||m==="wear"&&wornCount(x,album)>=n)};
// usable now? a look also needs its picture to be open
export const isOpen=(x,st,album)=>isEarned(x,st,album)&&(!x.base||isEarned(x.base,st,album));
// stars and packs left to use
export function wallet(profile,st,album){const got=(album||{}).got||{},L=catalog(profile).list,n=m=>L.filter(x=>x.rule[0]===m&&got[x.id]).length,left=ART.length-n("pack");
 return {stars:Math.max(0,st.stars-PRICE*n("star")),packs:left?Math.max(0,st.packs-Math.floor(n("pack")/PACK)):0}}
// the look chosen for an own picture (album.use), as long as it is usable
export const lookOf=(x,st,album)=>{const b=x.base||x,u=b.looks&&b.looks.find(y=>y.fin&&y.fin===((album||{}).use||{})[b.id]);return u&&isOpen(u,st,album)?u:b};
// {row key: id of the sticker it wears}: the one chosen for it while that is open, else the next open own picture
export function wornOf(profile,rows,st,album){const {list,by}=catalog(profile),L=list.filter(x=>x.looks&&isOpen(x,st,album)),out={};
 rows.filter(r=>r.kind!=="info"&&r.kind!=="dogs").forEach((r,i)=>{const c=r.st&&by.get(r.st),x=c&&(c.base||c);out[r.k]=x&&isOpen(x,st,album)?x.id:L.length?L[i%L.length].id:null});return out}
const W={open:()=>"open from the start",star:n=>`${n} stars`,streak:n=>`${n}-day streak`,pack:()=>"in a surprise pack",wear:n=>`wear it ${n} times`};
export const ruleTxt=x=>W[x.rule[0]](x.rule[1]);
