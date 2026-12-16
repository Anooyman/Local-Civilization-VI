// Production modules; real coasts/rivers, instantaneous tech and build completion.
// Negative tests mutate copies only. Run: node tests/water.cjs
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=files.slice(0,files.indexOf("game/ART.js")).map(read).join("\n;\n");
function checks(){
 const copy=()=>JSON.parse(JSON.stringify(G));
 const audit=()=>assert(valid(copy()),"save rejected");
 function setup(seed=0){
   newMap({seed,type:"coast",mode:0,size:"small",ai:2,civ:"china",speed:"quick",startStyle:"developed"});
   // Isolate original canal and dam sites from the larger resource distribution.
   for(const i of seed===0?[191,237,213,188,166]:[222,223,247])Object.assign(G.map[i],{res:"",bonus14:"",deposit14:"",stone:false});
   const c=towns(0)[0],p=G.ps[0];p.gold=9000;
   for(const [k,r] of [["orchard","hydro"],["canal","steamPower"],["dam","buttress"]]){
     assert.equal(buildBlock(c,k)?.key,r);assert(!specialty(k));
   }
   const grant=t=>{if(!p.tech.includes(t)){TECH[t][2].forEach(grant);p.tech.push(t)}};
   for(const tech of ["steamPower","hydro","buttress","sailing","route","apprenticeship"])grant(tech);
   for(let ring=2;ring<=3;ring++)for(const j of near(c.i,3))if(dist(c.i,j)===ring&&!buyReason(c,j))buyLand(c,j);
   audit();return c;
 }
 function finish(c,k,i){
   assert(assignZone(c,k,i),siteReason(c,k,i));c.work=ITEMS[k][1];assert(spawn(c));vision();audit();
 }
 // Water movement, both directions, midpoint persistence and placement geometry.
 let c=setup();
 assert.equal(c.i,144);assert.deepEqual(canalPorts(G,188),[187,189]);assert.deepEqual(canalPorts(G,166),[189,144]);
 assert(waterSiteInfo(c,"canal",166).includes("市中心"));
 const galley=unit(0,187,"galley");vision();
 assert(!canNavigate(galley,188));assert.equal(flood(galley).costs[189],Infinity);
 assert(queueDistrict(c,"canal",188));assert(!canNavigate(galley,188));
 assert(cancelProject(c));assert.equal(c.q,"canal");assert(!canNavigate(galley,188));audit();
 c.work=ITEMS.canal[1];assert(spawn(c));vision();
 const plan=flood(galley);assert.equal(plan.costs[189],2);
 assert.deepEqual(Tactics.path(plan.prev,187,189),[187,188,189]);
 assert.equal(Tactics.travelStep(galley,188).name,"运河");
 assert(move(galley,188));audit();assert(move(galley,189));audit();
 galley.mp=speed(galley);assert(move(galley,187));audit();
 assert(!canNavigate(galley,165));assert(!usedZones(c));
 const three=copy();three.map[164].type="sea";assert.deepEqual(canalPorts(three,188),[]);assert(!valid(three));
 const sharp=copy();sharp.map[189].type="grass";sharp.map[164].type="sea";assert.deepEqual(canalPorts(sharp,188),[]);
 const hill=copy();hill.map[188].type="hill";assert(zoneTerrainReason(hill,c,"canal",188));assert(!valid(hill));
 const corner=copy();corner.map[189].type="grass";corner.map[165].type="sea";assert.deepEqual(canalPorts(corner,188),[165,187]);
 c=setup();finish(c,"canal",166);
 const entering=unit(0,189,"galley");vision();assert.equal(flood(entering).costs[c.i],2);
 assert(move(entering,c.i));audit();assert(move(entering,166));audit();
 // The same river reaches two cities; winner releases active or queued alternative.
 for(const queue of [false,true]){
   c=setup();
   const v=army(1)[0],before=v.i;acquire(v,213);acquire(v,before);  // Visit village to clear claim.
   assert(legal(237));const rival=found(1,237);G.ps[1].tech=[...G.ps[0].tech];vision();
   assert.equal(riverSource(G,191),riverSource(G,213));assert.notEqual(riverSource(G,191),riverSource(G,74));
   assert(damReason(G,192));assert.equal(damReason(G,191),"");assert.equal(damReason(G,213),"");
   if(queue){assert(switchTo(rival,"guard"));assert(queueDistrict(rival,"dam",213))}
   else{assert(assignZone(rival,"dam",213));rival.work=4;assert(queueAdd(rival,"guard"))}
   const h=homes(c),a=mood(c),preview=zonePreview(c,"dam",191);audit();
   assert.equal(preview.housing,3);assert.equal(preview.amenity,1);
   finish(c,"dam",191);assert.equal(homes(c),h+3);assert.equal(mood(c),a+1);
   assert.equal(rival.q,"guard");assert.equal(rival.site,-1);assert(!rival.queue.length&&!rival.qsites.dam);
   if(!queue)assert.equal(rival.invested.dam,4);
   assert(damReason(G,213));assert.equal(damReason(G,74),"");
   const duplicate=copy();duplicate.cities.find(c=>c.i===237).ds.push({k:"dam",i:213,tier:0});assert(!valid(duplicate));
   assert.equal(zonePreview(c,"forge",168).detail.parts.find(p=>p.name==="堤坝").value,2);
   const bad=copy();bad.map[191].floodplain=false;assert(!valid(bad));
 }
 // City center + aqueduct + canal: 2+2+floor(3/2) in a native generated position.
 c=setup(5);assert.equal(c.i,246);assert(!zoneTerrainReason(G,c,"orchard",222));
 assert(waterSiteInfo(c,"orchard",222).includes("山脉"));assert(zoneTerrainReason(G,c,"orchard",247));
 assert.equal(homes(c),2);finish(c,"orchard",222);assert.equal(homes(c),6);
 finish(c,"forge",223);assert.equal(zoneBreakdown({k:"forge",i:223},c.ds,c).base,3);
 const preview=zonePreview(c,"canal",247);finish(c,"canal",247);
 assert.equal(zoneBreakdown({k:"forge",i:223},c.ds,c).base,5);assert.equal(income(c).prod,preview.after.prod);
 assert.equal(usedZones(c),1);assert(!navalGate(G,c.i)); // Third port prohibited.
 assert(!navalEdge(G,247,c.i));assert(!navalEdge(G,c.i,247));
 let stone=0;
 for(const [j,t] of G.map.entries())if(t.stone){
   stone++;assert(!t.floodplain&&!t.s&&!t.feature&&!t.res&&["grass","hill"].includes(t.type));
   assert(!G.starts.some(s=>Object.values(s).includes(j)));
   assert(zoneTerrainReason(G,c,"forge",j));assert(settlementWhy(j));
 }
 assert(stone>0);
 const snapshot=copy();for(const tile of snapshot.map)delete tile.floodplain;
 TIDAL_MAP.markFloodplains(snapshot.map);assert.deepEqual(snapshot.map,G.map);
 console.log("Water: native canals both ways + city, gates and saves; same-river dam race (active/queued), +3/+1; industrial 3→5 with aqueduct and canal; resource exclusions OK.");
}
vm.runInNewContext(source+"\n;("+checks.toString()+")();",{assert,console},{timeout:45000});
