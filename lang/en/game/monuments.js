// 离线版《文明 VI》 · 世界奇观。与普通项目共用城市产能、队列及在建地块。
// 只保存 c.wonders；唯一性和所属邦从城市推导，易手后无需复制或移除增益。
const Wonders=(()=>{
 const adjacentBuilding=(c,i,k)=>c.ds.some(d=>d.k===k&&d.tier>=1&&adj[i].includes(d.i));
 const defs={
  wWeir:{name:"Hanging Gardens",cost:90,stage:0,tech:"fields",pop:1,
   site:"Riverside land",effect:"+2 Housing here. +15% population growth in all your cities.",
   fit:(s,c,i)=>s.map[i].river},
  wQuay:{name:"Great Lighthouse",cost:145,stage:1,tech:"celestialNavigation",pop:1,
   site:"Coast next to land and this city’s Harbor with a Lighthouse",effect:"+3 Gold here. All your naval units gain +1 movement.",
   fit:(s,c,i)=>shallowAt(i,s)&&adjacentBuilding(c,i,"harbor")},
  wOrbit:{name:"Oxford University",cost:620,stage:4,tech:"scientificTheory",pop:1,
   site:"Flat Grassland next to this city’s Campus with a University",effect:"+20% Science here. On completion, learn up to two random technologies currently available to research.",
   fit:(s,c,i)=>s.map[i].type==="grass"&&adjacentBuilding(c,i,"college")},
  wLyre:{name:"Pyramids",cost:110,stage:0,tech:"bastion",pop:1,
   site:"Flat Desert",effect:"+2 Culture here. Receive a Builder on completion. All your Builders gain +1 charge.",
   fit:(s,c,i)=>s.map[i].type==="sand"}
 };
 const ids=Object.keys(defs), is=k=>typeof k==="string"&&Object.hasOwn(defs,k);
 for(const k of ids){const d=defs[k];ITEMS[k]=[d.name,d.cost,d.tech,d.effect]}
 const built=c=>c.wonders||[];
 const owner=k=>G.cities.find(c=>built(c).some(w=>w.k===k));
 const points=f=>G.cities.reduce((n,c)=>n+(c.f===f?15*built(c).length:0),0);
 // 预览只覆盖本次同步计算，不改动地图、存档、队列或可见度。
 let preview=null;
 function occupied(i){
  if(preview&&preview.i===i)return true;
  return G.cities.some(c=>c.wonders&&c.wonders.some(w=>w.i===i))
 }
 function at(i){
  for(const c of G.cities){
   if(c.site===i&&is(c.q))return {c,k:c.q,i,building:true};
   if(c.wonders){const w=c.wonders.find(w=>w.i===i);if(w)return {c,k:w.k,i,building:false}}
  }
  return null
 }
 function terrain(s,c,k,i,approved=false){
  if(!is(k)||!Number.isInteger(i)||i===c.i||dist(c.i,i)>3||!c.land.includes(i)||s.map[i]?.claim!==c.i)return false;
  const t=s.map[i],res=Resource14.known(i,c.f,s);return !!t&&t.type!=="crystal"&&(k==="wQuay"?t.type==="sea":t.type!=="sea")&&!t.feature&&!t.s&&!t.imp&&(!res||approved&&Resource14.defs[res].kind==="strategic")&&defs[k].fit(s,c,i)
 }
 function gate(c,k){
  if(!c||!is(k)||!G.cities.includes(c))return "Invalid project";
  const d=defs[k],win=owner(k);
  if(win)return Intel.visible(win.i)?getname(win.f)+" · "+HexNames.city(win.name)+" completed":"Already built elsewhere";
  if(c.q===k)return "Building here "+c.work+" / "+d.cost;
  const other=G.cities.find(v=>v.f===c.f&&v.q===k);
  if(other)return HexNames.city(other.name)+" under construction";
  if(era(c.f)<d.stage)return "Requires the "+ERAS[d.stage][0];
  if(!has(c.f,d.tech))return "Research "+TECH[d.tech][0];
  const research=typeof RESEARCH!=="undefined"&&RESEARCH.reason(c,k);if(research)return research.text;
  if(c.pop<d.pop)return "Requires "+d.pop+" Population";
  if(G.end)return "Game over";
  return ""
 }
 function vacant(c,k,i){
  return terrain(G,c,k,i)&&!bad(c.f,i)&&!reserves(c).some(d=>d.i===i)&&
   !G.cities.some(v=>v.i===i||v.site===i||v.ds.some(d=>d.i===i))&&!occupied(i)&&
   (typeof territory!=="function"||territory(c).includes(i))
 }
 function legal(c,k,i){return !gate(c,k)&&vacant(c,k,i)}
 function options(c){
  return ids.map(k=>{
   const reason=gate(c,k),sites=reason?[]:territory(c).filter(i=>vacant(c,k,i));
   const rivals=G.cities.filter(v=>v.f!==c.f&&v.q===k&&(c.f||Intel.visible(v.i))).length;
   return {id:k,...defs[k],sites,rivals,why:reason||(sites.length?"":"No eligible site within three tiles")}
  })
 }
 function start(c,k,i){
  if(!legal(c,k,i))return false;
  changeProduction(c,k);c.site=i;
  if(Intel.visible(c.i)&&Intel.met(c.f))note(getname(c.f)+": "+HexNames.city(c.name)+" started "+defs[k].name+".");
  return true
 }
 function release(c){
  c.q="trade";c.site=-1
 }
 function lose(c,k){
  // 项目造价以外的溢出产能不参与折损。
  const stake=Math.min(c.work,defs[k].cost);
  c.work-=Math.ceil(stake/2);release(c);
  if(!c.f)note(HexNames.city(c.name)+" lost the race for "+defs[k].name+". Refunded "+Math.floor(stake/2)+" Production.")
 }
 function finish(c){
  const k=c?.q;
  if(G.end||!is(k)||!G.cities.includes(c))return false;
  if(owner(k)){lose(c,k);return false}
  const d=defs[k],i=c.site;
  if(c.work<d.cost||!terrain(G,c,k,i,true)||occupied(i))return false;
  let freeTile;
  if(k==="wLyre"){
   freeTile=place(c,"builder")??cells.find(j=>holding(j)?.f===c.f&&G.map[j].type!=="sea"&&G.map[j].type!=="crystal"&&!at(j)&&!bad(c.f,j)&&!G.map[j].s);
   if(freeTile===undefined){if(!c.f)note(HexNames.city(c.name)+" needs an open land tile nearby for the Builder.");return false}
  }
  (c.wonders??=[]).push({k,i});
  c.work-=d.cost;release(c);
  if(Intel.visible(c.i)&&Intel.met(c.f))note(getname(c.f)+": "+HexNames.city(c.name)+" completed "+d.name+"! "+d.effect);
  if(k==="wLyre"){
   for(const u of army(c.f))if(u.type==="builder")u.uses++;
   unit(c.f,freeTile,"builder")
  }
  if(k==="wOrbit"){
   const learned=RESEARCH.grantRandom(c.f,2);
   if(!c.f&&learned.length)note(d.name+": learned "+learned.join(", "))
  }
  for(const rival of G.cities){if(rival.q===k)lose(rival,k);if(rival.invested?.[k]){rival.work+=Math.floor(rival.invested[k]/2);delete rival.invested[k]}}
  return true
 }
 const gardenCity=c=>built(c).some(w=>w.k==="wWeir")||!!(preview?.c===c&&preview.k==="wWeir");
 const garden=f=>owner("wWeir")?.f===f||!!(preview?.k==="wWeir"&&preview.c.f===f);
 const builderBoost=f=>Number(owner("wLyre")?.f===f);
 const navalBoost=f=>Number(owner("wQuay")?.f===f);
 function bonus(c,a,ds=c.ds){
  const list=preview?.c===c?[...built(c),preview]:built(c);
  for(const w of list){
   if(w.k==="wQuay")a.gold+=3;
   if(w.k==="wOrbit")a.sci=Math.round(a.sci*1.2);
   if(w.k==="wLyre")a.culture+=2
  }
  return a
 }
 function delta(c,k,i){
  const before=income(c),prev=preview;
  try{
   preview={c,k,i};const after=income(c);
   return Object.fromEntries(Object.keys(YIELDS).map(v=>[v,after[v]-before[v]]))
  }finally{preview=prev}
 }
 // AI 不另开产能或绕过地形、前置科技。终局冲刺和防卫由主队列优先处理。
 function ai(c){
  if(!c||!c.f||c.q!=="trade"||G.end||G.turn<6||c.pop<2||G.cities.some(v=>v.f===c.f&&is(v.q)))return false;
  if(points(c.f)>=30||G.cities.some(v=>v.f===c.f&&SpaceFlight.is(v.q)))return false;
  const prefer=studyStyle(c.f)?["wOrbit","wLyre","wWeir","wQuay"]:["wWeir","wQuay","wLyre","wOrbit"];
  const choices=options(c);
  for(const k of prefer){
   const opt=choices.find(o=>o.id===k);
   if(!opt.sites.length)continue;
   const turns=Math.ceil((opt.cost-c.work)/Math.max(1,projectRate(c,k)));
   if(turns>9||G.turn+turns>MAX)continue;
   let tile=null,best=-Infinity;
   for(const i of opt.sites){
    const d=delta(c,k,i),v=d.prod*1.6+d.food*.5+d.sci+d.gold*.5+d.culture;
    if(v>best){best=v;tile=i}
   }
   if(tile!==null)return start(c,k,tile)
  }
  return false
 }
 // 独立检查传入快照，而非当前 G。成品可被夺取，不倒查新主人的时代和科技。
 function valid(s){
  try{
  if(!Array.isArray(s?.cities)||!Array.isArray(s.map)||!Array.isArray(s.ps))return false;
  const places=new Set(s.cities.map(c=>c.i)),wins=new Set(),races=new Set(),factions=new Set();
  for(const c of s.cities){
   if(!Array.isArray(c.ds)||!adj[c.i]||!Array.isArray(s.ps[c.f]?.tech)||!Array.isArray(c.b)||c.b.some(is))return false;
   if(c.wonders!==undefined&&(!Array.isArray(c.wonders)||c.wonders.length>ids.length))return false;
   for(const d of c.ds)places.add(d.i);
   for(const d of reserves(c))places.add(d.i);
   if(!is(c.q)&&c.site!==-1)places.add(c.site)
  }
  for(const c of s.cities){
   for(const w of built(c)){
    if(!w||!terrain(s,c,w.k,w.i,true)||places.has(w.i)||wins.has(w.k)||c.locks?.includes(w.i))return false;
    places.add(w.i);wins.add(w.k)
   }
   if(is(c.q)){
    const d=defs[c.q],p=s.ps[c.f],key=c.f+":"+c.q;
    if(!terrain(s,c,c.q,c.site,true)||places.has(c.site)||factions.has(key)||
     !p.tech.includes(d.tech)||p.culture<ERAS[d.stage][1])return false;
    places.add(c.site);races.add(c.q);factions.add(key)
   }
  }
  for(const k of races)if(wins.has(k))return false;
  return true
  }catch{return false}
 }
 function describe(i){
  const w=at(i);if(!w)return "";
  const d=defs[w.k];
  return '<b class="gold">◆ '+d.name+'</b> · '+Intel.territory(w.c)+
    (w.building?' · Building '+w.c.work+' / '+d.cost:' · Complete')+
    '<br><small>'+d.effect+(w.building?" (on completion)":" Replaces the original tile yields.")+'</small>'
 }
 function panel(c){
  let out=built(c).length?'<div class="dim"><b class="gold">Wonder</b> '+built(c).map(w=>defs[w.k].name).join(", ")+'</div>':"";
  if(!c.f&&!G.end){
   const n=options(c).filter(o=>o.sites.length).length;
   out+=button("wonder:"+c.i,"◆ World Wonders · "+(is(c.q)?"Building":n?n+" available":"Requirements")+" ›","")
  }
  return out
 }
 function catalog(c){
  const cards=options(c).filter(o=>productionUnlocked(c,o.id)).map(o=>{
   const cost=o.cost+" Production",state=o.why||o.sites.length+" sites";
   return button("wonder:"+c.i+":"+o.id,
    '<b class="gold">◆ '+o.name+'</b><small>'+cost+" · "+ERAS[o.stage][0]+'<br>'+TECH[o.tech][0]+' · '+o.pop+' Population</small>'+
    '<span>'+o.effect+'</span><small>'+o.site+'</small><small class="mint">'+state+'</small>'+
    (o.rivals?'<small class="pink">'+o.rivals+' rivals competing</small>':''),"choice"+(c.q===o.id?" focus":""),!o.sites.length)
  }).join("");
  show(HexNames.city(c.name)+" · World Wonders",'<div class="stack"><p>Each Wonder is unique and worth 15 points. The first city to finish claims the tile permanently. Other cities stop work and recover half their Production, rounded down.</p>'+
   '<div class="grid">'+(cards||'<small>No World Wonders unlocked here yet.</small>')+'</div>'+button("atlas:guide","Build guide","small")+'<small>Build within three tiles of this City Center, not on resources, improvements, districts or villages. Wonders do not use a district slot, cannot be rushed with Gold and transfer with the city.</small></div>')
 }
 function choose(c,k){
  const o=options(c).find(v=>v.id===k);
  if(!o?.sites.length)return catalog(c);
  const rate=projectRate(c,k),turns=Math.max(1,Math.ceil((o.cost-projectWork(c,k))/Math.max(1,rate)));
  show(o.name+" · Choose site",'<div class="stack"><div class="box"><b class="gold">'+o.site+'</b><br>'+o.effect+
   '<br><small>'+HexNames.city(c.name)+' · '+o.cost+' Production, about '+turns+' turns'+(o.rivals?' · '+o.rivals+' rivals building':'')+'</small></div>'+
   '<p>The new Wonder replaces the original tile yields. This preview shows only this city’s net change under current policies.</p>'+
   o.sites.map(i=>button("wonder:"+c.i+":"+k+":"+i,'<b>'+siteLabel(i)+'</b><small>'+deltaText(delta(c,k,i))+'</small>',"choice left")).join("")+
   button("wonder:"+c.i,"Back to Wonders")+'</div>')
 }
 function confirm(c,k,i){
  if(!legal(c,k,i))return catalog(c);
  const d=defs[k];
  show(d.name+" · "+siteLabel(i),'<div class="stack"><div class="box">'+d.effect+
   '<div class="impact">'+deltaText(delta(c,k,i))+'</div><small>Net change under current policies</small></div>'+
   '<p>Replaces '+CIV.name(c.f,c.q)+'. Stored for this Wonder: '+projectWork(c,k)+' Production. Cannot move once built. If another civilization wins the race, only half your investment is recovered.</p>'+
   '<div class="row grow">'+button("wonder:"+c.i+":"+k,"Compare sites")+
   button("wBuild:"+c.i+":"+k+":"+i,"Build here","hot")+'</div></div>')
 }
 function act(action){
  if(typeof action!=="string"||(!action.startsWith("wonder:")&&!action.startsWith("wBuild:")))return false;
  const [op,n,k,loc]=action.split(":"),c=city(+n);
  if(!c||c.f||G.end)return true;
  if(op==="wBuild"){
   if(!start(c,k,+loc)){catalog(c);return true}
   modal.close();flip(c.i,false);toast(HexNames.city(c.name)+" · "+defs[k].name+" started")
  }else if(!k)catalog(c);
  else if(loc===undefined)choose(c,k);
  else confirm(c,k,+loc);
  return true
 }
 // 城市图钉使用同一坐标和光源。施工保留轮廓，竣工改为本邦色基座。
 function draw(g,i){
  const w=at(i);if(!w)return false;
  const ink="#253d4f",blue="#163960",linen="#ffebb1",gold="#e8ad35",light="#fffce9",red="#da5840",jade="#33c5a5";
  function path(a){g.beginPath();g.moveTo(a[0],a[1]);for(let j=2;j<a.length;j+=2)g.lineTo(a[j],a[j+1])}
  function poly(color,...a){path(a);g.closePath();g.fillStyle=color;g.fill()}
  function line(color,width,...a){path(a);g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  function oval(color,x,y,rx,ry){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill()}
  function deck(y,r,h,cl){
   const h2=r*.36;poly("#946e48",-r,y,0,y+h2,r,y,r,y+h,0,y+h+h2,-r,y+h);
   poly("#cfac70",-r,y,0,y+h2,0,y+h2+h,-r,y+h);
   poly(cl,-r,y,0,y-h2,r,y,0,y+h2);line(light,1,-r,y,0,y+h2)
  }
  g.save();g.lineJoin=g.lineCap="round";
  oval("#18334166",3,15,33,10);
  deck(5,31,5,Intel.met(w.c.f)?FA[w.c.f].color:"#8a7651");deck(2,27,4,linen);
  if(w.building)g.globalAlpha*=.56;
  if(w.k==="wWeir"){
   for(let j=0;j<3;j++){
    const y=-j*7,r=24-j*5;
    deck(y,r,4,jade);
    line(light,1.4,-r+4,y,0,y+r*.36-1,r-4,y)
   }
   poly("#8af2df",-4,-9,4,-9,7,9,0,12,-7,9);line(light,1.7,-2,-9,-3,8);
   line(ink,2,0,-15,0,-29);poly(red,0,-29,12,-25,0,-22)
  }else if(w.k==="wQuay"){
   oval(blue,0,0,23,7);poly(linen,-12,2,12,2,7,-24,-7,-24);
   poly("#ae7941",1,2,12,2,7,-24,1,-24);line(gold,3,-10,-24,10,-24);
   poly(light,-5,-26,5,-26,4,-34,-4,-34);poly(red,-8,-34,0,-41,8,-34);
   line(gold,1.5,-17,-29,-8,-30);line(gold,1.5,17,-29,8,-30)
  }else if(w.k==="wOrbit"){
   for(let x of [-14,14,0]){
    const y=x?-16:-29;poly(linen,x-6,4,x+6,4,x+6,y,x-6,y);
    poly(blue,x-8,y,x,y-10,x+8,y);line(ink,3,x,1,x,y+5);
    line(gold,2,x-6,y+3,x+6,y+3)
   }
  }else{
   poly("#f1bf6c",-25,2,0,-30,25,2,2,11);poly("#996339",0,-30,25,2,2,11);
   poly(light,-5,-23,0,-30,5,-23,1,-21)
  }
  if(w.building){
   g.globalAlpha=1;
   for(const x of [-18,18])line("#714825",3,x,7,x,-20);
   line(ink,3,-22,-12,22,-12);line(linen,1.5,-18,6,18,-12,18,6,-18,-12)
  }
  if(!G.units.some(u=>u.i===i)){
   g.fillStyle="#10272ced";g.fillRect(-43,17,86,17);
   g.textAlign="center";g.textBaseline="middle";g.fillStyle=linen;g.font="bold 12px sans-serif";
   g.fillText(w.building?"Building":defs[w.k].name,0,26,82)
  }
  g.restore();return true
 }
 return {defs,is,builderBoost,gardenCity,garden,navalBoost,occupied,at,options,legal,start,finish,bonus,points,valid,ai,panel,act,draw,describe,delta}
})();
