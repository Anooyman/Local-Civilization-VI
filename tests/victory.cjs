// Offline rule scenarios. Late technologies, production and turn numbers are
// staged deliberately: this is not a claim of a 500-turn unassisted playthrough.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const files=[...read("index.html").matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
const source=files.slice(0,files.indexOf("game/ART.js")).map(read).join("\n;\n");
function scenarios(){
 const options=(speed,startStyle="developed")=>({seed:1,civ:"rome",mode:0,speed,size:"small",type:"heartland",ai:2,startStyle});
 const clone=()=>JSON.parse(JSON.stringify(G));
 const grant=(t,x)=>{if(!x.tech.includes(t)){TECH[t][2].forEach(a=>grant(a,x));x.tech.push(t)}};
 const audit=()=>assert(valid(clone()),"save roundtrip failed on turn "+G.turn);
 const build=c=>{c.work=ITEMS[c.q][1];assert(spawn(c),"cannot complete "+c.q)};
 for(const [speed,limit,span] of [["quick",250,25],["epic",500,50]]){
   newMap(options(speed));audit();
   assert.equal(MAX,limit);
   const text=victoryRules();
   for(const t of ["征服","科技","分数","宗教","文化","外交"])assert(text.includes(t+"胜利"));
   assert(text.includes(limit+" 回合"));assert(text.includes(span+" 光年"));
   assert.equal((text.match(/本版未开放/g)||[]).length,3);
   assert(!/button|data-act|排名|排行榜/.test(text));assert(FA.slice(1).every(c=>!text.includes(c.name)));
   const c=towns(0)[0],p=G.ps[0];
   const contacts=JSON.stringify(Intel.others());
   assert(!buildable(c,"spaceport"));assert(!buildable(c,"satelliteLaunch"));
   grant("power",p);assert(!buildable(c,"satelliteLaunch"));
   const n=usedZones(c),site=territory(c).find(i=>legalSite(c,"spaceport",i));
   assert(assignZone(c,"spaceport",site));assert.equal(usedZones(c),n);
   p.gold=50000;assert(!rush(c));audit();build(c);audit();assert(SpaceFlight.port(c));assert.equal(usedZones(c),n);
   assert(!switchTo(c,"moonLanding"));
   const techs=["power","satellites","nanotech","smartMaterials"];
   for(const [index,q] of SpaceFlight.sequence.entries()){
    if(!p.tech.includes(techs[index]))assert(!switchTo(c,q),"project lacked required tech");
    grant(techs[index],p);assert(switchTo(c,q));assert(!rush(c));audit();
    const prev=p.cp,amount=Math.round(10*total(0).sci);
    build(c);assert.equal(SpaceFlight.stage(p),index+1);assert(!G.end);
    assert(!buildable(c,q),"repeat project allowed");
    assert(!c.b.includes(q));assert(G.seen.every(Boolean));assert.equal(contacts,JSON.stringify(Intel.others()));
    assert.equal(p.cp,prev+(index===1?amount:0));audit();
    const bad=clone();bad.ps[0].mission.stage=5;assert(!valid(bad));
   }
   assert.equal(SpaceFlight.distance(G),span);finale(0);assert(!G.end);
   const fake=clone();fake.ps[0].mission.distance=span;fake.end={route:"science",f:0};assert(!valid(fake));
   for(let k=1;k<=span;k++){G.turn++;finale(0);finale(0);assert.equal(p.mission.distance,k);assert.equal(!!G.end,k===span)}
   assert.equal(G.end.route,"science");assert.equal(G.end.f,0);audit();

   newMap(options(speed));const base=score(0);
   G.ps[0].culture+=7000;G.ps[0].gold+=30000;assert.equal(score(0),base);
   const early=clone();early.end={route:"points",f:0};assert(!valid(early));
   G.turn=MAX-1;tick();assert(!G.end);tick();assert.equal(G.end?.route,"points");
   assert.equal(G.end.f,scoreWinner(G));audit();
 }
 newMap(options("quick"));
 const fake=clone();fake.end={f:0,route:"conquest"};assert(!valid(fake));
 // A rival with a second city need not be wiped out to win. Losing one's
 // own original capital still blocks victory, even after taking both rivals'.
 const caps=G.capitals.map(city);
 G.cities.push({...caps[2],i:G.starts[2].site});
 caps[0].f=1;caps[1].f=0;caps[2].f=0;alive();assert(!G.end);
 caps[0].f=0;alive();assert.equal(G.end?.route,"conquest");assert.equal(G.end.f,0);assert(towns(2).length>0);
 newMap(options("quick","founding"));audit();
 G.units=G.units.filter(u=>u.f!==2);alive();assert(!G.end);audit();
 newMap(options("quick"));const rival=towns(1)[0];
 grant("power",G.ps[1]);assert(SpaceFlight.ai(rival));assert.equal(rival.q,"spaceport");build(rival);
 assert(SpaceFlight.ai(rival));assert.equal(rival.q,"satelliteLaunch");build(rival);
 assert(!G.seen.every(Boolean));assert.equal(SpaceFlight.stage(G.ps[1]),1);audit();
 console.log("Victory: six descriptions; capitals; score deadlines; satellite, Moon, Mars, flight (25/50); AI, fog and saves OK.");
 if(autoplay){
   // Optional unaccelerated rule runs: automate Rome with the built-in opponent
   // planner. No tech grants, map edits, production, currency or turn jumps.
   for(let seed=1;seed<=6;seed++){
     newMap({...options("quick"),seed});audit();
     while(!G.end&&G.turn<=MAX){
       plan(0);
       for(const u of [...army(0)])if(!G.end)aiAction(u);
       tick();audit()
     }
     assert(G.end);
     console.log("autoplay",seed,G.turn,G.end.route,G.end.f)
   }
 }
}
vm.runInNewContext(source+"\n;("+scenarios.toString()+")()",{assert,console,autoplay:process.argv.includes("--autoplay")});
