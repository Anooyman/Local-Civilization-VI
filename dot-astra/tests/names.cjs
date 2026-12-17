/* Run with node tests/names.cjs. No browser, player storage or network.
   A pair of isolated script contexts load the actual data in launch order. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname,"..");
const read = file => fs.readFileSync(path.join(root,file),"utf8");
const scripts = [...read("index.html").matchAll(/<script[^>]+src=['"]([^'"]+)['"]/g)].map(m=>m[1]);
assert(scripts.includes("lang/names.js"));
assert(scripts.includes("game/ART.js"));
const core = scripts.slice(0,scripts.indexOf("game/ART.js")).filter(x=>/^(game|data)\//.test(x));
const copy = obj => JSON.parse(JSON.stringify(obj));
function load(code) {
 const scope = vm.createContext({HexLocale:{code}});
 const run = src => vm.runInContext(src,scope);
 run(read("lang/names.js"));
 for(const file of core){
   let src=read((code==="en"&&file!=="game/resources.js"?"lang/en/":"")+file);
   if(file==="game/progression.js"){
     // Test-only handle: collect the game's own notice for every active
     // condition without manufacturing a win, unlocking techs or editing saves.
     src=src.replace("function announceBoost(k,t){",`
       globalThis.sampleBoosts = () => {
         const out = [];
         for(const k of ["tech","civic"])for(const id of Object.keys(boost[k])){
           announceBoost(k,id);
           out.push(G.log[0].msg);
         }
         return out;
       };
       function announceBoost(k,t){`);
   }
   run(src);
 }
 return {run,names:scope.HexNames,civs:copy(run("CIV.list"))};
}
const zh=load("zh"), en=load("en");
const hasHan=s=>/[\u3400-\u9fff]/.test(s);
const pair=(z,e)=>{
 assert(hasHan(z),z);
 assert(!hasHan(e),e);
 assert.equal(en.names.log(z),e);
 assert.equal(zh.names.log(e),z);
 assert.equal(en.names.log(e),e);
 assert.equal(zh.names.log(z),z);
};
assert.equal(zh.civs.length,12);
assert.deepEqual(zh.civs.map(c=>c.id),en.civs.map(c=>c.id));
let cities=0,notices=0;
for(const [index,c] of zh.civs.entries()){
 const other=en.civs[index];
 assert.equal(c.cities.length,other.cities.length);
 for(const [n,original] of c.cities.entries()){
   assert.equal(en.names.raw(c.id,n),original);
   assert.equal(en.names.city(original),other.cities[n]);
   assert.equal(en.names.city(other.cities[n]),other.cities[n]);
   assert.equal(zh.names.city(original),original);
   assert(!hasHan(other.cities[n]));cities++;
 }
 const bay=en.names.raw(c.id,16);
 assert.equal(bay,c.flag+"湾16");
 pair("建立「"+bay+"」。请指定生产。","City founded: "+other.name+" Bay 16. Choose production.");
 const setup=`newMap({seed:${index*11+7},civ:"${c.id}",size:"small",mode:0,speed:"quick",ai:2,startStyle:"developed"});G`;
 const original=copy(zh.run(setup)),translated=copy(en.run(setup));
 for(const edition of [zh,en])assert(edition.run("valid(JSON.parse(JSON.stringify(G)))"));
 assert.equal(original.log.length,translated.log.length);
 original.log.forEach((entry,i)=>pair(entry.msg,translated.log[i].msg));
 delete original.log;delete translated.log;
 assert.deepEqual(original,translated,"Language changed gameplay state: "+c.id);
 const z=zh.run("sampleBoosts()"),e=en.run("sampleBoosts()");
 assert(z.length>0);
 assert.equal(z.length,e.length);
 z.forEach((entry,i)=>pair(entry,e[i]));
 notices+=z.length;
}
let historic=0;
for(const filename of fs.readdirSync(path.join(root,"examples")).filter(f=>f.endsWith(".json"))){
 const data=JSON.parse(read("examples/"+filename));
 for(const {msg} of data.log){
   pair(msg,en.names.log(msg));historic++;
 }
}
pair("中国勇士 → 罗马侦察兵：造成 10，反击 1，守方溃散。","China Warrior → Rome Scout: damage dealt 10, counterattack 1, defender defeated.");
pair("与挪威签约 3 回合：我方：2 铁、开放边境；对方：4 金/回合。","Trade with Norway for 3 turns: We give: 2 Iron, Open Borders; They give: 4 Gold/turn.");
pair("施行政策：纪律、城市规划（−3 金币）。","Policies enacted: Discipline, Urban Planning (−3 Gold).");
for(const msg of ["自定义剧情 · 保留这行","A story written by the player.","<b>untouched</b>"]){
 assert.equal(en.names.log(msg),msg);assert.equal(zh.names.log(msg),msg);
}
console.log("PASS: "+cities+" city names, "+zh.civs.length+" identical seeded boards, "+historic+" saved journal lines and "+notices+" two-way boost notices.");
