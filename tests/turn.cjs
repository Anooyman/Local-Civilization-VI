/* Optional: node tests/turn.cjs. No browser or external packages required. */
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const scripts=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
function tests(){
 const start=()=>{
   newMap({seed:1,civ:"rome",type:"heartland",size:"small",mode:0,speed:"quick",ai:2,startStyle:"founding"});
   const [s,g]=army(0);
   assert.equal(s.i,53);
   assert.equal(TidalFlow.review().next.kind,"found");
   return [s,g]
 };
 const review=()=>TidalFlow.review().next;
 for(const i of [74,99,76]){
   const [s,g]=start(); move(s,i);
   assert.equal(s.i,i);assert.equal(s.mp,0);assert.equal(legal(i),i===76);
   assert(!canSettle(s));assert(!settle(s));assert(army(0).includes(s));
   assert.equal(review().action,"ready:"+g.id);
   TidalFlow.act("ready:"+s.id);assert.equal(flips.length,0);
   g.mp=0;assert.equal(review().kind,"end");
   assert(valid(JSON.parse(JSON.stringify(G))));
   tick();assert.equal(G.turn,2);assert.equal(s.mp,2);
   const a=TidalFlow.review().pending.filter(e=>e.action==="ready:"+s.id);
   assert.equal(a.length,1);assert.equal(a[0].kind,i===76?"found":"unit");
   if(i===76){assert(canSettle(s));assert(settle(s));assert.equal(s.mp,0);assert.equal(towns(0).length,1)}
 }
 {
   const [s,g]=start();g.mp=0;s.mp=1;
   assert(legal(s.i));assert(!canSettle(s));assert(!settle(s));
   assert.equal(s.mp,1);assert.equal(review().kind,"unit"); // Can move, but cannot found.
   for(const i of adj[s.i])G.map[i].type="hill";
   assert.equal(review().kind,"end");
 }
 {
   const [s,g]=start();s.mp=0;g.mp=1;g.hp--;
   for(const i of adj[g.i])G.map[i].type="hill";
   assert(!Tactics.canMoveNow(g));assert(Tactics.fortifiable(g));
   assert.equal(review().kind,"end"); // Rest and fortify are optional.
   const i=adj[g.i].find(j=>!at(j));
   G.map[i].type="grass";vision();
   G.rels[pairIndex(0,1)].state="war";
   unit(1,i,"guard");
   assert(!Tactics.canMoveNow(g));assert(canAttack(g,i));
   assert.equal(review().action,"ready:"+g.id);
   visible.delete(i);assert(!canAttack(g,i));assert.equal(review().kind,"end");
 }
 {
   const [s,g]=start();g.mp=0;
   const spare=unit(0,76,"settler");
   s.march={paused:false};assert.equal(review().action,"ready:"+spare.id);
   s.march.paused=true;TidalFlow.act("skipPriority");
   assert.equal(review().action,"ready:"+spare.id);
   TidalFlow.act("skipPriority");assert.equal(review().kind,"end");
   delete s.march;tick();assert.equal(review().kind,"found")
 }
 {
   start();
   const s=army(1).find(u=>u.type==="settler"),i=s.i;
   assert(legal(i,1));s.mp=1;aiAction(s);
   assert.equal(s.i,i);assert.equal(s.mp,1);assert.equal(towns(1).length,0);
   s.mp=2;aiAction(s);assert.equal(towns(1)[0].i,i);assert(!army(1).includes(s));
 }
 let civs=0,expansions=0;
 for(const type of ["heartland","coast","islands"]){
  for(let seed=1;seed<=8;seed++){
   newMap({seed,civ:"rome",type,size:"small",mode:0,speed:"quick",ai:2,startStyle:"founding"});
   assert(settle(army(0).find(u=>u.type==="settler")));
   for(let n=0;n<20&&!G.end;n++){
    for(const u of army(0))assert.equal(Tactics.canMoveNow(u),
     adj[u.i].some(i=>flood(u).costs[i]<=u.mp),"affordable edge disagrees with move graph");
    tick();
   }
   for(const a of opponents){
    assert(towns(a).length>0,"AI stuck seed "+seed+" "+type+" faction "+a);
    civs++;if(towns(a).length>1)expansions++;
   }
   assert(valid(JSON.parse(JSON.stringify(G))));
  }
 }
 console.log(HexLocale.code,"PASS: 0/1/2 MP founding, blocked exits, optional stance/healing, visible attack, ordered units, save validity, affordable edges and AI across map types",civs,"AI capitals,",expansions,"AI factions with expansion")
}
for(const lang of ["zh","en"]){
 const paths=[...scripts.slice(0,scripts.indexOf("game/ART.js")),"game/town.js","game/flow.js"];
 const source=read("lang/names.js")+"\n;"+paths.map(k=>read(lang==="en"&&k!=="game/resources.js"?"lang/en/"+k:k)).join("\n;\n");
 vm.runInNewContext(source+"\n;const flips=[];function flip(i){flips.push(i)}function update(){}function toast(){};("+tests.toString()+")()",{assert,console,HexLocale:{code:lang}})
}
