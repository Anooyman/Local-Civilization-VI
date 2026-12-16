// node tests/power.cjs [--demo]  (the optional flag regenerates the accelerated example)
// First half: ordinary generated deposits, accelerated research, territory purchases,
// builder positioning, production & research. Second half: controlled supply/boundary cases.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map(m=>m[1]);
const demo="examples/中后期供电演示.json";
function cases(){
 const B=Buildings12,plantTypes=["coalPlant","oilPlant","nuclearPlant"];
 function make(seed){
   newMap({seed,civ:"china",size:"small",mode:0,type:"heartland",ai:2,speed:"quick",startStyle:"developed"});
   const c=towns(0)[0];c.pop=7;G.ps[0].gold=2500;return c
 }
 function grant(k){
   const p=G.ps[0];if(p.tech.includes(k))return;
   RESEARCH.tech[k][2].forEach(grant);p.tech.push(k)
 }
 function check(label){assert(valid(JSON.parse(JSON.stringify(G))),"save "+label)}
 function build(c,q,i){
   const snap=JSON.stringify(G),before=income(c),predict=!zoned(q)&&B.preview(c,q).delta;
   assert.equal(JSON.stringify(G),snap,"preview mutation");
   assert(zoned(q)?assignZone(c,q,i):switchTo(c,q),q+" blocked: "+buildBlock(c,q)?.text);
   check("started "+q);
   c.work=ITEMS[q][1];assert(spawn(c),"finish "+q);check(q);
   if(predict){
     const after=income(c);for(const k of keys(YIELDS))assert.equal(after[k]-before[k],predict[k]||0,q+" delta "+k)
   }
 }
 let c,u,o,s;
 for(let seed=1;seed<=240;seed++){
   c=make(seed);
   if(!near(c.i,3).some(i=>Resource14.raw(i)==="uranium")||!near(c.i,3).some(i=>Resource14.raw(i)==="oil"))continue;
   for(let r=2;r<=3;r++)for(const i of cells)if(dist(c.i,i)===r&&!buyReason(c,i))buyLand(c,i);
   const site=k=>c.land.find(i=>Resource14.raw(i)===k&&!at(i));
   u=site("uranium");o=site("oil");
   if(u===undefined||o===undefined)continue;
   assert(!B.panel(c).includes(GOODS.uranium));assert(!CIV.describe(0,"nuclearPlant").includes(GOODS.uranium));
   for(const k of ["oil","uranium","coal"])assert.equal(B.grid(0).fuels[k].produced,0);
   assert.equal(Resource14.known(u,0),"");assert.equal(Resource14.known(o,0),"");
   grant("foundry");s=c.land.find(i=>!Resource14.raw(i)&&legalSite(c,"forge",i));
   if(s!==undefined)break
 }
 assert(Number.isInteger(s),"need visible mine, oil well and Industrial Zone");
 const p=G.ps[0],builder=army(0).find(u=>u.type==="builder");
 build(c,"forge",s);build(c,"shop");grant("electricity");
 assert(!productionUnlocked(c,"oilPlant"));build(c,"upforge1");
 assert(productionUnlocked(c,"oilPlant"));assert(!productionUnlocked(c,"nuclearPlant"));
 assert(B.hint(c,"oilPlant").includes(TECH.refining[0]));
 assert(!productionUnlocked(c,"convertOil"));
 grant("refining");assert.equal(Resource14.known(o,0),"oil");assert.equal(Resource14.known(u,0),"");
 const improveAt=(i,k)=>{builder.i=i;builder.mp=speed(builder);assert(improve(builder),"improve "+k);assert.equal(G.map[i].imp,k)};
 improveAt(o,"oilWell");assert.equal(B.grid(0).fuels.oil.produced,Resource14.defs.oil.rate);
 grant("combinedArms");assert.equal(Resource14.known(u,0),"uranium");assert.equal(Resource14.known(u,1),"");
 assert(!productionUnlocked(c,"nuclearPlant"));improveAt(u,"mine");assert.equal(B.grid(0).fuels.uranium.produced,Resource14.defs.uranium.rate);
 grant("nuclearFission");assert(productionUnlocked(c,"nuclearPlant"));
 assert(CIV.describe(0,"nuclearPlant").includes(GOODS.uranium));assert(B.panel(c).includes(GOODS.uranium));
 assert(switchTo(c,"oilPlant"));assert(!queueAllowed(c,"nuclearPlant"));assert(!queueAllowed(c,"coalPlant"));
 assert(switchTo(c,"guard"));assert(queueAdd(c,"oilPlant"));
 assert(!buildable(c,"nuclearPlant"));assert(!queueAdd(c,"coalPlant"));assert(switchTo(c,"oilPlant"));
 build(c,"oilPlant");assert(!productionUnlocked(c,"nuclearPlant"));assert(productionUnlocked(c,"convertNuclear"));
 assert(!productionUnlocked(c,"convertOil"));assert(!buildable(c,"coalPlant"));
 assert(B.hint(c,"convertNuclear").includes(GOODS.uranium));
 const invalid=JSON.parse(JSON.stringify(G));invalid.cities.find(t=>t.i===c.i).b.push("nuclearPlant");
 assert(!valid(invalid),"cannot import two plants in the same city");
 assert.equal(B.report(c).power.oil,2);assert.equal(B.grid(0).fuels.oil.spent,1);
 economy(0);check("oil income");assert.equal(p.stock.oil,Resource14.defs.oil.rate-1);assert.equal(p.stock.uranium,Resource14.defs.uranium.rate);
 assert.equal(B.report(c).power.demand,2);
 G.log=[];G.turn=2;vision();check("demo");
 console.log(lang,"real seed",G.seed,"city",c.i,"well",o,"mine",u,"forge",s,"T2",p.stock.oil,p.stock.uranium);
 if(lang==="zh")writeDemo(JSON.stringify(G));
 build(c,"convertNuclear");assert(p.inspired.tech.includes("nuclearFusion"));assert.equal(c.b.filter(k=>plantTypes.includes(k)).length,1);
 assert.equal(B.report(c).power.uranium,2);assert.equal(B.grid(0).fuels.uranium.spent,1);assert.equal(B.grid(0).fuels.oil.spent,0);
 assert(!productionUnlocked(c,"convertNuclear"));assert(productionUnlocked(c,"convertOil"));
 economy(0);check("uranium income");
 assert.equal(p.stock.uranium,2*Resource14.defs.uranium.rate-1);
 assert.equal(p.stock.oil,2*Resource14.defs.oil.rate-1);
 p.stock.uranium=cap14(0);economy(0);assert.equal(p.stock.uranium,cap14(0));
 build(c,"convertCoal");build(c,"convertOil");build(c,"convertNuclear");
 assert.equal(p.inspired.tech.filter(k=>k==="nuclearFusion").length,1);
 // Radius and dispatch: synthetic own and foreign cities; no extraction in these fixtures.
 const empty=i=>({...c,i,name:"城"+i,land:[],locks:[],b:[],ds:[],q:"trade",wonders:[],queue:[]});
 const atX=x=>pos(x+10,8);
 const core=empty(atX(0));
 core.ds.push({k:"college",i:atX(-1),tier:2},{k:"commercial",i:atX(-2),tier:2}); // 6 Power
 const hub=(q,x)=>{
   const t=empty(atX(x+1));t.b=[q,"hydroDam"];t.ds=[{k:"forge",i:atX(x),tier:1},{k:"dam",i:atX(x+2),tier:0}];return t
 };
 // Deliberately neutralize deposits under test fixtures.
 G.map.forEach(t=>{if(t.deposit14)delete t.deposit14});
 const set=(coal,oil,uranium)=>{p.coal12=coal;p.stock.oil=oil;p.stock.uranium=uranium};
 const ledger=()=>B.report(core);
 for(const x of [5,6,7]){
   const u=hub("nuclearPlant",x);G.cities=[core,u];set(0,0,1);
   assert.equal(ledger().power.powered,x<=6,"range "+x);
   assert.equal(ledger().rows.filter(r=>r.q==="nuclearPlant").length,Number(x<=6));
   u.f=1;assert(!ledger().power.powered);assert(!ledger().rows.some(r=>r.q==="nuclearPlant"))
 }
 G.cities=[core,hub("oilPlant",3),hub("nuclearPlant",6),hub("coalPlant",-6)];
 set(4,3,1);
 const m=ledger();assert.equal(m.power.uranium,6);assert.equal(m.fuels.uranium.spent,1);
 assert.equal(m.rows.filter(r=>plantTypes.includes(r.q)).length,1);
 const bonus=m.rows.find(r=>r.q==="nuclearPlant");assert.equal(bonus.delta.prod,4);assert.equal(bonus.delta.sci,3);
 assert(m.skipped.some(r=>r.q==="oilPlant"));assert.equal(m.fuels.coal.spent+m.fuels.oil.spent,0);
 set(1,1,0);const mix=ledger();assert.equal(mix.power.oil,4);assert.equal(mix.power.coal,2);B.settle(0);assert.equal(p.coal12+p.stock.oil,0);
 set(1,0,0);assert(!ledger().power.powered);assert.equal(ledger().fuels.coal.spent,0);
 set(3,1,0);assert.equal(ledger().power.coal,6);
 set(0,0,1);
 const other=empty(atX(2));other.ds=[{k:"college",i:atX(1),tier:2}];G.cities.push(other);
 const g=B.grid(0);assert.equal(g.fuels.uranium.spent,1);assert.equal(g.by.get(core.i).uranium+g.by.get(other.i).uranium,9);
 core.ds.push({k:"dam",i:atX(-3),tier:0});core.b.push("hydroDam");
 assert.equal(ledger().power.uranium,0);assert(ledger().power.powered);
 // With only one active industrial plant, hydro must not count towards this second Eureka.
 p.tech=p.tech.filter(k=>k!=="advancedBallistics");G.cities=[core,hub("oilPlant",3)];
 RESEARCH.survey(0);assert(!p.inspired.tech.includes("advancedBallistics"));
 G.cities.push(hub("coalPlant",-6));RESEARCH.survey(0);assert(p.inspired.tech.includes("advancedBallistics"));
 console.log(lang,"power gates, conversions, Eurekas, previews, stocks, regional overlap, radius, sharing, fuel priority, fallback and hydro OK")
}
for(const lang of ["zh","en"]){
 const source=files.slice(0,files.indexOf("game/ART.js")).map(f=>read(lang==="en"&&!f.startsWith("lang/")&&f!=="game/resources.js"?"lang/en/"+f:f)).join("\n;\n");
 const writeDemo=s=>{if(process.argv.includes("--demo"))fs.writeFileSync(path.join(__dirname,"..",demo),s+"\n")};
 vm.runInNewContext(source+"\n;("+cases.toString()+")();",{assert,console,lang,writeDemo,HexLocale:{code:lang}},{timeout:60000});
}
