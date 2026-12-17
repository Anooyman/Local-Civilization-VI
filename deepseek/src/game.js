// 《万境纪元》规则引擎（纯数据驱动，不依赖 DOM，可存档、可在 Node 中测试）。
import {
  UNITS, BUILDINGS, DISTRICTS, WONDERS, PROJECTS, TECHS, CIVICS, POLICIES, IMPROVEMENTS,
  RESOURCES, FEATURES, TERRAIN, FACTIONS, FACTION_LIST, DIFFICULTIES, YIELD_KEYS, YIELD_META,
  VICTORY_LABELS, zeroYields, addYields, MAX_TURNS, BOOST_RATIO,
  RELIGIONS, FAITH_FOUND_COST, FAITH_SPREAD_COST,
} from './data.js';
import {
  DIRS, key, parseKey, hexDistanceCoord, hexDistance, hexesInRange, canonicalEdge, neighborCoord,
} from './hex.js';
import { hashString, clamp, gameRandom } from './rng.js';
import { generateWorld, describeTile } from './mapgen.js';

export const CONTACT_RANGE = 5;
export const ITEM_KINDS = ['unit', 'building', 'district', 'wonder', 'project'];

export const AI_TECH_ORDER = {
  yaochuan: ['farming', 'writing', 'mining', 'currency', 'astronomy', 'masonry', 'philosophy', 'calendar', 'archery', 'bronze', 'mathematics', 'printing', 'craftsmanship', 'medicine', 'engineering', 'architecture', 'iron', 'navigation', 'mechanics', 'metallurgy', 'cosmology', 'steam', 'riding', 'star_nav'],
  qiwu: ['farming', 'writing', 'archery', 'mining', 'masonry', 'currency', 'astronomy', 'calendar', 'philosophy', 'craftsmanship', 'bronze', 'mathematics', 'printing', 'medicine', 'engineering', 'architecture', 'iron', 'metallurgy', 'navigation', 'mechanics', 'cosmology', 'steam', 'riding', 'star_nav'],
  canglan: ['mining', 'currency', 'farming', 'writing', 'masonry', 'bronze', 'astronomy', 'calendar', 'philosophy', 'craftsmanship', 'engineering', 'medicine', 'mathematics', 'printing', 'iron', 'navigation', 'metallurgy', 'mechanics', 'architecture', 'cosmology', 'steam', 'riding', 'archery', 'star_nav'],
  shahai: ['mining', 'masonry', 'bronze', 'farming', 'currency', 'iron', 'engineering', 'writing', 'calendar', 'philosophy', 'mathematics', 'metallurgy', 'mechanics', 'printing', 'architecture', 'medicine', 'navigation', 'cosmology', 'steam', 'riding', 'archery', 'astronomy', 'craftsmanship', 'star_nav'],
  yunxiu: ['writing', 'farming', 'astronomy', 'philosophy', 'mining', 'currency', 'calendar', 'mathematics', 'printing', 'masonry', 'bronze', 'engineering', 'mechanics', 'iron', 'metallurgy', 'steam', 'cosmology', 'navigation', 'architecture', 'medicine', 'craftsmanship', 'riding', 'archery', 'star_nav'],
  feiqi: ['mining', 'masonry', 'bronze', 'farming', 'archery', 'iron', 'engineering', 'writing', 'currency', 'calendar', 'philosophy', 'mathematics', 'metallurgy', 'mechanics', 'printing', 'architecture', 'navigation', 'cosmology', 'steam', 'medicine', 'riding', 'craftsmanship', 'astronomy', 'star_nav'],
  qinghe: ['farming', 'writing', 'astronomy', 'philosophy', 'calendar', 'masonry', 'mining', 'currency', 'architecture', 'printing', 'bronze', 'medicine', 'engineering', 'mathematics', 'craftsmanship', 'iron', 'metallurgy', 'mechanics', 'navigation', 'cosmology', 'steam', 'archery', 'riding', 'star_nav'],
  jingchao: ['currency', 'mining', 'farming', 'writing', 'masonry', 'calendar', 'bronze', 'philosophy', 'astronomy', 'printing', 'mathematics', 'engineering', 'mechanics', 'iron', 'metallurgy', 'steam', 'navigation', 'cosmology', 'architecture', 'medicine', 'craftsmanship', 'archery', 'riding', 'star_nav'],
};
export const AI_CIVIC_ORDER = {
  yaochuan: ['tribal', 'ritual', 'archives', 'codex', 'songs', 'theology', 'envoys', 'guilds', 'constitution', 'charter', 'reformation', 'public', 'resonance'],
  qiwu: ['tribal', 'ritual', 'songs', 'archives', 'codex', 'theology', 'guilds', 'envoys', 'reformation', 'charter', 'constitution', 'public', 'resonance'],
  canglan: ['tribal', 'archives', 'ritual', 'codex', 'guilds', 'songs', 'charter', 'envoys', 'theology', 'constitution', 'reformation', 'public', 'resonance'],
  shahai: ['tribal', 'ritual', 'codex', 'archives', 'songs', 'theology', 'guilds', 'envoys', 'constitution', 'reformation', 'charter', 'public', 'resonance'],
  yunxiu: ['tribal', 'ritual', 'codex', 'archives', 'songs', 'theology', 'envoys', 'guilds', 'reformation', 'constitution', 'charter', 'public', 'resonance'],
  feiqi: ['tribal', 'codex', 'ritual', 'archives', 'envoys', 'songs', 'charter', 'guilds', 'theology', 'constitution', 'reformation', 'public', 'resonance'],
  qinghe: ['tribal', 'ritual', 'songs', 'archives', 'codex', 'theology', 'guilds', 'reformation', 'envoys', 'constitution', 'charter', 'public', 'resonance'],
  jingchao: ['tribal', 'archives', 'ritual', 'guilds', 'codex', 'charter', 'songs', 'envoys', 'theology', 'constitution', 'reformation', 'public', 'resonance'],
};

// ---------------------------------------------------------------------------
// 基础工具
// ---------------------------------------------------------------------------

export function round2(v) { return Math.round(v * 100) / 100; }

export function addEvent(state, { kind = 'info', text, toast = false, factionId = null, tileKey = null }) {
  const e = {
    id: state.nextEventId++, turn: state.turn, kind, text, toast: !!toast,
    factionId, tileKey,
  };
  state.events.push(e);
  if (state.events.length > 180) state.events.splice(0, state.events.length - 180);
  return e;
}

export function getTile(state, tileKey) { return state.tiles[tileKey] || null; }
export function getUnit(state, id) { return state.units.find((u) => u.id === id) || null; }
export function getCity(state, id) { return state.cities.find((c) => c.id === id) || null; }
export function getCityAt(state, tileKey) {
  const tile = state.tiles[tileKey];
  if (!tile) return null;
  return state.cities.find((c) => c.q === tile.q && c.r === tile.r) || null;
}
export function getFactionCities(state, factionId) { return state.cities.filter((c) => c.factionId === factionId); }
export function getFactionUnits(state, factionId) { return state.units.filter((u) => u.factionId === factionId); }
export function unitsAt(state, tileKey) {
  const tile = state.tiles[tileKey];
  if (!tile) return [];
  return state.units.filter((u) => u.q === tile.q && u.r === tile.r);
}
export function factionName(state, factionId) { return FACTIONS[factionId]?.name || factionId; }
export function factionShort(state, factionId) { return FACTIONS[factionId]?.short || factionId; }

export function factionHasTech(faction, id) { return !!faction && faction.techs.includes(id); }
export function factionHasCivic(faction, id) { return !!faction && faction.civics.includes(id); }
export function factionHasPolicy(faction, id) { return !!faction && faction.policies.includes(id); }
export function factionHasWonder(state, factionId, wonderId) {
  const cityId = state.wonders[wonderId];
  if (cityId === undefined) return false;
  const c = getCity(state, cityId);
  return !!c && c.factionId === factionId;
}
export function getPolicySlotCount(state, factionId) {
  const f = state.factions[factionId];
  let slots = 1;
  for (const id of Object.keys(CIVICS)) {
    if (CIVICS[id].extraPolicySlot && factionHasCivic(f, id)) slots += CIVICS[id].extraPolicySlot;
  }
  for (const id of Object.keys(WONDERS)) {
    if (WONDERS[id].extraPolicySlot && factionHasWonder(state, factionId, id)) slots += WONDERS[id].extraPolicySlot;
  }
  return slots;
}
export function getUnlockedPolicies(state, factionId) {
  const f = state.factions[factionId];
  return Object.keys(POLICIES).filter((id) => {
    const req = POLICIES[id].reqCivic;
    return !req || factionHasCivic(f, req);
  });
}
export function setPolicyActive(state, factionId, policyId, active) {
  const f = state.factions[factionId];
  if (!f || !POLICIES[policyId]) return { ok: false, reason: '未知国策。' };
  const unlocked = getUnlockedPolicies(state, factionId);
  if (active) {
    if (!unlocked.includes(policyId)) return { ok: false, reason: `需要先完成市政「${CIVICS[POLICIES[policyId].reqCivic]?.name || '未知'}」。` };
    if (f.policies.includes(policyId)) return { ok: true };
    if (f.policies.length >= getPolicySlotCount(state, factionId)) return { ok: false, reason: '国策位已满，请先取消一项现行国策。' };
    f.policies.push(policyId);
  } else {
    if (!f.policies.includes(policyId)) return { ok: true };
    if (f.policies.length <= 1) return { ok: false, reason: '至少需要保留一项现行国策。' };
    f.policies = f.policies.filter((x) => x !== policyId);
  }
  return { ok: true };
}
export function growthThreshold(pop) { return 10 + 6 * (pop - 1); }
export function xpThreshold(level) { return 2 * level * level + 6 * level; }
export function unitXpNeeded(unit) { return xpThreshold(unit.level); }

// ---------------------------------------------------------------------------
// 新游戏
// ---------------------------------------------------------------------------

export function newGame({ seed = 'MYRIAD-2026', factionId = 'yaochuan', difficulty = 'normal' } = {}) {
  const safeSeed = (String(seed || '').trim().toUpperCase().replace(/\s+/g, '-').slice(0, 28)) || 'MYRIAD-2026';
  const humanFactionId = FACTIONS[factionId] ? factionId : 'yaochuan';
  const diffId = DIFFICULTIES[difficulty] ? difficulty : 'normal';
  const diff = DIFFICULTIES[diffId];
  const world = generateWorld(safeSeed);

  const state = {
    version: 1,
    seed: safeSeed,
    turn: 1,
    maxTurns: MAX_TURNS,
    difficulty: diffId,
    humanFactionId,
    cols: world.meta.cols, rows: world.meta.rows,
    tiles: world.tiles,
    tileOrder: world.tileOrder,
    rivers: world.rivers,
    mapMeta: world.meta,
    factions: {},
    units: [],
    cities: [],
    nextUnitId: 1,
    nextCityId: 1,
    nextEventId: 1,
    events: [],
    rngSeed: hashString(`${safeSeed}:runtime`),
    rngCount: 0,
    wonders: {},
    capitalsOriginal: {},
    religions: {},
    villages: [],
    nextVillageId: 1,
    over: null,
    stats: { battles: 0 },
  };

  for (const fid of FACTION_LIST) {
    const def = FACTIONS[fid];
    const isHuman = fid === humanFactionId;
    const faction = {
      id: fid, isHuman, eliminated: false,
      gold: 20 + (isHuman ? 0 : diff.aiStartGold),
      faith: 0, religionId: null,
      techs: [], civics: [], techProgress: {}, civicProgress: {},
      currentTech: null, currentCivic: null,
      boosted: {},
      policies: ['expansion'],
      explored: {},
      relations: {},
      capitalCityId: null,
      aiPlan: def.plan,
      stats: { kills: 0, unitsTrained: 0, buildingsBuilt: 0, districtsBuilt: 0, wondersBuilt: 0, giftsSent: 0, citiesFounded: 0 },
    };
    for (const oid of FACTION_LIST) {
      if (oid === fid) continue;
      faction.relations[oid] = { met: false, status: 'peace', opinionMod: 0, warStartTurn: null, truceUntil: 0 };
    }
    state.factions[fid] = faction;
  }

  for (const fid of FACTION_LIST) {
    const start = world.starts[fid];
    const t = state.tiles[start.key];
    // 起跑点必须是可以立即建城的地块：清理覆盖在城址上的资源。
    t.resource = null;
    const def = FACTIONS[fid];
    createUnit(state, fid, 'settler', t.q, t.r);
    createUnit(state, fid, 'warrior', t.q, t.r);
    const scoutSpot = findInitialFreeTile(state, t.q, t.r, 'military', [start.key]);
    if (scoutSpot) createUnit(state, fid, 'scout', scoutSpot.q, scoutSpot.r);
    if (!state.factions[fid].isHuman && diff.aiExtraWarrior) {
      const extraSpot = findInitialFreeTile(state, t.q, t.r, 'military', [start.key]);
      if (extraSpot) createUnit(state, fid, 'warrior', extraSpot.q, extraSpot.r);
    }
    void def;
  }

  placeVillages(state);
  for (const fid of FACTION_LIST) {
    updateExplored(state, fid);
    // 开局多揭示起跑点周边一圈（半径 5），让 40×26 的大陆尺度与周围地貌一开始就可见。
    const startPos = world.starts[fid];
    for (const c of hexesInRange(startPos.q, startPos.r, 5)) {
      const k = key(c.q, c.r);
      if (state.tiles[k]) state.factions[fid].explored[k] = true;
    }
    autoChooseNext(state, state.factions[fid], 'tech');
    autoChooseNext(state, state.factions[fid], 'civic');
  }
  checkContacts(state);
  addEvent(state, { kind: 'info', text: '新纪元在寰陆展开。八个文明，各自点燃了第一簇篝火。', toast: false });
  return state;
}

function placeVillages(state) {
  const targets = 16;
  const starts = state.units.filter((u) => u.type === 'settler');
  const candidates = state.tileOrder.filter((k) => {
    const t = state.tiles[k];
    if (!t || TERRAIN[t.terrain].water || t.terrain === 'mountain' || t.resource || t.owner || t.district) return false;
    if (starts.some((s) => hexDistanceCoord(s.q, s.r, t.q, t.r) < 3)) return false;
    if (state.units.some((u) => u.q === t.q && u.r === t.r)) return false;
    return true;
  });
  const rewards = ['gold', 'science', 'culture', 'faith'];
  while (state.villages.length < targets && candidates.length) {
    const i = Math.floor(gameRandom(state) * candidates.length);
    const k = candidates.splice(i, 1)[0];
    const t = state.tiles[k];
    state.villages.push({ id: state.nextVillageId++, q: t.q, r: t.r, reward: rewards[Math.floor(gameRandom(state) * rewards.length)], visited: false });
  }
}

export function resolveVillage(state, unit) {
  if (!state.villages || !state.villages.length || !unit) return null;
  const i = state.villages.findIndex((v) => !v.visited && v.q === unit.q && v.r === unit.r);
  if (i < 0) return null;
  const v = state.villages.splice(i, 1)[0];
  const f = state.factions[unit.factionId];
  let text = '';
  if (v.reward === 'science') {
    if (f.currentTech) { f.techProgress[f.currentTech] = round2((f.techProgress[f.currentTech] || 0) + 20); text = '20 点当前科技研究进度'; }
    else { f.gold = round2(f.gold + 20); text = '20 金币'; }
  } else if (v.reward === 'culture') {
    if (f.currentCivic) { f.civicProgress[f.currentCivic] = round2((f.civicProgress[f.currentCivic] || 0) + 20); text = '20 点当前市政研究进度'; }
    else { f.gold = round2(f.gold + 20); text = '20 金币'; }
  } else if (v.reward === 'faith') {
    f.faith = round2((f.faith || 0) + 20); text = '20 信仰';
  } else {
    f.gold = round2(f.gold + 30); text = '30 金币';
  }
  addEvent(state, { kind: 'wonder', toast: !!f.isHuman, text: `${FACTIONS[unit.factionId].name} 的${UNITS[unit.type].name}在古村中发现了${text}。` });
  return { ok: true, reward: v.reward, text };
}

function findInitialFreeTile(state, q, r, unitClass, excludeKeys = []) {
  for (let radius = 1; radius <= 2; radius++) {
    for (const c of hexesInRange(q, r, radius)) {
      if (hexDistanceCoord(q, r, c.q, c.r) !== radius) continue;
      const k = key(c.q, c.r);
      if (excludeKeys.includes(k)) continue;
      const t = state.tiles[k];
      if (!t || TERRAIN[t.terrain].water || t.terrain === 'mountain') continue;
      const us = unitsAt(state, k);
      if (us.some((u) => u.unitClass === unitClass)) continue;
      return { q: c.q, r: c.r, key: k };
    }
  }
  return null;
}

export function createUnit(state, factionId, type, q, r, opts = {}) {
  const def = UNITS[type];
  const unit = {
    id: state.nextUnitId++, type, factionId, q, r,
    hp: def.maxHp, maxHp: def.maxHp,
    movesLeft: opts.movesLeft ?? def.moves, maxMoves: def.moves,
    fortified: false, xp: 0, level: 1,
    charges: def.charges || 0,
  };
  state.units.push(unit);
  return unit;
}

export function removeUnit(state, unitId) {
  const i = state.units.findIndex((u) => u.id === unitId);
  if (i >= 0) return state.units.splice(i, 1)[0];
  return null;
}

// ---------------------------------------------------------------------------
// 视野、探索与接触
// ---------------------------------------------------------------------------

export function getUnitSight(state, unit) {
  const def = UNITS[unit.type];
  const tile = state.tiles[key(unit.q, unit.r)];
  return def.sight + (tile && tile.hills ? 1 : 0);
}

export function computeVisibility(state, factionId) {
  const visible = {};
  const addAround = (q, r, sight) => {
    for (const c of hexesInRange(q, r, sight)) {
      const k = key(c.q, c.r);
      if (state.tiles[k]) visible[k] = true;
    }
  };
  for (const u of state.units) if (u.factionId === factionId) addAround(u.q, u.r, getUnitSight(state, u));
  for (const c of state.cities) if (c.factionId === factionId) addAround(c.q, c.r, 3);
  return visible;
}

export function updateExplored(state, factionId) {
  const f = state.factions[factionId];
  if (!f) return 0;
  const vis = computeVisibility(state, factionId);
  let added = 0;
  for (const k of Object.keys(vis)) {
    if (!f.explored[k]) { f.explored[k] = true; added++; }
  }
  return added;
}

export function getCityPositions(state, factionId) {
  const out = [];
  for (const u of state.units) if (u.factionId === factionId) out.push({ q: u.q, r: u.r });
  for (const c of state.cities) if (c.factionId === factionId) out.push({ q: c.q, r: c.r });
  return out;
}

export function checkContacts(state) {
  const met = [];
  if (!state || state.over) return met;
  for (let i = 0; i < FACTION_LIST.length; i++) {
    for (let j = i + 1; j < FACTION_LIST.length; j++) {
      const a = FACTION_LIST[i], b = FACTION_LIST[j];
      const fa = state.factions[a], fb = state.factions[b];
      if (fa.eliminated || fb.eliminated) continue;
      if (fa.relations[b].met) continue;
      const pa = getCityPositions(state, a), pb = getCityPositions(state, b);
      let close = false;
      for (const x of pa) {
        for (const y of pb) {
          if (hexDistanceCoord(x.q, x.r, y.q, y.r) <= CONTACT_RANGE) { close = true; break; }
        }
        if (close) break;
      }
      if (!close) continue;
      fa.relations[b].met = true;
      fb.relations[a].met = true;
      const human = state.humanFactionId;
      if (a === human || b === human) {
        const other = a === human ? b : a;
        const od = FACTIONS[other];
        addEvent(state, {
          kind: 'diplomacy', toast: true,
          text: `初次接触：${od.name}（${od.epithet}）。${od.traitDesc}`,
        });
      } else {
        addEvent(state, { kind: 'diplomacy', text: `${FACTIONS[a].name} 与 ${FACTIONS[b].name} 建立了联系。`, toast: false });
      }
      met.push([a, b]);
    }
  }
  return met;
}

// ---------------------------------------------------------------------------
// 国策、研究
// ---------------------------------------------------------------------------

export function getTechCost(id) { return TECHS[id].cost; }
export function getCivicCost(id) { return CIVICS[id].cost; }

export function getAvailableTechs(faction) {
  return Object.keys(TECHS).filter((id) => !faction.techs.includes(id) && TECHS[id].prereqs.every((p) => faction.techs.includes(p)));
}
export function getAvailableCivics(faction) {
  return Object.keys(CIVICS).filter((id) => !faction.civics.includes(id) && CIVICS[id].prereqs.every((p) => faction.civics.includes(p)));
}

export function autoChooseNext(state, faction, kind) {
  const isTech = kind === 'tech';
  const defs = isTech ? TECHS : CIVICS;
  const doneKey = isTech ? 'techs' : 'civics';
  const curKey = isTech ? 'currentTech' : 'currentCivic';
  const progKey = isTech ? 'techProgress' : 'civicProgress';
  if (faction[curKey] && !faction[doneKey].includes(faction[curKey])) return faction[curKey];
  const order = (isTech ? AI_TECH_ORDER : AI_CIVIC_ORDER)[faction.id] || [];
  const available = isTech ? getAvailableTechs(faction) : getAvailableCivics(faction);
  if (!available.length) { faction[curKey] = null; return null; }
  let next = order.find((id) => available.includes(id));
  if (!next) {
    next = available.slice().sort((a, b) => defs[a].cost - defs[b].cost || a.localeCompare(b))[0];
  }
  faction[curKey] = next;
  // 让进度记录保持干净
  if (!Number.isFinite(faction[progKey][next])) faction[progKey][next] = faction[progKey][next] || 0;
  return next;
}

export function chooseResearch(state, factionId, kind, id) {
  const f = state.factions[factionId];
  const isTech = kind === 'tech';
  const defs = isTech ? TECHS : CIVICS;
  if (!defs[id]) return { ok: false, reason: '未知项目' };
  if ((isTech ? f.techs : f.civics).includes(id)) return { ok: false, reason: '已经掌握' };
  if (!defs[id].prereqs.every((p) => (isTech ? f.techs : f.civics).includes(p))) return { ok: false, reason: '前置尚未完成' };
  if (isTech) f.currentTech = id; else f.currentCivic = id;
  return { ok: true };
}

function completeTrack(state, faction, kind, id) {
  const isTech = isTechKind(kind);
  const defs = isTech ? TECHS : CIVICS;
  const doneKey = isTech ? 'techs' : 'civics';
  const curKey = isTech ? 'currentTech' : 'currentCivic';
  const progKey = isTech ? 'techProgress' : 'civicProgress';
  if (!faction[doneKey].includes(id)) faction[doneKey].push(id);
  faction[progKey][id] = defs[id].cost;
  if (faction[curKey] === id) faction[curKey] = null;
  const next = autoChooseNext(state, faction, kind);
  const nextName = next ? defs[next].name : null;
  if (faction.isHuman) {
    addEvent(state, {
      kind: isTech ? 'science' : 'culture', toast: true,
      text: `${isTech ? '研究完成' : '市政完成'}：${defs[id].name}。${nextName ? `下一项：${nextName}` : '这一领域已全部完成。'}`,
    });
  } else {
    addEvent(state, { kind: isTech ? 'science' : 'culture', toast: false, text: `${factionName(state, faction.id)} 完成了「${defs[id].name}」。` });
  }
  return next;
}

function isTechKind(kind) { return kind === 'tech' || kind === 'techProgress'; }

function advanceTrack(state, faction, kind, amount) {
  if (amount <= 0) return;
  const isTech = kind === 'tech';
  const defs = isTech ? TECHS : CIVICS;
  const progKey = isTech ? 'techProgress' : 'civicProgress';
  const curKey = isTech ? 'currentTech' : 'currentCivic';
  let remaining = amount;
  let guard = 0;
  while (remaining > 0.00001 && guard++ < 20) {
    let cur = faction[curKey];
    if (!cur) {
      cur = autoChooseNext(state, faction, kind);
      if (!cur) break;
    }
    const p = faction[progKey][cur] || 0;
    const need = Math.max(0, defs[cur].cost - p);
    if (remaining >= need) {
      faction[progKey][cur] = defs[cur].cost;
      completeTrack(state, faction, kind, cur);
      remaining -= need;
    } else {
      faction[progKey][cur] = p + remaining;
      remaining = 0;
    }
    if (state.over) break;
  }
}

export function getTechRemainingTurns(state, factionId, id) {
  const f = state.factions[factionId];
  const y = getFactionYields(state, factionId);
  const prog = f.techProgress[id] || 0;
  const rate = y.science;
  if (prog >= TECHS[id].cost) return 0;
  return rate > 0 ? Math.ceil((TECHS[id].cost - prog) / rate) : Infinity;
}

// ---------------------------------------------------------------------------
// 地块产出与城市产出
// ---------------------------------------------------------------------------

export function tileYields(state, tile, factionId = null, options = {}) {
  const y = zeroYields();
  if (!tile) return y;
  const tdef = TERRAIN[tile.terrain];
  addYields(y, tdef.yields);
  if (tile.hills) y.production += 1;
  if (tile.feature) addYields(y, FEATURES[tile.feature].yields);
  if (tile.resource) {
    const r = RESOURCES[tile.resource];
    addYields(y, r.yields);
    if (tile.improvement && r.improvement === tile.improvement) addYields(y, r.improvedBonus);
  }
  if (tile.improvement) {
    const imp = IMPROVEMENTS[tile.improvement];
    addYields(y, imp.yields);
    const f = factionId ? state.factions[factionId] : null;
    if (f && imp.techBonus) {
      for (const [techId, bonus] of Object.entries(imp.techBonus)) {
        if (f.techs.includes(techId)) addYields(y, bonus);
      }
    }
  }
  if (factionId === 'qiwu' && (tile.feature === 'forest' || tile.feature === 'rainforest')) y.production += 1;
  if (factionId === 'qinghe' && tile.improvement === 'farm') y.food += 1;
  if (options.center) {
    y.food = Math.max(y.food, 2);
    y.production = Math.max(y.production, 1);
    y.gold = Math.max(y.gold, 1);
  }
  return y;
}

// 以当前拥有者视角显示的“纸面”产出；不修改状态。
export function displayTileYields(state, tile) {
  if (!tile) return zeroYields();
  const city = getCityAt(state, key(tile.q, tile.r));
  const y = tileYields(state, tile, tile.owner || null, { center: !!city });
  return y;
}

export function tileYieldScore(y, focus) {
  switch (focus) {
    case 'food': return y.food * 3.2 + y.production * 0.8 + y.gold * 0.25 + y.science * 0.7 + y.culture * 0.5;
    case 'production': return y.production * 3.2 + y.food * 1.0 + y.gold * 0.3 + y.science * 0.7 + y.culture * 0.6;
    case 'science': return y.science * 3.3 + y.food * 1.0 + y.production * 0.8 + y.gold * 0.3 + y.culture * 0.6;
    case 'culture': return y.culture * 3.3 + y.food * 1.0 + y.production * 0.8 + y.gold * 0.3 + y.science * 0.7;
    case 'gold': return y.gold * 3.2 + y.food * 1.1 + y.production * 0.8 + y.science * 0.6 + y.culture * 0.6;
    default: return y.food * 1.55 + y.production * 1.45 + y.gold * 0.55 + y.science * 1.35 + y.culture * 1.2;
  }
}

function calcDistrictYields(state, city, tile, type) {
  const def = DISTRICTS[type];
  const y = zeroYields();
  addYields(y, def.baseYields);
  const adj = [];
  const neighbors = [];
  for (const [dq, dr] of DIRS) {
    const t = state.tiles[key(tile.q + dq, tile.r + dr)];
    if (t) neighbors.push(t);
  }
  const factionId = city.factionId;
  if (type === 'campus') {
    const mountains = neighbors.filter((t) => t.terrain === 'mountain').length;
    const rainforest = neighbors.filter((t) => t.feature === 'rainforest').length;
    const mountainMultiplier = factionId === 'yunxiu' ? 2 : 1;
    if (mountains) {
      y.science += mountains * mountainMultiplier;
      adj.push({ label: factionId === 'yunxiu' ? '山脉（问天 ×2）' : '山脉', amount: mountains * mountainMultiplier, yield: 'science' });
    }
    if (rainforest) { y.science += rainforest; adj.push({ label: '雨林', amount: rainforest, yield: 'science' }); }
  } else if (type === 'market') {
    let gold = 0;
    const labels = [];
    if (tile.river) { gold += 1; labels.push('临河 +1'); }
    const hasCoast = neighbors.some((t) => t.terrain === 'coast' || t.terrain === 'ocean');
    if (hasCoast) { gold += 1; labels.push('靠海 +1'); }
    if (factionId === 'canglan' && hasCoast) { gold += 1; labels.push('潮汐商路 +1'); }
    if (gold) { y.gold += gold; adj.push({ label: labels.join('，'), amount: gold, yield: 'gold' }); }
    if (tile.river) void 0;
  } else if (type === 'theater') {
    let count = 0;
    for (const t of neighbors) if (t.district && t.district.complete) count++;
    if (count) { y.culture += count; adj.push({ label: '相邻区域', amount: count, yield: 'culture' }); }
  } else if (type === 'industry') {
    let count = 0;
    for (const t of neighbors) if (t.hills || t.improvement === 'mine') count++;
    if (count) { y.production += count; adj.push({ label: '丘陵与矿场', amount: count, yield: 'production' }); }
  } else if (type === 'sanctum') {
    const mountains = neighbors.filter((t) => t.terrain === 'mountain').length;
    const forests = neighbors.filter((t) => t.feature === 'forest' || t.feature === 'rainforest').length;
    const total = mountains + forests;
    if (total) { y.faith += total; adj.push({ label: '山脉与森林', amount: total, yield: 'faith' }); }
  }
  return { yields: y, adjacency: adj };
}

export function getDistrictYields(state, city, tile) {
  if (!tile || !tile.district || !tile.district.complete) return { yields: zeroYields(), adjacency: [] };
  return calcDistrictYields(state, city, tile, tile.district.type);
}

export function previewDistrictYields(state, city, type, tileKey) {
  const tile = state.tiles[tileKey];
  if (!tile) return { yields: zeroYields(), adjacency: [] };
  return calcDistrictYields(state, city, tile, type);
}

export function getCityYields(state, city) {
  const fid = city.factionId;
  const f = state.factions[fid];
  const centerKey = key(city.q, city.r);
  const centerTile = state.tiles[centerKey];
  const centerYields = tileYields(state, centerTile, fid, { center: true });
  const raw = zeroYields();
  addYields(raw, centerYields);

  const candidates = [];
  for (const k of city.tiles) {
    if (k === centerKey) continue;
    const t = state.tiles[k];
    if (!t || t.cityId !== city.id || t.owner !== fid) continue;
    if (t.district) continue;
    if (TERRAIN[t.terrain].mountain) continue;
    const y = tileYields(state, t, fid);
    candidates.push({ key: k, yields: y, score: tileYieldScore(y, city.focus || 'balanced') });
  }
  candidates.sort((a, b) => (b.score - a.score) || a.key.localeCompare(b.key));
  const worked = candidates.slice(0, Math.max(0, city.pop));
  for (const w of worked) addYields(raw, w.yields);

  const districtDetails = [];
  for (const k of city.tiles) {
    const t = state.tiles[k];
    if (!t || t.owner !== fid || t.cityId !== city.id) continue;
    if (t.district && t.district.complete) {
      const dy = getDistrictYields(state, city, t);
      districtDetails.push({ key: k, type: t.district.type, ...dy });
      addYields(raw, dy.yields);
    }
  }

  const buildings = [];
  for (const id of city.buildings) {
    const b = BUILDINGS[id];
    if (!b) continue;
    buildings.push({ id, yields: b.yields });
    addYields(raw, b.yields);
  }
  const wonders = [];
  for (const id of city.wonders) {
    const w = WONDERS[id];
    if (!w) continue;
    wonders.push({ id, yields: w.yields });
    addYields(raw, w.yields);
  }
  // 宗教：所有信奉它的城市 +1 信仰与一项文明倾向的一级产出。
  if (city.religion && RELIGIONS[city.religion]) {
    const rel = RELIGIONS[city.religion];
    raw.faith += 1; raw[rel.bonusYield] += 1;
  }
  if (f.religionId && city.religion === f.religionId && f.policies.includes('liturgy')) raw.culture += 1;

  // 基础产出与文明 / 国策 / 奇观的加成
  raw.gold += 1; raw.science += 1; raw.culture += 1;
  if (city.isCapital) { raw.food += 1; raw.production += 1; raw.gold += 1; raw.science += 1; raw.culture += 1; }
  if (fid === 'shahai') raw.production += 1;
  if (fid === 'qinghe') raw.food += 1;
  if (fid === 'canglan') {
    let waterside = !!centerTile.river;
    if (!waterside) {
      for (const [dq, dr] of DIRS) {
        const nt = state.tiles[key(centerTile.q + dq, centerTile.r + dr)];
        if (nt && (nt.terrain === 'coast' || nt.terrain === 'ocean')) { waterside = true; break; }
      }
    }
    if (waterside) raw.food += 1;
  }
  if (factionHasWonder(state, fid, 'copper_arcade')) raw.production += 1;
  if (factionHasWonder(state, fid, 'grand_forum')) { raw.science += 1; raw.culture += 1; }
  if (f.policies.includes('statecraft')) { raw.science += 1; raw.culture += 1; }

  const mult = {
    food: 1,
    production: 1,
    gold: 1 + (fid === 'canglan' ? 0.12 : 0) + (fid === 'jingchao' ? 0.10 : 0) + (f.policies.includes('commerce') ? 0.20 : 0) + (f.policies.includes('merchants') ? 0.15 : 0),
    science: 1 + (fid === 'yaochuan' ? 0.10 : 0) + (fid === 'yunxiu' ? 0.08 : 0) + (f.policies.includes('scholarship') ? 0.15 : 0) + (f.policies.includes('chronicle') ? 0.10 : 0),
    culture: 1 + (fid === 'qinghe' ? 0.06 : 0) + (f.policies.includes('patronage') ? 0.15 : 0) + (f.policies.includes('chronicle') ? 0.05 : 0),
    faith: 1 + (f.policies.includes('piety') ? 0.20 : 0),
  };
  const aiMult = f.isHuman ? 1 : (DIFFICULTIES[state.difficulty]?.aiYield ?? 1);
  const yields = zeroYields();
  for (const k of YIELD_KEYS) yields[k] = round2(raw[k] * mult[k] * aiMult);
  return {
    yields, raw, worked, centerYields, districts: districtDetails,
    buildings, wonders, multipliers: { ...mult, ai: aiMult },
  };
}

export function getCityGrowthInfo(state, city) {
  const info = getCityYields(state, city);
  const food = info.yields.food;
  const consumed = 2 * city.pop;
  const surplus = round2(food - consumed);
  const need = growthThreshold(city.pop);
  const stored = city.foodStored || 0;
  let turns = Infinity;
  if (surplus > 0) turns = Math.max(1, Math.ceil((need - stored) / surplus));
  return { food, consumed, surplus, need, stored, turns };
}

export function getFactionYields(state, factionId) {
  const total = zeroYields();
  for (const c of state.cities) {
    if (c.factionId !== factionId) continue;
    const y = getCityYields(state, c).yields;
    addYields(total, y);
  }
  let upkeep = 0;
  for (const u of state.units) if (u.factionId === factionId) upkeep += UNITS[u.type].upkeep || 0;
  const grossGold = total.gold;
  total.gold = round2(total.gold - upkeep);
  return { ...total, upkeep, grossGold };
}

// ---------------------------------------------------------------------------
// 信仰与宗教
// ---------------------------------------------------------------------------
export const FOUND_RELIGION_COST = FAITH_FOUND_COST;
export const SPREAD_RELIGION_COST = FAITH_SPREAD_COST;

export function getAvailableReligions(state) {
  return Object.values(RELIGIONS).filter((r) => !state.religions || state.religions[r.id] === undefined);
}

export function factionHasCompleteDistrict(state, factionId, type) {
  for (const c of state.cities) {
    if (c.factionId !== factionId) continue;
    for (const k of c.tiles) {
      const t = state.tiles[k];
      if (t && t.cityId === c.id && t.district && t.district.complete && t.district.type === type) return true;
    }
  }
  return false;
}

export function canFoundReligion(state, factionId, religionId = null) {
  const f = state.factions[factionId];
  if (!f || f.eliminated) return { ok: false, reason: '这个文明已经无法立教。' };
  if (f.religionId) return { ok: false, reason: '你们已经立下了信仰。' };
  if (!factionHasCompleteDistrict(state, factionId, 'sanctum')) return { ok: false, reason: '需要先建成一座圣所区。' };
  if ((f.faith || 0) < FAITH_FOUND_COST) return { ok: false, reason: `需要 ${FAITH_FOUND_COST} 信仰（当前 ${Math.floor(f.faith || 0)}）。` };
  if (!religionId) return { ok: true, reason: '' };
  if (!RELIGIONS[religionId]) return { ok: false, reason: '未知的信仰。' };
  if (state.religions && state.religions[religionId] !== undefined) return { ok: false, reason: '这种信仰已经被其他文明立下。' };
  return { ok: true, reason: '' };
}

export function foundReligion(state, factionId, religionId) {
  const chk = canFoundReligion(state, factionId, religionId);
  if (!chk.ok) return chk;
  const f = state.factions[factionId];
  f.faith = round2((f.faith || 0) - FAITH_FOUND_COST);
  f.religionId = religionId;
  if (!state.religions) state.religions = {};
  state.religions[religionId] = factionId;
  let holy = getCity(state, f.capitalCityId) || getFactionCities(state, factionId)[0];
  if (!holy) return { ok: false, reason: '还没有可以安放圣所的圣城。' };
  // 优先把拥有圣所区的城市设为圣城。
  for (const c of getFactionCities(state, factionId)) {
    for (const k of c.tiles) {
      const t = state.tiles[k];
      if (t && t.district && t.district.complete && t.district.type === 'sanctum') { holy = c; break; }
    }
  }
  holy.religion = religionId;
  addEvent(state, { kind: 'info', toast: true, text: `${FACTIONS[factionId].name} 在 ${holy.name} 立下了「${RELIGIONS[religionId].name}」。` });
  return { ok: true, religionId, holyCityId: holy.id };
}

export function spreadReligion(state, factionId, cityId) {
  const f = state.factions[factionId];
  if (!f || f.eliminated) return { ok: false, reason: '这个文明已经无法传教。' };
  if (!f.religionId) return { ok: false, reason: '你们还没有立下自己的信仰。' };
  const city = getCity(state, cityId);
  if (!city || city.factionId !== factionId) return { ok: false, reason: '只能向自己的城市布道。' };
  if (city.religion === f.religionId) return { ok: false, reason: '这座城市已经信奉你的宗教。' };
  if ((f.faith || 0) < FAITH_SPREAD_COST) return { ok: false, reason: `需要 ${FAITH_SPREAD_COST} 信仰（当前 ${Math.floor(f.faith || 0)}）。` };
  f.faith = round2(f.faith - FAITH_SPREAD_COST);
  city.religion = f.religionId;
  addEvent(state, { kind: 'info', toast: true, text: `${city.name} 开始信奉「${RELIGIONS[f.religionId].name}」。` });
  return { ok: true, cityId: city.id, religionId: f.religionId };
}

export function getFactionUpkeep(state, factionId) {
  let upkeep = 0;
  for (const u of state.units) if (u.factionId === factionId) upkeep += UNITS[u.type].upkeep || 0;
  return upkeep;
}

export function getCityMaxHp(state, city) {
  let hp = 100 + Math.max(0, city.pop - 1) * 12 + (city.isCapital ? 20 : 0);
  if (city.buildings.includes('barracks')) hp += 15;
  if (factionHasWonder(state, city.factionId, 'copper_arcade')) hp += 15;
  return hp;
}

export function getCityDefenseStrength(state, city) {
  let s = 13 + city.pop * 2 + (city.isCapital ? 1 : 0);
  if (city.buildings.includes('barracks')) s += 2;
  return s;
}
export function getCityRangedStrength(state, city) {
  return getCityDefenseStrength(state, city) + 2;
}

export function getCompletedDistrictCount(state, city) {
  let n = 0;
  for (const k of city.tiles) {
    const t = state.tiles[k];
    if (t && t.district && t.district.complete && t.owner === city.factionId) n++;
  }
  return n;
}
export function getDistrictCount(state, city) {
  let n = 0;
  for (const k of city.tiles) {
    const t = state.tiles[k];
    if (t && t.district && t.owner === city.factionId) n++;
  }
  return n;
}

// ---------------------------------------------------------------------------
// 生产、购买、区域选址
// ---------------------------------------------------------------------------

export function getItemDef(kind, id) {
  switch (kind) {
    case 'unit': return UNITS[id];
    case 'building': return BUILDINGS[id];
    case 'district': return DISTRICTS[id];
    case 'wonder': return WONDERS[id];
    case 'project': return PROJECTS[id];
    default: return null;
  }
}

export function getItemCost(state, factionId, kind, id) {
  const def = getItemDef(kind, id);
  if (!def) return Infinity;
  let cost = def.cost;
  if (factionId === 'yaochuan' && kind === 'project' && id === 'star_ark') cost = Math.ceil(cost * 0.85);
  return cost;
}

export function getPurchaseCost(state, factionId, kind, id) {
  const cost = getItemCost(state, factionId, kind, id);
  if (!Number.isFinite(cost)) return Infinity;
  if (factionId === 'jingchao' && (kind === 'unit' || kind === 'building')) {
    return Math.ceil((cost * 2 * 0.85) / 5) * 5;
  }
  return Math.ceil(cost * 2 / 5) * 5;
}

export function getProductionMultiplier(state, factionId, kind, id) {
  const f = state.factions[factionId];
  let mult = 1;
  if (kind === 'unit') {
    const def = UNITS[id];
    if ((id === 'settler' || id === 'builder') && f.policies.includes('expansion')) mult *= 1.3;
    if (def.role === 'combat' && f.policies.includes('conscription')) mult *= 1.25;
  }
  if (kind === 'building' || kind === 'district') {
    if (f.policies.includes('industry')) mult *= 1.15;
    if (factionId === 'shahai' && kind === 'district') mult *= 1.15;
  }
  return mult;
}

export function getEffectiveProduction(state, city, kind, id) {
  const y = getCityYields(state, city).yields.production;
  return round2(y * getProductionMultiplier(state, city.factionId, kind, id));
}

function hasCompleteDistrict(state, city, type) {
  for (const k of city.tiles) {
    const t = state.tiles[k];
    if (t && t.owner === city.factionId && t.cityId === city.id && t.district && t.district.complete && t.district.type === type) return true;
  }
  return false;
}

export function canPlaceDistrict(state, city, districtId, tileKey) {
  const def = DISTRICTS[districtId];
  const tile = state.tiles[tileKey];
  if (!def) return { ok: false, reason: '未知区域' };
  if (!tile) return { ok: false, reason: '无效地块' };
  if (tile.owner !== city.factionId || tile.cityId !== city.id) return { ok: false, reason: '必须是本城拥有的地块' };
  if (tile.q === city.q && tile.r === city.r) return { ok: false, reason: '不能建在城市中心' };
  if (TERRAIN[tile.terrain].water) return { ok: false, reason: '区域只能建在陆地' };
  if (tile.terrain === 'mountain') return { ok: false, reason: '山脉无法建造区域' };
  if (tile.resource) return { ok: false, reason: '资源地块无法覆盖为区域' };
  if (tile.district) return { ok: false, reason: '该地块已有区域或正在施工' };
  if (tile.q === undefined) return { ok: false, reason: '无效地块' };
  return { ok: true };
}

export function getDistrictPlacementTiles(state, city, districtId) {
  const out = [];
  for (const k of city.tiles) {
    const check = canPlaceDistrict(state, city, districtId, k);
    if (!check.ok) continue;
    const preview = previewDistrictYields(state, city, districtId, k);
    let value = 0;
    for (const yk of YIELD_KEYS) value += preview.yields[yk] * (yk === 'production' || yk === 'science' || yk === 'culture' ? 1.4 : yk === 'gold' ? 0.8 : 1.1);
    out.push({ key: k, preview, value: round2(value) });
  }
  out.sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
  return out;
}

export function getProductionChoices(state, city) {
  const fid = city.factionId;
  const f = state.factions[fid];
  const out = [];
  const cur = city.production;
  const isCurrent = (kind, id) => !!cur && cur.kind === kind && cur.id === id;
  const turnsFor = (kind, id, cost) => {
    const eff = getEffectiveProduction(state, city, kind, id);
    const remaining = Math.max(0, cost - (isCurrent(kind, id) ? (cur.progress || 0) : 0));
    if (eff <= 0) return Infinity;
    return Math.ceil(remaining / eff);
  };
  const reqText = (def) => {
    const parts = [];
    if (def.reqTech) parts.push(`需要科技「${TECHS[def.reqTech]?.name || def.reqTech}」`);
    if (def.reqCivic) parts.push(`需要市政「${CIVICS[def.reqCivic]?.name || def.reqCivic}」`);
    return parts.join('，');
  };
  const reqOk = (def) => (!def.reqTech || factionHasTech(f, def.reqTech)) && (!def.reqCivic || factionHasCivic(f, def.reqCivic));

  for (const id of Object.keys(UNITS)) {
    const def = UNITS[id];
    const cost = getItemCost(state, fid, 'unit', id);
    let status = 'available', reason = '';
    if (def.reqTech && !factionHasTech(f, def.reqTech)) { status = 'locked'; reason = reqText(def); }
    else if (def.reqCivic && !factionHasCivic(f, def.reqCivic)) { status = 'locked'; reason = reqText(def); }
    out.push({
      kind: 'unit', id, name: def.name, glyph: def.glyph, desc: def.desc, ability: def.ability,
      color: '#e6aa71', cost, status, reason, turns: status === 'available' ? turnsFor('unit', id, cost) : Infinity,
      purchaseCost: Math.ceil(cost * 2 / 5) * 5, order: UNITS[id].role === 'civilian' ? 1 : 2,
    });
  }
  for (const id of Object.keys(BUILDINGS)) {
    const def = BUILDINGS[id];
    const cost = getItemCost(state, fid, 'building', id);
    let status = 'available', reason = '';
    if (city.buildings.includes(id)) { status = 'built'; reason = '已建成'; }
    else if (def.reqTech && !factionHasTech(f, def.reqTech)) { status = 'locked'; reason = reqText(def); }
    else if (def.reqCivic && !factionHasCivic(f, def.reqCivic)) { status = 'locked'; reason = reqText(def); }
    else if (def.reqDistrict && !hasCompleteDistrict(state, city, def.reqDistrict)) { status = 'unavailable'; reason = `需要本城已建成「${DISTRICTS[def.reqDistrict].name}」`; }
    out.push({
      kind: 'building', id, name: def.name, glyph: def.glyph, desc: def.desc, color: '#d4a582',
      cost, status, reason, turns: status === 'available' ? turnsFor('building', id, cost) : Infinity,
      purchaseCost: Math.ceil(cost * 2 / 5) * 5, order: 10 + (def.order || 0),
    });
  }
  for (const id of Object.keys(DISTRICTS)) {
    const def = DISTRICTS[id];
    const cost = getItemCost(state, fid, 'district', id);
    let status = 'available', reason = '';
    let spotCount = 0;
    const hasComplete = hasCompleteDistrict(state, city, id);
    let underConstructionHere = false;
    for (const k of city.tiles) {
      const t = state.tiles[k];
      if (t && t.owner === city.factionId && t.district && t.district.type === id && !t.district.complete) underConstructionHere = true;
    }
    if (hasComplete) { status = 'built'; reason = '已建成'; }
    else if (underConstructionHere) { status = 'building'; reason = '正在施工'; }
    else if (def.reqTech && !factionHasTech(f, def.reqTech)) { status = 'locked'; reason = reqText(def); }
    else if (def.reqCivic && !factionHasCivic(f, def.reqCivic)) { status = 'locked'; reason = reqText(def); }
    else {
      spotCount = getDistrictPlacementTiles(state, city, id).length;
      if (spotCount === 0) { status = 'unavailable'; reason = '本城没有可用的相邻地块'; }
    }
    out.push({
      kind: 'district', id, name: def.name, glyph: def.glyph, desc: def.desc, color: def.color,
      cost, status, reason, turns: status === 'available' ? turnsFor('district', id, cost) : Infinity,
      adjacency: def.adjacency, spots: spotCount, order: 30 + (def.order || 0),
    });
  }
  for (const id of Object.keys(WONDERS)) {
    const def = WONDERS[id];
    const cost = getItemCost(state, fid, 'wonder', id);
    let status = 'available', reason = '';
    if (state.wonders[id] !== undefined) {
      const ownerCity = getCity(state, state.wonders[id]);
      if (ownerCity && ownerCity.id === city.id) { status = 'built'; reason = '本城已建成'; }
      else { status = 'unique'; reason = `已由${ownerCity ? ownerCity.name : '他国'}建成`; }
    } else if (def.reqTech && !factionHasTech(f, def.reqTech)) { status = 'locked'; reason = reqText(def); }
    else if (def.reqCivic && !factionHasCivic(f, def.reqCivic)) { status = 'locked'; reason = reqText(def); }
    out.push({
      kind: 'wonder', id, name: def.name, glyph: def.glyph, desc: def.desc, color: def.color,
      cost, status: isCurrent('wonder', id) && status !== 'available' ? 'building' : status, reason: isCurrent('wonder', id) && reason === '' ? '' : reason,
      turns: status === 'available' ? turnsFor('wonder', id, cost) : Infinity, unique: true, order: 50 + (def.order || 0),
    });
  }
  for (const id of Object.keys(PROJECTS)) {
    const def = PROJECTS[id];
    const cost = getItemCost(state, fid, 'project', id);
    let status = 'available', reason = '';
    if (def.reqTech && !factionHasTech(f, def.reqTech)) { status = 'locked'; reason = reqText(def); }
    else if (def.reqCivic && !factionHasCivic(f, def.reqCivic)) { status = 'locked'; reason = reqText(def); }
    out.push({
      kind: 'project', id, name: def.name, glyph: def.glyph, desc: def.desc, color: def.color,
      cost, status, reason, turns: status === 'available' ? turnsFor('project', id, cost) : Infinity, order: 70 + (def.order || 0),
    });
  }
  out.sort((a, b) => (a.order - b.order) || (a.cost - b.cost) || a.id.localeCompare(b.id));
  return out;
}

export function cancelCityProduction(state, city) {
  const p = city.production;
  if (!p) return;
  if (p.kind === 'district' && p.tileKey) {
    const t = state.tiles[p.tileKey];
    if (t && t.district && !t.district.complete) {
      if (t.district.prevFeature !== undefined) t.feature = t.district.prevFeature;
      if (t.district.prevImprovement !== undefined) t.improvement = t.district.prevImprovement;
      t.district = null;
    }
  }
  city.production = null;
}

export function setCityProduction(state, city, kind, id) {
  if (kind === 'district') return { ok: false, reason: '区域需要先选择地块。' };
  const choices = getProductionChoices(state, city);
  const ch = choices.find((c) => c.kind === kind && c.id === id);
  if (!ch) return { ok: false, reason: '未知项目' };
  if (ch.status !== 'available' && !(ch.status === 'building' && city.production && city.production.kind === kind && city.production.id === id)) {
    return { ok: false, reason: ch.reason || '当前不可生产' };
  }
  cancelCityProduction(state, city);
  const cost = getItemCost(state, city.factionId, kind, id);
  city.production = { kind, id, cost, progress: 0 };
  return { ok: true };
}

export function startDistrictProduction(state, city, districtId, tileKey) {
  const choices = getProductionChoices(state, city);
  const ch = choices.find((c) => c.kind === 'district' && c.id === districtId);
  if (!ch) return { ok: false, reason: '未知区域' };
  if (ch.status !== 'available') return { ok: false, reason: ch.reason || '当前不可建造' };
  const check = canPlaceDistrict(state, city, districtId, tileKey);
  if (!check.ok) return check;
  cancelCityProduction(state, city);
  const tile = state.tiles[tileKey];
  tile.district = {
    type: districtId, complete: false,
    prevFeature: tile.feature, prevImprovement: tile.improvement,
  };
  tile.feature = null;
  tile.improvement = null;
  const cost = getItemCost(state, city.factionId, 'district', districtId);
  city.production = { kind: 'district', id: districtId, tileKey, cost, progress: 0 };
  return { ok: true };
}

export function addBuildingToCity(state, city, id) {
  if (city.buildings.includes(id)) return false;
  const beforeMax = getCityMaxHp(state, city);
  city.buildings.push(id);
  const afterMax = getCityMaxHp(state, city);
  if (afterMax > beforeMax) city.hp = Math.min(afterMax, city.hp + (afterMax - beforeMax));
  city.hp = Math.min(city.hp, afterMax);
  return true;
}

export function buyItem(state, city, kind, id) {
  if (kind !== 'unit' && kind !== 'building') return { ok: false, reason: '只有单位与建筑可以用金币购买。' };
  const f = state.factions[city.factionId];
  const choices = getProductionChoices(state, city);
  const ch = choices.find((c) => c.kind === kind && c.id === id);
  if (!ch) return { ok: false, reason: '未知项目' };
  if (ch.status !== 'available') return { ok: false, reason: ch.reason || '当前不可购买' };
  const price = getPurchaseCost(state, city.factionId, kind, id);
  if (f.gold < price) return { ok: false, reason: `金币不足（需要 ${price}）` };
  if (kind === 'unit') {
    const tileKey = findUnitSpawnTile(state, city, UNITS[id].unitClass);
    if (!tileKey) return { ok: false, reason: '城市周边没有可部署的空位。' };
    f.gold = round2(f.gold - price);
    const { q, r } = state.tiles[tileKey];
    createUnit(state, f.id, id, q, r);
    f.stats.unitsTrained++;
    addEvent(state, { kind: 'gold', toast: f.isHuman, text: `${FACTIONS[f.id].short} 用 ${price} 金币招募了「${UNITS[id].name}」。` });
    return { ok: true, price, tileKey };
  }
  f.gold = round2(f.gold - price);
  addBuildingToCity(state, city, id);
  f.stats.buildingsBuilt++;
  addEvent(state, { kind: 'gold', toast: f.isHuman, text: `${city.name} 用 ${price} 金币购置了「${BUILDINGS[id].name}」。` });
  return { ok: true, price };
}

export function findUnitSpawnTile(state, city, unitClass) {
  const tries = [key(city.q, city.r)];
  for (let radius = 1; radius <= 2; radius++) {
    for (let dq = -radius; dq <= radius; dq++) {
      for (let dr = -radius; dr <= radius; dr++) {
        if (Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) !== radius) continue;
        const k = key(city.q + dq, city.r + dr);
        if (state.tiles[k]) tries.push(k);
      }
    }
  }
  for (const k of tries) {
    const t = state.tiles[k];
    if (!t || TERRAIN[t.terrain].water || t.terrain === 'mountain') continue;
    const c = getCityAt(state, k);
    if (c && c.factionId !== city.factionId) continue;
    if (t.owner && t.owner !== city.factionId) continue;
    const us = unitsAt(state, k);
    if (us.some((u) => u.factionId !== city.factionId)) continue;
    if (us.some((u) => u.unitClass === unitClass)) continue;
    return k;
  }
  return null;
}

function finishProduction(state, city) {
  const p = city.production;
  if (!p) return false;
  const f = state.factions[city.factionId];
  let done = false;
  if (p.kind === 'unit') {
    const tileKey = findUnitSpawnTile(state, city, UNITS[p.id].unitClass);
    if (!tileKey) { p.progress = p.cost; return false; }
    const t = state.tiles[tileKey];
    createUnit(state, f.id, p.id, t.q, t.r);
    f.stats.unitsTrained++;
    addEvent(state, { kind: 'military', toast: f.isHuman, text: `${f.isHuman ? '训练完成' : `${FACTIONS[f.id].name} 训练了`}：${UNITS[p.id].name}（${city.name}）。` });
    done = true;
  } else if (p.kind === 'building') {
    addBuildingToCity(state, city, p.id);
    f.stats.buildingsBuilt++;
    addEvent(state, { kind: 'good', toast: f.isHuman, text: `${city.name} 建成「${BUILDINGS[p.id].name}」。` });
    done = true;
  } else if (p.kind === 'district') {
    const t = state.tiles[p.tileKey];
    if (t && t.district && t.district.type === p.id) {
      t.district.complete = true;
      delete t.district.prevFeature;
      delete t.district.prevImprovement;
      f.stats.districtsBuilt++;
      addEvent(state, { kind: 'good', toast: f.isHuman, text: `${city.name} 建成「${DISTRICTS[p.id].name}」。` });
      done = true;
    }
  } else if (p.kind === 'wonder') {
    if (state.wonders[p.id] === undefined) {
      const beforeMax = getCityMaxHp(state, city);
      city.wonders.push(p.id);
      state.wonders[p.id] = city.id;
      f.stats.wondersBuilt++;
      const afterMax = getCityMaxHp(state, city);
      if (afterMax > beforeMax) city.hp = Math.min(afterMax, city.hp + (afterMax - beforeMax));
      // 千灯戏台立刻多提供的一个国策位由 getPolicySlotCount 动态计算。
      addEvent(state, { kind: 'wonder', toast: true, text: `${FACTIONS[f.id].name} 在 ${city.name} 建成了奇观「${WONDERS[p.id].name}」。` });
      done = true;
    } else {
      addEvent(state, { kind: 'warn', toast: f.isHuman, text: `「${WONDERS[p.id].name}」已被其他城市抢先建成，${city.name} 的建造进度作废。` });
      done = true;
    }
  } else if (p.kind === 'project') {
    const def = PROJECTS[p.id];
    if (def.victory) {
      f.stats.wondersBuilt++;
      addEvent(state, { kind: 'wonder', toast: true, text: `${FACTIONS[f.id].name} 完成了「${def.name}」。` });
      finishGame(state, f.id, def.victory);
    }
    done = true;
  }
  if (done) city.production = null;
  return done;
}

// ---------------------------------------------------------------------------
// 建城、扩张与首都
// ---------------------------------------------------------------------------

export function canFoundCity(state, unit, tileKey = null) {
  if (!unit || unit.type !== 'settler') return { ok: false, reason: '只有开拓者可以建立城市。' };
  const tile = tileKey ? state.tiles[tileKey] : state.tiles[key(unit.q, unit.r)];
  if (!tile) return { ok: false, reason: '无效地块。' };
  if (tile.q !== unit.q || tile.r !== unit.r) return { ok: false, reason: '开拓者必须站在要建城的地块上。' };
  if (TERRAIN[tile.terrain].water) return { ok: false, reason: '不能在水域建立城市。' };
  if (tile.terrain === 'mountain') return { ok: false, reason: '山脉上不能建立城市。' };
  if (tile.owner && tile.owner !== unit.factionId) return { ok: false, reason: '不能在他国领土上建立城市。' };
  for (const c of state.cities) {
    const d = hexDistanceCoord(tile.q, tile.r, c.q, c.r);
    if (d < 4) return { ok: false, reason: `距离 ${c.name} 太近（至少需要间隔 4 格）。` };
  }
  if (tile.district) return { ok: false, reason: '该地块已有区域。' };
  if (tile.resource) return { ok: false, reason: '此处覆盖着资源，请在别处建城。' };
  return { ok: true };
}

export function foundCity(state, unitId) {
  const unit = getUnit(state, unitId);
  if (!unit) return { ok: false, reason: '单位不存在。' };
  const check = canFoundCity(state, unit);
  if (!check.ok) return check;
  const f = state.factions[unit.factionId];
  const tile = state.tiles[key(unit.q, unit.r)];
  const usedNames = new Set(state.cities.map((c) => c.name));
  const cityDef = FACTIONS[f.id];
  let name = cityDef.cityNames.find((n) => !usedNames.has(n));
  if (!name) name = `${cityDef.short}新城${state.nextCityId}`;

  const city = {
    id: state.nextCityId++, factionId: f.id, name, q: tile.q, r: tile.r,
    isCapital: false, pop: 1, foodStored: 0, expansionProgress: 0, expansionCount: 0,
    focus: 'balanced', production: null, buildings: [], wonders: [], religion: f.religionId || null,
    hp: 1, attackUsed: false, originalOwnerId: f.id, foundedTurn: state.turn,
    tiles: [],
  };
  state.cities.push(city);
  if (state.capitalsOriginal[f.id] === undefined) state.capitalsOriginal[f.id] = city.id;
  if (!f.capitalCityId) f.capitalCityId = city.id;
  city.isCapital = f.capitalCityId === city.id;

  // 若这座新城占用了同一文明另一座城市名义上拥有、但距离已足够远的地块，
  // 要把旧城市的地块清单里这一格移走，避免留下失效的引用。
  if (tile.owner === f.id && tile.cityId && tile.cityId !== city.id) {
    const oldCity = getCity(state, tile.cityId);
    if (oldCity) oldCity.tiles = oldCity.tiles.filter((k) => k !== key(tile.q, tile.r));
  }
  tile.owner = f.id; tile.cityId = city.id; tile.feature = null; tile.improvement = null;
  tile.district = null; tile.resource = null;
  city.tiles = [key(tile.q, tile.r)];
  const around = hexesInRange(tile.q, tile.r, 1);
  for (const c of around) {
    const k = key(c.q, c.r);
    if (k === key(tile.q, tile.r)) continue;
    const t = state.tiles[k];
    if (!t || t.owner) continue;
    t.owner = f.id; t.cityId = city.id;
    city.tiles.push(k);
  }
  city.hp = getCityMaxHp(state, city);
  removeUnit(state, unit.id);
  f.stats.citiesFounded = (f.stats.citiesFounded || 0) + 1;
  updateExplored(state, f.id);
  checkContacts(state);
  addEvent(state, {
    kind: 'city', toast: true,
    text: f.isHuman ? `建立城市：${name}${city.isCapital ? '（首都）' : ''}。` : `${FACTIONS[f.id].name} 建立了城市「${name}」。`,
    tileKey: key(city.q, city.r),
  });
  return { ok: true, city };
}

export function refreshCapital(state, factionId) {
  const f = state.factions[factionId];
  const cities = getFactionCities(state, factionId);
  if (!cities.length) { f.capitalCityId = null; return null; }
  let chosen = cities.find((c) => c.id === state.capitalsOriginal[factionId]);
  if (!chosen) chosen = cities.slice().sort((a, b) => (a.foundedTurn - b.foundedTurn) || (a.id - b.id))[0];
  f.capitalCityId = chosen.id;
  for (const c of cities) c.isCapital = c.id === chosen.id;
  for (const c of cities) c.hp = Math.min(c.hp, getCityMaxHp(state, c));
  return chosen;
}

function pickExpansionTile(state, city) {
  const owned = new Set(city.tiles);
  const candidates = [];
  for (const c of hexesInRange(city.q, city.r, 3)) {
    const k = key(c.q, c.r);
    if (owned.has(k)) continue;
    const t = state.tiles[k];
    if (!t || t.owner) continue;
    if (t.terrain === 'mountain') continue;
    let adjacent = false;
    for (const c2 of hexesInRange(t.q, t.r, 1)) {
      if (owned.has(key(c2.q, c2.r))) { adjacent = true; break; }
    }
    if (!adjacent) continue;
    const dist = hexDistanceCoord(city.q, city.r, t.q, t.r);
    let score = 0;
    if (TERRAIN[t.terrain].water) score += t.terrain === 'coast' ? 0.9 : 0.2;
    else {
      const y = tileYields(state, t, city.factionId);
      score += 1.2 + y.food * 0.28 + y.production * 0.28 + y.gold * 0.1 + y.science * 0.25 + y.culture * 0.22;
    }
    if (t.resource) score += 1.6;
    if (t.feature) score += 0.25;
    score -= dist * 0.08;
    candidates.push({ key: k, score });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  return candidates[0].key;
}

// ---------------------------------------------------------------------------
// 移动与攻击
// ---------------------------------------------------------------------------

function moveCostInto(state, unit, tile) {
  const def = UNITS[unit.type];
  const tdef = TERRAIN[tile.terrain];
  if (tdef.water || tdef.impassable) return Infinity;
  if (def.ignoreRough) return 1;
  if (tile.hills) return 2;
  if (tile.feature) return Math.max(1, FEATURES[tile.feature].moveCost || 1);
  return Math.max(1, tdef.moveCost || 1);
}

export function computeReachable(state, unit, options = {}) {
  const def = UNITS[unit.type];
  const start = key(unit.q, unit.r);
  const startTile = state.tiles[start];
  const max = options.ignoreMoves ? 999 : unit.movesLeft;
  const costs = { [start]: 0 };
  const prev = {};
  const stopBlocked = {};
  const open = [{ key: start, cost: 0 }];
  const rngShuffleSalt = ((unit.q * 31 + unit.r * 17 + unit.id * 13) % 7); // 只为路径并列时提供稳定的微小差异，不影响结果正确性
  void rngShuffleSalt;
  if (max <= 0) return { startKey: start, costs, prev, reachable: {}, attackTargets: {} };
  const processed = {};
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost < open[bi].cost) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur.cost > (costs[cur.key] ?? Infinity) + 1e-9) continue;
    if (processed[cur.key]) continue;
    processed[cur.key] = true;
    const tile = state.tiles[cur.key];
    if (!tile) continue;
    for (let di = 0; di < 6; di++) {
      const [dq, dr] = DIRS[di];
      const nk = key(tile.q + dq, tile.r + dr);
      const nt = state.tiles[nk];
      if (!nt) continue;
      const step = moveCostInto(state, unit, nt);
      if (!Number.isFinite(step)) continue;
      const us = unitsAt(state, nk);
      if (us.some((u) => u.factionId !== unit.factionId)) continue;
      const hasSame = us.some((u) => u.factionId === unit.factionId && u.unitClass === def.unitClass);
      // 己方同类单位所在的地块可以路过，但不能停留。
      let nc = cur.cost + step;
      if (state.rivers[canonicalEdge(cur.key, nk)]) nc += 1;
      if (nc < (costs[nk] ?? Infinity) - 1e-9) {
        costs[nk] = nc;
        prev[nk] = cur.key;
        stopBlocked[nk] = hasSame;
        open.push({ key: nk, cost: nc });
      } else if (Math.abs(nc - (costs[nk] ?? Infinity)) < 1e-9 && hasSame) {
        stopBlocked[nk] = true;
      }
    }
  }
  const reachable = {};
  for (const k of Object.keys(costs)) {
    if (k === start) continue;
    if (costs[k] <= max + 1e-9 && !stopBlocked[k]) reachable[k] = costs[k];
  }
  const attackTargets = {};
  const range = def.rangedStrength ? (def.range || 1) : 1;
  const origins = [start, ...Object.keys(reachable)].filter((k) => (costs[k] || 0) < max - 1e-9);
  // 可攻击的起点：从起点或任何仍有剩余移动力的可达地块出击。
  for (const ok of origins) {
    const ot = state.tiles[ok];
    if (!ot) continue;
    for (const c of hexesInRange(ot.q, ot.r, range)) {
      if (c.q === ot.q && c.r === ot.r) continue;
      const k = key(c.q, c.r);
      const t = state.tiles[k];
      if (!t) continue;
      const dist = hexDistanceCoord(ot.q, ot.r, t.q, t.r);
      if (dist < 1 || dist > range) continue;
      const city = getCityAt(state, k);
      let targetFaction = null;
      if (city && city.factionId !== unit.factionId && isAtWar(state, unit.factionId, city.factionId)) targetFaction = city.factionId;
      if (!targetFaction) {
        const enemies = unitsAt(state, k).filter((u) => u.factionId !== unit.factionId && isAtWar(state, unit.factionId, u.factionId));
        if (enemies.length) targetFaction = enemies[0].factionId;
      }
      if (targetFaction) attackTargets[k] = true;
    }
  }
  return { startKey: start, costs, prev, reachable, attackTargets };
}

export function reconstructPath(prev, startKey, targetKey) {
  const path = [targetKey];
  let cur = targetKey;
  let guard = 0;
  while (cur !== startKey && prev[cur] && guard++ < 500) {
    cur = prev[cur];
    path.push(cur);
  }
  path.reverse();
  return path[0] === startKey ? path : [startKey];
}

export function moveUnit(state, unitId, targetKey) {
  const unit = getUnit(state, unitId);
  if (!unit) return { ok: false, reason: '单位不存在。' };
  const reach = computeReachable(state, unit);
  if (!(targetKey in reach.reachable)) return { ok: false, reason: '该地块不在本回合的可到达范围内。' };
  const path = reconstructPath(reach.prev, reach.startKey, targetKey);
  const dest = state.tiles[targetKey];
  if (!dest) return { ok: false, reason: '无效地块。' };
  const cost = reach.costs[targetKey];
  unit.q = dest.q; unit.r = dest.r;
  unit.movesLeft = Math.max(0, unit.movesLeft - cost);
  unit.fortified = false;
  updateExplored(state, unit.factionId);
  checkContacts(state);
  const village = resolveVillage(state, unit);
  return { ok: true, path, cost, unit, village };
}

export function getUnitDefenseStrength(state, unit) {
  const def = UNITS[unit.type];
  let s = (def.strength || 0) + (unit.level - 1) * 4;
  const tile = state.tiles[key(unit.q, unit.r)];
  if (tile) {
    if (tile.hills || (tile.feature && ['forest', 'rainforest', 'marsh'].includes(tile.feature))) s += 3;
    if (tile.owner === unit.factionId) s += 1;
    const city = getCityAt(state, key(unit.q, unit.r));
    if (city && city.factionId === unit.factionId) s += 3;
  }
  if (unit.fortified) s += 4;
  if (def.role === 'combat' && state.factions[unit.factionId]?.id === 'feiqi') s += 2;
  return s;
}

export function getUnitAttackStrength(state, unit, targetType = 'unit') {
  const def = UNITS[unit.type];
  let s = (def.rangedStrength || def.strength || 0) + (unit.level - 1) * 4;
  if (targetType === 'city' && def.vsCity) s += def.vsCity;
  if (def.role === 'combat' && state.factions[unit.factionId]?.id === 'feiqi') s += 2;
  return s;
}

export function getMilitaryPower(state, factionId) {
  let power = 0;
  for (const u of state.units) {
    if (u.factionId !== factionId) continue;
    const d = UNITS[u.type];
    if (d.unitClass !== 'military') continue;
    power += Math.max(d.strength || 0, d.rangedStrength || 0, 4) + (u.level - 1) * 4;
  }
  return power;
}

function resolveAttackTarget(state, attacker, targetKey) {
  const tile = state.tiles[targetKey];
  if (!tile) return { error: '无效目标。' };
  const city = getCityAt(state, targetKey);
  if (city && city.factionId !== attacker.factionId) {
    if (!isAtWar(state, attacker.factionId, city.factionId)) return { error: '尚未与该文明交战。' };
    return { type: 'city', city, tileKey: targetKey };
  }
  const enemies = unitsAt(state, targetKey).filter((u) => u.factionId !== attacker.factionId);
  if (!enemies.length) return { error: '这里没有可以攻击的目标。' };
  const atWarEnemies = enemies.filter((u) => isAtWar(state, attacker.factionId, u.factionId));
  if (!atWarEnemies.length) return { error: '尚未与该文明交战。' };
  const military = atWarEnemies.filter((u) => u.unitClass === 'military');
  let unit;
  if (military.length) unit = military.slice().sort((a, b) => getUnitDefenseStrength(state, b) - getUnitDefenseStrength(state, a))[0];
  else unit = atWarEnemies[0];
  return { type: 'unit', unit, tileKey: targetKey };
}

export function getAttackInfo(state, attacker, targetKey) {
  if (!attacker || !getUnit(state, attacker.id)) return { valid: false, reason: '单位已不存在。' };
  const def = UNITS[attacker.type];
  if (def.unitClass !== 'military') return { valid: false, reason: '平民单位无法攻击。' };
  if (attacker.movesLeft <= 0) return { valid: false, reason: '本回合已无可用的移动力。' };
  if (attacker.fortified) {
    // 允许直接攻击来唤醒驻守单位；此处无需阻断。
  }
  const base = resolveAttackTarget(state, attacker, targetKey);
  if (base.error) return { valid: false, reason: base.error };
  const targetTile = state.tiles[targetKey];
  const dist = hexDistanceCoord(attacker.q, attacker.r, targetTile.q, targetTile.r);
  const ranged = !!def.rangedStrength;
  const maxRange = ranged ? (def.range || 1) : 1;
  if (dist < 1 || dist > maxRange) return { valid: false, reason: ranged ? `目标超出射程（${maxRange} 格）。` : '近战单位只能攻击相邻目标。' };
  const atk = getUnitAttackStrength(state, attacker, base.type);
  const defStr = base.type === 'city' ? getCityDefenseStrength(state, base.city) : getUnitDefenseStrength(state, base.unit);
  const rawDmg = Math.max(3, Math.min(100, 30 * Math.exp((atk - defStr) / 28)));
  const dmgMin = Math.max(3, Math.round(rawDmg * 0.9));
  const dmgMax = Math.max(dmgMin, Math.round(rawDmg * 1.1));
  let counterMin = 0, counterMax = 0;
  const targetHp = base.type === 'city' ? base.city.hp : base.unit.hp;
  const likelyFalls = targetHp <= dmgMin;
  if (!ranged && !likelyFalls) {
    const rawCounter = Math.max(2, Math.min(100, 30 * Math.exp((defStr - atk) / 28) * 0.85));
    counterMin = Math.round(rawCounter * 0.8);
    counterMax = Math.round(rawCounter);
  }
  return {
    valid: true, targetType: base.type, city: base.city || null, unit: base.unit || null,
    targetKey, dmgMin, dmgMax, counterMin, counterMax, atkStrength: atk, defStrength: defStr,
    ranged, targetHp, targetMaxHp: base.type === 'city' ? getCityMaxHp(state, base.city) : base.unit.maxHp,
    targetName: base.type === 'city' ? base.city.name : `${FACTIONS[base.unit.factionId].short}${UNITS[base.unit.type].name}`,
    likelyFalls,
  };
}

function grantXp(state, unit, amount) {
  if (!unit || unit.hp <= 0 || !getUnit(state, unit.id)) return;
  unit.xp = (unit.xp || 0) + amount;
  let levels = 0;
  while (unit.level < 12 && unit.xp >= xpThreshold(unit.level)) {
    unit.xp -= xpThreshold(unit.level);
    unit.level++;
    levels++;
    unit.hp = Math.min(unit.maxHp, unit.hp + 15);
  }
  if (levels > 0) {
    addEvent(state, {
      kind: 'military', toast: state.factions[unit.factionId].isHuman,
      text: `${FACTIONS[unit.factionId].short}的${UNITS[unit.type].name} 晋升至 ${unit.level} 级（+${levels * 4} 战斗力）。`,
    });
  }
}

function emitCombat(state, kind, text, involvedFactions = [], forceToast = false) {
  const human = state.humanFactionId;
  const toast = forceToast || involvedFactions.includes(human);
  addEvent(state, { kind, text, toast });
}

function captureCiviliansOnTile(state, tileKey, newFactionId, attackerUnit = null) {
  const captured = [];
  for (const u of state.units.slice()) {
    if (u.factionId === newFactionId) continue;
    if (u.q !== state.tiles[tileKey].q || u.r !== state.tiles[tileKey].r) continue;
    if (u.unitClass !== 'civilian') continue;
    if (!isAtWar(state, newFactionId, u.factionId)) continue;
    const oldF = u.factionId;
    u.factionId = newFactionId;
    u.hp = u.maxHp;
    u.movesLeft = 0;
    u.fortified = false;
    u.xp = 0; u.level = 1;
    if (attackerUnit) void attackerUnit;
    addEvent(state, {
      kind: 'military', toast: state.factions[newFactionId].isHuman || state.factions[oldF].isHuman,
      text: `${FACTIONS[newFactionId].short}俘获了${FACTIONS[oldF].short}的${UNITS[u.type].name}。`,
    });
    captured.push(u);
  }
  return captured;
}

export function attack(state, attackerId, targetKey) {
  const attacker = getUnit(state, attackerId);
  if (!attacker) return { ok: false, reason: '单位不存在。' };
  const info = getAttackInfo(state, attacker, targetKey);
  if (!info.valid) return { ok: false, reason: info.reason };
  const def = UNITS[attacker.type];
  const ranged = !!def.rangedStrength;
  const target = resolveAttackTarget(state, attacker, targetKey);
  if (target.error) return { ok: false, reason: target.error };
  const tile = state.tiles[targetKey];
  const atkFid = attacker.factionId;
  const defFid = target.type === 'city' ? target.city.factionId : target.unit.factionId;
  attacker.movesLeft = 0;
  attacker.fortified = false;
  state.stats.battles = (state.stats.battles || 0) + 1;

  // 近战进入只有平民的地块：直接俘获。
  if (target.type === 'unit' && target.unit.unitClass === 'civilian' && !ranged) {
    const before = { q: attacker.q, r: attacker.r };
    attacker.q = tile.q; attacker.r = tile.r;
    const captured = captureCiviliansOnTile(state, targetKey, atkFid, attacker);
    grantXp(state, attacker, 2);
    updateExplored(state, atkFid);
    addEvent(state, {
      kind: 'military', toast: state.factions[atkFid].isHuman || state.factions[defFid].isHuman,
      text: captured.length
        ? `${FACTIONS[atkFid].short}的${def.name} 俘获了 ${FACTIONS[defFid].short}的${UNITS[captured[0].type].name}。`
        : `${FACTIONS[atkFid].short}的${def.name} 进入了空无一人的地块。`,
    });
    void before;
    return { ok: true, captured: captured.length, moved: true, targetType: target.type };
  }

  const r = gameRandom(state);
  const rawDmg = Math.max(3, Math.min(100, 30 * Math.exp((info.atkStrength - info.defStrength) / 28)));
  const damage = Math.max(3, Math.min(100, Math.round(rawDmg * (0.9 + 0.2 * r))));
  let counter = 0;
  let killed = false;
  let capturedCity = false;
  let hpAfter = 0;

  if (target.type === 'city') {
    const city = target.city;
    const beforeHp = city.hp;
    city.hp = Math.max(0, city.hp - damage);
    hpAfter = city.hp;
    if (!ranged && city.hp <= 0) {
      capturedCity = true;
      captureCity(state, city, attacker);
    } else if (!ranged) {
      counter = Math.max(2, Math.min(100, Math.round(30 * Math.exp((info.defStrength - info.atkStrength) / 28) * 0.85 * (0.8 + 0.2 * gameRandom(state)))));
      attacker.hp -= counter;
    }
    emitCombat(state, 'military',
      capturedCity
        ? `${FACTIONS[atkFid].short}的${def.name} 攻占了 ${FACTIONS[defFid].short}的${city.name}。`
        : `${FACTIONS[atkFid].short}的${def.name} 攻击 ${FACTIONS[defFid].short}的${city.name}，城防 -${Math.min(damage, beforeHp)}${counter ? `，遭到反击 ${counter}` : ''}。`,
      [atkFid, defFid], capturedCity);
    if (capturedCity) {
      grantXp(state, attacker, 5);
      checkVictoryConditions(state);
      cleanupEliminations(state);
      return { ok: true, damage, counter: 0, capturedCity: true, attackerHp: attacker.hp };
    }
    if (attacker.hp <= 0) {
      removeUnit(state, attacker.id);
      emitCombat(state, 'military', `${FACTIONS[atkFid].short}的${def.name} 在城防反击下覆灭。`, [atkFid, defFid]);
      cleanupEliminations(state);
      return { ok: true, damage, counter, attackerDied: true };
    }
    grantXp(state, attacker, 2);
    return { ok: true, damage, counter, cityHp: hpAfter };
  }

  const defender = target.unit;
  defender.hp -= damage;
  hpAfter = Math.max(0, defender.hp);
  if (defender.hp <= 0) {
    killed = true;
  } else if (!ranged) {
    counter = Math.max(2, Math.min(100, Math.round(30 * Math.exp((info.defStrength - info.atkStrength) / 28) * 0.85 * (0.8 + 0.2 * gameRandom(state)))));
    attacker.hp -= counter;
    grantXp(state, defender, 1);
  }

  if (killed) {
    const captured = [];
    removeUnit(state, defender.id);
    if (!ranged) {
      attacker.q = tile.q; attacker.r = tile.r;
      captured.push(...captureCiviliansOnTile(state, targetKey, atkFid, attacker));
      updateExplored(state, atkFid);
    }
    emitCombat(state, 'military',
      `${FACTIONS[atkFid].short}的${def.name} 击败了 ${FACTIONS[defFid].short}的${UNITS[defender.type].name}${captured.length ? `，并俘获了${UNITS[captured[0].type].name}` : ''}。`,
      [atkFid, defFid], true);
  } else {
    emitCombat(state, 'military',
      `${FACTIONS[atkFid].short}的${def.name} 攻击 ${FACTIONS[defFid].short}的${UNITS[defender.type].name}，造成 ${damage} 伤害${counter ? `，遭到反击 ${counter}` : ''}。`,
      [atkFid, defFid]);
  }

  if (attacker.hp <= 0) {
    removeUnit(state, attacker.id);
    emitCombat(state, 'military', `${FACTIONS[atkFid].short}的${def.name} 在反击中覆灭。`, [atkFid, defFid]);
    cleanupEliminations(state);
    return { ok: true, damage, counter, attackerDied: true, defenderKilled: killed };
  }

  if (killed) {
    state.factions[atkFid].stats.kills = (state.factions[atkFid].stats.kills || 0) + 1;
    grantXp(state, attacker, 5);
    checkContacts(state);
  } else {
    grantXp(state, attacker, 2);
  }
  checkVictoryConditions(state);
  return { ok: true, damage, counter, defenderKilled: killed, defenderHp: hpAfter, attackerHp: attacker.hp };
}

export function captureCity(state, city, attacker) {
  const oldFid = city.factionId;
  const newFid = attacker.factionId;
  // 城内原有守军与平民在此次占领中被清除 / 撤离。
  for (const u of state.units.slice()) {
    if (u.factionId === oldFid && u.q === city.q && u.r === city.r) removeUnit(state, u.id);
  }
  city.factionId = newFid;
  for (const k of city.tiles) {
    const t = state.tiles[k];
    if (!t) continue;
    t.owner = newFid;
    if (t.district && !t.district.complete) t.district = null;
  }
  city.pop = Math.max(1, Math.floor(city.pop * 0.6));
  city.foodStored = 0;
  city.expansionProgress = 0;
  city.production = null;
  city.attackUsed = true;
  attacker.q = city.q; attacker.r = city.r;
  attacker.movesLeft = 0;
  attacker.fortified = false;
  refreshCapital(state, oldFid);
  refreshCapital(state, newFid);
  city.hp = Math.max(20, Math.round(getCityMaxHp(state, city) * 0.45));
  updateExplored(state, newFid);
  checkContacts(state);
  addEvent(state, {
    kind: 'military', toast: true,
    text: `${FACTIONS[newFid].name} 占领了 ${FACTIONS[oldFid].name} 的城市「${city.name}」。`,
    tileKey: key(city.q, city.r),
  });
  return city;
}

export function fortifyUnit(state, unitId) {
  const u = getUnit(state, unitId);
  if (!u) return { ok: false, reason: '单位不存在。' };
  if (u.movesLeft <= 0) return { ok: false, reason: '本回合已无可用的行动力。' };
  if (u.fortified) return { ok: false, reason: '单位已经驻扎。' };
  u.fortified = true;
  u.movesLeft = 0;
  return { ok: true };
}

export function wakeUnit(state, unitId) {
  const u = getUnit(state, unitId);
  if (!u) return false;
  if (!u.fortified) return false;
  u.fortified = false;
  return true;
}

export function healUnit(state, unitId) {
  const u = getUnit(state, unitId);
  if (!u) return { ok: false, reason: '单位不存在。' };
  if (u.movesLeft <= 0) return { ok: false, reason: '本回合已无可用的行动力。' };
  if (u.hp >= u.maxHp) return { ok: false, reason: '单位生命值已满。' };
  u.hp = Math.min(u.maxHp, u.hp + 20);
  u.movesLeft = 0;
  u.fortified = false;
  return { ok: true, healed: 20 };
}

export function skipUnit(state, unitId) {
  const u = getUnit(state, unitId);
  if (!u) return { ok: false };
  u.movesLeft = 0;
  return { ok: true };
}

export function nextActionableUnitId(state, currentId = null) {
  const fps = state.factions[state.humanFactionId];
  if (!fps) return null;
  const list = state.units.filter((u) => u.factionId === state.humanFactionId && u.movesLeft > 0 && !u.fortified);
  if (!list.length) return null;
  if (currentId == null) return list[0].id;
  const idx = list.findIndex((u) => u.id === currentId);
  if (idx >= 0) return list[(idx + 1) % list.length].id;
  const after = list.find((u) => u.id > currentId);
  return (after || list[0]).id;
}

// ---------------------------------------------------------------------------
// 城防射击
// ---------------------------------------------------------------------------

export function getCityAttackTargets(state, city) {
  if (city.attackUsed) return [];
  const out = {};
  for (const u of state.units) {
    if (u.factionId === city.factionId) continue;
    if (!isAtWar(state, city.factionId, u.factionId)) continue;
    const d = hexDistanceCoord(city.q, city.r, u.q, u.r);
    if (d >= 1 && d <= 2) out[key(u.q, u.r)] = true;
  }
  return Object.keys(out);
}

export function cityRangedAttack(state, city, targetKey) {
  if (!city || !getCity(state, city.id)) return { ok: false, reason: '城市不存在。' };
  if (city.attackUsed) return { ok: false, reason: '本回合城防已经射击过。' };
  const tile = state.tiles[targetKey];
  if (!tile) return { ok: false, reason: '无效目标。' };
  const dist = hexDistanceCoord(city.q, city.r, tile.q, tile.r);
  if (dist < 1 || dist > 2) return { ok: false, reason: '目标超出城防射程（2 格）。' };
  const enemies = unitsAt(state, targetKey).filter((u) => u.factionId !== city.factionId && isAtWar(state, city.factionId, u.factionId));
  if (!enemies.length) return { ok: false, reason: '射程内没有敌方单位。' };
  const target = enemies.slice().sort((a, b) => getUnitDefenseStrength(state, b) - getUnitDefenseStrength(state, a))[0];
  const atk = getCityRangedStrength(state, city);
  const defStr = getUnitDefenseStrength(state, target);
  const rawDmg = Math.max(3, Math.min(100, 30 * Math.exp((atk - defStr) / 28)));
  const damage = Math.max(3, Math.min(100, Math.round(rawDmg * (0.9 + 0.2 * gameRandom(state)))));
  target.hp -= damage;
  city.attackUsed = true;
  const targetFid = target.factionId;
  let killed = false;
  if (target.hp <= 0) {
    killed = true;
    removeUnit(state, target.id);
  }
  addEvent(state, {
    kind: 'military', toast: state.factions[city.factionId].isHuman || state.factions[targetFid].isHuman,
    text: `${city.name} 的城防射击命中 ${FACTIONS[targetFid].short}的${UNITS[target.type].name}，造成 ${damage} 伤害${killed ? '并将其消灭' : ''}。`,
  });
  cleanupEliminations(state);
  return { ok: true, damage, killed, targetHp: Math.max(0, target.hp) };
}

// ---------------------------------------------------------------------------
// 工匠与改良
// ---------------------------------------------------------------------------

export function improvementAllowed(state, tile, impId) {
  if (!tile) return false;
  const tdef = TERRAIN[tile.terrain];
  if (tdef.water || tdef.impassable) return false;
  if (tile.district) return false;
  if (getCityAt(state, key(tile.q, tile.r))) return false;
  if (impId === 'farm') {
    if (tile.hills) return false;
    if (!['grass', 'plains', 'desert', 'tundra'].includes(tile.terrain)) return false;
    if (tile.feature === 'rainforest') return false;
    if (tile.resource && tile.resource !== 'wheat') return false;
    return true;
  }
  if (impId === 'mine') {
    if (tile.resource && !['stone', 'gold_ore', 'crystal'].includes(tile.resource)) return false;
    return !!(tile.hills || ['stone', 'gold_ore', 'crystal'].includes(tile.resource));
  }
  if (impId === 'grove') {
    return tile.feature === 'forest' || tile.feature === 'rainforest';
  }
  return false;
}

export function getImprovementGain(state, factionId, tile, impId) {
  if (!tile) return 0;
  const before = tileYields(state, tile, factionId);
  const after = tileYields(state, { ...tile, improvement: impId }, factionId);
  // 与 tileYields 的实际逻辑保持一致：某些改良会清除地貌。
  if (impId === 'farm') {
    if (tile.feature === 'forest' || tile.feature === 'marsh') {
      // 用无地貌的临时地块重新计算。
      const fake = { ...tile, feature: null, improvement: impId };
      const y = tileYields(state, fake, factionId);
      return improvementValueDelta(before, y);
    }
  } else if (impId === 'mine' && tile.feature) {
    const fake = { ...tile, feature: null, improvement: impId };
    const y = tileYields(state, fake, factionId);
    return improvementValueDelta(before, y);
  }
  return improvementValueDelta(before, after);
}

function improvementValueDelta(before, after) {
  const weights = { food: 1.5, production: 1.5, gold: 0.6, science: 1.6, culture: 1.4, faith: 1.2 };
  let gain = 0;
  for (const k of YIELD_KEYS) gain += ((after[k] || 0) - (before[k] || 0)) * weights[k];
  return Math.round(gain * 100) / 100;
}

export function getImprovementOptions(state, unit) {
  const out = [];
  if (!unit || unit.type !== 'builder') return out;
  const tile = state.tiles[key(unit.q, unit.r)];
  for (const id of Object.keys(IMPROVEMENTS)) {
    const def = IMPROVEMENTS[id];
    let ok = true, reason = '';
    if (unit.charges <= 0) { ok = false; reason = '劳务已用尽。'; }
    else if (unit.movesLeft <= 0) { ok = false; reason = '本回合已无可用的行动力。'; }
    else if (!tile || tile.owner !== unit.factionId) { ok = false; reason = '只能改良我方领土内的地块。'; }
    else if (tile.district) { ok = false; reason = '区域地块无法再建改良。'; }
    else if (getCityAt(state, key(tile.q, tile.r))) { ok = false; reason = '城市中心无法修建改良。'; }
    else if (!improvementAllowed(state, tile, id)) { ok = false; reason = '这里不适合修建' + def.name + '。'; }
    else if (tile.improvement === id) { ok = false; reason = '这里已有' + def.name + '。'; }
    out.push({ id, def, ok, reason, replacing: !!tile.improvement && tile.improvement !== id });
  }
  return out;
}

export function improveTile(state, unitId, impId) {
  const unit = getUnit(state, unitId);
  if (!unit) return { ok: false, reason: '单位不存在。' };
  if (unit.type !== 'builder') return { ok: false, reason: '只有工匠可以改良地块。' };
  const options = getImprovementOptions(state, unit);
  const opt = options.find((o) => o.id === impId);
  if (!opt) return { ok: false, reason: '未知改良。' };
  if (!opt.ok) return { ok: false, reason: opt.reason };
  const tile = state.tiles[key(unit.q, unit.r)];
  const def = IMPROVEMENTS[impId];
  tile.improvement = impId;
  if (impId === 'farm') {
    if (tile.feature === 'forest' || tile.feature === 'marsh') tile.feature = null;
  } else if (impId === 'mine') {
    tile.feature = null;
  }
  unit.charges -= 1;
  unit.movesLeft = 0;
  unit.fortified = false;
  const faction = state.factions[unit.factionId];
  addEvent(state, {
    kind: 'good', toast: faction.isHuman,
    text: `${faction.isHuman ? '工匠完成了' : `${FACTIONS[faction.id].name} 完成了`}「${def.name}」${opt.replacing ? '（替换了旧改良）' : ''}。`,
    tileKey: key(tile.q, tile.r),
  });
  let consumed = false;
  if (unit.charges <= 0) { removeUnit(state, unit.id); consumed = true; }
  return { ok: true, improved: impId, consumed };
}

// ---------------------------------------------------------------------------
// 灵感 / 尤里卡
// ---------------------------------------------------------------------------

export function checkBoostCondition(state, faction, cond) {
  const fid = faction.id;
  const cities = getFactionCities(state, fid);
  switch (cond.kind) {
    case 'improvements': {
      let n = 0;
      for (const k of Object.keys(state.tiles)) {
        const t = state.tiles[k];
        if (t.owner === fid && t.improvement === cond.id) n++;
      }
      return n >= cond.count;
    }
    case 'districts': {
      let n = 0;
      for (const k of Object.keys(state.tiles)) {
        const t = state.tiles[k];
        if (t.owner !== fid || !t.district || !t.district.complete) continue;
        if (!cond.id || t.district.type === cond.id) n++;
      }
      return n >= cond.count;
    }
    case 'buildings': {
      let n = 0;
      for (const c of cities) n += c.buildings.length;
      return n >= cond.count;
    }
    case 'wonders': {
      if (cond.id) return factionHasWonder(state, fid, cond.id);
      let n = 0;
      for (const c of cities) n += c.wonders.length;
      return n >= cond.count;
    }
    case 'militaryUnits':
      return state.units.filter((u) => u.factionId === fid && UNITS[u.type].unitClass === 'military').length >= cond.count;
    case 'gold':
      return faction.gold >= cond.count;
    case 'kills':
      return (faction.stats.kills || 0) >= cond.count;
    case 'explored':
      return Object.keys(faction.explored).length >= cond.count;
    case 'contacts':
      return FACTION_LIST.filter((oid) => oid !== fid && faction.relations[oid]?.met).length >= cond.count;
    case 'cities':
      return cities.length >= cond.count;
    case 'maxPop':
      return cities.some((c) => c.pop >= cond.count);
    default:
      return false;
  }
}

export function evaluateBoosts(state, factionId = null) {
  const triggered = [];
  const targetIds = factionId ? [factionId] : FACTION_LIST;
  for (const fid of targetIds) {
    const f = state.factions[fid];
    if (!f || f.eliminated) continue;
    for (const kind of ['tech', 'civic']) {
      const defs = kind === 'tech' ? TECHS : CIVICS;
      const doneKey = kind === 'tech' ? 'techs' : 'civics';
      const progKey = kind === 'tech' ? 'techProgress' : 'civicProgress';
      for (const id of Object.keys(defs)) {
        const def = defs[id];
        if (!def.boost) continue;
        const bkey = `${kind}:${id}`;
        if (f.boosted[bkey]) continue;
        if (f[doneKey].includes(id)) continue;
        if (!checkBoostCondition(state, f, def.boost.cond)) continue;
        f.boosted[bkey] = true;
        const gain = Math.floor(def.cost * BOOST_RATIO * 100) / 100;
        f[progKey][id] = Math.min(def.cost, round2((f[progKey][id] || 0) + gain));
        triggered.push({ factionId: fid, kind, id, gain });
        if (f.isHuman) {
          addEvent(state, {
            kind: kind === 'tech' ? 'science' : 'culture', toast: true,
            text: `${kind === 'tech' ? '灵感迸发' : '思潮涌动'}：${def.name} 的研究进度 +${Math.round(BOOST_RATIO * 100)}%（${def.boost.text}）。`,
          });
        } else {
          addEvent(state, { kind: kind === 'tech' ? 'science' : 'culture', toast: false, text: `${FACTIONS[fid].name} 触发了「${def.name}」的${kind === 'tech' ? '灵感' : '思潮'}。` });
        }
      }
    }
  }
  return triggered;
}

// ---------------------------------------------------------------------------
// 外交
// ---------------------------------------------------------------------------

export function getRelation(state, observerId, targetId) {
  return state.factions[observerId]?.relations[targetId] || null;
}
export function isAtWar(state, a, b) {
  if (a === b) return false;
  return getRelation(state, a, b)?.status === 'war';
}

export function getOpinion(state, observerId, targetId) {
  const o = state.factions[observerId], t = state.factions[targetId];
  if (!o || !t) return 0;
  const rel = o.relations[targetId];
  if (!rel || !rel.met) return 0;
  let op = rel.opinionMod || 0;
  if (rel.status === 'war') op -= 45;
  const oc = getFactionCities(state, observerId), tc = getFactionCities(state, targetId);
  if (oc.length && tc.length) {
    let closest = 99;
    for (const a of oc) for (const b of tc) closest = Math.min(closest, hexDistanceCoord(a.q, a.r, b.q, b.r));
    if (closest <= 5) op -= 8;
    else if (closest <= 8) op -= 4;
    else if (closest >= 14) op += 2;
  }
  const opPower = getMilitaryPower(state, observerId);
  const tp = getMilitaryPower(state, targetId);
  if (tp > opPower * 1.4 + 10) op -= 8;
  else if (opPower > tp * 1.4 + 10) op += 3;
  return clamp(Math.round(op), -100, 100);
}
export function getOpinionLabel(op) {
  if (op >= 60) return '亲密';
  if (op >= 25) return '友善';
  if (op >= 0) return '平和';
  if (op >= -25) return '冷淡';
  if (op >= -60) return '戒备';
  return '敌视';
}

export function sendGift(state, fromId, toId, amount) {
  if (![10, 25].includes(amount)) return { ok: false, reason: '只能赠送 10 或 25 金币。' };
  const ff = state.factions[fromId], ft = state.factions[toId];
  if (!ff || !ft || ff.eliminated || ft.eliminated) return { ok: false, reason: '无效的外交对象。' };
  const rel = ff.relations[toId];
  if (!rel.met) return { ok: false, reason: '尚未与对方建立联系。' };
  if (rel.status === 'war') return { ok: false, reason: '交战期间无法赠礼。' };
  if (ff.gold < amount) return { ok: false, reason: '金币不足。' };
  ff.gold = round2(ff.gold - amount);
  ft.relations[fromId].opinionMod = (ft.relations[fromId].opinionMod || 0) + (amount === 25 ? 12 : 4);
  ff.stats.giftsSent = (ff.stats.giftsSent || 0) + 1;
  const op = getOpinion(state, toId, fromId);
  addEvent(state, {
    kind: 'diplomacy', toast: ff.isHuman || ft.isHuman,
    text: `${FACTIONS[fromId].name} 向 ${FACTIONS[toId].name} 赠送了 ${amount} 金币。${FACTIONS[toId].short}的态度：${getOpinionLabel(op)}（${op >= 0 ? '+' : ''}${op}）。`,
  });
  return { ok: true, opinion: op };
}

export function declareWar(state, attackerId, defenderId) {
  if (attackerId === defenderId) return { ok: false, reason: '不能对自己宣战。' };
  const a = state.factions[attackerId], b = state.factions[defenderId];
  if (!a || !b || a.eliminated || b.eliminated) return { ok: false, reason: '无效的交战对象。' };
  const rel = a.relations[defenderId];
  if (!rel.met) return { ok: false, reason: '尚未与对方建立联系，无法宣战。' };
  if (rel.status === 'war') return { ok: false, reason: '你们已经在交战。' };
  if (state.turn < (rel.truceUntil || 0)) return { ok: false, reason: `休战期尚未结束（第 ${rel.truceUntil} 回合后可再次宣战）。` };
  for (const [x, y] of [[attackerId, defenderId], [defenderId, attackerId]]) {
    const r = state.factions[x].relations[y];
    r.status = 'war';
    r.warStartTurn = state.turn;
    r.truceUntil = 0;
  }
  a.relations[defenderId].opinionMod = (a.relations[defenderId].opinionMod || 0) - 5;
  b.relations[attackerId].opinionMod = (b.relations[attackerId].opinionMod || 0) - 28;
  for (const fid of FACTION_LIST) {
    if (fid === attackerId || fid === defenderId) continue;
    const f = state.factions[fid];
    if (f.eliminated) continue;
    const r = f.relations[attackerId];
    if (r && r.met) r.opinionMod = (r.opinionMod || 0) - 6;
  }
  const human = state.humanFactionId;
  addEvent(state, {
    kind: attackerId === human ? 'warn' : 'danger', toast: attackerId === human || defenderId === human,
    text: attackerId === human
      ? `你对 ${b.name} 宣战了。`
      : defenderId === human
        ? `${a.name} 向你宣战了！`
        : `${a.name} 向 ${b.name} 宣战了。`,
  });
  return { ok: true };
}

export function makePeace(state, aId, bId) {
  const a = state.factions[aId], b = state.factions[bId];
  if (!a || !b) return { ok: false, reason: '无效对象。' };
  if (a.relations[bId].status !== 'war') return { ok: false, reason: '双方并未交战。' };
  for (const [x, y] of [[aId, bId], [bId, aId]]) {
    const r = state.factions[x].relations[y];
    r.status = 'peace';
    r.warStartTurn = null;
    r.truceUntil = state.turn + 3;
    r.opinionMod = Math.min(25, (r.opinionMod || 0) + 5);
  }
  const human = state.humanFactionId;
  addEvent(state, {
    kind: 'diplomacy', toast: aId === human || bId === human,
    text: `${a.name} 与 ${b.name} 达成和平，休战期至第 ${state.turn + 3} 回合。`,
  });
  return { ok: true };
}

export function getWarDuration(state, aId, bId) {
  const r = state.factions[aId]?.relations[bId];
  if (!r || r.status !== 'war') return 0;
  return Math.max(0, state.turn - (r.warStartTurn ?? state.turn));
}

export function aiWouldAcceptPeace(state, aiId, otherId) {
  const ai = state.factions[aiId], other = state.factions[otherId];
  if (!ai || !other) return false;
  const rel = ai.relations[otherId];
  if (!rel || rel.status !== 'war') return false;
  const turns = getWarDuration(state, aiId, otherId);
  if (turns < 5) return false;
  const ratio = getMilitaryPower(state, aiId) / Math.max(1, getMilitaryPower(state, otherId));
  if (ratio <= 0.85) return true;
  if (turns >= 8 && ratio <= 1.1) return true;
  if (turns >= 12) return true;
  return false;
}

export function proposePeace(state, fromId, toId) {
  const rel = state.factions[fromId]?.relations[toId];
  if (!rel || rel.status !== 'war') return { ok: false, reason: '双方并未交战。' };
  const responderId = toId;
  const responder = state.factions[responderId];
  if (responder && !responder.isHuman) {
    if (!aiWouldAcceptPeace(state, responderId, fromId)) {
      if (state.factions[fromId].isHuman) {
        addEvent(state, { kind: 'diplomacy', toast: true, text: `${FACTIONS[toId].name} 拒绝了议和。对方认为继续战争仍对自己有利。` });
      }
      return { ok: false, reason: '对方拒绝议和。' };
    }
  }
  return makePeace(state, fromId, toId);
}

// ---------------------------------------------------------------------------
// 胜负、评分、淘汰、回合结算
// ---------------------------------------------------------------------------

export function computeScore(state, factionId) {
  const f = state.factions[factionId];
  if (!f || f.eliminated) return 0;
  const cities = getFactionCities(state, factionId);
  let pop = 0, wonders = 0, districts = 0;
  for (const c of cities) {
    pop += c.pop;
    wonders += c.wonders.length;
    districts += getCompletedDistrictCount(state, c);
  }
  return cities.length * 8 + pop * 2 + f.techs.length * 5 + f.civics.length * 4 + wonders * 8 + districts * 2 + Math.floor(getMilitaryPower(state, factionId) / 10);
}

export function getScores(state) {
  return FACTION_LIST.map((fid) => ({ factionId: fid, score: computeScore(state, fid), eliminated: state.factions[fid].eliminated }))
    .sort((a, b) => b.score - a.score);
}

export function finishGame(state, winnerId, type) {
  if (state.over) return state.over;
  state.over = { winnerId: winnerId ?? null, type, turn: state.turn };
  let text = '';
  if (type === 'science') text = `${FACTIONS[winnerId].name} 的「星穹方舟」升空，赢得星穹胜利！`;
  else if (type === 'culture') text = `${FACTIONS[winnerId].name} 的「万邦庆典」开幕，赢得共鸣胜利！`;
  else if (type === 'domination') text = `${FACTIONS[winnerId].name} 统御了所有最初的首都，赢得统御胜利！`;
  else if (type === 'score') text = `纪年落幕：${FACTIONS[winnerId].name} 以最高分赢得纪年胜利！`;
  else if (type === 'elimination') text = `万境之旅止步于此：${FACTIONS[state.humanFactionId]?.name || '你的文明'} 已无力延续。`;
  if (text) addEvent(state, { kind: 'wonder', toast: false, text });
  return state.over;
}

export function checkVictoryConditions(state) {
  if (state.over) return state.over;
  for (const fid of FACTION_LIST) {
    const f = state.factions[fid];
    if (!f || f.eliminated) continue;
    const ownCap = state.capitalsOriginal[fid];
    if (ownCap === undefined) continue;
    const ownCity = getCity(state, ownCap);
    if (!ownCity || ownCity.factionId !== fid) continue;
    let qualifies = true;
    for (const oid of FACTION_LIST) {
      if (oid === fid) continue;
      const other = state.factions[oid];
      const cap = state.capitalsOriginal[oid];
      if (cap === undefined) {
        if (!other.eliminated) { qualifies = false; break; }
      } else {
        const capCity = getCity(state, cap);
        if (!capCity || capCity.factionId !== fid) { qualifies = false; break; }
      }
    }
    if (qualifies) {
      finishGame(state, fid, 'domination');
      return state.over;
    }
  }
  return null;
}

export function cleanupEliminations(state) {
  if (state.over) return true;
  let any = false;
  for (const fid of FACTION_LIST) {
    const f = state.factions[fid];
    if (!f || f.eliminated) continue;
    const cities = getFactionCities(state, fid);
    const hasSettler = state.units.some((u) => u.factionId === fid && u.type === 'settler');
    if (cities.length === 0 && !hasSettler) {
      f.eliminated = true;
      any = true;
      state.units = state.units.filter((u) => u.factionId !== fid);
      addEvent(state, {
        kind: 'danger', toast: true,
        text: fid === state.humanFactionId ? `${factionName(state, fid)}失去了最后一座城市与重建的希望。` : `${factionName(state, fid)} 已覆灭。`,
      });
      if (fid === state.humanFactionId) {
        finishGame(state, null, 'elimination');
        state.over.loserId = fid;
        return true;
      }
      // 被淘汰的文明不再拥有城市；其关系可由 UI 自行显示为已覆灭。
      for (const oid of FACTION_LIST) {
        if (oid === fid) continue;
        f.relations[oid].status = 'peace';
      }
    }
  }
  return any;
}

function resolveCityRound(state, city) {
  const f = state.factions[city.factionId];
  if (!f || f.eliminated) return;
  let info = getCityYields(state, city);
  const surplus = info.yields.food - 2 * city.pop;
  city.foodStored = Math.max(0, (city.foodStored || 0) + surplus);
  let grew = 0;
  let guard = 0;
  while (city.foodStored >= growthThreshold(city.pop) && guard++ < 20) {
    city.foodStored -= growthThreshold(city.pop);
    city.pop += 1;
    grew++;
  }
  if (grew > 0) {
    info = getCityYields(state, city);
    if (f.isHuman) addEvent(state, { kind: 'good', toast: false, text: `${city.name} 的人口增长到 ${city.pop}。`, tileKey: key(city.q, city.r) });
  }
  // 文化边界扩张：早期扩张较慢，为后来的城市留下可定居的土地。
  city.expansionProgress = (city.expansionProgress || 0) + 0.35 + info.yields.culture * 0.3;
  let exGuard = 0;
  while ((city.expansionProgress || 0) >= 14 + 6 * city.expansionCount && exGuard++ < 6) {
    const k = pickExpansionTile(state, city);
    if (!k) { city.expansionProgress = Math.min(city.expansionProgress, 13 + 6 * city.expansionCount); break; }
    const t = state.tiles[k];
    t.owner = f.id; t.cityId = city.id;
    city.tiles.push(k);
    city.expansionCount += 1;
    city.expansionProgress -= 14 + 6 * (city.expansionCount - 1);
    if (f.isHuman) addEvent(state, { kind: 'info', toast: false, text: `${city.name} 的边界自然扩展了。`, tileKey: k });
  }
  // 生产
  if (city.production) {
    const p = city.production;
    const eff = getEffectiveProduction(state, city, p.kind, p.id);
    p.progress = round2((p.progress || 0) + eff);
    if (p.progress >= p.cost - 1e-6) finishProduction(state, city);
  }
  if (!state.over) {
    const max = getCityMaxHp(state, city);
    if (city.hp < max) city.hp = Math.min(max, city.hp + 10);
  }
}

export function resolveRound(state) {
  if (state.over) return { over: state.over, turn: state.turn };
  for (const fid of FACTION_LIST) {
    if (!state.factions[fid].eliminated) evaluateBoosts(state, fid);
  }
  // 1. 派系级别的产出：金币、科技、文化
  for (const fid of FACTION_LIST) {
    const f = state.factions[fid];
    if (f.eliminated) continue;
    const y = getFactionYields(state, fid);
    f.gold = round2(f.gold + y.gold);
    f.faith = round2((f.faith || 0) + y.faith);
    advanceTrack(state, f, 'tech', y.science);
    if (state.over) return { over: state.over, turn: state.turn };
    advanceTrack(state, f, 'civic', y.culture);
    if (state.over) return { over: state.over, turn: state.turn };
  }
  // 2. 每个城市：成长、边界、生产、修复
  const cityIds = state.cities.map((c) => c.id);
  for (const cid of cityIds) {
    const city = getCity(state, cid);
    if (!city) continue;
    resolveCityRound(state, city);
    if (state.over) return { over: state.over, turn: state.turn };
  }
  // 3. 单位恢复与行动力重置
  for (const u of state.units.slice()) {
    if (u.hp < u.maxHp) {
      let heal = 4;
      const t = state.tiles[key(u.q, u.r)];
      if (t && t.owner === u.factionId) heal += 3;
      const c = getCityAt(state, key(u.q, u.r));
      if (c && c.factionId === u.factionId) heal += 4;
      if (u.fortified) heal += 4;
      u.hp = Math.min(u.maxHp, u.hp + heal);
    }
  }
  for (const u of state.units) u.movesLeft = UNITS[u.type].moves;
  for (const c of state.cities) c.attackUsed = false;
  for (const f of Object.values(state.factions)) { if (f && f.policies && f.policies.length > getPolicySlotCount(state, f.id)) f.policies = f.policies.slice(0, getPolicySlotCount(state, f.id)); }

  cleanupEliminations(state);
  if (state.over) return { over: state.over, turn: state.turn };
  checkVictoryConditions(state);
  if (state.over) return { over: state.over, turn: state.turn };

  state.turn += 1;
  if (state.turn > state.maxTurns) {
    const ranked = getScores(state);
    const top = ranked.find((x) => !x.eliminated) || ranked[0];
    state.turn = state.maxTurns;
    finishGame(state, top.factionId, 'score');
    return { over: state.over, turn: state.turn };
  }
  checkContacts(state);
  return { over: null, turn: state.turn };
}
