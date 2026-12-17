// node tests/trees.cjs. Algorithms are tested unmodified; the high step budgets only accelerate research.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const files=[...fs.readFileSync(path.join(root,"index.html"),"utf8").matchAll(/<script[^>]+src="([^"]+)"/g)].map(x=>x[1]);
const source=files.slice(0,files.indexOf("game/progression.js")+1).map(x=>fs.readFileSync(path.join(root,x),"utf8")).join("\n");
function check(){
 const R=RESEARCH;
 const setup=(seed=6,civ="rome",speed="quick")=>newMap({seed,type:"heartland",mode:0,size:"small",ai:2,civ,speed,startStyle:"developed"});
 const graph=k=>Object.entries(R[k]).map(([id,row])=>[id,row[2].join("+")]).join(",");
 const results=[];
 for(const seed of [0,1,2,6,27,308111,4294967295]){
  setup(seed);
  let summary={};
  for(const [k,n,base,count] of [["tech",77,95,77250],["civic",61,80,80080]]){
   const tree=R[k],array=Object.values(tree);
   assert.equal(array.length,n);
   assert.equal(new Set(array.map(a=>a[0])).size,n);
   assert.equal(array.reduce((s,a)=>s+a[5],0),count);
   const checked=new Set(),visiting=new Set();
   function walk(t){
    assert.ok(Object.hasOwn(tree,t),t);
    assert.ok(!visiting.has(t),t);
    if(checked.has(t))return;
    visiting.add(t);
    assert.ok(tree[t][5]>0&&tree[t][1]>0);
    assert.ok(tree[t][4]===0||tree[t][2].length);
    tree[t][2].forEach(p=>{walk(p);assert.ok(tree[p][4]<=tree[t][4])});
    visiting.delete(t);checked.add(t)
   }
   Object.keys(tree).forEach(walk);
   assert.equal(checked.size,n);
   assert.equal(array.filter(a=>a[4]!==8).reduce((s,a)=>s+a[2].length,0),base-(k==="civic"?2:0));
   assert.deepEqual(Object.keys(tree).filter(id=>!tree[id][2].length).sort().join(","),k==="tech"?"animal,astrology,mining,pottery,sailing":"law");
   for(let t in tree)assert.equal(R.pathOrder(0,k,t).at(-1),t);
   const g=graph(k);R.configureFuture(seed);assert.equal(g,graph(k));
   summary[k]=array.reduce((s,a)=>s+a[2].length,0)
  }
  results.push(graph("tech"));
  if(seed===0)console.log("Current graph edges:",summary);
  assert.ok(R.reason(towns(0)[0],"college").key==="lens");
  assert.equal(R.civic.politics[2].slice().sort().join(","),"empire,labor");
  assert.equal(R.tech.lens[2].join(","),"pottery");
  assert.ok(R.planTo(0,"tech","lens")&&R.planTo(0,"civic","politics"));
  const p=G.ps[0];assert.equal(p.target,"pottery");assert.equal(p.civicTarget,"law");assert.ok(R.valid(G));
  R.step(0,500,500);assert.equal(p.target,"lens");assert.ok(R.valid(G));
  const price=R.cost(0,"tech","lens");R.event(0,"contact",1);
  assert.equal(R.cost(0,"tech","lens"),Math.round(price*.6));
  R.step(0,500,500);assert.ok(p.tech.includes("lens"));assert.equal(p.plans.tech,"");
  assert.ok(!R.reason(towns(0)[0],"college"));assert.ok(R.reason(towns(0)[0],"school")?.kind==="district");
  for(let i=0;i<80;i++){
   for(const k of ["tech","civic"]){
    const s=R.status(0,k);if(!s.target&&s.done<s.total)assert.ok(R.start(0,k,s.options[0]));
   }
   R.step(0,500,500);assert.ok(R.valid(G));
  }
  assert.equal(p.tech.length,77);assert.equal(p.civic.length,61);assert.equal(R.eraBand(0),8)
 }
 assert.ok(new Set(results).size>1);
 setup(1,"china","epic");const price=R.cost(0,"tech","lens");R.event(0,"contact",1);
 assert.equal(R.cost(0,"tech","lens"),Math.round(price*.5));assert.equal(R.grantRandom(0,2).length,2);
 const r=G.ps[0],spearPrice=R.cost(0,"tech","militaryTactics");
 R.event(0,"victory","grade:spear");
 assert.equal(R.cost(0,"tech","militaryTactics"),spearPrice);
 R.event(0,"victory","spear");R.event(0,"victory","spear");
 assert.equal(R.cost(0,"tech","militaryTactics"),Math.round(spearPrice*.5));
 assert.equal(r.inspired.tech.filter(t=>t==="militaryTactics").length,1);
 for(const q of Object.keys(ITEMS)){
  const row=R.gates(q);
  for(const k of ["tech","civic"])assert.ok(!row[k]||R[k][row[k]],q+"→"+row[k])
 }
 for(const id of Object.values(R.cards))assert.ok(!id||R.civic[id],id);
 for(const row of Object.values(R.governments))assert.ok(!row[1]||R.civic[row[1]],row[1]);
 console.log("7 complete graphs: 77 technologies, 61 civics, all automatic paths, income, prerequisites, Chinese bonuses, unit triggers and unlocks OK.")
}
vm.runInNewContext(source+"\n;("+check.toString()+")();",{assert,console},{timeout:30000});
