// 侦察记录 · 只记录玩家实际看见过的事物，不把 G.seen 当作城市档案。
// 直接接触文明（队伍或市中心）、发现每一座城市、知道一块地形是三件不同的事。
const Intel=(()=>{
 const pending=new WeakMap();
 const live=i=>!!(G?.end||visible?.has(i));
 const seen=i=>!!(G?.end||G?.seen?.[i]);
 const met=f=>Number.isInteger(f)&&f>=0&&f<(G?.ps?.length||0)&&(f===0||!!G.end||!!G.intel?.contacts[f]);
 const civs=()=>nations.filter(met);
 const others=()=>opponents.filter(met);
 const missing=()=>opponents.length-others().length;
 const count=()=>missing()?'Unmet civilizations: '+missing():'All civilizations met';
 const snapshot=c=>({i:c.i,name:c.name,f:c.f,turn:G.turn,pop:c.pop,hp:c.hp,def:maxcity(c),capital:G.capitals.includes(c.i)});
 function init(s){
  s.intel={contacts:s.ps.map(()=>null),cities:{},sites:{}};
  pending.set(s,[]);
  return s
 }
 function valid(s){
  const b=s.intel,finite=(x,a,z)=>Number.isInteger(x)&&x>=a&&x<=z,
   place=x=>finite(x,0,s.map.length-1)&&s.seen[x],
   turn=x=>finite(x,1,s.turn),
   known=f=>finite(f,0,s.ps.length-1)&&(f===0||!!b.contacts[f]),
   table=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(i=>String(+i)===i&&place(+i));
  if(!b||!Array.isArray(b.contacts)||b.contacts.length!==s.ps.length||b.contacts[0]!==null||
   !b.contacts.every((m,f)=>m===null||f>0&&m&&turn(m.turn)&&(['unit','city'].includes(m.via)&&place(m.i))))return false;
  if(!table(b.cities)||!table(b.sites))return false;
  for(const [n,c] of Object.entries(b.cities)){
   if(!c||c.i!==+n||!known(c.f)||!turn(c.turn)||typeof c.capital!=='boolean'||!finite(c.pop,1,13)||!finite(c.def,1,100)||!finite(c.hp,1,c.def)||
      typeof c.name!=='string'||!/^[\u4e00-\u9fff0-9·]{1,18}$/.test(c.name))return false;
  }
  for(const [n,t] of Object.entries(b.sites)){
   if(!t||!turn(t.turn)||!['','ruin'].includes(t.s)||
      t.owner!==-1||!['',...Object.keys(IMP)].includes(t.imp))return false;
  }
  return true
 }
 function enqueue(f,i,via){
  const q=pending.get(G)||[];q.push({f,turn:G.turn,i,via});pending.set(G,q)
 }
 function consume(){const q=pending.get(G)||[];pending.set(G,[]);return q}
 function meet(f,i,via){
  if(met(f)||!live(i)||!f)return false;
  G.intel.contacts[f]={turn:G.turn,i,via};
  if(typeof RESEARCH!=='undefined')RESEARCH.event(0,'contact',f);
  note('First contact: '+getname(f)+' · '+FA[f].displayLeader+'. '+(via==='city'?'City discovered: '+HexNames.city(city(i).name)+'.':'Unit spotted. Diplomacy is now available.'));
  enqueue(f,i,via);return true
 }
 function recordCity(c){
  if(!c||G.end||!live(c.i))return;
  const b=G.intel,old=b.cities[c.i],newCiv=meet(c.f,c.i,'city');
  if(!met(c.f))return;
  b.cities[c.i]=snapshot(c);
  if(c.f&&!old&&!newCiv){
   note('City discovered: '+getname(c.f)+' · '+HexNames.city(c.name)+'.');enqueue(c.f,c.i,'discovery')
  }else if(c.f&&old&&old.f!==c.f&&old.f!==0&&!newCiv&&old.turn!==G.turn){
   note('Scout report: '+HexNames.city(c.name)+' is now controlled by '+getname(c.f)+'.')
  }
 }
 function observe(){
  if(!G.intel)init(G);
  if(G.end)return;
  for(const c of G.cities)if(live(c.i))recordCity(c);
  for(const u of G.units)if(u.f&&live(u.i))meet(u.f,u.i,'unit');
  const sites=G.intel.sites;
  for(const i of visible){
   const t=G.map[i];
   if(t.s||t.imp)sites[i]={turn:G.turn,s:t.s,owner:t.owner<0?-1:met(t.owner)?t.owner:-2,imp:t.imp};
   else if(sites[i])delete sites[i]
  }
 }
 function fetchCity(i){
  const c=live(i)&&city(i);
  return c?snapshot(c):G.intel?.cities[i]
 }
 function label(i){return HexNames.city(fetchCity(i)?.name)||'Uncharted city'}
 function knownTowns(f){return G.end?towns(f).map(snapshot):Object.values(G.intel?.cities||{}).filter(c=>c.f===f)}
 // Improvements specific to a discovery must not tell another player that a
 // deposit exists. Normal mines and farms can be seen on ordinary land too.
 function improvement(i,imp=G.map[i]?.imp){
  if(!seen(i)||!imp)return "";
  if((imp==="oilWell"||imp==="offshore"||imp==="offshoreRig"||imp==="pasture"||(imp==="mine"&&G.map[i]?.type!=="hill"))&&
     typeof Resource14!=="undefined"&&!Resource14.visible(i,0))return "";
  return imp
 }
 function site(i){
  if(!seen(i))return;
  const t=G.map[i],obj=live(i)?{turn:G.turn,s:t.s,imp:t.imp,owner:t.owner<0?-1:met(t.owner)?t.owner:-2}:G.intel?.sites[i];
  if(!obj)return;
  const imp=improvement(i,obj.imp);
  if(!imp&&!obj.s&&!live(i))return;
  return obj.imp===imp?obj:{...obj,imp}
 }
 function canReportYield(i){
  if(!live(i))return false;
  const c=holding(i);return !c||met(c.f)
 }
 function territory(c){
  if(!c)return '';
  return !c.f||G.end?HexNames.city(c.name):live(c.i)?getname(c.f)+' · '+HexNames.city(c.name):met(c.f)?getname(c.f)+' territory':'Unidentified territory'
 }
 function summary(f){
  if(!met(f))return '';
  const m=G.intel.contacts[f],list=knownTowns(f);
  const detail=!f?'Your empire':G.end?'World revealed':'Turn '+m.turn+(m.via==='unit'?': unit spotted':': city discovered');
  return '<div class="intel-summary"><small>'+detail+' · Known cities: '+list.length+'</small>'+
    (list.length?'<div class="row wrap">'+list.map(c=>button('town:'+c.i,(c.capital?'◇ ':'')+HexNames.city(c.name)+' · '+(live(c.i)?'In sight':'Seen on turn '+c.turn),'small')).join('')+'</div>':
    '<div class="intel-empty"><small>No City Centers in sight yet. Scout along the border.</small></div>')+'</div>'
 }
 // 已接触文明的公开研究与竞争进展。私人城情必须逐城侦察，严禁按真实总数反推。
 function report(f){
  if(!met(f)||!f||G.end)return "";
  const a=FA[f],p=G.ps[f],r=rel(0,f);
  return '<div class="box stack"><div class="line">'+button('nation:'+f,portrait(f)+a.name+' · '+a.displayLeader,'small v4leader')+
  '<b>'+relationName[r.state]+'</b></div><small>'+ERAS[era(f)][0]+' · Techs '+p.tech.length+' / '+keys(TECH).length+
  ' · Civics '+p.civic.length+' / '+keys(RESEARCH.civic).length+' · Culture '+p.culture+'</small>'+
  summary(f)+'</div>'
 }
 function blank(){
  return '<div class="box intel-empty"><b class="gold">'+count()+'</b><p>Move close to another civilization’s unit or City Center to make contact. Borders do not reveal identities. Meeting a unit does not reveal its cities.</p></div>'
 }
 function memory(i){
  const c=fetchCity(i);
  if(!c||live(i))return '';
  return '<div class="line"><span class="eyebrow">Last seen · Turn '+c.turn+'</span>'+button('h7Close','×','h7Tiny')+'</div>'+
   '<h2>'+HexNames.city(c.name)+'</h2><b class="gold">'+getname(c.f)+(c.capital?' · Original capital':'')+'</b>'+
   '<div class="box"><div class="line"><span>Population '+c.pop+'</span><span>Defenses '+c.hp+' / '+c.def+'</span></div></div>'+
   '<p class="dim">Out of sight. Move closer to confirm who controls this city, its population, defenses and garrison.</p>'+button('diplomacy','Diplomacy','small')
 }
 return {met,canReportYield,civs,others,count,missing,init,valid,observe,recordCity,consume,city:fetchCity,label,visible:live,site,improvement,territory,knownTowns,summary,report,blank,memory}
})();
