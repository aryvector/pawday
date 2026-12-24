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
// special editions of the first 22 own pictures: the picture stays as it is, only its frame changes
const lad=(m,...n)=>n.map(x=>[m,x]);
const EDITIONS={glitter:lad("streak",2,3,4,5,6,7,8,9,10,12,14,16,18,20,22,24,26,28,30,33,36,40),holo:lad("good",2,4,6,8,11,14,17,20,24,28,32,36,40,45,50,55,60,66,72,78,84,90),
 gold:[...lad("perfect",3,7,12,17,23,30,38,47),...lad("count",7,14,25,40,60,80,110),...lad("mood",5,12,25,40,65,90,130)],heart:[...lad("timed",5,15,30,60),...lad("note",5,15,30,60),...lad("walk",5,15,40,80)]};
// every sticker of a person: {id, name, set: mine|friends|things, rule: [what, how many], fin, src? (original), pic? (own picture)}
let memo={};
export function catalog(profile){const ids=(profile&&profile.stickerIds)||[],key=ids.join();if(memo.key===key)return memo.val;
 const own=ids.map((x,i)=>({id:"p-"+x,name:`my picture ${i+1}`,set:"mine",rule:i<22?["good",0]:i%2?["streak",5+3*((i-23)/2)]:["good",5+5*((i-22)/2)],fin:"",pic:i}));
 const ed=Object.entries(EDITIONS).flatMap(([fin,R])=>R.slice(0,ids.length).map((rule,i)=>({id:`p-${ids[i]}-${fin}`,name:`my picture ${i+1}, ${fin}`,set:"mine",rule,fin,pic:i})));
 const list=[...own,...ed,...ART],val={list,by:new Map(list.map(x=>[x.id,x]))};memo={key,val};return val}
export const isStreak=x=>x.rule[0]==="streak"&&x.rule[1]>0;
// open now? st: the numbers from core statsOf, got: {id: date earned}
export const isOpen=(x,st,got)=>!x.rule[1]||(isStreak(x)?st.streak>=x.rule[1]:!!(got&&got[x.id])||(st[x.rule[0]]||0)>=x.rule[1]);
const W={streak:n=>`${n}-day streak`,good:n=>`${n} good day${n>1?"s":""}`,perfect:n=>`${n} full day${n>1?"s":""}`,mood:n=>`mood logged ${n}×`,count:n=>`counter filled ${n}×`,timed:n=>`${n} timers done`,note:n=>`${n} day notes`,walk:n=>`${n} walks`,
 paws:n=>`${n} dog outings`,books:n=>`${n} book${n>1?"s":""} finished`,projects:n=>`${n} project${n>1?"s":""} finished`,winter:()=>"a good day in winter",spring:()=>"a good day in spring",summer:()=>"a good day in summer",autumn:()=>"a good day in autumn"};
export const ruleTxt=x=>x.rule[1]?W[x.rule[0]](x.rule[1]):"open from the start";
