// Node test with the shipped classic scripts. Synthetic tiles isolate one variable at a time;
// the settling/queue/upgrade checks use the actual new-game, production and save code.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const scripts=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
function run(){
 const setup=(seed=3,startStyle="developed")=>{
   newMap({seed,civ:"england",type:"coast",size:"small",mode:0,speed:"quick",ai:2,startStyle});
   return towns(0)[0]
 };
 const audit=label=>assert(valid(JSON.parse(JSON.stringify(G))),"invalid save "+label);
 const grant=(k,f=0)=>{
   if(!k||has(f,k))return;
   TECH[k][2].forEach(v=>grant(v,f));
   G.ps[f].tech.push(k)
 };
 const setStock=(k,x)=>{if(k==="coal")G.ps[0].coal12=x;else G.ps[0].stock[k]=x};
 const tile=(i,k)=>{
   const d=Resource14.defs[k],t=G.map[i];
   t.res=t.imp=t.s="";for(const z of ["feature","floodplain","seaResource","bonus14","stone","deposit14"])delete t[z];
   const site=d.sites[0];
   t.type=({g:"grass",h:"hill",a:"sand",j:"forest",f:"forest",r:"sea",w:"sea",p:"grass",d:"sand"})[site];
   if(site==="j")t.feature="rainforest";
   if(site==="r")t.feature="reef";
   if(site==="p"||site==="d")t.floodplain=true;
   if(k==="stone")t.stone=true;
   else if(t.type==="sea")t.seaResource=k;
   else if(d.kind==="strategic")t.deposit14=k;
   else if(d.kind==="bonus")t.bonus14=k;
   else t.res=k;
   return t
 };
 for(const k of Resource14.ids()){
   const c=setup(),p=G.ps[0],d=Resource14.defs[k],u=army(0).find(v=>v.type==="builder"),i=u.i;
   assert(c.land.includes(i));
   const t=tile(i,k),z=c.land.find(a=>a!==i&&adj[i].includes(a));
   if(d.kind==="strategic"){
     const snapshot=()=>JSON.stringify([earns(i),harvest(i),improvement(i),allowedImp(0,i),landPrice(c,i),ringScore(c,i),
       zoneTerrainReason(G,c,"college",i),zonePreview(c,"forge",z),workers(c),production(0),tileInfo(i),builderUI(u)]);
     assert.equal(Resource14.visible(i), "");const a=snapshot();delete t.deposit14;
     assert.equal(snapshot(),a,k+" leaked");t.deposit14=k;
     const b=zoneBreakdown({i:z,k:"forge"},[],c,[]).base;
     assert(!production(0)[k]);grant(d.tech,1);
     assert.equal(Resource14.known(i,1),k);assert.equal(Resource14.visible(i,0),"");
     grant(d.tech);
     assert.equal(Resource14.visible(i,0),k);
     assert.equal(zoneBreakdown({i:z,k:"forge"},[],c,[]).base,b+1);
     assert(zoneTerrainReason(G,c,"college",i));
     assert(tileInfo(i).includes(GOODS[k]));
     G.seen[i]=false;visible.delete(i);assert.equal(tileInfo(i),"");assert.equal(resourceCard13(i),"");G.seen[i]=true;visible.add(i)
   }
   const tech=Resource14.impTech(d.imp);
   if(tech&&!has(0,tech)){
     assert(!allowedImp(0,i),k+" missing gate");
     assert.equal(RESEARCH.improvementReason(0,d.imp).key,tech);
     grant(tech)
   }
   if(t.type==="sea"&&!has(0,"sailing"))grant("sailing");
   assert.equal(improvement(i),d.imp,k);
   assert.equal(allowedImp(0,i),true,k+" improvement unavailable");
   const before=harvest(i),n=u.uses;
   assert(improve(u),k);assert.equal(t.imp,d.imp);assert.equal(u.uses,n-1);assert(!allowedImp(0,i));
   assert(harvest(i).some((v,j)=>v>(before[j]||0)),k+" no improvement gain");
   c.pop=1;c.locks=[z];assert(!workers(c).includes(i));
   if(d.kind==="bonus"){
     assert.equal(production(0)[k],undefined);assert(!Object.hasOwn(p.stock,k))
   }else{
     const rate=d.kind==="luxury"?1:d.rate;
     assert.equal(production(0)[k],rate,k);
     Buildings12.settle(0);extract(0);assert.equal(stock14(0,k),rate,k+" extraction");
     if(d.kind==="strategic"){
       setStock(k,49);Buildings12.settle(0);extract(0);assert.equal(stock14(0,k),50,k+" cap");
       c.ds.push({k:"camp",i:z,tier:2});c.b.push("militaryAcademy");assert.equal(cap14(0),80);
       setStock(k,79);Buildings12.settle(0);extract(0);assert.equal(stock14(0,k),80,k+" camp cap")
     }else{
       const m=mood(c);G.turn=4;extract(0);
       assert.equal(stock14(0,k),1);assert.equal(mood(c),m+1);assert.equal(luxury14(c),1);
       p.stock[k]=99;extract(0);assert.equal(luxury14(c),1);
       p.support[k]=false;extract(0);assert.equal(luxury14(c),0)
     }
   }
   warehouse();assert(!/undefined|NaN/.test(dialog),dialog);
   if(HexLocale.code==="en")assert(!/[\u4e00-\u9fff]/.test(dialog))
 }
 console.log(HexLocale.code,"all resource tiles: gates, fog, AI knowledge, yield, supply, stock, grid, storage, warehouse OK");
 {
   const c=setup(),u=army(0).find(v=>v.type==="builder"),i=u.i,t=tile(i,"oil");
   assert.equal(improvement(i),"farm");assert(improve(u));assert(!production(0).oil);
   grant("refining");assert.equal(t.imp,"farm");assert(!production(0).oil);assert(allowedImp(0,i));
   u.mp=1;assert(improve(u));assert.equal(t.imp,"oilWell");assert.equal(production(0).oil,3);
   const j=c.land.find(j=>j!==i);tile(j,"uranium");grant("lens");
   c.q="guard";c.pop=4;assert(queueDistrict(c,"college",j));grant("combinedArms");
   assert.equal(production(0).uranium,0);c.q="trade";advance(c);
   assert.equal(c.q,"college");c.work=ITEMS.college[1];assert(spawn(c));assert.equal(production(0).uranium,3);
   assert(cityRingsValid(G));assert(!legalSite(c,"college",j));
 }
 {
   setup(1,"founding");const u=army(0).find(v=>v.type==="settler");assert(legal(u.i));assert(settle(u));
   const c=towns(0)[0],p=G.ps[0];assert.equal(c.pop,1);assert(productionUnlocked(c,"settler"));
   assert.equal(buildBlock(c,"settler").kind,"population");assert(!switchTo(c,"settler"));assert(!queueAdd(c,"settler"));
   c.pop=2;assert(switchTo(c,"settler"));c.work=ITEMS.settler[1];c.pop=1;p.gold=999;
   const count=army(0).length;assert(!rush(c));assert(!spawn(c));assert.equal(p.gold,999);
   assert.equal(c.work,ITEMS.settler[1]);assert.equal(army(0).length,count);
   c.pop=2;c.locks=workplaces(c).slice(0,2);
   const old=G.units.slice();for(const j of [c.i,...adj[c.i]])if(!at(j))unit(0,j,"scout");
   assert(!spawn(c));assert.equal(c.pop,2);G.units=old;
   assert(spawn(c));assert.equal(c.pop,1);assert(c.locks.length<=1);assert.equal(army(0).length,count+1);audit("settler");
   c.pop=2;assert(switchTo(c,"settler"));assert(rush(c));assert.equal(c.pop,1);assert.equal(army(0).length,count+2);audit("rush");
 }
 {
   const c=setup(),p=G.ps[0];p.gold=999;grant("horsebackRiding");p.stock.iron=15;
   assert(switchTo(c,"horse"));c.work=ITEMS.horse[1];assert(!spawn(c));assert(rushBlock(c));assert.equal(p.stock.iron,15);
   p.stock.horses=4;assert(spawn(c));assert.equal(p.stock.iron,15);assert.equal(p.stock.horses,2);
   grant("castles");const u=army(0).find(v=>v.type==="horse");
   assert(upgradeUnit(u),upgradeWhy(u));assert.equal(p.stock.horses,0);assert.equal(p.stock.iron,15);
   grant("iron");assert(switchTo(c,"heavy"));c.work=ITEMS.heavy[1];assert(spawn(c));assert.equal(p.stock.iron,13);assert.equal(p.stock.horses,0);
   audit("units")
 }
 {
   setup();const f=1,j=towns(f)[0].i;visible.add(j);G.seen[j]=true;Intel.observe();
   const d=DEAL.blank();d.take.uranium=1;d.give.gold=25;
   G.ps[f].stock.uranium=2;grant("combinedArms",f);assert(!DEAL.sign(f,d));grant("combinedArms");
   setStock("uranium",50);assert(!DEAL.sign(f,d));setStock("uranium",49);assert(DEAL.sign(f,d));
   assert.equal(stock14(0,"uranium"),50);assert.equal(stock14(f,"uranium"),1);
   audit("trade");
   // The receipt may be long, but the stored log must remain within save limits.
   const bulk=DEAL.blank();bulk.take.gold=1;
   for(const k of luxuries14){G.ps[0].stock[k]=99;bulk.give[k]=99}
   assert(DEAL.sign(f,bulk));audit("bulk trade");
 }
 {
   const c=setup(),p=G.ps[0];
   // Five independent recipients make the four-city limit observable.
   for(let j=0;j<4;j++)G.cities.push({...c,i:9000+j,pop:1,land:[],ds:[],wonders:[]});
   const active=()=>towns(0).reduce((s,t)=>s+luxury14(t),0);
   p.stock.salt=1;p.stock.silk=1;
   G.turn=3;extract(0);assert.equal(active(),0);
   G.turn=4;extract(0);assert.equal(active(),8);assert.equal(p.stock.salt,0);
   for(let turn=5;turn<=7;turn++){G.turn=turn;extract(0);assert.equal(active(),8)}
   G.turn=8;extract(0);assert.equal(active(),0);
 }
 {
   setup(2,"founding");const u=army(0).find(v=>v.type==="settler");
   tile(u.i,"uranium");assert(legal(u.i));assert(settlementCandidate(u.i));
   grant("combinedArms");assert(!legal(u.i));assert(!settlementCandidate(u.i));
   setup(2,"founding");const v=army(0).find(v=>v.type==="settler");
   tile(v.i,"uranium");assert(settle(v));assert.equal(production(0).uranium,0);
   grant("combinedArms");assert.equal(production(0).uranium,3);
   Buildings12.settle(0);extract(0);assert.equal(stock14(0,"uranium"),3);

 }
 console.log(HexLocale.code,"replacement, district reservations, settler, horse/iron, trade and saves OK")
}
for(const lang of ["zh","en"]){
 const paths=[...scripts.slice(0,scripts.indexOf("game/ART.js")),"game/town.js"];
 const source=read("lang/names.js")+"\n;"+paths.map(k=>read(lang==="en"&&k!=="game/resources.js"?"lang/en/"+k:k)).join("\n;\n");
 vm.runInNewContext(source+"\n;let dialog='';function show(t,h){dialog=h}function button(id,t){return t};("+run.toString()+")()",{assert,console,HexLocale:{code:lang}})
}
