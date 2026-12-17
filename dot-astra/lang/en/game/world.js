
// ── 离线版《文明 VI》 v1.0：同一局内所有地图与帝国索引共享一份拓扑。 ──
let W=23,H=17,SZ=W*H,MAX=250;
let FA=[],cells=[],adj=[],cap=[],nations=[],opponents=[],gridTag="",costTable,tempo=1;
const DATA="hex-civilizations-v1";
const beforeCapital=(f,s=G)=>s.capitals?.[f]===-1;
const STYLES={military:"Aggressive",science:"Scientific",culture:"Cultural",economy:"Trade",expansion:"Expansionist"};
const REALMS={heartland:"Fertile Heartland",coast:"Winding Coast",rift:"Rift Highlands",continents:"Four Continents",islands:"Distant Isles"};
const armyStyle=f=>FA[f]?.style==="military",studyStyle=f=>["science","culture"].includes(FA[f]?.style);
const styleText=f=>STYLES[FA[f].style]||"Balanced";
const pairIndex=(a,b)=>{if(a>b)[a,b]=[b,a];return a*(2*FA.length-a-1)/2+b-a-1};
const baseOf=f=>G.starts[f],epic=()=>G.speed==="epic";
const safetyTurn=()=>Math.round(7*tempo),unitsOf=f=>army(f).filter(u=>!civilian(u)).length;
const WORLD_SIZES={small:[23,17,3,4],standard:[31,21,4,6],large:[45,31,5,7],huge:[57,39,6,8]};
const worldLabel=size=>({small:"Small",standard:"Standard",large:"Large",huge:"Huge"})[size];
const landscale=size=>["small","standard","large","huge"].indexOf(size);
const gridSpec=k=>WORLD_SIZES[k]||WORLD_SIZES.standard;
function configure(s){
 if(typeof RESEARCH!=="undefined")RESEARCH.configureFuture?.(s.seed);
 [W,H]=gridSpec(s.size);SZ=W*H;
 if(gridTag!==W+"x"+H){
   gridTag=W+"x"+H;neighboursMemo.clear();cells=Array.from({length:SZ},(_,i)=>i);
   adj=cells.map(i=>{
      let out=[];
      for(let j=Math.max(0,i-W-1);j<=Math.min(SZ-1,i+W+1);j++)if(dist(i,j)===1)out.push(j);
      return out
   })
 }
 FA=CIV.roster?CIV.roster(s.ps.map(p=>p.civ)):s.ps.map(p=>CIV.fa(p.civ));
 nations=FA.map((_,f)=>f);opponents=nations.slice(1);
 cap=s.starts.map((t,f)=>s.capitals?.[f]>=0?s.capitals[f]:t.i);
 let slow=s.speed==="epic";MAX=slow?500:250;tempo=slow?1.65:1;
 if(!costTable)costTable={items:Object.fromEntries(keys(ITEMS).map(k=>[k,ITEMS[k][1]])),tech:Object.fromEntries(keys(TECH).map(k=>[k,TECH[k][1]])),civic:ERAS.map(t=>t[1])};
 for(let k of keys(ITEMS)){
   const unit=ITEMS[k][4],mult=!slow?1:unit?1.20:1.55;
   ITEMS[k][1]=Math.round(costTable.items[k]*mult);
   if(Wonders.is(k))Wonders.defs[k].cost=ITEMS[k][1];
   if(zoned(k))ZONES[k][3]=ITEMS[k][1]
 }
 for(let k of keys(TECH))TECH[k][1]=Math.round(costTable.tech[k]*(slow?1.9:1));
 ERAS.forEach((v,i)=>v[1]=Math.round(costTable.civic[i]*tempo));

}
function settings(opts={}){
 const seed=Number.isInteger(opts.seed)&&opts.seed>=0&&opts.seed<=4294967295?opts.seed:Math.floor(Math.random()*4294967296);
 const size=Object.hasOwn(WORLD_SIZES,opts.size)?opts.size:"standard",quick=opts.speed==="quick",[, ,lo,hi]=gridSpec(size);
 return {seed,mode:[0,1,2].includes(opts.mode)?opts.mode:1,size,type:Object.hasOwn(REALMS,opts.type)?opts.type:"heartland",speed:quick?"quick":"epic",startStyle:opts.startStyle==="developed"?"developed":"founding",
 ai:Math.max(lo-1,Math.min(hi-1,Number.isInteger(opts.ai)?opts.ai:lo-1+Number(size!=="small"))),civ:CIV.list.some(c=>c.id===opts.civ)?opts.civ:""}
}
// Supply is earned, not pre-granted. The old power-grid save still keeps coal in its own bucket.
const luxDefaults14=value=>Object.fromEntries(Resource14.ids("luxury").map(k=>[k,value]));
const stockDefaults14=()=>Object.assign(luxDefaults14(0),Object.fromEntries(Resource14.ids("strategic").filter(k=>k!=="coal").map(k=>[k,0])));
function upgradeResourceSave14(s){
 if(!Array.isArray(s.ps)||s.ps.length>8||s.resources14!==undefined)throw Error("bad save");
 for(const p of s.ps){
   if(!p.stock||!p.support||!p.lux||!["iron","salt","silk"].every(k=>Object.hasOwn(p.stock,k))||
      !["salt","silk"].every(k=>Object.hasOwn(p.support,k)&&Object.hasOwn(p.lux,k)))throw Error("bad save");
   p.stock={...stockDefaults14(),...p.stock};
   p.support={...luxDefaults14(true),...p.support};p.lux={...luxDefaults14(false),...p.lux};
 }
 s.version=14;s.resources14=false;
}
function newMap(options={},legacyMode){
 const cfg=settings(typeof options==="number"?{seed:options,mode:legacyMode??1,speed:"quick",size:"small",ai:2,startStyle:"developed"}:options);
 const rand=rng(cfg.seed^0xb31fbf5),deck=CIV.list.map(c=>c.id);
 for(let i=deck.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 let civs=cfg.civ?[cfg.civ,...deck.filter(k=>k!==cfg.civ)].slice(0,cfg.ai+1):deck.slice(0,cfg.ai+1);
 const info=TIDAL_MAP.generate({...cfg,civs});
 const next={version:14,...cfg,civ:civs[0],turn:1,next:1,cities:[],units:[],rels:[],map:info.tiles,starts:info.starts,capitals:info.starts.map(t=>cfg.startStyle==="founding"?-1:t.i),
   ps:civs.map(civ=>({civ,stock:stockDefaults14(),lux:luxDefaults14(false),support:luxDefaults14(true),culture:0,pol:[],reform:1,gold:52,n:0,tech:[],target:"",rp:0,mission:null})),
   seen:Array(info.W*info.H).fill(false),log:[],end:null};
 Resource14.populate(next);
 configure(next);if(info.W!==W||info.H!==H)throw Error("Map dimensions do not match.");
 G=next;
 if(typeof RESEARCH!=="undefined")RESEARCH.init(G);
 for(let a of nations)for(let b of nations)if(a<b){
   let att=armyStyle(b)?29:FA[b].style==="economy"?46:37;
   if(a>0)att=armyStyle(a)||armyStyle(b)?10:23;
   G.rels.push({att:att+Math.floor(rand()*7),state:"peace",since:1,until:0,cool:0,peaces:0})
 }
 G.starts.forEach(({i,scout,settler,builder},f)=>{
   if(beforeCapital(f)){unit(f,i,"settler");unit(f,scout,"guard")}
   else{found(f,i,true);unit(f,scout,"scout");unit(f,settler,"settler");unit(f,builder,"builder")}
 });
 if(G.startStyle==="developed")near(cap[0],5).forEach(i=>G.seen[i]=true);
 Intel.init(G);DEAL.init();CIV.init?.();vision();if(typeof RESEARCH!=="undefined")RESEARCH.survey(0);
 note(FA[0].displayLeader+" leads "+getname(0)+" against "+opponents.length+" rivals on "+REALMS[G.type]+".")
}
function valid(s){
 if(!s||s.version!==14||!Array.isArray(s.ps)||!Array.isArray(s.starts)||!CIV.valid(s))return false;
 if(!Object.hasOwn(WORLD_SIZES,s.size)||!["quick","epic"].includes(s.speed)||!Object.hasOwn(REALMS,s.type)||typeof s.type!=="string")return false;
 const a=s.ps.length-1,[sw,sh,lo,hi]=gridSpec(s.size),sz=sw*sh;
 // 新地图的石料只在非资源陆地上生成；导入存档允许完全没有石料、泛滥平原标识。
 if(!Array.isArray(s.map)||s.map.length!==sz||s.map.some(t=>!t||
    (t.stone!==undefined&&typeof t.stone!=="boolean")||
    (t.floodplain!==undefined&&typeof t.floodplain!=="boolean")||
    (t.stone&&(t.res||t.seaResource||t.type==="sea"||t.type==="crystal"))))return false;
 if(s.ai!==a||s.civ!==s.ps[0].civ||a<lo-1||a>hi-1||s.starts.length!==a+1)return false;
 const idx=i=>Number.isInteger(i)&&i>=0&&i<sz;
 if(!s.starts.every(t=>[t.i,t.scout,t.settler,t.builder,t.site,t.via].every(idx))||new Set(s.starts.map(t=>t.i)).size!==a+1)return false;
 let swap=s!==G;
 try{if(swap)configure(s);return typeof s.resources14==="boolean"&&Resource14.valid(s)&&validCapitalRecords(s)&&validBody(s)&&validResult(s)&&Intel.valid(s)&&cityRingsValid(s)&&(typeof RESEARCH==="undefined"||RESEARCH.valid(s))&&s.ps.every((p,f)=>validMission(s,p.mission,f))}catch{return false}finally{if(swap&&G)configure(G)}
}
function validCapitalRecords(s){
 if(!["founding","developed"].includes(s.startStyle)||!Array.isArray(s.capitals)||s.capitals.length!==FA.length||!Array.isArray(s.cities)||!Array.isArray(s.units))return false;
 const founded=s.capitals.filter(i=>i>=0);
 if(new Set(founded).size!==founded.length)return false;
 return s.capitals.every((i,f)=>i===-1?
   s.startStyle==="founding"&&s.ps[f].n===0&&!s.cities.some(c=>c.f===f)&&(s.units.some(u=>u.f===f&&u.type==="settler")||(!s.units.some(u=>u.f===f)&&(f!==0||s.end?.route==="out"))):
   Number.isInteger(i)&&i>=0&&i<SZ&&s.cities.some(c=>c.i===i)&&s.ps[f].n>0);
}
function extraNational(c,q){return CIV.extraProd(c,q)}
function aiForeign(){
 if(G.turn<4)return;
 // 只在地理邻近、胜势或共同边境形成焦点时重估关系；人类条约另行履约。
 for(let a of opponents)for(let b of opponents)if(a<b&&towns(a).length&&towns(b).length){
   let r=rel(a,b),age=G.turn-r.since;
   if(r.state==="war"){
     if(age>=Math.round(11*tempo)&&(!unitsOf(a)||!unitsOf(b))){r.state="truce";r.since=G.turn;r.until=G.turn+6;r.att=12}
     continue
   }
   if((r.state==="trade"||r.state==="truce")&&G.turn>=r.until){r.state="peace";r.since=G.turn;r.until=0}
   if(r.state!=="peace"||(G.turn+a+b)%3!==0)continue;
   const close=Math.min(...towns(a).flatMap(c=>towns(b).map(d=>dist(c.i,d.i))));
   const urgent=!!(G.ps[a].mission||G.ps[b].mission);
   const limit=G.mode===2?3:2;
   let free=[a,b].every(f=>nations.filter(t=>war(f,t)&&towns(t).length).length<limit);
   if(urgent||free&&close<=(armyStyle(a)||armyStyle(b)?12:9)&&age>=4){
      r.state="war";r.since=G.turn;r.att=-20;
      if(Intel.met(a)&&Intel.met(b))note(getname(a)+" and "+getname(b)+" are at war.")
   }else if(age>=5&&[a,b].every(f=>routeNum(f)<routeLimit(f)&&(typeof RESEARCH==="undefined"||RESEARCH.tradeUnlocked(f)))&&(FA[a].style==="economy"||FA[b].style==="economy"||close>=11)){
      r.state="trade";r.since=G.turn;r.until=G.turn+7
   }
 }
}

function validMission(s,m,f){return SpaceFlight.check(s,m,f)}
function finale(f){SpaceFlight.step(f)}
