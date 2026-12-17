// No prefabricated save: the first suite uses the shipped map/production/save path.
// The remaining suites place synthetic districts to isolate radius and power rules.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=files.slice(0,files.indexOf("game/ART.js")).map(read).join("\n;\n");
function cases(){
 const B=Buildings12;
 const make=(seed=3,civ="england")=>{
   newMap({seed,civ,size:"small",mode:0,type:"coast",ai:2,speed:"quick",startStyle:"developed"});
   const c=towns(0)[0];c.pop=13;G.ps[0].gold=9999;return c
 };
 const grant=(id,group="tech")=>{
   const arr=G.ps[0][group];if(arr.includes(id))return;
   RESEARCH[group][id][2].forEach(prereq=>grant(prereq,group));arr.push(id)
 };
 const validNow=label=>assert(valid(JSON.parse(JSON.stringify(G))),"save failed "+label);
 const finish=(c,k,i)=>{
   const before=income(c),snap=JSON.stringify(G),check=!zoned(k)&&B.preview(c,k).delta;
   assert.equal(JSON.stringify(G),snap,"preview mutation");
   assert(zoned(k)?assignZone(c,k,i):switchTo(c,k),"project "+k+" "+(buildBlock(c,k)?.text||""));
   c.work=ITEMS[k][1];assert(spawn(c),"finish "+k);validNow(k);
   if(check){const after=income(c);for(const t of keys(YIELDS))assert.equal(after[t]-before[t],check[t]||0,k+" "+t)}
 };
 const chain=(zone,seq)=>{
   for(let seed=3;seed<80;seed++){
     const c=make(seed);
     for(const q of [zone,...seq]){
       const g=RESEARCH.gates(q);
       if(g.civic)grant(g.civic,"civic");if(g.tech)grant(g.tech)
     }
     for(let r=2;r<=3;r++)for(const i of cells)if(dist(c.i,i)===r&&!buyReason(c,i))buyLand(c,i);
     const i=c.land.find(i=>legalSite(c,zone,i));if(i===undefined)continue;
     finish(c,zone,i);
     for(const q of seq){
       finish(c,q);
       assert(B.hasBuilding(c,q),q);
       if(B.rivals[q])assert(!buildable(c,B.rivals[q]),"exclusion "+q)
     }
     const t=income(c),p=G.ps[0],xp=p.gold;
     const before=total(0);economy(0);
     assert.equal(p.gold,Math.max(0,xp+before.gold));
     assert.equal(c.work,0,"idle after chain");validNow("turn "+zone);return
   }
   throw Error("no site "+zone)
 };
 for(const [k,seq] of [
  ["forge",["shop","upforge1","coalPlant"]],["harbor",["upharbor1","upharbor2","seaport"]],
  ["commercial",["market","upcommercial1","upcommercial2"]],["college",["school","upcollege1","upcollege2"]],
  ["camp",["stable","upcamp2","militaryAcademy"]],["camp",["upcamp1","upcamp2","militaryAcademy"]],
  ["theatre",["uptheatre1","artifactMuseum","broadcast"]],["theatre",["uptheatre1","uptheatre2","broadcast"]],
  ["entertainment",["upentertainment1","upentertainment2","stadium"]],
  ["waterpark",["upwaterpark1","upwaterpark2","aquaticsCenter"]],
  ["preserve",["uppreserve1","uppreserve2"]],["holy",["upholy1","upholy2"]],
  ["neighborhood",["foodMarket"]],["neighborhood",["shoppingMall"]],
  ["aerodrome",["upaerodrome1","upaerodrome2"]],["dam",["hydroDam"]]
 ])chain(k,seq);
 console.log("16 generated city paths: gates → build → ledger delta → valid save → economy; alternatives OK");
 for(const variant of ["upcamp1","stable"]){
   const h=make(3,"mongolia");grant("horsebackRiding");grant("bronze");G.ps[0].stock.horses=2;
   for(let r=2;r<=3;r++)for(const i of cells)if(dist(h.i,i)===r&&!buyReason(h,i))buyLand(h,i);
   finish(h,"camp",h.land.find(i=>legalSite(h,"camp",i)));finish(h,variant);
   assert(switchTo(h,"horse"));h.work=ITEMS.horse[1];assert(spawn(h));validNow(variant);
   const u=army(0).find(u=>u.type==="horse");assert.equal(speed(u),ITEMS.horse[4]+Number(variant==="stable"))
 }
 console.log("Mongolia generated stable replacement vs barracks: city-trained cavalry only OK");
 const root=make(),m=pos(9,6),empty=(i,f=0)=>({...root,i,f,ds:[],b:[],land:[],locks:[],name:"城"+i});
 const c=empty(m),add=(k,x,b=[],tier=2,f=0)=>{
   const i=pos(x+9,6),s=empty(i+1,f);s.ds=[{k,i,tier}];s.b=[...b];G.cities.push(s);return s
 };
 const rpt=(k)=>B.report(c).rows.find(x=>x.q===k);
 for(const [q,[z,r,type,n]] of Object.entries(B.areas)){
   for(const dis of [r-1,r,r+1]){
     G.cities=[c];
     const a=add(z,dis,[q],z==="forge"?1:2);
     assert.equal(rpt(q)?.delta?.[type]||0,dis<=r?n:0,q+" distance "+dis);
     a.f=1;assert(!rpt(q),q+" foreign");
     a.f=0;a.b.push("hydroDam");a.ds.push({k:"dam",i:a.i+1,tier:0});
     assert.equal(rpt(q)?.delta?.[type]||0,dis<=r?n+(B.powered[q]?.[1][type]||0):0,q+" powered");
     add(z,3,[q],z==="forge"?1:2);
     const ledger=B.report(c);
     assert.equal(ledger.rows.filter(x=>x.q===q).length,1);
     assert.equal(ledger.skipped.filter(x=>x.q===q).length,+ (dis<=r));
     if(dis<=r&&B.powered[q])assert.equal(rpt(q).sourceI,a.i,"prefer full power");
   }
 }
 G.cities=[c];add("entertainment",5,["stadium"]);add("waterpark",8,["aquaticsCenter"]);
 assert.equal(B.report(c).totals.amenity,4,"distinct land+water");
 const factory=add("forge",3,["hydroDam"],1);
 factory.ds.push({k:"dam",i:factory.i+1,tier:0});
 assert.equal(B.report(c).totals.prod,6);
 G.ps[0].civ="japan";grant("electricity");assert.equal(B.report(c).totals.prod,8);
 assert.equal(B.report(factory).totals.culture,4);assert.equal(B.report(c).totals.culture,0);
 console.log("Synthetic rings: 5/6/7, 8/9/10, five different emitters, own vs foreign, duplicate strongest, land+water, Japan OK");
 G.ps[0].civ="england";G.cities=[c];const plant=add("forge",6,["coalPlant"],1);
 const ps=G.ps[0];ps.coal12=1;c.ds=[{k:"college",i:m-1,tier:2}];
 assert.equal(B.report(c).power.powered,false,"not enough coal");
 assert.equal(B.report(plant).power.powered,true);
 ps.coal12=2;
 assert.equal(B.report(c).power.powered,true);
 assert.equal(B.report(c).totals.sci,12);
 assert.equal(B.report(c).fuel.spent,2);assert.equal(ps.coal12,2);
 B.settle(0);assert.equal(ps.coal12,0);assert.equal(B.report(c).totals.sci,7);
 ps.coal12=2;plant.ds[0].i++;assert.equal(B.report(c).power.powered,false,"7");
 plant.ds[0].i-=2;assert.equal(B.report(c).power.powered,true,"5");
 plant.f=1;assert.equal(B.report(c).power.powered,false,"foreign grid");
 c.ds.push({k:"dam",i:m+1,tier:0},{k:"commercial",i:m+2,tier:2});c.b=["hydroDam"];
 assert.equal(B.report(c).power.powered,true);assert.equal(B.report(c).totals.gold,16);
 c.b.push("foodMarket");assert.equal(B.report(c).power.powered,false,"demand 7 > supply 6");
 const spot=cells.find(i=>B.deposit(i,0));assert(Number.isInteger(spot));
 // Ownership check requires ownership and uses the strategic catalog rate rather than a legacy flat 2.
 c.land=[spot];G.map[spot].claim=c.i;G.map[spot].imp="mine";assert.equal(B.report(c).fuel.produced,Resource14.defs.coal.rate);
 console.log("Synthetic grid: 5/6/7 supply, resource depletion, preview purity, foreign exclusion, hydro capacity, real coal hill OK");
 const home=make();let j=home.land[0];G.map[j].feature="rainforest";
 const before=harvest(j)[2];home.ds.push({k:"entertainment",i:home.land[1],tier:2});assert.equal(harvest(j)[2],before+1);
 home.ds[0].k="waterpark";G.map[j].type="sea";G.map[j].feature="reef";
 assert.equal(harvest(j)[2],1);G.map[j].feature="";G.map[j].seaResource="fish";assert.equal(harvest(j)[2],1);
 G.ps[0].civ="norway";home.ds.push({k:"holy",i:home.land[2],tier:2});assert.equal(harvest(j)[1],1);
 home.ds.push({k:"harbor",i:home.land[3],tier:2});const v=harvest(j);home.b.push("seaport");
 assert.equal(harvest(j)[3],v[3]+2);
 console.log("Synthetic worked tile: zoo / aquarium / Stave Church / seaport OK")
}
vm.runInNewContext(source+"\n;("+cases.toString()+")();",{assert,console},{timeout:90000});
