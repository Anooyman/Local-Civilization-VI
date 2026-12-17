"use strict";
// 离线版《文明 VI》 | 原创离线 4X 规则。坐标采用 odd-r 偏移；模拟与视图独立。
// crystal 是地理生成器沿用的内部编号，地块本身是不能穿越的山脉。
const LAND={sea:["海洋",1,0,0],grass:["草原",2,0,0],forest:["树林",1,1,0],sand:["沙漠",0,0,0],hill:["丘陵",1,2,0],crystal:["山脉",0,0,0]};
const featureLabel=t=>({rainforest:"雨林",reef:"礁石",geothermal:"地热裂缝"})[t?.feature]||(t?.seaResource==="fish"?"鱼":t?.stone?"石材":t?.floodplain?"泛滥平原":null);
const terrainLabel=t=>featureLabel(t)||LAND[t.type][0];
const TECH={};
const ITEMS={
 settler:["开拓者",22,null,"在距各城至少 3 格的空地建城，消耗 2 点移动力。生产需要至少 2 人口，完工时消耗 1 人口。",2,1,7],
 scout:["侦察兵",16,null,"移动快，林丘不减速，视野更远。",3,4,10],
 guard:["勇士",22,null,"适合防守和近战进攻。",2,6,14],
 heavy:["剑士",35,"iron","坚韧的主力，攻城伤害 +2。",2,8,18],
 farm:["纪念碑",15,null,"本城文化 +2（不模拟忠诚度波动）。"],
 shop:["工作坊",35,"apprenticeship","工业区建筑；生产力 +3。"],
 school:["图书馆",36,"lens","学院建筑；科技值 +2。"],
 market:["市场",18,"currency","商业中心建筑；固定金币 +2，不受相邻加成翻倍影响。与同城灯塔共用 1 条额外商路。"],
 wall:["城墙",25,"bastion","城防上限 +10，反击 +2，完工恢复 10 城防。"],
 observ:["水磨",26,"wheel","河畔城市可建；食物和生产力各 +1。"],
 satelliteLaunch:["发射地球卫星",90,"power","揭示世界地形。尚未发现的城市、单位仍受视野限制。"],
 moonLanding:["启动登月计划",120,"satellites","登月后一次性获得每回合科技值 10 倍的文化。"],
 marsColony:["启动火星殖民",150,"nanotech","在火星建立基地，为系外行星探索做准备。"],
 exoplanet:["系外行星探索",180,"smartMaterials","派出以每回合 1 光年行进的飞船，抵达目标时获胜。"],
 trade:["待选择生产",0,null,"尚未分配生产任务。"]
};
const ROUTES={science:"科技胜利",conquest:"征服胜利",points:"分数胜利",out:"文明覆灭"};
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
 const c={f,i,name:FA[f].towns[n]||FA[f].flag+"湾"+n,pop:home?2:1,ds:[],site:-1,wonders:[],land:[],locks:[],focus:"auto",radius:0,queue:[],qsites:{},landCulture:0,landSteps:0,zoneRecord:0,food:0,b:[],q:home?"guard":"trade",work:0};
 c.hp=maxcity(c);G.cities.push(c);gatherLand(c);CIV.found(c,home||first);
 if(!home&&!f)note(first?"建立首都「"+c.name+"」。你可以选择科技、市政和首项生产。":"建立「"+c.name+"」。请指定生产。");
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
 if(!c||!Object.hasOwn(ITEMS,q))return {text:"项目无效",kind:"city",key:""};
 if(q==="trade")return null;
 if(q==="settler"&&c.pop<2)return {kind:"population",key:q,text:"需要至少 2 人口，完工时消耗 1 人口。"};
 if(q==="observ"&&!G.map[c.i].river)return {text:"市中心须临河",kind:"terrain",key:"river"};
 if(done(c,q))return {text:"本城已经建造了这个项目",kind:"city",key:""};
 if(q==="galley"&&!adj[c.i].some(i=>G.map[i].type==="sea"))return {text:"须在海岸城市建造",kind:"city",key:""};
 if(typeof RESEARCH!=="undefined"){
   const pending=RESEARCH.requirements(c,q,{current});
   const permit=false;
   const gate=pending.find(e=>!permit||!["building","district"].includes(e.kind));if(gate)return gate;
 }else if(ITEMS[q][2]&&!has(c.f,ITEMS[q][2]))return {text:"需要科技："+TECH[ITEMS[q][2]][0],kind:"tech",key:ITEMS[q][2]};
 if(!upReady(c,q)){
   const d=upgrades[q],base=d.level===2?"up"+d.k+"1":d.k;
   return {text:"本城先建："+CIV.name(c.f,base),kind:"build",key:base};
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
 const t=G.map[i];if(!t||t.type==="sea")return "只能在陆地建城";
 if(t.type==="crystal"||t.feature==="geothermal")return "山脉或地热裂缝上不能建城";
 if(holding(i))return "这里是"+Intel.territory(holding(i));
 if(Wonders.at(i))return "不能占用世界奇观";
 if(Resource14.known(i,f))return "不能移除资源来建立城市";
 if(t.s)return "村庄尚未访问";
 if(G.cities.some(c=>dist(c.i,i)<3))return "与现有城市至少相隔三格";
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
 return (t.river?"河畔":coast?"临海":"内陆")+" · 初始住房 "+base+" · 地块 "+food+" 粮 / "+prod+" 产能";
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
function finish(f,route){if(G.end)return;G.end={f,route};note((f<0?"我方":getname(f))+" · "+ROUTES[route])}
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
   if(report){Intel.recordCity(c);if(Intel.met(f)&&Intel.met(prev))note(getname(f)+"攻占了"+getname(prev)+"的"+c.name+"。")}alive()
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
   line="遗物入藏"+palace.name+"宫殿 · 每回合 +"+VILLAGE_RELIC_FAITH+" 信仰值";
 }else if(kind==="tech"||kind==="civic"){
   const list=kind==="tech"?tech:civic,id=list[Math.floor(rand()*list.length)];
   const reward=boost.villageBoost(f,kind,id);
   line=(kind==="tech"?"尤里卡":"鼓舞")+" · "+reward.name+"（节省 "+reward.saved+" "+(kind==="tech"?"科技值":"文化值")+"）";
 }else{
   const gain=[25,40,60][Math.floor(rand()*3)];
   p.gold+=gain;line="+"+gain+" 金币"
 }
 if(!f)note("部落村庄赠礼（"+(X(i)+1)+" / "+(Y(i)+1)+"）："+line+"。");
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
   let msg=getname(u.f)+unitName(u)+" → "+(v?getname(v.f)+unitName(v):c.name)+"：造成 "+shownHit+"，反击 "+shownLoss;
   if(lethal)msg+="，守方溃散";if(dead)msg+="，攻方溃散";note(msg+"。")
 }
 researchEvent(u.f,"attack",u.type);if(lethal)researchEvent(u.f,"victory",u.grade?"grade:"+u.type:u.type);
 if(lethal)G.units.splice(G.units.indexOf(v),1);
 else if(v&&typeof Tactics!=="undefined")Tactics.interrupted?.(v);
 if(dead)G.units.splice(G.units.indexOf(u),1);
 if(target.hp<=0&&(!v||!c)){
   if(!dead&&!ranged&&canNavigate(u,i))acquire(u,i);
   else if(c)c.hp=1; // 远程压制城防，城市仍需近战进入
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
 if(!c.f)note(c.name+"完成「"+CIV.name(c.f,q)+"」，转入"+CIV.name(c.f,c.q)+"。");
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
     if(!f)note("研究完成："+TECH[t][0]+"。");
   }
 }
 if(era(f)>stage){CIV.onEra(f,stage,era(f));if(!f)note("进入"+ERAS[era(f)][0]+"。")}
 for(let c of towns(f)){
   const t=rates.get(c.i);ringTurn(c,t.culture);
   if(t.food<0&&c.pop>1){
     c.food=Math.max(0,c.food+t.food);
     c.hunger=c.food?0:(c.hunger||0)+1;
     if(c.hunger>=3){
       c.hunger=0;c.pop--;c.hp=Math.min(c.hp,maxcity(c));c.locks=c.locks.slice(0,c.pop);
       if(!f)note(c.name+"连续缺粮，人口降到 "+c.pop+"。既有区划及原已批准工程保留。");
     }
   }else{
     c.hunger=0;
     if(c.pop<13){
       c.food+=t.grow;
       if(c.food>=need(c)){
         c.food-=need(c);c.pop++;gatherLand(c);
         if(typeof RESEARCH!=="undefined")RESEARCH.survey(f);
         if(!f)note(c.name+"的人口增长到 "+c.pop+([4,7,10,13].includes(c.pop)?"，专业区名额 +1。":"。"))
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
 if(!c||c.f||G.end)return "仅可加速己方城市";
 if(Wonders.is(c.q)||c.q==="trade"||SpaceFlight.is(c.q)||c.q==="spaceport")return "该项目不支持金币加速";
 const gate=buildBlock(c,c.q,{current:true});if(gate)return gate.text;
 if(!canPay14(c.f,c.q))return "战略资源不足";
 if(ITEMS[c.q][4]&&place(c)===undefined)return "城市附近没有部队出场空格";
 if(hurry(c)>G.ps[0].gold)return "金币不足";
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
 college:["学院","sci",0,24,"每座相邻山脉 +1 科技值；每处礁石、地热裂缝 +2。每 2 格雨林或每 2 个区域另计 +1。","#9eddec"],
 forge:["工业区","prod",0,26,"每座相邻水渠、堤坝、运河 +2 生产力，每处采石场或战略资源 +1。矿山、伐木场、区域分别每 2 个 +1。","#ffae78"],
 harbor:["港口","gold",0,19,"设于邻陆浅海。每个相邻市中心 +2 金币，每处海洋资源 +1，每 2 个区域 +1。","#f4d57d"],
 theatre:["剧院广场","culture",0,20,"每座相邻奇观、娱乐中心或水上乐园 +2 文化，每 2 个区域 +1。","#eab0cd"],
 orchard:["水渠","food",0,19,"紧邻市中心，引自山脉或河流；无淡水城市的水源住房补至 6，已有淡水则 +2 住房。邻地热裂缝 +1 宜居度。","#c5e294"],
 camp:["军营","prod",0,28,"须与市中心隔开，军营建筑可增加生产力。","#d6b595"],
 commercial:["商业中心","gold",0,25,"临河 +2 金币，每座相邻港口 +2，每 2 个区域 +1。","#f7d86a"],
 entertainment:["娱乐中心","culture",0,25,"本城 +1 宜居度，相邻剧院广场 +2 文化。与水上乐园互斥。","#e69b82"],
 dam:["堤坝","food",0,40,"在河流穿过两条边的泛滥平原上建造，每条河只能建成一座。本城 +3 住房、+1 宜居度，相邻工业区 +2 生产力。","#85cbe2"],
 canal:["运河","prod",0,40,"在平地开凿直线或转 60° 的双口航道，连接两处水域或水域与本城市中心。建成后海军可通过，相邻工业区 +2 生产力。","#82d7cf"],
 holy:["圣地","faith",0,24,"每座相邻山脉 +1 信仰值；每 2 格树林、每 2 个区域分别 +1。不计雨林。本版仅累计信仰值。","#f3edd9"],
 plaza:["市政广场","culture",0,18,"全国限 1 座。相邻的产出型区域各获 +1 对应产出，广场本身也计入相邻区域数。","#e7ae8f"],
 waterpark:["水上乐园","culture",0,25,"设于邻陆浅海。本城 +1 宜居度，相邻剧院广场 +2 文化。与娱乐中心互斥。","#81dded"],
 neighborhood:["社区","food",0,32,"不占专业区名额。按本格魅力提供 2 至 6 住房；食品市场或购物商场二选一。","#f1d697"],
 preserve:["保护区","faith",0,24,"不能紧邻市中心。住房 0 至 3；收纳三环内相邻的中立地块，相邻魅力 +1。古树林和避难所强化相邻迷人或惊艳的未改良地块。","#94dfa2"],
 aerodrome:["航空港","prod",0,45,"须在平坦陆地建造，邻格魅力 −1。可建造机库和机场增加产能；本版没有空军作战。","#93bfda"],
 spaceport:["宇航中心","sci",0,120,"仅限平坦陆地；用于太空项目，不占专业区名额。","#bdd5ed"]
};
const YIELDS={food:"粮",prod:"产能",sci:"科技值",gold:"金币",culture:"文化",faith:"信仰值"};
for(let k of Object.keys(ZONES)){
 const z=ZONES[k];ITEMS[k]=[z[0],z[3],null,z[4]]
}
const ERAS=["远古时代","古典时代","中世纪","文艺复兴时期","工业时代","现代","原子能时代","信息时代","未来时代"].map((t,i)=>[t,0,0]);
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
     put("种植园",im("plantation"),2);put("农场",im("farm"),1,2);
   }else{
     put("山脉",type("crystal"));put("礁石",feature("reef"),2);put("地热裂缝",feature("geothermal"),2);
     put("雨林",feature("rainforest"),1,2)
   }
 }else if(k==="holy"){
   const woods=count(n=>n.open&&n.t.type==="forest"&&n.t.feature!=="rainforest");
   put("山脉",type("crystal"));put("树林",woods,1,2);
   if(civ==="norway"&&(extra.find(e=>e.i===d.i)||d).tier>=2)put("木板教堂 · 树林",woods);
 }else if(k==="theatre"){
   put("奇观",count(n=>n.wd),2);put("娱乐中心",zones("entertainment"),2);put("水上乐园",zones("waterpark"),2);
   if(civ==="greece")put("市中心额外",centers)
 }else if(k==="harbor"){
   put("市中心",centers,2);put("海洋资源",count(n=>n.open&&n.t.type==="sea"&&n.t.seaResource));
 }else if(k==="commercial"){
   put("临河",Number(G.map[d.i].river),2);
   if(civ==="mali")put("圣地",zones("holy"),2);else put("港口",zones("harbor"),2);
 }else if(k==="forge"){
   put("水渠 / 浴场",zones("orchard"),2);put("堤坝",zones("dam"),2);put("运河",zones("canal"),2);
   put("采石场",im("quarry"));put("战略资源",count(n=>Resource14.defs[f?Resource14.known(n.pos,f):Resource14.visible(n.pos,f)]?.kind==="strategic"));
   put("矿山",im("mine")+im("saltern"),1,2);put("伐木场",im("mill"),1,2);
 }
 put("市政广场",zones("plaza"));
 put(centers?"区域（含市中心）":"区域",districts,1,civ==="japan"||k==="theatre"&&civ==="greece"?1:2);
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
     if(before!==after)out.push({city:own.name,i:own.i,k:d.k,name:CIV.name(own.f,d.k),yield:"住房",before,after});
   }
   if(!DOUBLE_ZONE[d.k])continue;
   const before=zoneBreakdown(d,own.ds,own).amount,after=zoneBreakdown(d,[...own.ds,{k,i}],own).amount;
   if(before!==after)out.push({city:own.name,i:own.i,k:d.k,name:CIV.name(own.f,d.k),yield:YIELDS[ZONES[d.k][1]],before,after})
 }
 return out
}
function zoneCaption(c,d,ds=c.ds){
 if(homeDistrict12(d.k))return appealLabel12(c,d.k,d.i,ds);
 if(!DOUBLE_ZONE[d.k])return d.k==="camp"?"不提供相邻加成":CIV.describe(c.f,d.k);
 const {parts,base,amount,rate}=zoneBreakdown(d,ds,c);
 const data=parts.map(p=>p.name+" ×"+p.count+(p.per>1?"（每 "+p.per+" 个 +"+p.each+"）":"")+" +"+p.value);
 return "相邻加成："+YIELDS[ZONES[d.k][1]]+" +"+amount+(rate>1?"（"+base+" × 2）":"")+(data.length?" · "+data.join(" · "):"")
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
 if(!f)note("施行政策："+p.pol.map(k=>CARDS[k][0]).join("、")+(fee?"（−"+fee+" 金币）":"")+"。");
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
const relationName={peace:"和平",war:"交战",trade:"通商",truce:"停战"};
const diplomacyCost=(f,move)=>({trade:12,gift:15,war:0,peace:Math.max(14,32+4*(army(f).length-army(0).length))+rel(0,f).peaces*[4,15,34][G.mode]})[move];
function alarm(f){
 if(!G.mode)return false;
 const a=G.ps[0];
 return !!a.mission||
 (G.mode===2&&armyStyle(f)&&towns(0).length>=3&&G.turn>=11*tempo)||has(0,"power")
}
function noDeal(f,kind){
 if(!Intel.met(f))return "尚未接触该文明";
 const r=rel(0,f);
 if(G.end||!towns(f).length)return "已结束";
 if(kind==="gift")return r.state==="war"?"战时不可赠礼":r.att>=80?"好感充足":G.ps[0].gold<15?"金币不足":"";
 if(kind==="peace")return r.state!=="war"?"没有交战":G.turn<r.since+2?"交战满 2 回合后可议和":G.ps[0].gold<diplomacyCost(f,kind)?"金币不足":"";
 if(r.state!=="peace")return "现有条约期间不可更换";
 if(kind==="war")return "";
 if(kind==="trade"&&typeof RESEARCH!=="undefined"&&!RESEARCH.tradeUnlocked(0))return "研究市政「对外贸易」后可开通商路";
 if(kind==="trade"&&(alarm(f)||has(0,"power")))return "对手拒绝和领先者续约";
 if(kind==="trade")return G.turn<r.cool?"第 "+r.cool+" 回合可续约":r.att<15?"好感需达到 15":routeNum(0)>=routeLimit(0)?"商路已满":routeNum(f)>=routeLimit(f)?"对方商路已满":G.ps[0].gold<12?"金币不足":"";
 return "无效行动"
}
function stateSet(f,state,time=0){
 let r=rel(0,f);r.state=state;if(state==="war")DEAL.cancel(0,f);r.since=G.turn;r.until=time?G.turn+time:0;
 note("与"+getname(f)+"的关系变为「"+relationName[state]+"」。")
}
function accord(f,kind){
 if(!opponents.includes(f)||noDeal(f,kind))return false;
 let r=rel(0,f),cost=diplomacyCost(f,kind);
 G.ps[0].gold-=cost;if(kind!=="trade")G.ps[f].gold+=cost;
 if(kind==="trade"){stateSet(f,"trade",6);r.att=Math.min(90,r.att+6);researchEvent(0,"trade");researchEvent(f,"trade")}
 if(kind==="gift"){r.att=Math.min(90,r.att+20);note("赠礼给"+getname(f)+"，好感提升。")}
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
const GOODS=Object.fromEntries(keys(Resource14.defs).map(k=>[k,Resource14.name(k,false)]));
const IMP={farm:"农场",mine:"矿山",mill:"伐木场",plantation:"种植园",saltern:"盐矿",quarry:"采石场",pasture:"牧场",camp:"营地",fishery:"渔船",oilWell:"油井"};
const JOB={auto:"均衡",food:"粮食",prod:"产能",sci:"科技值",gold:"金币",resource:"资源"};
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
 if(!u.f)note(c.name+"建成"+IMP[t.imp]+(rate14(k)?"，每回合自动获得 "+rate14(k)+" "+GOODS[k]:"")+"。");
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
       else a.flows.push({tile:r.i,q:r.q,source:r.c.name,distance:n,amount})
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
     hits.push({q:r.q,radius:6,distance,source:r.c.name,sourceI:r.c.i,sourceTile:r.i,delta,copy:!r.bonus})
   }
   if(hits.length){
     hits.sort((x,y)=>y.delta.prod-x.delta.prod||(y.delta.sci||0)-(x.delta.sci||0)||x.distance-y.distance||x.sourceI-y.sourceI);
     row(hits[0].q,hits[0].delta,hits[0]);out.skipped.push(...hits.slice(1))
   }
   if(present.has("upforge1")&&G.ps[c.f].civ==="japan"&&has(c.f,"electricity"))row("upforge1",{culture:4},{tech:"电力"});
   for(const [q,[zone,radius,yieldKey,base]] of Object.entries(areas)){
     const hits=[];
     for(const a of g.by.values()){
       if(!a.present.has(q))continue;
       const d=a.zones.find(d=>d.k===zone);if(!d)continue;
       const distance=dist(d.i,c.i);if(distance>radius)continue;
       const add=a.powered&&(q==="upforge1"&&G.ps[c.f].civ==="japan"?5:powered[q]?.[1]?.[yieldKey])||0;
       hits.push({q,radius,distance,source:a.c.name,sourceI:a.c.i,sourceTile:d.i,delta:{[yieldKey]:base+add},powered:add>0})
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
   return {delta,before:now,after:then,affected:reach?towns(c.f).filter(t=>dist(candidate.ds.find(d=>d.k===reach[0])?.i??c.i,t.i)<=reach[1]).map(t=>t.name):[]}
 }
 const names={...YIELDS,amenity:"宜居度",housing:"住房",route:"商路上限"};
 const text=v=>Object.entries(v).map(([k,x])=>names[k]+(x>=0?" +":" ")+x).join(" · ");
 function hint(c,q){
   if(!upgrades[q]&&!local[q]&&!areas[q]&&q!=="hydroDam"&&!plants[asPlant(q)])return "";
   const a=preview(c,q),p=a.after.power;
   const supply=p.demand||p.hydro?"　电力 "+p.supply+"/"+p.demand+(p.supply<p.demand?"（不足）":""):"";
   const fuel=plants[asPlant(q)]?.fuel,estimate=a.after.fuels?.[fuel];
   let balance="";
   if(estimate){
     const tech=Resource14.defs[fuel].tech;
     if(!has(c.f,tech))balance="研究「"+TECH[tech][0]+"」后才可发现对应燃料。";
     else if(!estimate.stock&&!estimate.produced)balance="当前没有"+GOODS[fuel]+"，建成后暂时不能发电。";
     else balance="全国"+GOODS[fuel]+"：库存 "+estimate.stock+" + 开采 "+estimate.produced+" − 发电 "+estimate.spent+" → "+estimate.next;
   }
   return '<small class="mint">本城净变动：'+(text(a.delta)||"暂无")+(a.affected.length?"　覆盖 "+a.affected.length+" 城（同类取优）":"")+supply+(balance?"<br>"+balance:"")+"</small>"
 }
 function panel(c){
   const r=report(c),p=r.power;
   if(!p)return "";
   const pieces=[],worked=new Map();
   const built=[...list(c)].filter(q=>Object.hasOwn(ITEMS,q)).map(q=>CIV.name(c.f,q));
   if(built.length)pieces.push("<b>已建</b>　"+built.join("、"));
   for(const i of workers(c))tile(c,i,c.ds,G.map[i].imp,[],(q,n,x)=>{
     const a=worked.get(q)||{},key=keys(YIELDS)[n];a[key]=(a[key]||0)+x;worked.set(q,a)
   });
   for(const a of r.rows){
     const source=a.radius?" · "+a.source+" "+a.distance+"/"+a.radius+" 格":"";
     pieces.push(CIV.name(c.f,a.q)+source+(a.powered?" · 供电":"")+(a.tech?" · "+a.tech:"")+(a.shared?" / 灯塔共享":"")+(a.copy?" · 复制相邻":"")+"　"+text(a.delta))
   }
   for(const [q,v] of worked)pieces.push(CIV.name(c.f,q)+" · 市民地块　"+text(v));
   for(const x of r.skipped)pieces.push(x.source+" · "+CIV.name(c.f,x.q)+" 已覆盖，同类不重复");

   if(p.demand||p.supply||has(c.f,"foundry")){
     pieces.unshift("供电 "+p.supply+" / 需求 "+p.demand+(p.demand?p.powered?" · 已满足":" · 不足，仅基础产出":"")+"<br>本城水电 "+p.hydro);
     for(const x of p.flows)pieces.push(x.source+" · "+CIV.name(c.f,x.q)+"（"+x.distance+" 格）供电 "+x.amount);
     for(const k of ["coal","oil","uranium"]){
       if(!has(c.f,Resource14.defs[k].tech))continue;
       const u=r.fuels[k];
       pieces.push("全国"+GOODS[k]+" "+u.stock+"/"+u.cap+" · 开采 +"+u.produced+" · 发电 −"+u.spent+" → "+u.next+"（每份可供 "+u.unit+" 电）")
     }
   }
   if(!pieces.length)return "";
   return '<details class="box"><summary class="gold" style="cursor:pointer">建筑账本 · '+(p.demand?"电力 "+p.supply+"/"+p.demand:"本城与周边")+'</summary><small style="display:block;line-height:1.8">'+pieces.join("<br>")+"</small></details>"
 }
 return {local,powered,areas,rivals,plants,conversions,conflicts,alternatives,currentPlant,hasBuilding,install,list,grid,settle,deposit,report,tile,preview,panel,hint}
})();
const SPECIALS={
 holy:[["神社","astrology","信仰值 +2。"],["寺庙",null,"信仰值 +4。本版仅累计信仰。"]],
 entertainment:[["竞技场",null,"文化 +1，宜居度 +2。"],["动物园",null,"6 格内己方城市宜居度 +1；本城工作的每格雨林 +1 科技值。"]],
 waterpark:[["摩天轮",null,"文化 +3，宜居度 +2。"],["水族馆",null,"9 格内己方城市宜居度 +1；本城工作的每处海岸资源或礁石 +1 科技值。"]],
 aerodrome:[["机库","flight","生产力 +2。"],["机场","advancedFlight","生产力 +4，满足 1 电再 +2。暂不模拟空运。"]],
 preserve:[["古树林",null,"相邻未改良地块：迷人 +1 食物、信仰；惊艳 +2 食物、信仰、文化。"],["避难所",null,"相邻未改良地块：迷人 +1 科技、金币；惊艳 +2 科技、金币、生产力。"]],
 college:[["大学","education","科技值 +4，住房 +1。"],["研究实验室","chemistry","科技值 +3，满足 3 电再 +5。"]],
 forge:[["工厂","foundry","6 格内的己方市中心各获 +3 生产力，满足 2 电再 +3；同类不叠加。"]],
 harbor:[["灯塔","celestialNavigation","每块工作的浅海 +1 食物。住房 +1，沿海市中心另 +2；与同城市场共用 1 条额外商路。"],["造船厂","massProduction","食物 +1；按港口相邻金币等额增加生产力，每块工作的未改良浅海另 +1 生产力。"]],
 theatre:[["古罗马剧场",null,"文化 +2。"],["艺术博物馆",null,"文化 +2。与考古博物馆互斥。"]],
 camp:[["兵营","bronze","生产力 +1，住房 +1。与马厩互斥。"],["兵工厂","militaryEngineering","生产力 +3。"]],
 commercial:[["银行","banking","金币 +5。"],["证券交易所","economics","金币 +4，满足 3 电再 +7。"]]
};
ITEMS.builder=["建造者",26,null,"基础 3 次施工，可改良地块及开发资源。",2,1,8];
ITEMS.water=["粮仓",30,"pottery","食物 +1，住房 +2。"];
const upgrades={};
for(const k of keys(SPECIALS))SPECIALS[k].forEach(([name,tech,effect],index)=>{
 const level=index+1,q="up"+k+level;upgrades[q]={k,level};
 ITEMS[q]=[name,level===1?32:60,tech,ZONES[k][0]+" · "+effect]
});
Object.assign(upgrades,{stable:{k:"camp",level:1,alternate:true},artifactMuseum:{k:"theatre",level:2,alternate:true}});
Object.assign(ITEMS,{
 stable:["马厩",32,"horsebackRiding","军营 · 生产力 +1，住房 +1。与兵营互斥。"],
 artifactMuseum:["考古博物馆",60,null,"剧院广场 · 文化 +2。与艺术博物馆互斥；暂不模拟巨作。"],
 broadcast:["广播中心",85,"radio","剧院广场 · 任一博物馆后可建。文化 +2，满足 3 电再 +4。"],
 militaryAcademy:["军事学院",80,"militaryScience","军营 · 生产力 +4，住房 +1。"],
 stadium:["体育场",88,null,"娱乐中心 · 6 格内己方城市宜居度 +1，满足 2 电再 +2；同类不叠加。"],
 aquaticsCenter:["水上运动中心",88,null,"水上乐园 · 9 格内己方城市宜居度 +1，满足 2 电再 +2；同类不叠加。"],
 foodMarket:["食品市场",72,"replaceableParts","社区 · 食物 +4，满足 1 电再 +2。与购物商场互斥。"],
 shoppingMall:["购物商场",72,null,"社区 · 金币 +2、宜居度 +1；满足 1 电再 +2 金币、+1 宜居度。与食品市场互斥。"],
 sewer:["下水道",48,"sanitation","市中心 · 住房 +2。"],
 seaport:["码头",85,"electricity","港口 · 食物 +2、金币 +2、住房 +1，每格工作的浅海另 +2 金币。"],
 hydroDam:["水电站坝",83,"electricity","堤坝 · 本地清洁供电 +6，不向其他城市输出。"],
 coalPlant:["燃煤发电厂",82,"foundry","工业区 · 本城增加等同工业区相邻的生产力。1 煤供 4 电，半径 6 格。每城只取一份发电厂加成。"],
 convertCoal:["改用煤电",41,"foundry","完工后替换原有发电厂。工业区 · 本城增加等同工业区相邻的生产力。1 煤供 4 电，半径 6 格。每城只取一份发电厂加成。"],
 oilPlant:["燃油发电厂",98,"electricity","工业区 · 6 格内城市 +3 生产力。1 份燃料供 4 电。每城只取一份发电厂加成。"],
 convertOil:["改用油电",49,"electricity","完工后替换原有发电厂。工业区 · 6 格内城市 +3 生产力。1 份燃料供 4 电。每城只取一份发电厂加成。"],
 nuclearPlant:["核电站",131,"nuclearFission","工业区 · 6 格内城市 +4 生产力、+3 科技值。1 份燃料供 16 电。每城只取一份发电厂加成。"],
 convertNuclear:["改用核电",66,"nuclearFission","完工后替换原有发电厂。工业区 · 6 格内城市 +4 生产力、+3 科技值。1 份燃料供 16 电。每城只取一份发电厂加成。"]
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
