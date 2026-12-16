// Reproduce a river port in the real map generator. Grant only prerequisites,
// population and production. Later synthetic scenes isolate stacking/ownership.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=files.slice(0,files.indexOf("game/ART.js")).map(read).join("\n;\n");
function cases(){
 const prepare=(seed=3)=>{
   newMap({seed,type:"coast",mode:0,size:"small",ai:2,civ:"england",speed:"quick",startStyle:"developed"});
   const c=towns(0)[0];c.pop=13;G.ps[0].gold=9000;return c;
 };
 const grant=(id,group="tech")=>{
   const arr=G.ps[0][group];if(arr.includes(id))return;
   RESEARCH[group][id][2].forEach(prereq=>grant(prereq,group));arr.push(id)
 };
 const clone=()=>JSON.parse(JSON.stringify(G));
 const audit=label=>assert(valid(clone()),"invalid save "+label);
 const finish=(c,k,i)=>{
   assert(zoned(k)?assignZone(c,k,i):switchTo(c,k),"select "+k+" "+(buildBlock(c,k)?.text||""));
   c.work=ITEMS[k][1];assert(spawn(c),"finish "+k);audit(k)
 };
 const buy=c=>{for(let r=2;r<=3;r++)for(const i of cells)if(dist(c.i,i)===r&&!buyReason(c,i))buyLand(c,i)};
 for(const first of ["market","upharbor1"]){
   const c=prepare(),ps=G.ps[0];
   for(const key of ["currency","celestialNavigation","massProduction"])grant(key);
   grant("trade","civic");
   const hub=c.land.find(i=>G.map[i].river&&!zoneTerrainReason(G,c,"commercial",i)&&
          adj[i].some(j=>c.land.includes(j)&&!zoneTerrainReason(G,c,"harbor",j)));
   assert(Number.isInteger(hub),"river pair");
   const port=adj[hub].find(j=>c.land.includes(j)&&!zoneTerrainReason(G,c,"harbor",j));
   assert.equal(zonePreview(c,"commercial",hub).adjacency,2);
   finish(c,"commercial",hub);const inc=income(c);
   const both=zonePreview(c,"harbor",port),links=zoneImpacts(c,"harbor",port);
   assert.equal(links[0].before,2);assert.equal(links[0].after,5);
   assert.equal(links[0].k,"commercial");
   finish(c,"harbor",port);assert.deepEqual(income(c),both.after);
   const base=routeLimit(c.f);
   for(const upgrade of [first,first==="market"?"upharbor1":"market"]){
     const bef=income(c, c.ds, ["townCharters"]).gold;finish(c,upgrade);
     assert.equal(routeLimit(c.f),base+1);
     if(upgrade==="market")assert.equal(income(c,c.ds,["townCharters"]).gold-bef,2)
   }
   buy(c);
   const cost=(pol=[])=>income(c,c.ds,pol);
   const shallows=workers(c).filter(i=>shallowAt(i)&&!G.map[i].imp).length;
   const bef=cost(),amp=cost(["naval"]),portGold=zoneBreakdown({i:port,k:"harbor"},c.ds,c,[]).amount;
   finish(c,"upharbor2");
   assert.equal(cost().prod-bef.prod,portGold+shallows);
   assert.equal(cost(["naval"]).prod-amp.prod,2*portGold+shallows);
   assert.equal(cost().food-bef.food,1);
   assert.equal(routeLimit(c.f),base+1);
   console.log(first,"river 2→5; harbor",portGold,"city gold",inc.gold,"→",both.after.gold,"route increment",routeLimit(c.f)-base);
   const owner=1,original=routeLimit(owner),old=routeLimit(c.f),u=army(owner).find(u=>!civilian(u));
   assert(u);acquire(u,c.i);
   assert.equal(routeLimit(owner),original+1);assert.equal(routeLimit(0),old-1);
 }
 {
   const c=prepare(5);buy(c);
   const i=c.land.find(j=>G.map[j].stone&&!at(j));assert(Number.isInteger(i));
   assert.equal(improvement(i),"quarry");assert(!allowedImp(0,i));
   grant("mining");assert(allowedImp(0,i));const u=unit(0,i,"builder");u.mp=1;
   const base=harvest(i)[1];assert.equal(base,LAND[G.map[i].type][2]+1);
   assert(improve(u));assert.equal(harvest(i)[1],base+1);
   assert(G.ps[0].inspired.tech.includes("bastion"));audit("quarry");
   const fake=clone();fake.map[i].stone=false;assert(!valid(fake));
   for(const key of ["gunpowder","power","predictiveSystems"])grant(key);
   assert.equal(harvest(i)[1],base+4);
 }
 {
   const c=prepare(),ps=G.ps[0],i=c.land.find(i=>G.map[i].river&&adj[i].length===6);
   const [a,b,e,h,j]=adj[i].filter(n=>n!==c.i);
   const reset=()=>{for(const n of [a,b,e,h,j])Object.assign(G.map[n],{type:"grass",res:"",feature:"",imp:"",stone:false,seaResource:"",deposit14:"",bonus14:""});c.ds=[];ps.pol=[];ps.civ="england"};
   const put=(k,j)=>c.ds.push({i:j,k,tier:0});
   const score=k=>zoneBreakdown({i,k},c.ds,c).amount;
   reset();put("orchard",a);put("canal",b);put("dam",e);
   Object.assign(G.map[h],{stone:true,imp:"quarry"});Object.assign(G.map[j],{deposit14:"iron",imp:"mine"});assert.equal(score("forge"),9);grant("bronze");
   assert.equal(score("forge"),10);ps.pol=["craftsmen"];assert.equal(score("forge"),20);
   reset();G.map[a].imp="mill";G.map[b].imp="mine";assert.equal(score("forge"),0);
   G.map[e].imp="saltern";assert.equal(score("forge"),1);
   reset();G.map[a].type="crystal";G.map[b].type=G.map[e].type="forest";G.map[h].type="forest";G.map[h].feature="rainforest";
   put("plaza",j);assert.equal(score("holy"),4);
   put("holy",i);assert.equal(income(c).faith,4);assert.equal(total(0).faith,4);assert.equal(total(0,["scripture"]).faith,8);ps.civ="japan";assert.equal(score("holy"),5);
   reset();put("waterpark",a);assert.equal(score("theatre"),3);ps.civ="greece";assert.equal(score("theatre"),5);
   assert(zoneReason(c,"entertainment").includes("不能同城"));
   reset();put("holy",a);ps.civ="mali";assert.equal(score("commercial"),5);
   reset();put("entertainment",a);assert(zoneReason(c,"waterpark").includes("不能同城"));
   const other=towns(1)[0];other.f=0;other.queue=["plaza"];assert(zoneReason(c,"plaza").includes("全国"));
   other.queue=[];other.ds=[{k:"commercial",i:b,tier:0}];G.map[b].river=true;
   const changes=zoneImpacts(c,"harbor",i);assert(changes.some(v=>v.i===other.i&&v.after>=v.before+2));
   other.f=1;assert(!zoneImpacts(c,"harbor",i).some(v=>v.i===other.i));
 }
 console.log("Waterworks, resources, quarry upgrades, government, faith, cross-city previews, route ownership and exceptions OK.")
}
vm.runInNewContext(source+"\n;("+cases.toString()+")();",{assert,console},{timeout:90000});
