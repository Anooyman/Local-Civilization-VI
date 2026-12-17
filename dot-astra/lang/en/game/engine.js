"use strict";
// 离线版《文明 VI》 | 原创离线 4X 规则。坐标采用 odd-r 偏移；模拟与视图独立。
// crystal 是地理生成器沿用的内部编号，地块本身是不能穿越的山脉。
const LAND={sea:["Ocean",1,0,0],grass:["Grassland",2,0,0],forest:["Woods",1,1,0],sand:["Desert",0,0,0],hill:["Hills",1,2,0],crystal:["Mountain",0,0,0]};
const featureLabel=t=>({rainforest:"Rainforest",reef:"Reef",geothermal:"Geothermal Fissure"})[t?.feature]||(t?.seaResource==="fish"?"Fish":t?.stone?"Stone":t?.floodplain?"Floodplains":null);
const terrainLabel=t=>featureLabel(t)||LAND[t.type][0];
const TECH={};
const ITEMS={
 settler:["Settler",22,null,"Found a city on open land at least 3 tiles from existing cities. Founding costs 2 movement points. Training requires at least 2 population and consumes 1 on completion.",2,1,7],
 scout:["Scout",16,null,"Long sight range. Woods and hills do not slow this unit.",3,4,10],
 guard:["Warrior",22,null,"A versatile defender and melee attacker.",2,6,14],
 heavy:["Swordsman",35,"iron","Durable frontline unit. +2 damage against cities.",2,8,18],
 farm:["Monument",15,null,"+2 Culture in this city. Loyalty is not simulated."],
 shop:["Workshop",35,"apprenticeship","Industrial Zone · +3 Production."],
 school:["Library",36,"lens","Campus · +2 Science."],
 market:["Market",18,"currency","Commercial Hub · +2 Gold, unaffected by adjacency multipliers. Adds 1 Trade Route, shared with a Lighthouse in this city."],
 wall:["Ancient Walls",25,"bastion","+10 maximum city defense, +2 counterattack. Restores 10 defense on completion."],
 observ:["Water Mill",26,"wheel","River cities only. +1 Food and +1 Production."],
 satelliteLaunch:["Launch Earth Satellite",90,"power","Reveals all terrain. Sight is still required to discover cities and units."],
 moonLanding:["Launch Moon Landing",120,"satellites","Gain Culture equal to 10 times your Science per turn."],
 marsColony:["Launch Mars Colony",150,"nanotech","Establish a base on Mars in preparation for the Exoplanet Expedition."],
 exoplanet:["Exoplanet Expedition",180,"smartMaterials","Launch a spacecraft that travels 1 light-year per turn. Win when it arrives."],
 trade:["Choose Production",0,null,"No production selected."]
};
const ROUTES={science:"Science Victory",conquest:"Domination Victory",points:"Score Victory",out:"Eliminated"};
const pos=(x,y)=>x+y*W, X=i=>i%W, Y=i=>Math.floor(i/W);
const keys=Object.keys, getname=f=>FA[f].name;
const vec=i=>[X(i)-Math.floor(Y(i)/2),Y(i)];
function dist(a,b){let [x,y]=vec(a),[v,w]=vec(b);return Math.max(Math.abs(x-v),Math.abs(y-w),Math.abs(x+y-v-w))}
let neighboursMemo=new Map();
function near(i,d){
 const k=i*32+d;
 if(!neighboursMemo.has(k)){
   const a=[];
   for(let y=Math.max(0,Y(i)-d);y<=Math.min(H-1,Y(i)+d);y++)for(let x=Math.max(0,X(i)-d);x<=Math.min(W-1,X(i)+d);x++){
     const j=pos(x,y);if(dist(i,j)<=d)a.push(j)
   }
   neighboursMemo.set(k,a)
 }
 return neighboursMemo.get(k)
}
const city=i=>G.cities.find(c=>c.i===i),at=i=>G.units.find(u=>u.i===i),towns=f=>G.cities.filter(c=>c.f===f),army=f=>G.units.filter(u=>u.f===f);
const has=(f,t)=>G.ps[f].tech.includes(t),done=(c,b)=>c.b.includes(b),bad=(f,i)=>(at(i)&&at(i).f!==f)||(city(i)&&city(i).f!==f);
const skill=(f)=>!f?1:[.78,1,1.18][G.mode], speed=u=>CIV.speed(u)+ITEMS[u.type][4]+(navy(u)?Wonders.navalBoost(u.f)+Number(!!u.grade):0);
const maxhp=u=>ITEMS[u.type][6]+2*Number(!!u.grade), power=u=>Number(!!u.grade)+CIV.power(u)+Policy.power(u)+ITEMS[u.type][5], maxcity=c=>14+c.pop*2+10*done(c,"wall");
function note(msg){G.log.unshift({turn:G.turn,msg});G.log.length=Math.min(65,G.log.length)}
let G,visible;
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function unit(f,i,type,fresh=true){
 const u={f,i,type,uses:type==="builder"?3+Policy.extraCharges(f)+Number(G.ps[f].civ==="china")+Wonders.builderBoost(f):0,id:G.next++,hp:ITEMS[type][6],mp:0};
 if(fresh)u.mp=speed(u);G.units.push(u);return u
}
function found(f,i,home=false){
 const first=beforeCapital(f);if(first){G.capitals[f]=i;cap[f]=i}
 let p=G.ps[f],n=p.n++;
 const c={f,i,name:HexNames.raw(FA[f].id,n),pop:home?2:1,ds:[],site:-1,wonders:[],land:[],locks:[],focus:"auto",radius:0,queue:[],qsites:{},landCulture:0,landSteps:0,zoneRecord:0,food:0,b:[],q:home?"guard":"trade",work:0};
 c.hp=maxcity(c);G.cities.push(c);gatherLand(c);CIV.found(c,home||first);
 if(!home&&!f)note(first?"Capital founded: "+HexNames.city(c.name)+". Choose research and production.":"City founded: "+HexNames.city(c.name)+". Choose production.");
 return c
}
function vision(){
 visible=new Set();
 for(let c of towns(0))near(c.i,3).forEach(i=>visible.add(i));
 for(let u of army(0))near(u.i,(u.type==="scout"?3:2)+CIV.sight(u)).forEach(i=>visible.add(i));
 for(let i of visible)G.seen[i]=true;
 Intel.observe()
}
function earns(i,f=0){
 const tile=G.map[i],t=tile.type;
 const v=t==="sea"?[1+Number(tile.feature==="reef"),0,0,Number(shallowAt(i))]:
   tile.feature==="geothermal"?[2,0,1,0]:tile.feature==="rainforest"?[2,1,0,0]:
   [...LAND[t].slice(1),0];
 // Resource yield is a tile modifier, not a stockpile. Never use raw deposits here.
 const bonus=Resource14.defs[Resource14.known(i,f)]?.yield;
 if(bonus)bonus.forEach((x,j)=>{if(x)v[j]=(v[j]||0)+x});
 for(let j=0;j<v.length;j++)v[j]??=0;
 return v
}
const income=(c,ds=c.ds,pol=G.ps[c.f].pol)=>cityIncome(c,ds,pol);
const need=c=>Math.ceil((9+c.pop*5)*(epic()?1.25:1));
const available=(f,t)=>typeof RESEARCH==="undefined"?!!TECH[t]&&!has(f,t)&&TECH[t][2].every(k=>has(f,k)):RESEARCH.available(f,"tech",t);
function buildBlock(c,q,{current=false}={}){
 if(!c||!Object.hasOwn(ITEMS,q))return {text:"Invalid project",kind:"city",key:""};
 if(q==="trade")return null;
 if(q==="settler"&&c.pop<2)return {kind:"population",key:q,text:"Needs at least 2 population; spends 1 only on completion."};
 if(q==="observ"&&!G.map[c.i].river)return {text:"City Center must be on a river",kind:"terrain",key:"river"};
 if(done(c,q))return {text:"Already built here",kind:"city",key:""};
 if(q==="galley"&&!adj[c.i].some(i=>G.map[i].type==="sea"))return {text:"Requires a coastal city",kind:"city",key:""};
 if(typeof RESEARCH!=="undefined"){
   const pending=RESEARCH.requirements(c,q,{current});
   const permit=false;
   const gate=pending.find(e=>!permit||!["building","district"].includes(e.kind));if(gate)return gate;
 }else if(ITEMS[q][2]&&!has(c.f,ITEMS[q][2]))return {text:"Requires technology: "+TECH[ITEMS[q][2]][0],kind:"tech",key:ITEMS[q][2]};
 if(!upReady(c,q)){
   const d=upgrades[q],base=d.level===2?"up"+d.k+"1":d.k;
   return {text:"Build first in this city: "+CIV.name(c.f,base),kind:"build",key:base};
 }
 return null;
}
// 已投入产能属于原项目。只有合法完成的少量溢出可用于下一个项目。
const projectWork=(c,q)=>c.q===q?c.work:(c.q==="trade"?c.work:0)+(c.invested?.[q]||0);
function changeProduction(c,q){
 if(c.q===q)return;
 const prior=c.q,carry=prior==="trade"?c.work:0;
 if(prior!=="trade"&&c.work>0)(c.invested??={})[prior]=c.work;
 if(q==="trade")c.work=carry;
 else{
  c.work=carry+(c.invested?.[q]||0);
  if(c.invested)delete c.invested[q];
 }
 c.q=q;
}
const buildable=(c,q)=>!buildBlock(c,q);
// Production lists only. Site, population and resource constraints are temporary;
// let the player see why an unlocked project cannot start. Never filter the queue.
function productionUnlocked(c,q){
 if(!c||!Object.hasOwn(ITEMS,q)||q==="trade")return false;
 if(typeof RESEARCH==="undefined")return !ITEMS[q][2]||has(c.f,ITEMS[q][2]);
 const blocked=RESEARCH.requirements(c,q,{preview:true});
 if(blocked.some(b=>["invalid","tech","civic","district","building","era","complete"].includes(b.kind)
                    ||b.kind==="project"&&b.key!==q
                    ||b.kind==="city"&&b.key&&Buildings12.hasBuilding(c,b.key)))return false;
 if(q==="wQuay"&&!Buildings12.hasBuilding(c,"upharbor1"))return false;
 if(q==="wOrbit"&&!Buildings12.hasBuilding(c,"upcollege1"))return false;
 return true
}
const researchEvent=(f,t,k)=>{if(typeof RESEARCH!=="undefined"){if(["victory","delivery","contact"].includes(t))RESEARCH.event(f,t,k);else RESEARCH.survey(f,t==="move")}};

function settlementWhy(i,f=0){
 const t=G.map[i];if(!t||t.type==="sea")return "Cities require land";
 if(t.type==="crystal"||t.feature==="geothermal")return "Cannot settle on mountains or geothermal fissures";
 if(holding(i))return "Territory: "+Intel.territory(holding(i));
 if(Wonders.at(i))return "A World Wonder occupies this tile";
 if(Resource14.known(i,f))return "Cannot settle on a resource";
 if(t.s)return "Visit the Tribal Village first";
 if(G.cities.some(c=>dist(c.i,i)<3))return "Must be at least 3 tiles from other cities";
 return "";
}
const legal=(i,f=0)=>!settlementWhy(i,f);
// 预览仅看本格和已知的城市，抵达时再作实际建城检查。
function settlementCandidate(i){
 if(!Intel.visible(i))return false;
 const t=G.map[i];
 return t&&t.type!=="sea"&&t.type!=="crystal"&&t.feature!=="geothermal"&&!holding(i)&&!Wonders.at(i)&&!Resource14.known(i,0)&&!t.s&&
  !Object.values(G.intel.cities).some(c=>dist(c.i,i)<3)
}
function settlementSummary(i){
 const t=G.map[i],coast=adj[i].some(j=>G.map[j].type==="sea"&&G.map[j].claim===-1&&!G.map[j].s);
 const base=G.ps[0].civ==="maya"?2:t.river?5:coast?3:2;
 const [food,prod]=earns(i);
 return (t.river?"Riverside":coast?"Coastal":"Inland")+" · Starting Housing "+base+" · Tile "+food+" Food / "+prod+" Production";
}
const SETTLE_MP=2;
function canSettle(u){
 return !!u&&u.type==="settler"&&u.mp>=SETTLE_MP&&G&&!G.end&&G.units.includes(u)&&legal(u.i,u.f)
}
function settle(u){
 if(!canSettle(u))return false;
 u.mp-=SETTLE_MP;
 G.units.splice(G.units.indexOf(u),1);found(u.f,u.i);researchEvent(u.f,"settle");if(!u.f)vision();return true
}
function place(c,q=c.q){
 const sea=q==="galley";
 return [c.i,...adj[c.i]].find(i=>(G.map[i].type==="sea")===sea&&G.map[i].type!=="crystal"&&!at(i)&&!bad(c.f,i)&&(!G.map[i].s||c.i===i))
}
function total(f,pol=G.ps[f].pol){
 let a={sci:0,prod:0,food:0,...fiscal(f,pol)};for(let c of towns(f)){let t=income(c,c.ds,pol);a.culture+=t.culture;a.prod+=t.prod+extraProd(c.q,pol,t.prod,c)+extraNational(c,c.q);a.food+=t.food;a.sci+=t.sci;a.gold+=t.gold;a.faith+=t.faith}
 return a
}
function finish(f,route){if(G.end)return;G.end={f,route};note((f<0?"You":getname(f))+" · "+ROUTES[route])}
function score(f){return scoreParts(f)[0]}
function alive(){
 for(let f of nations)if(!towns(f).length&&!(beforeCapital(f)&&army(f).some(u=>u.type==="settler"))){
   G.units=G.units.filter(u=>u.f!==f);

 }
 // Empty starting positions are not capitals. Never award a win merely for surviving.
 const sole=nations.findIndex(f=>controlsCapitals(G,f));
 if(sole!==-1)finish(sole,"conquest");
 else if(!towns(0).length&&!(beforeCapital(0)&&army(0).some(u=>u.type==="settler")))finish(-1,"out")
}
function acquire(u,i){
 u.i=i;
 const t=G.map[i],f=u.f,c=city(i);
 if(c&&c.f!==f){
   const prev=c.f,report=Intel.visible(i)||!prev||!f;c.f=f;c.tradeFocus=false;c.hp=Math.ceil(maxcity(c)/2);c.q="trade";c.site=-1;c.work=0;delete c.invested;c.queue=[];c.qsites={};
   // 市政广场属于原政权，不随城市转让。商路容量由现任领主逐城重算。
   c.ds=c.ds.filter(d=>d.k!=="plaza");DEAL.capture(c,prev);
   if(report){Intel.recordCity(c);if(Intel.met(f)&&Intel.met(prev))note(getname(f)+" captured "+HexNames.city(c.name)+" from "+getname(prev)+".")}alive()
 }
 if(t.s==="ruin")claimVillage(u,i);
}
const VILLAGE_RELIC_FAITH=4;
function claimVillage(u,i){
 const t=G.map[i],f=u.f,p=G.ps[f];
 if(t?.s!=="ruin"||G.end)return false;
 t.s=""; // Claim before awarding; all manual moves, queued marches and AI share this path.
 const rand=rng((G.seed^Math.imul(i+1,0x9e3779b9)^0x4c3c7389)>>>0);
 const boost=typeof RESEARCH==="undefined"?null:RESEARCH;
 const tech=boost?.villageOptions(f,"tech")||[],civic=boost?.villageOptions(f,"civic")||[];
 const palace=city(G.capitals[f]);
 const options=[["gold",42],...(tech.length?[["tech",24]]:[]),...(civic.length?[["civic",20]]:[]),...(palace?.f===f&&!palace.villageRelic?[["relic",14]]:[])];
 let draw=rand()*options.reduce((n,[,w])=>n+w,0);
 const [kind]=options.find(([,w])=>(draw-=w)<0);
 let line="";
 if(kind==="relic"){
   palace.villageRelic=true;
   line="Relic stored in the Palace at "+(globalThis.HexNames?.city?.(palace.name)??palace.name)+" · +"+VILLAGE_RELIC_FAITH+" Faith per turn";
 }else if(kind==="tech"||kind==="civic"){
   const list=kind==="tech"?tech:civic,id=list[Math.floor(rand()*list.length)];
   const reward=boost.villageBoost(f,kind,id);
   line=(kind==="tech"?"Eureka":"Inspiration")+" · "+reward.name+" (save "+reward.saved+" "+(kind==="tech"?"Science":"Culture")+")";
 }else{
   const gain=[25,40,60][Math.floor(rand()*3)];
   p.gold+=gain;line="+"+gain+" Gold"
 }
 if(!f)note("Tribal Village gift ("+(X(i)+1)+" / "+(Y(i)+1)+"): "+line+".");
 return kind
}
function damage(u,i){
 if(typeof Tactics!=="undefined")return Tactics.report(u,i);
 const v=at(i),c=city(i),rnd=firingRange(u)>1,a=power(u)+matchups(u,v,i);
 const cover=Number(["forest","hill"].includes(G.map[i].type));
 const d=v?power(v)+matchups(v,u,i,true)+cover+(c?2:0):5+2*done(c,"wall");
 if(rnd){
   const siege=u.type==="siege",town=!!c&&!v;
   const hit=Math.max(2,Math.round(a+2-d*.48-cover)+(town?(siege?6:-2):0));
   const replied=v&&!civilian(v)&&!inBoat(v)&&firingRange(v)>1&&dist(u.i,i)<=firingRange(v);
   return {hit,loss:replied?Math.max(1,Math.round(d*.34-a*.12)):0,ranged:true};
 }
 return {hit:Math.max(2,Math.round(a+2-d*.45))+(!v&&u.type==="heavy"?2:0),loss:v&&civilian(v)?0:Math.max(1,Math.round(d*.82-a*.2)),ranged:false};
}
function combat(u,i){
 if(!canAttack(u,i))return false;
 const from=u.i,v=at(i),c=city(i),target=v||c,observedCombat=!u.f||!target.f,{hit,loss,ranged,defenderAfter,attackerAfter}=damage(u,i),targetUnit=v&&{...v},before=visible;
 const shownHit=Number.isFinite(defenderAfter)?target.hp-defenderAfter:Math.min(target.hp,hit),shownLoss=Number.isFinite(attackerAfter)?u.hp-attackerAfter:Math.min(u.hp,loss);
 if(typeof Tactics!=="undefined")Tactics.drop(u);
 target.hp-=hit;u.mp=0;u.hp-=loss;
 const dead=u.hp<=0,lethal=target.hp<=0&&!!v;
 if(observedCombat){
   let msg=getname(u.f)+" "+unitName(u)+" → "+(v?getname(v.f)+" "+unitName(v):HexNames.city(c.name))+": damage dealt "+shownHit+", counterattack "+shownLoss;
   if(lethal)msg+=", defender defeated";if(dead)msg+=", attacker defeated";note(msg+".")
 }
 researchEvent(u.f,"attack",u.type);if(lethal)researchEvent(u.f,"victory",u.grade?"grade:"+u.type:u.type);
 if(lethal)G.units.splice(G.units.indexOf(v),1);
 else if(v&&typeof Tactics!=="undefined")Tactics.interrupted?.(v);
 if(dead)G.units.splice(G.units.indexOf(u),1);
 if(target.hp<=0&&(!v||!c)){
   if(!dead&&!ranged&&canNavigate(u,i))acquire(u,i);
   else if(c)c.hp=1; // Ranged attacks cannot capture cities
 }
 if(typeof chartMotion==="function")chartMotion({kind:"attack",unit:{...u},from,to:i,landing:u.i,dead,lethal,targetUnit,ranged,hitKind:u.type==="siege"?"siege":navy(u)?"naval":ranged?"ranged":"melee",visible:before});
 if(lethal&&v.type==="settler"&&beforeCapital(v.f))alive();
 // 我方队伍消失或失城时，当场收回视野，不能把后续行动记在已经丢失的视野里。
 if(observedCombat)vision();
 return true
}
function cost(u,j,from=u.i){
 if(typeof Tactics!=="undefined")return Tactics.terrainCost(u,j,from);
 if(G.map[j].type==="sea")return navy(u)?1:CIV.canSea(u)?CIV.cost(u,j,2):2;
 return CIV.cost(u,j,u.type!=="scout"&&["hill","forest"].includes(G.map[j].type)?2:1)
}
// 路网使用整数代价。不可穿越其他单位，避免地图预览泄露雾中信息。
function flood(u,limit=u.mp){
 if(typeof Tactics!=="undefined")return Tactics.flood(u,limit);
 let costs=Array(SZ).fill(Infinity),prev=[],open=[u.i];costs[u.i]=0;
 const occupied=new Set(G.units.map(v=>v.i)),enemy=new Set(G.cities.filter(c=>c.f!==u.f).map(c=>c.i)),permission=new Int8Array(SZ);
 const check=j=>{
   if(!permission[j])permission[j]=(!u.f&&!visible.has(j)||!canNavigate(u,j)||
     occupied.has(j)||enemy.has(j)||blocked(u.f,j)||territoryBlock(u.f,j)&&!tradeAccess(u,holding(j)?.f))?-1:1;
   return permission[j]===1
 };
 for(let h=0;h<open.length;h++){
   let i=open[h];for(let j of adj[i]){
     if(!check(j))continue;
     let n=costs[i]+cost(u,j,i);
     if(n<=limit&&n<costs[j]){costs[j]=n;prev[j]=i;open.push(j)}
   }
 }
 return {costs,prev}
}
function move(u,i,path=flood(u)){
 if(typeof Tactics!=="undefined")return Tactics.commit(u,i,path);
 if(!u.mp||u.i===i||!Number.isFinite(path.costs[i])||path.costs[i]>u.mp)return;
 const from=u.i,before=visible;let steps=[];for(let j=i;j!==u.i;j=path.prev[j])steps.unshift(j);
 for(let j of steps){u.mp-=cost(u,j,u.i);acquire(u,j)}
 if(!u.f)researchEvent(0,"move");
 if(typeof chartMotion==="function")chartMotion({kind:"move",unit:{...u},from,to:u.i,path:[from,...steps],visible:before});
 if(!u.f)vision()
}
function restore(u){if(typeof Tactics!=="undefined")Tactics.drop(u);u.hp=Math.min(maxhp(u),u.hp+(city(u.i)?5:3));u.mp=0}
function spawn(c){
 if(Wonders.is(c.q)){const result=Wonders.finish(c);if(result)researchEvent(c.f,"wonder");for(let n of G.cities){n.locks=n.locks.filter(i=>!Wonders.occupied(i));advance(n)}return result}
 let q=c.q,t=ITEMS[q];if(q==="trade"||buildBlock(c,q,{current:true})||c.work<t[1]||!canPay14(c.f,q))return false;
 if(t[4]){let i=place(c,q);if(i===undefined)return false;const u=unit(c.f,i,q);if(q==="horse"&&G.ps[c.f].civ==="mongolia"&&Buildings12.hasBuilding(c,"stable")){u.ordu=true;u.mp=speed(u)}if(q==="galley"&&G.ps[c.f].civ==="england"&&c.ds.some(d=>d.k==="harbor")){u.dockyard=true;u.mp=speed(u)}}
 else if(SpaceFlight.is(q)){if(!SpaceFlight.launch(c))return false}
 else if(zoned(q)){c.ds.push({k:q,i:c.site,tier:0});if(q==="dam")releaseDamPlans(c);if(q==="preserve")claimPreserve12(c,c.site);c.locks=c.locks.filter(j=>j!==c.site);c.site=-1}
 else if(upgrades[q]||Buildings12.conversions[q])Buildings12.install(c,q);
 else{c.b.push(q);if(q==="wall")c.hp+=10}
 if(q==="settler"){
   c.pop--;c.hp=Math.min(c.hp,maxcity(c));c.hunger=0;
   c.locks=c.locks.filter(i=>workplaces(c).includes(i)).slice(0,c.pop);
 }
 if(stockCost(q))payStock14(c.f,stockKind(q),stockCost(q));
 c.work-=t[1];c.q="trade";c.tradeFocus=false;researchEvent(c.f,"build",q);advance(c);
 if(!c.f)note(HexNames.city(c.name)+" completed "+CIV.name(c.f,q)+". Next: "+CIV.name(c.f,c.q)+".");
 return true
}
function economy(f){
 for(const c of towns(f))if(c.q==="trade"&&c.queue.length&&!c.tradeFocus)advance(c);
 let p=G.ps[f],sum=total(f),stage=era(f);const rates=new Map(towns(f).map(c=>{const t=income(c);return [c.i,{...t,grow:growth(c,t.food)}]}));Buildings12.settle(f);extract(f);p.gold=Math.max(0,p.gold+sum.gold);p.culture+=sum.culture;p.faith+=sum.faith;
 if(typeof RESEARCH!=="undefined")RESEARCH.step(f,sum.sci,sum.culture,true);
 else{
   p.rp+=Math.max(1,Math.round(sum.sci*skill(f)));
   if(p.target&&p.rp>=atlasResearchCost(f,p.target)){
     let t=p.target;p.rp-=atlasResearchCost(f,t);p.tech.push(t);p.target="";
     if(!f)note("Research complete: "+TECH[t][0]+".");
   }
 }
 if(era(f)>stage){CIV.onEra(f,stage,era(f));if(!f)note("Entered the "+ERAS[era(f)][0]+".")}
 for(let c of towns(f)){
   const t=rates.get(c.i);ringTurn(c,t.culture);
   if(t.food<0&&c.pop>1){
     c.food=Math.max(0,c.food+t.food);
     c.hunger=c.food?0:(c.hunger||0)+1;
     if(c.hunger>=3){
       c.hunger=0;c.pop--;c.hp=Math.min(c.hp,maxcity(c));c.locks=c.locks.slice(0,c.pop);
       if(!f)note(HexNames.city(c.name)+" suffered a food shortage. Population fell to "+c.pop+". Districts and approved projects are retained.");
     }
   }else{
     c.hunger=0;
     if(c.pop<13){
       c.food+=t.grow;
       if(c.food>=need(c)){
         c.food-=need(c);c.pop++;gatherLand(c);
         if(typeof RESEARCH!=="undefined")RESEARCH.survey(f);
         if(!f)note(HexNames.city(c.name)+" grew to population "+c.pop+([4,7,10,13].includes(c.pop)?". +1 specialty district slot.":"."))
       }
     }
   }
   const cut=typeof Tactics!=="undefined"?Tactics.siege(c).besieged:adj[c.i].some(i=>at(i)&&war(f,at(i).f));
   if(!cut)c.hp=Math.min(maxcity(c),c.hp+2);
   if(c.q!=="trade"&&(Wonders.is(c.q)||!buildBlock(c,c.q,{current:true}))){if(!cityReady(c))c.work+=Math.max(1,Math.round((t.prod+extraProd(c.q,p.pol,t.prod,c)+extraNational(c,c.q))*skill(f)));spawn(c);if(G.end)break}
 }
 // 在所有城市结算后再卸下本轮淘汰的政策，使最终产量、建造者次数与回合预览一致。
 if(p.reform===G.turn+1)Policy.prune(f);
}

// 远征：按军备、研究等取向制定本国计划。
function plan(f){return aiPlan3(f)}
function aiAction(u){
 if(u.type==="builder"){aiWorker(u);return}
 if(u.type==="caravan"){aiWagon(u);return}
 const i=u.i,f=u.f,peace=u.type==="settler";
 let targets=peace?[]:near(i,firingRange(u)).filter(j=>canAttack(u,j,false));
 if(peace&&legal(i,f)){settle(u);return} // Wait for full movement rather than leave a valid site.
 if(!peace&&targets.length){
   targets.sort((a,b)=>(at(a)||city(a)).hp-(at(b)||city(b)).hp);
   combat(u,targets[0]);return
 }
 if(!peace&&u.hp<=maxhp(u)*.6){restore(u);return}
 let path=flood(u,99),best=-1,bv=Infinity;
 function want(j,base){
   let v=path.costs[j]+base;
   if(v<bv){bv=v;best=j}
 }
 if(peace){
   for(let j of cells)if(legal(j,f)&&!adj[j].some(k=>bad(f,k))){
     let quality=adj[j].reduce((a,k)=>a+(G.map[k].type==="crystal"?2:+(G.map[k].type!=="sea")),0);
     want(j,-quality*.4-(CIV.settleBias?.(f,j)||0))
   }
 }else{
   // 防御领土，未交战时探索部落村庄。
   for(let v of G.units)if(war(f,v.f)&&towns(f).some(c=>dist(c.i,v.i)<=2))adj[v.i].forEach(j=>want(j,-9));
   for(const j of cells)if(G.map[j].s==="ruin"&&path.costs[j]<=8)want(j,armyStyle(f)?8:3);
   for(let c of G.cities)if(war(f,c.f)){let urgency=SpaceFlight.is(c.q)?24:c.f===0&&G.mode>0&&G.turn>=safetyTurn()?Math.max(G.mode*3,alarm(f)?12:0):0;near(c.i,firingRange(u)).forEach(k=>want(k,(armyStyle(f)?-2:2)-urgency+Number(dist(k,c.i)<firingRange(u))))}
   for(let v of G.units)if(war(f,v.f)&&dist(v.i,i)<=3)adj[v.i].forEach(k=>want(k,v.type==="settler"?-5:0));
 }
 if(best<0||best===i)return;
 while(path.costs[best]>u.mp)best=path.prev[best];
 move(u,best,path);if(peace)settle(u);
 else if(!peace&&u.mp){let j=near(u.i,firingRange(u)).find(k=>canAttack(u,k,false));if(j!==undefined)combat(u,j)}
}
function tick(){
 if(G.end)return;
 for(let f of opponents)if(towns(f).length||beforeCapital(f)){
   if(towns(f).length)plan(f);for(let u of [...army(f)]){if(G.end)return;aiAction(u)}
 }
 if(G.end)return;
 DEAL.turn(0);
 for(let f of nations)if(towns(f).length){
   economy(f);if(G.end)return;finale(f);if(G.end)return
 }
 if(G.turn===MAX){
   let winner=scoreWinner(G);
   finish(winner,"points");return
 }
 G.turn++;DEAL.start();politics();for(let u of G.units)u.mp=speed(u);
 vision();if(typeof Tactics!=="undefined")Tactics.afterTurn();
}
function hurry(c){return CIV.hurry(c,Math.max(0,ITEMS[c.q][1]-c.work)*3)}
function rushBlock(c){
 if(!c||c.f||G.end)return "Only your own cities can rush production";
 if(Wonders.is(c.q)||c.q==="trade"||SpaceFlight.is(c.q)||c.q==="spaceport")return "This project cannot be rushed with Gold";
 const gate=buildBlock(c,c.q,{current:true});if(gate)return gate.text;
 if(!canPay14(c.f,c.q))return "Not enough strategic resources";
 if(ITEMS[c.q][4]&&place(c)===undefined)return "No open deployment tile near this city";
 if(hurry(c)>G.ps[0].gold)return "Not enough Gold";
 return "";
}
function rush(c){
 if(rushBlock(c))return false;
 const price=hurry(c),prior=c.work;
 c.work=Math.max(c.work,ITEMS[c.q][1]);if(!spawn(c)){c.work=prior;return false}
 G.ps[0].gold-=price;vision();return true
}
// 验证离线存档。所有用于 HTML 的枚举都必须来自上面的规则表。
function validBody(s){
 const num=(a,m=0,n=1e7)=>Number.isInteger(a)&&a>=m&&a<=n;
 const idx=i=>num(i,0,SZ-1),fac=f=>num(f,0,FA.length-1),name=(o,k)=>typeof k==="string"&&Object.hasOwn(o,k);
 const arr=(x,n)=>Array.isArray(x)&&x.length<=n,uniq=x=>new Set(x).size===x.length;
 return !!s&&s.version===14&&canApply(s)&&goodSave(s)&&num(s.seed,0,4294967295)&&num(s.mode,0,2)&&num(s.turn,1,MAX)&&num(s.next,1)&&
 arr(s.map,SZ)&&s.map.length===SZ&&s.map.every((t,i)=>name(LAND,t.type)&&["","ruin"].includes(t.s)&&t.owner===-1&&typeof t.river==="boolean"&&(t.up===-1||adj[i].includes(t.up))&&(t.out===-1||adj[i].includes(t.out))&&(!t.s||t.type!=="sea"))&&
 arr(s.seen,SZ)&&s.seen.length===SZ&&s.seen.every(x=>typeof x==="boolean")&&
 arr(s.ps,8)&&s.ps.length===FA.length&&s.ps.every(p=>num(p.gold)&&num(p.rp)&&num(p.n)&&arr(p.tech,keys(TECH).length)&&uniq(p.tech)&&p.tech.every(t=>name(TECH,t))&&(p.target===""||name(TECH,p.target)))&&
 arr(s.cities,SZ)&&uniq(s.cities.map(c=>c.i))&&s.cities.every(c=>fac(c.f)&&idx(c.i)&&(c.villageRelic===undefined||c.villageRelic===true&&s.capitals.includes(c.i))&&s.map[c.i].type!=="sea"&&typeof c.name==="string"&&/^[\u4e00-\u9fff0-9·]{1,18}$/.test(c.name)&&num(c.pop,1,13)&&num(c.hp,1,maxcity(c))&&num(c.food)&&(!c.tradeFocus)&&(c.hunger===undefined||num(c.hunger,0,2))&&num(c.work)&&(c.invested===undefined||c.invested&&typeof c.invested==="object"&&!Array.isArray(c.invested)&&Object.keys(c.invested).every(k=>k!==c.q&&k!=="trade"&&name(ITEMS,k)&&num(c.invested[k],1,100000)))&&c.legacyPermit===undefined&&arr(c.b,keys(ITEMS).length)&&c.b.every(k=>name(ITEMS,k))&&name(ITEMS,c.q))&&
 arr(s.units,SZ)&&uniq(s.units.map(u=>u.i))&&uniq(s.units.map(u=>u.id))&&s.units.every(u=>idx(u.i)&&canNavigate(u,u.i,s)&&num(u.id,1,s.next-1)&&fac(u.f)&&name(ITEMS,u.type)&&!!ITEMS[u.type][4]&&num(u.mp,0,12)&&(u.ordu===undefined||u.ordu===true&&u.type==="horse"&&s.ps[u.f].civ==="mongolia")&&num(u.hp,1,maxhp(u))&&(typeof Tactics==="undefined"||Tactics.validUnit(u,s))&&(u.grade===undefined||u.grade===1&&Object.hasOwn(ARMY_GRADE,u.type)))&&
 arr(s.log,65)&&s.log.every(l=>num(l.turn,1,MAX)&&typeof l.msg==="string"&&l.msg.length<260)&&
 (s.end===null||num(s.end.f,-1,FA.length-1)&&name(ROUTES,s.end.route))
}


// ── 离线版《文明 VI》 · 区划、议政与邦交 ──
// 类型：中文名、核心产出、基础值、建造费、邻接说明、代表色
const ZONES={
 college:["Campus","sci",0,24,"+1 Science per adjacent Mountain. +2 per Reef or Geothermal Fissure. +1 per two Rainforests and per two districts, counted separately.","#9eddec"],
 forge:["Industrial Zone","prod",0,26,"+2 Production per adjacent Aqueduct, Dam or Canal. +1 per Quarry or strategic resource. +1 per pair of Mines, Lumber Mills or districts, counted separately.","#ffae78"],
 harbor:["Harbor","gold",0,19,"Build on Coast next to land. +2 Gold per adjacent City Center, +1 per sea resource and +1 per two districts.","#f4d57d"],
 theatre:["Theater Square","culture",0,20,"+2 Culture per adjacent Wonder, Entertainment Complex or Water Park. +1 per two districts.","#eab0cd"],
 orchard:["Aqueduct","food",0,19,"Next to the City Center and a mountain or river. Raises water-based Housing to 6, or adds 2 if the city already has fresh water. +1 Amenity next to a Geothermal Fissure.","#c5e294"],
 camp:["Encampment","prod",0,28,"Cannot be next to the City Center. Its buildings increase Production.","#d6b595"],
 commercial:["Commercial Hub","gold",0,25,"+2 Gold on a river, +2 per adjacent Harbor and +1 per two districts.","#f7d86a"],
 entertainment:["Entertainment Complex","culture",0,25,"+1 Amenity here. Adjacent Theater Squares gain +2 Culture. Cannot coexist with a Water Park.","#e69b82"],
 dam:["Dam","food",0,40,"Build on Floodplains with the same river on two edges. One Dam per river. +3 Housing and +1 Amenity here. Adjacent Industrial Zones gain +2 Production.","#85cbe2"],
 canal:["Canal","prod",0,40,"Build a straight or 60° channel on flat land between two bodies of water or between water and this City Center. Naval units can pass through. Adjacent Industrial Zones gain +2 Production.","#82d7cf"],
 holy:["Holy Site","faith",0,24,"+1 Faith per adjacent Mountain, per two Woods and per two districts. Rainforest does not count. Faith can only be accumulated in this version.","#f3edd9"],
 plaza:["Government Plaza","culture",0,18,"One per empire. Adds +1 to the main yield of adjacent yield districts and also counts as a district for adjacency.","#e7ae8f"],
 waterpark:["Water Park","culture",0,25,"Build on Coast next to land. +1 Amenity here. Adjacent Theater Squares gain +2 Culture. Cannot coexist with an Entertainment Complex.","#81dded"],
 neighborhood:["Neighborhood","food",0,32,"No specialty slot needed. Provides 2 to 6 Housing based on Appeal. Choose either a Food Market or a Shopping Mall.","#f1d697"],
 preserve:["Preserve","faith",0,24,"Cannot be next to the City Center. Grants 0 to 3 Housing, claims adjacent neutral tiles within three rings and raises adjacent Appeal by 1. A Grove and Sanctuary boost unimproved Charming or Breathtaking tiles nearby.","#94dfa2"],
 aerodrome:["Aerodrome","prod",0,45,"Flat land only. −1 Appeal on adjacent tiles. Hangars and Airports add Production. Air combat is not simulated.","#93bfda"],
 spaceport:["Spaceport","sci",0,120,"Flat land only. Enables space projects and does not use a specialty district slot.","#bdd5ed"]
};
const YIELDS={food:"Food",prod:"Production",sci:"Science",gold:"Gold",culture:"Culture",faith:"Faith"};
for(let k of Object.keys(ZONES)){
 const z=ZONES[k];ITEMS[k]=[z[0],z[3],null,z[4]]
}
const ERAS=["Ancient Era","Classical Era","Medieval Era","Renaissance Era","Industrial Era","Modern Era","Atomic Era","Information Era","Future Era"].map((t,i)=>[t,0,0]);
const CARDS=Policy.cards;
function era(f){return typeof RESEARCH==="undefined"?0:RESEARCH.eraBand?.(f)??0}
const slots=f=>typeof RESEARCH==="undefined"?ERAS[era(f)][2]+CIV.slotBonus(f):RESEARCH.slots(f),active=(f,k)=>G.ps[f].pol.includes(k);
const zoned=k=>Object.hasOwn(ZONES,k);
const district=i=>G.cities.flatMap(c=>c.ds).find(d=>d.i===i);
const zoneCount=(f,k)=>towns(f).reduce((a,c)=>a+c.ds.filter(d=>d.k===k).length,0);
// 每一条二合一邻接各自向下取整。市中心也是区域；同一邻格可以既是
// 一座特殊来源（例如工业区旁的水渠），也计入区域数量。不叠加城内固定值。
const DOUBLE_ZONE={holy:["scripture"],college:["study","fiveYear"],forge:["craftsmen","fiveYear"],harbor:["naval","union"],commercial:["townCharters","union"],theatre:["aesthetics","sportsMedia"]};
function zoneBreakdown(d,extra=[],c=holding(d.i),pol=G.ps[c?.f??0]?.pol||[]){
 const k=d.k,f=c?.f??0,civ=G.ps[f]?.civ,parts=[];
 const put=(name,count,each=1,per=1)=>{if(count)parts.push({name,count,each,per,value:Math.floor(count/per)*each})};
 if(!DOUBLE_ZONE[k])return {parts,base:0,rate:1,amount:0};
 const near=adj[d.i].map(i=>{
   const t=G.map[i],center=!!city(i),kind=(extra.find(e=>e.i===i)||district(i))?.k,wd=Wonders.occupied(i);
   return {pos:i,t,center,kind,wd,open:!kind&&!center&&!wd}
 });
 const count=fn=>near.filter(fn).length, type=t=>count(n=>n.open&&n.t.type===t),feature=t=>count(n=>n.open&&n.t.feature===t);
 const im=t=>count(n=>n.open&&n.t.imp===t),zones=t=>count(n=>n.kind===t);
 const centers=count(n=>n.center),districts=count(n=>n.kind||n.center);
 if(k==="college"){
   if(civ==="maya"){
     put("Plantation",im("plantation"),2);put("Farm",im("farm"),1,2);
   }else{
     put("Mountain",type("crystal"));put("Reef",feature("reef"),2);put("Geothermal Fissure",feature("geothermal"),2);
     put("Rainforest",feature("rainforest"),1,2)
   }
 }else if(k==="holy"){
   const woods=count(n=>n.open&&n.t.type==="forest"&&n.t.feature!=="rainforest");
   put("Mountain",type("crystal"));put("Woods",woods,1,2);
   if(civ==="norway"&&(extra.find(e=>e.i===d.i)||d).tier>=2)put("Stave Church · Woods",woods);
 }else if(k==="theatre"){
   put("Wonder",count(n=>n.wd),2);put("Entertainment Complex",zones("entertainment"),2);put("Water Park",zones("waterpark"),2);
   if(civ==="greece")put("City Center bonus",centers)
 }else if(k==="harbor"){
   put("City Center",centers,2);put("Sea resource",count(n=>n.open&&n.t.type==="sea"&&n.t.seaResource));
 }else if(k==="commercial"){
   put("River",Number(G.map[d.i].river),2);
   if(civ==="mali")put("Holy Site",zones("holy"),2);else put("Harbor",zones("harbor"),2);
 }else if(k==="forge"){
   put("Aqueduct / Bath",zones("orchard"),2);put("Dam",zones("dam"),2);put("Canal",zones("canal"),2);
   put("Quarry",im("quarry"));put("Strategic resource",count(n=>Resource14.defs[f?Resource14.known(n.pos,f):Resource14.visible(n.pos,f)]?.kind==="strategic"));
   put("Mine",im("mine")+im("saltern"),1,2);put("Lumber Mill",im("mill"),1,2);
 }
 put("Government Plaza",zones("plaza"));
 put(centers?"Districts incl. City Centers":"Districts",districts,1,civ==="japan"||k==="theatre"&&civ==="greece"?1:2);
 const base=parts.reduce((s,r)=>s+r.value,0),rate=DOUBLE_ZONE[k].some(x=>pol.includes(x))?2:1;
 return {parts,base,rate,amount:base*rate}
}
function zoneValue(d,extra=[],c=holding(d.i)){return zoneBreakdown(d,extra,c,[]).base}
function bonus(c,a,ds=c.ds,pol=G.ps[c.f].pol){
 for(const d of ds){
   const z=ZONES[d.k];
   a[z[1]]+=z[2]+zoneBreakdown(d,ds,c,pol).amount
 }
 return a
}
function extraProd(q,pol,base=0,c=null){return Policy.prod(q,pol,base,c)}
function projectRate(c,q=c.q,pol=G.ps[c.f].pol){const t=income(c,c.ds,pol);return t.prod+extraProd(q,pol,t.prod,c)+extraNational(c,q)}
function zonePreview(c,k,i){
 const d={k,i,tier:0},ds=[...c.ds,d];
 // 保护区完工时市民立即可以转去新地块。预览仅复制该城，不提前改领属或市民锁定。
 const claims=k==="preserve"?preserveClaims12(c,i):[];
 const plan=claims.length?{...c,ds,land:[...c.land,...claims]}:c;
 const before=income(c),after=income(plan,ds);
 const delta=keys(YIELDS).reduce((a,t)=>({...a,[t]:after[t]-before[t]}),{});
 const detail=zoneBreakdown(d,ds,c);
 return {delta,before,after,adj:detail.base,adjacency:detail.amount,detail,housing:homes(plan,ds)-homes(c),amenity:mood(plan,ds)-mood(c)}
}
// 选址的反向影响：只列己方已落成区域。这里只比较相邻值，不再加到本城净变化。
function zoneImpacts(c,k,i){
 const out=[];
 for(const own of towns(c.f))for(const d of own.ds){
   if(!adj[i].includes(d.i))continue;
   if(homeDistrict12(d.k)){
     const before=homeSite12(d.k,d.i,own.ds).housing,after=homeSite12(d.k,d.i,[...own.ds,{k,i}]).housing;
     if(before!==after)out.push({city:HexNames.city(own.name),i:own.i,k:d.k,name:CIV.name(own.f,d.k),yield:"Housing",before,after});
   }
   if(!DOUBLE_ZONE[d.k])continue;
   const before=zoneBreakdown(d,own.ds,own).amount,after=zoneBreakdown(d,[...own.ds,{k,i}],own).amount;
   if(before!==after)out.push({city:HexNames.city(own.name),i:own.i,k:d.k,name:CIV.name(own.f,d.k),yield:YIELDS[ZONES[d.k][1]],before,after})
 }
 return out
}
function zoneCaption(c,d,ds=c.ds){
 if(homeDistrict12(d.k))return appealLabel12(c,d.k,d.i,ds);
 if(!DOUBLE_ZONE[d.k])return d.k==="camp"?"No adjacency bonus":CIV.describe(c.f,d.k);
 const {parts,base,amount,rate}=zoneBreakdown(d,ds,c);
 const data=parts.map(p=>p.name+" ×"+p.count+(p.per>1?" (every "+p.per+" adds +"+p.each+")":"")+" +"+p.value);
 return "Adjacency: "+YIELDS[ZONES[d.k][1]]+" +"+amount+(rate>1?" ("+base+" × 2)":"")+(data.length?" · "+data.join(" · "):"")
}
function aiZone(c){
 let best=-1,choice=null;
 for(let k of keys(ZONES))if(k!=="spaceport"&&!zoneReason(c,k))for(let i of territory(c))if(legalSite(c,k,i)){
   const d=zonePreview(c,k,i).delta,blue=studyStyle(c.f);
   let v=d.prod*(c.pop<5?2.2:1.55)+d.sci*(blue?1.35:.85)+d.culture*(blue?1.15:.72)+d.gold*.4+d.food*(c.pop<4?.9:.15);
   if(["entertainment","waterpark","dam"].includes(k)&&mood(c)<0)v+=3;
   if(k==="dam"&&c.pop>=homes(c))v+=2;
   if(k==="neighborhood"&&c.pop>=homes(c)-1&&c.pop<13)v+=homeSite12(k,i,c.ds).housing*1.4;
   if(k==="preserve")v+=preserveClaims12(c,i).length*.65+homeSite12(k,i,c.ds).housing*.55;
   const pref=FA[c.f].style;
   if(pref==="culture"&&k==="theatre"&&zoneCount(c.f,"theatre")<3)v+=10;
   if(pref==="science"&&k==="college")v+=7;
   if(pref==="military"&&["forge","camp"].includes(k))v+=5;
   if(pref==="expansion"&&k==="orchard"&&c.pop<4)v+=4;
   if(pref==="economy"&&["harbor","commercial"].includes(k))v+=6;
   if(v>best){best=v;choice=[k,i]}
 }
 return choice?assignZone(c,...choice):false
}
function choosePolicy(f,cards){
 const p=G.ps[f];
 if(G.end||!p||!towns(f).length||!Array.isArray(cards)||!cards.length||
    cards.length>slots(f)||cards.some(k=>!Policy.allows(p,k))||Policy.seats(f,cards).rejected.length)return false;
 const fee=Policy.cost(f);
 if(fee>p.gold||p.pol.length===cards.length&&cards.every(k=>p.pol.includes(k)))return false;
 p.pol=Policy.seats(f,cards).used;p.gold-=fee;p.reform=0;
 if(!f)note("Policies enacted: "+p.pol.map(k=>CARDS[k][0]).join(", ")+(fee?" (−"+fee+" Gold)":"")+".");
 return true
}
function aiPolicy(f){
 const p=G.ps[f];
 if(!p.civic.includes("law")||Policy.cost(f))return;
 const q=towns(f).map(c=>c.q),prior=[];
 if(q.includes("settler"))prior.push("expropriation","colonization");
 if(q.includes("builder"))prior.push("publicWorks","serfdom","ilkum");
 if(q.some(k=>["guard","spear","heavy","bow"].includes(k)))prior.push("militaryFirst","grande","feudalContract","agoge");
 if(q.includes("horse"))prior.push("lightning","chivalry","maneuver");
 if(q.includes("galley"))prior.push("international","pressGangs","maritime");
 if(q.some(k=>Wonders.is(k)))prior.push("skyscrapers","gothic","corvee");
 if(zoneCount(f,"college"))prior.push("fiveYear","study");
 if(zoneCount(f,"forge"))prior.push("fiveYear","craftsmen");
 if(routeNum(f))prior.push("ecommerce","triangular","caravanserai");
 if(zoneCount(f,"theatre"))prior.push("sportsMedia","aesthetics");
 prior.push("urban","levee","conscription","union","veterancy","newDeal","liberalism","medina","insulae","townCharters","naval","godKing","landSurvey");
 const plan=Policy.seats(f,[...new Set(prior)].filter(k=>Policy.allows(p,k))).used;
 if(plan.length)choosePolicy(f,plan)
}
const rel=(a,b)=>G.rels[pairIndex(a,b)], war=(a,b)=>a!==b&&rel(a,b).state==="war";
const hostile=(f,i)=>bad(f,i)&&war(f,(at(i)||city(i)).f);
function blocked(f,i){let owner=G.map[i].owner;return owner>=0&&owner!==f&&!war(f,owner)}
const routeNum=f=>FA.filter((_,t)=>f!==t&&towns(t).length&&rel(f,t).state==="trade").length;
const routeLimit=f=>(typeof RESEARCH==="undefined"||RESEARCH.tradeUnlocked(f)?1:0)+towns(f).filter(c=>done(c,"market")||zoneTier(c.ds,"harbor")>0).length+Number(G.ps[f].civ==="persia"&&G.ps[f].civic.includes("politics"));
const relationName={peace:"Peace",war:"War",trade:"Trade",truce:"Truce"};
const diplomacyCost=(f,move)=>({trade:12,gift:15,war:0,peace:Math.max(14,32+4*(army(f).length-army(0).length))+rel(0,f).peaces*[4,15,34][G.mode]})[move];
function alarm(f){
 if(!G.mode)return false;
 const a=G.ps[0];
 return !!a.mission||
 (G.mode===2&&armyStyle(f)&&towns(0).length>=3&&G.turn>=11*tempo)||has(0,"power")
}
function noDeal(f,kind){
 if(!Intel.met(f))return "Not yet met";
 const r=rel(0,f);
 if(G.end||!towns(f).length)return "Ended";
 if(kind==="gift")return r.state==="war"?"No gifts during war":r.att>=80?"Relations are already strong":G.ps[0].gold<15?"Not enough Gold":"";
 if(kind==="peace")return r.state!=="war"?"Not at war":G.turn<r.since+2?"Peace talks open after 2 turns of war":G.ps[0].gold<diplomacyCost(f,kind)?"Not enough Gold":"";
 if(r.state!=="peace")return "An existing treaty is in force";
 if(kind==="war")return "";
 if(kind==="trade"&&typeof RESEARCH!=="undefined"&&!RESEARCH.tradeUnlocked(0))return "Complete Foreign Trade to open trade routes";
 if(kind==="trade"&&(alarm(f)||has(0,"power")))return "They will not renew with the leader";
 if(kind==="trade")return G.turn<r.cool?"Renew on turn "+r.cool:r.att<15?"Requires 15 Favor":routeNum(0)>=routeLimit(0)?"No free trade routes":routeNum(f)>=routeLimit(f)?"Their trade routes are full":G.ps[0].gold<12?"Not enough Gold":"";
 return "Invalid action"
}
function stateSet(f,state,time=0){
 let r=rel(0,f);r.state=state;if(state==="war")DEAL.cancel(0,f);r.since=G.turn;r.until=time?G.turn+time:0;
 note("Relations with "+getname(f)+": "+relationName[state]+".")
}
function accord(f,kind){
 if(!opponents.includes(f)||noDeal(f,kind))return false;
 let r=rel(0,f),cost=diplomacyCost(f,kind);
 G.ps[0].gold-=cost;if(kind!=="trade")G.ps[f].gold+=cost;
 if(kind==="trade"){stateSet(f,"trade",6);r.att=Math.min(90,r.att+6);researchEvent(0,"trade");researchEvent(f,"trade")}
 if(kind==="gift"){r.att=Math.min(90,r.att+20);note("Gift sent to "+getname(f)+". Favor improved.")}
 if(kind==="war"){stateSet(f,"war");r.att=-30}
 if(kind==="peace"){stateSet(f,"truce",5);r.peaces++;r.att=5}
 return true
}
function tension(f){return (armyStyle(f)?2:1)+Number(G.mode===2)+(has(0,"power")?3:0)}
function politics(){
 aiForeign();
 for(let f of opponents){
   if(!Intel.met(f)||!towns(f).length)continue;let r=rel(0,f);
   if(r.state==="trade"||r.state==="truce"){
     if(G.turn>=r.until){
       if(r.state==="trade")r.cool=G.turn+2;
       stateSet(f,"peace")
     }else r.att=Math.min(90,r.att+1)
   }else if(r.state==="peace"){
     r.att=Math.max(-50,r.att-tension(f));
     let wars=opponents.filter(t=>towns(t).length&&war(0,t)).length;
     let danger=G.ps[0].mission||towns(0).some(c=>SpaceFlight.is(c.q));
     let withinReach=towns(0).some(x=>towns(f).some(y=>dist(x.i,y.i)<=(armyStyle(f)?16:12)));
     if((wars<[1,1,2][G.mode]||danger&&wars<1+G.mode)&&
        (r.att<=0&&G.turn>=safetyTurn()&&withinReach||alarm(f)&&G.turn>=Math.round(10*tempo)))stateSet(f,"war")
   }
 }
}
function fiscal(f,pol=G.ps[f].pol){return Policy.fiscal(f,pol)}
function canApply(s){
 const range=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
 return Array.isArray(s.rels)&&s.rels.length===FA.length*(FA.length-1)/2&&s.rels.every(r=>typeof r.state==="string"&&Object.hasOwn(relationName,r.state)&&range(r.att,-50,90)&&range(r.since,1,MAX)&&range(r.until,0,MAX+12)&&range(r.cool,0,MAX+12)&&range(r.peaces,0,MAX))&&
 s.ps.every(p=>range(p.culture,0,100000)&&range(p.reform,0,MAX+3)&&Array.isArray(p.pol)&&p.pol.length<=11&&p.pol.every(k=>typeof k==="string"&&Object.hasOwn(CARDS,k)))&&
 s.cities.every(c=>Array.isArray(c.ds)&&c.ds.length<=Object.keys(ZONES).length&&c.ds.every(d=>typeof d.k==="string"&&zoned(d.k)&&c.land.includes(d.i))&&new Set(c.ds.map(d=>d.i)).size===c.ds.length&&((zoned(c.q)||Wonders.is(c.q))?c.land.includes(c.site):c.site===-1))
}

// ── 离线版《文明 VI》：领土、人口和地块 ──
const GOODS=Object.fromEntries(keys(Resource14.defs).map(k=>[k,Resource14.name(k,true)]));
const IMP={farm:"Farm",mine:"Mine",mill:"Lumber Mill",plantation:"Plantation",saltern:"Salt Mine",quarry:"Quarry",pasture:"Pasture",camp:"Camp",fishery:"Fishing Boats",oilWell:"Oil Well"};
const JOB={auto:"Balanced",food:"Food",prod:"Production",sci:"Science",gold:"Gold",resource:"Resources"};
const civilian=u=>["settler","builder","caravan"].includes(u.type);
const stockKind=q=>q==="heavy"?"iron":q==="horse"?"horses":"";
const stockCost=q=>stockKind(q)?2:0;
const stock14=(f,k)=>k==="coal"?(G.ps[f].coal12||0):(G.ps[f].stock[k]||0);
const canPay14=(f,q)=>!stockCost(q)||stock14(f,stockKind(q))>=stockCost(q);
function payStock14(f,k,n){
 if(!Number.isInteger(n)||n<0||stock14(f,k)<n)return false;
 if(n>0){if(k==="coal")G.ps[f].coal12-=n;else G.ps[f].stock[k]-=n}
 return true
}
const rate14=k=>Resource14.defs[k]?.kind==="luxury"?1:(Resource14.defs[k]?.rate||0);
const cap14=f=>towns(f).reduce((sum,c)=>sum+10*(zoneTier(c.ds,"camp")+Number(c.b.includes("militaryAcademy"))),50);
const strategic14=Resource14.ids("strategic"),luxuries14=Resource14.ids("luxury");
const stockKeys14=[...strategic14,...luxuries14];
const discovered14=(f,k)=>!!Resource14.defs[k]&&(!Resource14.defs[k].tech||has(f,Resource14.defs[k].tech));
const holding=i=>city(G.map[i]?.claim);
function territoryBlock(f,j){
 let c=holding(j);return !!(c&&c.f!==f&&!war(f,c.f)&&!DEAL.canEnter(f,c.f))
}
function improvement(i,f=0){
 const t=G.map[i];
 return Resource14.improvement(i,f)||(t.type==="forest"?"mill":t.type==="hill"?"mine":t.type==="sea"?"":"farm")
}
function allowedImp(f,i,{ignoreResearch=false}={}){
 const t=G.map[i],c=holding(i);if(!t||!c||c.f!==f)return false;
 const imp=improvement(i,f),key=Resource14.known(i,f);
 if(!imp||t.imp===imp||t.imp&&Resource14.defs[key]?.kind!=="strategic")return false;
 if(!ignoreResearch){
   const tech=Resource14.impTech(imp);
   if(tech&&!has(f,tech))return false;
   if(typeof RESEARCH!=="undefined"&&RESEARCH.improvementReason(f,imp))return false
 }
 // A deposit discovered under a farm can be developed later by spending one charge.
 // Previously built/approved districts and wonders keep their site.
 return (t.type!=="sea"||imp==="fishery")&&t.type!=="crystal"&&t.feature!=="geothermal"&&!t.s&&!city(i)&&!district(i)&&!Wonders.at(i)&&c.site!==i&&!(typeof reserves==="function"&&reserves(c).some(d=>d.i===i))
}
function improve(u){
 if(!u||u.type!=="builder"||!u.mp||!u.uses||!allowedImp(u.f,u.i))return false;
 let t=G.map[u.i],c=holding(u.i),k=Resource14.known(u.i,u.f);
 t.imp=improvement(u.i,u.f);u.mp=0;u.uses--;researchEvent(u.f,"improve",t.imp);
 if(!u.f)note(HexNames.city(c.name)+" built "+IMP[t.imp]+(rate14(k)?": +"+rate14(k)+" "+GOODS[k]+"/turn":"")+".");
 if(!u.uses)G.units.splice(G.units.indexOf(u),1);
 return true
}
function aiWorker(u){
 if(improve(u))return;
 let path=flood(u,70),best=-1,bv=Infinity;
 for(let c of towns(u.f))for(let i of c.land)if(allowedImp(u.f,i)){
    let a=path.costs[i]-(Resource14.known(i,u.f)?8:0);
    if(a<bv){bv=a;best=i}
 }
 if(best<0)return;
 while(path.costs[best]>u.mp)best=path.prev[best];
 move(u,best,path);improve(u)
}
function harvest(i,imp=G.map[i].imp,ds,owner=holding(i),viewer=0){
 let t=G.map[i],v=earns(i,viewer);
 if(!viewer&&Intel.improvement)imp=Intel.improvement(i,imp);
 Buildings12.tile(owner,i,ds||owner?.ds||[],imp,v);
 if(t.type==="crystal")return CIV.harvest(i,imp,v);
 if(imp==="farm")v[0]+=2;
 if(imp==="mine")v[1]+=2;
 if(imp==="quarry"){
   const owner=holding(i);v[1]+=1+(owner?["gunpowder","power","predictiveSystems"].filter(k=>has(owner.f,k)).length:0)
 }
 if(imp==="pasture")v[1]+=1;
 if(imp==="camp")v[3]+=2;
 if(imp==="fishery")v[0]+=1;
 if(imp==="oilWell")v[1]+=2;
 if(imp==="mill"){v[1]+=1;v[0]+=1}
 if(imp==="plantation"){v[3]+=2;v[0]+=1}
 if(imp==="saltern"){v[3]+=2;v[1]+=1}
 return CIV.harvest(i,imp,v)
}
function workplaces(c,ds=c.ds){return c.land.filter(i=>(G.map[i].type!=="crystal"||G.ps[c.f].civ==="inca")&&!ds.some(d=>d.i===i)&&!Wonders.occupied(i))}
function workers(c,ds=c.ds){
 let scores=new Map();
 for(let i of workplaces(c,ds)){
   let [f,p,s,g,cul=0,faith=0]=harvest(i,undefined,ds,c,c.f),t=G.map[i],kind=c.focus,r=+(!!Resource14.known(i,c.f)&&!!t.imp);
   let v=f*(c.pop<5?1.32:1)+p*1.25+s*1.17+g*.8+cul+faith*.8+r*2;
   v+=4*({food:f,prod:p,sci:s,gold:g,resource:r*5}[kind]||0);
   if(c.locks.includes(i))v+=100;
   scores.set(i,v)
 }
 return [...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)||a-b).slice(0,c.pop)
}
// Never infer presence from coordinates. A pre-existing city/district/wonder
// gains automatic access only after its owner's discovery; no worker required.
function source14(i,f,k,ds){
 if(!k||Resource14.known(i,f)!==k)return 0;
 const d=Resource14.defs[k];if(!d||d.kind==="bonus")return 0;
 const t=G.map[i],own=holding(i)||city(i);
 if(!own||own.f!==f)return 0;
 const covered=own.i===i||(ds||own.ds).some(z=>z.i===i)||own.wonders?.some(w=>w.i===i);
 return covered||t.imp===d.imp?rate14(k):0
}
function production(f){
 const n=Object.fromEntries(stockKeys14.map(k=>[k,0]));
 for(const c of towns(f))for(const i of [c.i,...c.land]){
   const k=Resource14.known(i,f);
   if(k&&Object.hasOwn(n,k))n[k]+=source14(i,f,k,c.ds)
 }
 return n
}
function extract(f){
 // Power fuels have already been credited, consumed and capped by Buildings12.settle().
 const p=G.ps[f],n=production(f),cap=cap14(f);
 for(const k of strategic14)if(!["coal","oil","uranium"].includes(k))p.stock[k]=Math.min(cap,stock14(f,k)+n[k]);
 for(const k of luxuries14){
   p.stock[k]=stock14(f,k)+n[k];
   if(G.turn%4===0){
     p.lux[k]=!!p.support[k]&&p.stock[k]>0;
     if(p.lux[k])p.stock[k]--
   }
 }
}
// One unit of each enabled type supplies up to four cities, not one amenity per
// duplicate. Give larger cities priority and balance equal demand round by round.
function luxury14(c){
 const active=luxuries14.filter(k=>G.ps[c.f].lux[k]);
 if(!active.length)return 0;
 const targets=towns(c.f);
 if(targets.length<=4)return active.length;
 const needs=targets.map(t=>({i:t.i,w:Math.floor(t.pop/2),n:0}));
 for(const k of active){
   needs.sort((a,b)=>(b.w-b.n)-(a.w-a.n)||a.i-b.i);
   for(let j=0;j<4;j++)needs[j].n++
 }
 return needs.find(t=>t.i===c.i)?.n||0
}
const zoneTier=(ds,k)=>ds.find(d=>d.k===k)?.tier||0;
function homes(c,ds=c.ds){
 const adjacentSea=adj[c.i].some(i=>G.map[i].type==="sea"),fresh=G.map[c.i].river,aq=ds.some(d=>d.k==="orchard");
 const maya=G.ps[c.f].civ==="maya",water=maya?2:fresh?5:adjacentSea?3:2;
 const farms=c.land.filter(i=>G.map[i].imp==="farm"&&!ds.some(d=>d.i===i)).length;
 const builders=Buildings12.report(c,ds).totals.housing+districtHomes12(c,ds);
 return water+Number(aq)*(fresh&&!maya?2:6-water)+2*Number(aq&&G.ps[c.f].civ==="rome")
   +3*Number(ds.some(d=>d.k==="dam"))+builders+Math.floor(farms*(maya?1.5:.5))
   +2*Number(!!Wonders.gardenCity?.(c))+Policy.govHomes(c,ds)
}
function mood(c,ds=c.ds,pol=G.ps[c.f].pol,ledger=Buildings12.report(c,ds,pol)){
 const p=G.ps[c.f],aq=ds.find(d=>d.k==="orchard");
 return 1+Number(ds.some(d=>d.k==="entertainment"||d.k==="waterpark"))+Number(ds.some(d=>d.k==="dam"))+Number(!!aq&&p.civ==="rome")
  +Number(!!aq&&adj[aq.i].some(i=>G.map[i].feature==="geothermal"))
  +ledger.totals.amenity+luxury14(c)-Math.floor(c.pop/2)+Policy.govAmenity(c,ds,pol)
}
function moodBonus(m){return m>=2?1:m<0?-1:0}
function growth(c,food){
 if(c.pop>=13)return 0;
 let surplus=Math.max(0,food-(mood(c)<0?2:0));
 const room=homes(c)-c.pop;
 return Math.ceil(surplus*(Wonders.garden(c.f)?1.15:1)*(room<=0?.25:room===1?.5:1))
}
function cityIncome(c,ds=c.ds,pol=G.ps[c.f].pol){
 const ledger=Buildings12.report(c,ds,pol),worked=workers(c,ds),list=worked.map(i=>harvest(i,undefined,ds,c,c.f));
 const [food,prod,sci,gold,culture,faith]=keys(YIELDS).map((_,k)=>list.reduce((a,t)=>a+(t[k]||0),0));
 const morale=moodBonus(mood(c,ds,pol,ledger));
 let a=bonus(c,{faith:faith+(c.villageRelic?VILLAGE_RELIC_FAITH:0),culture:1+Math.floor(c.pop/5)+culture,
 food:3+food-c.pop,prod:2+prod+morale,sci:1+Math.ceil(c.pop/2)+sci+morale,gold:1+gold},ds,pol);
 for(const k of keys(YIELDS))a[k]+=ledger.totals[k];
 Wonders.bonus(c,a,ds);CIV.income(c,a,ds,pol);if(typeof RESEARCH!=="undefined")RESEARCH.govYields(c,a,pol,ds);
 for(let k of keys(YIELDS))a[k]=k==="food"?Math.floor(a[k]):Math.max(k==="prod"?1:0,Math.floor(a[k]));
 return a
}
// 建筑账本。地块产出、城市非地块产出、区域辐射各进入结算一次。
// 只读查询：预览传入同址的候选城市，不改 G，也不从账本反调 income。
const Buildings12=(()=>{
 const local={
   farm:{culture:2},water:{food:1,housing:2},observ:{food:1,prod:1},sewer:{housing:2},
   shop:{prod:3},school:{sci:2},market:{gold:2},upcollege1:{sci:4,housing:1},upcollege2:{sci:3},
   uptheatre1:{culture:2},uptheatre2:{culture:2},artifactMuseum:{culture:2},broadcast:{culture:2},
   upcamp1:{prod:1,housing:1},stable:{prod:1,housing:1},upcamp2:{prod:3},militaryAcademy:{prod:4,housing:1},
   upcommercial1:{gold:5},upcommercial2:{gold:4},
   upharbor2:{food:1},seaport:{food:2,gold:2,housing:1},
   upentertainment1:{amenity:2,culture:1},upwaterpark1:{amenity:2,culture:3},
   upholy1:{faith:2},upholy2:{faith:4},upaerodrome1:{prod:2},upaerodrome2:{prod:4},
   foodMarket:{food:4},shoppingMall:{gold:2,amenity:1}
 };
 const powered={
   upforge1:[2,{prod:3}],upcollege2:[3,{sci:5}],upcommercial2:[3,{gold:7}],broadcast:[3,{culture:4}],
   stadium:[2,{amenity:2}],aquaticsCenter:[2,{amenity:2}],upaerodrome2:[1,{prod:2}],
   foodMarket:[1,{food:2}],shoppingMall:[1,{gold:2,amenity:1}]
 };
 // key → [zone, radius, yield, base]. The powered amount belongs to the emitting building.
 const areas={
   upforge1:["forge",6,"prod",3],upentertainment2:["entertainment",6,"amenity",1],
   stadium:["entertainment",6,"amenity",1],upwaterpark2:["waterpark",9,"amenity",1],
   aquaticsCenter:["waterpark",9,"amenity",1]
 };
 const rivals={upcamp1:"stable",stable:"upcamp1",uptheatre2:"artifactMuseum",artifactMuseum:"uptheatre2",shoppingMall:"foodMarket",foodMarket:"shoppingMall"};

 // Plant type is permanent until a conversion finishes. Never expose unresearched deposits here.
 const plants={coalPlant:{fuel:"coal",unit:4},oilPlant:{fuel:"oil",unit:4,bonus:{prod:3}},nuclearPlant:{fuel:"uranium",unit:16,bonus:{prod:4,sci:3}}};
 const conversions={convertCoal:"coalPlant",convertOil:"oilPlant",convertNuclear:"nuclearPlant"};
 const plantKeys=Object.keys(plants),jobs=[...plantKeys,...Object.keys(conversions)];
 const alternatives=q=>plants[q]?plantKeys.filter(k=>k!==q):rivals[q]?[rivals[q]]:[];
 const conflicts=q=>jobs.includes(q)?jobs.filter(k=>k!==q):alternatives(q);
 const currentPlant=c=>c.b.find(k=>plants[k]);
 const asPlant=q=>conversions[q]||q;
 function hasBuilding(c,q,ds=c.ds){
   const u=upgrades[q];if(!u)return done(c,q);
   const d=ds.find(x=>x.k===u.k);
   return !!d&&d.tier>=u.level&&(!rivals[q]||d.alternate!==rivals[q])&&(!u.alternate||q===d.alternate)
 }
 function install(c,q){
   if(conversions[q]){
     const previous=c.b.findIndex(k=>plants[k]);
     if(previous>=0)c.b[previous]=conversions[q];
     return
   }
   const u=upgrades[q];
   if(!u){c.b.push(q);return}
   const d=c.ds.find(x=>x.k===u.k);d.tier=u.level;
   if(u.alternate)d.alternate=q
 }
 function list(c,ds=c.ds){
   const a=new Set(c.b);
   for(const d of ds)for(let n=1;n<=d.tier;n++){
     const q="up"+d.k+n;a.add(d.alternate&&rivals[q]===d.alternate?d.alternate:q)
   }
   return a
 }

 function deposit(i,f){return Resource14.known(i,f)==="coal"}
 // Pure forecast. One empire-wide fuel budget covers all cities. Only settle() commits it.
 function grid(f,replace=null,ds=replace?.ds){
   const by=new Map(),sources=[],mines=[],cap=cap14(f),fuels={};
   for(const {fuel,unit} of Object.values(plants)){
     const stock=stock14(f,fuel);
     fuels[fuel]={cap,stock,produced:0,spent:0,unit}
   }
   const mining=has(f,"foundry")||has(f,"refining")||has(f,"combinedArms");
   for(const city of towns(f)){
     const c=replace&&city.i===replace.i?replace:city;
     const zones=c===replace?ds:c.ds,present=list(c,zones);
     const demand=[...present].reduce((n,k)=>n+(powered[k]?.[0]||0),0);
     const hydro=present.has("hydroDam")&&zones.some(d=>d.k==="dam")?6:0;
     const a={c,zones,present,demand,hydro,supply:hydro,powered:demand>0&&hydro>=demand,coal:0,oil:0,uranium:0,flows:[]};
     by.set(c.i,a);
     const q=currentPlant(c),ix=q&&zones.find(d=>d.k==="forge")?.i;
     if(Number.isInteger(ix))sources.push({q,c,i:ix,...plants[q],rest:0});
     if(mining)for(const i of [c.i,...c.land]){
       const k=Resource14.known(i,f);
       if(!fuels[k])continue;
       const amount=source14(i,f,k,zones);
       if(!amount)continue;
       fuels[k].produced+=amount;
       if(k==="coal")mines.push(i)
     }
   }
   const available=k=>fuels[k].stock+fuels[k].produced-fuels[k].spent;
   const sinks=[];
   for(const a of by.values())if(a.demand>a.hydro){
     const choices=sources.map(r=>({r,n:dist(r.i,a.c.i)})).filter(x=>x.n<=6).sort((x,y)=>x.n-y.n||x.r.i-y.r.i);
     if(choices.length)sinks.push({a,choices})
   }
   sinks.sort((x,y)=>x.choices[0].n-y.choices[0].n||x.a.c.i-y.a.c.i);
   for(const {a,choices} of sinks){
     let need=a.demand-a.hydro;
     const kinds=[...new Set(choices.map(x=>x.r.fuel))];
     // Do not burn anything for an unserviceable city. Shared fuel counts once, not once per source.
     if(choices.reduce((v,x)=>v+x.r.rest,0)+kinds.reduce((v,k)=>v+available(k)*fuels[k].unit,0)<need)continue;
     const draw=({r,n})=>{
       const amount=Math.min(need,r.rest);
       if(!amount)return;
       need-=amount;r.rest-=amount;a.supply+=amount;a[r.fuel]+=amount;
       const prev=a.flows.find(v=>v.tile===r.i);
       if(prev)prev.amount+=amount;
       else a.flows.push({tile:r.i,q:r.q,source:HexNames.city(r.c.name),distance:n,amount})
     };
     for(const x of choices)draw(x);
     // Most efficient fuel first, then stock, income and newer technology. Re-evaluate after each unit.
     while(need>0){
       const k=kinds.filter(k=>available(k)>0).sort((x,y)=>fuels[y].unit-fuels[x].unit||
         fuels[y].stock-fuels[y].spent-(fuels[x].stock-fuels[x].spent)||
         fuels[y].produced-fuels[x].produced||Number(y==="oil")-Number(x==="oil"))[0];
       const x=choices.find(x=>x.r.fuel===k);
       fuels[k].spent++;x.r.rest+=x.r.unit;draw(x)
     }
     a.powered=true;a.source=a.flows[0].source;a.distance=a.flows[0].distance
   }
   for(const k of Object.keys(fuels))fuels[k].next=Math.min(cap,available(k));
   return {by,mines,sources,fuels,...fuels.coal}
 }
 function settle(f){
   const {fuels}=grid(f),p=G.ps[f];
   if(has(f,"foundry")||p.coal12)p.coal12=fuels.coal.next;
   for(const k of ["oil","uranium"])p.stock[k]=fuels[k].next
 }
 function report(c,ds=c.ds,pol=G.ps[c.f].pol){
   const out={rows:[],totals:{food:0,prod:0,sci:0,gold:0,culture:0,faith:0,housing:0,amenity:0,route:0},skipped:[]};
   const g=grid(c.f,c,ds),self=g.by.get(c.i);
   if(!self)return out;
   const {present}=self,t=out.totals;
   out.power={demand:self.demand,supply:self.supply,hydro:self.hydro,powered:self.powered,source:self.source,distance:self.distance,coal:self.coal,oil:self.oil,uranium:self.uranium,flows:self.flows};
   out.fuels=g.fuels;
   out.fuel={cap:g.cap,stock:g.stock,produced:g.produced,spent:g.spent,next:g.next};
   const row=(q,delta,meta={})=>{
     out.rows.push({q,delta,...meta});for(const k of keys(delta))t[k]+=delta[k]
   };
   for(const q of present){
     if(local[q])row(q,local[q]);
     if(self.powered&&powered[q]&&!areas[q])row(q,powered[q][1],{powered:true})
   }
   if(present.has("upharbor1"))row("upharbor1",{housing:1+2*Number(adj[c.i].some(i=>G.map[i].type==="sea"))});
   if(present.has("upharbor1")||present.has("market"))row(present.has("market")?"market":"upharbor1",{route:1},{shared:present.has("market")&&present.has("upharbor1")});
   for(const [q,k] of [["upharbor2","harbor"]])if(present.has(q)){
     const d=ds.find(d=>d.k===k);if(d)row(q,{prod:zoneBreakdown(d,ds,c,pol).amount},{copy:true})
   }

   // Only one Power Plant bonus per city. Coal never sends its adjacency to other cities.
   const hits=[];
   for(const r of g.sources){
     const distance=dist(r.i,c.i);
     if(distance>6||r.q==="coalPlant"&&r.c.i!==c.i)continue;
     const delta=r.bonus||{prod:zoneBreakdown(ds.find(d=>d.k==="forge"),ds,c,pol).amount};
     hits.push({q:r.q,radius:6,distance,source:HexNames.city(r.c.name),sourceI:r.c.i,sourceTile:r.i,delta,copy:!r.bonus})
   }
   if(hits.length){
     hits.sort((x,y)=>y.delta.prod-x.delta.prod||(y.delta.sci||0)-(x.delta.sci||0)||x.distance-y.distance||x.sourceI-y.sourceI);
     row(hits[0].q,hits[0].delta,hits[0]);out.skipped.push(...hits.slice(1))
   }
   if(present.has("upforge1")&&G.ps[c.f].civ==="japan"&&has(c.f,"electricity"))row("upforge1",{culture:4},{tech:"Power"});
   for(const [q,[zone,radius,yieldKey,base]] of Object.entries(areas)){
     const hits=[];
     for(const a of g.by.values()){
       if(!a.present.has(q))continue;
       const d=a.zones.find(d=>d.k===zone);if(!d)continue;
       const distance=dist(d.i,c.i);if(distance>radius)continue;
       const add=a.powered&&(q==="upforge1"&&G.ps[c.f].civ==="japan"?5:powered[q]?.[1]?.[yieldKey])||0;
       hits.push({q,radius,distance,source:HexNames.city(a.c.name),sourceI:a.c.i,sourceTile:d.i,delta:{[yieldKey]:base+add},powered:add>0})
     }
     if(!hits.length)continue;
     hits.sort((x,y)=>y.delta[yieldKey]-x.delta[yieldKey]||x.distance-y.distance||x.sourceI-y.sourceI);
     row(q,hits[0].delta,hits[0]);out.skipped.push(...hits.slice(1))
   }
   return out
 }
 // Each worked tile feeds worker ranking, hover, yield lens and per-turn income through this one path.
 function tile(c,i,ds,imp,v,record){
   if(!c)return v;
   const t=G.map[i],coast=shallowAt(i);
   const put=(q,n,x=1)=>{if(!x)return;v[n]=(v[n]||0)+x;if(record)record(q,n,x)};
   if(coast){
     const level=zoneTier(ds,"harbor");
     if(level)put("upharbor1",0);
     if(level>=2&&!imp)put("upharbor2",1);
     if(done(c,"seaport"))put("seaport",3,2);
     if(t.seaResource&&G.ps[c.f].civ==="norway"&&zoneTier(ds,"holy")>=2)put("upholy2",1)
   }
   if((t.feature==="rainforest"||t.feature==="marsh")&&zoneTier(ds,"entertainment")>=2)put("upentertainment2",2);
   if((coast&&t.seaResource||t.feature==="reef"||t.feature==="shipwreck")&&zoneTier(ds,"waterpark")>=2)put("upwaterpark2",2);
   if(typeof preserveWork12==="function"&&G.cities.some(n=>n.f===c.f&&(n.i===c.i?ds:n.ds).some(d=>d.k==="preserve"&&d.tier))){
     const p=preserveWork12(c,i,ds,imp);
     if(p)keys(YIELDS).forEach((k,n)=>{if(p[k])put(n===0||n>=4?"uppreserve1":"uppreserve2",n,p[k])})
   }
   return v
 }
 function preview(c,q){
   const candidate={...c,b:[...c.b],ds:c.ds.map(d=>({...d}))};install(candidate,q);
   const a=income(c),b=income(candidate),delta={};
   for(const k of keys(YIELDS))if(a[k]!==b[k])delta[k]=b[k]-a[k];
   const now=report(c),then=report(candidate);
   for(const k of ["housing","amenity","route"])if(then.totals[k]!==now.totals[k])delta[k]=then.totals[k]-now.totals[k];
   const reach=plants[asPlant(q)]?["forge",6]:areas[q];
   return {delta,before:now,after:then,affected:reach?towns(c.f).filter(t=>dist(candidate.ds.find(d=>d.k===reach[0])?.i??c.i,t.i)<=reach[1]).map(t=>HexNames.city(t.name)):[]}
 }
 const names={...YIELDS,amenity:"Amenities",housing:"Housing",route:"Trade routes"};
 const text=v=>Object.entries(v).map(([k,x])=>names[k]+(x>=0?" +":" ")+x).join(" · ");
 function hint(c,q){
   if(!upgrades[q]&&!local[q]&&!areas[q]&&q!=="hydroDam"&&!plants[asPlant(q)])return "";
   const a=preview(c,q),p=a.after.power;
   const supply=p.demand||p.hydro?" · Power "+p.supply+"/"+p.demand+(p.supply<p.demand?" (shortfall)":""):"";
   const fuel=plants[asPlant(q)]?.fuel,estimate=a.after.fuels?.[fuel];
   let balance="";
   if(estimate){
     const tech=Resource14.defs[fuel].tech;
     if(!has(c.f,tech))balance="Research "+TECH[tech][0]+" to reveal the fuel.";
     else if(!estimate.stock&&!estimate.produced)balance="No "+GOODS[fuel]+" available. This plant cannot supply Power yet.";
     else balance="Empire-wide "+GOODS[fuel]+": "+estimate.stock+" + "+estimate.produced+" − "+estimate.spent+" → "+estimate.next;
   }
   return '<small class="mint">Net change here: '+(text(a.delta)||"None")+(a.affected.length?" · Affects "+a.affected.length+" cities (best bonus only)":"")+supply+(balance?"<br>"+balance:"")+"</small>"
 }
 function panel(c){
   const r=report(c),p=r.power;
   if(!p)return "";
   const pieces=[],worked=new Map();
   const built=[...list(c)].filter(q=>Object.hasOwn(ITEMS,q)).map(q=>CIV.name(c.f,q));
   if(built.length)pieces.push("<b>Built</b> "+built.join(", "));
   for(const i of workers(c))tile(c,i,c.ds,G.map[i].imp,[],(q,n,x)=>{
     const a=worked.get(q)||{},key=keys(YIELDS)[n];a[key]=(a[key]||0)+x;worked.set(q,a)
   });
   for(const a of r.rows){
     const source=a.radius?" · "+a.source+" "+a.distance+"/"+a.radius+" tiles":"";
     pieces.push(CIV.name(c.f,a.q)+source+(a.powered?" · powered":"")+(a.tech?" · "+a.tech:"")+(a.shared?" / shared with Lighthouse":"")+(a.copy?" · matches adjacency":"")+" "+text(a.delta))
   }
   for(const [q,v] of worked)pieces.push(CIV.name(c.f,q)+" · worked tiles: "+text(v));
   for(const x of r.skipped)pieces.push(x.source+" · "+CIV.name(c.f,x.q)+" already covered; no stacking");

   if(p.demand||p.supply||has(c.f,"foundry")){
     pieces.unshift("Supply "+p.supply+" / Demand "+p.demand+(p.demand?p.powered?" · powered":" · shortage, base yields only":"")+"<br>Local hydro "+p.hydro);
     for(const x of p.flows)pieces.push(x.source+" · "+CIV.name(c.f,x.q)+" ("+x.distance+(x.distance===1?" tile): ":" tiles): ")+x.amount+" Power");
     for(const k of ["coal","oil","uranium"]){
       if(!has(c.f,Resource14.defs[k].tech))continue;
       const u=r.fuels[k];
       pieces.push(GOODS[k]+" stock "+u.stock+"/"+u.cap+" · extraction +"+u.produced+" · power −"+u.spent+" → "+u.next+" ("+u.unit+" Power each)")
     }
   }
   if(!pieces.length)return "";
   return '<details class="box"><summary class="gold" style="cursor:pointer">Building ledger · '+(p.demand?"Power "+p.supply+"/"+p.demand:"Local & regional")+'</summary><small style="display:block;line-height:1.8">'+pieces.join("<br>")+"</small></details>"
 }
 return {local,powered,areas,rivals,plants,conversions,conflicts,alternatives,currentPlant,hasBuilding,install,list,grid,settle,deposit,report,tile,preview,panel,hint}
})();
const SPECIALS={
 holy:[["Shrine","astrology","+2 Faith."],["Temple",null,"+4 Faith. Faith can only be accumulated."]],
 entertainment:[["Arena",null,"+1 Culture and +2 Amenities."],["Zoo",null,"Within 6 tiles: +1 Amenity in friendly cities. +1 Science per Rainforest worked here."]],
 waterpark:[["Ferris Wheel",null,"+3 Culture and +2 Amenities."],["Aquarium",null,"Within 9 tiles: +1 Amenity in friendly cities. +1 Science per coastal resource or Reef worked here."]],
 aerodrome:[["Hangar","flight","+2 Production."],["Airport","advancedFlight","+4 Production. +2 more with 1 Power. Airlifts are not simulated."]],
 preserve:[["Grove",null,"Unimproved adjacent tiles: Charming grants +1 Food and Faith. Breathtaking grants +2 Food, Faith and Culture."],["Sanctuary",null,"Unimproved adjacent tiles: Charming grants +1 Science and Gold. Breathtaking grants +2 Science, Gold and Production."]],
 college:[["University","education","+4 Science and +1 Housing."],["Research Lab","chemistry","+3 Science. +5 more with 3 Power."]],
 forge:[["Factory","foundry","Within 6 tiles: +3 Production in friendly cities. +3 more with 2 Power. Factories do not stack."]],
 harbor:[["Lighthouse","celestialNavigation","+1 Food per worked Coast. +1 Housing, plus 2 for a coastal City Center. Adds 1 Trade Route, shared with a Market here."],["Shipyard","massProduction","+1 Food. Adds Production equal to Harbor Gold adjacency, plus 1 Production per worked unimproved Coast tile."]],
 theatre:[["Amphitheater",null,"+2 Culture."],["Art Museum",null,"+2 Culture. Cannot coexist with an Archaeological Museum."]],
 camp:[["Barracks","bronze","+1 Production and +1 Housing. Cannot coexist with a Stable."],["Armory","militaryEngineering","+3 Production."]],
 commercial:[["Bank","banking","+5 Gold."],["Stock Exchange","economics","+4 Gold. +7 more with 3 Power."]]
};
ITEMS.builder=["Builder",26,null,"Starts with 3 charges. Improve tiles and develop resources.",2,1,8];
ITEMS.water=["Granary",30,"pottery","+1 Food and +2 Housing."];
const upgrades={};
for(const k of keys(SPECIALS))SPECIALS[k].forEach(([name,tech,effect],index)=>{
 const level=index+1,q="up"+k+level;upgrades[q]={k,level};
 ITEMS[q]=[name,level===1?32:60,tech,ZONES[k][0]+" · "+effect]
});
Object.assign(upgrades,{stable:{k:"camp",level:1,alternate:true},artifactMuseum:{k:"theatre",level:2,alternate:true}});
Object.assign(ITEMS,{
 stable:["Stable",32,"horsebackRiding","Encampment · +1 Production and +1 Housing. Cannot coexist with Barracks."],
 artifactMuseum:["Archaeological Museum",60,null,"Theater Square · +2 Culture. Cannot coexist with an Art Museum. Great Works are not simulated."],
 broadcast:["Broadcast Center",85,"radio","Theater Square · Requires either museum. +2 Culture. +4 more with 3 Power."],
 militaryAcademy:["Military Academy",80,"militaryScience","Encampment · +4 Production and +1 Housing."],
 stadium:["Stadium",88,null,"Entertainment Complex · +1 Amenity in friendly cities within 6 tiles. +2 more with 2 Power. Does not stack."],
 aquaticsCenter:["Aquatics Center",88,null,"Water Park · +1 Amenity in friendly cities within 9 tiles. +2 more with 2 Power. Does not stack."],
 foodMarket:["Food Market",72,"replaceableParts","Neighborhood · +4 Food. +2 more with 1 Power. Cannot coexist with a Shopping Mall."],
 shoppingMall:["Shopping Mall",72,null,"Neighborhood · +2 Gold and +1 Amenity. Doubled with 1 Power. Cannot coexist with a Food Market."],
 sewer:["Sewer",48,"sanitation","City Center · +2 Housing."],
 seaport:["Seaport",85,"electricity","Harbor · +2 Food, +2 Gold and +1 Housing. +2 Gold per worked Coast tile."],
 hydroDam:["Hydroelectric Dam",83,"electricity","Dam · Supplies 6 clean Power to this city only."],
 coalPlant:["Coal Power Plant",82,"foundry","Industrial Zone · Adds its adjacency as local Production. 4 Power per Coal within 6 tiles. One plant bonus per city."],
 convertCoal:["Convert to Coal Power",41,"foundry","Replaces the existing plant on completion. Industrial Zone · Adds its adjacency as local Production. 4 Power per Coal within 6 tiles. One plant bonus per city."],
 oilPlant:["Oil Power Plant",98,"electricity","Industrial Zone · +3 Production within 6 tiles. 4 Power per fuel. One plant bonus per city."],
 convertOil:["Convert to Oil Power",49,"electricity","Replaces the existing plant on completion. Industrial Zone · +3 Production within 6 tiles. 4 Power per fuel. One plant bonus per city."],
 nuclearPlant:["Nuclear Power Plant",131,"nuclearFission","Industrial Zone · +4 Production and +3 Science within 6 tiles. 16 Power per fuel. One plant bonus per city."],
 convertNuclear:["Convert to Nuclear Power",66,"nuclearFission","Replaces the existing plant on completion. Industrial Zone · +4 Production and +3 Science within 6 tiles. 16 Power per fuel. One plant bonus per city."]
});
const upReady=(c,q)=>!upgrades[q]||c.ds.some(d=>d.k===upgrades[q].k&&(d.tier||0)===upgrades[q].level-1);
const ordinary=q=>!zoned(q)&&!Wonders.is(q);
function cityReady(c){
 return c.q!=="trade"&&c.work>=ITEMS[c.q][1]
}
function goodSave(s){
 let val=n=>Number.isInteger(n)&&n>=0&&n<1e6;
 const stocks=keys(stockDefaults14()),luxes=Resource14.ids("luxury"),imps=["",...keys(IMP)];
 const plants=k=>Object.hasOwn(Buildings12.plants,k),convert=k=>Object.hasOwn(Buildings12.conversions,k);
 const validPowerJobs=c=>{
    const installed=c.b.filter(plants),jobs=[c.q,...c.queue].filter(k=>plants(k)||convert(k));
    if(c.b.some(convert)||installed.length>1||jobs.length>1)return false;
    return !jobs.length||(plants(jobs[0])?!installed.length:!!installed.length&&installed[0]!==Buildings12.conversions[jobs[0]]);
 };
 return s.map.every((t,i)=>imps.includes(t.imp)&&(t.imp!=="quarry"||Resource14.defs[Resource14.raw(i,s)]?.imp==="quarry")&&(!t.stone||!t.imp||t.imp==="quarry")&&(t.claim===-1||s.cities.some(c=>c.i===t.claim&&c.land.includes(i))))&&s.ps.every(p=>(p.coal12===undefined||val(p.coal12))&&stocks.every(k=>val(p.stock[k]))&&luxes.every(k=>typeof p.support[k]==="boolean"&&typeof p.lux[k]==="boolean"))&&
 s.cities.every(c=>Array.isArray(c.queue)&&c.queue.length<=4&&validPowerJobs(c)&&c.queue.every(k=>typeof k==="string"&&Object.hasOwn(ITEMS,k)&&!Wonders.is(k))&&
 Array.isArray(c.land)&&c.land.length<=36&&c.land.every(i=>Number.isInteger(i)&&s.map[i]?.claim===c.i&&dist(c.i,i)<=3)&&
 Array.isArray(c.locks)&&c.locks.length<=13&&c.locks.every(i=>c.land.includes(i))&&typeof c.focus==="string"&&Object.hasOwn(JOB,c.focus)&&[1,2,3].includes(c.radius)&&c.ds.every(d=>[0,1,2].includes(d.tier)&&(d.alternate===undefined||d.alternate==="stable"&&d.k==="camp"&&d.tier>=1||d.alternate==="artifactMuseum"&&d.k==="theatre"&&d.tier===2))&&!(c.b.includes("shoppingMall")&&c.b.includes("foodMarket")))&&
 s.units.every(u=>u.type!=="builder"||[1,2,3,4,5,6,7].includes(u.uses))&&DEAL.valid(s)&&Wonders.valid(s)
}


function aiLabour(c,threat){
 const f=c.f,cs=towns(f),a=army(f),p=G.ps[f],start=q=>!!q&&buildable(c,q)&&switchTo(c,q);
 const count=q=>cs.filter(n=>n.q===q).length,trained=a.filter(v=>!civilian(v)).length;
 const defend=()=>[defensiveUnit(c,trained,threat),"bow","spear","guard"].some(q=>canPay14(f,q)&&start(q));
 if(threat&&trained<3&&defend())return true;
 if(SpaceFlight.ai(c))return true;
 if(cs.length<3+Math.max(0,landscale(G.size))+Number(FA[f].style==="expansion")&&!count("settler")&&!a.some(u=>u.type==="settler")&&G.turn<45*tempo&&start("settler"))return true;
 if(!c.ds.length&&aiZone(c))return true;
 if(c.ds.some(d=>d.k==="theatre"&&d.tier===0)&&(!threat||trained>=2)&&start("uptheatre1"))return true;
 if(threat&&!done(c,"wall")&&start("wall"))return true;
 if(c.pop>=homes(c)&&!done(c,"water")&&start("water"))return true;
 if(!threat&&G.turn>=7&&Wonders.ai(c))return true;
 if(trained<(G.mode===2?5:3)&&!threat&&cs.indexOf(c)===0&&defend())return true;
 if((!threat||trained>=3)&&keys(upgrades).filter(q=>canPay14(f,q)).some(start))return true;
 if(!threat){
   if(c.pop>=homes(c)&&start("sewer"))return true;
   const plant=Buildings12.currentPlant(c);
   if(plant!=="nuclearPlant"&&stock14(f,"uranium")>0&&start(plant?"convertNuclear":"nuclearPlant"))return true;
   if((!plant||plant==="coalPlant"&&!stock14(f,"coal"))&&stock14(f,"oil")>0&&start(plant?"convertOil":"oilPlant"))return true;
   if(["hydroDam","coalPlant","seaport","broadcast","foodMarket","stadium","aquaticsCenter","militaryAcademy"].some(start))return true;
   if(aiZone(c))return true
 }
 if(!a.some(u=>u.type==="builder")&&!count("builder")&&c.land.some(i=>allowedImp(f,i)&&Resource14.known(i,f))&&start("builder"))return true;
 if(mood(c)<0&&start("market"))return true;
 if(start("shop"))return true;
 if(trained<Math.min(12,cs.length+(armyStyle(f)?4:3)+G.mode)&&defend())return true;
 if(!threat&&FA[f].style==="economy"&&routeNum(f)>0&&!count("caravan")&&!a.some(u=>u.type==="caravan")&&G.turn%5===f%5&&start("caravan"))return true;
 return ["school","observ","farm","wall","market","trade"].some(start)
}
function aiPlan3(f){
 DEAL.ai?.(f);aiPolicy(f);
 let p=G.ps[f];if(typeof RESEARCH!=="undefined")RESEARCH.ai(f);else if(!p.target)p.target=keys(TECH).find(t=>available(f,t))||"";
 if(typeof ringAI==="function"&&(G.turn+f)%3===0)for(let c of towns(f))if(ringAI(c))break;
 for(let c of towns(f)){
   const threat=G.units.some(u=>war(f,u.f)&&!civilian(u)&&dist(c.i,u.i)<=2);
   c.focus=c.pop<3||c.hunger||income(c).food<0?"food":FA[f].style==="science"&&!has(f,"power")&&c.pop>4?"sci":"prod";
   if(c.q==="trade")aiLabour(c,threat);
   if(((G.mode===2&&threat&&["guard","heavy","wall","spear","bow"].includes(c.q))||(FA[f].style==="economy"&&c.q!=="trade"&&!SpaceFlight.is(c.q)&&c.q!=="spaceport"&&!Wonders.is(c.q)&&p.gold>hurry(c)+45))&&!buildBlock(c,c.q,{current:true})&&hurry(c)<=p.gold&&canPay14(f,c.q)&&(!ITEMS[c.q][4]||place(c)!==undefined)){
     p.gold-=hurry(c);c.work=ITEMS[c.q][1];spawn(c)
   }
 }
}
