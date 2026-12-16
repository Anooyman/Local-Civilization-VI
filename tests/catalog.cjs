// Dataset contract and regression cases for Appeal, culture bomb, tile yields and variants.
// Run from the extracted game directory: node tests/catalog.cjs
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=[...new Set([...files.slice(0,files.indexOf("game/ART.js")),"game/rules.js"])].map(read).join("\n;\n");
function cases(){
 const {districts:ds,buildings:bs}=GS12;
 const catalog=[...ds,...bs],all=new Map(catalog.map(x=>[x.id,x]));
 assert.equal(ds.length,35);assert.equal(ds.filter(x=>!x.variantOf).length,19);assert.equal(bs.length,85);
 assert.equal(all.size,120);
 assert.deepEqual(ds.filter(x=>!x.variantOf&&x.key&&x.key!=="center").map(x=>x.key).sort(),Object.keys(ZONES).sort());
 for(const r of catalog){
   assert(r.source.endsWith("/"+r.id+"/")&&r.source.startsWith("https://www.civilopedia.net/zh-CN/gathering-storm/"));
   assert(r.name&&r.notes);
   assert.equal(r.status==="reference",!r.key);
   if(r.variantOf)assert(all.has(r.variantOf));
   if(r.key&&r.key!=="center")assert(ITEMS[r.key],"unwired "+r.key);
   if(r.buildings){
     assert(Array.isArray(r.adjacency));
     r.buildings.forEach(b=>assert(all.has(b)));
   }else{
     assert(all.get(r.district)?.buildings.includes(r.id),r.id);
     [...r.excludes,...r.prerequisites].forEach(k=>assert(all.has(k)&&k!==r.id));
   }
 }
 const radii={factory:6,zoo:6,stadium:6,aquarium:9,aquatics_center:9,power_plant:6,fossil_fuel_power_plant:6};
 for(const [key,r]of Object.entries(radii)){
   const a=all.get("building_"+key).regional;
   assert.equal(a.radius,r);assert.equal(a.stack,false);assert.equal(a.to,"ownCityCenter");
 }
 assert.equal(all.get("building_power_plant").regional.group,all.get("building_fossil_fuel_power_plant").regional.group);
 assert.equal(all.get("building_coal_power_plant").supply.radius,6);
 assert(!all.get("building_coal_power_plant").regional);
 assert.equal(all.get("building_hydroelectric_dam").supply.radius,0);
 assert.equal(all.get("building_stadium").poweredExtra["宜居度"],2);
 assert.equal(all.get("building_stock_exchange").poweredExtra["金币"],7);
 assert.equal(all.get("building_airport").prerequisites[0],"building_hangar");
 assert.equal(all.get("building_food_market").excludes[0],"building_shopping_mall");
 console.log("GS index: 35 districts, 85 buildings, all links and local keys; 6/9-tile coverage, power and exclusions OK.");
 const prepare=()=>{
  newMap({seed:3,type:"coast",mode:0,size:"small",ai:2,civ:"norway",speed:"quick",startStyle:"developed"});
  const c=towns(0)[0];c.pop=13;G.ps[0].gold=5000;return c
 };
 const grant=(id,group="tech")=>{
  const arr=G.ps[0][group];if(arr.includes(id))return;
  RESEARCH[group][id][2].forEach(prereq=>grant(prereq,group));arr.push(id)
 };
 const audit=why=>assert(valid(JSON.parse(JSON.stringify(G))),"invalid save: "+why);
 const finish=(c,k,i)=>{
   assert(zoned(k)?assignZone(c,k,i):switchTo(c,k),"start "+k+" "+(buildBlock(c,k)?.text||""));
   c.work=ITEMS[k][1];assert(spawn(c),"finish "+k);audit(k)
 };
 {
   const c=prepare();
   for(const k of ["preserve","aerodrome","neighborhood"])assert(!buildable(c,k),"locked "+k);
   grant("mysticism","civic");grant("urbanization","civic");grant("flight");
   for(const k of ["preserve","aerodrome","neighborhood"])assert(buildable(c,k),"unlocked "+k);
   assert(specialty("preserve")&&specialty("aerodrome")&&!specialty("neighborhood"));
   assert(!c.land.some(i=>legalSite(c,"preserve",i)));
   const target=cells.find(i=>dist(i,c.i)===2&&!buyReason(c,i)&&!zoneTerrainReason(G,c,"preserve",i)&&preserveClaims12(c,i).length);
   assert(Number.isInteger(target));assert(buyLand(c,target));
   const orig=homes(c),frontier=preserveClaims12(c,target),forecast=zonePreview(c,"preserve",target);
   assert(frontier.length>0);finish(c,"preserve",target);
   assert.equal(usedZones(c),1);assert.equal(orig+forecast.housing,homes(c));assert.deepEqual(forecast.after,income(c));
   for(const j of frontier)assert.equal(G.map[j].claim,c.i);
   grant("conservation","civic");finish(c,"uppreserve1");finish(c,"uppreserve2");
   const i=c.land.find(j=>legalSite(c,"neighborhood",j));
   assert(Number.isInteger(i));finish(c,"neighborhood",i);assert.equal(usedZones(c),1);
   const a=c.land.find(j=>legalSite(c,"aerodrome",j));
   assert(Number.isInteger(a));finish(c,"aerodrome",a);assert.equal(usedZones(c),2);finish(c,"upaerodrome1");
   console.log("Live map: preserve claimed "+frontier.length+" neutral tiles; gated 3 districts, upgrades and valid round-trips OK.");
 }
 {
   const c=prepare();
   const i=c.land.find(j=>adj[j].length===6);
   const clear=j=>Object.assign(G.map[j],{type:"grass",imp:null,res:null,seaResource:null,feature:null,floodplain:false,river:false,stone:false});
   clear(i);const rim=adj[i].filter(j=>!city(j));rim.forEach(clear);
   assert(rim.length>=4);
   const expected=[[0,4,1],[2,5,2],[4,6,3],[-2,3,0],[-4,2,0]];
   for(const [score,h,p]of expected){
    rim.forEach(clear);for(let k=0;k<Math.abs(score);k++)G.map[rim[k]].type=score<0?"grass":"forest",G.map[rim[k]].imp=score<0?"mine":null;
    assert.equal(appealDetail12(i).score,score);assert.equal(homeSite12("neighborhood",i).housing,h);assert.equal(homeSite12("preserve",i).housing,p);
   }
   rim.forEach(clear);
   const pr={k:"preserve",i:rim[0],tier:2};
   G.map[pr.i].claim=c.i;c.ds=[pr];
   G.map[rim[1]].type="forest";
   assert.equal(appealDetail12(i,c.ds).score,2);
   const y=preserveWork12(c,i);
   assert.deepEqual([y.food,y.prod,y.sci,y.gold,y.culture,y.faith],[1,0,1,1,0,1]);
   G.map[rim[2]].type="forest";G.map[rim[3]].type="crystal";
   assert.equal(appealDetail12(i,c.ds).score,4);
   const a=harvest(i,undefined,[],c),b=harvest(i,undefined,c.ds,c);
   for(let n=0;n<6;n++)assert.equal((b[n]||0)-(a[n]||0),2,"worked channel "+n);
   assert.equal(preserveWork12(c,i,c.ds,"farm").food,0);
   const holy={k:"holy",i,tier:1};c.ds=[holy];const base=zoneBreakdown(holy,c.ds,c,[]).amount;
   holy.tier=2;const withChurch=zoneBreakdown(holy,c.ds,c,[]).amount;
   assert.equal(withChurch-base,2);assert.equal(zoneBreakdown(holy,c.ds,c,["scripture"]).amount,2*withChurch);
   const illegal=zoneTerrainReason(G,c,"aerodrome",rim[1]);G.map[rim[1]].type="hill";
   assert(!illegal&&zoneTerrainReason(G,c,"aerodrome",rim[1]));
   console.log("Synthetic edges: housing tiers, all six worked yields, improvements, flat land and Norwegian adjacency double OK.");
 }
}
vm.runInNewContext(source+"\n;("+cases.toString()+")();",{assert,console},{timeout:90000});
