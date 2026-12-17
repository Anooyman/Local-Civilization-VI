// 万境纪元的 AI 对手：同一套规则、不同的性格与胜利路线。
// AI 不做“读心”式作弊：它的判断只来自当前盘面、已掌握的研究与公开的军力。
import {
  UNITS, BUILDINGS, DISTRICTS, WONDERS, PROJECTS, TECHS, CIVICS, POLICIES, IMPROVEMENTS,
  TERRAIN, FEATURES, RESOURCES, FACTION_LIST, FACTIONS, YIELD_KEYS, zeroYields,
} from './data.js';
import { DIRS, key, hexDistanceCoord, hexesInRange } from './hex.js';
import { gameRandom } from './rng.js';
import {
  getUnit, getCityAt, getFactionCities, getFactionUnits, unitsAt,
  factionHasTech, factionHasCivic, getPolicySlotCount, getUnlockedPolicies,
  getCityYields, getUnitDefenseStrength, getMilitaryPower, getOpinion, isAtWar, declareWar,
  aiWouldAcceptPeace, proposePeace, computeReachable, moveUnit, attack, getAttackInfo,
  getCityAttackTargets, cityRangedAttack, foundCity, getImprovementOptions, improveTile,
  improvementAllowed, getImprovementGain, tileYields, getDistrictPlacementTiles, startDistrictProduction,
  setCityProduction, getProductionChoices, getEffectiveProduction, evaluateBoosts, autoChooseNext,
  buyItem, fortifyUnit, healUnit, canFoundCity,
  getAvailableReligions, factionHasCompleteDistrict, foundReligion, spreadReligion,
  FOUND_RELIGION_COST, SPREAD_RELIGION_COST,
} from './game.js';

// ---------------------------------------------------------------------------
// 通用盘面查询
// ---------------------------------------------------------------------------

function ownIds(state, fid) { return FACTION_LIST.filter((oid) => oid !== fid); }

function warOpponents(state, fid) {
  return FACTION_LIST.filter((oid) => oid !== fid && !state.factions[oid].eliminated && isAtWar(state, fid, oid));
}

function enemyTargetsFor(state, fid) {
  const opponents = new Set(warOpponents(state, fid));
  const out = [];
  for (const u of state.units) if (opponents.has(u.factionId)) out.push({ type: 'unit', key: key(u.q, u.r), unit: u, factionId: u.factionId });
  for (const c of state.cities) if (opponents.has(c.factionId)) out.push({ type: 'city', key: key(c.q, c.r), city: c, factionId: c.factionId });
  return out;
}

function bfsField(state, startKey) {
  const dist = { [startKey]: 0 };
  const queue = [startKey];
  let qi = 0;
  while (qi < queue.length) {
    const cur = queue[qi++];
    const t = state.tiles[cur];
    if (!t) continue;
    for (let d = 0; d < 6; d++) {
      const [dq, dr] = DIRS[d];
      const nk = key(t.q + dq, t.r + dr);
      if (dist[nk] !== undefined) continue;
      const nt = state.tiles[nk];
      if (!nt) continue;
      if (TERRAIN[nt.terrain].water || nt.terrain === 'mountain') continue;
      dist[nk] = dist[cur] + 1;
      queue.push(nk);
    }
  }
  return dist;
}

function landComponent(state, startKey) {
  return bfsField(state, startKey);
}

function tileDefenseBonus(tile) {
  if (!tile) return 0;
  let n = 0;
  if (tile.hills || (tile.feature && ['forest', 'rainforest', 'marsh'].includes(tile.feature))) n += 3;
  if (tile.owner) n += 1;
  return n;
}

// ---------------------------------------------------------------------------
// 研究、国策与外交
// ---------------------------------------------------------------------------

function ensureAIResearch(state, f) {
  if (!f.currentTech) autoChooseNext(state, f, 'tech');
  if (!f.currentCivic) autoChooseNext(state, f, 'civic');
}

function policyWeight(state, f, id) {
  const cities = getFactionCities(state, f.id);
  const wars = warOpponents(state, f.id).length;
  const plan = f.aiPlan;
  let w = 0;
  switch (id) {
    case 'expansion': w = cities.length < 3 ? 12 : cities.length < 5 ? 7 : 2; if (plan === 'domination') w -= 1; break;
    case 'conscription': w = 3 + wars * 7; if (plan === 'domination') w += 4; break;
    case 'scholarship': w = plan === 'science' ? 10 : 5; if (f.id === 'yaochuan') w += 1; break;
    case 'patronage': w = plan === 'culture' ? 10 : 4; if (f.id === 'qiwu') w += 1; break;
    case 'commerce': w = 5 + (f.id === 'canglan' ? 4 : 0); if (f.gold < 60) w += 2; break;
    case 'statecraft': w = cities.length >= 3 ? 8 : 4; if (plan === 'culture') w += 1; break;
    case 'industry': w = cities.length >= 3 ? 8 : 5; if (plan === 'domination' || f.id === 'shahai') w += 2; break;
    case 'piety': w = 4 + (plan === 'culture' ? 1 : 0); break;
    case 'chronicle': w = plan === 'science' ? 8 : 5; break;
    case 'liturgy': w = plan === 'culture' ? 8 : 3; if (!f.religionId) w -= 3; break;
    case 'merchants': w = 5 + (f.id === 'canglan' || f.id === 'jingchao' ? 3 : 0); break;
    default: w = 1;
  }
  // 如果某个国策已经开了且没有更优的，权重稳定，不会无意义地反复换。
  return w;
}

function chooseAIPolicies(state, f) {
  const slots = getPolicySlotCount(state, f.id);
  const unlocked = getUnlockedPolicies(state, f.id);
  const scored = unlocked.map((id) => ({ id, w: policyWeight(state, f, id) })).sort((a, b) => b.w - a.w || a.id.localeCompare(b.id));
  const picked = scored.slice(0, slots).map((x) => x.id);
  f.policies = picked;
}

function aiDiplomacy(state, f) {
  const human = state.humanFactionId;
  const myPower = getMilitaryPower(state, f.id);
  for (const oid of ownIds(state, f.id)) {
    const other = state.factions[oid];
    if (!other || other.eliminated) continue;
    const rel = f.relations[oid];
    if (!rel || !rel.met) continue;
    if (rel.status === 'war') {
      // AI 不会替人类决定停战；只会在两个 AI 都愿意时结束战争。
      if (oid !== human && aiWouldAcceptPeace(state, f.id, oid) && aiWouldAcceptPeace(state, oid, f.id)) {
        proposePeace(state, f.id, oid);
      }
      continue;
    }
    if (state.turn < 12) continue;
    if (state.turn < (rel.truceUntil || 0)) continue;
    const opinion = getOpinion(state, f.id, oid);
    const theirPower = getMilitaryPower(state, oid);
    const domination = f.aiPlan === 'domination';
    const threshold = domination ? -10 : -28;
    const aggression = domination ? (f.id === 'feiqi' ? 0.68 : 0.55) : f.id === 'qiwu' || f.id === 'qinghe' ? 0.12 : f.id === 'canglan' ? 0.25 : f.id === 'feiqi' ? 0.4 : 0.25;
    const minTurn = domination ? 18 : 24;
    if (state.turn < minTurn) continue;
    if (opinion > threshold) continue;
    if (myPower < theirPower * 1.35 + 8) continue;
    // 同时对多个文明宣战的机会很小；兵力分散时不主动开新战线。
    const existingWars = warOpponents(state, f.id).length;
    if (existingWars >= 1 && !domination) continue;
    if (existingWars >= 2) continue;
    if (gameRandom(state) < aggression) declareWar(state, f.id, oid);
  }
}

// ---------------------------------------------------------------------------
// 城市生产与购买
// ---------------------------------------------------------------------------

function cityThreatCount(state, f, city) {
  let n = 0;
  for (const u of state.units) {
    if (!isAtWar(state, f.id, u.factionId)) continue;
    if (UNITS[u.type].unitClass !== 'military') continue;
    if (hexDistanceCoord(city.q, city.r, u.q, u.r) <= 3) n++;
  }
  return n;
}

function hasCombatGarrison(state, f, city) {
  return state.units.some((u) => u.factionId === f.id && UNITS[u.type].role === 'combat' && u.q === city.q && u.r === city.r);
}

function aiHasSettleCapacity(state, f) {
  const comp = {};
  for (const c of getFactionCities(state, f.id)) {
    const field = landComponent(state, key(c.q, c.r));
    for (const k of Object.keys(field)) comp[k] = true;
  }
  for (const u of getFactionUnits(state, f.id)) {
    if (UNITS[u.type].unitClass !== 'civilian') {
      const field = landComponent(state, key(u.q, u.r));
      for (const k of Object.keys(field)) comp[k] = true;
    }
  }
  for (const k of Object.keys(comp)) {
    if (isSettleSite(state, f.id, state.tiles[k])) return true;
  }
  return false;
}

function isSettleSite(state, factionId, tile) {
  if (!tile) return false;
  if (tile.owner) return false;
  if (TERRAIN[tile.terrain].water || tile.terrain === 'mountain') return false;
  if (tile.district || tile.resource) return false;
  for (const c of state.cities) {
    if (hexDistanceCoord(tile.q, tile.r, c.q, c.r) < 4) return false;
  }
  return true;
}

function settleSiteScore(state, f, tile) {
  let score = 0;
  const around = hexesInRange(tile.q, tile.r, 2);
  for (const c of around) {
    const tt = state.tiles[key(c.q, c.r)];
    if (!tt) continue;
    const dist = hexDistanceCoord(tile.q, tile.r, c.q, c.r);
    if (TERRAIN[tt.terrain].water) { score += tt.terrain === 'coast' ? (dist === 1 ? 0.8 : 0.25) : 0; continue; }
    if (tt.terrain === 'mountain') { if (f.id === 'yaochuan') score += dist <= 1 ? 0.25 : 0; continue; }
    const y = tileYields(state, tt, f.id);
    const w = dist === 0 ? 0.2 : dist === 1 ? 1.0 : 0.65;
    score += w * (y.food * 1.5 + y.production * 1.35 + y.gold * 0.55 + y.science * 1.3 + y.culture * 1.15);
    if (tt.resource) score += dist === 1 ? 1.0 : 0.5;
    if ((tt.feature === 'forest' || tt.feature === 'rainforest') && f.id === 'qiwu') score += 0.55;
    if (tt.hills && f.id === 'shahai') score += 0.3;
  }
  if (tile.river) score += 3.0;
  const nearCoast = hexesInRange(tile.q, tile.r, 1).some((c) => state.tiles[key(c.q, c.r)]?.terrain === 'coast');
  if (nearCoast) score += f.id === 'canglan' ? 4.0 : 1.8;
  let nearestOwn = 99, nearestEnemy = 99;
  for (const c of state.cities) {
    const d = hexDistanceCoord(tile.q, tile.r, c.q, c.r);
    if (c.factionId === f.id) nearestOwn = Math.min(nearestOwn, d);
    else nearestEnemy = Math.min(nearestEnemy, d);
  }
  if (nearestOwn < 99) score -= Math.max(0, nearestOwn - 7) * 0.45;
  if (nearestEnemy < 8) score -= (8 - nearestEnemy) * 1.4;
  // 沙原 / 冰原的城中心缺少基础食物时略减分
  if (['desert', 'snow'].includes(tile.terrain)) score -= 2.5;
  return score;
}

function findBestSettleSpot(state, f, unit, reserved = {}) {
  const comp = landComponent(state, key(unit.q, unit.r));
  let best = null, bestScore = -Infinity;
  for (const k of Object.keys(comp)) {
    if (reserved[k]) continue;
    const t = state.tiles[k];
    if (!isSettleSite(state, f.id, t)) continue;
    const s = settleSiteScore(state, f, t);
    if (s > bestScore) { bestScore = s; best = k; }
  }
  return best;
}

function aiBuildingWeight(state, f, city, id, atWar) {
  let w = 0;
  switch (id) {
    case 'granary': w = city.pop <= 4 ? 8 : 5; break;
    case 'council': w = 6; break;
    case 'library': w = f.aiPlan === 'science' ? 11 : 8; break;
    case 'shop': w = 7 + (f.id === 'canglan' ? 3 : 0); break;
    case 'hall': w = f.aiPlan === 'culture' ? 11 : 8; break;
    case 'foundry': w = f.aiPlan === 'domination' ? 9 : 8; break;
    case 'observatory': w = f.aiPlan === 'science' ? 9 : 6; break;
    case 'barracks': w = atWar || f.aiPlan === 'domination' ? 7 : (cityThreatCount(state, f, city) > 0 ? 9 : 1); break;
    case 'stonemill': w = 5; break;
    case 'silo': w = city.pop <= 4 ? 7 : 5; break;
    case 'academy': w = f.aiPlan === 'science' ? 10 : 7; break;
    case 'workshop': w = 5; break;
    case 'ironworks': w = 7; break;
    case 'infirmary': w = 6; break;
    case 'aqueduct': w = 6; break;
    case 'printworks': w = f.aiPlan === 'science' ? 9 : 6; break;
    case 'clocktower': w = 6; break;
    case 'blastfurnace': w = f.aiPlan === 'domination' ? 9 : 7; break;
    case 'mill': w = 7; break;
    case 'shrine': w = f.religionId ? 4 : 8; break;
    case 'temple': w = f.religionId ? 8 : 4; break;
    case 'seminary': w = 6; break;
    case 'scriptorium': w = 6; break;
    default: w = 2;
  }
  return w;
}

function aiDistrictOrder(f) {
  if (f.aiPlan === 'culture') return ['theater', 'campus', 'market', 'industry', 'sanctum'];
  if (f.aiPlan === 'domination') return ['industry', 'campus', 'market', 'theater', 'sanctum'];
  return ['campus', 'market', 'theater', 'industry', 'sanctum'];
}

function bestMilitaryChoice(choices, state, f) {
  const avail = choices.filter((c) => c.kind === 'unit' && c.status === 'available' && UNITS[c.id].role === 'combat');
  if (!avail.length) return null;
  const counts = { ranged: 0, melee: 0 };
  for (const u of getFactionUnits(state, f.id)) {
    if (UNITS[u.type].role !== 'combat') continue;
    if (UNITS[u.type].rangedStrength) counts.ranged++; else counts.melee++;
  }
  const wantRanged = counts.ranged < Math.max(1, Math.ceil((counts.ranged + counts.melee + 1) / 3));
  const score = (c) => {
    const d = UNITS[c.id];
    let s = Math.max(d.strength || 0, d.rangedStrength || 0) * 2 + (d.rangedStrength ? d.rangedStrength * 0.5 : 0) + (d.vsCity || 0) * 0.8 + (d.range || 0) * 2 - d.cost * 0.28;
    if (wantRanged && d.rangedStrength) s += 12;
    if (!wantRanged && !d.rangedStrength) s += 5;
    if (f.aiPlan === 'domination' && d.vsCity) s += 3;
    return s;
  };
  return avail.slice().sort((a, b) => score(b) - score(a))[0] || null;
}

function bestProjectForPlan(state, f) {
  const plan = f.aiPlan;
  const id = plan === 'science' ? 'star_ark' : plan === 'culture' ? 'resonance_festival' : null;
  if (!id) return null;
  const def = PROJECTS[id];
  if (def.reqTech && !factionHasTech(f, def.reqTech)) return null;
  if (def.reqCivic && !factionHasCivic(f, def.reqCivic)) return null;
  return id;
}

function bestProjectCity(state, f, projectId) {
  const cities = getFactionCities(state, f.id);
  if (!cities.length) return null;
  let best = null, bestProd = -1;
  for (const c of cities) {
    const eff = getEffectiveProduction(state, c, 'project', projectId);
    if (eff > bestProd) { bestProd = eff; best = c.id; }
  }
  return best;
}

function pickWonderForCity(state, f, city, choices) {
  const availWonders = choices.filter((c) => c.kind === 'wonder' && c.status === 'available');
  if (!availWonders.length) return null;
  const preferred = f.aiPlan === 'science'
    ? ['orrery', 'star_archive', 'mirror_harbor', 'grand_forum']
    : f.aiPlan === 'culture'
      ? ['thousand_lanterns', 'cloud_gallery', 'commons_hall', 'grand_sanctum', 'grand_forum']
      : ['copper_arcade', 'commons_hall', 'mirror_harbor', 'grand_forum'];
  if (state.turn < 12) return null;
  if (city.pop < 3) return null;
  const already = state.cities.some((c) => c.id !== city.id && c.factionId === f.id && c.production && c.production.kind === 'wonder');
  if (already) return null;
  for (const id of preferred) {
    const ch = availWonders.find((c) => c.id === id);
    if (ch && ch.turns <= 26) return ch;
  }
  return null;
}

function pickDistrictChoice(state, f, city, choices) {
  if (city.pop < 2 && state.turn < 12) return null;
  const order = aiDistrictOrder(f);
  for (const id of order) {
    const ch = choices.find((c) => c.kind === 'district' && c.id === id && c.status === 'available');
    if (!ch) continue;
    // 保留一处重镇发展核心：兵力吃紧时暂缓非军事建设。
    const threatened = cityThreatCount(state, f, city) > 0;
    if (threatened && city.pop < 4) continue;
    const spots = getDistrictPlacementTiles(state, city, id);
    if (!spots.length) continue;
    return { ch, tileKey: spots[0].key };
  }
  return null;
}

function pickBuildingChoice(state, f, city, choices, atWar) {
  const avail = choices.filter((c) => c.kind === 'building' && c.status === 'available');
  if (!avail.length) return null;
  const scored = avail.map((c) => ({ c, w: aiBuildingWeight(state, f, city, c.id, atWar) })).filter((x) => x.w > 0);
  scored.sort((a, b) => b.w - a.w || (a.c.cost - b.c.cost));
  return scored[0]?.c || null;
}

function aiChooseProduction(state, f, city, ctx) {
  const choices = getProductionChoices(state, city);
  const atWar = ctx.atWar;
  const prod = getCityYields(state, city).yields.production;
  // 1. 胜利工程
  if (ctx.projectId && ctx.projectCityId === city.id) {
    const ch = choices.find((c) => c.kind === 'project' && c.id === ctx.projectId && c.status === 'available');
    if (ch) return { kind: 'project', id: ch.id };
  }
  // 2. 被围时优先补充军队
  const threatened = cityThreatCount(state, f, city) > 0;
  if (threatened && !hasCombatGarrison(state, f, city) && ctx.combatCount + ctx.queued.combat < ctx.targetCombat + 1) {
    const m = bestMilitaryChoice(choices, state, f);
    if (m) return { kind: 'unit', id: m.id };
  }
  // 3. 开拓
  if (ctx.needSettler && ctx.queued.settler === 0) {
    const ch = choices.find((c) => c.kind === 'unit' && c.id === 'settler' && c.status === 'available');
    if (ch) return { kind: 'unit', id: 'settler' };
  }
  // 4. 工匠
  if (ctx.needBuilder && ctx.counts.builder + ctx.queued.builder < ctx.targetBuilders) {
    const ch = choices.find((c) => c.kind === 'unit' && c.id === 'builder' && c.status === 'available');
    if (ch) return { kind: 'unit', id: 'builder' };
  }
  // 5. 战争时期先填满战斗编制
  if (atWar && ctx.combatCount + ctx.queued.combat < ctx.targetCombat) {
    const m = bestMilitaryChoice(choices, state, f);
    if (m) return { kind: 'unit', id: m.id };
  }
  // 6. 区域
  const district = pickDistrictChoice(state, f, city, choices);
  if (district) return { kind: 'district', id: district.ch.id, tileKey: district.tileKey };
  // 7. 奇观
  const wonder = pickWonderForCity(state, f, city, choices);
  if (wonder && ctx.turn >= 12) return { kind: 'wonder', id: wonder.id };
  // 8. 建筑
  const building = pickBuildingChoice(state, f, city, choices, atWar);
  if (building) return { kind: 'building', id: building.id };
  // 9. 保持一支可观的军队
  if (ctx.combatCount + ctx.queued.combat < ctx.targetCombat) {
    const m = bestMilitaryChoice(choices, state, f);
    if (m) return { kind: 'unit', id: m.id };
  }
  // 10. 如果还有可建区域，优先补区域
  if (district) return { kind: 'district', id: district.ch.id, tileKey: district.tileKey };
  // 11. 余下的建筑
  if (building) return { kind: 'building', id: building.id };
  // 12. 永远可以继续扩军；如果 Population 太低，则优先训练卫士。
  const m = bestMilitaryChoice(choices, state, f);
  if (m) return { kind: 'unit', id: m.id };
  const fallback = choices.find((c) => c.kind === 'unit' && c.status === 'available');
  return fallback ? { kind: 'unit', id: fallback.id } : null;
}

function applyAIProduction(state, f, city, pick) {
  if (!pick) return false;
  if (pick.kind === 'district') {
    const res = startDistrictProduction(state, city, pick.id, pick.tileKey);
    return res.ok;
  }
  const res = setCityProduction(state, city, pick.kind, pick.id);
  return res.ok;
}

function aiCityManagement(state, f) {
  const cities = getFactionCities(state, f.id).slice().sort((a, b) => a.id - b.id);
  if (!cities.length) return;
  const atWar = warOpponents(state, f.id).length > 0;
  const units = getFactionUnits(state, f.id);
  const counts = { settler: 0, builder: 0, combat: 0, recon: 0 };
  for (const u of units) {
    if (u.type === 'settler') counts.settler++;
    else if (u.type === 'builder') counts.builder++;
    else if (UNITS[u.type].role === 'recon') counts.recon++;
    else if (UNITS[u.type].role === 'combat') counts.combat++;
  }
  const queued = { settler: 0, builder: 0, combat: 0, recon: 0 };
  for (const c of cities) {
    const p = c.production;
    if (!p || p.kind !== 'unit') continue;
    if (p.id === 'settler') queued.settler++;
    else if (p.id === 'builder') queued.builder++;
    else if (UNITS[p.id].role === 'recon') queued.recon++;
    else if (UNITS[p.id].role === 'combat') queued.combat++;
  }
  const targetCombat = 1 + Math.floor(cities.length * 0.75) + (atWar ? 3 : 0) + (f.aiPlan === 'domination' ? 1 : 0);
  const desiredCities = f.aiPlan === 'domination' ? 6 : 5;
  const capacityOk = aiHasSettleCapacity(state, f);
  const needSettler = capacityOk && (cities.length + counts.settler + queued.settler < desiredCities);
  const targetBuilders = Math.min(4, Math.max(1, cities.length));
  const projectId = bestProjectForPlan(state, f);
  const projectCityId = projectId ? bestProjectCity(state, f, projectId) : null;
  for (const city of cities) {
    if (city.production) continue;
    const needBuilder = counts.builder + queued.builder < targetBuilders;
    const ctx = {
      atWar, turn: state.turn, counts, queued, targetCombat, targetBuilders, needSettler, needBuilder,
      projectId, projectCityId,
    };
    const pick = aiChooseProduction(state, f, city, ctx);
    if (!pick) continue;
    // 某些项目在第一次检查后可能已不可用（例如同时建造的奇观），失败时再试一次备选。
    if (!applyAIProduction(state, f, city, pick)) {
      const fallback = getProductionChoices(state, city).find((c) => c.kind === 'unit' && c.status === 'available');
      if (fallback) applyAIProduction(state, f, city, { kind: 'unit', id: fallback.id });
      continue;
    }
    if (pick.kind === 'unit') {
      if (pick.id === 'settler') queued.settler++;
      else if (pick.id === 'builder') queued.builder++;
      else if (UNITS[pick.id].role === 'recon') queued.recon++;
      else queued.combat++;
    }
    if (pick.kind === 'district') {
      const i = getDistrictPlacementTiles(state, city, pick.id).findIndex((x) => x.key === pick.tileKey);
      void i;
    }
  }
}

function aiTryPurchase(state, f) {
  if (warOpponents(state, f.id).length && f.gold < 80) return;
  if (f.gold < 85) return;
  const cities = getFactionCities(state, f.id).slice().sort((a, b) => b.pop - a.pop);
  const atWar = warOpponents(state, f.id).length > 0;
  for (const city of cities) {
    const choices = getProductionChoices(state, city);
    const affordable = choices.filter((c) => (c.kind === 'unit' || c.kind === 'building') && c.status === 'available' && c.purchaseCost + 15 <= f.gold);
    if (!affordable.length) continue;
    // 先买高价值建筑；战争时期可能优先买一支能立即行动的队伍。
    let pick = null;
    if (atWar) {
      const threat = cityThreatCount(state, f, city) > 0;
      if (threat) pick = bestMilitaryChoice(choices, state, f);
    }
    if (!pick) {
      const b = pickBuildingChoice(state, f, city, affordable, atWar);
      if (b && aiBuildingWeight(state, f, city, b.id, atWar) >= 6) pick = b;
    }
    if (!pick) {
      const m = bestMilitaryChoice(affordable, state, f);
      const myCombat = getFactionUnits(state, f.id).filter((u) => UNITS[u.type].role === 'combat').length;
      const limit = 1 + Math.floor(cities.length * 0.75) + (atWar ? 3 : 0) + (f.aiPlan === 'domination' ? 1 : 0);
      if (m && myCombat < limit) pick = m;
    }
    if (!pick) {
      const builder = affordable.find((c) => c.kind === 'unit' && c.id === 'builder');
      if (builder && f.id) pick = builder;
    }
    if (!pick) continue;
    if (pick.purchaseCost + 15 > f.gold) continue;
    // 支付、部署与人类玩家完全相同的规则。
    buyItem(state, city, pick.kind, pick.id);
    return;
  }
}

// ---------------------------------------------------------------------------
// 单位行动
// ---------------------------------------------------------------------------

function nearestOwnCity(state, f, unit) {
  let best = null, bestD = 99;
  for (const c of getFactionCities(state, f.id)) {
    const d = hexDistanceCoord(unit.q, unit.r, c.q, c.r);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function chooseAITarget(state, f, unit) {
  const def = UNITS[unit.type];
  const ranged = !!def.rangedStrength;
  const targets = enemyTargetsFor(state, f.id);
  const ownCities = getFactionCities(state, f.id);
  let best = null, bestScore = -Infinity;
  for (const t of targets) {
    const tt = state.tiles[t.key];
    if (!tt) continue;
    if (t.type === 'unit') {
      const u = t.unit;
      if (u.hp <= 0) continue;
      const dist = hexDistanceCoord(unit.q, unit.r, tt.q, tt.r);
      let threat = 0;
      for (const c of ownCities) {
        const cd = hexDistanceCoord(c.q, c.r, tt.q, tt.r);
        if (cd <= 2) threat = Math.max(threat, 3.2);
        else if (cd <= 4) threat = Math.max(threat, 1.5);
        else if (cd <= 6) threat = Math.max(threat, 0.5);
      }
      const civilian = u.unitClass === 'civilian';
      let value = 1.1 + threat + (civilian ? 0.7 : 0) + (u.hp <= 35 ? 0.5 : 0);
      if (UNITS[u.type].rangedStrength) value += 0.25;
      if (ranged && civilian) value -= 0.15;
      const score = value - dist * 0.13;
      if (score > bestScore) { bestScore = score; best = t; }
    } else {
      const c = t.city;
      if (ranged && c.hp <= 0) continue; // 远程无法进城，交给近战部队
      const dist = hexDistanceCoord(unit.q, unit.r, tt.q, tt.r);
      let value = 2.5 + (c.hp <= 30 ? 1.4 : 0) + (c.isCapital ? 0.6 : 0) + (c.hp <= 0 ? 2.4 : 0);
      if (!ranged) value += 0.35;
      if (ranged && c.hp <= 20) value -= 1.8;
      const score = value - dist * 0.11;
      if (score > bestScore) { bestScore = score; best = t; }
    }
  }
  return best;
}

function tryAttackAITarget(state, unit, targetKey) {
  const def = UNITS[unit.type];
  const ranged = !!def.rangedStrength;
  const range = ranged ? (def.range || 1) : 1;
  let target = state.tiles[targetKey];
  if (!target) return false;
  const inRange = (q, r) => {
    const d = hexDistanceCoord(q, r, target.q, target.r);
    return d >= 1 && d <= range;
  };
  if (unit.movesLeft > 0 && inRange(unit.q, unit.r)) {
    const info = getAttackInfo(state, unit, targetKey);
    if (info.valid) { attack(state, unit.id, targetKey); return true; }
  }
  const reach = computeReachable(state, unit);
  let best = null, bestScore = Infinity;
  for (const k of Object.keys(reach.reachable)) {
    const cost = reach.costs[k];
    if (!(cost < unit.movesLeft - 1e-9)) continue;
    const t = state.tiles[k];
    if (!inRange(t.q, t.r)) continue;
    let score = cost * 100 - tileDefenseBonus(t) * 0.4;
    // 站在己方城市中心或丘陵上更安全
    if (t.owner === unit.factionId) score -= 4;
    if (score < bestScore) { bestScore = score; best = k; }
  }
  if (!best) return false;
  const mv = moveUnit(state, unit.id, best);
  if (!mv.ok) return false;
  if (!getUnit(state, unit.id)) return false;
  if (unit.movesLeft <= 0) return false;
  const info = getAttackInfo(state, unit, targetKey);
  if (info.valid) { attack(state, unit.id, targetKey); return true; }
  return false;
}

function moveUnitToward(state, unit, targetKey) {
  if (!unit || unit.movesLeft <= 0) return false;
  const field = bfsField(state, targetKey);
  const startKey = key(unit.q, unit.r);
  const cur = field[startKey];
  if (cur === undefined) return false;
  const reach = computeReachable(state, unit);
  let bestKey = null, bestField = cur, bestCmp = Infinity;
  for (const k of Object.keys(reach.reachable)) {
    const fv = field[k];
    if (fv === undefined) continue;
    if (fv > bestField) continue;
    if (fv === bestField) {
      // 同等进展时优先停在高地 / 己方领土，且少花移动力以保留选择。
      const t = state.tiles[k];
      const cmp = reach.costs[k] - tileDefenseBonus(t) * 0.05;
      if (cmp < bestCmp) { bestCmp = cmp; bestKey = k; }
      continue;
    }
    bestField = fv;
    bestCmp = reach.costs[k] - tileDefenseBonus(state.tiles[k]) * 0.05;
    bestKey = k;
  }
  if (!bestKey) return false;
  const res = moveUnit(state, unit.id, bestKey);
  return res.ok;
}

function bestImmediateImprovement(state, f, unit) {
  const opts = getImprovementOptions(state, unit).filter((o) => o.ok);
  if (!opts.length) return null;
  const tile = state.tiles[key(unit.q, unit.r)];
  let best = null, bestGain = -Infinity;
  for (const o of opts) {
    const gain = getImprovementGain(state, unit.factionId, tile, o.id);
    if (gain > bestGain) { bestGain = gain; best = o.id; }
  }
  if (best && bestGain > 0.25) return best;
  return null;
}

function findBuilderTarget(state, f, unit, reserved) {
  const comp = landComponent(state, key(unit.q, unit.r));
  let best = null, bestScore = -Infinity;
  for (const k of Object.keys(comp)) {
    if (reserved[k]) continue;
    const t = state.tiles[k];
    if (!t || t.owner !== f.id) continue;
    if (t.district) continue;
    if (getCityAt(state, k)) continue;
    if (t.q === undefined) continue;
    for (const impId of Object.keys(IMPROVEMENTS)) {
      if (t.improvement === impId) continue;
      if (!improvementAllowed(state, t, impId)) continue;
      const gain = getImprovementGain(state, f.id, t, impId);
      if (gain <= 0.3) continue;
      const dist = hexDistanceCoord(unit.q, unit.r, t.q, t.r);
      const score = gain - dist * 0.11;
      if (score > bestScore) { bestScore = score; best = { key: k, imp: impId, tileKey: k }; }
    }
  }
  return best;
}

function aiSettleActions(state, f) {
  const settlers = getFactionUnits(state, f.id).filter((u) => u.type === 'settler').sort((a, b) => a.id - b.id);
  if (!settlers.length) return;
  const reserved = {};
  for (const u of settlers) {
    if (state.over) return;
    if (!getUnit(state, u.id)) continue;
    // 没有城市的部族不应让第一位开拓者四处寻找“更完美”的位置；
    // 当前落脚点合法就立即建立第一座城市，避免把开局浪费在迁徙上。
    if (getFactionCities(state, f.id).length === 0 && canFoundCity(state, u).ok) {
      foundCity(state, u.id);
      continue;
    }
    let site = u.aiSiteKey || null;
    if (site && (!isSettleSite(state, f.id, state.tiles[site]) || reserved[site])) site = null;
    if (!site) site = findBestSettleSpot(state, f, u, reserved);
    if (!site) { u.aiSiteKey = null; continue; }
    reserved[site] = true;
    u.aiSiteKey = site;
    const cur = key(u.q, u.r);
    if (cur === site) {
      const res = foundCity(state, u.id);
      if (res.ok) continue;
    }
    if (u.movesLeft <= 0) continue;
    moveUnitToward(state, u, site);
    if (state.over) return;
    const still = getUnit(state, u.id);
    if (!still) continue;
    if (key(still.q, still.r) === site) {
      foundCity(state, still.id);
    }
  }
}

function aiBuilderActions(state, f) {
  const builders = getFactionUnits(state, f.id).filter((u) => u.type === 'builder').sort((a, b) => a.id - b.id);
  if (!builders.length) return;
  const reserved = {};
  for (const u of builders) {
    if (state.over) return;
    if (!getUnit(state, u.id)) continue;
    if (u.movesLeft <= 0 || u.charges <= 0) continue;
    const here = bestImmediateImprovement(state, f, u);
    if (here) {
      improveTile(state, u.id, here);
      continue;
    }
    const target = findBuilderTarget(state, f, u, reserved);
    if (!target) continue;
    reserved[target.key] = true;
    moveUnitToward(state, u, target.key);
    if (state.over) return;
    const still = getUnit(state, u.id);
    if (!still) continue;
    if (still.movesLeft > 0 && key(still.q, still.r) === target.key) {
      const opts = getImprovementOptions(state, still).filter((o) => o.ok);
      if (opts.some((o) => o.id === target.imp)) {
        const gain = getImprovementGain(state, f.id, state.tiles[target.key], target.imp);
        if (gain > 0.1) improveTile(state, still.id, target.imp);
      }
    }
  }
}

function aiScoutActions(state, f) {
  const scouts = getFactionUnits(state, f.id).filter((u) => UNITS[u.type].role === 'recon').sort((a, b) => a.id - b.id);
  for (const u of scouts) {
    if (state.over) return;
    if (!getUnit(state, u.id)) continue;
    if (u.fortified) u.fortified = false;
    if (u.movesLeft <= 0) continue;
    const comp = landComponent(state, key(u.q, u.r));
    const villageTarget = (state.villages || [])
      .filter((v) => !v.visited && comp[key(v.q, v.r)] && !(v.q === u.q && v.r === u.r))
      .sort((a, b) => hexDistanceCoord(u.q, u.r, a.q, a.r) - hexDistanceCoord(u.q, u.r, b.q, b.r))[0];
    if (villageTarget) { moveUnitToward(state, u, key(villageTarget.q, villageTarget.r)); continue; }
    let best = null, bestD = Infinity;
    for (const k of Object.keys(comp)) {
      if (f.explored[k]) continue;
      const t = state.tiles[k];
      if (!t || TERRAIN[t.terrain].water || t.terrain === 'mountain') continue;
      const d = hexDistanceCoord(u.q, u.r, t.q, t.r);
      // 更远端略加分，让斥候向外扩散
      const score = d - (t.hills ? 0.2 : 0);
      if (score < bestD) { bestD = score; best = k; }
    }
    if (!best) {
      // 附近已无可探索的陆地：回最近的己方城市附近休整。
      if (u.movesLeft > 0) {
        const city = nearestOwnCity(state, f, u);
        if (city && !(u.q === city.q && u.r === city.r)) moveUnitToward(state, u, key(city.q, city.r));
      }
      continue;
    }
    moveUnitToward(state, u, best);
  }
}

function aiGarrisonAct(state, f, u) {
  if (u.movesLeft <= 0) return;
  const here = getCityAt(state, key(u.q, u.r));
  if (here && here.factionId === f.id) {
    if (!u.fortified) fortifyUnit(state, u.id);
    return;
  }
  const cities = getFactionCities(state, f.id);
  let best = null, bestD = Infinity;
  for (const c of cities) {
    if (hasCombatGarrison(state, f, c)) continue;
    const d = hexDistanceCoord(u.q, u.r, c.q, c.r);
    if (d < bestD) { bestD = d; best = c; }
  }
  if (best) {
    moveUnitToward(state, u, key(best.q, best.r));
    if (state.over) return;
    const still = getUnit(state, u.id);
    if (still && still.movesLeft > 0) {
      const c2 = getCityAt(state, key(still.q, still.r));
      if (c2 && c2.factionId === f.id) fortifyUnit(state, still.id);
    }
  } else {
    fortifyUnit(state, u.id);
  }
}

function aiMilitaryActions(state, f) {
  const atWarAny = warOpponents(state, f.id).length > 0;
  const units = getFactionUnits(state, f.id).filter((u) => UNITS[u.type].role === 'combat').sort((a, b) => a.id - b.id);
  if (atWarAny) for (const u of units) if (u.fortified) u.fortified = false;
  for (const u of units) {
    if (state.over) return;
    const unit = getUnit(state, u.id);
    if (!unit || unit.factionId !== f.id) continue;
    if (unit.movesLeft <= 0) continue;
    if (!warOpponents(state, f.id).length) {
      if (unit.fortified) continue;
      aiGarrisonAct(state, f, unit);
      continue;
    }
    // 低生命的部队先回城治疗。
    if (unit.hp < 35) {
      const city = nearestOwnCity(state, f, unit);
      if (city) {
        const cHere = getCityAt(state, key(unit.q, unit.r));
        if (cHere && cHere.factionId === f.id) {
          if (unit.hp < unit.maxHp) healUnit(state, unit.id);
        } else if (unit.movesLeft > 0) {
          moveUnitToward(state, unit, key(city.q, city.r));
        }
      }
      continue;
    }
    const target = chooseAITarget(state, f, unit);
    if (!target) { aiGarrisonAct(state, f, unit); continue; }
    const acted = tryAttackAITarget(state, unit, target.key);
    if (acted) continue;
    if (getUnit(state, unit.id) && unit.movesLeft > 0) {
      moveUnitToward(state, unit, target.key);
      // 移动后如果还剩行动力且已进入射程，再尝试一次攻击。
      const still = getUnit(state, unit.id);
      if (still && still.movesLeft > 0) {
        const info = getAttackInfo(state, still, target.key);
        if (info.valid) attack(state, still.id, target.key);
      }
    }
  }
}

function aiCityDefense(state, f) {
  for (const city of getFactionCities(state, f.id)) {
    if (state.over) return;
    if (city.attackUsed) continue;
    const targets = getCityAttackTargets(state, city);
    if (!targets.length) continue;
    // 优先攻击生命最低、离城市最近的敌军。
    let best = null, bestScore = Infinity;
    for (const k of targets) {
      const t = state.tiles[k];
      const enemies = unitsAt(state, k).filter((u) => u.factionId !== city.factionId && isAtWar(state, city.factionId, u.factionId));
      for (const u of enemies) {
        const d = hexDistanceCoord(city.q, city.r, t.q, t.r);
        const score = u.hp * 0.5 + d * 5 - getUnitDefenseStrength(state, u) * 1.2;
        if (score < bestScore) { bestScore = score; best = k; }
      }
    }
    if (best) cityRangedAttack(state, city, best);
  }
}

function aiFaith(state, f) {
  if (!f.religionId) {
    if ((f.faith || 0) < FOUND_RELIGION_COST) return;
    if (!factionHasCompleteDistrict(state, f.id, 'sanctum')) return;
    const avail = getAvailableReligions(state);
    if (!avail.length) return;
    const preferredId = f.aiPlan === 'science' ? 'starfire' : f.aiPlan === 'culture' ? 'verse' : f.aiPlan === 'domination' ? 'forge' : null;
    const rel = avail.find((r) => r.id === preferredId) || avail[0];
    foundReligion(state, f.id, rel.id);
    return;
  }
  if ((f.faith || 0) >= SPREAD_RELIGION_COST) {
    const target = getFactionCities(state, f.id).filter((c) => c.religion !== f.religionId).sort((a, b) => b.pop - a.pop)[0];
    if (target) spreadReligion(state, f.id, target.id);
  }
}

// ---------------------------------------------------------------------------
// 回合总控
// ---------------------------------------------------------------------------

export function takeAITurn(state, factionId) {
  const f = state.factions[factionId];
  if (!f || f.eliminated || state.over) return;
  evaluateBoosts(state, f.id);
  ensureAIResearch(state, f);
  aiDiplomacy(state, f);
  if (state.over) return;
  chooseAIPolicies(state, f);
  aiCityManagement(state, f);
  aiTryPurchase(state, f);
  aiFaith(state, f);
  if (state.over) return;
  aiCityDefense(state, f);
  if (state.over) return;
  aiScoutActions(state, f);
  if (state.over) return;
  aiMilitaryActions(state, f);
  if (state.over) return;
  aiSettleActions(state, f);
  if (state.over) return;
  aiBuilderActions(state, f);
  if (state.over) return;
  evaluateBoosts(state, f.id);
}

export { aiCityManagement, aiMilitaryActions, aiSettleActions, aiBuilderActions, aiScoutActions, aiCityDefense, aiTryPurchase, chooseAIPolicies, ensureAIResearch, aiDiplomacy };
