// node tests/resources.cjs [--full]
// Exercise only the shipped catalog and the two shipped map generators. No DOM or network.
"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const load=lang=>Function(read(lang+"data/maps.js")+"\n;"+read("game/resources.js")+"\n; return [TIDAL_MAP,Resource14]")();
const [A,R]=load(""),[English,E]=load("lang/en/");
const roster=["rome","greece","maya","norway","england","mali","china","japan","egypt","persia","inca","mongolia"];
const gates={horses:"animal",iron:"bronze",niter:"militaryEngineering",coal:"foundry",oil:"refining",aluminum:"radio",uranium:"combinedArms"};
const coverage=new Set(),mins={strategic:7,luxury:28,bonus:11},maxs={strategic:0,luxury:0,bonus:0};
let worlds=0,homes=0,translations=0;
const clone=x=>JSON.parse(JSON.stringify(x));
assert.equal(R.ids().length,46);
assert.deepEqual(R.ids("strategic"),Object.keys(gates));
assert.equal(R.ids("luxury").length,28);
assert.equal(R.ids("bonus").length,11);
for(const k of R.ids()){
  const d=R.defs[k];
  assert(d.zh&&d.en&&d.imp&&d.kind);
  assert.equal(R.name(k),d.zh);assert.equal(R.name(k,true),d.en);
  assert.equal(d.yield.length,6);
  assert(d.yield.every(Number.isInteger)&&d.yield.some(x=>x>0));
  assert.equal(d.tech,gates[k]||"");
  if(d.tech)assert.equal(d.rate,["coal","oil","uranium"].includes(k)?3:2);
  if(d.imp!=="farm")assert(R.impTech(d.imp));
}
function compare(w,state,ids){
  const ps=[{tech:[]},{tech:Object.values(gates)}];
  state.ps=ps;
  state.seen=ids.map(()=>false);
  for(const k of R.ids()){
    const i=ids.indexOf(k);if(i===-1)continue;
    assert.equal(R.visible(i,1,state),""); // Unexplored, even with all research.
    const locked=gates[k];
    assert.equal(R.known(i,0,state),locked?"":k);
    assert.equal(R.known(i,1,state),k);
    state.seen[i]=true;
    assert.equal(R.visible(i,0,state),locked?"":k);
    assert.equal(R.visible(i,1,state),k);
    if(locked){
      ps[0].tech=Object.values(gates).filter(t=>t!==locked);
      assert.equal(R.visible(i,0,state),"");
      assert.equal(R.improvement(i,0,state),"");
      ps[0].tech=[locked];
      assert.equal(R.visible(i,0,state),k);
      assert.equal(R.improvement(i,0,state),R.defs[k].imp);
      ps[0].tech=[];
    }
    coverage.add(k);
  }
  for(const kind of Object.keys(mins)){
    const unique=new Set(ids.filter(k=>R.defs[k]?.kind===kind)).size;
    mins[kind]=Math.min(mins[kind],unique);
    maxs[kind]=Math.max(maxs[kind],unique);
    if(kind==="strategic")assert.equal(unique,7,JSON.stringify(w)+" not all strategic types present");
  }
}
function topology(map){
  return map.map(({res,deposit14,bonus14,seaResource,stone,...physical})=>physical);
}
const tries=process.argv.includes("--full")?20:2;
for(const [size,[W,H,lo,hi]] of Object.entries(A.sizes))for(const type of A.types){
  const dist=(i,j)=>{const y=i/W|0,v=j/W|0,q=i%W-(y>>1)-j%W+(v>>1);return Math.max(Math.abs(q),Math.abs(y-v),Math.abs(q+y-v))};
  for(let trial=0;trial<tries;trial++){
    const seed=trial===1?4294967295:trial;
    const civs=Array.from({length:trial%2?lo:hi},(_,i)=>roster[(i+trial)%roster.length]);
    const settings={size,type,seed,civs};
    const {tiles,starts}=A.generate(settings),state={size,seed,map:tiles,starts};
    const before=JSON.stringify(state),geography=topology(tiles),plan=R.generate(state);
    assert.equal(JSON.stringify(state),before);
    if(trial===0){
      const en=English.generate(settings);
      assert.deepEqual(en.starts,starts);
      assert.deepEqual(E.generate({size,seed,map:en.tiles,starts:en.starts}),plan);
      translations++;
    }
    R.populate(state);
    assert.equal(state.resources14,true);assert(R.valid(state));
    assert.deepEqual(topology(state.map),geography,"Resource changes touched terrain or a village.");
    const ids=state.map.map((_,i)=>R.raw(i,state));
    assert.deepEqual(ids,plan);
    const saved=clone(state);R.populate(saved);
    assert.deepEqual(saved,state);assert(R.valid(saved));
    compare(settings,state,ids);
    const loc=ids.map((_,i)=>i);
    for(const start of starts){
      for(const i of [start.i,start.settler,start.via,start.site])assert.equal(ids[i],"");
      const coast=loc.filter(i=>dist(start.i,i)===1&&state.map[i].type==="sea");
      if(coast.length)assert(coast.some(i=>!ids[i]&&!state.map[i].feature));
      assert(loc.some(i=>dist(start.i,i)===1&&R.defs[ids[i]]?.kind==="luxury"));
      assert(loc.some(i=>dist(start.i,i)<=3&&ids[i]==="iron"));
      homes++;
    }
    for(const [i,t] of tiles.entries()){
      if(t.s||t.type==="crystal"||t.feature==="geothermal")assert(!ids[i]);
      if(t.seaResource)assert(loc.some(j=>dist(i,j)===1&&tiles[j].type!=="sea"));
    }
    // Malformed resource data must not load as real goods or stack two resources.
    if(!trial){
      const i=ids.indexOf("uranium");
      for(const edit of [{deposit14:"notAResource"},{res:"salt"},{imp:"quarry"},{stone:true},{type:"sea"},{s:"ruin"}]){
        const t=saved.map[i];saved.map[i]={...t,...edit};
        assert(!R.valid(saved));saved.map[i]=t;
      }
    }
    worlds++;
  }
}
// Imported maps keep iron under its old key, and coal is derived only on legacy maps.
{
  const old={seed:42,map:Array.from({length:100},()=>({res:"",imp:"",type:"hill"})),ps:[{tech:[]}],seen:Array(100).fill(true)};
  old.map[0].res="iron";old.map[1].res="silk";
  assert(R.valid(old));assert.equal(R.visible(0,0,old),"");assert.equal(R.visible(1,0,old),"silk");
  let n=0;
  for(let i=2;i<100;i++){
    let h=Math.imul((i+7)^42,0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);
    const coal=((h^(h>>>16))>>>0)%5===0;
    assert.equal(R.raw(i,old),coal?"coal":"");
    assert.equal(R.visible(i,0,old),"");n+=Number(coal);
  }
  assert(n>0);
  old.ps[0].tech.push("bronze","foundry");assert.equal(R.visible(0,0,old),"iron");
  assert.equal(old.map.filter((_,i)=>R.visible(i,0,old)==="coal").length,n);
  old.resources14=true;assert(!R.valid(old));old.map[0].res="";
  assert.equal(old.map.filter((_,i)=>R.raw(i,old)==="coal").length,0);
}
assert.deepEqual([...coverage].sort(),[...R.ids()].sort());
console.log("Resource maps: "+JSON.stringify({worlds,homes,translations,types:coverage.size,mins,maxs}));
