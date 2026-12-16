"use strict";
// 城市领地。城心不在 land；地图记录领属城市而非阵营，易手时整座城市随之转移。
const territory = c => c.land;
const capZ = c => Math.max(1, Math.min(5, 1 + Math.floor((c.pop - 1) / 3)));
const specialty = k => zoned(k) && !["orchard","dam","canal","spaceport","neighborhood"].includes(k);
const reserves = c => c.queue.filter(zoned).map(k => ({k, i: c.qsites?.[k]}));
function usedZones(c) {
  return new Set([...c.ds.map(d => d.k), c.q, ...c.queue].filter(specialty)).size;
}
const nextZonePop = c => 1 + 3 * Math.max(capZ(c), usedZones(c));

function ringClaim(c, i) {
  const t = G.map[i];
  if (!t || t.claim !== -1 || t.s || city(i) || dist(c.i, i) > 3 ||
      !adj[i].some(j => j === c.i || G.map[j].claim === c.i)) return false;
  t.claim = c.i;
  c.land.push(i);
  c.radius = Math.max(c.radius, dist(c.i, i));
  return true;
}
function gatherLand(c) {
  c.qsites ??= {};
  c.landCulture ??= 0;
  c.landSteps ??= 0;
  c.zoneRecord ??= 0;
  if (c.radius) return;
  c.radius = 1;
  for (const i of adj[c.i]) ringClaim(c, i);
}
function landPrice(c, i) {
  const t = G.map[i];
  const base=6 + 8 * Math.max(0, dist(c.i, i) - 1) + (Resource14.known(i,c.f) ? 5 : 0);
  return G.ps[c.f].pol.some(k=>k==="landSurvey"||k==="expropriation") ? Math.round(base*.8) : base;
}
function buyReason(c, i, {ignoreGold = false} = {}) {
  if (!c || !Number.isInteger(i) || !G.map[i] || city(c.i) !== c) return "Invalid tile";
  if (G.end) return "Game over";
  if (dist(c.i, i) > 3) return "More than 3 tiles from the City Center";
  if (city(i)) return "City Center";
  const t = G.map[i], owner = holding(i);
  if (owner === c) return "Already part of this city";
  if (owner) return "Already owned by " + (c.f ? HexNames.city(owner.name) : Intel.territory(owner));
  if (t.claim !== -1) return "Already claimed";
  if (t.s) return "Cannot buy a Tribal Village";
  if (!adj[i].some(j => j === c.i || G.map[j].claim === c.i)) return "Must connect to this city’s territory";
  if (bad(c.f, i)) return "Occupied by a foreign unit";
  if (!ignoreGold && G.ps[c.f].gold < landPrice(c, i)) return "Gold shortfall: " + (landPrice(c, i) - G.ps[c.f].gold);
  return "";
}
function buyLand(c, i) {
  if (buyReason(c, i)) return false;
  const price = landPrice(c, i);
  if (!ringClaim(c, i)) return false;
  G.ps[c.f].gold -= price;
  if (!c.f) note(HexNames.city(c.name) + " spent " + price + " Gold for ring " + dist(c.i, i) + " : " + terrainLabel(G.map[i]) + ".");
  return true;
}
// 优先资源、河畔与可耕地，近圈同等质量优先；按格号决胜，预览与结算不消耗随机数。
function ringScore(c, i) {
  const t = G.map[i];
  return (Resource14.known(i,c.f) ? 10 : 0) + (t.river ? 3 : 0) + (t.type === "sea" ? -5 : 0)
    + (t.type === "grass" && c.pop < 5 ? 2 : 0) - 2 * dist(c.i, i);
}
function ringFrontier(c) {
  return near(c.i, 3).filter(i => !buyReason(c, i, {ignoreGold:true}))
    .sort((a,b) => ringScore(c,b)-ringScore(c,a) || a-b);
}
function ringCost(c) {
  return Math.ceil((5 + 2 * c.landSteps) * (epic() ? 1.3 : 1));
}
function landProgress(c) {
  const next = ringFrontier(c)[0] ?? -1, have = c.landCulture, need = ringCost(c);
  const rate = income(c).culture;
  return {have, need, next, rate, count:c.land.length,
    turns:next === -1 || !rate ? null : Math.max(1, Math.ceil((need-have)/rate))};
}
function ringTurn(c, culture) {
  if (G.end || !c || city(c.i) !== c || !Number.isFinite(culture)) return false;
  // 本城文化同时计入全国文化与扩张，不从全国文化池扣除。每回合最多扩一格，余量顺延。
  c.landCulture += Math.max(0, Math.floor(culture));
  const price = ringCost(c);
  if (c.landCulture < price) return false;
  const i = ringFrontier(c)[0];
  if (i === undefined || !ringClaim(c, i)) {
    c.landCulture = price;
    return false;
  }
  c.landCulture -= price;
  c.landSteps++;
  if (!c.f) note(HexNames.city(c.name) + " expanded by culture into ring " + dist(c.i, i) + " : " + terrainLabel(G.map[i]) + ".");
  return true;
}
function ringAI(c) {
  if (!c?.f || G.end || G.turn < 4 || G.turn - (c.lastLandBuy || 0) < 4) return false;
  const gold = G.ps[c.f].gold;
  if (gold < 59) return false;
  const scarce = workplaces(c).length <= c.pop + 1;
  const frontier = ringFrontier(c);
  if (!frontier.length) return false;
  // 本回合即将自然获得的地块，不再付费抢购。
  if (c.landCulture + income(c).culture >= ringCost(c)) frontier.shift();
  const i = frontier.find(j => gold >= 45 + landPrice(c,j) &&
    (Resource14.known(j,c.f) || (G.map[j].type !== "sea" &&
      (scarce || (c.pop >= 4 && G.map[j].river) || (gold > 125 && dist(c.i,j) === 2)))));
  if (i === undefined || !buyLand(c,i)) return false;
  c.lastLandBuy = G.turn;
  return true;
}

// 以同一条河的源头格作为河流编号。读档时不能依赖活动局 G，也不能被异常回环卡住。
function riverSource(s,i){
  const seen=new Set();
  while(s.map[i]?.river&&!seen.has(i)){
    seen.add(i);
    const j=s.map[i].up;
    if(j===-1)return i;
    if(!adj[i]?.includes(j)||s.map[j]?.out!==i)return -1;
    i=j;
  }
  return -1;
}
function damReason(s,i){
  const t=s.map[i];
  if(!t.river||!t.floodplain||!["grass","sand"].includes(t.type))return "Dams require riverside Floodplains";
  if(!adj[i].includes(t.up)||!adj[i].includes(t.out)||t.up===t.out||
    (s.map[t.out].type!=="sea"&&s.map[t.out].up!==i))return "The same river must cross two edges. No Dams at the source";
  const source=riverSource(s,i);
  if(source<0)return "Disconnected river";
  if(s.cities.some(c=>c.ds.some(d=>d.k==="dam"&&d.i!==i&&riverSource(s,d.i)===source)))return "A Dam already spans this river";
  return "";
}
// 不是先预订者赢，而是第一座完工的堤坝取得该河资格。取消施工保留投入，不披露未见城市。
function releaseDamPlans(winner){
  const source=riverSource(G,winner.site);
  if(source<0)return;
  for(const c of G.cities)if(c!==winner){
    const n=c.queue.indexOf("dam");
    if(n>=0&&riverSource(G,c.qsites.dam)===source){
      removeQueued(c,n);
      if(!c.f)note(HexNames.city(c.name)+": Dam removed from the queue. This river already has one.");
    }
    if(c.q==="dam"&&riverSource(G,c.site)===source){
      cancelProject(c);
      if(!c.f)note(HexNames.city(c.name)+": Dam stopped. This river already has one. Progress saved.");
    }
  }
}
// 两个端点都是六邻格，两者相距两格时才是直线或 60° 转弯；排除锐角和三岔口。
// 双水口优先。单水口仅能与施工城市中心相连，不用未揭雾城市推算航道。
function canalPorts(s,i){
  const around=adj[i],t=s.map[i];
  if(!around||!t||!["grass","sand","forest"].includes(t.type))return [];
  const ends=around.filter(j=>s.map[j].type==="sea");
  if(ends.length===1&&around.includes(t.claim)&&s.cities.some(c=>c.i===t.claim))ends.push(t.claim);
  return ends.length===2&&dist(ends[0],ends[1])===2?ends:[];
}
// 只展示玩家已探索的端点坐标。产出由 zonePreview 单独结算，避免在说明里重复计数。
function waterSiteInfo(c,k,i){
  const t=G.map[i];if(!t)return "";
  const pos=j=>G.seen[j]?(X(j)+1)+"/"+(Y(j)+1):"Unexplored";
  if(k==="canal"){
    const ports=canalPorts(G,i);
    if(ports.length!==2)return "";
    const label=j=>j===c.i?"City Center":G.seen[j]?"Water "+pos(j):"Unexplored";
    return "Passage: "+ports.map(label).join(" ↔ ");
  }
  if(k==="dam"&&t.up>=0&&t.out>=0)return "River: "+pos(t.up)+" → this tile → "+pos(t.out);
  if(k==="orchard"){
    const mountain=adj[i].find(j=>G.map[j].type==="crystal"&&G.seen[j]);
    return t.river?"River intake":mountain!==undefined?"Mountain intake: "+pos(mountain):"Nearby water source";
  }
  return "";
}
function builtCanal(s,i){
  const owner=s.map[i]?.claim;
  return owner>=0&&s.cities.some(c=>c.i===owner&&c.ds.some(d=>d.i===i&&d.k==="canal"));
}
// 海军可以停留在完工运河和相连市中心。陆军依然可行走，沿用单格单单位规则。
function navalGate(s,i){
  return builtCanal(s,i)||s.cities.some(c=>c.i===i&&c.ds.some(d=>d.k==="canal"&&canalPorts(s,d.i).includes(i)));
}
function navalEdge(s,i,j){
  const valid=(a,b)=>s.map[a].type==="sea"||!builtCanal(s,a)||canalPorts(s,a).includes(b);
  return valid(i,j)&&valid(j,i);
}
function zoneTerrainReason(s, c, k, i, approved=false) {
  const t=s.map[i];
  if(!t)return "Invalid tile";
  if(t.s)return "Cannot replace a Tribal Village";
  const res=Resource14.known(i,c.f,s);
  if(res&&!(approved&&Resource14.defs[res].kind==="strategic"))return "Cannot replace a resource";
  if(t.imp)return "Already improved";
  if(t.type==="crystal"||["geothermal","reef"].includes(t.feature))return "Cannot replace a Mountain, Geothermal Fissure or Reef";
  if(k==="waterpark")return shallowAt(i,s)?"":"Water Parks require Shallow Water next to land";
  if(k==="harbor")return shallowAt(i,s)?"":"Harbors require Shallow Water next to land";
  if(t.type==="sea")return "Must be on land";
  if(k==="theatre"&&s.ps[c.f].civ==="greece"&&t.type!=="hill")return "The Acropolis requires Hills";
  if(k==="preserve"&&dist(c.i,i)===1)return "A Preserve cannot border the City Center";
  if(k==="aerodrome"&&t.type==="hill")return "Aerodromes require flat land";
  if(k==="spaceport"&&t.type==="hill")return "Spaceports require flat land";
  if(k==="dam")return damReason(s,i);
  if(k==="canal"){
    if(t.type==="hill")return "Canals require flat land";
    if(!canalPorts(s,i).length)return "Connect two water tiles, or water and this City Center. Go straight or turn 60°";
  }
  if(k==="orchard"){
    if(dist(c.i,i)!==1)return "Aqueducts must border the City Center";
    if(!t.river&&!adj[i].some(j=>s.map[j].type==="crystal"))return "Aqueducts require a river or an adjacent Mountain";
  }
  if(k==="camp"&&dist(c.i,i)===1)return "Encampments cannot border the City Center";
  return "";
}
function zoneExclusion(s,c,k){
  const held=(n,q)=>n.q===q||n.queue.includes(q)||n.ds.some(d=>d.k===q);
  if(k==="plaza"&&s.cities.some(n=>n.i!==c.i&&n.f===c.f&&held(n,k)))return "Only one Government Plaza per empire. Another city has built or reserved it";
  if(k==="waterpark"&&held(c,"entertainment")||k==="entertainment"&&held(c,"waterpark"))return "Choose either an Entertainment Complex or a Water Park, not both";
  return "";
}
function zoneReason(c, k, {queue = false} = {}) {
  if (!c || city(c.i) !== c || typeof k !== "string" || !zoned(k)) return "Invalid district";
  if (G.end) return "Game over";
  if (c.ds.some(d => d.k === k)) return "Already built here";
  if (c.q === k) return "Under construction here";
  if (c.queue.includes(k)) return "Already queued";
  const conflict=zoneExclusion(G,c,k); if(conflict)return conflict;
  if (queue && c.queue.length >= 4) return "Queue full";
  if (specialty(k) && usedZones(c) >= capZ(c)) return nextZonePop(c) > 13 ?
    "No specialty slots left" : "Requires " + nextZonePop(c) + " population or cancellation of a planned specialty district";
  if (!buildable(c,k)) return buildBlock(c,k)?.text || "Not yet unlocked";
  return "";
}
function siteReason(c, k, i, opts = {}) {
  if (!c || !Number.isInteger(i) || !G.map[i]) return "Invalid tile";
  if (dist(c.i,i) > 3) return "More than 3 tiles from the City Center";
  if (city(i)) return "City Center";
  const owner = holding(i);
  if (owner !== c || !c.land.includes(i)) return owner ? "Already owned by " + (c.f ? HexNames.city(owner.name) : Intel.territory(owner)) : "Not part of this city";
  if (c.ds.some(d => d.i === i)) return "District already here";
  if (c.site === i) return "Already under construction";
  if (reserves(c).some(d => d.i === i)) return "Site reserved for a queued district";
  if (Wonders.at(i)) return "Wonder already here";
  if (bad(c.f,i)) return "Occupied by a foreign unit";
  return zoneReason(c,k,opts) || zoneTerrainReason(G,c,k,i);
}
function legalSite(c, k, i, opts) { return !siteReason(c,k,i,opts); }
function assignZone(c, k, i) {
  if (!legalSite(c,k,i)) return false;
  changeProduction(c,k);
  c.tradeFocus = false;
  c.site = i;
  c.zoneRecord = Math.max(c.zoneRecord || 0, usedZones(c));
  return true;
}
function queueDistrict(c, k, i) {
  if (!legalSite(c,k,i,{queue:true})) return false;
  if (c.q === "trade" && !c.queue.length) return assignZone(c,k,i);
  c.queue.push(k);
  c.qsites[k] = i;
  c.zoneRecord = Math.max(c.zoneRecord || 0, usedZones(c));
  return true;
}
function queueAllowed(c, q, i) {
  if (zoned(q)) return legalSite(c,q,i,{queue:true});
  return !G.end && Object.hasOwn(ITEMS,q) && c.queue.length < 4 && q !== "trade" && ordinary(q) &&
    buildable(c,q) && upReady(c,q) && !Buildings12.conflicts(q).includes(c.q) &&
    (!!ITEMS[q][4] || (!c.queue.includes(q) && c.q !== q));
}
function queueAdd(c, q, i) {
  if (zoned(q)) return queueDistrict(c,q,i);
  if (!queueAllowed(c,q)) return false;
  if (c.q === "trade") return switchTo(c,q);
  c.queue.push(q);
  return true;
}
function removeQueued(c, n) {
  if (G.end || !Number.isInteger(n) || n < 0 || n >= c.queue.length) return false;
  const [k] = c.queue.splice(n,1);
  if (zoned(k)) delete c.qsites[k];
  return true;
}
function switchTo(c, q, site = -1) {
  if (zoned(q)) return assignZone(c,q,site);
  if (Wonders.is(q)) return Wonders.start(c,q,site);
  if (!Object.hasOwn(ITEMS,q) || !buildable(c,q)) return false;
  changeProduction(c,q);
  c.tradeFocus = false;
  c.site = -1;
  if (!ITEMS[q][4]) c.queue = c.queue.filter(v => v !== q);
  return true;
}
function cancelProject(c) {
  if (!c || G.end || city(c.i) !== c || c.q === "trade") return false;
  switchTo(c,"trade");
  advance(c);
  return true;
}
function advance(c) {
  while (c.q === "trade" && c.queue.length) {
    const k = c.queue.shift();
    if (zoned(k)) {
      // 排队即获批。人口回落不重算许可；占地已排它，不再二次占用名额。
      const i = c.qsites[k];
      delete c.qsites[k];
      if (!Number.isInteger(i) || holding(i) !== c || !c.land.includes(i) || dist(c.i,i)>3 ||
          c.ds.some(d => d.k === k || d.i === i) || Wonders.at(i) || zoneTerrainReason(G,c,k,i,true)) continue;
      if (buildBlock(c,k,{current:true})) { c.queue.unshift(k); c.qsites[k]=i; return }
      changeProduction(c,k);
      c.site = i;
    } else if (!buildBlock(c,k,{current:true})) {
      switchTo(c,k);
    } else if(!done(c,k)) {
      c.queue.unshift(k);return;
    }
  }
}

// 对存档快照逐格验证领地及预留地。
function cityRingsValid(s) {
  try {
    const within = (n,limit) => Number.isInteger(n) && n >= 0 && n <= limit;
    const validIndex = i => within(i,s.map.length-1);
    const centers = new Set(s.cities.map(c => c.i)), claimed = new Set();
    if (centers.size !== s.cities.length) return false;
    for (const c of s.cities) {
      if (!validIndex(c.i) || !Array.isArray(c.land) || c.land.length > 36 ||
          ![1,2,3].includes(c.radius) || !within(c.landCulture,1e7) || !within(c.landSteps,c.land.length) ||
          !within(c.zoneRecord,5) || (c.lastLandBuy !== undefined && !within(c.lastLandBuy,s.turn)) ||
          !Array.isArray(c.queue) || c.queue.length > 4 || !Array.isArray(c.ds) ||
          !c.qsites || typeof c.qsites !== "object" || Array.isArray(c.qsites)) return false;
      for (const i of c.land) {
        if (!validIndex(i) || centers.has(i) || claimed.has(i) || s.map[i].claim !== c.i ||
            s.map[i].s || dist(c.i,i) > c.radius) return false;
        claimed.add(i);
      }
      const occupied = new Set(), kinds = new Set();
      const reserve = i => {
        if (!validIndex(i) || !c.land.includes(i) || occupied.has(i)) return false;
        occupied.add(i);
        return true;
      };
      for (const w of c.wonders || []) if (!reserve(w.i)) return false;
      if (Wonders.is(c.q)) {
        if (!reserve(c.site)) return false;
      } else if (!zoned(c.q) && c.site !== -1) return false;
      const zone = (k,i,old) => {
        if (typeof k !== "string" || !zoned(k) || kinds.has(k) || !reserve(i)) return false;
        if (zoneExclusion(s,c,k)||zoneTerrainReason(s,c,k,i,true)) return false;
        kinds.add(k);
        return true;
      };
      for (const d of c.ds) if (!zone(d.k,d.i,true) || d.tier&&!upgrades["up"+d.k+d.tier]) return false;
      if (zoned(c.q) && !zone(c.q,c.site,true)) return false;
      let plans = 0;
      for (const k of c.queue) {
        if (typeof k !== "string" || !Object.hasOwn(ITEMS,k) || Wonders.is(k) || k === "trade") return false;
        if (zoned(k)) {
          if (!Object.hasOwn(c.qsites,k) || !zone(k,c.qsites[k],false)) return false;
          plans++;
        }
      }
      if (plans !== Object.keys(c.qsites).length || usedZones(c)>Math.max(capZ(c),c.zoneRecord)) return false;
    }
    return s.map.every((t,i) => t.claim === -1 || claimed.has(i));
  } catch {
    return false;
  }
}

// 魅力是地块属性，不是按区域产出翻倍的相邻值。
// ds 允许带入预览中的建成区；其余城市仍查实际地图。同一来源按格计，不混入建筑辐射。
const homeDistrict12=k=>k==="neighborhood"||k==="preserve";
const appealUp12=new Set(["holy","theatre","entertainment","waterpark","canal","dam","preserve"]);
const appealDown12=new Set(["camp","forge","aerodrome","spaceport"]);
function appealDetail12(i,ds=[]){
  const tile=G.map[i],parts={};
  const add=(why,d=1)=>{parts[why]=(parts[why]||0)+d};
  if(tile.type==="crystal")add("Mountain terrain",4);
  if(tile.river)add("Riverside");
  for(const j of adj[i]){
    const t=G.map[j];
    // 无法从魅力提示获知未探明的敌方区域；地形仍按全局规则结算。
    const k=(ds.find(d=>d.i===j)||holding(j)?.ds.find(d=>d.i===j))?.k;
    if(t.type==="sea"&&shallowAt(j))add("Coast");
    if(t.floodplain)add("Floodplains",-1);
    if(k){
      if(appealUp12.has(k))add("Scenic district");
      if(appealDown12.has(k))add("Industrial or military district",-1);
      continue
    }
    if(city(j))continue;
    if(Wonders.occupied(j)){add("Wonder");continue}
    if(t.type==="crystal")add("Mountain");
    if(t.feature==="rainforest")add("Rainforest",-1);
    else if(t.type==="forest")add("Woods");
    if(["mine","saltern","quarry"].includes(t.imp))add("Mine or Quarry",-1)
  }
  const score=Object.values(parts).reduce((a,x)=>a+x,0);
  const rank=score>=4?4:score>=2?3:score>=-1?2:score>=-3?1:0;
  return {score,parts,rank,label:["Disgusting","Uninviting","Average","Charming","Breathtaking"][rank]}
}
function homeSite12(k,i,ds=[]){
  const a=appealDetail12(i,ds);
  return {...a,housing:k==="neighborhood"?a.rank+2:Math.max(0,a.rank-1)}
}
function districtHomes12(c,ds=c.ds){
  return ds.reduce((sum,d)=>sum+(homeDistrict12(d.k)?homeSite12(d.k,d.i,ds).housing:0),0)
}
function preserveClaims12(c,i){
  return adj[i].filter(j=>G.map[j].claim===-1&&!G.map[j].s&&!city(j)&&dist(c.i,j)<=3)
}
function claimPreserve12(c,i){
  const n=preserveClaims12(c,i).filter(j=>ringClaim(c,j)).length;
  if(n&&!c.f)note(HexNames.city(c.name)+"’s Preserve claimed "+n+" neutral tiles.");
  return n
}
function appealLabel12(c,k,i,ds=c.ds){
  const a=homeSite12(k,i,ds),toClaim=k==="preserve"&&!c.ds.some(d=>d.i===i);
  const reasons=adj[i].every(j=>G.seen[j])?Object.entries(a.parts).map(([s,n])=>s+(n>0?"+":"")+n).join(", "):"";
  return "Appeal "+a.score+" · "+a.label+" · Housing +"+a.housing+(reasons?" ("+reasons+")":"")+
    (toClaim?" · Claims "+preserveClaims12(c,i).length+" neutral tiles":"")
}
// 只奖励工作中的未改良陆地。允许不同本国城市的保护区同时惠及一格。
// 严格排除区域与奇观，使用传入的改良参数，避免工程预览把旧加成沿用到新设施。
function preserveWork12(c,i,ds=c?.ds||[],imp=G.map[i]?.imp){
  const y={food:0,prod:0,sci:0,gold:0,culture:0,faith:0};
  if(!c||imp||G.map[i]?.type==="sea"||city(i)||ds.some(d=>d.i===i)||Wonders.occupied(i))return y;
  let rank;
  for(const j of adj[i]){
    const owner=G.map[j].claim;
    if(owner<0)continue;
    let rows=ds;
    if(owner!==c.i){
      const other=city(owner);if(!other||other.f!==c.f)continue;
      rows=other.ds
    }
    const d=rows.find(d=>d.i===j&&d.k==="preserve"&&d.tier>0);
    if(!d)continue;
    rank??=appealDetail12(i,ds).rank;
    if(rank<3)return y;
    const n=rank===4?2:1;
    y.food+=n;y.faith+=n;if(n===2)y.culture+=2;
    if(d.tier>=2){y.sci+=n;y.gold+=n;if(n===2)y.prod+=2}
  }
  return y
}
