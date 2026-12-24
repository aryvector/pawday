// pawday sticker game (feature "stickers", diary style): which stickers exist and what opens each one. No DOM.
//
// Two kinds of rule. "streak" stickers are open only while the streak is long enough: miss a day and they lock again.
// Every other sticker, once earned, stays open for good: the day it was earned is kept in me.album.got.
// The originals are static/st/<id>.svg (drawn by tools/stickers.mjs). A person's own pictures come from the private config.
export const POSES=["happy","sleepy","party","rainy","snack","fancy"];
const WHO={mochi:"Mochi",pip:"Pip",tofu:"Tofu",biscuit:"Biscuit",fern:"Fern",boba:"Boba",plum:"Plum",dango:"Dango",maple:"Maple",pebble:"Pebble",clover:"Clover",nori:"Nori",peach:"Peach"};
// one step per character, in the order above; 0 = open from the start
const STEPS={happy:["good",0,0,0,0,3,6,10,15,21,28,40,55,75],sleepy:["mood",3,6,10,15,20,27,35,45,60,75,95,120,150],party:["perfect",1,2,4,6,9,13,18,24,31,40,50,65,80],
 rainy:["streak",2,3,4,5,6,7,9,11,13,15,18,21,25],snack:["count",3,6,10,15,21,28,36,45,55,70,90,115,150],fancy:["streak",30,37,45,52,60,75,90,110,130,160,200,270,365]};
const THINGS={book:["Book","books",1],tea:["Tea cup","books",3],candle:["Candle","books",6],pencil:["Pencil","projects",1],palette:["Palette","projects",3],trophy:["Trophy","projects",5],
 acorn:["Acorn","walk",3],leaf:["Leaf","walk",10],shroom:["Mushroom","walk",25],mountain:["Mountain","walk",50],bone:["Bone","paws",10],ball:["Ball","paws",40],kennel:["Kennel","paws",100],
 letter:["Letter","note",3],photo:["Photo","note",10],ink:["Ink pot","note",30],snowglobe:["Snow globe","winter",1],blossom:["Blossom","spring",1],melon:["Melon","summer",1],pumpkin:["Pumpkin","autumn",1]};
export const FINISH={};STEPS.fancy.slice(1).forEach((n,i)=>FINISH[Object.keys(WHO)[i]+"-fancy"]=n<60?"glitter":n<200?"holo":"gold");
const ART=[...POSES.flatMap(p=>Object.keys(WHO).map((w,i)=>({id:w+"-"+p,name:`${WHO[w]}, ${p}`,set:"friends",rule:[STEPS[p][0],STEPS[p][i+1]],fin:FINISH[w+"-"+p]||""}))),
 ...Object.entries(THINGS).map(([id,[name,m,n]])=>({id,name,set:"things",rule:[m,n],fin:""}))].map(x=>({...x,src:`static/st/${x.id}.svg`}));
// looks of an own picture: the picture stays as it is, only its frame changes. Each look is earned once, for good. i: place of the picture
export const LOOKS={glitter:i=>["best",2+i],holo:i=>["good",2+2*i],gold:i=>[["perfect","count","mood"][i%3],3+4*Math.floor(i/3)],heart:i=>[["timed","note","walk"][i%3],5+5*Math.floor(i/3)]};
// every sticker of a person: {id, name, set: mine|friends|things, rule: [what, how many], fin, src? (original), pic? (own picture)}.
// An own picture has looks: [itself, ...its looks]; a look has base: the picture it belongs to
let memo={};
export function catalog(profile){const ids=(profile&&profile.stickerIds)||[],key=ids.join();if(memo.key===key)return memo.val;
 const own=ids.map((x,i)=>({id:"p-"+x,name:`my picture ${i+1}`,set:"mine",rule:i<22?["good",0]:i%2?["streak",5+3*((i-23)/2)]:["good",5+5*((i-22)/2)],fin:"",pic:i}));
 for(const b of own)b.looks=[b,...Object.entries(LOOKS).map(([fin,f])=>({id:b.id+"-"+fin,name:`${b.name}, ${fin}`,set:"mine",rule:f(b.pic),fin,pic:b.pic,base:b}))];
 const list=[...own.flatMap(b=>b.looks),...ART],val={list,by:new Map(list.map(x=>[x.id,x]))};memo={key,val};return val}
export const isStreak=x=>x.rule[0]==="streak"&&x.rule[1]>0;
// own rule met? st: the numbers from core statsOf, got: {id: date earned}
export const isEarned=(x,st,got)=>!x.rule[1]||(isStreak(x)?st.streak>=x.rule[1]:!!(got&&got[x.id])||(st[x.rule[0]]||0)>=x.rule[1]);
// usable now? a look also needs its picture to be open
export const isOpen=(x,st,got)=>isEarned(x,st,got)&&(!x.base||isEarned(x.base,st,got));
// the look chosen for an own picture (album.use), as long as it is usable
export const lookOf=(x,st,album)=>{const b=x.base||x,u=b.looks&&b.looks.find(y=>y.fin&&y.fin===((album||{}).use||{})[b.id]);return u&&isOpen(u,st,(album||{}).got)?u:b};
const W={streak:n=>`${n}-day streak`,best:n=>`reach a ${n}-day streak once`,good:n=>`${n} good day${n>1?"s":""}`,perfect:n=>`${n} full day${n>1?"s":""}`,mood:n=>`mood logged ${n}×`,count:n=>`counter filled ${n}×`,timed:n=>`${n} timers done`,note:n=>`${n} day notes`,walk:n=>`${n} walks`,
 paws:n=>`${n} dog outings`,books:n=>`${n} book${n>1?"s":""} finished`,projects:n=>`${n} project${n>1?"s":""} finished`,winter:()=>"a good day in winter",spring:()=>"a good day in spring",summer:()=>"a good day in summer",autumn:()=>"a good day in autumn"};
export const ruleTxt=x=>x.rule[1]?W[x.rule[0]](x.rule[1]):"open from the start";
