// 《文明6》核心数值与规则计算引擎 v2
// 包含：地块产出、专业区域相邻加成、万神殿/城邦宗主国/伟人/工业现代建筑加成、住房宜居度、文明6指数战斗公式

import { getNeighbors, getDirectionBetween, hexDistance } from '../core/hex.js';
import {
  TERRAINS, FEATURES, NATURAL_WONDERS, RESOURCES,
  IMPROVEMENTS, DISTRICTS, BUILDINGS, WONDERS, UNITS, PROMOTIONS,
} from '../data/entities.js';
import { CIVILIZATIONS } from '../data/civilizations.js';
import { GOVERNMENTS } from '../data/policies.js';

export function civHasPolicy(civ, policyId) {
  return Boolean(civ && civ.policies && civ.policies.includes(policyId));
}

export function getWaterQuality(state, col, row) {
  const tile = state.getTile(col, row);
  if (!tile) return { type: 'none', housing: 2, label: '无水源 (+2住房)' };
  if (tile.hasRiver) return { type: 'fresh', housing: 5, label: '淡水河流 (+5住房)' };
  const nbs = getNeighbors(col, row, state.mapWidth, state.mapHeight);
  for (const n of nbs) {
    const nt = state.getTile(n.col, n.row);
    if (nt && nt.feature === 'oasis') return { type: 'fresh', housing: 5, label: '绿洲淡水 (+5住房)' };
  }
  for (const n of nbs) {
    const nt = state.getTile(n.col, n.row);
    if (nt && nt.terrain === 'coast') return { type: 'coast', housing: 3, label: '沿海 (+3住房)' };
  }
  return { type: 'none', housing: 2, label: '无水源 (+2住房)' };
}

export function isResourceVisible(state, civId, resId) {
  if (!resId) return false;
  const r = RESOURCES[resId];
  if (!r) return false;
  if (!r.revealTech) return true;
  return state.civHasTech(civId, r.revealTech);
}

export function getTileYields(state, tile, viewerCivId = 0) {
  const y = { food: 0, prod: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  if (!tile || tile.elevation === 'mountain') return y;

  const base = TERRAINS[tile.terrain];
  if (base) { y.food += base.food; y.prod += base.prod; y.gold += base.gold; }
  if (tile.elevation === 'hills') y.prod += 1;

  if (tile.feature && FEATURES[tile.feature]) {
    const f = FEATURES[tile.feature];
    y.food += f.food || 0;
    y.prod += f.prod || 0;
    y.gold += f.gold || 0;
  }

  const civId = tile.ownerCivId !== null ? tile.ownerCivId : viewerCivId;
  const civ = civId >= 0 ? state.civs[civId] : null;

  if (tile.resource && isResourceVisible(state, civId, tile.resource)) {
    const r = RESOURCES[tile.resource];
    y.food += r.food || 0;
    y.prod += r.prod || 0;
    y.gold += r.gold || 0;
    y.science += r.science || 0;
    y.culture += r.culture || 0;
    y.faith += r.faith || 0;
  }

  // 万神殿：沙漠民俗
  if (civ?.pantheon === 'desert_folklore' && tile.terrain === 'desert') {
    y.faith += 1;
  }
  if (tile.terrain === 'coast' && civ && state.isSuzerainOf(civId, 'auckland')) {
    y.prod += state.civHasTech(civId, 'industrialization') ? 2 : 1;
  }

  if (tile.improvement && IMPROVEMENTS[tile.improvement]) {
    const imp = IMPROVEMENTS[tile.improvement];
    y.food += imp.food || 0;
    y.prod += imp.prod || 0;
    y.gold += imp.gold || 0;

    if (tile.improvement === 'mine') {
      if (state.civHasTech(civId, 'apprenticeship')) y.prod += 1;
      if (state.civHasTech(civId, 'industrialization')) y.prod += 1;
    }
    if (tile.improvement === 'lumber_mill' && state.civHasTech(civId, 'machinery')) y.prod += 1;
    if (tile.improvement === 'pasture' && state.civHasTech(civId, 'stirrups')) y.food += 1;
    if (tile.improvement === 'fishing_boats') {
      if (state.civHasTech(civId, 'cartography')) y.gold += 2;
      if (civ?.pantheon === 'god_of_the_sea') { y.prod += 1; y.food += 1; }
    }
    if (tile.improvement === 'farm' && state.civHasCivic(civId, 'feudalism')) {
      const adjFarms = getNeighbors(tile.col, tile.row, state.mapWidth, state.mapHeight)
        .filter((n) => state.getTile(n.col, n.row)?.improvement === 'farm').length;
      y.food += Math.floor(adjFarms / 2);
    }
    // 鲁尔山谷：本城矿山/采石场 +1 锤
    if (tile.cityId && (tile.improvement === 'mine' || tile.improvement === 'quarry')) {
      const city = state.getCityById(tile.cityId);
      if (city && city.wonders.includes('ruhr_valley')) y.prod += 1;
    }
  }

  const nbs = getNeighbors(tile.col, tile.row, state.mapWidth, state.mapHeight);
  for (const n of nbs) {
    const nt = state.getTile(n.col, n.row);
    if (nt && nt.naturalWonder && NATURAL_WONDERS[nt.naturalWonder]) {
      const nw = NATURAL_WONDERS[nt.naturalWonder];
      y.food += nw.adjFood || 0;
      y.prod += nw.adjProd || 0;
      y.science += nw.adjScience || 0;
      y.faith += nw.adjFaith || 0;
    }
  }

  if (tile.cityId && tile.terrain === 'desert' && tile.feature !== 'floodplains') {
    const city = state.getCityById(tile.cityId);
    if (city && city.wonders.includes('petra')) { y.food += 2; y.gold += 2; y.prod += 1; }
  }

  const cityHere = state.getCityAt(tile.col, tile.row);
  if (cityHere) {
    y.food = Math.max(y.food, 2);
    y.prod = Math.max(y.prod, 1);
  }
  return y;
}

export function calcDistrictAdjacency(state, civId, districtId, col, row) {
  const tile = state.getTile(col, row);
  const def = DISTRICTS[districtId];
  if (!tile || !def) return { amount: 0, yieldType: 'prod', breakdown: [] };

  const civ = state.civs[civId];
  const civDef = CIVILIZATIONS[civ.civKey];
  const nbs = getNeighbors(col, row, state.mapWidth, state.mapHeight).map((n) => state.getTile(n.col, n.row)).filter(Boolean);

  let amount = 0;
  let minorDistrictCount = 0;
  let minorForestCount = 0;
  let minorJungleCount = 0;
  let minorMineCount = 0;
  const breakdown = [];
  const isDistrictTile = (t) => Boolean(t.district || state.getCityAt(t.col, t.row));

  for (const nt of nbs) {
    if (isDistrictTile(nt)) minorDistrictCount++;
    if (nt.feature === 'woods') minorForestCount++;
    if (nt.feature === 'rainforest') minorJungleCount++;
    if (nt.improvement === 'mine' || nt.improvement === 'lumber_mill') minorMineCount++;
  }

  const distAdjBonus = civDef.meijiAdjacency ? minorDistrictCount : Math.floor(minorDistrictCount / 2);

  if (districtId === 'campus') {
    const mountains = nbs.filter((t) => t.elevation === 'mountain').length;
    const reefs = nbs.filter((t) => t.naturalWonder === 'reef').length;
    const jungleBonus = Math.floor(minorJungleCount / 2);
    if (mountains > 0) { amount += mountains; breakdown.push(`山脉 +${mountains}`); }
    if (reefs > 0) { amount += reefs * 2; breakdown.push(`大堡礁 +${reefs * 2}`); }
    if (jungleBonus > 0) { amount += jungleBonus; breakdown.push(`雨林 +${jungleBonus}`); }
    if (distAdjBonus > 0) { amount += distAdjBonus; breakdown.push(`相邻区域 +${distAdjBonus}`); }
    if (civHasPolicy(civ, 'natural_philosophy') && amount > 0) { breakdown.push('自然哲学 ×2'); amount *= 2; }
  } else if (districtId === 'holy_site') {
    const nwCount = nbs.filter((t) => t.naturalWonder).length;
    const mountains = nbs.filter((t) => t.elevation === 'mountain').length;
    const woodsBonus = Math.floor(minorForestCount / 2);
    if (nwCount > 0) { amount += nwCount * 2; breakdown.push(`自然奇观 +${nwCount * 2}`); }
    if (mountains > 0) { amount += mountains; breakdown.push(`山脉 +${mountains}`); }
    if (woodsBonus > 0) { amount += woodsBonus; breakdown.push(`森林 +${woodsBonus}`); }
    if (distAdjBonus > 0) { amount += distAdjBonus; breakdown.push(`相邻区域 +${distAdjBonus}`); }
    if (civ.pantheon === 'dance_of_the_aurora') {
      const tundras = nbs.filter((t) => t.terrain === 'tundra').length;
      if (tundras > 0) { amount += tundras; breakdown.push(`极光之舞 +${tundras}`); }
    }
    if (civ.pantheon === 'desert_folklore') {
      const deserts = nbs.filter((t) => t.terrain === 'desert').length;
      if (deserts > 0) { amount += deserts; breakdown.push(`沙漠民俗 +${deserts}`); }
    }
  } else if (districtId === 'commercial_hub') {
    if (tile.hasRiver) { amount += 2; breakdown.push('沿河 +2'); }
    const harbors = nbs.filter((t) => t.district === 'harbor').length;
    if (harbors > 0) { amount += harbors * 2; breakdown.push(`港口 +${harbors * 2}`); }
    if (distAdjBonus > 0) { amount += distAdjBonus; breakdown.push(`相邻区域 +${distAdjBonus}`); }
    if (civHasPolicy(civ, 'town_charters') && amount > 0) { breakdown.push('城镇特许状 ×2'); amount *= 2; }
  } else if (districtId === 'industrial_zone' || districtId === 'hansa') {
    const quarries = nbs.filter((t) => t.improvement === 'quarry').length;
    if (quarries > 0) { amount += quarries; breakdown.push(`采石场 +${quarries}`); }
    if (districtId === 'hansa') {
      const comm = nbs.filter((t) => t.district === 'commercial_hub').length;
      const resCount = nbs.filter((t) => t.resource && isResourceVisible(state, civId, t.resource)).length;
      if (comm > 0) { amount += comm * 2; breakdown.push(`商业中心 +${comm * 2}`); }
      if (resCount > 0) { amount += resCount; breakdown.push(`相邻资源 +${resCount}`); }
    } else {
      const mineBonus = Math.floor(minorMineCount / 2);
      if (mineBonus > 0) { amount += mineBonus; breakdown.push(`矿山/伐木场 +${mineBonus}`); }
    }
    if (distAdjBonus > 0) { amount += distAdjBonus; breakdown.push(`相邻区域 +${distAdjBonus}`); }
    if (civHasPolicy(civ, 'craftsmen') && amount > 0) { breakdown.push('工匠 ×2'); amount *= 2; }
  } else if (districtId === 'theater_square' || districtId === 'acropolis') {
    const wonders = nbs.filter((t) => t.wonder).length;
    if (wonders > 0) { amount += wonders * 2; breakdown.push(`世界奇观 +${wonders * 2}`); }
    if (districtId === 'acropolis') {
      const cc = nbs.filter((t) => state.getCityAt(t.col, t.row)).length;
      if (cc > 0) { amount += 1; breakdown.push('市中心 +1'); }
      if (minorDistrictCount > 0) { amount += minorDistrictCount; breakdown.push(`卫城区域 +${minorDistrictCount}`); }
    } else if (distAdjBonus > 0) {
      amount += distAdjBonus; breakdown.push(`相邻区域 +${distAdjBonus}`);
    }
  } else if (districtId === 'harbor') {
    const cc = nbs.filter((t) => state.getCityAt(t.col, t.row)).length;
    const seaRes = nbs.filter((t) => (t.terrain === 'coast' || t.terrain === 'ocean') && t.resource).length;
    if (cc > 0) { amount += 2; breakdown.push('市中心 +2'); }
    if (seaRes > 0) { amount += seaRes; breakdown.push(`海洋资源 +${seaRes}`); }
    if (distAdjBonus > 0) { amount += distAdjBonus; breakdown.push(`相邻区域 +${distAdjBonus}`); }
  } else if (districtId === 'encampment') {
    amount = 1; breakdown.push('军营基础 +1');
  } else if (districtId === 'spaceport') {
    amount = 2; breakdown.push('宇航中心 +2 科技');
  }

  return { amount, yieldType: def.yieldType, breakdown };
}

export function getCityDistrictLimit(state, city) {
  const civ = state.civs[city.civId];
  const civDef = CIVILIZATIONS[civ.civKey];
  return 1 + Math.floor(Math.max(0, city.pop - 1) / 3) + (civDef.extraDistrictSlot || 0);
}

export function getCityPopDistrictCount(city) {
  return city.districts.filter((d) => !DISTRICTS[d.id]?.noPopLimit).length;
}

export function getValidPlacementTiles(state, city, kind, itemId) {
  const results = [];
  const cityTiles = state.tiles.filter((t) => t.cityId === city.id && hexDistance(city.col, city.row, t.col, t.row) <= 3);

  for (const t of cityTiles) {
    if (t.col === city.col && t.row === city.row) continue;
    if (t.elevation === 'mountain' || t.naturalWonder || t.district || t.wonder) continue;

    if (kind === 'district') {
      const def = DISTRICTS[itemId];
      if (!def) continue;
      if (def.isWaterDistrict) { if (t.terrain !== 'coast') continue; }
      else { if (t.terrain === 'coast' || t.terrain === 'ocean') continue; }
      if (def.mustBeHills && t.elevation !== 'hills') continue;
      if (def.flatOnly && t.elevation !== 'flat') continue;
      if (def.cannotAdjCityCenter && hexDistance(city.col, city.row, t.col, t.row) <= 1) continue;
      results.push({ col: t.col, row: t.row, adj: calcDistrictAdjacency(state, city.civId, itemId, t.col, t.row) });
    } else if (kind === 'wonder') {
      const w = WONDERS[itemId];
      if (!w) continue;
      if (t.terrain === 'coast' || t.terrain === 'ocean') continue;
      if (w.flatOnly && t.elevation !== 'flat') continue;
      if (w.terrains && !w.terrains.includes(t.terrain)) continue;
      if (w.requiresRiver && !t.hasRiver) continue;
      results.push({ col: t.col, row: t.row, adj: null });
    }
  }
  return results;
}

export function computeCityStats(state, city) {
  const civ = state.civs[city.civId];
  const civDef = CIVILIZATIONS[civ.civKey];
  const gov = GOVERNMENTS[civ.government] || GOVERNMENTS.chiefdom;
  const cityTile = state.getTile(city.col, city.row);
  const ownedTiles = state.tiles.filter((t) => t.cityId === city.id);

  // --- 住房 ---
  const water = getWaterQuality(state, city.col, city.row);
  let housing = water.housing;
  if (city.isCapital) housing += 1;
  for (const bId of city.buildings) housing += BUILDINGS[bId]?.housing || 0;
  for (const d of city.districts) housing += DISTRICTS[d.id]?.housing || 0;
  for (const wId of city.wonders) housing += WONDERS[wId]?.housing || 0;
  let impHousing = 0;
  for (const t of ownedTiles) if (t.improvement && IMPROVEMENTS[t.improvement]?.housing) impHousing += IMPROVEMENTS[t.improvement].housing;
  housing += Math.floor(impHousing);
  if (gov.effects.districtCityHousing && city.districts.length > 0) housing += gov.effects.districtCityHousing;
  if (gov.effects.wallHousing) {
    if (city.buildings.includes('ancient_walls')) housing += gov.effects.wallHousing;
    if (city.buildings.includes('medieval_walls')) housing += gov.effects.wallHousing;
  }

  // --- 宜居度 ---
  const amenitiesNeeded = Math.floor(Math.max(0, city.pop - 1) / 2);
  let amenities = (city.isCapital ? 1 : 0) + (civ.luxuryAmenities || 0);
  if (state.isSuzerainOf(city.civId, 'zanzibar')) amenities += 2; // 桑给巴尔宗主国 +2宜居
  for (const d of city.districts) amenities += DISTRICTS[d.id]?.amenities || 0;
  for (const bId of city.buildings) amenities += BUILDINGS[bId]?.amenities || 0;
  if (gov.effects.districtCityAmenity && city.districts.length > 0) amenities += gov.effects.districtCityAmenity;
  if (civHasPolicy(civ, 'charismatic_leader')) amenities += 1;

  let colosseumBonus = false;
  for (const other of state.cities) {
    if (other.civId === city.civId && other.wonders.includes('colosseum')) {
      const wt = state.tiles.find((t) => t.cityId === other.id && t.wonder === 'colosseum');
      if (wt && hexDistance(city.col, city.row, wt.col, wt.row) <= 6) {
        colosseumBonus = true; amenities += 2; break;
      }
    }
  }

  const amenityDiff = amenities - amenitiesNeeded;
  let amenityMult = 1.0, amenityStatus = '满足 (0%)';
  if (amenityDiff >= 3) { amenityMult = 1.10; amenityStatus = '狂喜 (+10%)'; }
  else if (amenityDiff >= 1) { amenityMult = 1.05; amenityStatus = '高兴 (+5%)'; }
  else if (amenityDiff <= -3) { amenityMult = 0.85; amenityStatus = '不满 (-15%)'; }
  else if (amenityDiff <= -1) { amenityMult = 0.95; amenityStatus = '低落 (-5%)'; }

  let growthMult = 1.0, housingNote = water.label;
  if (city.pop >= housing + 5) { growthMult = 0; housingNote = '住房严重不足 (停滞)'; }
  else if (city.pop >= housing) { growthMult = 0.25; housingNote = '住房达上限 (-75%成长)'; }
  else if (city.pop >= housing - 1) { growthMult = 0.50; housingNote = '接近住房上限 (-50%成长)'; }
  if (state.civHasWonder(city.civId, 'hanging_gardens')) growthMult *= 1.15;
  if (civ.pantheon === 'fertility_rites') growthMult *= 1.15;

  // --- 市民分配 ---
  const workable = ownedTiles.filter((t) =>
    !(t.col === city.col && t.row === city.row) &&
    t.elevation !== 'mountain' && !t.naturalWonder && !t.wonder && !t.district &&
    hexDistance(city.col, city.row, t.col, t.row) <= 3
  );
  const validKeys = new Set(workable.map((t) => `${t.col},${t.row}`));
  city.lockedTiles = (city.lockedTiles || []).filter((k) => validKeys.has(k));
  const workedKeys = new Set(city.lockedTiles.slice(0, city.pop));
  const remainingSlots = Math.max(0, city.pop - workedKeys.size);
  if (remainingSlots > 0) {
    const scored = workable
      .filter((t) => !workedKeys.has(`${t.col},${t.row}`))
      .map((t) => {
        const ty = getTileYields(state, t, city.civId);
        return { key: `${t.col},${t.row}`, score: ty.food * 2.4 + ty.prod * 2.2 + ty.science * 2.0 + ty.culture * 2.0 + ty.gold * 0.9 + ty.faith * 1.1 };
      })
      .sort((a, b) => b.score - a.score);
    for (let i = 0; i < Math.min(remainingSlots, scored.length); i++) workedKeys.add(scored[i].key);
  }
  city.workedTiles = Array.from(workedKeys);

  // --- 累加产出 ---
  const yields = { food: 0, prod: 0, gold: 0, science: 0, culture: 0, faith: 0 };
  const ccY = getTileYields(state, cityTile, city.civId);
  for (const k of Object.keys(yields)) yields[k] += ccY[k];

  if (city.isCapital) {
    yields.prod += 2; yields.science += 2; yields.culture += 1; yields.gold += 5;
    if (gov.effects.capitalAllYield) {
      yields.food += 1; yields.prod += 1; yields.gold += 1; yields.science += 1; yields.culture += 1; yields.faith += 1;
    }
    if (civHasPolicy(civ, 'god_king')) { yields.faith += 1; yields.gold += 1; }
    // 城邦 1 使者首都加成
    if (state.getEnvoysIn(city.civId, 'geneva') >= 1) yields.science += 2;
    if (state.getEnvoysIn(city.civId, 'zanzibar') >= 1) yields.gold += 4;
    if (state.getEnvoysIn(city.civId, 'hongkong') >= 1) yields.prod += 2;
  }

  yields.science += city.pop * 0.5;
  yields.culture += city.pop * 0.3;

  for (const key of city.workedTiles) {
    const [c, r] = key.split(',').map(Number);
    const ty = getTileYields(state, state.getTile(c, r), city.civId);
    for (const k of Object.keys(yields)) yields[k] += ty[k];
  }

  // 区域产出 + 城邦 3/6 使者区域加成
  const genEnv = state.getEnvoysIn(city.civId, 'geneva');
  const zanEnv = state.getEnvoysIn(city.civId, 'zanzibar');
  const hkEnv = state.getEnvoysIn(city.civId, 'hongkong');
  const carEnv = state.getEnvoysIn(city.civId, 'carthage');
  if (carEnv >= 6) yields.prod += 1;

  for (const d of city.districts) {
    const adj = calcDistrictAdjacency(state, city.civId, d.id, d.col, d.row);
    if (adj.yieldType && yields[adj.yieldType] !== undefined) yields[adj.yieldType] += adj.amount;
    if (d.id === 'campus') {
      if (civHasPolicy(civ, 'inspiration_card')) yields.science += 2;
      if (genEnv >= 3) yields.science += 2;
      if (genEnv >= 6) yields.science += 2;
    }
    if (d.id === 'commercial_hub') {
      if (zanEnv >= 3) yields.gold += 4;
      if (zanEnv >= 6) yields.gold += 4;
    }
    if (d.id === 'industrial_zone' || d.id === 'hansa') {
      if (hkEnv >= 3) yields.prod += 2;
      if (hkEnv >= 6) yields.prod += 2;
    }
    if (civHasPolicy(civ, 'meritocracy')) yields.culture += 1;
  }

  if (gov.effects.districtFood && city.districts.length > 0) yields.food += gov.effects.districtFood;
  if (gov.effects.districtProdFlat && city.districts.length > 0) yields.prod += gov.effects.districtProdFlat;

  // 建筑产出 (+ 伟人永久建筑加成 + 理性主义/自由市场)
  const gpB = civ.gpBonuses || {};
  for (const bId of city.buildings) {
    const b = BUILDINGS[bId];
    if (b?.yields) {
      for (const [k, v] of Object.entries(b.yields)) {
        let val = v;
        if (b.district === 'campus' && k === 'science' && civHasPolicy(civ, 'rationalism')) val *= 1.5;
        if (b.district === 'commercial_hub' && k === 'gold' && civHasPolicy(civ, 'free_market')) val *= 1.5;
        yields[k] += val;
      }
    }
    if (bId === 'library' && gpB.globalLibSci) yields.science += gpB.globalLibSci;
    if (bId === 'university' && gpB.globalUniSci) yields.science += gpB.globalUniSci;
    if (bId === 'research_lab') {
      if (state.civHasTech(city.civId, 'chemistry')) yields.science += 4;
      if (gpB.globalLabSci) yields.science += gpB.globalLabSci;
    }
    if (bId === 'workshop' && gpB.globalWorkshopCulture) yields.culture += gpB.globalWorkshopCulture;
  }

  // 6 格范围内友城工厂共享 +3 生产力 (文明6经典工业辐射!)
  if (!city.buildings.includes('factory')) {
    const nearFactory = state.cities.some((o) =>
      o.civId === city.civId && o.id !== city.id && o.buildings.includes('factory') && hexDistance(o.col, o.row, city.col, city.row) <= 6
    );
    if (nearFactory) yields.prod += 3;
  }

  for (const wId of city.wonders) {
    const w = WONDERS[wId];
    if (w?.yields) for (const [k, v] of Object.entries(w.yields)) yields[k] += v;
  }
  if (colosseumBonus) yields.culture += 2;
  if (civHasPolicy(civ, 'urban_planning')) yields.prod += 1;
  if (gov.effects.wallFaith) {
    if (city.buildings.includes('ancient_walls')) yields.faith += gov.effects.wallFaith;
    if (city.buildings.includes('medieval_walls')) yields.faith += gov.effects.wallFaith;
  }
  if (civDef.riverBuildBonus && cityTile.hasRiver) yields.food += 1;

  for (const tr of state.tradeRoutes) {
    if (tr.originCityId === city.id) { yields.food += tr.food; yields.prod += tr.prod; yields.gold += tr.gold; }
  }

  // 百分比乘数
  let sciMult = amenityMult, culMult = amenityMult, prodMult = amenityMult, goldMult = amenityMult;
  if (city.wonders.includes('oxford_university')) sciMult += 0.20;
  if (city.wonders.includes('ruhr_valley')) prodMult += 0.25;
  if (state.civHasTech(city.civId, 'scientific_theory') && city.districts.some((d) => d.id === 'campus')) sciMult += 0.25;
  if (gov.effects.districtProdPct && city.districts.length > 0) prodMult += gov.effects.districtProdPct;
  if (gov.effects.empireProdPct) prodMult += gov.effects.empireProdPct;
  if (gov.effects.empireSciPct) sciMult += gov.effects.empireSciPct;
  if (!city.isCapital && civHasPolicy(civ, 'colonial_taxes')) { goldMult += 0.25; prodMult += 0.10; }
  if (civDef.culturePctPerTheater) {
    const theaters = state.cities.filter((c) => c.civId === city.civId)
      .reduce((acc, c) => acc + c.districts.filter((d) => d.id === 'theater_square' || d.id === 'acropolis').length, 0);
    culMult += theaters * civDef.culturePctPerTheater;
  }
  // 日内瓦宗主国：和平时全国科技 +15%
  if (state.isSuzerainOf(city.civId, 'geneva')) {
    const atWarMajor = state.civs.some((o) => o.id !== city.civId && o.alive && state.areAtWar(city.civId, o.id));
    if (!atWarMajor) sciMult += 0.15;
  }

  yields.science = Math.round(yields.science * sciMult * 10) / 10;
  yields.culture = Math.round(yields.culture * culMult * 10) / 10;
  yields.prod = Math.max(1, Math.round(yields.prod * prodMult * 10) / 10);
  yields.gold = Math.round(yields.gold * goldMult * 10) / 10;
  yields.faith = Math.round(yields.faith * amenityMult * 10) / 10;

  const rawNetFood = yields.food - city.pop * 2;
  const netFood = rawNetFood > 0 ? Math.round(rawNetFood * growthMult * 10) / 10 : rawNetFood;
  const foodNeeded = Math.floor(15 + 8 * (city.pop - 1) + Math.pow(city.pop - 1, 1.5) * 2.5);
  const turnsToGrow = netFood > 0 ? Math.ceil(Math.max(1, foodNeeded - city.foodStored) / netFood) : null;

  const garrison = state.getCombatUnitAt(city.col, city.row);
  let baseDefense = Math.max(15, (civ.maxMeleeCs || 20) - 8);
  if (garrison && garrison.civId === city.civId) baseDefense = Math.max(baseDefense, UNITS[garrison.type].cs || 15);
  if (city.buildings.includes('ancient_walls')) baseDefense += 3;
  if (city.buildings.includes('medieval_walls')) baseDefense += 6;
  if (state.civHasTech(city.civId, 'steel')) baseDefense += 8;
  baseDefense += city.districts.length * 2;

  return {
    yields, housing, housingNote, amenities, amenitiesNeeded, amenityStatus,
    netFood, foodNeeded, turnsToGrow, defenseCs: baseDefense,
    districtLimit: getCityDistrictLimit(state, city),
    popDistrictCount: getCityPopDistrictCount(city),
  };
}

export function calcCombatPreview(state, attacker, targetCol, targetRow, isRanged = false) {
  const atkDef = UNITS[attacker.type];
  const atkCiv = attacker.civId >= 0 ? state.civs[attacker.civId] : null;
  const atkCivDef = atkCiv ? CIVILIZATIONS[atkCiv.civKey] : null;
  const atkGov = atkCiv ? GOVERNMENTS[atkCiv.government] : null;

  const targetCity = state.getCityAt(targetCol, targetRow);
  const targetUnit = state.getCombatUnitAt(targetCol, targetRow);
  const atkTile = state.getTile(attacker.col, attacker.row);
  const defTile = state.getTile(targetCol, targetRow);
  if (!defTile || (!targetCity && !targetUnit)) return null;

  const isVsCity = Boolean(targetCity && targetCity.civId !== attacker.civId);
  const atkMods = [], defMods = [];

  let atkCs = isRanged ? (atkDef.rcs || atkDef.cs) : atkDef.cs;
  atkMods.push(`基础战力 ${atkCs}`);

  if (!atkDef.noInjuryPenalty && attacker.hp < 100) {
    const pen = Math.floor((100 - attacker.hp) / 10);
    if (pen > 0) { atkCs -= pen; atkMods.push(`受伤惩罚 -${pen}`); }
  }
  for (const pId of attacker.promotions || []) {
    const p = PROMOTIONS[pId];
    if (!p) continue;
    if (p.flatBonus) { atkCs += p.flatBonus; atkMods.push(`${p.name} +${p.flatBonus}`); }
    if (p.bonusVsLand && !isVsCity) { atkCs += p.bonusVsLand; atkMods.push(`${p.name} +${p.bonusVsLand}`); }
    if (p.rangedAtk && isRanged && !isVsCity) { atkCs += p.rangedAtk; atkMods.push(`${p.name} +${p.rangedAtk}`); }
    if (p.vsCity && isVsCity) { atkCs += p.vsCity; atkMods.push(`${p.name} +${p.vsCity}`); }
  }
  if (atkGov?.effects?.meleeCombatBonus && (atkDef.unitClass === 'melee' || atkDef.unitClass === 'anti_cav')) {
    atkCs += atkGov.effects.meleeCombatBonus; atkMods.push(`${atkGov.name} +${atkGov.effects.meleeCombatBonus}`);
  }
  if (atkGov?.effects?.allCombatBonus) {
    atkCs += atkGov.effects.allCombatBonus; atkMods.push(`${atkGov.name} +${atkGov.effects.allCombatBonus}`);
  }
  if (civHasPolicy(atkCiv, 'national_defense')) { atkCs += 5; atkMods.push('全民皆兵 +5'); }
  if (atkCiv?.gpBonuses?.permanentCS) {
    atkCs += atkCiv.gpBonuses.permanentCS; atkMods.push(`大将军加成 +${atkCiv.gpBonuses.permanentCS}`);
  }
  if (atkCiv && state.isSuzerainOf(attacker.civId, 'carthage')) {
    atkCs += 3; atkMods.push('迦太基宗主国 +3');
  }
  if (targetUnit && targetUnit.civId === -1) {
    if (civHasPolicy(atkCiv, 'discipline')) { atkCs += 5; atkMods.push('纪律(对蛮族) +5'); }
    if (atkCivDef?.vsBarbBonus) { atkCs += atkCivDef.vsBarbBonus; atkMods.push(`神罗皇帝 +${atkCivDef.vsBarbBonus}`); }
  }
  if (isVsCity && civHasPolicy(atkCiv, 'raid') && (atkDef.unitClass === 'melee' || atkDef.unitClass === 'siege')) {
    atkCs += 5; atkMods.push('突袭 +5');
  }
  if (atkCivDef?.coastalCombatBonus) {
    const adjCoast = getNeighbors(attacker.col, attacker.row, state.mapWidth, state.mapHeight)
      .some((n) => state.getTile(n.col, n.row)?.terrain === 'coast');
    if (adjCoast) { atkCs += atkCivDef.coastalCombatBonus; atkMods.push(`神风 +${atkCivDef.coastalCombatBonus}`); }
  }
  if (attacker.type === 'hoplite') {
    const adjH = getNeighbors(attacker.col, attacker.row, state.mapWidth, state.mapHeight)
      .some((n) => { const u = state.getCombatUnitAt(n.col, n.row); return u && u.civId === attacker.civId && u.type === 'hoplite'; });
    if (adjH) { atkCs += 10; atkMods.push('重装步兵方阵 +10'); }
  }
  if (!isRanged) {
    const dir = getDirectionBetween(attacker.col, attacker.row, targetCol, targetRow);
    if (dir >= 0 && atkTile.rivers && atkTile.rivers[dir]) { atkCs -= 5; atkMods.push('跨河攻击 -5'); }
  }
  if (!isRanged && attacker.civId >= 0 && state.civHasCivic(attacker.civId, 'military_tradition')) {
    const flankers = getNeighbors(targetCol, targetRow, state.mapWidth, state.mapHeight)
      .filter((n) => { const u = state.getCombatUnitAt(n.col, n.row); return u && u.id !== attacker.id && u.civId === attacker.civId; }).length;
    if (flankers > 0) { atkCs += flankers * 2; atkMods.push(`夹击加成 +${flankers * 2}`); }
  }
  if (!isVsCity && targetUnit) {
    const defUnitDef = UNITS[targetUnit.type];
    if (atkDef.unitClass === 'anti_cav' && (defUnitDef.unitClass === 'light_cav' || defUnitDef.unitClass === 'heavy_cav')) {
      atkCs += 10; atkMods.push('抗骑兵克制 +10');
    }
    if (atkDef.unitClass === 'melee' && defUnitDef.unitClass === 'anti_cav') {
      atkCs += 5; atkMods.push('近战克制抗骑兵 +5');
    }
  }

  let wallDamageMult = 1.0;
  if (isVsCity && targetCity.wallHp > 0) {
    if (isRanged && atkDef.unitClass !== 'siege') {
      atkCs -= 17; atkMods.push('普通远程攻城惩罚 -17'); wallDamageMult = 0.5;
    } else if (!isRanged) {
      const hasRam = getNeighbors(targetCol, targetRow, state.mapWidth, state.mapHeight)
        .some((n) => { const u = state.getCombatUnitAt(n.col, n.row); return u && u.civId === attacker.civId && u.type === 'battering_ram'; });
      if (!hasRam) { wallDamageMult = 0.15; atkMods.push('无攻城槌(破墙大减)'); }
      else atkMods.push('攻城槌协助(全额破墙)');
    }
  }

  let defCs = 15, defName = '', defHp = 100, defMaxHp = 100;
  if (isVsCity) {
    const stats = computeCityStats(state, targetCity);
    defCs = stats.defenseCs; defName = `🏛️ ${targetCity.name}`; defHp = targetCity.hp; defMaxHp = targetCity.maxHp;
    defMods.push(`城市防御力 ${defCs}`);
    if (targetCity.wallHp > 0) defMods.push(`外城墙 ${targetCity.wallHp}/${targetCity.maxWallHp}`);
  } else {
    const defUnitDef = UNITS[targetUnit.type];
    const defCiv = targetUnit.civId >= 0 ? state.civs[targetUnit.civId] : null;
    const defGov = defCiv ? GOVERNMENTS[defCiv.government] : null;
    defCs = defUnitDef.cs; defName = `${defUnitDef.icon} ${defUnitDef.name}`; defHp = targetUnit.hp;
    defMods.push(`基础战力 ${defCs}`);
    if (!defUnitDef.noInjuryPenalty && targetUnit.hp < 100) {
      const pen = Math.floor((100 - targetUnit.hp) / 10);
      if (pen > 0) { defCs -= pen; defMods.push(`受伤惩罚 -${pen}`); }
    }
    if (defTile.elevation === 'hills') { defCs += 3; defMods.push('丘陵防御 +3'); }
    if (defTile.feature && FEATURES[defTile.feature]?.defense) {
      const fd = FEATURES[defTile.feature].defense;
      defCs += fd; defMods.push(`${FEATURES[defTile.feature].name} ${fd > 0 ? '+' + fd : fd}`);
    }
    if (targetUnit.fortifyTurns > 0) {
      const fb = Math.min(6, targetUnit.fortifyTurns * 3);
      defCs += fb; defMods.push(`驻守防御 +${fb}`);
    }
    if (defGov?.effects?.meleeCombatBonus && (defUnitDef.unitClass === 'melee' || defUnitDef.unitClass === 'anti_cav')) {
      defCs += defGov.effects.meleeCombatBonus; defMods.push(`${defGov.name} +${defGov.effects.meleeCombatBonus}`);
    }
    if (defGov?.effects?.allCombatBonus) {
      defCs += defGov.effects.allCombatBonus; defMods.push(`${defGov.name} +${defGov.effects.allCombatBonus}`);
    }
    if (civHasPolicy(defCiv, 'national_defense')) { defCs += 5; defMods.push('全民皆兵 +5'); }
    if (defCiv?.gpBonuses?.permanentCS) {
      defCs += defCiv.gpBonuses.permanentCS; defMods.push(`大将军 +${defCiv.gpBonuses.permanentCS}`);
    }
    for (const pId of targetUnit.promotions || []) {
      const p = PROMOTIONS[pId];
      if (!p) continue;
      if (p.flatBonus) { defCs += p.flatBonus; defMods.push(`${p.name} +${p.flatBonus}`); }
      if (p.defVsRanged && isRanged) { defCs += p.defVsRanged; defMods.push(`${p.name} +${p.defVsRanged}`); }
    }
    if (targetUnit.civId >= 0 && state.civHasCivic(targetUnit.civId, 'military_tradition')) {
      const sup = getNeighbors(targetCol, targetRow, state.mapWidth, state.mapHeight)
        .filter((n) => { const u = state.getCombatUnitAt(n.col, n.row); return u && u.id !== targetUnit.id && u.civId === targetUnit.civId; }).length;
      if (sup > 0) { defCs += sup * 2; defMods.push(`支援加成 +${sup * 2}`); }
    }
  }

  const diff = atkCs - defCs;
  const expectedDefDmg = Math.max(1, Math.round(30 * Math.exp(0.04 * diff)));
  const expectedAtkDmg = isRanged ? 0 : Math.max(1, Math.round(30 * Math.exp(0.04 * (-diff))));
  let verdict = '势均力敌';
  if (diff >= 15) verdict = '压倒性胜利';
  else if (diff >= 6) verdict = '明显优势';
  else if (diff <= -15) verdict = '惨败风险';
  else if (diff <= -6) verdict = '处于劣势';

  return {
    isVsCity, isRanged,
    atkName: `${atkDef.icon} ${atkDef.name}`, defName,
    atkCs, defCs, atkHp: attacker.hp, defHp, defMaxHp,
    expectedDefDmg, expectedAtkDmg, wallDamageMult, atkMods, defMods, verdict,
  };
}
