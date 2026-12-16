// Tests only: grant production and technologies for wonder and trade scenarios.
// The world generator, placement, effects, trade and save validators run unchanged.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=files.slice(0,files.indexOf("game/ART.js")).map(read).join("\n;\n");
function check(){
 const setup=(seed=1,civ="rome",type="heartland",size="small",speed="quick")=>newMap({seed,civ,type,size,mode:0,speed,ai:2,startStyle:"developed"});
 const clone=()=>JSON.parse(JSON.stringify(G));
 const audit=()=>assert(valid(clone()),"invalid save");
 const grant=t=>{const p=G.ps[0];if(p.tech.includes(t))return;TECH[t][2].forEach(grant);p.tech.push(t)};
 const ready=c=>{c.work=ITEMS[c.q][1];assert(spawn(c),"cannot complete "+c.q)};
 for(const [n,leader] of CIV.list.entries()){
   setup(n+1,leader.id,Object.keys(REALMS)[n%5],Object.keys(WORLD_SIZES)[n%4],n%2?"quick":"epic");
   assert.equal(MAX,n%2?250:500);
   assert.equal(leader.id,G.civ);
   assert.equal(G.version,14);audit();
   assert(!('towers' in G));assert(!G.map.some(t=>t.s==="spire"));
   assert(G.ps.every(p=>!['hold','legacy','governors'].some(k=>Object.hasOwn(p,k))));
   const old=clone();old.version=9;assert(!valid(old));
   const c=towns(0)[0],oldTurn=G.turn,first=income(c);
   G.turn+=3;assert.deepEqual(first,income(c));G.turn=oldTurn
 }
 console.log("12 civ starts, 4 sizes, 5 map styles, two game speeds, save validation, no terrain cycle OK.");
 for(const key of ["wWeir","wLyre","wOrbit","wQuay"]){
  let built=false;
  for(let seed=1;seed<=32&&!built;seed++){
   setup(seed,"china",key==="wQuay"?"coast":"heartland");
   const c=towns(0)[0],def=Wonders.defs[key],p=G.ps[0];
   const opt=()=>Wonders.options(c).find(o=>o.id===key);
   assert.equal(opt().sites.length,0);
   p.gold=9000;grant(def.tech);
   for(let r=2;r<=3;r++)for(let i of near(c.i,r))if(dist(c.i,i)===r&&!buyReason(c,i))buyLand(c,i);
   if(key==="wOrbit"||key==="wQuay"){
    const z=key==="wOrbit"?"college":"harbor",g=(i)=>G.map[i];
    const anchor=c.land.find(j=>legalSite(c,z,j)&&adj[j].some(i=>c.land.includes(i)&&!g(i).feature&&!g(i).res&&!g(i).s&&!g(i).seaResource&&
       (key==="wQuay"?shallowAt(i):g(i).type==="grass")));
    if(anchor===undefined)continue;
    assert(assignZone(c,z,anchor));ready(c);
    if(z==="college"){assert(switchTo(c,"school"));ready(c)}
    assert(switchTo(c,"up"+z+1));ready(c);audit();
   }
   const site=opt().sites[0];if(site===undefined)continue;
   const housing=homes(c),techs=p.tech.length,charges=army(0).filter(u=>u.type==="builder").length;
   assert(Wonders.start(c,key,site));audit();ready(c);audit();
   assert(!Wonders.legal(c,key,site));
   switch(key){
    case "wWeir":assert.equal(homes(c),housing+2);assert(Wonders.garden(0));break;
    case "wLyre":assert.equal(army(0).filter(u=>u.type==="builder").length,charges+1);
       assert(army(0).filter(u=>u.type==="builder").every(u=>u.uses===5));break;
    case "wOrbit":assert.equal(p.tech.length,techs+2);assert.equal(Wonders.bonus(c,{sci:10}).sci,12);break;
    case "wQuay":assert.equal(Wonders.navalBoost(0),1);assert.equal(Wonders.bonus(c,{gold:0}).gold,3);break;
   }
   console.log(def.name,"placement and effects OK at seed",seed);
   built=true;
  }
  assert(built,"no available site for "+key)
 }
 setup();const f=1,target=G.capitals[f],offer=DEAL.blank();
 grant("bronze");G.ps[f].tech.push("mining","bronze");G.ps[f].stock.iron=1;
 offer.give.gold=20;offer.take.iron=1;
 assert(!DEAL.quote(f,offer).ok&&!DEAL.sign(f,offer));visible.add(target);G.seen[target]=true;Intel.observe();
 assert(Intel.met(f));assert(DEAL.quote(f,offer).ok);
 const before=G.ps[0].stock.iron;assert(DEAL.sign(f,offer));assert.equal(G.ps[0].stock.iron,before+1);audit();
 console.log("Contact-gated negotiation and spot trade OK.");
}
vm.runInNewContext(source+"\n;("+check.toString()+")()",{assert,console});
