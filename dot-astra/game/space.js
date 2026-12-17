"use strict";
// The space-race checkpoints belong to the civilization, not a particular city.
// Spaceports are districts. Their projects are neither buildings nor buyable.
const SpaceFlight=(()=>{
 const sequence=["satelliteLaunch","moonLanding","marsColony","exoplanet"];
 const tech=["power","satellites","nanotech","smartMaterials"];
 const is=k=>sequence.includes(k);
 const distance=s=>s.speed==="quick"?25:50;
 const stage=p=>p.mission?.stage||0;
 const port=c=>c.ds.some(d=>d.k==="spaceport");
 function reason(c,k){
  const at=sequence.indexOf(k),n=stage(G.ps[c.f]);
  if(at<0)return null;
  if(n>at)return {kind:"complete",key:k,text:"本文明已完成"};
  if(at>n)return {kind:"project",key:sequence[at-1],text:"先完成「"+ITEMS[sequence[at-1]][0]+"」"};
  const peer=towns(c.f).find(t=>t!==c&&(t.q===k||t.queue.includes(k)));
  return peer?{kind:"project",key:k,text:"已在本国另一城市安排"}:null;
 }
 function launch(c){
  const p=G.ps[c.f],n=stage(p),k=c.q;
  if(sequence[n]!==k||!port(c)||!has(c.f,tech[n])||reason(c,k))return false;
  p.mission={stage:n+1,turn:G.turn,distance:0};
  // The satellite reveals the base map, not foreign units or hitherto unknown city names.
  if(k==="satelliteLaunch"&&!c.f)G.seen.fill(true);
  if(k==="moonLanding"){
   const amount=Math.round(10*total(c.f).sci);
   p.culture+=amount;p.cp+=amount;
   if(!c.f)note("登月成功，获得 "+amount+" 文化。");
  }
  if(k==="exoplanet"&&!c.f)note("飞船已出发。到达目标还需航行 "+distance(G)+" 光年。");
  return true
 }
 function check(s,m,f){
  if(m!==null){
   if(!m||!Number.isInteger(m.stage)||m.stage<1||m.stage>4||!Number.isInteger(m.turn)||m.turn<1||m.turn>s.turn||
     !Number.isInteger(m.distance)||m.distance<0||m.distance>distance(s)||m.distance>s.turn-m.turn||
     (m.stage<4&&m.distance!==0)||tech.slice(0,m.stage).some(k=>!s.ps[f].tech.includes(k)))return false;
   if(m.distance===distance(s)&&(s.end?.f!==f||s.end?.route!=="science"))return false;
  }
  if(s.end?.route==="science"&&s.end.f===f&&m?.distance!==distance(s))return false;
  let reserved=0;
  for(const c of s.cities)if(c.f===f){
    for(const k of [c.q,...c.queue])if(is(k)&&(!port(c)||k!==sequence[stage(s.ps[f])]||++reserved>1))return false;
    if(c.b.some(is))return false;
  }
  return true
 }
 function step(f){
  const m=G.ps[f].mission;
  if(G.end||m?.stage!==4||G.turn<=m.turn||!towns(f).length)return;
  // Called once per settled round, not once per city.
  m.distance=Math.min(distance(G),G.turn-m.turn);
  if(m.distance===distance(G))finish(f,"science");
  else if(!f&&(m.distance%5===0||m.distance>=distance(G)-3))note("系外行星探索：已航行 "+m.distance+" / "+distance(G)+" 光年。")
 }
 function ai(c){
  if(!has(c.f,"power"))return false;
  const n=stage(G.ps[c.f]);if(n>=sequence.length)return false;
  if(port(c))return switchTo(c,sequence[n]);
  if(towns(c.f).some(t=>port(t)||t.q==="spaceport"||t.queue.includes("spaceport")))return false;
  const candidates=territory(c).filter(i=>legalSite(c,"spaceport",i));
  return candidates.length?assignZone(c,"spaceport",candidates[0]):false
 }
 function label(p){
  const n=stage(p);return !n?"":n===4?"系外行星探索 · "+p.mission.distance+" / "+distance(G)+" 光年":"太空竞赛 · 已完成「"+ITEMS[sequence[n-1]][0]+"」";
 }
 return {is,reason,launch,check,step,ai,stage,sequence,port,label,distance}
})();

// Only supported systems contribute. There are no score awards for troops,
// remaining gold, stockpiles or accumulated culture.
function scoreParts(f,s=G){
 const cs=s.cities.filter(c=>c.f===f),p=s.ps[f],special=CIV.get(p.civ).key,sum=fn=>cs.reduce((r,c)=>r+fn(c),0);
 const sub=[p.civic.length*3,cs.length*5,sum(c=>c.ds.reduce((a,d)=>a+(special===d.k?4:2),0)),sum(c=>c.pop),0,0,
   p.tech.length*2,15*sum(c=>c.wonders?.length||0),Number(cs.length>0)+sum(c=>c.b.length+c.ds.reduce((n,d)=>n+(d.tier||0),0))];
 return [sub.reduce((r,x)=>r+x,0),...sub]
}
function scoreRank(a,b,s=G){
 const A=scoreParts(a,s),B=scoreParts(b,s);
 for(let i=0;i<A.length;i++)if(A[i]!==B[i])return B[i]-A[i];
 return 0
}
// Use the same predicates in the turn simulation and for imported end states.
function controlsCapitals(s,f){
 const owner=i=>s.cities.find(c=>c.i===i)?.f;
 return s.capitals[f]>=0&&owner(s.capitals[f])===f&&s.capitals.every((i,n)=>
   i<0?!s.units.some(u=>u.f===n&&u.type==="settler"):owner(i)===f)
}
function scoreWinner(s){
 const active=s.ps.map((p,f)=>f).filter(f=>s.cities.some(c=>c.f===f));
 return active.sort((a,b)=>scoreRank(a,b,s))[0]
}
function validResult(s){
 if(!s.end)return true;
 const {f,route}=s.end;
 if(route==="out")return f===-1&&!s.cities.some(c=>!c.f)&&!s.units.some(u=>!u.f&&u.type==="settler");
 if(f<0||!s.cities.some(c=>c.f===f))return false;
 if(route==="conquest")return controlsCapitals(s,f);
 if(route==="points")return s.turn===MAX&&scoreWinner(s)===f;
 return route==="science"&&s.ps[f].mission?.distance===SpaceFlight.distance(s)
}
function victoryRules(){
 const rows=[
  ["征服胜利","同时控制所有文明的原始首都，包括自己的原始首都。失去后重新夺回也算。"],
  ["科技胜利","完成「火箭研究」，建造宇航中心并发射地球卫星。再依次完成登月（卫星）、火星殖民（纳米技术）和系外行星探索（智能材料）。飞船抵达目标才算胜利。"+(epic()?"标准速度需航行 50 光年。":"当前速度需航行 25 光年，标准速度为 50 光年。")],
  ["分数胜利","第 "+MAX+" 回合结束仍无人获胜时，由仍在场的文明中总分最高者获胜。"],
  ["文化胜利","吸引的国际游客总数超过其他每一个文明的国内游客数。",true],
  ["宗教胜利","让自己创立的宗教在每个仍在场的文明中都成为主流，即超过半数城市信奉它。",true],
  ["外交胜利","通过世界议会等途径积累外交胜利点数，在回合开始时达到 20 点。",true]
 ];
 return '<div class="stack">'+rows.map(([title,text,off])=>'<section class="box"><div class="line"><b class="'+(off?"dim":"gold")+'">'+title+'</b>'+(off?'<small>本版未开放</small>':'')+'</div><p>'+text+'</p></section>').join("")+'</div>'
}
