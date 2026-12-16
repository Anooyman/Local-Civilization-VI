// Production scripts, deterministic setup. Synthetic neighborhoods isolate each term.
// Research and production are accelerated only for the third-ring round trip.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=files.slice(0,files.indexOf("game/ART.js")).map(read).join("\n;\n");
function cases(){
 const setup=(seed=1,civ="rome",type="heartland",size="small")=>newMap({seed,type,mode:0,size,ai:2,civ,speed:"quick",startStyle:"developed"});
 const clone=()=>JSON.parse(JSON.stringify(G));
 const audit=()=>assert(valid(clone()),"save invalid");
 for(const [j,civ] of CIV.list.entries()){
   setup(j,civ.id,Object.keys(REALMS)[j%5],Object.keys(WORLD_SIZES)[j%4]);audit();
   assert(G.map.some(t=>t.type==="crystal"));assert(G.map.some(t=>t.feature==="reef"));
   for(const start of G.starts)for(const i of Object.values(start))assert.notEqual(G.map[i].type,"crystal");
   for(const [i,t] of G.map.entries()){
    if(t.type==="crystal"){assert(!t.s&&!t.res);assert(!canNavigate(army(0)[0],i))}
    if(t.seaResource||t.feature==="reef")assert(shallowAt(i));
   }
 }
 setup();
 const c=towns(0)[0],p=G.ps[0],i=adj[c.i].find(n=>adj[n].length===6);
 const near=adj[i].filter(n=>n!==c.i),[a,b,r,s,u]=near;
 const tile=(j,props)=>Object.assign(G.map[j],{type:"grass",feature:"",seaResource:"",imp:"",res:"",stone:false,deposit14:"",bonus14:"",river:false,s:""},props);
 const clear=()=>{for(const j of [i,...near])tile(j);c.ds=[];p.civ="rome";p.pol=[]};
 const value=(k="college",ds=c.ds)=>zoneBreakdown({i,k},ds,c);
 const eq=(n,msg)=>assert.equal(value().amount,n,msg);
 clear();eq(0,"a lone city center is not +1");
 tile(a,{type:"crystal"});eq(1,"one mountain");
 tile(b,{type:"crystal"});eq(2,"two mountains");
 tile(r,{type:"forest",feature:"rainforest"});eq(2,"unpaired rain forest cannot combine with city center");
 tile(s,{type:"forest",feature:"rainforest"});eq(3,"two rain forests");
 c.ds=[{k:"commercial",i:u,tier:0}];eq(4,"city center + district");
 assert.equal(zonePreview(c,"college",i).adjacency,4);
 p.pol=["study"];eq(8,"natural philosophy");
 p.pol=["fiveYear"];eq(8,"later policy");
 p.pol=[];const ds=[...c.ds,{i,k:"college",tier:0}];
 assert.equal(income(c,ds,["study"]).sci-income(c,ds,[]).sci,4);
 assert(zoneCaption(c,{i,k:"college"}).includes("山脉 ×2 +2"));
 clear();tile(r,{type:"sea",feature:"reef"});tile(s,{feature:"geothermal"});eq(4);
 p.civ="japan";eq(5);p.civ="maya";eq(0);
 tile(a,{imp:"plantation"});tile(b,{imp:"farm"});tile(u,{imp:"farm"});eq(3);
 clear();tile(i,{river:true});c.ds=[{i:a,k:"harbor"}];assert.equal(value("commercial").amount,5);
 p.civ="mali";assert.equal(value("commercial").amount,3);
 clear();tile(i,{type:"sea"});tile(b,{type:"sea",seaResource:"fish"});
 assert(!zoneTerrainReason(G,c,"harbor",i));assert(zoneTerrainReason(G,c,"college",i));
 assert.equal(value("harbor").base,3);
 c.ds=[{i:a,k:"commercial"}];assert.equal(value("harbor").base,4);
 clear();c.ds=[{i:a,k:"entertainment"}];assert.equal(value("theatre").base,3);
 p.civ="greece";assert.equal(value("theatre").base,5);assert(zoneTerrainReason(G,c,"theatre",i));
 tile(i,{type:"hill"});assert(!zoneTerrainReason(G,c,"theatre",i));assert(zoneTerrainReason(G,c,"spaceport",i));
 clear();tile(a,{type:"crystal"});assert(!zoneTerrainReason(G,c,"orchard",i));
 assert(!specialty("orchard")&&!specialty("spaceport")&&specialty("commercial"));
 tile(a,{imp:"mine",deposit14:"iron"});tile(b,{imp:"mill"});assert.equal(value("forge").base,0);p.tech.push("mining","bronze");assert.equal(value("forge").base,1);
 tile(r,{imp:"mine"});tile(s,{imp:"mill"});c.ds=[{i:u,k:"orchard"}];
 assert.equal(value("forge").base,6);
 assert.deepEqual([1,3,4,6,7,9,10,12,13].map(pop=>capZ({pop})),[1,1,2,2,3,3,4,4,5]);
 // Find a real three-ring location with a mountain. Buy the path, place and finish.
 let success=false;
 for(let seed=0;seed<40&&!success;seed++){
   setup(seed);const base=towns(0)[0],ps=G.ps[0];ps.gold=9000;
   const grant=t=>{if(!ps.tech.includes(t)){TECH[t][2].forEach(grant);ps.tech.push(t)}};
   assert.equal(buildBlock(base,"college").key,"lens");grant("lens");
   assert.equal(buildBlock(base,"school").kind,"district");
   for(let ring=2;ring<=3;ring++)for(const j of nearRing(base.i,ring))if(!buyReason(base,j))buyLand(base,j);
   const j=base.land.find(j=>dist(base.i,j)===3&&legalSite(base,"college",j)&&adj[j].some(k=>G.map[k].type==="crystal"));
   if(j===undefined)continue;
   const pre=zonePreview(base,"college",j);assert(pre.adjacency>=1);
   assert(assignZone(base,"college",j));base.work=ITEMS.college[1];assert(spawn(base));audit();
   assert.equal(income(base).sci,pre.after.sci);assert.equal(zoneValue(base.ds[0]),pre.adj);
   assert(buildable(base,"school"));assert.equal(buildBlock(base,"upcollege1").key,"education");
   const before=income(base).sci;
   assert(switchTo(base,"school"));base.work=ITEMS.school[1];assert(spawn(base));audit();
   assert.equal(income(base).sci,before+2);
   grant("education");assert(switchTo(base,"upcollege1"));base.work=ITEMS.upcollege1[1];assert(spawn(base));audit();
   assert.equal(income(base).sci,before+6);
   console.log("Third ring: seed "+seed+", "+zoneCaption(base,base.ds[0])+"; city science "+pre.before.sci+"→"+pre.after.sci+"→"+income(base).sci);
   success=true
 }
 assert(success);console.log("12 generated maps; terrain, adjacency, policies, district limits, construction, and saves OK.");
 function nearRing(c,r){return G.map.map((_,i)=>i).filter(j=>dist(c,j)===r)}
}
vm.runInNewContext(source+"\n;("+cases.toString()+")();",{assert,console},{timeout:45000});
