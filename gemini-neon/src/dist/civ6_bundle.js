// 席德·梅尔的文明 VI · 3D复刻版 v2 — 多回合路径行军 + 高清资源村庄标牌（20模块免跨域隔离包）
(function () {
  'use strict';
  const __modules = Object.create(null);
  const __cache = Object.create(null);
  function __require(id) {
    if (__cache[id]) return __cache[id].exports;
    if (!__modules[id]) throw new Error('Module not found: ' + id);
    const mod = { exports: {} };
    __cache[id] = mod;
    __modules[id](__require, mod.exports, mod);
    return mod.exports;
  }

  __modules['ai/aiController.js'] = function (__require, exports, module) {
// 《文明6》AI 文明与蛮族控制器 v2

const { hexDistance, getNeighbors, computeReachableTiles } = __require('core/hex.js');
const { TECH_LIST } = __require('data/techs.js');
const { CIVIC_LIST } = __require('data/civics.js');
const { GOVERNMENTS, POLICY_LIST } = __require('data/policies.js');
const { UNITS } = __require('data/entities.js');
const { PANTHEONS } = __require('data/worldSystems.js');
const { getValidPlacementTiles, calcCombatPreview } = __require('engine/rules.js');

class AIController {
  runCivTurn(state, civId) {
    const civ = state.civs[civId];
    if (!civ || !civ.alive) return;

    this._chooseTechAndCivic(state, civ);
    this._handlePantheonEnvoysAndGPs(state, civ);
    this._updatePolicies(state, civ);
    this._manageCities(state, civ);
    this._manageUnits(state, civ);
    this._manageDiplomacy(state, civ);
  }

  _handlePantheonEnvoysAndGPs(state, civ) {
    if (state.canChoosePantheon(civ.id)) {
      const avail = Object.keys(PANTHEONS).filter((k) => !state.claimedPantheons.includes(k));
      if (avail.length) state.choosePantheon(civ.id, avail[Math.floor(Math.random() * avail.length)]);
    }
    if (civ.availableEnvoys > 0) {
      const metCs = state.cityStates.filter((cs) => cs.metBy.includes(civ.id));
      if (metCs.length) {
        const pick = metCs[Math.floor(Math.random() * metCs.length)];
        state.sendEnvoy(civ.id, pick.id);
      }
    }
    for (const gpType of ['scientist', 'engineer', 'merchant', 'general']) {
      if (state.canRecruitGreatPerson(civ.id, gpType)) state.recruitGreatPerson(civ.id, gpType, false);
    }
  }

  _chooseTechAndCivic(state, civ) {
    if (!civ.currentTech) {
      const avail = TECH_LIST.filter((t) => !civ.researchedTechs.includes(t.id) && t.prereqs.every((p) => civ.researchedTechs.includes(p)));
      if (avail.length) {
        avail.sort((a, b) => a.cost - b.cost);
        civ.currentTech = avail[Math.floor(Math.random() * Math.min(3, avail.length))].id;
      }
    }
    if (!civ.currentCivic) {
      const avail = CIVIC_LIST.filter((c) => !civ.researchedCivics.includes(c.id) && c.prereqs.every((p) => civ.researchedCivics.includes(p)));
      if (avail.length) { avail.sort((a, b) => a.cost - b.cost); civ.currentCivic = avail[0].id; }
    }
  }

  _updatePolicies(state, civ) {
    if (!civ.canChangePoliciesFree) return;
    const unlockedGovs = Object.values(GOVERNMENTS).filter((g) => !g.civicReq || state.civHasCivic(civ.id, g.civicReq));
    unlockedGovs.sort((a, b) => (b.slots.military + b.slots.economic + b.slots.diplomatic + b.slots.wildcard) - (a.slots.military + a.slots.economic + a.slots.diplomatic + a.slots.wildcard));
    const bestGov = unlockedGovs[0]?.id || 'chiefdom';
    civ.government = bestGov;
    const slots = state.getGovSlotCounts(civ.id);
    const unlocked = POLICY_LIST.filter((p) => !p.civicReq || state.civHasCivic(civ.id, p.civicReq));
    const chosen = [];
    const pickFor = (type, count) => {
      const pool = unlocked.filter((p) => (type === 'wildcard' ? true : p.type === type) && !chosen.includes(p.id));
      for (let i = 0; i < Math.min(count, pool.length); i++) chosen.push(pool[i].id);
    };
    pickFor('military', slots.military); pickFor('economic', slots.economic);
    pickFor('diplomatic', slots.diplomatic); pickFor('wildcard', slots.wildcard);
    state.setGovernmentAndPolicies(civ.id, bestGov, chosen);
  }

  _manageCities(state, civ) {
    const myCities = state.cities.filter((c) => c.civId === civ.id);
    const myUnits = state.units.filter((u) => u.civId === civ.id);
    const combatCount = myUnits.filter((u) => !u.isCivilian).length;
    const builderCount = myUnits.filter((u) => u.type === 'builder').length;
    const settlerCount = myUnits.filter((u) => u.type === 'settler').length;

    for (const city of myCities) {
      if (city.wallHp > 0 && !city.hasAttacked) {
        const enemy = state.units.find((u) => !u.isCivilian && u.civId !== civ.id && state.areAtWar(civ.id, u.civId) && hexDistance(city.col, city.row, u.col, u.row) <= 2);
        if (enemy) state.cityRangedAttack(city.id, enemy.col, enemy.row);
      }
      if (city.production) continue;
      const avail = state.getAvailableProduction(city);

      // 优先太空竞赛项目
      if (avail.projects.length > 0) {
        state.setCityProduction(city.id, 'project', avail.projects[0].id);
        continue;
      }

      const findUnit = (ids) => avail.units.find((u) => ids.includes(u.id) && !u.disabledReason);
      if (combatCount < myCities.length * 2 + 1) {
        const mil = findUnit(['tank', 'infantry', 'artillery', 'line_infantry', 'field_cannon', 'musketman', 'knight', 'crossbowman', 'man_at_arms', 'samurai', 'legion', 'swordsman', 'horseman', 'archer', 'warrior', 'slinger']);
        if (mil) { state.setCityProduction(city.id, 'unit', mil.id); continue; }
      }
      if (myCities.length < 4 && settlerCount === 0 && city.pop >= 2) {
        const set = findUnit(['settler']);
        if (set) { state.setCityProduction(city.id, 'unit', set.id); continue; }
      }
      if (builderCount < myCities.length) {
        const bld = findUnit(['builder']);
        if (bld) { state.setCityProduction(city.id, 'unit', bld.id); continue; }
      }

      const validDist = avail.districts.filter((d) => !d.disabledReason);
      if (validDist.length > 0 && Math.random() < 0.6) {
        const pickD = validDist.find((d) => d.id === 'spaceport' || d.id === 'campus') || validDist[0];
        const spots = getValidPlacementTiles(state, city, 'district', pickD.id);
        if (spots.length > 0) {
          spots.sort((a, b) => (b.adj?.amount || 0) - (a.adj?.amount || 0));
          state.setCityProduction(city.id, 'district', pickD.id, spots[0].col, spots[0].row);
          continue;
        }
      }

      const validB = avail.buildings.filter((b) => !b.disabledReason);
      if (validB.length > 0) {
        state.setCityProduction(city.id, 'building', validB[Math.floor(Math.random() * validB.length)].id);
        continue;
      }

      const anyMil = avail.units.filter((u) => !u.disabledReason && !UNITS[u.id].isCivilian);
      if (anyMil.length > 0) {
        anyMil.sort((a, b) => (UNITS[b.id].cs || 0) - (UNITS[a.id].cs || 0));
        state.setCityProduction(city.id, 'unit', anyMil[0].id);
      }
    }
  }

  _manageUnits(state, civ) {
    for (const unit of state.units.filter((u) => u.civId === civ.id).slice()) {
      if (!state.getUnitById(unit.id)) continue;
      if (unit.type === 'settler') this._aiSettler(state, unit);
      else if (unit.type === 'builder') this._aiBuilder(state, unit);
      else if (unit.type === 'trader') {
        const origin = state.getCityAt(unit.col, unit.row);
        const dest = state.cities.find((c) => c.id !== origin?.id && !state.areAtWar(civ.id, c.civId));
        if (origin && dest) state.establishTradeRoute(unit.id, dest.id);
      } else if (!unit.isCivilian) this._aiCombatUnit(state, unit);
    }
  }

  _aiSettler(state, unit) {
    const here = state.canSettleAt(unit.col, unit.row);
    if (here.ok && (here.water.type === 'fresh' || state.cities.filter((c) => c.civId === unit.civId).length === 0)) {
      state.foundCity(unit.id); return;
    }
    const { reachable } = computeReachableTiles(state, unit);
    let best = null, bestScore = -999;
    for (const key of reachable.keys()) {
      const [c, r] = key.split(',').map(Number);
      const chk = state.canSettleAt(c, r);
      if (!chk.ok) continue;
      const t = state.getTile(c, r);
      const sc = chk.water.housing * 4 + (t.terrain === 'grassland' || t.terrain === 'plains' ? 4 : 0) + (t.elevation === 'hills' ? 2 : 0);
      if (sc > bestScore) { bestScore = sc; best = { c, r }; }
    }
    if (best) { state.moveUnitTo(unit.id, best.c, best.r); if (state.canSettleAt(unit.col, unit.row).ok) state.foundCity(unit.id); }
    else if (here.ok) state.foundCity(unit.id);
    else this._stepTowardRandom(state, unit);
  }

  _aiBuilder(state, unit) {
    const acts = state.getBuilderActions(unit).filter((a) => a.id.startsWith('imp:'));
    if (acts.length > 0) { state.executeBuilderAction(unit.id, acts[0].id); return; }
    const target = state.tiles
      .filter((t) => t.ownerCivId === unit.civId && !t.improvement && !t.district && !t.wonder && t.elevation !== 'mountain' && t.terrain !== 'ocean' && t.terrain !== 'coast' && !state.getCityAt(t.col, t.row))
      .sort((a, b) => hexDistance(unit.col, unit.row, a.col, a.row) - hexDistance(unit.col, unit.row, b.col, b.row))[0];
    if (target) this._stepToward(state, unit, target.col, target.row);
  }

  _aiCombatUnit(state, unit) {
    if (state.canUnitPromote(unit)) { state.promoteUnit(unit.id, 'battlecry'); return; }
    if (unit.hp < 35) { unit.fortifyTurns = Math.min(2, unit.fortifyTurns + 1); return; }
    const def = UNITS[unit.type];
    const isRanged = Boolean(def.rcs && def.range >= 1);
    const atkRange = isRanged ? def.range : 1;
    const enemies = state.units.filter((u) => !u.isCivilian && u.civId !== unit.civId && state.areAtWar(unit.civId, u.civId));
    const enemyCities = state.cities.filter((c) => c.civId !== unit.civId && state.areAtWar(unit.civId, c.civId));

    const tryAttack = () => {
      const inRange = enemies.filter((e) => hexDistance(unit.col, unit.row, e.col, e.row) <= atkRange).sort((a, b) => a.hp - b.hp);
      if (inRange.length > 0) {
        const prev = calcCombatPreview(state, unit, inRange[0].col, inRange[0].row, isRanged);
        if (prev && (isRanged || prev.atkCs >= prev.defCs - 10)) { state.attackWithUnit(unit.id, inRange[0].col, inRange[0].row); return true; }
      }
      const inCity = enemyCities.find((c) => hexDistance(unit.col, unit.row, c.col, c.row) <= atkRange);
      if (inCity && (!isRanged || def.unitClass === 'siege' || inCity.wallHp === 0)) { state.attackWithUnit(unit.id, inCity.col, inCity.row); return true; }
      return false;
    };
    if (tryAttack()) return;

    let target = unit.type === 'scout'
      ? state.tiles.filter((t) => t.goodyHut).sort((a, b) => hexDistance(unit.col, unit.row, a.col, a.row) - hexDistance(unit.col, unit.row, b.col, b.row))[0]
      : null;
    if (!target) {
      target = enemies.filter((e) => hexDistance(unit.col, unit.row, e.col, e.row) <= 10).sort((a, b) => hexDistance(unit.col, unit.row, a.col, a.row) - hexDistance(unit.col, unit.row, b.col, b.row))[0]
        || enemyCities.sort((a, b) => hexDistance(unit.col, unit.row, a.col, a.row) - hexDistance(unit.col, unit.row, b.col, b.row))[0];
    }
    if (target) { this._stepToward(state, unit, target.col, target.row); if (unit.mp > 0 && !unit.hasAttacked) tryAttack(); }
    else this._stepTowardRandom(state, unit);
  }

  _manageDiplomacy(state, civ) {
    if (state.turn < 18) return;
    for (const other of state.civs) {
      if (other.id === civ.id || !other.alive) continue;
      const d = state.getDiplo(civ.id, other.id);
      if (!d.met) continue;
      const myP = state.units.filter((u) => u.civId === civ.id && !u.isCivilian).length;
      const othP = state.units.filter((u) => u.civId === other.id && !u.isCivilian).length;
      if (d.atWar) {
        if (d.peaceCooldown <= 0 && myP + 2 < othP && Math.random() < 0.25) state.makePeace(civ.id, other.id);
      } else if (d.score < -25 && Math.random() < 0.04 && myP >= othP + 2) {
        state.declareWar(civ.id, other.id);
      }
    }
  }

  runBarbariansTurn(state) {
    for (const camp of state.barbCamps) {
      camp.spawnTimer -= 1;
      if (camp.spawnTimer <= 0) {
        camp.spawnTimer = camp.alerted ? 3 : 8;
        if (state.units.filter((u) => u.civId === -1).length < 14) {
          const spot = [state.getTile(camp.col, camp.row), ...getNeighbors(camp.col, camp.row, state.mapWidth, state.mapHeight).map((n) => state.getTile(n.col, n.row))]
            .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain' && !state.getCombatUnitAt(t.col, t.row));
          if (spot) {
            const ut = state.turn > 55 ? 'man_at_arms' : state.turn > 30 ? (Math.random() < 0.4 ? 'archer' : 'swordsman') : (Math.random() < 0.35 ? 'slinger' : 'warrior');
            state.spawnUnit(-1, ut, spot.col, spot.row);
            if (camp.alerted) camp.alerted = false;
          }
        }
      }
    }
    for (const unit of state.units.filter((u) => u.civId === -1).slice()) {
      if (!state.getUnitById(unit.id)) continue;
      if (unit.type === 'scout') {
        const nearCity = state.cities.find((c) => hexDistance(unit.col, unit.row, c.col, c.row) <= 4);
        if (nearCity && !unit.spottedCity) { unit.spottedCity = { col: nearCity.col, row: nearCity.row }; state.addFloatingText(unit.col, unit.row, '❗ 蛮族发现城市!', '#ef4444'); }
        if (unit.spottedCity && unit.homeCamp) {
          if (hexDistance(unit.col, unit.row, unit.homeCamp.col, unit.homeCamp.row) <= 1) {
            const camp = state.barbCamps.find((c) => c.col === unit.homeCamp.col && c.row === unit.homeCamp.row);
            if (camp) { camp.alerted = true; camp.spawnTimer = 1; }
            unit.spottedCity = null;
          } else this._stepToward(state, unit, unit.homeCamp.col, unit.homeCamp.row);
          continue;
        }
      }
      const def = UNITS[unit.type], isRanged = Boolean(def.rcs && def.range >= 1), range = isRanged ? def.range : 1;
      const targets = state.units.filter((u) => u.civId >= 0 && !u.isCivilian);
      const inRange = targets.find((t) => hexDistance(unit.col, unit.row, t.col, t.row) <= range);
      if (inRange) { state.attackWithUnit(unit.id, inRange.col, inRange.row); continue; }
      const nearest = targets.filter((t) => hexDistance(unit.col, unit.row, t.col, t.row) <= 6).sort((a, b) => hexDistance(unit.col, unit.row, a.col, a.row) - hexDistance(unit.col, unit.row, b.col, b.row))[0];
      if (nearest) this._stepToward(state, unit, nearest.col, nearest.row);
      else this._stepTowardRandom(state, unit);
    }
  }

  _stepToward(state, unit, tc, tr) {
    const { reachable } = computeReachableTiles(state, unit);
    let best = null, bestDist = hexDistance(unit.col, unit.row, tc, tr);
    for (const key of reachable.keys()) {
      const [c, r] = key.split(',').map(Number);
      const d = hexDistance(c, r, tc, tr);
      if (d < bestDist) { bestDist = d; best = { c, r }; }
    }
    if (best) state.moveUnitTo(unit.id, best.c, best.r);
  }

  _stepTowardRandom(state, unit) {
    const keys = Array.from(computeReachableTiles(state, unit).reachable.keys());
    if (!keys.length) return;
    const pick = keys[Math.floor(Math.random() * keys.length)].split(',').map(Number);
    state.moveUnitTo(unit.id, pick[0], pick[1]);
  }
}

exports.AIController = AIController;

  };

  __modules['core/audio.js'] = function (__require, exports, module) {
// 程序化音效合成器 (Web Audio API，零外部音频依赖)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, dur, type = 'sine', vol = 0.08, delay = 0, endFreq = null) {
    let ctx = null;
    try { ctx = this._ensureCtx(); } catch (_) { return; }
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click() {
    this._tone(520, 0.05, 'triangle', 0.05, 0, 380);
  }

  move() {
    this._tone(160, 0.07, 'sine', 0.06, 0, 110);
    this._tone(210, 0.06, 'triangle', 0.04, 0.06, 140);
  }

  combat(isRanged = false) {
    if (isRanged) {
      this._tone(880, 0.14, 'sawtooth', 0.05, 0, 260);
      this._tone(190, 0.12, 'triangle', 0.07, 0.11, 90);
    } else {
      this._tone(340, 0.11, 'sawtooth', 0.08, 0, 120);
      this._tone(620, 0.09, 'square', 0.05, 0.04, 280);
      this._tone(120, 0.16, 'triangle', 0.09, 0.08, 55);
    }
  }

  foundCity() {
    this._tone(261.6, 0.18, 'triangle', 0.09, 0);
    this._tone(329.6, 0.18, 'triangle', 0.09, 0.12);
    this._tone(392.0, 0.25, 'triangle', 0.10, 0.24);
    this._tone(523.3, 0.45, 'sine', 0.11, 0.36);
  }

  eureka() {
    this._tone(523.3, 0.15, 'sine', 0.07, 0);
    this._tone(659.3, 0.15, 'sine', 0.07, 0.09);
    this._tone(784.0, 0.22, 'sine', 0.08, 0.18);
    this._tone(1046.5, 0.35, 'triangle', 0.08, 0.27);
  }

  endTurn() {
    this._tone(310, 0.12, 'sine', 0.06, 0, 240);
    this._tone(440, 0.18, 'triangle', 0.06, 0.09, 520);
  }

  warHorn() {
    this._tone(146.8, 0.45, 'sawtooth', 0.09, 0, 138);
    this._tone(220.0, 0.55, 'sawtooth', 0.07, 0.18, 196);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}

const sound = new SoundEngine();

exports.sound = sound;

  };

  __modules['core/hex.js'] = function (__require, exports, module) {
// 六边形地图核心数学库 (Pointy-Top Odd-R Offset <-> Axial/Cube)
// 支持：邻居、距离、环形、六边形边河流方向、视野射线、文明6规则A*寻路与控制区(ZoC)

const SQRT3 = Math.sqrt(3);

// Axial 6方向 (顺时针：0=东, 1=东南, 2=西南, 3=西, 4=西北, 5=东北)
// 注意：屏幕坐标 y 向下
const AXIAL_DIRS = [
  { dq: 1, dr: 0 },   // 0: E
  { dq: 0, dr: 1 },   // 1: SE
  { dq: -1, dr: 1 },  // 2: SW
  { dq: -1, dr: 0 },  // 3: W
  { dq: 0, dr: -1 },  // 4: NW
  { dq: 1, dr: -1 },  // 5: NE
];

function offsetToAxial(col, row) {
  const q = col - ((row - (row & 1)) >> 1);
  const r = row;
  return { q, r };
}

function axialToOffset(q, r) {
  const col = q + ((r - (r & 1)) >> 1);
  const row = r;
  return { col, row };
}

function hexKey(col, row) {
  return `${col},${row}`;
}

function hexDistance(c1, r1, c2, r2) {
  const a = offsetToAxial(c1, r1);
  const b = offsetToAxial(c2, r2);
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = (-a.q - a.r) - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
}

function getNeighbors(col, row, width, height) {
  const { q, r } = offsetToAxial(col, row);
  const out = [];
  for (let dir = 0; dir < 6; dir++) {
    const nq = q + AXIAL_DIRS[dir].dq;
    const nr = r + AXIAL_DIRS[dir].dr;
    const off = axialToOffset(nq, nr);
    if (off.col >= 0 && off.col < width && off.row >= 0 && off.row < height) {
      out.push({ col: off.col, row: off.row, dir });
    }
  }
  return out;
}

function getDirectionBetween(c1, r1, c2, r2) {
  const a = offsetToAxial(c1, r1);
  const b = offsetToAxial(c2, r2);
  const dq = b.q - a.q;
  const dr = b.r - a.r;
  for (let i = 0; i < 6; i++) {
    if (AXIAL_DIRS[i].dq === dq && AXIAL_DIRS[i].dr === dr) return i;
  }
  return -1;
}

function oppositeDir(dir) {
  return (dir + 3) % 6;
}

function getHexesInRange(col, row, radius, width, height) {
  const center = offsetToAxial(col, row);
  const results = [];
  for (let dq = -radius; dq <= radius; dq++) {
    const rMin = Math.max(-radius, -dq - radius);
    const rMax = Math.min(radius, -dq + radius);
    for (let dr = rMin; dr <= rMax; dr++) {
      const off = axialToOffset(center.q + dq, center.r + dr);
      if (off.col >= 0 && off.col < width && off.row >= 0 && off.row < height) {
        const dist = Math.max(Math.abs(dq), Math.abs(dr), Math.abs(-dq - dr));
        results.push({ col: off.col, row: off.row, dist });
      }
    }
  }
  return results;
}

// Pointy-Top 六边形像素坐标转换
function hexToPixel(col, row, size) {
  const x = size * SQRT3 * (col + 0.5 * (row & 1));
  const y = size * 1.5 * row;
  return { x, y };
}

function pixelToHex(px, py, size) {
  const qf = (SQRT3 / 3 * px - 1 / 3 * py) / size;
  const rf = (2 / 3 * py) / size;
  const sf = -qf - rf;

  let rq = Math.round(qf);
  let rr = Math.round(rf);
  let rs = Math.round(sf);

  const qDiff = Math.abs(rq - qf);
  const rDiff = Math.abs(rr - rf);
  const sDiff = Math.abs(rs - sf);

  if (qDiff > rDiff && qDiff > sDiff) rq = -rr - rs;
  else if (rDiff > sDiff) rr = -rq - rs;

  return axialToOffset(rq, rr);
}

// 获取 Pointy-Top 六边形的6个顶点 (角度 -30°, 30°, 90°, 150°, 210°, 270°)
// 边 dir 对应顶点 [dir, (dir+1)%6]:
// dir=0(E): 顶点0(-30°) -> 顶点1(30°)
// dir=1(SE): 顶点1(30°) -> 顶点2(90°)
// dir=2(SW): 顶点2(90°) -> 顶点3(150°)
// dir=3(W): 顶点3(150°) -> 顶点4(210°)
// dir=4(NW): 顶点4(210°) -> 顶点5(270°)
// dir=5(NE): 顶点5(270°) -> 顶点0(-30°)
function getHexCorners(cx, cy, size) {
  const corners = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({
      x: cx + size * Math.cos(angle),
      y: cy + size * Math.sin(angle),
    });
  }
  return corners;
}

// 视野直线采样：判断从 (c1,r1) 到 (c2,r2) 是否被山脉/丘陵/森林阻挡
function hasLineOfSight(state, c1, r1, c2, r2, viewerOnHill = false) {
  const dist = hexDistance(c1, r1, c2, r2);
  if (dist <= 1) return true;
  const a = offsetToAxial(c1, r1);
  const b = offsetToAxial(c2, r2);
  const steps = dist;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const qf = a.q + (b.q - a.q) * t + 1e-6;
    const rf = a.r + (b.r - a.r) * t + 1e-6;
    const sf = -qf - rf;
    let rq = Math.round(qf), rr = Math.round(rf), rs = Math.round(sf);
    const qd = Math.abs(rq - qf), rd = Math.abs(rr - rf), sd = Math.abs(rs - sf);
    if (qd > rd && qd > sd) rq = -rr - rs;
    else if (rd > sd) rr = -rq - rs;
    const off = axialToOffset(rq, rr);
    const tile = state.getTile(off.col, off.row);
    if (!tile) return false;
    if (tile.elevation === 'mountain') return false;
    if (!viewerOnHill && (tile.elevation === 'hills' || tile.feature === 'woods' || tile.feature === 'rainforest')) {
      return false;
    }
  }
  return true;
}

// 计算单步移动力消耗 (文明6精确规则)
function getStepMoveCost(state, unit, fromTile, toTile, remainingMp) {
  if (!toTile) return Infinity;
  if (toTile.elevation === 'mountain') return Infinity;

  const isNaval = unit.isNaval || false;
  const canEmbark = state.civHasTech(unit.civId, 'shipbuilding');

  if (toTile.terrain === 'ocean') {
    if (!isNaval && !state.civHasTech(unit.civId, 'cartography')) return Infinity;
  }
  if (toTile.terrain === 'coast' || toTile.terrain === 'ocean') {
    if (!isNaval && !canEmbark) return Infinity;
  } else if (isNaval) {
    // 海军不能上陆地（除非进入友方沿岸城市）
    const city = state.getCityAt(toTile.col, toTile.row);
    if (!city || city.civId !== unit.civId) return Infinity;
  }

  // 不能进入非交战文明领土(除非开放边界)
  if (toTile.ownerCivId !== null && toTile.ownerCivId !== unit.civId && unit.civId !== -1) {
    const atWar = state.areAtWar(unit.civId, toTile.ownerCivId);
    const openBorders = state.hasOpenBorders(unit.civId, toTile.ownerCivId);
    if (!atWar && !openBorders) return Infinity;
  }

  // 检查道路
  const hasRoad = fromTile.road && toTile.road;
  const dir = getDirectionBetween(fromTile.col, fromTile.row, toTile.col, toTile.row);
  const crossesRiver = dir >= 0 && fromTile.rivers && fromTile.rivers[dir];

  let cost = 1;
  if (hasRoad) {
    cost = 0.75;
  } else {
    if (toTile.elevation === 'hills') cost += 1;
    if (toTile.feature === 'woods' || toTile.feature === 'rainforest' || toTile.feature === 'marsh') {
      cost += 1;
    }
  }

  // 文明6跨河规则：无桥梁道路时跨河消耗所有剩余移动力
  if (crossesRiver && !hasRoad) {
    return Math.max(cost, remainingMp > 0 ? remainingMp : 1);
  }
  return cost;
}

// 检查该格是否受敌方战斗单位的控制区 (Zone of Control) 影响
function isInEnemyZoC(state, unit, col, row) {
  if (unit.unitClass === 'light_cav' || unit.unitClass === 'heavy_cav' || unit.unitClass === 'recon') {
    return false; // 骑兵与侦察单位在文明6中无视控制区
  }
  const neighbors = getNeighbors(col, row, state.mapWidth, state.mapHeight);
  for (const n of neighbors) {
    const enemy = state.getCombatUnitAt(n.col, n.row);
    if (enemy && enemy.civId !== unit.civId && state.areAtWar(unit.civId, enemy.civId)) {
      if (enemy.unitClass !== 'ranged' && enemy.unitClass !== 'siege') {
        return true;
      }
    }
  }
  return false;
}

// 计算本回合可达地块（Dijkstra）以及到目标的最短路径
function computeReachableTiles(state, unit) {
  const startKey = hexKey(unit.col, unit.row);
  const bestMpLeft = new Map();
  const cameFrom = new Map();
  bestMpLeft.set(startKey, unit.mp);

  const queue = [{ col: unit.col, row: unit.row, mp: unit.mp, inZoc: isInEnemyZoC(state, unit, unit.col, unit.row) }];

  while (queue.length > 0) {
    queue.sort((a, b) => b.mp - a.mp);
    const cur = queue.shift();
    if (cur.mp <= 0) continue;

    const fromTile = state.getTile(cur.col, cur.row);
    const neighbors = getNeighbors(cur.col, cur.row, state.mapWidth, state.mapHeight);

    for (const n of neighbors) {
      const toTile = state.getTile(n.col, n.row);
      if (!toTile) continue;

      // 不能停在敌方城市或敌方单位格(攻击另算)
      const enemyCity = state.getCityAt(n.col, n.row);
      if (enemyCity && enemyCity.civId !== unit.civId) continue;
      const otherCombat = state.getCombatUnitAt(n.col, n.row);
      const otherCiv = state.getCivilianUnitAt(n.col, n.row);

      // 检查是否被敌方阻挡，以及是否被友方同层单位占用（友方同层可穿越，但不可停留）
      let blockedEnd = false;
      if (unit.isCivilian) {
        if (otherCombat && otherCombat.civId !== unit.civId) continue;
        if (otherCiv && otherCiv.id !== unit.id) {
          if (otherCiv.civId !== unit.civId) continue;
          blockedEnd = true;
        }
      } else {
        if (otherCombat && otherCombat.id !== unit.id) {
          if (otherCombat.civId !== unit.civId) continue;
          blockedEnd = true;
        }
        if (otherCiv && otherCiv.civId !== unit.civId && !state.areAtWar(unit.civId, otherCiv.civId)) continue;
      }

      const stepCost = getStepMoveCost(state, unit, fromTile, toTile, cur.mp);
      if (!Number.isFinite(stepCost)) continue;

      let nextMp;
      if (cur.mp >= stepCost) {
        nextMp = Math.round((cur.mp - stepCost) * 100) / 100;
      } else if (cur.col === unit.col && cur.row === unit.row && cur.mp >= unit.maxMp - 0.01) {
        nextMp = 0;
      } else {
        continue;
      }

      const nextInZoc = isInEnemyZoC(state, unit, n.col, n.row);
      if (cur.inZoc && nextInZoc) nextMp = 0;

      // 如果该格被友方同层占用且剩余移动力为 0，则无法穿越停留
      if (blockedEnd && nextMp <= 0) continue;

      const nk = hexKey(n.col, n.row);
      if (!bestMpLeft.has(nk) || nextMp > bestMpLeft.get(nk)) {
        bestMpLeft.set(nk, nextMp);
        cameFrom.set(nk, { col: cur.col, row: cur.row });
        if (nextMp > 0) {
          queue.push({ col: n.col, row: n.row, mp: nextMp, inZoc: nextInZoc });
        }
      }
    }
  }

  // 过滤掉起点以及被友方同层单位占用的格子，确保 reachable 全部为合法可停靠格
  bestMpLeft.delete(startKey);
  for (const key of Array.from(bestMpLeft.keys())) {
    const [c, r] = key.split(',').map(Number);
    const sameLayer = unit.isCivilian ? state.getCivilianUnitAt(c, r) : state.getCombatUnitAt(c, r);
    if (sameLayer && sameLayer.id !== unit.id) bestMpLeft.delete(key);
  }
  return { reachable: bestMpLeft, cameFrom };
}

// A* 长距离寻路（支持多回合队列行军与「返回主城休整」）
function findPathToHex(state, unit, targetCol, targetRow, maxNodes = 900) {
  const startKey = hexKey(unit.col, unit.row);
  const goalKey = hexKey(targetCol, targetRow);
  if (startKey === goalKey) return [];

  const targetTile = state.getTile(targetCol, targetRow);
  if (!targetTile || targetTile.elevation === 'mountain') return null;
  const targetEnemyCity = state.getCityAt(targetCol, targetRow);
  if (targetEnemyCity && targetEnemyCity.civId !== unit.civId) return null;

  const open = [{ col: unit.col, row: unit.row, g: 0, f: hexDistance(unit.col, unit.row, targetCol, targetRow) }];
  const gScore = new Map([[startKey, 0]]);
  const cameFrom = new Map();
  let expanded = 0;

  while (open.length > 0 && expanded++ < maxNodes) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const ck = hexKey(cur.col, cur.row);
    if (ck === goalKey) return reconstructPath(cameFrom, targetCol, targetRow);

    const fromTile = state.getTile(cur.col, cur.row);
    for (const n of getNeighbors(cur.col, cur.row, state.mapWidth, state.mapHeight)) {
      const toTile = state.getTile(n.col, n.row);
      if (!toTile) continue;
      const enemyCity = state.getCityAt(n.col, n.row);
      if (enemyCity && enemyCity.civId !== unit.civId) continue;

      // 规避可见敌方军事单位（避免寻路直撞敌人）
      const vis = unit.civId >= 0 ? state.civs[unit.civId]?.explored[n.row * state.mapWidth + n.col] : 2;
      if (vis === 2) {
        const enemyUnit = state.getCombatUnitAt(n.col, n.row);
        if (enemyUnit && enemyUnit.civId !== unit.civId) continue;
      }

      const step = getStepMoveCost(state, unit, fromTile, toTile, unit.maxMp);
      if (!Number.isFinite(step)) continue;
      const ng = cur.g + Math.min(step, unit.maxMp);
      const nk = hexKey(n.col, n.row);
      if (!gScore.has(nk) || ng < gScore.get(nk)) {
        gScore.set(nk, ng);
        cameFrom.set(nk, { col: cur.col, row: cur.row });
        open.push({ col: n.col, row: n.row, g: ng, f: ng + hexDistance(n.col, n.row, targetCol, targetRow) });
      }
    }
  }
  return null;
}

// 精确推算多回合路径所需回合数与每回合落脚点
function estimatePathTurns(state, unit, path) {
  if (!path || path.length < 2) return { turns: 0, turnStops: [] };
  let mp = unit.mp;
  let turns = mp > 0 ? 1 : 2;
  if (mp <= 0) mp = unit.maxMp;
  const turnStops = [];

  for (let i = 0; i < path.length - 1; i++) {
    const fromTile = state.getTile(path[i].col, path[i].row);
    const toTile = state.getTile(path[i + 1].col, path[i + 1].row);
    const stepCost = getStepMoveCost(state, unit, fromTile, toTile, mp);
    if (!Number.isFinite(stepCost)) break;

    if (mp >= stepCost) {
      mp = Math.round((mp - stepCost) * 100) / 100;
    } else if (mp >= unit.maxMp - 0.01) {
      mp = 0;
    } else {
      // 当前回合剩余移动力不够跨过此地形 -> 在 path[i] 停步，下回合满移动力继续
      turnStops.push({ col: path[i].col, row: path[i].row, turn: turns });
      turns += 1;
      mp = unit.maxMp;
      const freshCost = getStepMoveCost(state, unit, fromTile, toTile, mp);
      mp = mp >= freshCost ? Math.round((mp - freshCost) * 100) / 100 : 0;
    }

    if (mp <= 0 && i < path.length - 2) {
      turnStops.push({ col: path[i + 1].col, row: path[i + 1].row, turn: turns });
      turns += 1;
      mp = unit.maxMp;
    }
  }
  return { turns, turnStops };
}

function reconstructPath(cameFrom, targetCol, targetRow) {
  const path = [];
  let cur = { col: targetCol, row: targetRow };
  let guard = 0;
  while (cur && guard++ < 120) {
    path.push(cur);
    const prev = cameFrom.get(hexKey(cur.col, cur.row));
    if (!prev) break;
    cur = prev;
  }
  path.reverse();
  return path;
}

exports.SQRT3 = SQRT3;
exports.AXIAL_DIRS = AXIAL_DIRS;
exports.offsetToAxial = offsetToAxial;
exports.axialToOffset = axialToOffset;
exports.hexKey = hexKey;
exports.hexDistance = hexDistance;
exports.getNeighbors = getNeighbors;
exports.getDirectionBetween = getDirectionBetween;
exports.oppositeDir = oppositeDir;
exports.getHexesInRange = getHexesInRange;
exports.hexToPixel = hexToPixel;
exports.pixelToHex = pixelToHex;
exports.getHexCorners = getHexCorners;
exports.hasLineOfSight = hasLineOfSight;
exports.getStepMoveCost = getStepMoveCost;
exports.isInEnemyZoC = isInEnemyZoC;
exports.computeReachableTiles = computeReachableTiles;
exports.findPathToHex = findPathToHex;
exports.estimatePathTurns = estimatePathTurns;
exports.reconstructPath = reconstructPath;

  };

  __modules['data/civics.js'] = function (__require, exports, module) {
// 《文明6》6大时代 22项市政与鼓舞(Inspiration)

const CIVICS = {
  code_of_laws: {
    id: 'code_of_laws', name: '法典', era: 'ancient', col: 0, row: 1, cost: 20,
    prereqs: [], unlocks: ['酋邦', '纪律', '测量', '城市规划', '君主崇拜'], inspDesc: '基础市政',
  },
  craftsmanship: {
    id: 'craftsmanship', name: '技艺', era: 'ancient', col: 1, row: 0, cost: 40,
    prereqs: ['code_of_laws'], unlocks: ['斯巴达教育', '伊尔库姆'], inspDesc: '改良 3 个地块', inspId: 'improve_3_tiles',
  },
  foreign_trade: {
    id: 'foreign_trade', name: '对外贸易', era: 'ancient', col: 1, row: 2, cost: 40,
    prereqs: ['code_of_laws'], unlocks: ['商人', '商队旅馆'], inspDesc: '探索 25 个地块', inspId: 'explore_25_tiles',
  },
  military_tradition: {
    id: 'military_tradition', name: '军事传统', era: 'ancient', col: 2, row: 0, cost: 50,
    prereqs: ['craftsmanship'], unlocks: ['启用夹击与支援', '演习'], inspDesc: '清除 1 座蛮族营地', inspId: 'clear_barb_camp',
  },
  state_workforce: {
    id: 'state_workforce', name: '国家劳动力', era: 'ancient', col: 2, row: 1, cost: 70,
    prereqs: ['craftsmanship'], unlocks: ['徭役', '征兵'], inspDesc: '建成任意专业区域', inspId: 'build_any_district',
  },
  early_empire: {
    id: 'early_empire', name: '早期帝国', era: 'ancient', col: 2, row: 2, cost: 70,
    prereqs: ['foreign_trade'], unlocks: ['殖民(+50%开拓者)', '开放边界'], inspDesc: '全国人口达 6', inspId: 'pop_6',
  },
  mysticism: {
    id: 'mysticism', name: '神秘主义', era: 'ancient', col: 2, row: 3, cost: 55,
    prereqs: ['foreign_trade'], unlocks: ['启示', '+1 城邦使者'], inspDesc: '建立圣地或获得25信仰', inspId: 'faith_25',
  },

  // === 古典时代 ===
  games_recreation: {
    id: 'games_recreation', name: '游戏与娱乐', era: 'classical', col: 3, row: 0, cost: 110,
    prereqs: ['state_workforce'], unlocks: ['娱乐中心', '竞技场', '斗兽场'], inspDesc: '研发建造科技', inspId: 'tech_construction',
  },
  political_philosophy: {
    id: 'political_philosophy', name: '政治哲学', era: 'classical', col: 3, row: 1, cost: 120,
    prereqs: ['state_workforce', 'early_empire'], unlocks: ['独裁', '寡头', '古典共和', '魅力领袖'], inspDesc: '遇见 2 个文明', inspId: 'meet_2_civs',
  },
  drama_poetry: {
    id: 'drama_poetry', name: '戏剧与诗歌', era: 'classical', col: 3, row: 2, cost: 110,
    prereqs: ['early_empire'], unlocks: ['剧院广场', '卫城', '古罗马剧场', '大图书馆'], inspDesc: '建成 1 座奇观', inspId: 'build_wonder',
  },
  military_training: {
    id: 'military_training', name: '军事训练', era: 'classical', col: 4, row: 0, cost: 150,
    prereqs: ['military_tradition', 'games_recreation'], unlocks: ['突袭', '+1 城邦使者'], inspDesc: '建成 1 座军营', inspId: 'build_encampment',
  },
  defensive_tactics: {
    id: 'defensive_tactics', name: '防御战术', era: 'classical', col: 4, row: 1, cost: 165,
    prereqs: ['political_philosophy'], unlocks: ['壁垒(城墙+100%)'], inspDesc: '处于战争状态', inspId: 'be_at_war',
  },
  recorded_history: {
    id: 'recorded_history', name: '历史记录', era: 'classical', col: 4, row: 2, cost: 165,
    prereqs: ['political_philosophy', 'drama_poetry'], unlocks: ['自然哲学(学院翻倍)', '科学灵感'], inspDesc: '建成 2 座学院', inspId: 'two_campuses',
  },

  // === 中世纪 ===
  feudalism: {
    id: 'feudalism', name: '封建主义', era: 'medieval', col: 5, row: 0, cost: 250,
    prereqs: ['defensive_tactics'], unlocks: ['农奴制(建造者+2次)', '农场三角加成'], inspDesc: '建造 6 座农场', inspId: 'six_farms',
  },
  civil_service: {
    id: 'civil_service', name: '行政部门', era: 'medieval', col: 5, row: 1, cost: 260,
    prereqs: ['defensive_tactics', 'recorded_history'], unlocks: ['精英政治', '+1 城邦使者'], inspDesc: '拥有 10 人口城市', inspId: 'city_pop_10',
  },
  guilds: {
    id: 'guilds', name: '公会', era: 'medieval', col: 5, row: 2, cost: 280,
    prereqs: ['feudalism', 'civil_service'], unlocks: ['城镇特许状', '工匠'], inspDesc: '建成 2 座市场', inspId: 'two_markets_civic',
  },
  divine_right: {
    id: 'divine_right', name: '君权神授', era: 'medieval', col: 6, row: 0, cost: 340,
    prereqs: ['civil_service'], unlocks: ['君主制', '骑士精神'], inspDesc: '建成 2 座神祠/寺庙', inspId: 'two_temples',
  },

  // === 文艺复兴 ===
  exploration: {
    id: 'exploration', name: '探索', era: 'renaissance', col: 7, row: 0, cost: 430,
    prereqs: ['guilds', 'divine_right'], unlocks: ['商业共和', '殖民税收'], inspDesc: '拥有 4 座城市', inspId: 'four_cities',
  },
  humanism: {
    id: 'humanism', name: '人文主义', era: 'renaissance', col: 7, row: 1, cost: 460,
    prereqs: ['guilds'], unlocks: ['考古博物馆', '理性主义(学院+50%)'], inspDesc: '建成 2 座剧院广场', inspId: 'two_theaters',
  },

  // === 工业时代 ===
  enlightenment: {
    id: 'enlightenment', name: '启蒙运动', era: 'industrial', col: 8, row: 1, cost: 600,
    prereqs: ['exploration', 'humanism'], unlocks: ['自由市场', '航天竞赛先驱(+15%宇航)', '+2 城邦使者'], inspDesc: '招募 2 位伟人', inspId: 'two_gps',
  },
  nationalism: {
    id: 'nationalism', name: '民族主义', era: 'industrial', col: 8, row: 2, cost: 600,
    prereqs: ['humanism'], unlocks: ['全民皆兵(+5全军战力)', '军备动员'], inspDesc: '处于战争或拥有6支部队', inspId: 'six_units',
  },

  // === 现代纪元 ===
  ideology: {
    id: 'ideology', name: '现代意识形态', era: 'modern', col: 9, row: 1, cost: 820,
    prereqs: ['enlightenment', 'nationalism'], unlocks: ['民主制', '共产主义', '法西斯主义', '太空竞赛(+25%项目)'], inspDesc: '建成 1 座工厂或大学', inspId: 'modern_ready',
  },
};

const CIVIC_LIST = Object.values(CIVICS);

exports.CIVICS = CIVICS;
exports.CIVIC_LIST = CIVIC_LIST;

  };

  __modules['data/civilizations.js'] = function (__require, exports, module) {
// 6大经典《文明6》文明与领袖数据

const CIVILIZATIONS = {
  china: {
    id: 'china',
    name: '中国',
    leader: '秦始皇',
    icon: '🐉',
    color: '#2e8b57',
    secondaryColor: '#f5d76e',
    abilityName: '朝代更替',
    abilityDesc: '尤里卡与鼓舞提升效果为 50%（而非 40%）。',
    leaderAbilityName: '始皇帝',
    leaderAbilityDesc: '建造者额外获得 +1 次使用次数；建造者可消耗使用次数加速远古/古典奇观 15% 进度。',
    eurekaBonus: 0.50,
    extraBuilderCharges: 1,
    canRushWonders: true,
    uniqueUnit: 'crouching_tiger',
    cities: ['西安', '北京', '洛阳', '南京', '成都', '杭州', '广州', '开封', '苏州', '长沙', '武汉', '太原'],
    startBias: 'river',
  },
  rome: {
    id: 'rome',
    name: '罗马',
    leader: '图拉真',
    icon: '🦅',
    color: '#7a2e8b',
    secondaryColor: '#f2c94c',
    abilityName: '条条大路通罗马',
    abilityDesc: '所有建立或占领的城市自带贸易站与道路，国内商路经过时额外 +1 金币。',
    leaderAbilityName: '图拉真纪念柱',
    leaderAbilityDesc: '所有新建城市开局免费自带一座市中心纪念碑（+2 文化）。',
    freeMonument: true,
    autoRoad: true,
    uniqueUnit: 'legion',
    uniqueDistrict: 'bath',
    cities: ['罗马', '奥斯提亚', '安提乌姆', '库迈', '阿奎莱亚', '拉文纳', '梅迪奥拉努', '那不勒斯', '蓬佩伊', '维罗纳'],
    startBias: 'plains',
  },
  japan: {
    id: 'japan',
    name: '日本',
    leader: '北条时宗',
    icon: '⛩️',
    color: '#d9d9d9',
    secondaryColor: '#c92a2a',
    abilityName: '明治维新',
    abilityDesc: '所有专业区域从每个相邻区域获得 +1 标准相邻加成（而非 +0.5）。',
    leaderAbilityName: '神风',
    leaderAbilityDesc: '陆地单位在海岸相邻格战斗时 +5 战斗力；建造圣地、军营、剧院广场速度翻倍。',
    meijiAdjacency: true,
    coastalCombatBonus: 5,
    halfCostDistricts: ['holy_site', 'encampment', 'theater_square'],
    uniqueUnit: 'samurai',
    cities: ['京都', '东京', '大阪', '名古屋', '福冈', '仙台', '神户', '广岛', '横滨', '长崎'],
    startBias: 'coast',
  },
  germany: {
    id: 'germany',
    name: '德国',
    leader: '腓特烈一世',
    icon: '🦁',
    color: '#5a6872',
    secondaryColor: '#f2c94c',
    abilityName: '自由帝国城市',
    abilityDesc: '每座城市可额外建造 1 个超出人口上限的专业区域。',
    leaderAbilityName: '神圣罗马帝国皇帝',
    leaderAbilityDesc: '额外获得 1 个军事政策槽位；对抗蛮族或独立势力 +7 战斗力。',
    extraDistrictSlot: 1,
    extraMilitarySlot: 1,
    vsBarbBonus: 7,
    uniqueDistrict: 'hansa',
    cities: ['亚琛', '柏林', '科隆', '法兰克福', '汉堡', '慕尼黑', '马格德堡', '美因茨', '纽伦堡', '莱比锡'],
    startBias: 'hills',
  },
  greece: {
    id: 'greece',
    name: '希腊',
    leader: '伯里克利',
    icon: '🦉',
    color: '#4ea3d9',
    secondaryColor: '#ffffff',
    abilityName: '柏拉图的理想国',
    abilityDesc: '无论采用何种政体，均额外获得 1 个通配符政策槽位。',
    leaderAbilityName: '荣耀围绕',
    leaderAbilityDesc: '每座已建成的剧院广场/卫城为全国额外提供 +5% 文化值加成。',
    extraWildcardSlot: 1,
    culturePctPerTheater: 0.05,
    uniqueUnit: 'hoplite',
    uniqueDistrict: 'acropolis',
    cities: ['雅典', '斯巴达', '科林斯', '阿尔戈斯', '底比斯', '迈锡尼', '罗德岛', '米利都', '德尔斐', '奥林匹亚'],
    startBias: 'hills',
  },
  egypt: {
    id: 'egypt',
    name: '埃及',
    leader: '克娄巴特拉',
    icon: '☀️',
    color: '#d4a62a',
    secondaryColor: '#1f7a8c',
    abilityName: '尼罗河之赐',
    abilityDesc: '沿河建造区域和奇观时 +15% 生产力；商路额外 +4 金币。',
    leaderAbilityName: '地中海新娘',
    leaderAbilityDesc: '与他国建立友好关系或通商时双方获得额外金币，河流沿岸城市 +1 食物。',
    riverBuildBonus: 0.15,
    tradeGoldBonus: 4,
    uniqueUnit: 'maryannu',
    cities: ['底比斯', '孟菲斯', '赫利奥波利斯', '亚历山大', '阿玛纳', '阿比多斯', '吉萨', '卢克索', '阿斯旺', '法尤姆'],
    startBias: 'river',
  },
};

const CIV_LIST = Object.values(CIVILIZATIONS);

exports.CIVILIZATIONS = CIVILIZATIONS;
exports.CIV_LIST = CIV_LIST;

  };

  __modules['data/entities.js'] = function (__require, exports, module) {
// 《文明6》6时代完整单位、专业区域、建筑、世界奇观、改良设施、资源与晋升数据表

const TERRAINS = {
  grassland: { id: 'grassland', name: '草原', food: 2, prod: 0, gold: 0, color: '#6ba84f', moveCost: 1 },
  plains:    { id: 'plains',    name: '平原', food: 1, prod: 1, gold: 0, color: '#a89f54', moveCost: 1 },
  desert:    { id: 'desert',    name: '沙漠', food: 0, prod: 0, gold: 0, color: '#d9c07e', moveCost: 1 },
  tundra:    { id: 'tundra',    name: '冻土', food: 1, prod: 0, gold: 0, color: '#8d9b94', moveCost: 1 },
  snow:      { id: 'snow',      name: '雪地', food: 0, prod: 0, gold: 0, color: '#dde5ea', moveCost: 1 },
  coast:     { id: 'coast',     name: '浅海', food: 1, prod: 0, gold: 1, color: '#2b7ba8', moveCost: 1, water: true },
  ocean:     { id: 'ocean',     name: '深海', food: 1, prod: 0, gold: 0, color: '#14446b', moveCost: 1, water: true },
};

const FEATURES = {
  woods:       { id: 'woods',       name: '森林',     prod: 1, defense: 3, moveAdd: 1, chopProd: 35, chopTech: 'mining' },
  rainforest:  { id: 'rainforest',  name: '雨林',     food: 1, defense: 3, moveAdd: 1, chopFood: 20, chopProd: 20, chopTech: 'bronze_working' },
  marsh:       { id: 'marsh',       name: '沼泽',     food: 1, defense: -2, moveAdd: 1, chopFood: 35, chopTech: 'irrigation' },
  oasis:       { id: 'oasis',       name: '绿洲',     food: 3, gold: 1, defense: 0, freshWater: true },
  floodplains: { id: 'floodplains', name: '洪泛平原', food: 2, defense: -2 },
};

const NATURAL_WONDERS = {
  everest:     { id: 'everest',     name: '珠穆朗玛峰',   icon: '🏔️', adjFaith: 1, desc: '相邻地块 +1 信仰值' },
  kilimanjaro: { id: 'kilimanjaro', name: '乞力马扎罗山', icon: '🌋', adjFood: 2, desc: '相邻地块 +2 食物' },
  torres:      { id: 'torres',      name: '百内国家公园', icon: '⛰️', adjFood: 1, adjProd: 1, desc: '相邻地块 +1 食物、+1 生产力' },
  reef:        { id: 'reef',        name: '大堡礁',       icon: '🪸', adjScience: 2, adjFood: 1, isWater: true, desc: '相邻地块 +2 科技、+1 食物' },
};

const RESOURCES = {
  // 加成资源
  wheat:   { id: 'wheat',   name: '小麦', icon: '🌾', kind: 'bonus', food: 1, imp: 'farm', terrains: ['plains', 'grassland'] },
  cattle:  { id: 'cattle',  name: '牛',   icon: '🐄', kind: 'bonus', food: 1, imp: 'pasture', terrains: ['grassland'] },
  sheep:   { id: 'sheep',   name: '羊',   icon: '🐑', kind: 'bonus', food: 1, imp: 'pasture', terrains: ['grassland', 'plains', 'desert'] },
  stone:   { id: 'stone',   name: '石头', icon: '🪨', kind: 'bonus', prod: 1, imp: 'quarry', terrains: ['grassland', 'plains'] },
  copper:  { id: 'copper',  name: '铜',   icon: '🥉', kind: 'bonus', gold: 2, imp: 'mine', terrains: ['grassland', 'plains', 'desert'] },
  deer:    { id: 'deer',    name: '鹿',   icon: '🦌', kind: 'bonus', prod: 1, imp: 'camp', terrains: ['grassland', 'plains', 'tundra'] },
  fish:    { id: 'fish',    name: '鱼',   icon: '🐟', kind: 'bonus', food: 1, imp: 'fishing_boats', terrains: ['coast'] },
  bananas: { id: 'bananas', name: '香蕉', icon: '🍌', kind: 'bonus', food: 1, imp: 'plantation', terrains: ['grassland', 'plains'] },

  // 奢侈品资源
  silk:    { id: 'silk',    name: '丝绸',   icon: '🧵', kind: 'luxury', culture: 1, imp: 'plantation', terrains: ['grassland', 'plains'] },
  wine:    { id: 'wine',    name: '葡萄酒', icon: '🍷', kind: 'luxury', food: 1, gold: 1, imp: 'plantation', terrains: ['grassland', 'plains'] },
  gems:    { id: 'gems',    name: '宝石',   icon: '💎', kind: 'luxury', gold: 3, imp: 'mine', terrains: ['grassland', 'plains', 'desert', 'tundra'] },
  ivory:   { id: 'ivory',   name: '象牙',   icon: '🐘', kind: 'luxury', prod: 1, gold: 1, imp: 'camp', terrains: ['plains', 'desert'] },
  spices:  { id: 'spices',  name: '香料',   icon: '🌶️', kind: 'luxury', food: 2, imp: 'plantation', terrains: ['grassland', 'plains'] },
  marble:  { id: 'marble',  name: '大理石', icon: '🏛️', kind: 'luxury', culture: 1, imp: 'quarry', terrains: ['grassland', 'plains'] },
  cotton:  { id: 'cotton',  name: '棉花',   icon: '☁️', kind: 'luxury', gold: 3, imp: 'plantation', terrains: ['grassland', 'plains'] },

  // 战略资源 (马/铁/硝石/煤/石油)
  horses:  { id: 'horses',  name: '马',   icon: '🐎', kind: 'strategic', food: 1, prod: 1, imp: 'pasture', revealTech: 'animal_husbandry', terrains: ['grassland', 'plains'] },
  iron:    { id: 'iron',    name: '铁',   icon: '⛏️', kind: 'strategic', science: 1, prod: 1, imp: 'mine', revealTech: 'bronze_working', terrains: ['grassland', 'plains', 'desert', 'tundra'] },
  niter:   { id: 'niter',   name: '硝石', icon: '💥', kind: 'strategic', food: 1, prod: 1, imp: 'mine', revealTech: 'gunpowder', terrains: ['grassland', 'plains', 'desert', 'tundra'] },
  coal:    { id: 'coal',    name: '煤炭', icon: '⚫', kind: 'strategic', prod: 2, imp: 'mine', revealTech: 'industrialization', terrains: ['grassland', 'plains', 'tundra'] },
  oil:     { id: 'oil',     name: '石油', icon: '🛢️', kind: 'strategic', prod: 3, imp: 'mine', revealTech: 'combustion', terrains: ['desert', 'tundra', 'plains'] },
};

const IMPROVEMENTS = {
  farm:          { id: 'farm',          name: '农场',   icon: '🌾', techReq: null, food: 1, housing: 0.5, desc: '+1粮、+0.5住房（封建主义后相邻2农场再+1粮）' },
  mine:          { id: 'mine',          name: '矿山',   icon: '⛏️', techReq: 'mining', prod: 1, desc: '+1锤（学徒制+1、工业化再+1）' },
  quarry:        { id: 'quarry',        name: '采石场', icon: '🪨', techReq: 'mining', prod: 1, desc: '+1生产力（工业区相邻+1）' },
  pasture:       { id: 'pasture',       name: '牧场',   icon: 'Fence', iconChar: '🐄', techReq: 'animal_husbandry', prod: 1, housing: 0.5, desc: '+1锤、+0.5住房（马镫后+1粮）' },
  plantation:    { id: 'plantation',    name: '种植园', icon: '🌿', techReq: 'irrigation', gold: 2, housing: 0.5, desc: '+2金币、+0.5住房' },
  camp:          { id: 'camp',          name: '营地',   icon: '⛺', techReq: 'animal_husbandry', gold: 1, housing: 0.5, desc: '+1金币、+0.5住房' },
  lumber_mill:   { id: 'lumber_mill',   name: '伐木场', icon: '🪵', techReq: 'construction', prod: 2, desc: '森林地块 +2锤（机械后+1）' },
  fishing_boats: { id: 'fishing_boats', name: '渔船',   icon: '⛵', techReq: 'sailing', food: 1, housing: 0.5, desc: '+1粮、+0.5住房（制图学+2金）' },
};

const DISTRICTS = {
  campus: {
    id: 'campus', name: '学院', icon: '🔬', color: '#38bdf8',
    techReq: 'writing', cost: 54, maintenance: 1, yieldType: 'science', gpType: 'scientist',
    desc: '科技核心：相邻山脉 +1、大堡礁 +2、每2雨林/区域 +1 科技；每回合产出大科学家点数。',
  },
  holy_site: {
    id: 'holy_site', name: '圣地', icon: '🕊️', color: '#e2e8f0',
    techReq: 'astrology', cost: 54, maintenance: 1, yieldType: 'faith',
    desc: '信仰区域：相邻自然奇观 +2、山脉 +1、每2森林/区域 +1 信仰。',
  },
  commercial_hub: {
    id: 'commercial_hub', name: '商业中心', icon: '💰', color: '#facc15',
    techReq: 'currency', cost: 54, maintenance: 0, yieldType: 'gold', gpType: 'merchant',
    desc: '经济核心：沿河 +2、相邻港口 +2、每2区域 +1 金币；产出大商业家点数。',
  },
  industrial_zone: {
    id: 'industrial_zone', name: '工业区', icon: '⚙️', color: '#fb923c',
    techReq: 'apprenticeship', cost: 54, maintenance: 1, yieldType: 'prod', gpType: 'engineer',
    desc: '工业核心：采石场 +1、矿山/伐木场/区域提供生产力相邻；产出大工程师点数。',
  },
  hansa: {
    id: 'hansa', name: '商业行会', icon: '🏭', color: '#f97316',
    civOnly: 'germany', replaces: 'industrial_zone',
    techReq: 'apprenticeship', cost: 27, maintenance: 1, yieldType: 'prod', gpType: 'engineer',
    desc: '德国特色工业区（半价）：相邻商业中心 +2 锤，相邻资源 +1 锤！',
  },
  theater_square: {
    id: 'theater_square', name: '剧院广场', icon: '🎭', color: '#c084fc',
    civicReq: 'drama_poetry', cost: 54, maintenance: 1, yieldType: 'culture',
    desc: '文化核心：相邻奇观 +2 文化，每2相邻区域 +1 文化。',
  },
  acropolis: {
    id: 'acropolis', name: '卫城', icon: '🏛️', color: '#a855f7',
    civOnly: 'greece', replaces: 'theater_square', mustBeHills: true,
    civicReq: 'drama_poetry', cost: 27, maintenance: 1, yieldType: 'culture',
    desc: '希腊特色剧院（半价，丘陵）：相邻市中心 +1、奇观 +2、每个区域 +1 文化！',
  },
  encampment: {
    id: 'encampment', name: '军营', icon: '🏰', color: '#ef4444',
    techReq: 'bronze_working', cost: 54, maintenance: 1, yieldType: 'prod', gpType: 'general',
    cannotAdjCityCenter: true,
    desc: '军事堡垒（不可相邻市中心）：产出大将军点数，提供训练加成。',
  },
  harbor: {
    id: 'harbor', name: '港口', icon: '⚓', color: '#0ea5e9',
    techReq: 'celestial_navigation', cost: 54, maintenance: 0, yieldType: 'gold',
    isWaterDistrict: true,
    desc: '建于浅海：相邻市中心 +2 金，海洋资源 +1 金。',
  },
  entertainment_complex: {
    id: 'entertainment_complex', name: '娱乐中心', icon: '🎪', color: '#f472b6',
    civicReq: 'games_recreation', cost: 54, maintenance: 1, yieldType: 'amenity',
    amenities: 1, desc: '为所在城市提供 +1 宜居度。',
  },
  bath: {
    id: 'bath', name: '浴场', icon: '⛲', color: '#38bdf8',
    civOnly: 'rome', replaces: 'entertainment_complex',
    techReq: 'engineering', cost: 27, maintenance: 0, yieldType: 'amenity',
    housing: 2, amenities: 1, desc: '罗马特色区域（半价）：+2 住房、+1 宜居度！',
  },
  spaceport: {
    id: 'spaceport', name: '宇航中心', icon: '🚀', color: '#60a5fa',
    techReq: 'rocketry', cost: 320, maintenance: 2, yieldType: 'science', flatOnly: true,
    noPopLimit: true,
    desc: '【科技胜利必备】建于平地，不占人口槽位！建成后可启动地球卫星/登月/火星殖民项目。',
  },
};

const BUILDINGS = {
  monument:       { id: 'monument',       name: '纪念碑',     district: 'city_center', techReq: null, cost: 60, maintenance: 0, yields: { culture: 2 }, desc: '+2 文化' },
  granary:        { id: 'granary',        name: '粮仓',       district: 'city_center', techReq: 'pottery', cost: 65, maintenance: 0, yields: { food: 1 }, housing: 2, desc: '+1 食物，+2 住房' },
  water_mill:     { id: 'water_mill',     name: '水磨',       district: 'city_center', techReq: 'wheel', cost: 80, maintenance: 0, requiresRiver: true, yields: { food: 1, prod: 1 }, desc: '需沿河：+1 粮，+1 锤' },
  ancient_walls:  { id: 'ancient_walls',  name: '远古城墙',   district: 'city_center', techReq: 'masonry', cost: 80, maintenance: 0, wallHp: 100, wallCs: 3, desc: '100 外城防与 2 格远程反击' },
  medieval_walls: { id: 'medieval_walls', name: '中世纪城墙', district: 'city_center', techReq: 'castles', buildingReq: 'ancient_walls', cost: 225, maintenance: 0, wallHp: 200, wallCs: 6, desc: '200 外城防与更高城防力' },

  library:        { id: 'library',        name: '图书馆',     district: 'campus', techReq: 'writing', cost: 90, maintenance: 1, yields: { science: 2 }, desc: '+2 科技' },
  university:     { id: 'university',     name: '大学',       district: 'campus', techReq: 'education', buildingReq: 'library', cost: 250, maintenance: 2, yields: { science: 4 }, housing: 1, desc: '+4 科技，+1 住房' },
  research_lab:   { id: 'research_lab',   name: '研究实验室', district: 'campus', techReq: 'scientific_theory', buildingReq: 'university', cost: 400, maintenance: 3, yields: { science: 7 }, desc: '+7 科技（化学后再+4）' },

  market:         { id: 'market',         name: '市场',       district: 'commercial_hub', techReq: 'currency', cost: 120, maintenance: 0, yields: { gold: 3 }, extraTradeRoute: 1, desc: '+3 金币，+1 商路容量' },
  bank:           { id: 'bank',           name: '银行',       district: 'commercial_hub', techReq: 'banking', buildingReq: 'market', cost: 290, maintenance: 0, yields: { gold: 5 }, desc: '+5 金币' },
  stock_exchange: { id: 'stock_exchange', name: '证券交易所', district: 'commercial_hub', techReq: 'economics', buildingReq: 'bank', cost: 380, maintenance: 0, yields: { gold: 9 }, desc: '+9 金币' },

  workshop:       { id: 'workshop',       name: '工作坊',     district: 'industrial_zone', techReq: 'apprenticeship', cost: 195, maintenance: 1, yields: { prod: 3 }, desc: '+3 生产力' },
  factory:        { id: 'factory',        name: '工厂',       district: 'industrial_zone', techReq: 'industrialization', buildingReq: 'workshop', cost: 330, maintenance: 2, yields: { prod: 6 }, desc: '+6 生产力（6格内友城共享 +3 生产力！）' },

  amphitheater:   { id: 'amphitheater',   name: '古罗马剧场', district: 'theater_square', civicReq: 'drama_poetry', cost: 150, maintenance: 1, yields: { culture: 2 }, desc: '+2 文化' },
  museum:         { id: 'museum',         name: '考古博物馆', district: 'theater_square', civicReq: 'humanism', buildingReq: 'amphitheater', cost: 290, maintenance: 2, yields: { culture: 4 }, desc: '+4 文化' },

  shrine:         { id: 'shrine',         name: '神祠',       district: 'holy_site', techReq: 'astrology', cost: 70, maintenance: 1, yields: { faith: 2 }, desc: '+2 信仰' },
  temple:         { id: 'temple',         name: '寺庙',       district: 'holy_site', techReq: 'education', buildingReq: 'shrine', cost: 120, maintenance: 2, yields: { faith: 4 }, desc: '+4 信仰' },

  barracks:       { id: 'barracks',       name: '兵营',       district: 'encampment', techReq: 'bronze_working', cost: 90, maintenance: 1, yields: { prod: 1 }, housing: 1, desc: '+1 锤，+1 住房' },
  armory:         { id: 'armory',         name: '兵工厂',     district: 'encampment', techReq: 'military_tactics', buildingReq: 'barracks', cost: 195, maintenance: 2, yields: { prod: 2 }, desc: '+2 锤' },

  lighthouse:     { id: 'lighthouse',     name: '灯塔',       district: 'harbor', techReq: 'celestial_navigation', cost: 120, maintenance: 0, yields: { food: 1, gold: 1 }, housing: 1, extraTradeRoute: 1, desc: '+1粮 +1金 +1住房 +1商路' },
  arena:          { id: 'arena',          name: '竞技场',     district: 'entertainment_complex', civicReq: 'games_recreation', cost: 150, maintenance: 1, yields: { culture: 1 }, amenities: 2, desc: '+1 文化，+2 宜居度' },
};

const WONDERS = {
  pyramids:          { id: 'pyramids', name: '金字塔', icon: '🔺', era: 'ancient', techReq: 'masonry', cost: 220, terrains: ['desert'], flatOnly: true, yields: { culture: 2 }, desc: '平坦沙漠：送1建造者，所有建造者+1次数！' },
  stonehenge:        { id: 'stonehenge', name: '巨石阵', icon: '🪨', era: 'ancient', techReq: 'astrology', cost: 180, terrains: ['grassland', 'plains'], flatOnly: true, yields: { faith: 4 }, desc: '平地：+4信仰，立刻+80信仰。' },
  hanging_gardens:   { id: 'hanging_gardens', name: '空中花园', icon: '🌺', era: 'ancient', techReq: 'irrigation', cost: 180, requiresRiver: true, yields: { food: 2 }, housing: 2, desc: '沿河：全国成长+15%，本城+2住房。' },
  great_library:     { id: 'great_library', name: '大图书馆', icon: '📚', era: 'classical', civicReq: 'drama_poetry', cost: 320, flatOnly: true, yields: { science: 4, culture: 2 }, desc: '平地：+4科+2文，触发全部远古/古典尤里卡！' },
  colosseum:         { id: 'colosseum', name: '罗马斗兽场', icon: '🏟️', era: 'classical', civicReq: 'games_recreation', cost: 340, flatOnly: true, yields: { culture: 3 }, amenities: 2, desc: '平地：6格内己方城市+2文化、+2宜居度！' },
  petra:             { id: 'petra', name: '佩特拉古城', icon: '🏜️', era: 'classical', techReq: 'mathematics', cost: 340, terrains: ['desert'], flatOnly: true, yields: { gold: 4 }, desc: '沙漠：本城沙漠地块+2粮+2金+1锤！' },
  forbidden_city:    { id: 'forbidden_city', name: '紫禁城', icon: '🏯', era: 'renaissance', techReq: 'banking', cost: 520, flatOnly: true, yields: { culture: 5 }, desc: '平地：+5文化，永久增加 +1 通配符政策槽位！' },
  oxford_university: { id: 'oxford_university', name: '牛津大学', icon: '🎓', era: 'renaissance', techReq: 'education', cost: 540, flatOnly: true, yields: { science: 5 }, desc: '平地：本城+20%科技，免费完成1项科技！' },
  ruhr_valley:       { id: 'ruhr_valley', name: '鲁尔山谷', icon: '🏭', era: 'industrial', techReq: 'industrialization', cost: 680, requiresRiver: true, yields: { prod: 5 }, desc: '沿河：本城 +25% 生产力，且本城所有矿山/采石场额外 +1 锤！' },
  big_ben:           { id: 'big_ben', name: '大本钟', icon: '🕰️', era: 'industrial', techReq: 'economics', cost: 680, requiresRiver: true, yields: { gold: 8 }, desc: '沿河：建成时国库现有金币直接翻倍 (+100%)，且 +1 经济槽！' },
};

const UNITS = {
  settler:         { id: 'settler', name: '开拓者', icon: '🚩', unitClass: 'civilian', isCivilian: true, cost: 80, mp: 2, sight: 2, maintenance: 0, techReq: null, desc: '建立新城市（消耗1母城人口）。选中自动开启水源滤镜。' },
  builder:         { id: 'builder', name: '建造者', icon: '🔨', unitClass: 'civilian', isCivilian: true, cost: 50, mp: 2, sight: 2, maintenance: 0, charges: 3, techReq: null, desc: '瞬间改良地块、砍树收获生产力。默认3次。' },
  trader:          { id: 'trader', name: '商人', icon: '🐪', unitClass: 'civilian', isCivilian: true, cost: 40, mp: 2, sight: 2, maintenance: 0, civicReq: 'foreign_trade', desc: '开辟商路并自动铺路，每回合带来粮/锤/金。' },

  scout:           { id: 'scout', name: '侦察兵', icon: '🧭', unitClass: 'recon', era: 'ancient', cost: 30, cs: 10, mp: 3, sight: 3, maintenance: 0, techReq: null, desc: '高机动侦察单位。' },

  warrior:         { id: 'warrior', name: '勇士', icon: '🪓', unitClass: 'melee', era: 'ancient', cost: 40, cs: 20, mp: 2, sight: 2, maintenance: 0, techReq: null, upgradesTo: 'swordsman', desc: '远古基础近战，克制抗骑兵 (+5)。' },
  swordsman:       { id: 'swordsman', name: '剑客', icon: '⚔️', unitClass: 'melee', era: 'classical', cost: 90, cs: 35, mp: 2, sight: 2, maintenance: 2, techReq: 'iron_working', resourceReq: 'iron', upgradesTo: 'man_at_arms', desc: '古典主力近战（需铁）。' },
  legion:          { id: 'legion', name: '罗马军团', icon: '🛡️', unitClass: 'melee', era: 'classical', civOnly: 'rome', replaces: 'swordsman', cost: 100, cs: 40, mp: 2, sight: 2, maintenance: 2, techReq: 'iron_working', upgradesTo: 'man_at_arms', desc: '罗马特色近战（40战力，无需铁）。' },
  man_at_arms:     { id: 'man_at_arms', name: '披甲战士', icon: '🗡️', unitClass: 'melee', era: 'medieval', cost: 160, cs: 45, mp: 2, sight: 2, maintenance: 3, techReq: 'apprenticeship', resourceReq: 'iron', upgradesTo: 'musketman', desc: '中世纪重装步兵。' },
  samurai:         { id: 'samurai', name: '日本武士', icon: '🥷', unitClass: 'melee', era: 'medieval', civOnly: 'japan', replaces: 'man_at_arms', cost: 160, cs: 48, mp: 2, sight: 2, maintenance: 3, techReq: 'military_tactics', noInjuryPenalty: true, upgradesTo: 'musketman', desc: '日本特色近战：受伤完全不降战力！' },
  musketman:       { id: 'musketman', name: '火枪手', icon: '🔫', unitClass: 'melee', era: 'renaissance', cost: 240, cs: 55, mp: 2, sight: 2, maintenance: 4, techReq: 'gunpowder', resourceReq: 'niter', upgradesTo: 'line_infantry', desc: '文艺复兴火药步兵。' },
  line_infantry:   { id: 'line_infantry', name: '线列步兵', icon: '🎖️', unitClass: 'melee', era: 'industrial', cost: 320, cs: 65, mp: 2, sight: 2, maintenance: 5, techReq: 'rifling', upgradesTo: 'infantry', desc: '工业时代主力步兵。' },
  infantry:        { id: 'infantry', name: '现代步兵', icon: '🪖', unitClass: 'melee', era: 'modern', cost: 420, cs: 78, mp: 2, sight: 2, maintenance: 6, techReq: 'combustion', resourceReq: 'oil', desc: '现代机械化步兵主力。' },

  spearman:        { id: 'spearman', name: '枪兵', icon: '🔱', unitClass: 'anti_cav', era: 'ancient', cost: 65, cs: 25, mp: 2, sight: 2, maintenance: 1, techReq: 'bronze_working', upgradesTo: 'pikeman', desc: '对骑兵 +10 战力。' },
  hoplite:         { id: 'hoplite', name: '重装步兵', icon: '🏛️', unitClass: 'anti_cav', era: 'ancient', civOnly: 'greece', replaces: 'spearman', cost: 65, cs: 28, mp: 2, sight: 2, maintenance: 1, techReq: 'bronze_working', upgradesTo: 'pikeman', desc: '希腊特色：与重装步兵相邻 +10 战力！' },
  pikeman:         { id: 'pikeman', name: '长矛兵', icon: '📍', unitClass: 'anti_cav', era: 'medieval', cost: 180, cs: 45, mp: 2, sight: 2, maintenance: 2, techReq: 'military_tactics', desc: '中世纪抗骑兵主力（对骑兵 +10）。' },

  slinger:         { id: 'slinger', name: '投石兵', icon: '🪨', unitClass: 'ranged', era: 'ancient', cost: 35, cs: 5, rcs: 15, range: 1, mp: 2, sight: 2, maintenance: 0, techReq: null, upgradesTo: 'archer', desc: '远古1格远程，击杀触发箭术尤里卡。' },
  archer:          { id: 'archer', name: '弓箭手', icon: '🏹', unitClass: 'ranged', era: 'ancient', cost: 60, cs: 15, rcs: 25, range: 2, mp: 2, sight: 2, maintenance: 1, techReq: 'archery', upgradesTo: 'crossbowman', desc: '2格远程核心火力。' },
  crossbowman:     { id: 'crossbowman', name: '弩手', icon: '🎯', unitClass: 'ranged', era: 'medieval', cost: 180, cs: 30, rcs: 40, range: 2, mp: 2, sight: 2, maintenance: 3, techReq: 'machinery', upgradesTo: 'field_cannon', desc: '中世纪2格远程主力。' },
  crouching_tiger: { id: 'crouching_tiger', name: '虎蹲炮', icon: '🧨', unitClass: 'ranged', era: 'medieval', civOnly: 'china', replaces: 'crossbowman', cost: 160, cs: 32, rcs: 50, range: 1, mp: 2, sight: 2, maintenance: 2, techReq: 'machinery', upgradesTo: 'field_cannon', desc: '中国特色火器：1格射程 50 恐怖远程战力！' },
  field_cannon:    { id: 'field_cannon', name: '野战加农炮', icon: '💥', unitClass: 'ranged', era: 'industrial', cost: 320, cs: 50, rcs: 62, range: 2, mp: 2, sight: 2, maintenance: 5, techReq: 'rifling', desc: '工业时代强力2格远程火力。' },

  heavy_chariot:   { id: 'heavy_chariot', name: '重型战车', icon: '🛞', unitClass: 'heavy_cav', era: 'ancient', cost: 65, cs: 28, mp: 2, sight: 2, maintenance: 1, techReq: 'wheel', upgradesTo: 'knight', desc: '无视控制区。' },
  maryannu:        { id: 'maryannu', name: '贵族战车射手', icon: '🏹', unitClass: 'ranged', era: 'ancient', civOnly: 'egypt', replaces: 'heavy_chariot', cost: 100, cs: 25, rcs: 35, range: 2, mp: 4, sight: 2, maintenance: 2, techReq: 'wheel', upgradesTo: 'crossbowman', desc: '埃及特色4移速远程战车！' },
  horseman:        { id: 'horseman', name: '骑手', icon: '🐴', unitClass: 'light_cav', era: 'classical', cost: 80, cs: 36, mp: 4, sight: 2, maintenance: 2, techReq: 'horseback_riding', resourceReq: 'horses', desc: '4移速轻骑兵，无视控制区。' },
  knight:          { id: 'knight', name: '骑士', icon: '🐎', unitClass: 'heavy_cav', era: 'medieval', cost: 220, cs: 50, mp: 4, sight: 2, maintenance: 4, techReq: 'stirrups', resourceReq: 'horses', upgradesTo: 'tank', desc: '中世纪重骑兵王牌。' },
  tank:            { id: 'tank', name: '主战坦克', icon: '🚜', unitClass: 'heavy_cav', era: 'modern', cost: 440, cs: 85, mp: 4, sight: 3, maintenance: 7, techReq: 'combustion', resourceReq: 'oil', desc: '现代陆战之王：85战力、4移速、无视控制区！' },

  battering_ram:   { id: 'battering_ram', name: '攻城槌', icon: '🪵', unitClass: 'support', era: 'ancient', cost: 65, cs: 10, mp: 2, sight: 2, maintenance: 1, techReq: 'masonry', desc: '相邻敌城时，近战单位可全额破坏远古城墙！' },
  catapult:        { id: 'catapult', name: '投石车', icon: '🪨', unitClass: 'siege', era: 'classical', cost: 120, cs: 23, rcs: 35, range: 2, mp: 2, sight: 2, maintenance: 2, techReq: 'engineering', upgradesTo: 'trebuchet', desc: '攻城器械：全额破坏城墙。' },
  trebuchet:       { id: 'trebuchet', name: '抛石机', icon: '☄️', unitClass: 'siege', era: 'medieval', cost: 200, cs: 35, rcs: 45, range: 2, mp: 2, sight: 2, maintenance: 3, techReq: 'castles', upgradesTo: 'bombard', desc: '中世纪重型攻城器械。' },
  bombard:         { id: 'bombard', name: '射石炮', icon: '💣', unitClass: 'siege', era: 'renaissance', cost: 280, cs: 45, rcs: 58, range: 2, mp: 2, sight: 2, maintenance: 4, techReq: 'gunpowder', resourceReq: 'niter', upgradesTo: 'artillery', desc: '文艺复兴攻城火炮。' },
  artillery:       { id: 'artillery', name: '重型大炮', icon: '🧨', unitClass: 'siege', era: 'modern', cost: 400, cs: 60, rcs: 82, range: 3, mp: 2, sight: 2, maintenance: 6, techReq: 'steel', desc: '现代 3 格超远射程重炮，对城市防线毁灭性打击！' },

  galley:          { id: 'galley', name: '桨帆船', icon: '⛵', unitClass: 'naval_melee', isNaval: true, era: 'ancient', cost: 65, cs: 30, mp: 3, sight: 2, maintenance: 1, techReq: 'sailing', desc: '近战海军单位。' },
};

const PROMOTIONS = {
  battlecry: { id: 'battlecry', name: '战吼',     desc: '对抗近战和远程单位 +7 战力', bonusVsLand: 7 },
  tortoise:  { id: 'tortoise',  name: '龟甲阵',   desc: '防御远程攻击 +10 战力', defVsRanged: 10 },
  volley:    { id: 'volley',    name: '齐射',     desc: '远程攻击陆地单位 +5 战力', rangedAtk: 5 },
  siege_exp: { id: 'siege_exp', name: '攻城专家', desc: '攻击城市与区域 +10 战力', vsCity: 10 },
  ambush:    { id: 'ambush',    name: '伏击',     desc: '全场景战斗力 +5', flatBonus: 5 },
  march:     { id: 'march',     name: '强行军',   desc: '移动力 +1，回血 +5', extraMp: 1, extraHeal: 5 },
};

exports.TERRAINS = TERRAINS;
exports.FEATURES = FEATURES;
exports.NATURAL_WONDERS = NATURAL_WONDERS;
exports.RESOURCES = RESOURCES;
exports.IMPROVEMENTS = IMPROVEMENTS;
exports.DISTRICTS = DISTRICTS;
exports.BUILDINGS = BUILDINGS;
exports.WONDERS = WONDERS;
exports.UNITS = UNITS;
exports.PROMOTIONS = PROMOTIONS;

  };

  __modules['data/policies.js'] = function (__require, exports, module) {
// 《文明6》8大政体 (至现代三大意识形态) 与 28张四色政策卡

const GOVERNMENTS = {
  chiefdom: {
    id: 'chiefdom', name: '酋邦', civicReq: null,
    slots: { military: 1, economic: 1, diplomatic: 0, wildcard: 0 },
    bonusDesc: '初始政体，无额外加成。', effects: {},
  },
  autocracy: {
    id: 'autocracy', name: '独裁', civicReq: 'political_philosophy',
    slots: { military: 2, economic: 1, diplomatic: 0, wildcard: 1 },
    bonusDesc: '首都全产出 +1；建造奇观 +10% 生产力。',
    effects: { capitalAllYield: 1, wonderProdPct: 0.10 },
  },
  oligarchy: {
    id: 'oligarchy', name: '寡头政治', civicReq: 'political_philosophy',
    slots: { military: 1, economic: 1, diplomatic: 1, wildcard: 1 },
    bonusDesc: '所有近战/抗骑兵单位 +4 战斗力；战斗经验 +20%。',
    effects: { meleeCombatBonus: 4, xpPct: 0.20 },
  },
  classical_republic: {
    id: 'classical_republic', name: '古典共和', civicReq: 'political_philosophy',
    slots: { military: 0, economic: 2, diplomatic: 1, wildcard: 1 },
    bonusDesc: '拥有区域的城市 +1 住房、+1 宜居度；伟人点数 +20%。',
    effects: { districtCityHousing: 1, districtCityAmenity: 1, gpMult: 0.20 },
  },
  monarchy: {
    id: 'monarchy', name: '君主制', civicReq: 'divine_right',
    slots: { military: 3, economic: 1, diplomatic: 1, wildcard: 1 },
    bonusDesc: '每级城墙 +1 住房与 +2 信仰；城邦影响力加速。',
    effects: { wallHousing: 1, wallFaith: 2 },
  },
  merchant_republic: {
    id: 'merchant_republic', name: '商业共和', civicReq: 'exploration',
    slots: { military: 1, economic: 2, diplomatic: 1, wildcard: 2 },
    bonusDesc: '商路容量 +2；金币购买折扣 15%；有区域的城市 +10% 生产力。',
    effects: { extraTradeRoutes: 2, goldDiscount: 0.15, districtProdPct: 0.10 },
  },
  democracy: {
    id: 'democracy', name: '民主制', civicReq: 'ideology',
    slots: { military: 1, economic: 3, diplomatic: 2, wildcard: 2 },
    bonusDesc: '【现代政体】金币购买折扣 25%；所有拥有区域的城市 +2 食物、+2 生产力；伟人点数 +30%！',
    effects: { goldDiscount: 0.25, districtFood: 2, districtProdFlat: 2, gpMult: 0.30 },
  },
  communism: {
    id: 'communism', name: '共产主义', civicReq: 'ideology',
    slots: { military: 3, economic: 3, diplomatic: 1, wildcard: 1 },
    bonusDesc: '【现代政体】全国所有城市 +15% 生产力、+10% 科技值，全军防御 +4！',
    effects: { empireProdPct: 0.15, empireSciPct: 0.10, meleeCombatBonus: 4 },
  },
  fascism: {
    id: 'fascism', name: '法西斯主义', civicReq: 'ideology',
    slots: { military: 4, economic: 1, diplomatic: 1, wildcard: 2 },
    bonusDesc: '【现代政体】所有战斗单位 +5 战斗力；生产军事单位 +40% 生产力！',
    effects: { allCombatBonus: 5, allUnitProdPct: 0.40 },
  },
};

const POLICIES = {
  // === 军事卡 (red) ===
  discipline: {
    id: 'discipline', name: '纪律', type: 'military', civicReq: 'code_of_laws',
    desc: '与蛮族战斗时 +5 战斗力。', effect: { vsBarbCS: 5 },
  },
  survey: {
    id: 'survey', name: '测量', type: 'military', civicReq: 'code_of_laws',
    desc: '侦察单位经验值翻倍 (+100%)。', effect: { reconXpMult: 2 },
  },
  agoge: {
    id: 'agoge', name: '斯巴达教育', type: 'military', civicReq: 'craftsmanship',
    desc: '生产陆地近战/远程/抗骑兵单位 +50% 生产力。', effect: { landUnitProdPct: 0.50 },
  },
  conscription: {
    id: 'conscription', name: '征兵', type: 'military', civicReq: 'state_workforce',
    desc: '所有单位维护费 -1 金币。', effect: { unitMaintReduction: 1 },
  },
  maneuver: {
    id: 'maneuver', name: '演习', type: 'military', civicReq: 'military_tradition',
    desc: '生产轻/重骑兵及坦克 +50% 生产力。', effect: { cavUnitProdPct: 0.50 },
  },
  limes: {
    id: 'limes', name: '壁垒', type: 'military', civicReq: 'defensive_tactics',
    desc: '建造城墙 +100% 生产力。', effect: { wallProdPct: 1.0 },
  },
  raid: {
    id: 'raid', name: '突袭', type: 'military', civicReq: 'military_training',
    desc: '攻城与近战单位攻城时 +5 战斗力。', effect: { vsCityCS: 5 },
  },
  chivalry: {
    id: 'chivalry', name: '骑士精神', type: 'military', civicReq: 'divine_right',
    desc: '生产中世纪及以上军事单位 +50% 生产力。', effect: { medievalUnitProdPct: 0.50 },
  },
  national_defense: {
    id: 'national_defense', name: '全民皆兵', type: 'military', civicReq: 'nationalism',
    desc: '所有战斗单位 +5 战斗力！', effect: { allCombatCS: 5 },
  },

  // === 经济卡 (yellow) ===
  urban_planning: {
    id: 'urban_planning', name: '城市规划', type: 'economic', civicReq: 'code_of_laws',
    desc: '所有城市 +1 生产力。', effect: { cityProd: 1 },
  },
  god_king: {
    id: 'god_king', name: '君主崇拜', type: 'economic', civicReq: 'code_of_laws',
    desc: '首都 +1 信仰值、+1 金币。', effect: { capitalFaith: 1, capitalGold: 1 },
  },
  ilkum: {
    id: 'ilkum', name: '伊尔库姆', type: 'economic', civicReq: 'craftsmanship',
    desc: '生产建造者 +30% 生产力。', effect: { builderProdPct: 0.30 },
  },
  colonization: {
    id: 'colonization', name: '殖民', type: 'economic', civicReq: 'early_empire',
    desc: '生产开拓者 +50% 生产力。', effect: { settlerProdPct: 0.50 },
  },
  corvee: {
    id: 'corvee', name: '徭役', type: 'economic', civicReq: 'state_workforce',
    desc: '建造世界奇观 +15% 生产力。', effect: { wonderProdPct: 0.15 },
  },
  caravansaries: {
    id: 'caravansaries', name: '商队旅馆', type: 'economic', civicReq: 'foreign_trade',
    desc: '所有商路 +2 金币。', effect: { tradeGold: 2 },
  },
  natural_philosophy: {
    id: 'natural_philosophy', name: '自然哲学', type: 'economic', civicReq: 'recorded_history',
    desc: '学院区域相邻加成翻倍 (+100%)。', effect: { doubleCampusAdj: true },
  },
  serfdom: {
    id: 'serfdom', name: '农奴制', type: 'economic', civicReq: 'feudalism',
    desc: '新训练的建造者额外 +2 次使用次数！', effect: { extraBuilderCharges: 2 },
  },
  town_charters: {
    id: 'town_charters', name: '城镇特许状', type: 'economic', civicReq: 'guilds',
    desc: '商业中心相邻加成翻倍 (+100%)。', effect: { doubleCommercialAdj: true },
  },
  craftsmen: {
    id: 'craftsmen', name: '工匠', type: 'economic', civicReq: 'guilds',
    desc: '工业区/商业行会相邻加成翻倍 (+100%)。', effect: { doubleIndustrialAdj: true },
  },
  meritocracy: {
    id: 'meritocracy', name: '精英政治', type: 'economic', civicReq: 'civil_service',
    desc: '每座专业区域为所在城市 +1 文化值。', effect: { culturePerDistrict: 1 },
  },
  colonial_taxes: {
    id: 'colonial_taxes', name: '殖民税收', type: 'economic', civicReq: 'exploration',
    desc: '非首都城市 +25% 金币与 +10% 生产力。', effect: { nonCapGoldPct: 0.25, nonCapProdPct: 0.10 },
  },
  rationalism: {
    id: 'rationalism', name: '理性主义', type: 'economic', civicReq: 'humanism',
    desc: '所有学院建筑（图书馆/大学/实验室）科技产出 +50%！', effect: { campusBuildingPct: 0.50 },
  },
  free_market: {
    id: 'free_market', name: '自由市场', type: 'economic', civicReq: 'enlightenment',
    desc: '所有商业中心建筑金币产出 +50%，全国每回合 +8 金币。', effect: { empireGold: 8 },
  },

  // === 外交卡 (green) ===
  charismatic_leader: {
    id: 'charismatic_leader', name: '魅力领袖', type: 'diplomatic', civicReq: 'political_philosophy',
    desc: '所有城市 +1 宜居度；每回合城邦影响力点数 +2。', effect: { cityAmenity: 1, envoyPts: 2 },
  },
  diplomatic_league: {
    id: 'diplomatic_league', name: '外交联盟', type: 'diplomatic', civicReq: 'political_philosophy',
    desc: '全国每回合 +2 文化、+2 金币、+1 城邦影响力。', effect: { empireCulture: 2, empireGold: 2, envoyPts: 1 },
  },

  // === 通配符卡 (purple) ===
  revelation: {
    id: 'revelation', name: '启示', type: 'wildcard', civicReq: 'mysticism',
    desc: '全国每回合 +2 信仰值、+1 科技值。', effect: { empireFaith: 2, empireScience: 1 },
  },
  inspiration_card: {
    id: 'inspiration_card', name: '科学灵感', type: 'wildcard', civicReq: 'recorded_history',
    desc: '每座学院额外 +2 科技与 +2 大科学家点数。', effect: { sciencePerCampus: 2, gsBonus: 2 },
  },
  integrated_space_cell: {
    id: 'integrated_space_cell', name: '太空竞赛', type: 'wildcard', civicReq: 'ideology',
    desc: '建造宇航中心及太空竞赛项目时 +30% 生产力！', effect: { spaceProdPct: 0.30 },
  },
};

const POLICY_LIST = Object.values(POLICIES);
const GOV_LIST = Object.values(GOVERNMENTS);

exports.GOVERNMENTS = GOVERNMENTS;
exports.POLICIES = POLICIES;
exports.POLICY_LIST = POLICY_LIST;
exports.GOV_LIST = GOV_LIST;

  };

  __modules['data/techs.js'] = function (__require, exports, module) {
// 《文明6》6大时代 36项完整科技与尤里卡(Eureka)触发条件

const ERAS = [
  { id: 'ancient',     name: '远古时代', col: 0 },
  { id: 'classical',   name: '古典时代', col: 1 },
  { id: 'medieval',    name: '中世纪',   col: 2 },
  { id: 'renaissance', name: '文艺复兴', col: 3 },
  { id: 'industrial',  name: '工业时代', col: 4 },
  { id: 'modern',      name: '现代纪元', col: 5 },
];

const TECHS = {
  // === 远古时代 ===
  pottery: {
    id: 'pottery', name: '制陶术', era: 'ancient', col: 0, row: 0, cost: 25,
    prereqs: [], unlocks: ['粮仓'], eurekaDesc: '基础科技',
  },
  animal_husbandry: {
    id: 'animal_husbandry', name: '畜牧业', era: 'ancient', col: 0, row: 1, cost: 25,
    prereqs: [], unlocks: ['牧场', '营地', '显示马资源'], eurekaDesc: '基础科技',
  },
  mining: {
    id: 'mining', name: '采矿业', era: 'ancient', col: 0, row: 2, cost: 25,
    prereqs: [], unlocks: ['矿山', '采石场', '砍伐森林'], eurekaDesc: '基础科技',
  },
  sailing: {
    id: 'sailing', name: '航海术', era: 'ancient', col: 0, row: 3, cost: 50,
    prereqs: [], unlocks: ['渔船', '桨帆船'], eurekaDesc: '在海岸旁建立城市', eurekaId: 'found_coast_city',
  },
  astrology: {
    id: 'astrology', name: '占星术', era: 'ancient', col: 0, row: 4, cost: 50,
    prereqs: [], unlocks: ['圣地', '神祠', '巨石阵'], eurekaDesc: '发现一处自然奇观', eurekaId: 'find_natural_wonder',
  },

  irrigation: {
    id: 'irrigation', name: '灌溉', era: 'ancient', col: 1, row: 0, cost: 50,
    prereqs: ['pottery'], unlocks: ['种植园', '空中花园', '清除沼泽'], eurekaDesc: '建造 1 座农场', eurekaId: 'build_farm',
  },
  writing: {
    id: 'writing', name: '写作', era: 'ancient', col: 1, row: 1, cost: 50,
    prereqs: ['pottery'], unlocks: ['学院', '图书馆'], eurekaDesc: '遇见另一个文明', eurekaId: 'meet_civ',
  },
  archery: {
    id: 'archery', name: '箭术', era: 'ancient', col: 1, row: 2, cost: 50,
    prereqs: ['animal_husbandry'], unlocks: ['弓箭手'], eurekaDesc: '用投石兵击杀单位', eurekaId: 'slinger_kill',
  },
  masonry: {
    id: 'masonry', name: '砌砖', era: 'ancient', col: 1, row: 3, cost: 80,
    prereqs: ['mining'], unlocks: ['远古城墙', '攻城槌', '金字塔'], eurekaDesc: '建造 1 座采石场', eurekaId: 'build_quarry',
  },
  bronze_working: {
    id: 'bronze_working', name: '青铜铸造', era: 'ancient', col: 1, row: 4, cost: 80,
    prereqs: ['mining'], unlocks: ['军营', '兵营', '枪兵', '显示铁'], eurekaDesc: '击杀 3 个蛮族单位', eurekaId: 'kill_3_barbs',
  },
  wheel: {
    id: 'wheel', name: '车轮', era: 'ancient', col: 1, row: 5, cost: 80,
    prereqs: ['mining', 'animal_husbandry'], unlocks: ['水磨', '重型战车', '战车射手'], eurekaDesc: '建造 1 座矿山', eurekaId: 'build_mine',
  },

  // === 古典时代 ===
  celestial_navigation: {
    id: 'celestial_navigation', name: '天文导航', era: 'classical', col: 2, row: 0, cost: 120,
    prereqs: ['sailing', 'astrology'], unlocks: ['港口', '灯塔'], eurekaDesc: '改良海洋资源', eurekaId: 'build_fishing_boat',
  },
  currency: {
    id: 'currency', name: '货币', era: 'classical', col: 2, row: 1, cost: 120,
    prereqs: ['writing'], unlocks: ['商业中心', '市场'], eurekaDesc: '建立 1 条商路', eurekaId: 'make_trade_route',
  },
  horseback_riding: {
    id: 'horseback_riding', name: '骑马', era: 'classical', col: 2, row: 2, cost: 120,
    prereqs: ['archery'], unlocks: ['骑手'], eurekaDesc: '建造 1 座牧场', eurekaId: 'build_pasture',
  },
  iron_working: {
    id: 'iron_working', name: '炼铁术', era: 'classical', col: 2, row: 3, cost: 120,
    prereqs: ['bronze_working'], unlocks: ['剑客', '罗马军团'], eurekaDesc: '建造 1 座铁矿', eurekaId: 'improve_iron',
  },
  shipbuilding: {
    id: 'shipbuilding', name: '造船术', era: 'classical', col: 2, row: 4, cost: 160,
    prereqs: ['sailing'], unlocks: ['单位浅海下水能力'], eurekaDesc: '建成 1 座港口', eurekaId: 'build_harbor',
  },

  mathematics: {
    id: 'mathematics', name: '数学', era: 'classical', col: 3, row: 1, cost: 180,
    prereqs: ['currency'], unlocks: ['佩特拉古城'], eurekaDesc: '建成 3 种不同专业区域', eurekaId: 'three_districts',
  },
  construction: {
    id: 'construction', name: '建造', era: 'classical', col: 3, row: 2, cost: 180,
    prereqs: ['masonry', 'horseback_riding'], unlocks: ['伐木场'], eurekaDesc: '建成 3 座改良设施', eurekaId: 'three_improvements',
  },
  engineering: {
    id: 'engineering', name: '工程', era: 'classical', col: 3, row: 3, cost: 180,
    prereqs: ['wheel', 'masonry'], unlocks: ['投石车', '罗马浴场'], eurekaDesc: '建成远古城墙', eurekaId: 'build_walls',
  },

  // === 中世纪 ===
  apprenticeship: {
    id: 'apprenticeship', name: '学徒制', era: 'medieval', col: 4, row: 0, cost: 260,
    prereqs: ['currency', 'horseback_riding'], unlocks: ['工业区', '工作坊', '商业行会', '披甲战士'], eurekaDesc: '建造 3 座矿山', eurekaId: 'three_mines',
  },
  machinery: {
    id: 'machinery', name: '机械', era: 'medieval', col: 4, row: 1, cost: 280,
    prereqs: ['iron_working', 'engineering'], unlocks: ['弩手', '虎蹲炮', '伐木场+1锤'], eurekaDesc: '拥有 3 个弓箭手', eurekaId: 'three_archers',
  },
  education: {
    id: 'education', name: '教育', era: 'medieval', col: 4, row: 2, cost: 300,
    prereqs: ['mathematics'], unlocks: ['大学', '牛津大学'], eurekaDesc: '建成 2 座图书馆', eurekaId: 'two_libraries',
  },
  stirrups: {
    id: 'stirrups', name: '马镫', era: 'medieval', col: 4, row: 3, cost: 300,
    prereqs: ['horseback_riding'], unlocks: ['骑士', '牧场+1粮'], eurekaDesc: '完成封建主义市政', eurekaId: 'civic_feudalism',
  },
  military_tactics: {
    id: 'military_tactics', name: '军事战术', era: 'medieval', col: 4, row: 4, cost: 280,
    prereqs: ['mathematics'], unlocks: ['长矛兵', '日本武士'], eurekaDesc: '使用枪兵击杀单位', eurekaId: 'spearman_kill',
  },
  castles: {
    id: 'castles', name: '城堡', era: 'medieval', col: 5, row: 2, cost: 340,
    prereqs: ['construction', 'engineering'], unlocks: ['中世纪城墙', '抛石机'], eurekaDesc: '6槽政体或2座城墙', eurekaId: 'six_slot_gov',
  },

  // === 文艺复兴 ===
  gunpowder: {
    id: 'gunpowder', name: '火药', era: 'renaissance', col: 6, row: 1, cost: 430,
    prereqs: ['apprenticeship', 'military_tactics'], unlocks: ['火枪手', '射石炮', '显示硝石'], eurekaDesc: '建成兵工厂', eurekaId: 'build_armory',
  },
  banking: {
    id: 'banking', name: '银行业', era: 'renaissance', col: 6, row: 2, cost: 430,
    prereqs: ['education', 'stirrups'], unlocks: ['银行', '紫禁城'], eurekaDesc: '建成 2 座市场', eurekaId: 'two_markets',
  },
  cartography: {
    id: 'cartography', name: '制图学', era: 'renaissance', col: 6, row: 3, cost: 430,
    prereqs: ['shipbuilding'], unlocks: ['单位跨越深海', '渔船+2金'], eurekaDesc: '建成 2 座港口', eurekaId: 'two_harbors',
  },

  // === 工业时代 ===
  industrialization: {
    id: 'industrialization', name: '工业化', era: 'industrial', col: 7, row: 0, cost: 560,
    prereqs: ['apprenticeship'], unlocks: ['工厂', '鲁尔山谷', '显示煤炭', '矿山+1锤'], eurekaDesc: '建成 2 座工作坊', eurekaId: 'two_workshops',
  },
  scientific_theory: {
    id: 'scientific_theory', name: '科学理论', era: 'industrial', col: 7, row: 1, cost: 580,
    prereqs: ['education', 'banking'], unlocks: ['研究实验室', '学院+25%科技'], eurekaDesc: '建成 2 座大学', eurekaId: 'two_universities',
  },
  rifling: {
    id: 'rifling', name: '膛线', era: 'industrial', col: 7, row: 2, cost: 580,
    prereqs: ['gunpowder'], unlocks: ['线列步兵', '野战加农炮'], eurekaDesc: '改良硝石资源', eurekaId: 'improve_niter',
  },
  economics: {
    id: 'economics', name: '经济学', era: 'industrial', col: 7, row: 3, cost: 580,
    prereqs: ['banking', 'cartography'], unlocks: ['证券交易所', '大本钟'], eurekaDesc: '建成 2 座银行', eurekaId: 'two_banks',
  },

  // === 现代纪元 ===
  steel: {
    id: 'steel', name: '钢铁', era: 'modern', col: 8, row: 0, cost: 720,
    prereqs: ['industrialization', 'rifling'], unlocks: ['大炮', '城市自动城防升级'], eurekaDesc: '建成 1 座工厂', eurekaId: 'build_factory',
  },
  combustion: {
    id: 'combustion', name: '内燃机', era: 'modern', col: 8, row: 1, cost: 760,
    prereqs: ['industrialization', 'rifling'], unlocks: ['坦克', '现代步兵', '显示石油'], eurekaDesc: '改良煤炭资源', eurekaId: 'improve_coal',
  },
  chemistry: {
    id: 'chemistry', name: '化学', era: 'modern', col: 8, row: 2, cost: 760,
    prereqs: ['scientific_theory', 'economics'], unlocks: ['研究实验室产出+4'], eurekaDesc: '招募任意 1 位伟人', eurekaId: 'recruit_gp',
  },
  rocketry: {
    id: 'rocketry', name: '火箭研究', era: 'modern', col: 9, row: 1, cost: 920,
    prereqs: ['steel', 'combustion', 'chemistry'], unlocks: ['宇航中心', '地球卫星/登月/火星殖民项目'], eurekaDesc: '建成 2 座研究实验室', eurekaId: 'two_labs',
  },
};

const TECH_LIST = Object.values(TECHS);

exports.ERAS = ERAS;
exports.TECHS = TECHS;
exports.TECH_LIST = TECH_LIST;

  };

  __modules['data/worldSystems.js'] = function (__require, exports, module) {
// 《文明6》万神殿、城邦(使者/宗主国)、伟人招募池、航天竞赛项目

const PANTHEONS = {
  religious_settlements: {
    id: 'religious_settlements', name: '宗教移民', icon: '🚩',
    desc: '立即在首都免费获得 1 名开拓者，所有城市边界扩张速度 +15%！',
  },
  fertility_rites: {
    id: 'fertility_rites', name: '丰产仪式', icon: '🌾',
    desc: '立即在首都获得 1 名建造者，所有城市人口成长速度 +15%！',
  },
  god_of_the_forge: {
    id: 'god_of_the_forge', name: '锻造之神', icon: '⚒️',
    desc: '生产远古和古典军事单位 +25% 生产力！',
  },
  dance_of_the_aurora: {
    id: 'dance_of_the_aurora', name: '极光之舞', icon: '❄️',
    desc: '圣地从每个相邻冻土地块获得 +1 信仰相邻加成；全国每回合 +2 信仰。',
  },
  desert_folklore: {
    id: 'desert_folklore', name: '沙漠民俗', icon: '🏜️',
    desc: '圣地从每个相邻沙漠地块获得 +1 信仰相邻加成；沙漠地块 +1 信仰。',
  },
  god_of_the_sea: {
    id: 'god_of_the_sea', name: '大海之神', icon: '⚓',
    desc: '所有渔船改良设施额外 +1 生产力、+1 食物！',
  },
};

const CITY_STATES = [
  {
    id: 'geneva', name: '日内瓦', type: 'scientific', icon: '🔬', color: '#0284c7',
    envoy1: '首都 +2 科技值',
    envoy3: '每座学院 +2 科技值',
    envoy6: '每座学院再 +2 科技值',
    suzerainDesc: '【宗主国特权】未处于与主要文明交战状态时，全国科技值 +15%！',
  },
  {
    id: 'zanzibar', name: '桑给巴尔', type: 'trade', icon: '💰', color: '#ca8a04',
    envoy1: '首都 +4 金币',
    envoy3: '每座商业中心 +4 金币',
    envoy6: '每座商业中心再 +4 金币',
    suzerainDesc: '【宗主国特权】独享肉桂与丁香奢侈品，全国所有城市永久 +2 宜居度！',
  },
  {
    id: 'hongkong', name: '香港', type: 'industrial', icon: '⚙️', color: '#ea580c',
    envoy1: '首都 +2 生产力',
    envoy3: '每座工业区 +2 生产力',
    envoy6: '每座工业区再 +2 生产力',
    suzerainDesc: '【宗主国特权】全国建造城市项目与太空竞赛项目 +20% 生产力！',
  },
  {
    id: 'carthage', name: '迦太基', type: 'militaristic', icon: '⚔️', color: '#dc2626',
    envoy1: '首都训练单位 +2 生产力',
    envoy3: '每座军营训练单位 +2 生产力',
    envoy6: '全国所有城市 +1 生产力',
    suzerainDesc: '【宗主国特权】每建成 1 座军营额外提供 +1 商路容量，军事单位 +3 战斗力！',
  },
  {
    id: 'bologna', name: '博洛尼亚', type: 'scientific', icon: '🎓', color: '#38bdf8',
    envoy1: '首都 +2 科技值',
    envoy3: '每座学院 +2 科技值',
    envoy6: '每座剧院广场 +2 文化值',
    suzerainDesc: '【宗主国特权】所有已建成建筑的区域额外 +2 对应伟人点数！',
  },
  {
    id: 'auckland', name: '奥克兰', type: 'industrial', icon: '⚓', color: '#14b8a6',
    envoy1: '首都 +2 生产力',
    envoy3: '每座工业区/港口 +2 生产力',
    envoy6: '每座工业区/港口再 +2 生产力',
    suzerainDesc: '【宗主国特权】全国所有浅海地块额外 +1 生产力（工业时代后再 +1）！',
  },
];

const GREAT_PEOPLE_POOL = [
  // 大科学家
  {
    id: 'hypatia', type: 'scientist', name: '希帕提娅', era: 'classical', cost: 60, icon: '🔭',
    desc: '立即为首都免费建成图书馆，且全国所有图书馆额外 +1 科技！',
    effect: { freeBuilding: 'library', globalLibSci: 1 },
  },
  {
    id: 'newton', type: 'scientist', name: '艾萨克·牛顿', era: 'renaissance', cost: 130, icon: '🍎',
    desc: '立即免费建造图书馆与大学，全国所有大学额外 +2 科技值！',
    effect: { freeBuilding: 'university', globalUniSci: 2 },
  },
  {
    id: 'einstein', type: 'scientist', name: '阿尔伯特·爱因斯坦', era: 'modern', cost: 240, icon: '⚛️',
    desc: '触发 2 项随机现代科技尤里卡，全国研究实验室额外 +4 科技！',
    effect: { randomEurekas: 2, globalLabSci: 4 },
  },
  // 大工程师
  {
    id: 'imhotep', type: 'engineer', name: '伊姆霍特普', era: 'classical', cost: 60, icon: '📐',
    desc: '立即为当前城市在建项目（含奇观）注入 +220 生产力！',
    effect: { instantProd: 220 },
  },
  {
    id: 'davinci', type: 'engineer', name: '列奥纳多·达·芬奇', era: 'renaissance', cost: 130, icon: '⚙️',
    desc: '立即触发 1 项现代科技尤里卡，且全国所有工作坊额外 +3 文化！',
    effect: { randomEurekas: 1, globalWorkshopCulture: 3 },
  },
  {
    id: 'sagan', type: 'engineer', name: '卡尔·萨根', era: 'modern', cost: 240, icon: '🚀',
    desc: '立即为太空竞赛项目注入 +600 生产力！',
    effect: { instantProd: 600 },
  },
  // 大商业家
  {
    id: 'marco_polo', type: 'merchant', name: '马可·波罗', era: 'medieval', cost: 80, icon: '🧭',
    desc: '立即获得 250 金币、+1 商路容量并赠送 1 名免费商人！',
    effect: { gold: 250, extraTradeCap: 1, freeUnit: 'trader' },
  },
  {
    id: 'adam_smith', type: 'merchant', name: '亚当·斯密', era: 'industrial', cost: 180, icon: '🏦',
    desc: '立即获得 500 金币，且永久为帝国增加 +1 个经济政策槽位！',
    effect: { gold: 500, extraEconSlot: 1 },
  },
  // 大将军
  {
    id: 'sun_tzu', type: 'general', name: '孙子', era: 'classical', cost: 60, icon: '📜',
    desc: '《孙子兵法》：全国所有战斗单位永久 +4 战斗力，并立即获得 100 文化！',
    effect: { permanentCS: 4, instantCulture: 100 },
  },
  {
    id: 'napoleon', type: 'general', name: '拿破仑', era: 'industrial', cost: 180, icon: '🎖️',
    desc: '全国所有战斗单位永久 +5 战斗力、+1 移动力！',
    effect: { permanentCS: 5, extraUnitMp: 1 },
  },
];

const SPACE_PROJECTS = [
  {
    id: 'earth_satellite', name: '发射地球卫星', icon: '🛰️', cost: 360, prereq: null,
    desc: '科技胜利第 1 阶段：揭开全地图所有迷雾！',
  },
  {
    id: 'moon_landing', name: '实施载人登月', icon: '🌕', cost: 480, prereq: 'earth_satellite',
    desc: '科技胜利第 2 阶段：立即获得等同于 5 倍每回合科技值的巨额文化！',
  },
  {
    id: 'mars_colony', name: '建立火星殖民地', icon: '🚀', cost: 620, prereq: 'moon_landing',
    desc: '科技胜利最终阶段：完成后立即赢得【科技胜利】！',
  },
];

exports.PANTHEONS = PANTHEONS;
exports.CITY_STATES = CITY_STATES;
exports.GREAT_PEOPLE_POOL = GREAT_PEOPLE_POOL;
exports.SPACE_PROJECTS = SPACE_PROJECTS;

  };

  __modules['engine/gameState.js'] = function (__require, exports, module) {
// 《文明6》完整游戏状态机 v2
// 包含：6时代科技/市政、万神殿与信仰购买、城邦使者与宗主国、伟人点数与招募激活、三阶段航天科技胜利、自动存档序列化

const { hexKey, hexDistance, getNeighbors, getHexesInRange, hasLineOfSight, computeReachableTiles, reconstructPath, findPathToHex, estimatePathTurns } = __require('core/hex.js');
const { sound } = __require('core/audio.js');
const { CIVILIZATIONS, CIV_LIST } = __require('data/civilizations.js');
const { TECHS, TECH_LIST } = __require('data/techs.js');
const { CIVICS, CIVIC_LIST } = __require('data/civics.js');
const { GOVERNMENTS, POLICIES } = __require('data/policies.js');
const { RESOURCES, IMPROVEMENTS, DISTRICTS, BUILDINGS, WONDERS, UNITS, FEATURES, NATURAL_WONDERS } = __require('data/entities.js');
const { PANTHEONS, CITY_STATES, GREAT_PEOPLE_POOL, SPACE_PROJECTS } = __require('data/worldSystems.js');
const { generateMap, MAP_TYPES } = __require('engine/mapgen.js');
const { computeCityStats, calcCombatPreview, civHasPolicy, getWaterQuality, isResourceVisible, getCityPopDistrictCount } = __require('engine/rules.js');

const GAME_SPEEDS = {
  online:   { id: 'online',   name: '联机速度 (极快)', costMult: 0.55, maxTurns: 200 },
  quick:    { id: 'quick',    name: '快速 (0.75×)',   costMult: 0.75, maxTurns: 250 },
  standard: { id: 'standard', name: '标准 (1.0×)',    costMult: 1.00, maxTurns: 300 },
  epic:     { id: 'epic',     name: '史诗 (1.4×)',    costMult: 1.40, maxTurns: 400 },
};



const DIFFICULTIES = {
  settler: { id: 'settler', name: '开拓者', aiYieldMult: 0.85, aiExtraSettlers: 0, aiExtraWarriors: 0 },
  prince:  { id: 'prince',  name: '王子',   aiYieldMult: 1.00, aiExtraSettlers: 0, aiExtraWarriors: 1 },
  king:    { id: 'king',    name: '国王',   aiYieldMult: 1.25, aiExtraSettlers: 1, aiExtraWarriors: 2 },
  deity:   { id: 'deity',   name: '神标',   aiYieldMult: 1.60, aiExtraSettlers: 1, aiExtraWarriors: 3 },
};

const MAP_SIZES = {
  small:    { id: 'small',    name: '小地图 (40×26)',   width: 40, height: 26 },
  standard: { id: 'standard', name: '标准大世界 (54×34)', width: 54, height: 34 },
  large:    { id: 'large',    name: '宏伟大陆 (68×42)', width: 68, height: 42 },
  huge:     { id: 'huge',     name: '史诗巨图 (84×52)', width: 84, height: 52 },
};

class GameState {
  constructor() {
    this.mapWidth = 54;
    this.mapHeight = 34;
    this.turn = 1;
    this.difficulty = 'prince';
    this.gameSpeed = 'standard';
    this.mapType = 'continents';
    this.seed = 0;
    this.tiles = [];
    this.civs = [];
    this.cities = [];
    this.cityStates = []; // { id, name, type, icon, color, col, row, envoys: {civId: count}, metBy: [] }
    this.units = [];
    this.tradeRoutes = [];
    this.diplomacy = {};
    this.barbCamps = [];
    this.claimedPantheons = [];
    this.claimedGreatPeople = [];
    this.events = [];
    this.floatingTexts = [];
    this.nextUnitId = 1;
    this.nextCityId = 1;
    this.winner = null;
  }

  initNewGame({
    playerCivKey = 'china',
    mapSize = 'standard',
    mapType = 'continents',
    difficulty = 'prince',
    gameSpeed = 'standard',
    aiCount = 4,
    cityStateCount = 6,
    noBarbarians = false,
    seed = Date.now(),
  }) {
    const size = MAP_SIZES[mapSize] || MAP_SIZES.standard;
    this.mapWidth = size.width;
    this.mapHeight = size.height;
    this.turn = 1;
    this.difficulty = difficulty;
    this.gameSpeed = gameSpeed;
    this.mapType = mapType;
    this.seed = seed;
    this.tiles = [];
    this.civs = [];
    this.cities = [];
    this.cityStates = [];
    this.units = [];
    this.tradeRoutes = [];
    this.diplomacy = {};
    this.barbCamps = [];
    this.claimedPantheons = [];
    this.claimedGreatPeople = [];
    this.events = [];
    this.floatingTexts = [];
    this.nextUnitId = 1;
    this.nextCityId = 1;
    this.winner = null;

    const totalCivs = Math.min(CIV_LIST.length, Math.max(2, aiCount + 1));
    const csCnt = Math.min(CITY_STATES.length, Math.max(0, Number(cityStateCount)));
    const { tiles, startPositions, csPositions, barbCamps } = generateMap(this.mapWidth, this.mapHeight, totalCivs, csCnt, seed, mapType, Boolean(noBarbarians));
    this.tiles = tiles;

    const others = CIV_LIST.filter((c) => c.id !== playerCivKey).sort(() => Math.random() - 0.5);
    const chosenKeys = [playerCivKey, ...others.slice(0, totalCivs - 1).map((c) => c.id)];
    const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.prince;

    chosenKeys.forEach((civKey, idx) => {
      this.civs.push({
        id: idx, civKey, isHuman: idx === 0, alive: true,
        gold: 50, faith: 0,
        sciencePerTurn: 2, culturePerTurn: 1, goldPerTurn: 0, faithPerTurn: 0,
        currentTech: null, techProgress: {}, researchedTechs: [], eurekas: {},
        currentCivic: 'code_of_laws', civicProgress: {}, researchedCivics: [], inspirations: {},
        government: 'chiefdom', policies: [], canChangePoliciesFree: false,
        pantheon: null,
        availableEnvoys: 0,
        influenceStored: 0,
        gpPoints: { scientist: 0, engineer: 0, merchant: 0, general: 0 },
        gpBonuses: {}, // 伟人永久增益
        recruitedGPs: [],
        spaceProjectsDone: [], // ['earth_satellite', 'moon_landing', 'mars_colony']
        explored: new Array(this.mapWidth * this.mapHeight).fill(0),
        cityNameIdx: 0, maxMeleeCs: 20, luxuryAmenities: 0,
        strategic: { horses: 0, iron: 0, niter: 0, coal: 0, oil: 0 },
        stats: { barbKills: 0, improvementsBuilt: 0, farmsBuilt: 0, minesBuilt: 0, exploredCount: 0 },
      });

      const sp = startPositions[idx] || this.tiles.find((t) => t.terrain === 'grassland' && t.elevation !== 'mountain');
      if (sp) {
        this.spawnUnit(idx, 'settler', sp.col, sp.row);
        const nb = getNeighbors(sp.col, sp.row, this.mapWidth, this.mapHeight)
          .map((n) => this.getTile(n.col, n.row))
          .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain');
        this.spawnUnit(idx, 'warrior', nb ? nb.col : sp.col, nb ? nb.row : sp.row);

        if (idx > 0) {
          for (let k = 0; k < diff.aiExtraWarriors; k++) {
            const spot = getNeighbors(sp.col, sp.row, this.mapWidth, this.mapHeight)
              .map((n) => this.getTile(n.col, n.row))
              .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain' && !this.getCombatUnitAt(t.col, t.row));
            if (spot) this.spawnUnit(idx, 'warrior', spot.col, spot.row);
          }
          if (diff.aiExtraSettlers > 0) {
            const spot = getNeighbors(sp.col, sp.row, this.mapWidth, this.mapHeight)
              .map((n) => this.getTile(n.col, n.row))
              .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain' && !this.getCivilianUnitAt(t.col, t.row));
            if (spot) this.spawnUnit(idx, 'settler', spot.col, spot.row);
          }
        }
      }
    });

    // 初始化 4 座独立城邦
    csPositions.forEach((tile, i) => {
      const def = CITY_STATES[i];
      if (!def || !tile) return;
      tile.ownerCsId = def.id;
      tile.feature = null;
      tile.road = true;
      for (const n of getNeighbors(tile.col, tile.row, this.mapWidth, this.mapHeight)) {
        const nt = this.getTile(n.col, n.row);
        if (nt && nt.ownerCivId === null && nt.ownerCsId === null) nt.ownerCsId = def.id;
      }
      this.cityStates.push({
        ...def,
        col: tile.col, row: tile.row,
        envoys: {},
        metBy: [],
      });
    });

    // 蛮族营地
    for (const cTile of barbCamps) {
      this.barbCamps.push({ col: cTile.col, row: cTile.row, alerted: false, spawnTimer: 4 });
      this.spawnUnit(-1, 'warrior', cTile.col, cTile.row);
      const nb = getNeighbors(cTile.col, cTile.row, this.mapWidth, this.mapHeight)
        .map((n) => this.getTile(n.col, n.row))
        .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain' && !this.getCombatUnitAt(t.col, t.row));
      if (nb) {
        const scout = this.spawnUnit(-1, 'scout', nb.col, nb.row);
        scout.homeCamp = { col: cTile.col, row: cTile.row };
      }
    }

    this.recomputeAllVisibility();
    this.recomputeAllCivYields();
    this.addEvent('欢迎来到《文明VI 桌面复刻版 v2》！建立首都、探索城邦与部落村庄，开启 6 时代史诗征程！', 'goody');
  }

  // --- 基础查询 ---
  getSpeedMult() { return GAME_SPEEDS[this.gameSpeed]?.costMult || 1.0; }
  getTechCost(id) { return Math.max(10, Math.round((TECHS[id]?.cost || 50) * this.getSpeedMult())); }
  getCivicCost(id) { return Math.max(10, Math.round((CIVICS[id]?.cost || 40) * this.getSpeedMult())); }
  getTile(col, row) {
    if (col < 0 || col >= this.mapWidth || row < 0 || row >= this.mapHeight) return null;
    return this.tiles[row * this.mapWidth + col];
  }
  getCityAt(col, row) { return this.cities.find((c) => c.col === col && c.row === row) || null; }
  getCityById(id) { return this.cities.find((c) => c.id === id) || null; }
  getCityStateAt(col, row) { return this.cityStates.find((cs) => cs.col === col && cs.row === row) || null; }
  getUnitsAt(col, row) { return this.units.filter((u) => u.col === col && u.row === row); }
  getCombatUnitAt(col, row) { return this.units.find((u) => u.col === col && u.row === row && !u.isCivilian) || null; }
  getCivilianUnitAt(col, row) { return this.units.find((u) => u.col === col && u.row === row && u.isCivilian) || null; }
  getUnitById(id) { return this.units.find((u) => u.id === id) || null; }
  civHasTech(civId, techId) { return Boolean(this.civs[civId]?.researchedTechs.includes(techId)); }
  civHasCivic(civId, civicId) { return Boolean(this.civs[civId]?.researchedCivics.includes(civicId)); }
  civHasWonder(civId, wonderId) { return this.cities.some((c) => c.civId === civId && c.wonders.includes(wonderId)); }
  isWonderBuiltAnywhere(wonderId) { return this.cities.some((c) => c.wonders.includes(wonderId)); }

  // --- 城邦使者与宗主国 ---
  getEnvoysIn(civId, csId) {
    const cs = this.cityStates.find((x) => x.id === csId);
    return cs?.envoys?.[civId] || 0;
  }
  getSuzerainOf(csId) {
    const cs = this.cityStates.find((x) => x.id === csId);
    if (!cs) return null;
    let bestCiv = null, bestVal = 2, tie = false; // 至少 3 名使者方可成为宗主国
    for (const [cid, count] of Object.entries(cs.envoys || {})) {
      if (count > bestVal) { bestVal = count; bestCiv = Number(cid); tie = false; }
      else if (count === bestVal && count >= 3) { tie = true; }
    }
    return tie ? null : bestCiv;
  }
  isSuzerainOf(civId, csId) {
    return this.getSuzerainOf(csId) === civId;
  }
  sendEnvoy(civId, csId) {
    const civ = this.civs[civId];
    const cs = this.cityStates.find((x) => x.id === csId);
    if (!civ || !cs || civ.availableEnvoys <= 0 || !cs.metBy.includes(civId)) return false;
    const prevSuz = this.getSuzerainOf(csId);
    civ.availableEnvoys -= 1;
    cs.envoys[civId] = (cs.envoys[civId] || 0) + 1;
    const newSuz = this.getSuzerainOf(csId);
    if (civId === 0) {
      sound.click();
      if (newSuz === 0 && prevSuz !== 0) {
        sound.eureka();
        this.addEvent(`👑 你成为了城邦【${cs.name}】的宗主国！${cs.suzerainDesc}`, 'goody');
      }
    }
    this.recomputeAllCivYields();
    return true;
  }

  // --- 万神殿 ---
  canChoosePantheon(civId) {
    const civ = this.civs[civId];
    return Boolean(civ && !civ.pantheon && civ.faith >= 25 && Object.keys(PANTHEONS).some((k) => !this.claimedPantheons.includes(k)));
  }
  choosePantheon(civId, pantheonId) {
    const civ = this.civs[civId];
    const p = PANTHEONS[pantheonId];
    if (!civ || !p || civ.pantheon || this.claimedPantheons.includes(pantheonId) || civ.faith < 25) return false;
    civ.pantheon = pantheonId;
    this.claimedPantheons.push(pantheonId);
    const cap = this.cities.find((c) => c.civId === civId && c.isCapital) || this.cities.find((c) => c.civId === civId);
    if (cap) {
      if (pantheonId === 'religious_settlements') this.spawnUnit(civId, 'settler', cap.col, cap.row);
      if (pantheonId === 'fertility_rites') this.spawnUnit(civId, 'builder', cap.col, cap.row);
    }
    if (civId === 0) {
      sound.eureka();
      this.addEvent(`🕊️ 创立万神殿【${p.name}】：${p.desc}`, 'goody');
    }
    this.recomputeAllCivYields();
    return true;
  }

  // --- 伟人招募与激活 ---
  getNextGreatPerson(type) {
    return GREAT_PEOPLE_POOL.find((gp) => gp.type === type && !this.claimedGreatPeople.includes(gp.id)) || null;
  }
  canRecruitGreatPerson(civId, type) {
    const civ = this.civs[civId];
    const gp = this.getNextGreatPerson(type);
    if (!civ || !gp) return false;
    return (civ.gpPoints[type] || 0) >= gp.cost;
  }
  recruitGreatPerson(civId, type, useFaith = false) {
    const civ = this.civs[civId];
    const gp = this.getNextGreatPerson(type);
    if (!civ || !gp) return false;
    if (useFaith) {
      const rem = Math.max(0, gp.cost - (civ.gpPoints[type] || 0));
      const faithCost = Math.max(40, Math.round(rem * 2.2));
      if (civ.faith < faithCost) return false;
      civ.faith -= faithCost;
    } else {
      if ((civ.gpPoints[type] || 0) < gp.cost) return false;
    }

    civ.gpPoints[type] = 0;
    this.claimedGreatPeople.push(gp.id);
    civ.recruitedGPs.push(gp.id);

    // 立即发动伟人能力
    const ef = gp.effect || {};
    const cap = this.cities.find((c) => c.civId === civId && c.isCapital) || this.cities.find((c) => c.civId === civId);
    if (ef.freeBuilding && cap) {
      if (ef.freeBuilding === 'university' && !cap.buildings.includes('library')) this._completeBuilding(cap, 'library');
      this._completeBuilding(cap, ef.freeBuilding);
    }
    if (ef.globalLibSci) civ.gpBonuses.globalLibSci = (civ.gpBonuses.globalLibSci || 0) + ef.globalLibSci;
    if (ef.globalUniSci) civ.gpBonuses.globalUniSci = (civ.gpBonuses.globalUniSci || 0) + ef.globalUniSci;
    if (ef.globalLabSci) civ.gpBonuses.globalLabSci = (civ.gpBonuses.globalLabSci || 0) + ef.globalLabSci;
    if (ef.globalWorkshopCulture) civ.gpBonuses.globalWorkshopCulture = (civ.gpBonuses.globalWorkshopCulture || 0) + ef.globalWorkshopCulture;
    if (ef.instantProd && cap?.production) cap.production.progress += ef.instantProd;
    if (ef.gold) civ.gold += ef.gold;
    if (ef.extraTradeCap) civ.gpBonuses.extraTradeCap = (civ.gpBonuses.extraTradeCap || 0) + ef.extraTradeCap;
    if (ef.freeUnit && cap) this.spawnUnit(civId, ef.freeUnit, cap.col, cap.row);
    if (ef.extraEconSlot) civ.gpBonuses.extraEconSlot = (civ.gpBonuses.extraEconSlot || 0) + ef.extraEconSlot;
    if (ef.permanentCS) civ.gpBonuses.permanentCS = (civ.gpBonuses.permanentCS || 0) + ef.permanentCS;
    if (ef.extraUnitMp) {
      civ.gpBonuses.extraUnitMp = (civ.gpBonuses.extraUnitMp || 0) + ef.extraUnitMp;
      this.units.filter((u) => u.civId === civId && !u.isCivilian).forEach((u) => { u.maxMp += ef.extraUnitMp; });
    }
    if (ef.instantCulture && civ.currentCivic) {
      civ.civicProgress[civ.currentCivic] = (civ.civicProgress[civ.currentCivic] || 0) + ef.instantCulture;
    }
    if (ef.randomEurekas) {
      const pool = TECH_LIST.filter((t) => !civ.researchedTechs.includes(t.id) && !civ.eurekas[t.id] && t.eurekaId);
      for (let i = 0; i < Math.min(ef.randomEurekas, pool.length); i++) this.triggerEureka(civId, pool[i].id);
    }

    this.triggerEureka(civId, 'chemistry');
    if (civ.recruitedGPs.length >= 2) this.triggerInspiration(civId, 'enlightenment');

    if (civId === 0) {
      sound.eureka();
      this.addEvent(`🌟 招募历史伟人【${gp.name}】！${gp.desc}`, 'goody');
    }
    this.recomputeAllCivYields();
    return true;
  }

  // --- 外交 ---
  _diploKey(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; }
  getDiplo(a, b) {
    if (a === b || a < 0 || b < 0) return { met: true, atWar: a !== b, openBorders: false, score: 0, peaceCooldown: 0 };
    const k = this._diploKey(a, b);
    if (!this.diplomacy[k]) this.diplomacy[k] = { met: false, atWar: false, openBorders: false, score: 0, peaceCooldown: 0 };
    return this.diplomacy[k];
  }
  areAtWar(a, b) {
    if (a === b) return false;
    if (a === -1 || b === -1) return true;
    return this.getDiplo(a, b).atWar;
  }
  hasOpenBorders(a, b) { return a === b || this.getDiplo(a, b).openBorders; }
  meetCivs(a, b) {
    if (a === b || a < 0 || b < 0) return;
    const d = this.getDiplo(a, b);
    if (!d.met) {
      d.met = true; d.score = 5;
      const ca = CIVILIZATIONS[this.civs[a].civKey], cb = CIVILIZATIONS[this.civs[b].civKey];
      if (a === 0 || b === 0) {
        const other = a === 0 ? cb : ca;
        this.addEvent(`🤝 遇见了 ${other.icon} ${other.name}（领袖：${other.leader}）！`, 'goody');
      }
      this.triggerEureka(a, 'writing'); this.triggerEureka(b, 'writing');
      const metA = this.civs.filter((c) => c.id !== a && c.alive && this.getDiplo(a, c.id).met).length;
      if (metA >= 2) this.triggerInspiration(a, 'political_philosophy');
    }
  }
  declareWar(a, b) {
    if (a === b || a < 0 || b < 0) return;
    const d = this.getDiplo(a, b);
    d.met = true; d.atWar = true; d.openBorders = false; d.score -= 40; d.peaceCooldown = 10;
    const ca = CIVILIZATIONS[this.civs[a].civKey], cb = CIVILIZATIONS[this.civs[b].civKey];
    if (a === 0 || b === 0) sound.warHorn();
    this.addEvent(`⚔️ ${ca.name} 向 ${cb.name} 正式宣战！`, 'war');
    this.triggerInspiration(a, 'defensive_tactics'); this.triggerInspiration(b, 'defensive_tactics');
  }
  makePeace(a, b) {
    if (a === b || a < 0 || b < 0) return false;
    const d = this.getDiplo(a, b);
    if (!d.atWar) return false;
    d.atWar = false; d.score = Math.min(d.score + 10, -10);
    const ca = CIVILIZATIONS[this.civs[a].civKey], cb = CIVILIZATIONS[this.civs[b].civKey];
    this.addEvent(`🕊️ ${ca.name} 与 ${cb.name} 签署和平协议。`, 'goody');
    return true;
  }

  // --- 单位创建与视野 ---
  spawnUnit(civId, type, col, row) {
    const def = UNITS[type];
    const civ = civId >= 0 ? this.civs[civId] : null;
    const civDef = civ ? CIVILIZATIONS[civ.civKey] : null;

    let charges = def.charges || 0;
    if (type === 'builder' && civ) {
      charges += civDef.extraBuilderCharges || 0;
      if (this.civHasWonder(civId, 'pyramids')) charges += 1;
      if (civHasPolicy(civ, 'serfdom')) charges += 2;
    }
    const extraMp = (!def.isCivilian && civ?.gpBonuses?.extraUnitMp) ? civ.gpBonuses.extraUnitMp : 0;

    const unit = {
      id: this.nextUnitId++, civId, type, col, row,
      isCivilian: Boolean(def.isCivilian), isNaval: Boolean(def.isNaval), unitClass: def.unitClass,
      hp: 100, mp: def.mp + extraMp, maxMp: def.mp + extraMp,
      charges, xp: 0, level: 1, promotions: [],
      hasAttacked: false, fortifyTurns: 0, sleeping: false, skippedTurn: false, healUntilFull: false, returnCityId: null, moveTarget: null, autoExplore: false,
    };
    this.units.push(unit);
    if (civ && def.cs && def.cs > civ.maxMeleeCs && !def.rcs) civ.maxMeleeCs = def.cs;
    if (civId >= 0 && type === 'archer') {
      if (this.units.filter((u) => u.civId === civId && u.type === 'archer').length >= 3) this.triggerEureka(civId, 'machinery');
    }
    if (civId >= 0 && this.units.filter((u) => u.civId === civId && !u.isCivilian).length >= 6) {
      this.triggerInspiration(civId, 'nationalism');
    }
    return unit;
  }

  recomputeVisibilityForCiv(civId) {
    const civ = this.civs[civId];
    if (!civ || !civ.alive) return;
    // 若已发射地球卫星则全图永远可见
    if (civ.spaceProjectsDone?.includes('earth_satellite')) {
      civ.explored.fill(2);
      return;
    }
    for (let i = 0; i < civ.explored.length; i++) if (civ.explored[i] === 2) civ.explored[i] = 1;

    const revealAround = (col, row, radius, onHill) => {
      for (const h of getHexesInRange(col, row, radius, this.mapWidth, this.mapHeight)) {
        if (h.dist <= 1 || hasLineOfSight(this, col, row, h.col, h.row, onHill)) {
          const idx = h.row * this.mapWidth + h.col;
          if (civ.explored[idx] === 0) {
            civ.stats.exploredCount++;
            const t = this.tiles[idx];
            if (t.naturalWonder) {
              this.triggerEureka(civId, 'astrology');
              if (civId === 0) {
                const nw = NATURAL_WONDERS[t.naturalWonder];
                this.addEvent(`✨ 发现自然奇观：${nw.icon} ${nw.name}（${nw.desc}）！`, 'goody');
              }
            }
          }
          civ.explored[idx] = 2;

          // 遇见其他文明或城邦（首发遇见城邦免费赠送 1 名使者！）
          const otherCity = this.getCityAt(h.col, h.row);
          if (otherCity && otherCity.civId !== civId && otherCity.civId >= 0) this.meetCivs(civId, otherCity.civId);
          for (const u of this.getUnitsAt(h.col, h.row)) {
            if (u.civId !== civId && u.civId >= 0) this.meetCivs(civId, u.civId);
          }
          const cs = this.getCityStateAt(h.col, h.row);
          if (cs && !cs.metBy.includes(civId)) {
            const isFirst = cs.metBy.length === 0;
            cs.metBy.push(civId);
            if (isFirst) cs.envoys[civId] = (cs.envoys[civId] || 0) + 1;
            if (civId === 0) {
              this.addEvent(`🏛️ 发现城邦【${cs.icon} ${cs.name}】${isFirst ? '（首发遇见！免费获得 1 名使者！）' : ''}`, 'goody');
            }
          }
        }
      }
    };

    for (const u of this.units) {
      if (u.civId !== civId) continue;
      const t = this.getTile(u.col, u.row);
      revealAround(u.col, u.row, (UNITS[u.type].sight || 2) + (t?.elevation === 'hills' ? 1 : 0), t?.elevation === 'hills');
    }
    for (const c of this.cities) {
      if (c.civId !== civId) continue;
      revealAround(c.col, c.row, 2, true);
      for (const t of this.tiles) {
        if (t.cityId === c.id) {
          const idx = t.row * this.mapWidth + t.col;
          if (civ.explored[idx] === 0) civ.stats.exploredCount++;
          civ.explored[idx] = 2;
        }
      }
    }
    if (civ.stats.exploredCount >= 25) this.triggerInspiration(civId, 'foreign_trade');
  }

  recomputeAllVisibility() {
    for (const civ of this.civs) if (civ.alive) this.recomputeVisibilityForCiv(civ.id);
  }

  moveUnitTo(unitId, targetCol, targetRow) {
    const unit = this.getUnitById(unitId);
    if (!unit || unit.mp <= 0) return false;
    const { reachable, cameFrom } = computeReachableTiles(this, unit);
    const key = hexKey(targetCol, targetRow);
    if (!reachable.has(key)) return false;

    const path = reconstructPath(cameFrom, targetCol, targetRow);
    unit.col = targetCol; unit.row = targetRow;
    unit.mp = reachable.get(key);
    unit.fortifyTurns = 0; unit.sleeping = false; unit.skippedTurn = false; unit.healUntilFull = false;
    if (unit.civId === 0) sound.move();

    if (!unit.isCivilian) {
      const enemyCivUnit = this.getCivilianUnitAt(targetCol, targetRow);
      if (enemyCivUnit && enemyCivUnit.civId !== unit.civId && this.areAtWar(unit.civId, enemyCivUnit.civId)) {
        enemyCivUnit.civId = unit.civId;
        if (unit.civId === 0) this.addEvent(`俘获了敌方 ${UNITS[enemyCivUnit.type].name}！`, 'goody');
      }
    }
    const tile = this.getTile(targetCol, targetRow);
    if (tile.goodyHut && unit.civId >= 0) { tile.goodyHut = false; this.claimGoodyHut(unit); }
    if (tile.barbCamp && unit.civId >= 0 && !unit.isCivilian) {
      tile.barbCamp = false;
      this.barbCamps = this.barbCamps.filter((c) => !(c.col === targetCol && c.row === targetRow));
      this.civs[unit.civId].gold += 40;
      this.triggerInspiration(unit.civId, 'military_tradition');
      this.addFloatingText(targetCol, targetRow, '+40 💰 清除营地', '#f5cd47');
      if (unit.civId === 0) this.addEvent('⚔️ 清除了蛮族营地，缴获 40 金币！', 'goody');
    }
    if (unit.civId >= 0) this.recomputeVisibilityForCiv(unit.civId);
    return { moved: true, path };
  }

  claimGoodyHut(unit) {
    const civ = this.civs[unit.civId];
    const roll = Math.random();
    let msg = '';
    if (roll < 0.25) {
      const gold = 50 + Math.floor(Math.random() * 35);
      civ.gold += gold; msg = `探索部落村庄：获得 ${gold} 金币！`;
      this.addFloatingText(unit.col, unit.row, `+${gold} 💰`, '#f5cd47');
    } else if (roll < 0.48) {
      const faith = 25 + Math.floor(Math.random() * 20);
      civ.faith += faith; msg = `探索部落村庄：发现古代遗物，获得 ${faith} 信仰！`;
      this.addFloatingText(unit.col, unit.row, `+${faith} 🕊️`, '#d8ecff');
      if (civ.faith >= 25) this.triggerInspiration(unit.civId, 'mysticism');
    } else if (roll < 0.68) {
      const unboosted = TECH_LIST.filter((t) => !civ.researchedTechs.includes(t.id) && !civ.eurekas[t.id] && t.eurekaId);
      if (unboosted.length > 0) {
        const pick = unboosted[Math.floor(Math.random() * Math.min(5, unboosted.length))];
        this.triggerEureka(unit.civId, pick.id);
        msg = `探索部落村庄：获得【${pick.name}】科技尤里卡！`;
      } else { civ.gold += 60; msg = '探索部落村庄：获得 60 金币！'; }
    } else if (roll < 0.85) {
      const nb = getNeighbors(unit.col, unit.row, this.mapWidth, this.mapHeight)
        .map((n) => this.getTile(n.col, n.row))
        .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain' && !this.getCivilianUnitAt(t.col, t.row));
      if (nb) {
        this.spawnUnit(unit.civId, 'builder', nb.col, nb.row);
        msg = '探索部落村庄：工匠加入（免费获得 1 名建造者）！';
        this.addFloatingText(unit.col, unit.row, '+1 建造者', '#6ed66e');
      } else { civ.gold += 65; msg = '探索部落村庄：获得 65 金币！'; }
    } else {
      civ.availableEnvoys += 1;
      msg = '探索部落村庄：结识部落使节（获得 +1 城邦使者）！';
      this.addFloatingText(unit.col, unit.row, '+1 使者', '#c084fc');
    }
    if (unit.civId === 0) { sound.eureka(); this.addEvent(`🏕️ ${msg}`, 'goody'); }
  }

  attackWithUnit(unitId, targetCol, targetRow) {
    const unit = this.getUnitById(unitId);
    if (!unit || unit.hasAttacked || unit.mp <= 0 || unit.isCivilian) return false;
    const def = UNITS[unit.type];
    const dist = hexDistance(unit.col, unit.row, targetCol, targetRow);
    const isRanged = Boolean(def.rcs && def.range >= dist && (dist > 1 || def.unitClass === 'ranged' || def.unitClass === 'siege'));
    if (!isRanged && dist !== 1) return false;
    if (isRanged && dist > def.range) return false;
    if (isRanged && def.unitClass === 'siege' && unit.mp < unit.maxMp) return false;

    const targetCity = this.getCityAt(targetCol, targetRow);
    const targetUnit = this.getCombatUnitAt(targetCol, targetRow);
    const enemyCivId = targetCity ? targetCity.civId : targetUnit?.civId;
    if (enemyCivId === undefined || enemyCivId === unit.civId) return false;

    if (unit.civId >= 0 && enemyCivId >= 0 && !this.areAtWar(unit.civId, enemyCivId)) this.declareWar(unit.civId, enemyCivId);
    const preview = calcCombatPreview(this, unit, targetCol, targetRow, isRanged);
    if (!preview) return false;

    if (unit.civId === 0 || enemyCivId === 0) sound.combat(isRanged);
    const rand = () => 0.85 + Math.random() * 0.30;
    const defDmg = Math.max(1, Math.round(preview.expectedDefDmg * rand()));
    const atkDmg = isRanged ? 0 : Math.max(1, Math.round(preview.expectedAtkDmg * rand()));

    unit.hasAttacked = true; unit.mp = 0; unit.fortifyTurns = 0;

    if (preview.isVsCity) {
      if (targetCity.wallHp > 0) {
        const wallDmg = Math.max(1, Math.round(defDmg * preview.wallDamageMult));
        targetCity.wallHp = Math.max(0, targetCity.wallHp - wallDmg);
        targetCity.hp = Math.max(1, targetCity.hp - Math.round(defDmg * 0.35));
        this.addFloatingText(targetCol, targetRow, `城墙 -${wallDmg}`, '#f59e0b');
      } else {
        targetCity.hp = Math.max(0, targetCity.hp - defDmg);
        this.addFloatingText(targetCol, targetRow, `-${defDmg}`, '#ef4444');
      }
      if (!isRanged) { unit.hp = Math.max(0, unit.hp - atkDmg); this.addFloatingText(unit.col, unit.row, `-${atkDmg}`, '#ff8a8a'); }
      this._grantXp(unit, 6);
      if (!isRanged && targetCity.hp <= 0 && unit.hp > 0) {
        this.captureCity(targetCity, unit.civId);
        unit.col = targetCol; unit.row = targetRow;
      }
    } else if (targetUnit) {
      targetUnit.hp = Math.max(0, targetUnit.hp - defDmg);
      this.addFloatingText(targetCol, targetRow, `-${defDmg}`, '#ef4444');
      if (!isRanged) { unit.hp = Math.max(0, unit.hp - atkDmg); this.addFloatingText(unit.col, unit.row, `-${atkDmg}`, '#ff8a8a'); }
      this._grantXp(unit, isRanged ? 4 : 5); this._grantXp(targetUnit, 3);
      if (targetUnit.hp <= 0) {
        this.units = this.units.filter((u) => u.id !== targetUnit.id);
        this._grantXp(unit, 4);
        if (unit.civId >= 0) {
          if (unit.type === 'slinger') this.triggerEureka(unit.civId, 'archery');
          if (unit.type === 'spearman') this.triggerEureka(unit.civId, 'military_tactics');
          if (targetUnit.civId === -1) {
            this.civs[unit.civId].stats.barbKills++;
            if (this.civs[unit.civId].stats.barbKills >= 3) this.triggerEureka(unit.civId, 'bronze_working');
          }
        }
        if (!isRanged && unit.hp > 0) {
          const tile = this.getTile(targetCol, targetRow);
          if (tile && tile.terrain !== 'ocean' && tile.terrain !== 'coast') {
            unit.col = targetCol; unit.row = targetRow;
            if (tile.barbCamp && unit.civId >= 0) {
              tile.barbCamp = false;
              this.barbCamps = this.barbCamps.filter((c) => !(c.col === targetCol && c.row === targetRow));
              this.civs[unit.civId].gold += 40;
              this.triggerInspiration(unit.civId, 'military_tradition');
              this.addFloatingText(targetCol, targetRow, '+40 💰 清除营地', '#f5cd47');
            }
          }
        }
      }
    }
    if (unit.hp <= 0) this.units = this.units.filter((u) => u.id !== unit.id);
    if (unit.civId >= 0) this.recomputeVisibilityForCiv(unit.civId);
    this.checkVictory();
    return true;
  }

  cityRangedAttack(cityId, targetCol, targetRow) {
    const city = this.getCityById(cityId);
    if (!city || city.hasAttacked || city.wallHp <= 0) return false;
    if (hexDistance(city.col, city.row, targetCol, targetRow) > 2) return false;
    const enemy = this.getCombatUnitAt(targetCol, targetRow);
    if (!enemy || enemy.civId === city.civId || !this.areAtWar(city.civId, enemy.civId)) return false;
    const stats = computeCityStats(this, city);
    const dmg = Math.max(5, Math.round(30 * Math.exp(0.04 * (stats.defenseCs - (UNITS[enemy.type].cs || 15))) * (0.9 + Math.random() * 0.2)));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    city.hasAttacked = true;
    if (city.civId === 0) sound.combat(true);
    this.addFloatingText(targetCol, targetRow, `城防 -${dmg}`, '#f59e0b');
    if (enemy.hp <= 0) this.units = this.units.filter((u) => u.id !== enemy.id);
    return true;
  }

  _grantXp(unit, baseXp) {
    if (unit.civId < 0) return;
    const civ = this.civs[unit.civId];
    let mult = 1 + (GOVERNMENTS[civ.government]?.effects?.xpPct || 0);
    if (unit.unitClass === 'recon' && civHasPolicy(civ, 'survey')) mult *= 2;
    unit.xp += Math.round(baseXp * mult);
  }
  canUnitPromote(unit) { return Boolean(unit && !unit.isCivilian && unit.civId >= 0 && unit.xp >= unit.level * 15 && unit.promotions.length < 4); }
  promoteUnit(unitId, promoId) {
    const unit = this.getUnitById(unitId);
    if (!this.canUnitPromote(unit) || unit.promotions.includes(promoId)) return false;
    unit.promotions.push(promoId); unit.level += 1;
    unit.hp = Math.min(100, unit.hp + 50);
    if (promoId === 'march') unit.maxMp += 1;
    unit.mp = 0;
    if (unit.civId === 0) sound.eureka();
    this.addFloatingText(unit.col, unit.row, '⭐ 晋升 +50HP', '#52c47c');
    return true;
  }
  upgradeUnit(unitId) {
    const unit = this.getUnitById(unitId);
    if (!unit || unit.civId < 0 || unit.mp <= 0) return false;
    const def = UNITS[unit.type];
    if (!def.upgradesTo) return false;
    const nextType = this._resolveUniqueUnit(unit.civId, def.upgradesTo);
    const nextDef = UNITS[nextType];
    if (nextDef.techReq && !this.civHasTech(unit.civId, nextDef.techReq)) return false;
    const cost = Math.max(40, Math.round((nextDef.cost - def.cost) * 1.5));
    const civ = this.civs[unit.civId];
    if (civ.gold < cost || this.getTile(unit.col, unit.row)?.ownerCivId !== unit.civId) return false;
    if (nextDef.resourceReq && (civ.strategic[nextDef.resourceReq] || 0) < 1) return false;
    civ.gold -= cost; unit.type = nextType;
    unit.maxMp = nextDef.mp + (unit.promotions.includes('march') ? 1 : 0) + (civ.gpBonuses?.extraUnitMp || 0);
    unit.mp = 0;
    if (nextDef.cs > civ.maxMeleeCs && !nextDef.rcs) civ.maxMeleeCs = nextDef.cs;
    this.addFloatingText(unit.col, unit.row, `升级: ${nextDef.name}`, '#f5cd47');
    return true;
  }

  canSettleAt(col, row) {
    const tile = this.getTile(col, row);
    if (!tile || tile.terrain === 'ocean' || tile.terrain === 'coast' || tile.elevation === 'mountain' || tile.naturalWonder || tile.ownerCsId) {
      return { ok: false, reason: '不可在海洋、山脉或城邦领地建城' };
    }
    for (const c of this.cities) {
      if (hexDistance(c.col, c.row, col, row) <= 3) return { ok: false, reason: '距离现有城市需间隔 3 格以上' };
    }
    for (const cs of this.cityStates) {
      if (hexDistance(cs.col, cs.row, col, row) <= 3) return { ok: false, reason: '距离城邦过近' };
    }
    return { ok: true, water: getWaterQuality(this, col, row) };
  }

  foundCity(settlerId) {
    const unit = this.getUnitById(settlerId);
    if (!unit || unit.type !== 'settler') return null;
    const check = this.canSettleAt(unit.col, unit.row);
    if (!check.ok) return null;

    const civ = this.civs[unit.civId];
    const civDef = CIVILIZATIONS[civ.civKey];
    const isCapital = !this.cities.some((c) => c.civId === unit.civId);
    const name = civDef.cities[civ.cityNameIdx % civDef.cities.length] +
      (civ.cityNameIdx >= civDef.cities.length ? ` ${Math.floor(civ.cityNameIdx / civDef.cities.length) + 1}` : '');
    civ.cityNameIdx++;

    const city = {
      id: this.nextCityId++, civId: unit.civId, originalOwnerId: unit.civId,
      name, col: unit.col, row: unit.row, isCapital,
      pop: 1, foodStored: 0, cultureBorderStored: 0,
      hp: 200, maxHp: 200, wallHp: 0, maxWallHp: 0, hasAttacked: false,
      districts: [], buildings: [], wonders: [], production: null,
      workedTiles: [], lockedTiles: [],
    };
    if (civDef.freeMonument) city.buildings.push('monument');
    const centerTile = this.getTile(city.col, city.row);
    centerTile.road = true; centerTile.feature = null; centerTile.improvement = null;
    centerTile.ownerCivId = city.civId; centerTile.cityId = city.id;

    for (const n of getNeighbors(city.col, city.row, this.mapWidth, this.mapHeight)) {
      const nt = this.getTile(n.col, n.row);
      if (nt && nt.ownerCivId === null && nt.ownerCsId === null) { nt.ownerCivId = city.civId; nt.cityId = city.id; }
    }

    this.cities.push(city);
    this.units = this.units.filter((u) => u.id !== unit.id);
    if (check.water.type === 'coast') this.triggerEureka(city.civId, 'sailing');
    if (this.cities.filter((c) => c.civId === city.civId).length >= 4) this.triggerInspiration(city.civId, 'exploration');
    this.recomputeVisibilityForCiv(city.civId);
    this.recomputeAllCivYields();
    if (city.civId === 0) { sound.foundCity(); this.addEvent(`🏛️ 建立了新城市【${city.name}】！`, 'goody'); }
    return city;
  }

  captureCity(city, newCivId) {
    const oldCivId = city.civId;
    city.civId = newCivId; city.hp = 100; city.wallHp = 0; city.pop = Math.max(1, city.pop - 1);
    city.production = null; city.isCapital = false;
    for (const t of this.tiles) if (t.cityId === city.id) t.ownerCivId = newCivId;
    if (oldCivId >= 0 && !this.cities.some((c) => c.civId === oldCivId)) {
      this.civs[oldCivId].alive = false;
      this.units = this.units.filter((u) => u.civId !== oldCivId);
      this.addEvent(`💀 ${CIVILIZATIONS[this.civs[oldCivId].civKey].name} 已被彻底征服！`, 'war');
    }
    this.addEvent(`🏴 ${CIVILIZATIONS[this.civs[newCivId].civKey].name} 占领了【${city.name}】！`, 'war');
    this.recomputeAllVisibility(); this.recomputeAllCivYields(); this.checkVictory();
  }

  // --- 建造者 & 商路 ---
  getBuilderActions(unit) {
    if (!unit || unit.type !== 'builder' || unit.charges <= 0 || unit.mp <= 0) return [];
    const tile = this.getTile(unit.col, unit.row);
    if (!tile || tile.ownerCivId !== unit.civId || tile.district || tile.wonder || this.getCityAt(tile.col, tile.row)) return [];
    const actions = [];
    const civId = unit.civId;
    const civDef = CIVILIZATIONS[this.civs[civId].civKey];

    if (civDef.canRushWonders && tile.cityId) {
      const city = this.getCityById(tile.cityId);
      if (city?.production?.kind === 'wonder') {
        const w = WONDERS[city.production.id];
        if (w && (w.era === 'ancient' || w.era === 'classical')) {
          actions.push({ id: 'rush_wonder', label: `加速奇观【${w.name}】(+15%)`, icon: '✨' });
        }
      }
    }
    if (tile.feature && FEATURES[tile.feature]?.chopTech && this.civHasTech(civId, FEATURES[tile.feature].chopTech)) {
      const f = FEATURES[tile.feature];
      actions.push({ id: 'chop', label: `砍伐/清除${f.name} (+${f.chopProd || 0}🔨 ${f.chopFood ? '+' + f.chopFood + '🌾' : ''})`, icon: '🪓' });
    }
    if (!tile.improvement) {
      const res = tile.resource && isResourceVisible(this, civId, tile.resource) ? RESOURCES[tile.resource] : null;
      const tryAdd = (impId) => {
        const imp = IMPROVEMENTS[impId];
        if (!imp.techReq || this.civHasTech(civId, imp.techReq)) {
          actions.push({ id: `imp:${impId}`, label: `建造${imp.name}`, icon: imp.iconChar || imp.icon });
        }
      };
      if (res) tryAdd(res.imp);
      else if (tile.terrain !== 'coast') {
        if (tile.elevation === 'hills' && !tile.feature) tryAdd('mine');
        if (tile.elevation === 'flat' && !tile.feature && (tile.terrain === 'grassland' || tile.terrain === 'plains' || tile.feature === 'floodplains')) tryAdd('farm');
        if (tile.feature === 'woods') tryAdd('lumber_mill');
      }
    }
    return actions;
  }

  executeBuilderAction(unitId, actionId) {
    const unit = this.getUnitById(unitId);
    if (!unit || unit.charges <= 0 || unit.mp <= 0) return false;
    const tile = this.getTile(unit.col, unit.row);
    const civ = this.civs[unit.civId];

    if (actionId === 'rush_wonder') {
      const city = this.getCityById(tile.cityId);
      if (!city?.production || city.production.kind !== 'wonder') return false;
      const boost = Math.ceil(city.production.cost * 0.15);
      city.production.progress += boost;
      this.addFloatingText(unit.col, unit.row, `奇观 +${boost}🔨`, '#f5cd47');
    } else if (actionId === 'chop') {
      const f = FEATURES[tile.feature];
      if (!f) return false;
      const city = this.getCityById(tile.cityId);
      if (city) {
        if (f.chopProd && city.production) city.production.progress += f.chopProd;
        if (f.chopFood) city.foodStored += f.chopFood;
      }
      this.addFloatingText(unit.col, unit.row, `收获 +${f.chopProd || f.chopFood}`, '#e59348');
      tile.feature = null;
    } else if (actionId.startsWith('imp:')) {
      const impId = actionId.slice(4);
      tile.improvement = impId;
      civ.stats.improvementsBuilt++;
      if (impId === 'farm') { civ.stats.farmsBuilt++; this.triggerEureka(unit.civId, 'irrigation'); if (civ.stats.farmsBuilt >= 6) this.triggerInspiration(unit.civId, 'feudalism'); }
      if (impId === 'mine') {
        civ.stats.minesBuilt++; this.triggerEureka(unit.civId, 'wheel');
        if (civ.stats.minesBuilt >= 3) this.triggerEureka(unit.civId, 'apprenticeship');
        if (tile.resource === 'iron') this.triggerEureka(unit.civId, 'iron_working');
        if (tile.resource === 'niter') this.triggerEureka(unit.civId, 'rifling');
        if (tile.resource === 'coal') this.triggerEureka(unit.civId, 'combustion');
      }
      if (impId === 'quarry') this.triggerEureka(unit.civId, 'masonry');
      if (impId === 'pasture') this.triggerEureka(unit.civId, 'horseback_riding');
      if (impId === 'fishing_boats') this.triggerEureka(unit.civId, 'celestial_navigation');
      if (civ.stats.improvementsBuilt >= 3) { this.triggerInspiration(unit.civId, 'craftsmanship'); this.triggerEureka(unit.civId, 'construction'); }
      this.addFloatingText(unit.col, unit.row, `建成${IMPROVEMENTS[impId].name}`, '#6ed66e');
    } else return false;

    if (unit.civId === 0) sound.click();
    unit.charges -= 1; unit.mp = 0;
    if (unit.charges <= 0) this.units = this.units.filter((u) => u.id !== unit.id);
    this.recomputeAllCivYields();
    return true;
  }

  establishTradeRoute(traderId, destCityId) {
    const unit = this.getUnitById(traderId);
    if (!unit || unit.type !== 'trader') return false;
    const originCity = this.getCityAt(unit.col, unit.row);
    const destCity = this.getCityById(destCityId);
    if (!originCity || !destCity || originCity.id === destCity.id) return false;
    if (this.getTradeRouteCapacity(unit.civId) <= this.getActiveTradeRoutes(unit.civId).length) return false;

    const civ = this.civs[unit.civId];
    const civDef = CIVILIZATIONS[civ.civKey];
    const isDom = destCity.civId === originCity.civId;
    let food = isDom ? 2 : 1, prod = isDom ? 2 : 0, gold = isDom ? 2 : 6;
    if (civDef.tradeGoldBonus) gold += civDef.tradeGoldBonus;
    if (civHasPolicy(civ, 'caravansaries')) gold += 2;
    if (civDef.autoRoad) gold += 1;

    this.tradeRoutes.push({ civId: unit.civId, originCityId: originCity.id, destCityId: destCity.id, food, prod, gold, turnsLeft: 25 });

    // 自动铺设连通道路
    let curC = originCity.col, curR = originCity.row;
    const t0 = this.getTile(curC, curR); if (t0) t0.road = true;
    for (let step = 0; step < 24; step++) {
      if (curC === destCity.col && curR === destCity.row) break;
      const nbs = getNeighbors(curC, curR, this.mapWidth, this.mapHeight)
        .map((n) => this.getTile(n.col, n.row))
        .filter((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain');
      if (!nbs.length) break;
      nbs.sort((a, b) => hexDistance(a.col, a.row, destCity.col, destCity.row) - hexDistance(b.col, b.row, destCity.col, destCity.row));
      curC = nbs[0].col; curR = nbs[0].row; nbs[0].road = true;
    }

    this.units = this.units.filter((u) => u.id !== unit.id);
    this.triggerEureka(unit.civId, 'currency');
    if (unit.civId === 0) { sound.click(); this.addEvent(`🐪 商路开通：${originCity.name} ⇄ ${destCity.name}`, 'goody'); }
    this.recomputeAllCivYields();
    return true;
  }

  getTradeRouteCapacity(civId) {
    const civ = this.civs[civId];
    if (!civ) return 0;
    let cap = (this.civHasCivic(civId, 'foreign_trade') ? 1 : 0) + (GOVERNMENTS[civ.government]?.effects?.extraTradeRoutes || 0) + (civ.gpBonuses?.extraTradeCap || 0);
    for (const c of this.cities) {
      if (c.civId !== civId) continue;
      if (c.buildings.includes('market') || c.buildings.includes('lighthouse')) cap += 1;
      if (this.isSuzerainOf(civId, 'carthage') && c.districts.some((d) => d.id === 'encampment')) cap += 1;
    }
    return cap;
  }
  getActiveTradeRoutes(civId) { return this.tradeRoutes.filter((tr) => tr.civId === civId); }

  // --- 生产、金币与信仰购买、宇航项目 ---
  _resolveUniqueUnit(civId, baseUnitId) {
    const civKey = this.civs[civId].civKey;
    const u = Object.values(UNITS).find((x) => x.civOnly === civKey && x.replaces === baseUnitId);
    return u ? u.id : baseUnitId;
  }

  getAvailableProduction(city) {
    const civ = this.civs[city.civId];
    const civKey = civ.civKey;
    const civDef = CIVILIZATIONS[civKey];
    const stats = computeCityStats(this, city);
    const disc = 1 - (GOVERNMENTS[civ.government]?.effects?.goldDiscount || 0);
    const items = { units: [], districts: [], buildings: [], wonders: [], projects: [] };

    const replacedUnits = new Set(Object.values(UNITS).filter((u) => u.civOnly === civKey && u.replaces).map((u) => u.replaces));
    for (const u of Object.values(UNITS)) {
      if (u.civOnly && u.civOnly !== civKey) continue;
      if (replacedUnits.has(u.id)) continue;
      if (u.techReq && !this.civHasTech(city.civId, u.techReq)) continue;
      if (u.civicReq && !this.civHasCivic(city.civId, u.civicReq)) continue;
      if (u.upgradesTo) {
        const upId = this._resolveUniqueUnit(city.civId, u.upgradesTo);
        const upDef = UNITS[upId];
        if (upDef && (!upDef.techReq || this.civHasTech(city.civId, upDef.techReq)) && (!upDef.resourceReq || (civ.strategic[upDef.resourceReq] || 0) > 0)) continue;
      }
      if (u.isNaval) {
        const adjCoast = getNeighbors(city.col, city.row, this.mapWidth, this.mapHeight).some((n) => this.getTile(n.col, n.row)?.terrain === 'coast') || city.districts.some((d) => d.id === 'harbor');
        if (!adjCoast) continue;
      }
      let disabledReason = null;
      if (u.id === 'settler' && city.pop < 2) disabledReason = '需要至少 2 人口';
      if (u.id === 'trader' && this.getActiveTradeRoutes(city.civId).length + this.units.filter((x) => x.civId === city.civId && x.type === 'trader').length >= this.getTradeRouteCapacity(city.civId)) disabledReason = '商路容量已满';
      if (u.resourceReq && (civ.strategic[u.resourceReq] || 0) < 1) disabledReason = `需要${RESOURCES[u.resourceReq].name}资源`;

      let cost = u.cost;
      if (u.id === 'settler') cost += this.cities.filter((c) => c.civId === city.civId).length * 25;
      if (u.id === 'builder') cost += Math.min(60, civ.stats.improvementsBuilt * 2);
      items.units.push({
        kind: 'unit', id: u.id, name: `${u.icon} ${u.name}`, desc: u.desc,
        cost: Math.max(15, Math.round(cost * this.getSpeedMult())), goldCost: Math.round(cost * this.getSpeedMult() * 3.8 * disc),
        faithCost: (u.id === 'builder' || u.id === 'settler' || u.id === 'trader') ? Math.round(cost * 2.2) : null,
        disabledReason,
      });
    }

    const replacedDist = new Set(Object.values(DISTRICTS).filter((d) => d.civOnly === civKey && d.replaces).map((d) => d.replaces));
    const canAddPopDist = stats.popDistrictCount < stats.districtLimit;
    for (const d of Object.values(DISTRICTS)) {
      if (d.civOnly && d.civOnly !== civKey) continue;
      if (replacedDist.has(d.id)) continue;
      if (d.techReq && !this.civHasTech(city.civId, d.techReq)) continue;
      if (d.civicReq && !this.civHasCivic(city.civId, d.civicReq)) continue;
      if (city.districts.some((cd) => cd.id === d.id)) continue;
      let cost = d.cost + Math.floor(civ.researchedTechs.length * 4);
      if (civDef.halfCostDistricts?.includes(d.id)) cost = Math.floor(cost * 0.5);
      const blocked = !d.noPopLimit && !canAddPopDist;
      const dCost = Math.max(20, Math.round(cost * this.getSpeedMult()));
      items.districts.push({
        kind: 'district', id: d.id, name: `${d.icon} ${d.name}`, desc: d.desc, cost: dCost, goldCost: null, faithCost: null,
        disabledReason: blocked ? `需人口升至 ${1 + Math.max(1, stats.popDistrictCount - (civDef.extraDistrictSlot || 0)) * 3} 解锁` : null,
      });
    }

    const builtDistrictIds = new Set(['city_center', ...city.districts.map((d) => d.id)]);
    for (const d of city.districts) if (DISTRICTS[d.id]?.replaces) builtDistrictIds.add(DISTRICTS[d.id].replaces);
    const cityTile = this.getTile(city.col, city.row);
    for (const b of Object.values(BUILDINGS)) {
      if (city.buildings.includes(b.id) || !builtDistrictIds.has(b.district)) continue;
      if (b.techReq && !this.civHasTech(city.civId, b.techReq)) continue;
      if (b.civicReq && !this.civHasCivic(city.civId, b.civicReq)) continue;
      if (b.buildingReq && !city.buildings.includes(b.buildingReq)) continue;
      if (b.requiresRiver && !cityTile.hasRiver) continue;
      const bCost = Math.max(20, Math.round(b.cost * this.getSpeedMult()));
      items.buildings.push({
        kind: 'building', id: b.id, name: `🏛️ ${b.name}`, desc: b.desc, cost: bCost,
        goldCost: b.wallHp ? null : Math.round(b.cost * 3.8 * disc),
        faithCost: b.district === 'holy_site' ? Math.round(b.cost * 2.0) : null,
        disabledReason: null,
      });
    }

    for (const w of Object.values(WONDERS)) {
      if (this.isWonderBuiltAnywhere(w.id)) continue;
      if (w.techReq && !this.civHasTech(city.civId, w.techReq)) continue;
      if (w.civicReq && !this.civHasCivic(city.civId, w.civicReq)) continue;
      items.wonders.push({ kind: 'wonder', id: w.id, name: `${w.icon} ${w.name}`, desc: w.desc, cost: Math.max(60, Math.round(w.cost * this.getSpeedMult())), goldCost: null, faithCost: null, disabledReason: null });
    }

    // 宇航中心太空竞赛项目 (科技胜利)
    if (city.districts.some((d) => d.id === 'spaceport')) {
      for (const sp of SPACE_PROJECTS) {
        if (civ.spaceProjectsDone.includes(sp.id)) continue;
        if (sp.prereq && !civ.spaceProjectsDone.includes(sp.prereq)) continue;
        items.projects.push({ kind: 'project', id: sp.id, name: `${sp.icon} ${sp.name}`, desc: sp.desc, cost: Math.max(120, Math.round(sp.cost * this.getSpeedMult())), goldCost: null, faithCost: null, disabledReason: null });
      }
    }

    return items;
  }

  setCityProduction(cityId, kind, itemId, col = null, row = null) {
    const city = this.getCityById(cityId);
    if (!city) return false;
    const avail = this.getAvailableProduction(city);
    const list = kind === 'unit' ? avail.units : kind === 'district' ? avail.districts : kind === 'building' ? avail.buildings : kind === 'wonder' ? avail.wonders : avail.projects;
    const entry = list.find((x) => x.id === itemId && !x.disabledReason);
    if (!entry) return false;
    city.production = { kind, id: itemId, name: entry.name, col, row, cost: entry.cost, progress: 0 };
    return true;
  }

  purchaseItem(cityId, kind, itemId, currency = 'gold') {
    const city = this.getCityById(cityId);
    if (!city) return false;
    const civ = this.civs[city.civId];
    const avail = this.getAvailableProduction(city);
    const list = kind === 'unit' ? avail.units : avail.buildings;
    const entry = list.find((x) => x.id === itemId && !x.disabledReason);
    if (!entry) return false;
    const cost = currency === 'faith' ? entry.faithCost : entry.goldCost;
    if (cost === null || (currency === 'faith' ? civ.faith : civ.gold) < cost) return false;

    if (kind === 'unit') {
      const def = UNITS[itemId];
      const occ = def.isCivilian ? this.getCivilianUnitAt(city.col, city.row) : this.getCombatUnitAt(city.col, city.row);
      if (occ) return false;
      if (currency === 'faith') civ.faith -= cost; else civ.gold -= cost;
      if (itemId === 'settler') city.pop = Math.max(1, city.pop - 1);
      this.spawnUnit(city.civId, itemId, city.col, city.row);
      this.addFloatingText(city.col, city.row, `购买 ${def.name}`, currency === 'faith' ? '#d8ecff' : '#f5cd47');
    } else if (kind === 'building') {
      if (currency === 'faith') civ.faith -= cost; else civ.gold -= cost;
      this._completeBuilding(city, itemId);
    }
    if (city.civId === 0) sound.click();
    this.recomputeAllCivYields();
    return true;
  }

  buyTileForCity(cityId, col, row) {
    const city = this.getCityById(cityId);
    const tile = this.getTile(col, row);
    if (!city || !tile || tile.ownerCivId !== null || tile.ownerCsId !== null) return false;
    if (hexDistance(city.col, city.row, col, row) > 3) return false;
    const adjOwned = getNeighbors(col, row, this.mapWidth, this.mapHeight).some((n) => this.getTile(n.col, n.row)?.cityId === city.id);
    if (!adjOwned) return false;
    const cost = 50 + hexDistance(city.col, city.row, col, row) * 20;
    const civ = this.civs[city.civId];
    if (civ.gold < cost) return false;
    civ.gold -= cost; tile.ownerCivId = city.civId; tile.cityId = city.id;
    this.recomputeVisibilityForCiv(city.civId); this.recomputeAllCivYields();
    this.addFloatingText(col, row, `购入地块 -${cost}💰`, '#f5cd47');
    return true;
  }

  _completeBuilding(city, buildingId) {
    if (city.buildings.includes(buildingId)) return;
    city.buildings.push(buildingId);
    const b = BUILDINGS[buildingId];
    if (b.wallHp) { city.maxWallHp = Math.max(city.maxWallHp, b.wallHp); city.wallHp = city.maxWallHp; this.triggerEureka(city.civId, 'engineering'); }
    const cnt = (id) => this.cities.filter((c) => c.civId === city.civId && c.buildings.includes(id)).length;
    if (cnt('library') >= 2) this.triggerEureka(city.civId, 'education');
    if (cnt('market') >= 2) { this.triggerEureka(city.civId, 'banking'); this.triggerInspiration(city.civId, 'guilds'); }
    if (cnt('university') >= 2) { this.triggerEureka(city.civId, 'scientific_theory'); this.triggerInspiration(city.civId, 'ideology'); }
    if (cnt('workshop') >= 2) this.triggerEureka(city.civId, 'industrialization');
    if (cnt('bank') >= 2) this.triggerEureka(city.civId, 'economics');
    if (cnt('research_lab') >= 2) this.triggerEureka(city.civId, 'rocketry');
    if (buildingId === 'factory') { this.triggerEureka(city.civId, 'steel'); this.triggerInspiration(city.civId, 'ideology'); }
    if (cnt('shrine') + cnt('temple') >= 2) this.triggerInspiration(city.civId, 'divine_right');
    if (buildingId === 'armory') this.triggerEureka(city.civId, 'gunpowder');
    if (cnt('ancient_walls') >= 2) this.triggerEureka(city.civId, 'castles');
  }

  _completeProduction(city) {
    const p = city.production;
    if (!p) return;
    const civ = this.civs[city.civId];

    if (p.kind === 'unit') {
      const def = UNITS[p.id];
      let sc = city.col, sr = city.row;
      if (def.isNaval) {
        const coast = getNeighbors(city.col, city.row, this.mapWidth, this.mapHeight).map((n) => this.getTile(n.col, n.row)).find((t) => t && t.terrain === 'coast' && !this.getCombatUnitAt(t.col, t.row));
        if (coast) { sc = coast.col; sr = coast.row; }
      } else {
        const occ = def.isCivilian ? this.getCivilianUnitAt(city.col, city.row) : this.getCombatUnitAt(city.col, city.row);
        if (occ) {
          const free = getNeighbors(city.col, city.row, this.mapWidth, this.mapHeight).map((n) => this.getTile(n.col, n.row))
            .find((t) => t && t.terrain !== 'ocean' && t.terrain !== 'coast' && t.elevation !== 'mountain' && !(def.isCivilian ? this.getCivilianUnitAt(t.col, t.row) : this.getCombatUnitAt(t.col, t.row)));
          if (free) { sc = free.col; sr = free.row; }
        }
      }
      if (p.id === 'settler') city.pop = Math.max(1, city.pop - 1);
      this.spawnUnit(city.civId, p.id, sc, sr);
      if (city.civId === 0) this.addEvent(`🔨 ${city.name} 训练完成：${def.icon} ${def.name}`, 'goody');
    } else if (p.kind === 'building') {
      this._completeBuilding(city, p.id);
      if (city.civId === 0) this.addEvent(`🏛️ ${city.name} 建成【${BUILDINGS[p.id].name}】！`, 'goody');
    } else if (p.kind === 'district') {
      const t = this.getTile(p.col, p.row);
      if (t) {
        t.district = p.id; t.improvement = null; t.feature = null;
        city.districts.push({ id: p.id, col: p.col, row: p.row });
        this.triggerInspiration(city.civId, 'state_workforce');
        if (p.id === 'harbor') this.triggerEureka(city.civId, 'shipbuilding');
        if (p.id === 'encampment') this.triggerInspiration(city.civId, 'military_training');
        if (p.id === 'holy_site') this.triggerInspiration(city.civId, 'mysticism');
        const allDist = this.cities.filter((c) => c.civId === city.civId).flatMap((c) => c.districts);
        if (new Set(allDist.map((d) => d.id)).size >= 3) this.triggerEureka(city.civId, 'mathematics');
        if (allDist.filter((d) => d.id === 'campus').length >= 2) this.triggerInspiration(city.civId, 'recorded_history');
        if (allDist.filter((d) => d.id === 'harbor').length >= 2) this.triggerEureka(city.civId, 'cartography');
        if (allDist.filter((d) => d.id === 'theater_square' || d.id === 'acropolis').length >= 2) this.triggerInspiration(city.civId, 'humanism');
        if (city.civId === 0) { sound.eureka(); this.addEvent(`🏗️ ${city.name} 建成区域【${DISTRICTS[p.id].name}】！`, 'goody'); }
      }
    } else if (p.kind === 'wonder') {
      if (!this.isWonderBuiltAnywhere(p.id)) {
        const t = this.getTile(p.col, p.row);
        if (t) {
          t.wonder = p.id; t.improvement = null; t.feature = null;
          city.wonders.push(p.id);
          this.triggerInspiration(city.civId, 'drama_poetry');
          if (p.id === 'pyramids') {
            this.spawnUnit(city.civId, 'builder', city.col, city.row);
            this.units.filter((u) => u.civId === city.civId && u.type === 'builder').forEach((b) => { b.charges += 1; });
          } else if (p.id === 'stonehenge') civ.faith += 80;
          else if (p.id === 'big_ben') civ.gold = Math.round(civ.gold * 2);
          else if (p.id === 'great_library') TECH_LIST.filter((tk) => tk.era === 'ancient' || tk.era === 'classical').forEach((tk) => this.triggerEureka(city.civId, tk.id));
          else if (p.id === 'oxford_university') {
            const avail = TECH_LIST.find((tk) => !civ.researchedTechs.includes(tk.id) && tk.prereqs.every((pr) => civ.researchedTechs.includes(pr)));
            if (avail) this._finishTech(city.civId, avail.id);
          }
          if (city.civId === 0) sound.foundCity();
          this.addEvent(`🌟 世界奇观【${WONDERS[p.id].name}】在 ${city.name} 落成！`, 'goody');
        }
      }
    } else if (p.kind === 'project') {
      const sp = SPACE_PROJECTS.find((x) => x.id === p.id);
      if (sp && !civ.spaceProjectsDone.includes(sp.id)) {
        civ.spaceProjectsDone.push(sp.id);
        if (sp.id === 'earth_satellite') this.recomputeVisibilityForCiv(city.civId);
        if (sp.id === 'moon_landing' && civ.currentCivic) {
          civ.civicProgress[civ.currentCivic] = (civ.civicProgress[civ.currentCivic] || 0) + Math.round(civ.sciencePerTurn * 5);
        }
        if (city.civId === 0) sound.foundCity();
        this.addEvent(`🚀 ${CIVILIZATIONS[civ.civKey].name} 完成了太空项目【${sp.name}】！`, 'eureka');
        this.checkVictory();
      }
    }
    city.production = null;
  }

  // --- 科技/市政/政策 ---
  triggerEureka(civId, techId) {
    const civ = this.civs[civId], tech = TECHS[techId];
    if (!civ || !tech || civ.eurekas[techId] || civ.researchedTechs.includes(techId)) return;
    civ.eurekas[techId] = true;
    const pct = CIVILIZATIONS[civ.civKey].eurekaBonus || 0.40;
    civ.techProgress[techId] = (civ.techProgress[techId] || 0) + Math.floor(this.getTechCost(techId) * pct);
    if (civId === 0) { sound.eureka(); this.addEvent(`💡 尤里卡！【${tech.name}】推进 ${Math.round(pct * 100)}%！`, 'eureka'); }
    if (civ.techProgress[techId] >= this.getTechCost(techId)) this._finishTech(civId, techId);
  }
  triggerInspiration(civId, civicId) {
    const civ = this.civs[civId], civic = CIVICS[civicId];
    if (!civ || !civic || civ.inspirations[civicId] || civ.researchedCivics.includes(civicId)) return;
    civ.inspirations[civicId] = true;
    const pct = CIVILIZATIONS[civ.civKey].eurekaBonus || 0.40;
    civ.civicProgress[civicId] = (civ.civicProgress[civicId] || 0) + Math.floor(this.getCivicCost(civicId) * pct);
    if (civId === 0) { sound.eureka(); this.addEvent(`🎭 鼓舞！【${civic.name}】推进 ${Math.round(pct * 100)}%！`, 'inspiration'); }
    if (civ.civicProgress[civicId] >= this.getCivicCost(civicId)) this._finishCivic(civId, civicId);
  }
  _finishTech(civId, techId) {
    const civ = this.civs[civId];
    if (civ.researchedTechs.includes(techId)) return;
    civ.researchedTechs.push(techId);
    if (civ.currentTech === techId) civ.currentTech = null;
    if (techId === 'construction') this.triggerInspiration(civId, 'games_recreation');
    if (techId === 'steel') {
      // 钢铁科技为所有己方城市赋予现代城防！
      this.cities.filter((c) => c.civId === civId).forEach((c) => { c.maxWallHp = Math.max(c.maxWallHp, 250); c.wallHp = Math.max(c.wallHp, 250); });
    }
    if (civId === 0) this.addEvent(`🔬 科技完成：【${TECHS[techId].name}】！`, 'eureka');
    this.recomputeAllCivYields(); this.checkVictory();
  }
  _finishCivic(civId, civicId) {
    const civ = this.civs[civId];
    if (civ.researchedCivics.includes(civicId)) return;
    civ.researchedCivics.push(civicId);
    if (civ.currentCivic === civicId) civ.currentCivic = null;
    civ.canChangePoliciesFree = true;
    if (civicId === 'mysticism' || civicId === 'military_training' || civicId === 'civil_service') civ.availableEnvoys += 1;
    if (civicId === 'enlightenment') civ.availableEnvoys += 2;
    if (civicId === 'feudalism') this.triggerEureka(civId, 'stirrups');
    if (civId === 0) this.addEvent(`📜 市政完成：【${CIVICS[civicId].name}】！（可免费调整政策卡）`, 'inspiration');
    this.recomputeAllCivYields(); this.checkVictory();
  }

  getGovSlotCounts(civId) {
    const civ = this.civs[civId];
    const gov = GOVERNMENTS[civ.government] || GOVERNMENTS.chiefdom;
    const civDef = CIVILIZATIONS[civ.civKey];
    return {
      military: gov.slots.military + (civDef.extraMilitarySlot || 0),
      economic: gov.slots.economic + (this.civHasWonder(civId, 'big_ben') ? 1 : 0) + (civ.gpBonuses?.extraEconSlot || 0),
      diplomatic: gov.slots.diplomatic,
      wildcard: gov.slots.wildcard + (civDef.extraWildcardSlot || 0) + (this.civHasWonder(civId, 'forbidden_city') ? 1 : 0),
    };
  }
  setGovernmentAndPolicies(civId, govId, policyIds) {
    const civ = this.civs[civId], gov = GOVERNMENTS[govId];
    if (!civ || !gov || (gov.civicReq && !this.civHasCivic(civId, gov.civicReq))) return false;
    civ.government = govId;
    civ.policies = policyIds.filter((pid) => POLICIES[pid] && (!POLICIES[pid].civicReq || this.civHasCivic(civId, POLICIES[pid].civicReq)));
    civ.canChangePoliciesFree = false;
    const sl = this.getGovSlotCounts(civId);
    if (sl.military + sl.economic + sl.diplomatic + sl.wildcard >= 6) this.triggerEureka(civId, 'castles');
    this.recomputeAllCivYields();
    return true;
  }

  // --- 帝国总产出 ---
  recomputeAllCivYields() {
    for (const civ of this.civs) {
      if (!civ.alive) continue;
      const uniqueLux = new Set();
      const strat = { horses: 0, iron: 0, niter: 0, coal: 0, oil: 0 };
      for (const t of this.tiles) {
        if (t.ownerCivId !== civ.id || !t.resource || !isResourceVisible(this, civ.id, t.resource)) continue;
        const r = RESOURCES[t.resource];
        if (t.improvement || t.district || this.getCityAt(t.col, t.row)) {
          if (r.kind === 'luxury') uniqueLux.add(t.resource);
          if (r.kind === 'strategic') strat[t.resource] = (strat[t.resource] || 0) + 2;
        }
      }
      civ.strategic = strat;
      const myCities = this.cities.filter((c) => c.civId === civ.id);
      civ.luxuryAmenities = myCities.length > 0 ? Math.min(uniqueLux.size, Math.ceil((uniqueLux.size * 4) / myCities.length)) : 0;

      let sci = 0, cul = 0, gold = 0, faith = 0, totalPop = 0;
      for (const city of myCities) {
        const s = computeCityStats(this, city);
        sci += s.yields.science; cul += s.yields.culture; gold += s.yields.gold; faith += s.yields.faith;
        totalPop += city.pop;
        if (city.pop >= 10) this.triggerInspiration(civ.id, 'civil_service');
      }
      if (totalPop >= 6) this.triggerInspiration(civ.id, 'early_empire');
      if (civHasPolicy(civ, 'diplomatic_league')) { cul += 2; gold += 2; }
      if (civHasPolicy(civ, 'revelation')) { faith += 2; sci += 1; }
      if (civHasPolicy(civ, 'free_market')) gold += 8;
      if (civ.pantheon === 'dance_of_the_aurora') faith += 2;

      let maint = 0;
      const unitRed = civHasPolicy(civ, 'conscription') ? 1 : 0;
      for (const u of this.units) if (u.civId === civ.id) maint += Math.max(0, (UNITS[u.type].maintenance || 0) - unitRed);
      for (const c of myCities) {
        for (const d of c.districts) maint += DISTRICTS[d.id]?.maintenance || 0;
        for (const bId of c.buildings) maint += BUILDINGS[bId]?.maintenance || 0;
      }

      const diffMult = civ.isHuman ? 1.0 : (DIFFICULTIES[this.difficulty]?.aiYieldMult || 1.0);
      civ.sciencePerTurn = Math.max(1, Math.round((sci + 1) * diffMult * 10) / 10);
      civ.culturePerTurn = Math.max(1, Math.round((cul + 1) * diffMult * 10) / 10);
      civ.goldPerTurn = Math.round((gold * diffMult - maint) * 10) / 10;
      civ.faithPerTurn = Math.round(faith * diffMult * 10) / 10;
    }
  }

  // --- 多回合队列行军（支持本回合移动力不足时自动续走下回合！） ---
  orderUnitMoveTo(unitId, targetCol, targetRow) {
    const unit = this.getUnitById(unitId);
    if (!unit || unit.civId < 0) return { ok: false, reason: '无效单位' };
    if (unit.col === targetCol && unit.row === targetRow) return { ok: false, reason: '已在目标位置' };

    unit.returnCityId = null;
    unit.sleeping = false;
    unit.skippedTurn = false;
    unit.healUntilFull = false;
    unit.autoExplore = false;

    // 1. 若本回合一步可达，直接移动并清空目标
    if (unit.mp > 0) {
      const { reachable } = computeReachableTiles(this, unit);
      if (reachable.has(hexKey(targetCol, targetRow))) {
        unit.moveTarget = null;
        this.moveUnitTo(unit.id, targetCol, targetRow);
        return { ok: true, arrived: true, turns: 1 };
      }
    }

    // 2. 超过本回合可达范围（或本回合剩余移动力不足以进入下一格山地/森林/河流）：计算多回合路径
    const path = findPathToHex(this, unit, targetCol, targetRow);
    if (!path || path.length < 2) {
      unit.moveTarget = null;
      return { ok: false, reason: '无法到达该地块' };
    }

    const est = estimatePathTurns(this, unit, path);
    unit.moveTarget = { col: targetCol, row: targetRow };

    if (unit.mp > 0) {
      this.advanceUnitMoveTarget(unit);
    } else {
      unit.skippedTurn = true;
    }

    const arrived = unit.col === targetCol && unit.row === targetRow;
    if (!arrived && unit.civId === 0) {
      this.addFloatingText(targetCol, targetRow, `行军目标 (${est.turns}回合)`, '#fde047');
    }
    return { ok: true, arrived, turns: est.turns };
  }

  advanceUnitMoveTarget(unit) {
    if (!unit || !unit.moveTarget || unit.mp <= 0) return;
    const { col: tc, row: tr } = unit.moveTarget;
    if (unit.col === tc && unit.row === tr) {
      unit.moveTarget = null;
      return;
    }

    const { reachable } = computeReachableTiles(this, unit);
    const goalKey = hexKey(tc, tr);
    if (reachable.has(goalKey)) {
      unit.moveTarget = null;
      this.moveUnitTo(unit.id, tc, tr);
      return;
    }

    const path = findPathToHex(this, unit, tc, tr);
    if (!path || path.length < 2) {
      unit.moveTarget = null;
      if (unit.civId === 0) this.addEvent(`⚠️ ${UNITS[unit.type].name} 前往目标的路线受阻，已暂停行军。`, 'info');
      return;
    }

    let bestStep = null;
    for (let i = path.length - 1; i >= 1; i--) {
      if (reachable.has(hexKey(path[i].col, path[i].row))) {
        bestStep = path[i];
        break;
      }
    }

    if (bestStep) {
      const keepTarget = { col: tc, row: tr };
      this.moveUnitTo(unit.id, bestStep.col, bestStep.row);
      if (unit.col === tc && unit.row === tr) {
        unit.moveTarget = null;
      } else {
        unit.moveTarget = keepTarget;
        // 如果本回合还剩少量移动力，但不足以进入路径上的下一格（例如剩 1 MP 面对森林/丘陵），自动挂起本回合，下回合继续！
        if (unit.mp > 0) {
          const nextReach = computeReachableTiles(this, unit).reachable;
          const nextPath = findPathToHex(this, unit, tc, tr);
          const canContinue = nextPath && nextPath.length >= 2 && nextReach.has(hexKey(nextPath[1].col, nextPath[1].row));
          if (!canContinue) {
            unit.skippedTurn = true;
          }
        }
      }
    } else {
      // 本回合剩余移动力不够走第一步（如 1 MP 面对丘陵/森林），保留 moveTarget，跳过本回合剩余行动，下回合自动续走！
      unit.skippedTurn = true;
      if (unit.civId === 0) {
        this.addFloatingText(unit.col, unit.row, '剩余移动力不足，下回合继续', '#93c5fd');
      }
    }
  }

  advanceAutoExplore(unit) {
    if (!unit || !unit.autoExplore || unit.mp <= 0) return;
    const civ = this.civs[unit.civId];
    if (!civ) return;

    // 最多走 3 步防止循环
    for (let guard = 0; guard < 3 && unit.mp > 0; guard++) {
      // 周围 2 格遇敌立即中止自动探索
      const danger = this.units.some((e) => !e.isCivilian && e.civId !== unit.civId && this.areAtWar(unit.civId, e.civId) && hexDistance(unit.col, unit.row, e.col, e.row) <= 2);
      if (danger) {
        unit.autoExplore = false;
        if (unit.civId === 0) this.addEvent(`⚠️ ${UNITS[unit.type].name} 探索时发现敌人，已交还指挥权！`, 'war');
        return;
      }

      const { reachable } = computeReachableTiles(this, unit);
      if (reachable.size === 0) break;

      let best = null, bestScore = -1;
      for (const key of reachable.keys()) {
        const [c, r] = key.split(',').map(Number);
        const t = this.getTile(c, r);
        if (!t) continue;
        let sc = 0;
        if (t.goodyHut) sc += 120; // 优先踩部落村庄！
        // 统计周围 2 格内未探索迷雾数量
        for (const h of getHexesInRange(c, r, 2, this.mapWidth, this.mapHeight)) {
          if (civ.explored[h.row * this.mapWidth + h.col] === 0) sc += (h.dist === 1 ? 5 : 2.5);
        }
        if (t.elevation === 'hills') sc += 2;
        if (sc > bestScore) { bestScore = sc; best = { c, r }; }
      }

      if (best && bestScore > 0) {
        const keepAuto = unit.autoExplore;
        this.moveUnitTo(unit.id, best.c, best.r);
        unit.autoExplore = keepAuto;
      } else {
        // 附近已无迷雾，寻找地图上最近的未探索边缘并朝它前进
        let fogTarget = null, fogDist = 999;
        for (const t of this.tiles) {
          if (t.terrain === 'ocean' || t.elevation === 'mountain') continue;
          if (civ.explored[t.row * this.mapWidth + t.col] === 0) {
            const d = hexDistance(unit.col, unit.row, t.col, t.row);
            if (d < fogDist) { fogDist = d; fogTarget = t; }
          }
        }
        if (!fogTarget) {
          unit.autoExplore = false;
          if (unit.civId === 0) this.addEvent(`🧭 ${UNITS[unit.type].name} 已完成陆地探索！`, 'goody');
          return;
        }
        const path = findPathToHex(this, unit, fogTarget.col, fogTarget.row);
        if (!path || path.length < 2) { unit.autoExplore = false; return; }
        let step = null;
        for (let i = path.length - 1; i >= 1; i--) {
          if (reachable.has(hexKey(path[i].col, path[i].row))) { step = path[i]; break; }
        }
        if (step) {
          const keepAuto = unit.autoExplore;
          this.moveUnitTo(unit.id, step.col, step.row);
          unit.autoExplore = keepAuto;
        } else {
          break;
        }
      }
    }
    if (unit.mp > 0 && unit.autoExplore) unit.skippedTurn = true;
  }

  // --- 单位一键「返回最近己方城市/主城休整」 ---
  orderUnitReturnHome(unitId) {
    const unit = this.getUnitById(unitId);
    if (!unit || unit.civId < 0) return { ok: false, reason: '无效单位' };
    const myCities = this.cities.filter((c) => c.civId === unit.civId);
    if (!myCities.length) return { ok: false, reason: '尚未建立任何城市' };

    // 优先选最近且同层未被占用的己方城市（或主城）
    myCities.sort((a, b) => {
      const da = hexDistance(unit.col, unit.row, a.col, a.row);
      const db = hexDistance(unit.col, unit.row, b.col, b.row);
      return da - db;
    });
    const targetCity = myCities.find((c) => {
      if (c.col === unit.col && c.row === unit.row) return true;
      const occ = unit.isCivilian ? this.getCivilianUnitAt(c.col, c.row) : this.getCombatUnitAt(c.col, c.row);
      return !occ || occ.id === unit.id;
    }) || myCities[0];

    if (unit.col === targetCity.col && unit.row === targetCity.row) {
      unit.healUntilFull = true;
      unit.fortifyTurns = Math.max(1, unit.fortifyTurns);
      unit.returnCityId = null;
      unit.mp = 0;
      this.addFloatingText(unit.col, unit.row, '城内休整中 (+20❤️/回合)', '#4ade80');
      return { ok: true, arrived: true, cityName: targetCity.name };
    }

    unit.returnCityId = targetCity.id;
    unit.moveTarget = null;
    unit.autoExplore = false;
    unit.healUntilFull = false;
    unit.sleeping = false;
    unit.skippedTurn = false;
    this.advanceUnitReturnHome(unit);
    return { ok: true, arrived: unit.col === targetCity.col && unit.row === targetCity.row, cityName: targetCity.name };
  }

  advanceUnitReturnHome(unit) {
    if (!unit || !unit.returnCityId || unit.mp <= 0) return;
    const city = this.getCityById(unit.returnCityId);
    if (!city || city.civId !== unit.civId) { unit.returnCityId = null; return; }
    if (unit.col === city.col && unit.row === city.row) {
      unit.returnCityId = null;
      unit.healUntilFull = true;
      unit.fortifyTurns = Math.max(1, unit.fortifyTurns);
      unit.mp = 0;
      this.addFloatingText(unit.col, unit.row, '已回城休整 (+20❤️)', '#4ade80');
      return;
    }

    // 检查是否可以直接进入目标城市
    const { reachable } = computeReachableTiles(this, unit);
    const cityKey = hexKey(city.col, city.row);
    if (reachable.has(cityKey)) {
      this.moveUnitTo(unit.id, city.col, city.row);
      unit.returnCityId = null;
      unit.healUntilFull = true;
      unit.fortifyTurns = Math.max(1, unit.fortifyTurns);
      unit.mp = 0;
      this.addFloatingText(unit.col, unit.row, '回城休整 (+20❤️)', '#4ade80');
      return;
    }

    // A* 沿着最短路向目标城市推进本回合能到达的最远格
    const path = findPathToHex(this, unit, city.col, city.row);
    if (!path || path.length < 2) { unit.returnCityId = null; return; }
    let bestStep = null;
    for (let i = path.length - 1; i >= 1; i--) {
      if (reachable.has(hexKey(path[i].col, path[i].row))) {
        bestStep = path[i];
        break;
      }
    }
    if (bestStep) {
      const keepTarget = unit.returnCityId;
      this.moveUnitTo(unit.id, bestStep.col, bestStep.row);
      unit.returnCityId = keepTarget;
      if (unit.col === city.col && unit.row === city.row) {
        unit.returnCityId = null;
        unit.healUntilFull = true;
        unit.fortifyTurns = Math.max(1, unit.fortifyTurns);
        unit.mp = 0;
      }
    } else {
      unit.returnCityId = null;
    }
  }

  // --- 回合结算 ---
  endTurn(aiController) {
    if (this.winner) return;
    sound.endTurn();

    if (aiController) {
      for (const civ of this.civs) if (!civ.isHuman && civ.alive) aiController.runCivTurn(this, civ.id);
      aiController.runBarbariansTurn(this);
    }

    this.recomputeAllCivYields();

    for (const civ of this.civs) {
      if (!civ.alive) continue;
      civ.gold = Math.max(0, Math.round((civ.gold + civ.goldPerTurn) * 10) / 10);
      civ.faith = Math.round((civ.faith + civ.faithPerTurn) * 10) / 10;
      if (civ.faith >= 25) this.triggerInspiration(civ.id, 'mysticism');

      // 城邦影响力积累 -> 每 60 点获得 1 名使者
      const gov = GOVERNMENTS[civ.government] || GOVERNMENTS.chiefdom;
      let infGain = 2 + (civ.government === 'monarchy' ? 2 : 0) + (civHasPolicy(civ, 'charismatic_leader') ? 2 : 0) + (civHasPolicy(civ, 'diplomatic_league') ? 1 : 0);
      civ.influenceStored = (civ.influenceStored || 0) + infGain;
      if (civ.influenceStored >= 60) {
        civ.influenceStored -= 60;
        civ.availableEnvoys += 1;
        if (civ.id === 0) this.addEvent('🏛️ 影响力达到里程碑，获得 +1 城邦使者！', 'goody');
      }

      // 伟人点数积累
      const gpMult = 1 + (gov.effects?.gpMult || 0);
      for (const city of this.cities) {
        if (city.civId !== civ.id) continue;
        for (const d of city.districts) {
          const gtype = DISTRICTS[d.id]?.gpType;
          if (gtype) {
            let pts = 2 + (this.isSuzerainOf(civ.id, 'bologna') ? 2 : 0);
            if (gtype === 'scientist' && civHasPolicy(civ, 'inspiration_card')) pts += 2;
            civ.gpPoints[gtype] = Math.round(((civ.gpPoints[gtype] || 0) + pts * gpMult) * 10) / 10;
          }
        }
      }

      if (civ.currentTech && TECHS[civ.currentTech]) {
        civ.techProgress[civ.currentTech] = (civ.techProgress[civ.currentTech] || 0) + civ.sciencePerTurn;
        if (civ.techProgress[civ.currentTech] >= this.getTechCost(civ.currentTech)) this._finishTech(civ.id, civ.currentTech);
      }
      if (civ.currentCivic && CIVICS[civ.currentCivic]) {
        civ.civicProgress[civ.currentCivic] = (civ.civicProgress[civ.currentCivic] || 0) + civ.culturePerTurn;
        if (civ.civicProgress[civ.currentCivic] >= this.getCivicCost(civ.currentCivic)) this._finishCivic(civ.id, civ.currentCivic);
      }
    }

    this.tradeRoutes = this.tradeRoutes.filter((tr) => { tr.turnsLeft -= 1; return tr.turnsLeft > 0; });

    for (const city of this.cities) {
      const stats = computeCityStats(this, city);
      city.hasAttacked = false;
      city.hp = Math.min(city.maxHp, city.hp + 15);
      if (city.maxWallHp > 0) city.wallHp = Math.min(city.maxWallHp, city.wallHp + 10);

      city.foodStored += stats.netFood;
      if (city.foodStored >= stats.foodNeeded) {
        city.foodStored -= stats.foodNeeded; city.pop += 1;
        this.addFloatingText(city.col, city.row, `+1 人口 (${city.pop})`, '#6ed66e');
      } else if (city.foodStored < 0) { city.foodStored = 0; if (city.pop > 1) city.pop -= 1; }

      const borderMult = this.civs[city.civId]?.pantheon === 'religious_settlements' ? 1.15 : 1.0;
      city.cultureBorderStored += stats.yields.culture * borderMult;
      const borderCost = 18 + this.tiles.filter((t) => t.cityId === city.id).length * 4;
      if (city.cultureBorderStored >= borderCost) { city.cultureBorderStored -= borderCost; this._expandCityBorder(city); }

      if (city.production) {
        const civ = this.civs[city.civId], civDef = CIVILIZATIONS[civ.civKey], gov = GOVERNMENTS[civ.government];
        const p = city.production;
        let bonusPct = 0, flatAdd = 0;
        if (p.kind === 'unit') {
          const u = UNITS[p.id];
          if (p.id === 'settler' && civHasPolicy(civ, 'colonization')) bonusPct += 0.50;
          if (p.id === 'builder' && civHasPolicy(civ, 'ilkum')) bonusPct += 0.30;
          if ((u.unitClass === 'melee' || u.unitClass === 'ranged' || u.unitClass === 'anti_cav') && civHasPolicy(civ, 'agoge')) bonusPct += 0.50;
          if ((u.unitClass === 'light_cav' || u.unitClass === 'heavy_cav') && civHasPolicy(civ, 'maneuver')) bonusPct += 0.50;
          if ((u.era === 'medieval' || u.era === 'renaissance' || u.era === 'industrial' || u.era === 'modern') && civHasPolicy(civ, 'chivalry')) bonusPct += 0.50;
          if (gov?.effects?.allUnitProdPct && !u.isCivilian) bonusPct += gov.effects.allUnitProdPct;
          if (civ.pantheon === 'god_of_the_forge' && !u.isCivilian && (u.era === 'ancient' || u.era === 'classical')) bonusPct += 0.25;
          if (city.isCapital && this.getEnvoysIn(city.civId, 'carthage') >= 1) flatAdd += 2;
          if (city.districts.some((d) => d.id === 'encampment') && this.getEnvoysIn(city.civId, 'carthage') >= 3) flatAdd += 2;
        } else if (p.kind === 'building') {
          if (BUILDINGS[p.id]?.wallHp && civHasPolicy(civ, 'limes')) bonusPct += 1.0;
        } else if (p.kind === 'wonder') {
          if (civHasPolicy(civ, 'corvee')) bonusPct += 0.15;
          if (gov?.effects?.wonderProdPct) bonusPct += gov.effects.wonderProdPct;
          if (civDef.riverBuildBonus && this.getTile(p.col, p.row)?.hasRiver) bonusPct += civDef.riverBuildBonus;
        } else if (p.kind === 'district') {
          if (civDef.riverBuildBonus && this.getTile(p.col, p.row)?.hasRiver) bonusPct += civDef.riverBuildBonus;
          if (p.id === 'spaceport' && civHasPolicy(civ, 'integrated_space_cell')) bonusPct += 0.30;
        } else if (p.kind === 'project') {
          if (civHasPolicy(civ, 'integrated_space_cell')) bonusPct += 0.30;
          if (this.isSuzerainOf(city.civId, 'hongkong')) bonusPct += 0.20;
        }
        const diffMult = civ.isHuman ? 1.0 : (DIFFICULTIES[this.difficulty]?.aiYieldMult || 1.0);
        p.progress += (stats.yields.prod + flatAdd) * (1 + bonusPct) * diffMult;
        if (p.progress >= p.cost) this._completeProduction(city);
      }
    }

    for (const u of this.units) {
      const inOwnCity = this.getCityAt(u.col, u.row)?.civId === u.civId;
      const rested = (u.mp >= u.maxMp - 0.01 || u.fortifyTurns > 0 || u.healUntilFull || inOwnCity) && !u.hasAttacked;
      u.mp = u.maxMp;
      u.hasAttacked = false;
      u.skippedTurn = false; // 新回合自动恢复「跳过本回合」的单位！

      // 休眠警戒单位若 2 格内发现敌人，自动唤醒
      if (u.civId === 0 && u.sleeping) {
        const nearEnemy = this.units.some((e) => !e.isCivilian && e.civId !== 0 && this.areAtWar(0, e.civId) && hexDistance(u.col, u.row, e.col, e.row) <= 2);
        if (nearEnemy) {
          u.sleeping = false;
          this.addEvent(`⚠️ 警戒中的 ${UNITS[u.type].name} 发现敌人接近，已自动唤醒！`, 'war');
        }
      }

      if (rested && u.hp < 100 && !u.isCivilian) {
        const tile = this.getTile(u.col, u.row);
        let heal = tile?.ownerCivId === u.civId ? 15 : 10;
        if (inOwnCity) heal = 20;
        if (u.promotions.includes('march')) heal += 5;
        const gained = Math.min(100 - u.hp, heal);
        u.hp += gained;
        if (u.civId === 0 && gained > 0) {
          this.addFloatingText(u.col, u.row, `+${gained} ❤️ 休整回复`, '#4ade80');
        }
        if (u.hp >= 100 && u.healUntilFull) {
          u.healUntilFull = false;
          u.fortifyTurns = 0;
          if (u.civId === 0) this.addEvent(`❤️ ${UNITS[u.type].name} 已休整至满血，随时待命！`, 'goody');
        }
      }
      if (u.fortifyTurns > 0) u.fortifyTurns = Math.min(2, u.fortifyTurns + 1);
    }

    // 自动推进已下达「返回主城休整 / 多回合行军 / 自动探索」指令的玩家单位
    for (const u of this.units.slice()) {
      if (u.civId !== 0 || !this.getUnitById(u.id)) continue;
      const danger = this.units.some((e) => !e.isCivilian && e.civId !== 0 && this.areAtWar(0, e.civId) && hexDistance(u.col, u.row, e.col, e.row) <= 2);

      if (u.returnCityId && u.mp > 0) {
        if (danger) {
          u.returnCityId = null;
          this.addEvent(`⚠️ ${UNITS[u.type].name} 回城途中遭遇敌人，已交还指挥权！`, 'war');
        } else {
          this.advanceUnitReturnHome(u);
        }
      } else if (u.moveTarget && u.mp > 0) {
        if (danger) {
          u.moveTarget = null;
          this.addEvent(`⚠️ ${UNITS[u.type].name} 行军途中遭遇敌人，已交还指挥权！`, 'war');
        } else {
          this.advanceUnitMoveTarget(u);
        }
      } else if (u.autoExplore && u.mp > 0) {
        this.advanceAutoExplore(u);
      }
    }

    for (const d of Object.values(this.diplomacy)) if (d.peaceCooldown > 0) d.peaceCooldown -= 1;

    this.turn += 1;
    this.recomputeAllVisibility();
    this.recomputeAllCivYields();
    this.checkVictory();
  }

  _expandCityBorder(city) {
    const cands = getHexesInRange(city.col, city.row, 3, this.mapWidth, this.mapHeight)
      .map((h) => ({ dist: h.dist, tile: this.getTile(h.col, h.row) }))
      .filter((x) => x.tile && x.tile.ownerCivId === null && x.tile.ownerCsId === null && x.tile.terrain !== 'ocean')
      .filter((x) => getNeighbors(x.tile.col, x.tile.row, this.mapWidth, this.mapHeight).some((n) => this.getTile(n.col, n.row)?.cityId === city.id));
    if (!cands.length) return;
    cands.sort((a, b) => ((b.tile.resource ? 10 : 0) + (b.tile.hasRiver ? 3 : 0) - b.dist * 3) - ((a.tile.resource ? 10 : 0) + (a.tile.hasRiver ? 3 : 0) - a.dist * 3));
    cands[0].tile.ownerCivId = city.civId; cands[0].tile.cityId = city.id;
  }

  getVictoryProgress() {
    const totalCivs = this.civs.length;
    return this.civs.map((civ) => {
      const def = CIVILIZATIONS[civ.civKey];
      const myCities = this.cities.filter((c) => c.civId === civ.id);
      const origCaps = this.civs.filter((o) => this.cities.some((c) => c.originalOwnerId === o.id && c.civId === civ.id)).length;
      const wonders = myCities.reduce((a, c) => a + c.wonders.length, 0);
      const spaceStage = civ.spaceProjectsDone?.length || 0;
      const score = myCities.length * 25 + myCities.reduce((a, c) => a + c.pop * 5, 0) +
        civ.researchedTechs.length * 8 + civ.researchedCivics.length * 8 + wonders * 40 + spaceStage * 80 + (civ.recruitedGPs?.length || 0) * 20;
      return {
        civId: civ.id, name: `${def.icon} ${def.name}`, leader: def.leader, alive: civ.alive,
        domination: `${origCaps}/${totalCivs}`,
        science: `太空 ${spaceStage}/3 (科技 ${civ.researchedTechs.length}/${TECH_LIST.length})`,
        culture: `市政 ${civ.researchedCivics.length}/${CIVIC_LIST.length} · 奇观 ${wonders}`,
        score,
      };
    }).sort((a, b) => b.score - a.score);
  }

  checkVictory() {
    if (this.winner) return;
    const alive = this.civs.filter((c) => c.alive);
    if (alive.length === 1) {
      this.winner = { civId: alive[0].id, type: '征服胜利', reason: '所有敌对主要文明均已被征服！' };
      return;
    }
    for (const civ of alive) {
      if (civ.spaceProjectsDone?.includes('mars_colony')) {
        this.winner = { civId: civ.id, type: '科技胜利', reason: '率先完成地球卫星、载人登月与火星殖民地，带领人类迈向星辰大海！' };
        return;
      }
      if (civ.researchedCivics.includes('ideology') && civ.researchedCivics.length >= CIVIC_LIST.length - 1 &&
          this.cities.filter((c) => c.civId === civ.id).reduce((a, c) => a + c.wonders.length, 0) >= 3) {
        this.winner = { civId: civ.id, type: '文化胜利', reason: '伟大的意识形态与世界奇观在文化上征服了全人类！' };
        return;
      }
    }
    if (this.turn >= (GAME_SPEEDS[this.gameSpeed]?.maxTurns || 300)) {
      const top = this.getVictoryProgress()[0];
      this.winner = { civId: top.civId, type: '分数胜利', reason: `300 回合结束时以 ${top.score} 分拔得头筹！` };
    }
  }

  getYearString() {
    const t = this.turn;
    let yr;
    if (t <= 50) yr = -4000 + (t - 1) * 40;
    else if (t <= 100) yr = -2000 + (t - 50) * 25;
    else if (t <= 160) yr = -750 + (t - 100) * 20;
    else if (t <= 220) yr = 450 + (t - 160) * 15;
    else yr = 1350 + (t - 220) * 8;
    return yr < 0 ? `公元前${Math.abs(yr)}年` : `公元${yr}年`;
  }

  getPlayerEraName() {
    const civ = this.civs[0];
    if (!civ) return '远古时代';
    const eras = ['ancient', 'classical', 'medieval', 'renaissance', 'industrial', 'modern'];
    const labels = { ancient: '远古时代', classical: '古典时代', medieval: '中世纪', renaissance: '文艺复兴', industrial: '工业时代', modern: '现代纪元' };
    let maxIdx = 0;
    for (const tid of civ.researchedTechs) {
      const idx = eras.indexOf(TECHS[tid]?.era);
      if (idx > maxIdx) maxIdx = idx;
    }
    return labels[eras[maxIdx]];
  }

  addEvent(text, kind = 'info') {
    this.events.unshift({ turn: this.turn, text, kind });
    if (this.events.length > 28) this.events.pop();
  }
  addFloatingText(col, row, text, color = '#fff') {
    this.floatingTexts.push({ col, row, text, color, born: performance.now(), duration: 1500 });
  }

  serialize(saveName = '手动存档') {
    const pCiv = this.civs[0], def = CIVILIZATIONS[pCiv.civKey];
    return {
      name: saveName,
      meta: {
        name: saveName, civName: def.name, leaderName: def.leader,
        turn: this.turn, year: this.getYearString(),
        difficulty: DIFFICULTIES[this.difficulty]?.name || this.difficulty,
        savedAt: new Date().toLocaleString('zh-CN'),
      },
      state: {
        mapWidth: this.mapWidth, mapHeight: this.mapHeight, turn: this.turn, difficulty: this.difficulty, gameSpeed: this.gameSpeed, mapType: this.mapType, seed: this.seed,
        tiles: this.tiles, civs: this.civs, cities: this.cities, cityStates: this.cityStates,
        units: this.units, tradeRoutes: this.tradeRoutes, diplomacy: this.diplomacy, barbCamps: this.barbCamps,
        claimedPantheons: this.claimedPantheons, claimedGreatPeople: this.claimedGreatPeople,
        events: this.events, nextUnitId: this.nextUnitId, nextCityId: this.nextCityId, winner: this.winner,
      },
    };
  }

  deserialize(payload) {
    const s = payload.state || payload;
    this.mapWidth = s.mapWidth; this.mapHeight = s.mapHeight; this.turn = s.turn; this.difficulty = s.difficulty; this.gameSpeed = s.gameSpeed || 'standard'; this.mapType = s.mapType || 'continents'; this.seed = s.seed || 0;
    this.tiles = s.tiles; this.civs = s.civs; this.cities = s.cities; this.cityStates = s.cityStates || [];
    this.units = s.units; this.tradeRoutes = s.tradeRoutes || []; this.diplomacy = s.diplomacy || {};
    this.barbCamps = s.barbCamps || []; this.claimedPantheons = s.claimedPantheons || [];
    this.claimedGreatPeople = s.claimedGreatPeople || []; this.events = s.events || [];
    this.nextUnitId = s.nextUnitId; this.nextCityId = s.nextCityId; this.winner = s.winner || null;
    this.floatingTexts = [];
    this.recomputeAllVisibility(); this.recomputeAllCivYields();
  }
}

exports.GAME_SPEEDS = GAME_SPEEDS;
exports.DIFFICULTIES = DIFFICULTIES;
exports.MAP_SIZES = MAP_SIZES;
exports.GameState = GameState;
exports.MAP_TYPES = MAP_TYPES;

  };

  __modules['engine/mapgen.js'] = function (__require, exports, module) {
// 《文明6》风格程序化地图生成器 v2
// 支持：大陆噪声、气候带、六边形边河流、自然奇观、五类战略/奢侈/加成资源、城邦领地、部落村庄、蛮族营地

const { getNeighbors, getHexesInRange, hexDistance, oppositeDir } = __require('core/hex.js');
const { NATURAL_WONDERS, RESOURCES } = __require('data/entities.js');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeValueNoise(seed, gridW = 32, gridH = 32) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(gridW * gridH);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  return function sample(x, y) {
    const gx = ((x % gridW) + gridW) % gridW;
    const gy = ((y % gridH) + gridH) % gridH;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = (x0 + 1) % gridW;
    const y1 = (y0 + 1) % gridH;
    const fx = fade(gx - x0);
    const fy = fade(gy - y0);
    const v00 = grid[y0 * gridW + x0];
    const v10 = grid[y0 * gridW + x1];
    const v01 = grid[y1 * gridW + x0];
    const v11 = grid[y1 * gridW + x1];
    return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
  };
}

function fbm(noiseFn, x, y, octaves = 4) {
  let val = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += noiseFn(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

const MAP_TYPES = {
  continents:  { id: 'continents',  name: '大陆',     desc: '被宽阔大洋分隔的多座主要大陆，平衡海陆探索与征服。' },
  pangaea:     { id: 'pangaea',     name: '盘古大陆', desc: '所有文明诞生于同一块超级大陆，适合陆军会战与早期扩张。' },
  archipelago: { id: 'archipelago', name: '群岛',     desc: '星罗棋布的岛屿与狭窄海峡，海军、港口与航海科技至关重要。' },
  inland_sea:  { id: 'inland_sea',  name: '内海',     desc: '四周肥沃陆地环抱中央广阔地中海，资源密集且多线博弈。' },
};

function generateMap(width, height, civCount, cityStateCount = 4, seed = Date.now(), mapType = 'continents', noBarbarians = false) {
  const rng = mulberry32(seed);
  const elevNoise = makeValueNoise(seed + 11, 24, 24);
  const moistNoise = makeValueNoise(seed + 97, 24, 24);
  const detailNoise = makeValueNoise(seed + 313, 32, 32);

  const continents = [];
  if (mapType === 'pangaea') {
    continents.push({ cx: width * 0.50, cy: height * 0.50, rx: width * 0.42, ry: height * 0.40 });
    continents.push({ cx: width * 0.34, cy: height * 0.44, rx: width * 0.24, ry: height * 0.28 });
    continents.push({ cx: width * 0.66, cy: height * 0.56, rx: width * 0.24, ry: height * 0.28 });
  } else if (mapType === 'archipelago') {
    const islandCount = Math.max(8, Math.floor((width * height) / 140));
    for (let i = 0; i < islandCount; i++) {
      continents.push({
        cx: width * (0.12 + rng() * 0.76),
        cy: height * (0.14 + rng() * 0.72),
        rx: 3.6 + rng() * 3.8,
        ry: 2.8 + rng() * 3.0,
      });
    }
  } else {
    const contCount = width >= 72 ? 5 : width >= 54 ? 4 : width >= 38 ? 3 : 2;
    for (let i = 0; i < contCount; i++) {
      continents.push({
        cx: width * ((i + 0.5) / contCount) + (rng() - 0.5) * 4,
        cy: height * (0.34 + rng() * 0.32),
        rx: width / (contCount * 1.42),
        ry: height * 0.36,
      });
    }
  }

  const tiles = [];
  const heightMap = new Float32Array(width * height);

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      let h;
      const n = fbm(elevNoise, col * 0.14, row * 0.14, 4);

      if (mapType === 'inland_sea') {
        const dx = (col - width * 0.5) / (width * 0.34);
        const dy = (row - height * 0.5) / (height * 0.32);
        const centerDist = Math.sqrt(dx * dx + dy * dy);
        // 中央低洼成内海，四周隆起成大陆环
        const ringFactor = Math.min(1, Math.max(0, (centerDist - 0.45) * 1.15));
        const polarEdge = Math.min(1, Math.min(row, height - 1 - row) / 1.8);
        h = (ringFactor * 0.58 + n * 0.52) * (0.35 + 0.65 * polarEdge);
      } else {
        let contFactor = 0;
        for (const c of continents) {
          const dx = (col - c.cx) / c.rx;
          const dy = (row - c.cy) / c.ry;
          const d = Math.sqrt(dx * dx + dy * dy);
          contFactor = Math.max(contFactor, Math.max(0, 1 - d * (mapType === 'archipelago' ? 0.92 : 0.85)));
        }
        const edgeX = Math.min(col, width - 1 - col) / 3.0;
        const edgeY = Math.min(row, height - 1 - row) / 2.4;
        const edgeMask = Math.min(1, edgeX, edgeY);
        const weight = mapType === 'archipelago' ? 0.72 : 0.62;
        h = (contFactor * weight + n * (mapType === 'archipelago' ? 0.38 : 0.55)) * (0.25 + 0.75 * edgeMask);
      }
      heightMap[row * width + col] = h;

      const lat = Math.abs((row / (height - 1)) * 2 - 1);
      const moist = fbm(moistNoise, col * 0.16, row * 0.16, 3);
      const det = detailNoise(col * 0.4, row * 0.4);

      let terrain = 'ocean';
      let elevation = 'flat';
      let feature = null;

      if (h > 0.43) {
        if (lat > 0.87) terrain = 'snow';
        else if (lat > 0.73) terrain = moist > 0.48 ? 'tundra' : 'plains';
        else if (lat > 0.27 && lat < 0.52 && moist < 0.37) terrain = 'desert';
        else if (moist > 0.50) terrain = 'grassland';
        else terrain = 'plains';

        if (h > 0.78 || (h > 0.71 && det > 0.72)) elevation = 'mountain';
        else if (h > 0.60 || (h > 0.52 && det > 0.66)) elevation = 'hills';

        if (elevation !== 'mountain') {
          if (terrain === 'grassland' || terrain === 'plains') {
            if (lat < 0.30 && moist > 0.58 && det > 0.42) feature = 'rainforest';
            else if (moist > 0.53 && det > 0.46) feature = 'woods';
            else if (terrain === 'grassland' && elevation === 'flat' && moist > 0.72 && det < 0.25) feature = 'marsh';
          } else if (terrain === 'tundra' && moist > 0.55 && det > 0.52) {
            feature = 'woods';
          } else if (terrain === 'desert' && elevation === 'flat' && det > 0.90) {
            feature = 'oasis';
          }
        }
      }

      tiles.push({
        col, row, terrain, elevation, feature,
        rivers: [false, false, false, false, false, false],
        hasRiver: false,
        resource: null,
        naturalWonder: null,
        improvement: null,
        district: null,
        wonder: null,
        road: false,
        ownerCivId: null,
        ownerCsId: null,
        cityId: null,
        goodyHut: false,
        barbCamp: false,
      });
    }
  }

  const getTile = (c, r) => (c >= 0 && c < width && r >= 0 && r < height ? tiles[r * width + c] : null);

  for (const t of tiles) {
    if (t.terrain === 'ocean') {
      const nbs = getNeighbors(t.col, t.row, width, height);
      if (nbs.some((n) => {
        const nt = getTile(n.col, n.row);
        return nt && nt.terrain !== 'ocean' && nt.terrain !== 'coast';
      })) t.terrain = 'coast';
    }
  }

  // 生成六边形边河流
  const riverSources = tiles
    .filter((t) => (t.elevation === 'mountain' || t.elevation === 'hills') && t.terrain !== 'snow')
    .sort(() => rng() - 0.5);

  let riversBuilt = 0;
  const maxRivers = Math.max(10, Math.floor((width * height) / 72));
  for (const src of riverSources) {
    if (riversBuilt >= maxRivers) break;
    if (src.hasRiver) continue;
    let cur = src;
    const visited = new Set([`${cur.col},${cur.row}`]);
    let steps = 0;
    const pathEdges = [];
    while (steps < 16) {
      const nbs = getNeighbors(cur.col, cur.row, width, height)
        .map((n) => ({ ...n, tile: getTile(n.col, n.row) }))
        .filter((n) => n.tile && !visited.has(`${n.col},${n.row}`));
      if (nbs.length === 0) break;
      const waterNb = nbs.find((n) => n.tile.terrain === 'coast' || n.tile.terrain === 'ocean');
      if (waterNb) {
        if (steps >= 2) pathEdges.push({ a: cur, dir: waterNb.dir, b: waterNb.tile });
        break;
      }
      nbs.sort((x, y) => heightMap[x.row * width + x.col] - heightMap[y.row * width + y.col]);
      const next = nbs[0];
      const sideNb = nbs.length > 1 ? nbs[1] : next;
      pathEdges.push({ a: cur, dir: sideNb.dir, b: sideNb.tile });
      visited.add(`${next.col},${next.row}`);
      cur = next.tile;
      steps++;
    }
    if (pathEdges.length >= 3) {
      for (const e of pathEdges) {
        if (e.a.terrain !== 'ocean' && e.a.terrain !== 'coast') { e.a.rivers[e.dir] = true; e.a.hasRiver = true; }
        if (e.b.terrain !== 'ocean' && e.b.terrain !== 'coast') { e.b.rivers[oppositeDir(e.dir)] = true; e.b.hasRiver = true; }
      }
      riversBuilt++;
    }
  }

  for (const t of tiles) {
    if (t.hasRiver && t.terrain === 'desert' && t.elevation === 'flat' && !t.feature) t.feature = 'floodplains';
  }

  // 自然奇观
  const wonderDefs = Object.values(NATURAL_WONDERS).sort(() => rng() - 0.5);
  const placedWonders = [];
  for (const nw of wonderDefs) {
    if (placedWonders.length >= Math.min(4, Math.max(3, Math.floor(width / 16)))) break;
    const candidates = tiles.filter((t) => nw.isWater ? t.terrain === 'coast' : (t.elevation === 'mountain' && t.terrain !== 'snow' && t.terrain !== 'tundra'));
    if (!candidates.length) continue;
    const pick = candidates[Math.floor(rng() * candidates.length)];
    if (placedWonders.some((w) => hexDistance(w.col, w.row, pick.col, pick.row) < 8)) continue;
    pick.naturalWonder = nw.id;
    placedWonders.push(pick);
  }

  // 资源分布
  const resourceList = Object.values(RESOURCES);
  const bonusRes = resourceList.filter((r) => r.kind === 'bonus');
  const luxRes = resourceList.filter((r) => r.kind === 'luxury');
  const stratRes = resourceList.filter((r) => r.kind === 'strategic');

  for (const t of tiles) {
    if (t.elevation === 'mountain' || t.naturalWonder || t.feature === 'oasis' || t.terrain === 'ocean') continue;
    const roll = rng();
    if (roll < 0.055) {
      const valid = stratRes.filter((r) => r.terrains.includes(t.terrain));
      if (valid.length) t.resource = valid[Math.floor(rng() * valid.length)].id;
    } else if (roll < 0.105) {
      const valid = luxRes.filter((r) => r.terrains.includes(t.terrain));
      if (valid.length) t.resource = valid[Math.floor(rng() * valid.length)].id;
    } else if (roll < 0.22) {
      const valid = bonusRes.filter((r) => r.terrains.includes(t.terrain));
      if (valid.length) t.resource = valid[Math.floor(rng() * valid.length)].id;
    }
  }

  // 主要文明出生地
  const startCandidates = tiles.filter((t) => {
    if (t.terrain === 'ocean' || t.terrain === 'coast' || t.terrain === 'snow' || t.terrain === 'tundra') return false;
    if (t.elevation === 'mountain' || t.naturalWonder) return false;
    const landCount = getNeighbors(t.col, t.row, width, height)
      .filter((n) => {
        const nt = getTile(n.col, n.row);
        return nt && nt.terrain !== 'ocean' && nt.terrain !== 'coast' && nt.elevation !== 'mountain';
      }).length;
    return landCount >= 4;
  });

  const scoredStarts = startCandidates.map((t) => {
    let score = (t.hasRiver ? 8 : 0) + (t.terrain === 'grassland' || t.terrain === 'plains' ? 5 : 0) + (t.elevation === 'hills' ? 3 : 0);
    for (const h of getHexesInRange(t.col, t.row, 2, width, height)) {
      const ht = getTile(h.col, h.row);
      if (ht) score += (ht.resource ? 2 : 0) + (ht.hasRiver ? 0.5 : 0) + (ht.elevation === 'hills' ? 0.6 : 0);
    }
    return { tile: t, score };
  }).sort((a, b) => b.score - a.score);

  const startPositions = [];
  const minStartDist = Math.max(9, Math.floor(Math.min(width, height) / 2.4));
  for (let d = minStartDist; d >= 2 && startPositions.length < civCount; d--) {
    for (const cand of scoredStarts) {
      if (startPositions.length >= civCount) break;
      if (startPositions.every((s) => hexDistance(s.col, s.row, cand.tile.col, cand.tile.row) >= d)) {
        startPositions.push(cand.tile);
      }
    }
  }

  for (const sp of startPositions) {
    const ring = getHexesInRange(sp.col, sp.row, 2, width, height)
      .map((h) => getTile(h.col, h.row))
      .filter((t) => t && t !== sp && t.elevation !== 'mountain' && t.terrain !== 'ocean' && t.terrain !== 'coast');
    if (!ring.some((t) => t.resource && RESOURCES[t.resource].kind === 'luxury') && ring.length > 0) {
      const empty = ring.find((t) => !t.resource);
      if (empty) empty.resource = 'silk';
    }
    if (!ring.some((t) => t.resource === 'horses' || t.resource === 'iron') && ring.length > 1) {
      const empty = ring.find((t) => !t.resource);
      if (empty) empty.resource = 'iron';
    }
  }

  // 城邦出生地 (距离主要文明 >= 5 格，互相 >= 5 格)
  const csPositions = [];
  for (const cand of scoredStarts) {
    if (csPositions.length >= cityStateCount) break;
    if (startPositions.some((sp) => hexDistance(sp.col, sp.row, cand.tile.col, cand.tile.row) < 5)) continue;
    if (csPositions.some((cp) => hexDistance(cp.col, cp.row, cand.tile.col, cand.tile.row) < 5)) continue;
    csPositions.push(cand.tile);
  }

  const allOccupiedStarts = [...startPositions, ...csPositions];

  // 部落村庄 & 蛮族营地
  const freeLand = tiles
    .filter((t) =>
      t.terrain !== 'ocean' && t.terrain !== 'coast' && t.terrain !== 'snow' &&
      t.elevation !== 'mountain' && !t.naturalWonder &&
      allOccupiedStarts.every((sp) => hexDistance(sp.col, sp.row, t.col, t.row) >= 3)
    )
    .sort(() => rng() - 0.5);

  const hutsCount = Math.max(12, Math.floor((width * height) / 65));
  const placedHuts = [];
  for (const t of freeLand) {
    if (placedHuts.length >= hutsCount) break;
    if (placedHuts.some((h) => hexDistance(h.col, h.row, t.col, t.row) < 4)) continue;
    t.goodyHut = true;
    placedHuts.push(t);
  }

  const campCount = noBarbarians ? 0 : Math.max(6, Math.floor((width * height) / 210) + civCount);
  const placedCamps = [];
  for (const t of freeLand) {
    if (placedCamps.length >= campCount) break;
    if (t.goodyHut) continue;
    if (allOccupiedStarts.some((sp) => hexDistance(sp.col, sp.row, t.col, t.row) < 4)) continue;
    if (placedCamps.some((c) => hexDistance(c.col, c.row, t.col, t.row) < 6)) continue;
    t.barbCamp = true;
    placedCamps.push(t);
  }

  return { tiles, startPositions, csPositions, barbCamps: placedCamps };
}

exports.MAP_TYPES = MAP_TYPES;
exports.generateMap = generateMap;

  };

  __modules['engine/rules.js'] = function (__require, exports, module) {
// 《文明6》核心数值与规则计算引擎 v2
// 包含：地块产出、专业区域相邻加成、万神殿/城邦宗主国/伟人/工业现代建筑加成、住房宜居度、文明6指数战斗公式

const { getNeighbors, getDirectionBetween, hexDistance } = __require('core/hex.js');
const { TERRAINS, FEATURES, NATURAL_WONDERS, RESOURCES, IMPROVEMENTS, DISTRICTS, BUILDINGS, WONDERS, UNITS, PROMOTIONS } = __require('data/entities.js');
const { CIVILIZATIONS } = __require('data/civilizations.js');
const { GOVERNMENTS } = __require('data/policies.js');

function civHasPolicy(civ, policyId) {
  return Boolean(civ && civ.policies && civ.policies.includes(policyId));
}

function getWaterQuality(state, col, row) {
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

function isResourceVisible(state, civId, resId) {
  if (!resId) return false;
  const r = RESOURCES[resId];
  if (!r) return false;
  if (!r.revealTech) return true;
  return state.civHasTech(civId, r.revealTech);
}

function getTileYields(state, tile, viewerCivId = 0) {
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

function calcDistrictAdjacency(state, civId, districtId, col, row) {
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

function getCityDistrictLimit(state, city) {
  const civ = state.civs[city.civId];
  const civDef = CIVILIZATIONS[civ.civKey];
  return 1 + Math.floor(Math.max(0, city.pop - 1) / 3) + (civDef.extraDistrictSlot || 0);
}

function getCityPopDistrictCount(city) {
  return city.districts.filter((d) => !DISTRICTS[d.id]?.noPopLimit).length;
}

function getValidPlacementTiles(state, city, kind, itemId) {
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

function computeCityStats(state, city) {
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

function calcCombatPreview(state, attacker, targetCol, targetRow, isRanged = false) {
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

exports.civHasPolicy = civHasPolicy;
exports.getWaterQuality = getWaterQuality;
exports.isResourceVisible = isResourceVisible;
exports.getTileYields = getTileYields;
exports.calcDistrictAdjacency = calcDistrictAdjacency;
exports.getCityDistrictLimit = getCityDistrictLimit;
exports.getCityPopDistrictCount = getCityPopDistrictCount;
exports.getValidPlacementTiles = getValidPlacementTiles;
exports.computeCityStats = computeCityStats;
exports.calcCombatPreview = calcCombatPreview;

  };

  __modules['main.js'] = function (__require, exports, module) {
// 《文明6 3D便携版》主控制器：WebGL 3D 镜头操控、全兵种 3D 渲染联动、Mac 触控板手势与回合驱动

const { hexKey, hexDistance, getNeighbors, computeReachableTiles, reconstructPath, findPathToHex, estimatePathTurns } = __require('core/hex.js');
const { sound } = __require('core/audio.js');
const { UNITS } = __require('data/entities.js');
const { TECH_LIST } = __require('data/techs.js');
const { CIVIC_LIST } = __require('data/civics.js');
const { GameState } = __require('engine/gameState.js');
const { AIController } = __require('ai/aiController.js');
const { calcCombatPreview, getValidPlacementTiles } = __require('engine/rules.js');
const { MapRenderer } = __require('renderer/glRenderer3D.js');
const { UIManager, DesktopStorage } = __require('ui/uiManager.js');

class Civ6App {
  constructor() {
    this.canvas = document.getElementById('map-canvas');
    this.overlayCanvas = document.getElementById('hud-overlay-canvas');
    this.minimap = document.getElementById('minimap-canvas');
    this.state = new GameState();
    this.ai = new AIController();
    this.uiState = {
      selectedUnitId: null, selectedCityId: null, mode: 'normal',
      pendingPlacement: null, validPlacements: [], buyableTiles: [],
      reachableTiles: null, cameFrom: null, attackTargets: [],
      hoverHex: null, hoverPath: null, hoverPathTurns: 0,
    };
    this.renderer = new MapRenderer(this.canvas, this.minimap, this.overlayCanvas);
    this.ui = new UIManager(this);

    this.winnerShown = false;
    this.hasActiveSession = false;
    this.keysPressed = new Set();
    this.drag = { active: false, mode: 'pan', moved: false, lastX: 0, lastY: 0, startX: 0, startY: 0 };

    this._bindInputs();
    this.renderer.resize();
    window.addEventListener('resize', () => this.renderer.resize());

    // 先生成一个阳光明媚的 3D 世界作为主菜单实景旋转背景，并停留在「主标题菜单」供玩家配置文明与地图！
    this.startNewGame({ playerCivKey: 'china', mapType: 'continents', mapSize: 'small', difficulty: 'prince', aiCount: 3, cityStateCount: 4 });
    // 主菜单预览时揭开部分视野让旋转的 3D 地形、森林、山脉与海岸清晰呈现
    const pCiv = this.state.civs[0];
    if (pCiv) {
      const c0 = Math.floor(this.state.mapWidth * 0.5), r0 = Math.floor(this.state.mapHeight * 0.5);
      for (let r = 0; r < this.state.mapHeight; r++) {
        for (let c = 0; c < this.state.mapWidth; c++) {
          if (hexDistance(c, r, c0, r0) <= 10) pCiv.explored[r * this.state.mapWidth + c] = 2;
        }
      }
      this.renderer.centerOnHex(c0, r0, true);
      this.renderer.markWorldDirty();
    }
    this.ui.showTitleScreen(false);
    this._loop();
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }

  zoomToSelectedUnit() {
    const u = this.state.getUnitById(this.uiState.selectedUnitId);
    if (!u) return;
    this.renderer.centerOnHex(u.col, u.row);
    this.renderer.targetDistance = 6.2;
    this.renderer.targetPitch = 0.56;
    this.ui.toast(`3D 近景特写：${UNITS[u.type].name}（按 Q / E 或 Alt+拖拽可 360° 旋转观赏）`);
  }

  startNewGame(opts) {
    this.winnerShown = false;
    this.cancelSpecialMode();
    this.uiState.selectedUnitId = null;
    this.uiState.selectedCityId = null;
    this.state.initNewGame(opts);
    this.renderer.markWorldDirty();
    this.renderer.resetCameraAngles();
    this.renderer.targetDistance = 10.6;
    const settler = this.state.units.find((u) => u.civId === 0 && u.type === 'settler') || this.state.units.find((u) => u.civId === 0);
    if (settler) { this.renderer.centerOnHex(settler.col, settler.row, true); this.selectUnit(settler.id); }
    this.ui.refreshAll();
  }

  loadSerializedState(payload) {
    this.winnerShown = false;
    this.cancelSpecialMode();
    this.uiState.selectedUnitId = null; this.uiState.selectedCityId = null;
    this.state.deserialize(payload);
    this.renderer.markWorldDirty();
    const focus = this.state.cities.find((c) => c.civId === 0) || this.state.units.find((u) => u.civId === 0);
    if (focus) this.renderer.centerOnHex(focus.col, focus.row, true);
    this.ui.refreshAll();
  }

  selectUnit(unitId) { this.cancelSpecialMode(); this.uiState.selectedUnitId = unitId; this.uiState.selectedCityId = null; this.updateUnitOverlays(); this.ui.refreshAll(); }
  selectCity(cityId) { this.cancelSpecialMode(); this.uiState.selectedCityId = cityId; this.uiState.selectedUnitId = null; this.updateUnitOverlays(); this.ui.refreshAll(); }
  closeCityPanel() { this.cancelSpecialMode(); this.uiState.selectedCityId = null; this.ui.refreshAll(); }
  cancelSpecialMode() { this.uiState.mode = 'normal'; this.uiState.pendingPlacement = null; this.uiState.validPlacements = []; this.uiState.buyableTiles = []; this.updateUnitOverlays(); this.ui.refreshAll(); }

  cycleUnitStack() {
    const cur = this.state.getUnitById(this.uiState.selectedUnitId);
    if (!cur) return;
    const stack = this.state.getUnitsAt(cur.col, cur.row).filter((u) => u.civId === 0);
    if (stack.length <= 1) return;
    this.selectUnit(stack[(stack.findIndex((u) => u.id === cur.id) + 1) % stack.length].id);
  }

  enterPlacementMode(city, item) {
    const spots = getValidPlacementTiles(this.state, city, item.kind, item.id);
    if (!spots.length) { this.ui.toast(`当前领土内无可放置【${item.name}】的合法地块。`); return; }
    this.uiState.mode = 'place_item';
    this.uiState.pendingPlacement = { cityId: city.id, ...item };
    this.uiState.validPlacements = spots;
    this.uiState.reachableTiles = null; this.uiState.attackTargets = [];
    this.renderer.centerOnHex(city.col, city.row);
    this.ui.refreshAll();
  }

  enterBuyTileMode() {
    const city = this.state.getCityById(this.uiState.selectedCityId);
    if (!city) return;
    if (this.uiState.mode === 'buy_tile') { this.cancelSpecialMode(); return; }
    const spots = [];
    for (const t of this.state.tiles) {
      if (t.ownerCivId !== null || t.ownerCsId !== null || t.terrain === 'ocean') continue;
      const dist = hexDistance(city.col, city.row, t.col, t.row);
      if (dist > 3) continue;
      if (getNeighbors(t.col, t.row, this.state.mapWidth, this.state.mapHeight).some((n) => this.state.getTile(n.col, n.row)?.cityId === city.id)) {
        spots.push({ col: t.col, row: t.row, cost: 50 + dist * 20 });
      }
    }
    if (!spots.length) { this.ui.toast('无相邻可购地块。'); return; }
    this.uiState.mode = 'buy_tile'; this.uiState.buyableTiles = spots; this.ui.refreshAll();
  }

  toggleCitizenMode() {
    if (this.uiState.mode === 'manage_citizens') this.cancelSpecialMode();
    else { this.uiState.mode = 'manage_citizens'; this.ui.refreshAll(); }
  }

  enterCityAttackMode() {
    const city = this.state.getCityById(this.uiState.selectedCityId);
    if (!city || city.hasAttacked || city.wallHp <= 0) return;
    const targets = this.state.units.filter((u) => !u.isCivilian && u.civId !== 0 && this.state.areAtWar(0, u.civId) && hexDistance(city.col, city.row, u.col, u.row) <= 2).map((u) => ({ col: u.col, row: u.row }));
    if (!targets.length) return;
    this.uiState.mode = 'city_attack'; this.uiState.attackTargets = targets; this.ui.refreshAll();
  }

  updateUnitOverlays() {
    this.uiState.reachableTiles = null; this.uiState.cameFrom = null; this.uiState.attackTargets = []; this.uiState.hoverPath = null;
    if (this.uiState.mode !== 'normal') return;
    const unit = this.uiState.selectedUnitId ? this.state.getUnitById(this.uiState.selectedUnitId) : null;
    if (!unit || unit.civId !== 0 || unit.mp <= 0) return;
    const { reachable, cameFrom } = computeReachableTiles(this.state, unit);
    this.uiState.reachableTiles = reachable; this.uiState.cameFrom = cameFrom;

    if (!unit.isCivilian && !unit.hasAttacked) {
      const def = UNITS[unit.type], isRanged = Boolean(def.rcs && def.range >= 1);
      const canShoot = !isRanged || def.unitClass !== 'siege' || unit.mp >= unit.maxMp - 0.01;
      const range = isRanged ? def.range : 1;
      if (canShoot) {
        const targets = [];
        for (const e of this.state.units) {
          if (e.isCivilian || e.civId === 0 || this.state.civs[0].explored[e.row * this.state.mapWidth + e.col] !== 2) continue;
          if (hexDistance(unit.col, unit.row, e.col, e.row) <= range) targets.push({ col: e.col, row: e.row, isRanged });
        }
        for (const ec of this.state.cities) {
          if (ec.civId === 0 || this.state.civs[0].explored[ec.row * this.state.mapWidth + ec.col] !== 2) continue;
          if (hexDistance(unit.col, unit.row, ec.col, ec.row) <= range) targets.push({ col: ec.col, row: ec.row, isRanged });
        }
        this.uiState.attackTargets = targets;
      }
    }
  }

  getNextBlocker() {
    const civ = this.state.civs[0];
    if (!civ) return { type: 'end_turn' };
    const idleUnit = this.state.units.find((u) => u.civId === 0 && u.mp > 0 && !u.sleeping && !u.skippedTurn && !u.healUntilFull && !u.returnCityId && !u.autoExplore && !u.moveTarget && u.fortifyTurns === 0);
    if (idleUnit) return { type: 'unit', unit: idleUnit, icon: '⚔', label: `${UNITS[idleUnit.type].name}待命` };
    const idleCity = this.state.cities.find((c) => c.civId === 0 && !c.production);
    if (idleCity) return { type: 'city', city: idleCity, icon: '⚒', label: '选择建造' };
    if (!civ.currentTech && civ.researchedTechs.length < TECH_LIST.length) return { type: 'tech', icon: '✦', label: '选择科技' };
    if (!civ.currentCivic && civ.researchedCivics.length < CIVIC_LIST.length) return { type: 'civic', icon: '❖', label: '选择市政' };
    if (this.state.canChoosePantheon(0)) return { type: 'pantheon', icon: '✧', label: '创立万神殿' };
    if (civ.canChangePoliciesFree) return { type: 'policy', icon: '◈', label: '调整政策卡' };
    return { type: 'end_turn' };
  }

  handleActionBlocker() {
    const b = this.getNextBlocker();
    if (b.type === 'unit') { this.renderer.centerOnHex(b.unit.col, b.unit.row); this.selectUnit(b.unit.id); }
    else if (b.type === 'city') { this.renderer.centerOnHex(b.city.col, b.city.row); this.selectCity(b.city.id); }
    else if (b.type === 'tech') this.ui.openTechTree();
    else if (b.type === 'civic') this.ui.openCivicTree();
    else if (b.type === 'pantheon') this.ui.openPantheonModal();
    else if (b.type === 'policy') this.ui.openPolicyModal();
    else {
      this.state.endTurn(this.ai);
      this.renderer.markWorldDirty();
      this.cancelSpecialMode();
      if (this.state.turn % 5 === 0) {
        DesktopStorage.writeSave(this.state.serialize(`autosave_T${this.state.turn}`)).catch(() => {});
      }
      const nextB = this.getNextBlocker();
      if (nextB.type === 'unit') this.uiState.selectedUnitId = nextB.unit.id;
      this.updateUnitOverlays();
      this.ui.refreshAll();
    }
  }

  _performAttack(unit, targetCol, targetRow, isRanged) {
    const fc = unit.col, fr = unit.row;
    if (this.state.attackWithUnit(unit.id, targetCol, targetRow)) {
      this.renderer.spawnAttackEffect(fc, fr, targetCol, targetRow, isRanged, unit.id);
      this.renderer.markWorldDirty();
      if (!this.state.getUnitById(unit.id)) this.uiState.selectedUnitId = null;
      this.updateUnitOverlays();
      this.ui.refreshAll();
      return true;
    }
    return false;
  }

  _bindInputs() {
    const canvas = this.canvas;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 && (e.metaKey || e.ctrlKey)) {
        this._handleRightClick(e.clientX, e.clientY);
      } else if (e.button === 0 && e.altKey) {
        // Option + 左键拖拽：360° 自由环绕旋转 + 俯仰 3D 视角！
        this.drag = { active: true, mode: 'orbit', moved: false, lastX: e.clientX, lastY: e.clientY, startX: e.clientX, startY: e.clientY };
      } else if (e.button === 0) {
        this.drag = { active: true, mode: 'pan', moved: false, lastX: e.clientX, lastY: e.clientY, startX: e.clientX, startY: e.clientY };
      } else if (e.button === 2) {
        this._handleRightClick(e.clientX, e.clientY);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.drag.active) {
        const dx = e.clientX - this.drag.lastX;
        const dy = e.clientY - this.drag.lastY;
        if (Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) > 6) this.drag.moved = true;
        if (this.drag.moved) {
          if (this.drag.mode === 'orbit') {
            this.renderer.rotateYaw(-dx * 0.008);
            this.renderer.adjustPitch(dy * 0.006);
          } else {
            this.renderer.panByScreenDelta(dx, dy);
          }
        }
        this.drag.lastX = e.clientX;
        this.drag.lastY = e.clientY;
      }
      if (e.target === canvas) this._handleHover(e.clientX, e.clientY);
      else this.ui.updateHoverInfo(0, 0, null, null);
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.drag.active) {
        const moved = this.drag.moved;
        const mode = this.drag.mode;
        this.drag.active = false;
        if (!moved && mode === 'pan' && e.target === canvas) this._handleLeftClick(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey) {
        const factor = Math.exp(-e.deltaY * 0.012);
        this.renderer.zoomAt(e.clientX, e.clientY, Math.max(0.85, Math.min(1.18, factor)));
      } else {
        const clamped = Math.max(-40, Math.min(40, e.deltaY));
        this.renderer.zoomAt(e.clientX, e.clientY, Math.exp(-clamped * 0.0038));
      }
    }, { passive: false });

    this.minimap.addEventListener('mousedown', (e) => {
      const r = this.minimap.getBoundingClientRect();
      this.renderer.centerOnHex(
        Math.max(0, Math.min(this.state.mapWidth - 1, Math.floor(((e.clientX - r.left) / r.width) * this.state.mapWidth))),
        Math.max(0, Math.min(this.state.mapHeight - 1, Math.floor(((e.clientY - r.top) / r.height) * this.state.mapHeight)))
      );
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || this.renderer.menuOrbitMode) return;
      const k = e.key.toLowerCase();
      this.keysPressed.add(k);
      if (k === 'escape') {
        if (this.ui.isModalOpen()) this.ui.closeModal();
        else if (this.uiState.mode !== 'normal') this.cancelSpecialMode();
        else { this.uiState.selectedUnitId = null; this.uiState.selectedCityId = null; this.updateUnitOverlays(); this.ui.refreshAll(); }
      } else if (k === ' ' || k === 'enter') { if (!this.ui.isModalOpen()) { e.preventDefault(); this.handleActionBlocker(); } }
      else if (k === 'y') { this.renderer.showYields = !this.renderer.showYields; this.ui.refreshAll(); }
      else if (k === 'v') { this.renderer.showResources = !this.renderer.showResources; this.ui.refreshAll(); }
      else if (k === 'g') { this.renderer.showGrid = !this.renderer.showGrid; this.ui.refreshAll(); }
      else if (k === 'r') { this.renderer.resetCameraAngles(); }
      else if (k === 'm') { const m = sound.toggleMute(); document.getElementById('btn-toggle-mute').textContent = m ? '音效:关' : '音效:开'; }
      else if (k === 'f11') { e.preventDefault(); this.toggleFullscreen(); }
      else if (k === 't') this.ui.openTechTree();
      else if (k === 'c') this.ui.openCivicTree();
      else if (k === 'p') this.ui.openPolicyModal();
      else if (k === 'h') {
        const u = this.state.getUnitById(this.uiState.selectedUnitId);
        if (u && !u.isCivilian && u.mp > 0) {
          const res = this.state.orderUnitReturnHome(u.id);
          if (res.ok) {
            this.renderer.markWorldDirty();
            this.ui.toast(res.arrived ? `已进入【${res.cityName}】休整 (+20❤️/回合)` : `正自动返回【${res.cityName}】休整`);
            this.updateUnitOverlays(); this.ui.refreshAll();
          }
        }
      } else if (k === 'f') {
        const u = this.state.getUnitById(this.uiState.selectedUnitId);
        if (u && !u.isCivilian && u.mp > 0) { u.fortifyTurns = Math.max(1, u.fortifyTurns); u.mp = 0; this.updateUnitOverlays(); this.ui.refreshAll(); }
      } else if (k === 'b') {
        const u = this.state.getUnitById(this.uiState.selectedUnitId);
        if (u && u.type === 'settler' && u.mp > 0) {
          const city = this.state.foundCity(u.id);
          if (city) { this.renderer.markWorldDirty(); this.selectCity(city.id); this.ui.toast(`建立了【${city.name}】！`); }
        }
      }
    });
    window.addEventListener('keyup', (e) => this.keysPressed.delete(e.key.toLowerCase()));
  }

  _handleHover(sx, sy) {
    const h = this.renderer.screenToHex(sx, sy), tile = this.state.getTile(h.col, h.row);
    this.uiState.hoverHex = tile ? { col: tile.col, row: tile.row } : null;
    this.uiState.hoverPath = null;
    this.uiState.hoverPathTurns = 0;
    let preview = null;
    const unit = this.uiState.selectedUnitId ? this.state.getUnitById(this.uiState.selectedUnitId) : null;
    if (tile && unit && this.uiState.mode === 'normal') {
      const k = hexKey(tile.col, tile.row);
      const atk = this.uiState.attackTargets.find((a) => a.col === tile.col && a.row === tile.row);
      if (atk) {
        preview = calcCombatPreview(this.state, unit, tile.col, tile.row, atk.isRanged);
      } else if (this.uiState.reachableTiles?.has(k) && this.uiState.cameFrom) {
        this.uiState.hoverPath = reconstructPath(this.uiState.cameFrom, tile.col, tile.row);
        this.uiState.hoverPathTurns = 1;
      } else if (!(tile.col === unit.col && tile.row === unit.row) && tile.elevation !== 'mountain' && hexDistance(unit.col, unit.row, tile.col, tile.row) <= 28) {
        // 超过本回合移动力的远距离目标：实时计算多回合路线与所需回合数！
        const mPath = findPathToHex(this.state, unit, tile.col, tile.row);
        if (mPath && mPath.length >= 2) {
          this.uiState.hoverPath = mPath;
          this.uiState.hoverPathTurns = estimatePathTurns(this.state, unit, mPath).turns;
        }
      }
    }
    this.ui.updateHoverInfo(sx, sy, tile, preview);
  }

  _handleLeftClick(sx, sy) {
    for (const box of this.renderer.cityPlateHitboxes) {
      if (sx >= box.x1 && sx <= box.x2 && sy >= box.y1 && sy <= box.y2) {
        const city = this.state.getCityById(box.cityId);
        if (city && city.civId === 0) { this.selectCity(city.id); return; }
      }
    }
    const h = this.renderer.screenToHex(sx, sy), tile = this.state.getTile(h.col, h.row);
    if (!tile) return;

    if (this.uiState.mode === 'place_item') {
      const valid = this.uiState.validPlacements.find((s) => s.col === tile.col && s.row === tile.row);
      if (valid) {
        const p = this.uiState.pendingPlacement;
        this.state.setCityProduction(p.cityId, p.kind, p.id, tile.col, tile.row);
        sound.click(); this.ui.toast(`已开始建造【${p.name}】！`); this.cancelSpecialMode();
      } else this.ui.toast('请选择绿色高亮地块，或按 Esc 取消。');
      return;
    }
    if (this.uiState.mode === 'buy_tile') {
      const spot = this.uiState.buyableTiles.find((s) => s.col === tile.col && s.row === tile.row);
      if (spot) {
        if (this.state.buyTileForCity(this.uiState.selectedCityId, tile.col, tile.row)) {
          this.renderer.markWorldDirty(); this.enterBuyTileMode(); this.enterBuyTileMode();
        } else this.ui.toast(`金币不足 ${spot.cost}！`);
      }
      return;
    }
    if (this.uiState.mode === 'manage_citizens') {
      const city = this.state.getCityById(this.uiState.selectedCityId);
      if (city && tile.cityId === city.id && !(tile.col === city.col && tile.row === city.row)) {
        const k = hexKey(tile.col, tile.row);
        if (city.lockedTiles.includes(k)) city.lockedTiles = city.lockedTiles.filter((x) => x !== k);
        else { if (city.lockedTiles.length >= city.pop) city.lockedTiles.shift(); city.lockedTiles.push(k); }
        this.state.recomputeAllCivYields(); this.ui.refreshAll();
      }
      return;
    }
    if (this.uiState.mode === 'city_attack') {
      const city = this.state.getCityById(this.uiState.selectedCityId);
      if (city && this.state.cityRangedAttack(city.id, tile.col, tile.row)) {
        this.renderer.spawnAttackEffect(city.col, city.row, tile.col, tile.row, true, -1);
        this.cancelSpecialMode();
      }
      return;
    }

    const curUnit = this.uiState.selectedUnitId ? this.state.getUnitById(this.uiState.selectedUnitId) : null;
    if (curUnit && curUnit.civId === 0) {
      const atk = this.uiState.attackTargets.find((a) => a.col === tile.col && a.row === tile.row);
      if (atk) { this._performAttack(curUnit, tile.col, tile.row, atk.isRanged); return; }
      const ownU = this.state.getUnitsAt(tile.col, tile.row).filter((u) => u.civId === 0);
      const sameLayerOwn = ownU.some((u) => u.isCivilian === curUnit.isCivilian && u.id !== curUnit.id);
      const csHere = this.state.getCityStateAt(tile.col, tile.row);

      if (!sameLayerOwn && !csHere && !(tile.col === curUnit.col && tile.row === curUnit.row)) {
        const isOneTurn = Boolean(this.uiState.reachableTiles?.has(hexKey(tile.col, tile.row)));
        const isMultiTurn = !isOneTurn && tile.elevation !== 'mountain' && hexDistance(curUnit.col, curUnit.row, tile.col, tile.row) <= 28;
        if (isOneTurn || isMultiTurn) {
          const res = this.state.orderUnitMoveTo(curUnit.id, tile.col, tile.row);
          if (res.ok) {
            const enteredCity = this.state.getCityAt(curUnit.col, curUnit.row);
            if (enteredCity && enteredCity.civId === 0 && !curUnit.isCivilian && curUnit.hp < 100 && res.arrived) {
              this.ui.toast(`已进入【${enteredCity.name}】，点击「原地休整」或结束回合即可 +20❤️ 回血！`);
            } else if (!res.arrived && res.turns > 1) {
              this.ui.toast(`已设定多回合路线（约 ${res.turns} 回合到达），下回合将自动继续行军！`);
            }
            this.renderer.markWorldDirty();
            this.updateUnitOverlays(); this.ui.refreshAll(); return;
          }
        }
      }
    }

    const myUnits = this.state.getUnitsAt(tile.col, tile.row).filter((u) => u.civId === 0);
    const myCity = this.state.getCityAt(tile.col, tile.row);
    if (myUnits.length > 0) {
      const idx = myUnits.findIndex((u) => u.id === this.uiState.selectedUnitId);
      if (idx >= 0 && idx < myUnits.length - 1) this.selectUnit(myUnits[idx + 1].id);
      else if (idx === myUnits.length - 1 && myCity && myCity.civId === 0) this.selectCity(myCity.id);
      else this.selectUnit(myUnits[0].id);
      return;
    }
    if (myCity && myCity.civId === 0) { this.selectCity(myCity.id); return; }
    const cs = this.state.getCityStateAt(tile.col, tile.row);
    if (cs && cs.metBy.includes(0)) { this.ui.openCityStatesModal(); return; }

    this.uiState.selectedUnitId = null; this.uiState.selectedCityId = null;
    this.updateUnitOverlays(); this.ui.refreshAll();
  }

  _handleRightClick(sx, sy) {
    if (this.uiState.mode !== 'normal') { this.cancelSpecialMode(); return; }
    const unit = this.uiState.selectedUnitId ? this.state.getUnitById(this.uiState.selectedUnitId) : null;
    if (!unit || unit.civId !== 0) return;
    const h = this.renderer.screenToHex(sx, sy), tile = this.state.getTile(h.col, h.row);
    if (!tile) return;
    const atk = this.uiState.attackTargets.find((a) => a.col === tile.col && a.row === tile.row);
    if (atk) { this._performAttack(unit, tile.col, tile.row, atk.isRanged); return; }
    const res = this.state.orderUnitMoveTo(unit.id, tile.col, tile.row);
    if (res.ok) {
      if (!res.arrived && res.turns > 1) {
        this.ui.toast(`已设定多回合路线（约 ${res.turns} 回合到达），下回合将自动继续行军！`);
      }
      this.renderer.markWorldDirty();
      this.updateUnitOverlays(); this.ui.refreshAll();
    }
  }

  _loop() {
    let lr = 0, ud = 0;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) lr -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) lr += 1;
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) ud += 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) ud -= 1;
    if (lr !== 0 || ud !== 0) this.renderer.panByKeys(lr, ud);
    if (this.keysPressed.has('q')) this.renderer.rotateYaw(-0.032);
    if (this.keysPressed.has('e')) this.renderer.rotateYaw(0.032);
    if (this.keysPressed.has('z')) this.renderer.adjustPitch(-0.02);
    if (this.keysPressed.has('x')) this.renderer.adjustPitch(0.02);

    this.renderer.render(this.state, this.uiState);
    requestAnimationFrame(() => this._loop());
  }
}

window.addEventListener('error', (ev) => {
  console.error('[Civ6 Runtime Error]', ev.error || ev.message);
  const c = document.getElementById('toast-container');
  if (c) {
    const d = document.createElement('div');
    d.className = 'toast';
    d.style.borderColor = '#ef4444';
    d.textContent = '运行异常: ' + (ev.message || '未知错误');
    c.appendChild(d);
  }
});

function __bootCiv6() {
  if (!window.__civ6App) window.__civ6App = new Civ6App();
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', __bootCiv6);
else __bootCiv6();



  };

  __modules['renderer/glRenderer3D.js'] = function (__require, exports, module) {
// 《文明6 3D典藏版》油画风 WebGL 3D 渲染引擎 + 视锥剔除优化 + 经典文明6微缩军标叠层
// 特性：程序化 PBR 材质着色器、羊皮纸航海迷雾、动态波光海面、晴空大气远雾、3D 漂浮云层、全兵种 3D 模型与 60FPS 巨图剔除

const { hexKey, pixelToHex, getHexCorners, hexDistance, findPathToHex, estimatePathTurns } = __require('core/hex.js');
const { CIVILIZATIONS } = __require('data/civilizations.js');
const { TERRAINS, UNITS, RESOURCES, NATURAL_WONDERS } = __require('data/entities.js');
const { getTileYields, computeCityStats, isResourceVisible } = __require('engine/rules.js');
const { mat4Identity, mat4Perspective, mat4LookAt, mat4Multiply, mat4ModelTRS, mat4Invert, projectWorldToScreen, unprojectScreenToPlane } = __require('renderer/math3d.js');
const { MeshBuilder, MAT_CRAFT } = __require('renderer/meshBuilder.js');
const { buildUnitMesh } = __require('renderer/unitModels.js');
const { buildWorldGeometry, hexToWorld3D, tileTopY, HEX_RADIUS_3D } = __require('renderer/worldModels.js');

if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = typeof r === 'number' ? r : 0;
    this.beginPath();
    this.moveTo(x + rad, y);
    this.arcTo(x + w, y, x + w, y + h, rad);
    this.arcTo(x + w, y + h, x, y + h, rad);
    this.arcTo(x, y + h, x, y, rad);
    this.arcTo(x, y, x + w, y, rad);
    this.closePath();
    return this;
  };
}

// 天空渐变背景全屏着色器（温暖明亮的地中海晴空，彻底告别黑底！）
const VS_SKY = `

  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.9999, 1.0);
  }
`;
const FS_SKY = `

  precision mediump float;
  varying vec2 vUv;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  void main() {
    float t = clamp(vUv.y, 0.0, 1.0);
    vec3 midSky = mix(uSkyHorizon, uSkyZenith, 0.52);
    vec3 col = mix(uSkyHorizon, midSky, smoothstep(0.0, 0.48, t));
    col = mix(col, uSkyZenith, smoothstep(0.45, 1.0, t));
    gl_FragColor = vec4(col, 1.0);
  }
`;

// 主 3D 场景着色器（世界空间程序化油画材质：草地/沙丘/岩雪/海洋波光/古羊皮纸航海图/金属光泽/柔和接触阴影）
const VS_SOLID = `

  attribute vec3 aPos;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  attribute float aMat;
  uniform mat4 uVP;
  uniform mat4 uModel;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  varying float vMat;
  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(uModel) * aNormal);
    vColor = aColor;
    vMat = aMat;
    gl_Position = uVP * wp;
  }
`;

const FS_SOLID = `

  precision mediump float;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  varying float vMat;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uAmbCol;
  uniform vec3 uFogCol;
  uniform vec3 uCamPos;
  uniform float uTime;
  uniform float uHighlight;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    v += 0.55 * vnoise(p);
    v += 0.30 * vnoise(p * 2.13 + vec2(4.2, 1.7));
    v += 0.15 * vnoise(p * 4.31 + vec2(1.1, 7.3));
    return v;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec2 wp2 = vWorldPos.xz;
    vec3 baseCol = vColor;
    float specAmt = 0.0;
    float specPow = 24.0;
    float isFogCarto = step(9.5, vMat);
    float matId = vMat - isFogCarto * 10.0;

    if (matId < 0.5) {
      float n1 = fbm(wp2 * 1.15);
      float n2 = vnoise(wp2 * 5.2);
      vec3 warmPatch = baseCol * vec3(1.12, 1.08, 0.88);
      vec3 coolPatch = baseCol * vec3(0.84, 0.94, 0.88);
      baseCol = mix(coolPatch, warmPatch, smoothstep(0.28, 0.76, n1));
      baseCol *= (0.94 + 0.12 * n2);
    }
    else if (matId < 1.5) {
      float ripple = sin(wp2.x * 5.5 + wp2.y * 2.4 + fbm(wp2 * 1.4) * 3.8);
      N = normalize(N + vec3(ripple * 0.14, 0.0, ripple * 0.09));
      baseCol *= mix(0.90, 1.10, ripple * 0.5 + 0.5);
      specAmt = 0.12;
      specPow = 14.0;
    }
    else if (matId < 2.5) {
      float nRock = fbm(wp2 * 2.2);
      float strata = sin(vWorldPos.y * 16.0 + nRock * 4.0) * 0.07;
      baseCol *= (0.90 + 0.22 * nRock + strata);
      float snowMask = smoothstep(0.66, 0.96, vWorldPos.y + nRock * 0.26) * smoothstep(0.28, 0.72, N.y);
      baseCol = mix(baseCol, vec3(0.95, 0.97, 1.0), snowMask);
      specAmt = snowMask * 0.22;
      specPow = 20.0;
    }
    else if (matId < 3.5) {
      float w1 = fbm(wp2 * 1.6 + vec2(uTime * 0.24, -uTime * 0.16));
      float w2 = fbm(wp2 * 3.4 - vec2(uTime * 0.19, uTime * 0.28));
      float wave = (w1 + w2) * 0.5;
      N = normalize(vec3((w1 - 0.5) * 0.24, 1.0, (w2 - 0.5) * 0.24));
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 skyRefl = vec3(0.62, 0.84, 0.96);
      baseCol = mix(baseCol * (0.86 + 0.28 * wave), skyRefl, fresnel * 0.42);
      float foam = smoothstep(0.73, 0.86, wave) * smoothstep(-0.20, -0.10, vWorldPos.y);
      baseCol = mix(baseCol, vec3(0.92, 0.98, 1.0), foam * 0.45);
      specAmt = 0.72;
      specPow = 42.0;
    }
    else if (matId < 4.5) {
      float grain = fbm(wp2 * 2.5);
      float fine = vnoise(wp2 * 12.0);
      baseCol = mix(vec3(0.76, 0.67, 0.51), vec3(0.89, 0.82, 0.66), grain) * (0.96 + 0.08 * fine);
      float gx = smoothstep(0.965, 0.995, abs(sin(wp2.x * 0.7854)));
      float gz = smoothstep(0.965, 0.995, abs(sin(wp2.y * 0.7854)));
      float gridLine = max(gx, gz);
      baseCol = mix(baseCol, vec3(0.56, 0.46, 0.32), gridLine * 0.32);
    }
    else if (matId < 5.5) {
      specAmt = 0.34;
      specPow = 28.0;
    }
    else {
      gl_FragColor = vec4(baseCol * 0.78, 1.0);
      return;
    }

    float ndl = max(dot(N, L), 0.0);
    float wrap = max((dot(N, L) + 0.35) / 1.35, 0.0);
    float hemi = N.y * 0.5 + 0.5;
    vec3 skyAmb = mix(uAmbCol * 0.65, uAmbCol, hemi);

    vec3 col;
    if (matId > 3.5 && matId < 4.5) {
      col = baseCol * (0.74 + 0.30 * wrap);
    } else {
      col = baseCol * (skyAmb * 0.76 + uSunCol * wrap * 0.88);
      if (specAmt > 0.01) {
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), specPow);
        col += uSunCol * spec * specAmt;
      }
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2);
      col += uAmbCol * rim * (matId > 4.5 ? 0.50 : 0.20);
    }

    if (isFogCarto > 0.5) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 sepia = mix(vec3(0.46, 0.37, 0.26), vec3(0.84, 0.75, 0.59), clamp(lum * 1.15, 0.0, 1.0));
      float hatchA = smoothstep(0.75, 0.96, sin((wp2.x + wp2.y) * 14.0));
      float hatchB = smoothstep(0.82, 0.98, sin((wp2.x - wp2.y) * 14.0)) * (1.0 - smoothstep(0.25, 0.65, lum));
      float ink = clamp(hatchA * 0.16 + hatchB * 0.18, 0.0, 0.30);
      vec3 carto = mix(sepia, vec3(0.26, 0.20, 0.14), ink);
      col = mix(col, carto, 0.78);
    }

    if (uHighlight > 0.01) {
      col = mix(col, vec3(1.0, 0.95, 0.70), uHighlight * 0.36);
    }

    float dist = length(uCamPos - vWorldPos);
    float fog = clamp((dist - 25.0) / 58.0, 0.0, 0.56);
    col = mix(col, uFogCol, fog);

    col = col / (col + vec3(0.18)) * 1.16;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

const VS_OVERLAY = `

  attribute vec3 aPos;
  attribute vec4 aColor;
  uniform mat4 uVP;
  varying vec4 vColor;
  void main() {
    vColor = aColor;
    gl_Position = uVP * vec4(aPos, 1.0);
  }
`;
const FS_OVERLAY = `

  precision mediump float;
  varying vec4 vColor;
  void main() {
    gl_FragColor = vColor;
  }
`;

const UNIT_CLASS_LABEL = {
  civilian: '平民', recon: '侦察', melee: '近战', anti_cav: '抗骑',
  ranged: '远程', light_cav: '轻骑', heavy_cav: '重骑',
  siege: '攻城', support: '支援', naval_melee: '海军',
};

// 精致紧凑的单字/双字符徽章文字，配合几何护盾绘制（清晰不杂乱）
const UNIT_BADGE_GLYPH = {
  settler: '拓', builder: '工', trader: '商', scout: '侦',
  warrior: '勇', swordsman: '剑', legion: '军', man_at_arms: '甲', samurai: '武',
  musketman: '枪', line_infantry: '列', infantry: '步',
  spearman: '矛', hoplite: '盾', pikeman: '戟',
  slinger: '石', archer: '弓', crossbowman: '弩', crouching_tiger: '炮', field_cannon: '炮',
  heavy_chariot: '车', maryannu: '车', horseman: '骑', knight: '骑', tank: '坦',
  battering_ram: '槌', catapult: '投', trebuchet: '抛', bombard: '炮', artillery: '炮',
  galley: '舰',
};

class MapRenderer {
  constructor(canvas, minimapCanvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlayCanvas = overlayCanvas || document.getElementById('hud-overlay-canvas');
    this.octx = this.overlayCanvas.getContext('2d');
    this.miniCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas.getContext('2d');

    this.gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl', { antialias: true });

    // 3D 镜头参数（更电影感的斜角俯视，方便第一眼就看清立体地形和 3D 单位！）
    this.camX = 16; this.camZ = 14;
    this.targetCamX = 16; this.targetCamZ = 14;
    this.distance = 11.8; this.targetDistance = 11.8;
    this.pitch = 0.78; this.targetPitch = 0.78;
    this.yaw = 0.0; this.targetYaw = 0.0;

    this.vpMatrix = mat4Identity();
    this.invVPMatrix = mat4Identity();
    this.camPos = [0, 10, 10];
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;

    this.showYields = true;
    this.showResources = true;
    this.showGrid = false;
    this.mapLens = 'none'; // 'none' | 'settler' | 'empire'
    this.timeOfDay = 'noon'; // 'noon' | 'golden' | 'morning' | 'night'
    this.menuOrbitMode = false; // 默认关闭硬网格线，让油画地形自然连贯！（按 G 随时开启）
    this.cityPlateHitboxes = [];

    this.worldDirty = true;
    this.lastWorldSig = '';
    this.landBuf = null; this.landCount = 0;
    this.waterBuf = null; this.waterCount = 0;
    this.unitMeshCache = new Map();
    this.unitVisuals = new Map();
    this.projectiles = [];
    this.clouds = [];

    try {
      this._initGL();
      this._initClouds();
    } catch (err) {
      console.error('WebGL init failed:', err);
      this.gl = null;
    }
  }

  _initGL() {
    const gl = this.gl;
    if (!gl) return;
    this.skyProg = this._createProgram(VS_SKY, FS_SKY);
    this.solidProg = this._createProgram(VS_SOLID, FS_SOLID);
    this.overlayProg = this._createProgram(VS_OVERLAY, FS_OVERLAY);

    this.skyLoc = {
      aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
      uSkyHorizon: gl.getUniformLocation(this.skyProg, 'uSkyHorizon'),
      uSkyZenith: gl.getUniformLocation(this.skyProg, 'uSkyZenith'),
    };
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    this.solidLoc = {
      aPos: gl.getAttribLocation(this.solidProg, 'aPos'),
      aNormal: gl.getAttribLocation(this.solidProg, 'aNormal'),
      aColor: gl.getAttribLocation(this.solidProg, 'aColor'),
      aMat: gl.getAttribLocation(this.solidProg, 'aMat'),
      uVP: gl.getUniformLocation(this.solidProg, 'uVP'),
      uModel: gl.getUniformLocation(this.solidProg, 'uModel'),
      uSunDir: gl.getUniformLocation(this.solidProg, 'uSunDir'),
      uSunCol: gl.getUniformLocation(this.solidProg, 'uSunCol'),
      uAmbCol: gl.getUniformLocation(this.solidProg, 'uAmbCol'),
      uFogCol: gl.getUniformLocation(this.solidProg, 'uFogCol'),
      uCamPos: gl.getUniformLocation(this.solidProg, 'uCamPos'),
      uTime: gl.getUniformLocation(this.solidProg, 'uTime'),
      uHighlight: gl.getUniformLocation(this.solidProg, 'uHighlight'),
    };
    this.overlayLoc = {
      aPos: gl.getAttribLocation(this.overlayProg, 'aPos'),
      aColor: gl.getAttribLocation(this.overlayProg, 'aColor'),
      uVP: gl.getUniformLocation(this.overlayProg, 'uVP'),
    };

    this.landBuf = gl.createBuffer();
    this.waterBuf = gl.createBuffer();
    this.overlayBuf = gl.createBuffer();
    this.projBuf = gl.createBuffer();

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0.58, 0.72, 0.84, 1.0);
  }

  _initClouds() {
    // 生成漂浮在高空的柔和低多边形云团（提升 3D 纵深与空气感）
    const gl = this.gl;
    if (!gl) return;
    const mb = new MeshBuilder(MAT_CRAFT);
    const w = [0.98, 0.99, 1.0];
    mb.addSphere(0, 0, 0, 0.85, 5, 8, w);
    mb.addSphere(0.75, -0.08, 0.18, 0.62, 5, 7, w);
    mb.addSphere(-0.72, -0.10, -0.12, 0.58, 5, 7, w);
    mb.addSphere(0.18, 0.22, -0.35, 0.55, 5, 7, w);
    const verts = mb.toFloat32Array();
    this.cloudBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    this.cloudCount = verts.length / 10;

    for (let i = 0; i < 16; i++) {
      this.clouds.push({
        x: (i * 11.7) % 120,
        y: 5.8 + (i % 4) * 0.7,
        z: (i * 7.3) % 75,
        speed: 0.22 + (i % 5) * 0.06,
        scale: 0.9 + (i % 3) * 0.45,
        rot: i * 0.9,
      });
    }
  }

  _createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    return prog;
  }

  markWorldDirty() { this.worldDirty = true; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.overlayCanvas.width = Math.floor(this.viewW * dpr);
    this.overlayCanvas.height = Math.floor(this.viewH * dpr);
    this.overlayCanvas.style.width = `${this.viewW}px`;
    this.overlayCanvas.style.height = `${this.viewH}px`;
    this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  centerOnHex(col, row, instant = false) {
    const p = hexToWorld3D(col, row);
    this.targetCamX = p.x;
    this.targetCamZ = p.z;
    if (instant) { this.camX = p.x; this.camZ = p.z; }
  }

  panByScreenDelta(dx, dy) {
    const speed = this.distance * 0.00145;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.targetCamX -= (c * dx + s * dy) * speed;
    this.targetCamZ -= (-s * dx + c * dy) * speed;
  }

  panByKeys(lr, ud) {
    const speed = this.distance * 0.019;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.targetCamX += (c * lr - s * ud) * speed;
    this.targetCamZ += (-s * lr - c * ud) * speed;
  }

  rotateYaw(d) { this.targetYaw += d; }
  adjustPitch(d) { this.targetPitch = Math.max(0.42, Math.min(1.26, this.targetPitch + d)); }
  resetCameraAngles() { this.targetYaw = 0; this.targetPitch = 0.78; }
  zoomAt(_sx, _sy, factor) { this.targetDistance = Math.max(4.8, Math.min(34.0, this.targetDistance / factor)); }

  spawnAttackEffect(fromCol, fromRow, toCol, toRow, isRanged, unitId) {
    const a = hexToWorld3D(fromCol, fromRow), b = hexToWorld3D(toCol, toRow);
    const vis = this.unitVisuals.get(unitId);
    if (vis) { vis.yaw = Math.atan2(b.x - a.x, b.z - a.z); vis.lunge = isRanged ? 0.15 : 0.48; }
    if (isRanged) {
      this.projectiles.push({ x0: a.x, y0: 0.65, z0: a.z, x1: b.x, y1: 0.45, z1: b.z, born: performance.now(), duration: 360, color: [1.0, 0.84, 0.30] });
    }
  }

  screenToHex(sx, sy) {
    const hit = unprojectScreenToPlane(this.invVPMatrix, sx, sy, this.viewW, this.viewH, 0.08);
    if (!hit) return { col: -1, row: -1 };
    return pixelToHex(hit.x, hit.z, HEX_RADIUS_3D);
  }

  // 快速计算当前屏幕可见的地图行列包围盒（保障 84x52 史诗巨图依然 60FPS！）
  _getVisibleHexBounds(state) {
    const corners = [
      unprojectScreenToPlane(this.invVPMatrix, 0, 0, this.viewW, this.viewH, 0),
      unprojectScreenToPlane(this.invVPMatrix, this.viewW, 0, this.viewW, this.viewH, 0),
      unprojectScreenToPlane(this.invVPMatrix, 0, this.viewH, this.viewW, this.viewH, 0),
      unprojectScreenToPlane(this.invVPMatrix, this.viewW, this.viewH, this.viewW, this.viewH, 0),
    ].filter(Boolean);
    if (corners.length < 4) {
      return { cMin: 0, cMax: state.mapWidth - 1, rMin: 0, rMax: state.mapHeight - 1 };
    }
    let minC = state.mapWidth, maxC = -1, minR = state.mapHeight, maxR = -1;
    for (const pt of corners) {
      const h = pixelToHex(pt.x, pt.z, HEX_RADIUS_3D);
      if (h.col < minC) minC = h.col;
      if (h.col > maxC) maxC = h.col;
      if (h.row < minR) minR = h.row;
      if (h.row > maxR) maxR = h.row;
    }
    return {
      cMin: Math.max(0, minC - 3),
      cMax: Math.min(state.mapWidth - 1, maxC + 3),
      rMin: Math.max(0, minR - 3),
      rMax: Math.min(state.mapHeight - 1, maxR + 3),
    };
  }

  _updateCameraMatrices(state) {
    const maxP = hexToWorld3D(state.mapWidth - 1, state.mapHeight - 1);
    this.targetCamX = Math.max(-2, Math.min(maxP.x + 2, this.targetCamX));
    this.targetCamZ = Math.max(-2, Math.min(maxP.z + 2, this.targetCamZ));

    const k = 0.22;
    this.camX += (this.targetCamX - this.camX) * k;
    this.camZ += (this.targetCamZ - this.camZ) * k;
    this.distance += (this.targetDistance - this.distance) * k;
    this.pitch += (this.targetPitch - this.pitch) * k;
    this.yaw += (this.targetYaw - this.yaw) * k;

    const horiz = Math.cos(this.pitch) * this.distance;
    this.camPos = [
      this.camX + Math.sin(this.yaw) * horiz,
      Math.sin(this.pitch) * this.distance,
      this.camZ + Math.cos(this.yaw) * horiz,
    ];
    const proj = mat4Perspective(Math.PI / 4.2, this.viewW / Math.max(1, this.viewH), 0.5, 180.0);
    const view = mat4LookAt(this.camPos, [this.camX, 0.05, this.camZ], [0, 1, 0]);
    this.vpMatrix = mat4Multiply(proj, view);
    this.invVPMatrix = mat4Invert(this.vpMatrix);
  }

  _ensureWorldBuffers(state) {
    const pCiv = state.civs[0];
    if (!pCiv) return;
    let visSum = 0;
    for (let i = 0; i < pCiv.explored.length; i += 5) visSum += pCiv.explored[i];
    const sig = [
      state.turn, visSum, state.cities.length,
      state.cities.reduce((a, c) => a + c.pop + c.districts.length * 7 + c.buildings.length * 13 + c.wonders.length * 29 + (c.wallHp > 0 ? 100 : 0), 0),
      pCiv.stats.improvementsBuilt, state.barbCamps.length,
      state.tiles.filter((t) => t.goodyHut).length,
      state.tiles.filter((t) => t.road).length,
      state.tiles.filter((t) => t.ownerCivId !== null).length,
    ].join('|');

    if (!this.worldDirty && sig === this.lastWorldSig) return;
    this.lastWorldSig = sig;
    this.worldDirty = false;

    const { landVerts, waterVerts } = buildWorldGeometry(state);
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.landBuf);
    gl.bufferData(gl.ARRAY_BUFFER, landVerts, gl.STATIC_DRAW);
    this.landCount = landVerts.length / 10;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.waterBuf);
    gl.bufferData(gl.ARRAY_BUFFER, waterVerts, gl.STATIC_DRAW);
    this.waterCount = waterVerts.length / 10;
  }

  _getUnitMeshGPU(unitType, civHex, secHex) {
    const key = `${unitType}|${civHex}|${secHex}`;
    if (this.unitMeshCache.has(key)) return this.unitMeshCache.get(key);
    const verts = buildUnitMesh(unitType, civHex, secHex);
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const entry = { buf, count: verts.length / 10 };
    this.unitMeshCache.set(key, entry);
    return entry;
  }

  _drawSolidBuffer(buf, count, modelMat, timeSec, highlight = 0) {
    if (count <= 0) return;
    const gl = this.gl, loc = this.solidLoc;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const stride = 10 * 4;
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.aNormal);
    gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(loc.aColor);
    gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(loc.aMat);
    gl.vertexAttribPointer(loc.aMat, 1, gl.FLOAT, false, stride, 36);

    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniform1f(loc.uTime, timeSec);
    gl.uniform1f(loc.uHighlight, highlight);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  getLightingPreset() {
    const presets = {
      noon:    { label: '正午', sunDir: [0.58, 0.82, 0.40], sunCol: [1.10, 1.03, 0.90], ambCol: [0.56, 0.66, 0.78], fogCol: [0.68, 0.79, 0.87], skyH: [0.76, 0.85, 0.92], skyZ: [0.14, 0.30, 0.52] },
      golden:  { label: '黄昏', sunDir: [0.85, 0.42, 0.32], sunCol: [1.26, 0.84, 0.54], ambCol: [0.52, 0.48, 0.62], fogCol: [0.76, 0.64, 0.56], skyH: [0.90, 0.66, 0.48], skyZ: [0.22, 0.24, 0.42] },
      morning: { label: '晨曦', sunDir: [-0.72, 0.55, 0.42], sunCol: [1.14, 0.96, 0.80], ambCol: [0.58, 0.64, 0.76], fogCol: [0.74, 0.80, 0.86], skyH: [0.88, 0.82, 0.76], skyZ: [0.24, 0.42, 0.64] },
      night:   { label: '星夜', sunDir: [-0.45, 0.78, -0.40], sunCol: [0.52, 0.66, 0.94], ambCol: [0.26, 0.34, 0.52], fogCol: [0.10, 0.15, 0.26], skyH: [0.14, 0.22, 0.36], skyZ: [0.04, 0.07, 0.16] },
    };
    return presets[this.timeOfDay] || presets.noon;
  }

  cycleTimeOfDay() {
    const order = ['noon', 'golden', 'morning', 'night'];
    this.timeOfDay = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    return this.getLightingPreset().label;
  }

  _drawSkyBackdrop(preset) {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.uniform3fv(this.skyLoc.uSkyHorizon, preset.skyH);
    gl.uniform3fv(this.skyLoc.uSkyZenith, preset.skyZ);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(this.skyLoc.aPos);
    gl.vertexAttribPointer(this.skyLoc.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
  }

  _draw3DOverlays(state, uiState, timeSec, bounds) {
    const gl = this.gl;
    const tris = [], lines = [];

    const pushHexFill = (col, row, r, g, b, a, scale = 0.94, yBoost = 0.045) => {
      const tile = state.getTile(col, row);
      if (!tile) return;
      const { x: cx, z: cz } = hexToWorld3D(col, row);
      const y = tileTopY(tile) + yBoost;
      const corners = getHexCorners(cx, cz, HEX_RADIUS_3D * scale);
      for (let i = 0; i < 6; i++) {
        const c1 = corners[i], c2 = corners[(i + 1) % 6];
        tris.push(cx, y, cz, r, g, b, a, c2.x, y, c2.y, r, g, b, a, c1.x, y, c1.y, r, g, b, a);
      }
    };
    const pushHexOutline = (col, row, r, g, b, a, scale = 0.97, yBoost = 0.055) => {
      const tile = state.getTile(col, row);
      if (!tile) return;
      const { x: cx, z: cz } = hexToWorld3D(col, row);
      const y = tileTopY(tile) + yBoost;
      const corners = getHexCorners(cx, cz, HEX_RADIUS_3D * scale);
      for (let i = 0; i < 6; i++) {
        const c1 = corners[i], c2 = corners[(i + 1) % 6];
        lines.push(c1.x, y, c1.y, r, g, b, a, c2.x, y, c2.y, r, g, b, a);
      }
    };

    const pCiv = state.civs[0];
    if (this.showGrid) {
      for (let r = bounds.rMin; r <= bounds.rMax; r++) {
        for (let c = bounds.cMin; c <= bounds.cMax; c++) {
          if (pCiv.explored[r * state.mapWidth + c] === 0) continue;
          pushHexOutline(c, r, 0.14, 0.18, 0.22, 0.24, 0.99, 0.02);
        }
      }
    }

    const selUnit = uiState.selectedUnitId ? state.getUnitById(uiState.selectedUnitId) : null;
    if ((this.mapLens === 'settler' || (selUnit && selUnit.type === 'settler')) && uiState.mode === 'normal') {
      for (let r = bounds.rMin; r <= bounds.rMax; r++) {
        for (let c = bounds.cMin; c <= bounds.cMax; c++) {
          const t = state.tiles[r * state.mapWidth + c];
          if (pCiv.explored[r * state.mapWidth + c] === 0 || t.terrain === 'ocean' || t.terrain === 'coast' || t.elevation === 'mountain') continue;
          const chk = state.canSettleAt(c, r);
          if (!chk.ok) pushHexFill(c, r, 0.88, 0.22, 0.22, 0.34);
          else if (chk.water.type === 'fresh') pushHexFill(c, r, 0.14, 0.84, 0.40, 0.42);
          else if (chk.water.type === 'coast') pushHexFill(c, r, 0.48, 0.92, 0.66, 0.30);
          else pushHexFill(c, r, 0.62, 0.68, 0.74, 0.22);
        }
      }
    }

    if (this.mapLens === 'empire' && uiState.mode === 'normal') {
      for (let r = bounds.rMin; r <= bounds.rMax; r++) {
        for (let c = bounds.cMin; c <= bounds.cMax; c++) {
          const t = state.tiles[r * state.mapWidth + c];
          if (pCiv.explored[r * state.mapWidth + c] === 0 || t.ownerCivId === null) continue;
          const hex = CIVILIZATIONS[state.civs[t.ownerCivId].civKey].color;
          const n = parseInt(hex.slice(1), 16);
          pushHexFill(c, r, ((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 0.36);
        }
      }
    }

    if (uiState.mode === 'place_item' && uiState.validPlacements) {
      for (const s of uiState.validPlacements) {
        pushHexFill(s.col, s.row, 0.16, 0.88, 0.54, 0.44);
        pushHexOutline(s.col, s.row, 0.55, 1.0, 0.78, 0.96);
      }
    }
    if (uiState.mode === 'buy_tile' && uiState.buyableTiles) {
      for (const s of uiState.buyableTiles) {
        pushHexFill(s.col, s.row, 0.96, 0.78, 0.22, 0.38);
        pushHexOutline(s.col, s.row, 1.0, 0.92, 0.48, 0.96);
      }
    }
    if (uiState.mode === 'normal' && uiState.reachableTiles) {
      for (const key of uiState.reachableTiles.keys()) {
        const [c, r] = key.split(',').map(Number);
        pushHexFill(c, r, 0.18, 0.76, 0.98, 0.26);
        pushHexOutline(c, r, 0.60, 0.92, 1.0, 0.90);
      }
    }
    if ((uiState.mode === 'normal' || uiState.mode === 'city_attack') && uiState.attackTargets) {
      const pulse = 0.34 + Math.sin(timeSec * 6) * 0.12;
      for (const a of uiState.attackTargets) {
        pushHexFill(a.col, a.row, 0.96, 0.22, 0.22, pulse, 0.95, 0.055);
        pushHexOutline(a.col, a.row, 1.0, 0.42, 0.42, 0.98, 0.98, 0.062);
      }
    }

    if (selUnit) pushHexOutline(selUnit.col, selUnit.row, 1.0, 0.88, 0.32, 0.98, 0.82, 0.072);
    if (uiState.hoverHex) pushHexOutline(uiState.hoverHex.col, uiState.hoverHex.row, 1.0, 1.0, 1.0, 0.94, 0.97, 0.078);
    // 绘制当前选中单位的「已排队多回合行军路径」与「悬停预览路径」
    const activeQueuedPath = (selUnit && selUnit.moveTarget && uiState.mode === 'normal')
      ? findPathToHex(state, selUnit, selUnit.moveTarget.col, selUnit.moveTarget.row)
      : null;

    if (activeQueuedPath && activeQueuedPath.length >= 2) {
      for (let i = 0; i < activeQueuedPath.length - 1; i++) {
        const a = activeQueuedPath[i], b = activeQueuedPath[i + 1];
        const pa = hexToWorld3D(a.col, a.row), pb = hexToWorld3D(b.col, b.row);
        const ya = tileTopY(state.getTile(a.col, a.row)) + 0.20;
        const yb = tileTopY(state.getTile(b.col, b.row)) + 0.20;
        lines.push(pa.x, ya, pa.z, 0.36, 0.86, 1.0, 0.95, pb.x, yb, pb.z, 0.36, 0.86, 1.0, 0.95);
      }
      const dest = activeQueuedPath[activeQueuedPath.length - 1];
      pushHexOutline(dest.col, dest.row, 0.36, 0.86, 1.0, 0.96, 0.74, 0.08);
    }

    if (uiState.hoverPath && uiState.hoverPath.length >= 2) {
      const isMulti = (uiState.hoverPathTurns || 1) > 1;
      for (let i = 0; i < uiState.hoverPath.length - 1; i++) {
        const a = uiState.hoverPath[i], b = uiState.hoverPath[i + 1];
        const pa = hexToWorld3D(a.col, a.row), pb = hexToWorld3D(b.col, b.row);
        const ya = tileTopY(state.getTile(a.col, a.row)) + 0.22;
        const yb = tileTopY(state.getTile(b.col, b.row)) + 0.22;
        const colR = isMulti ? 1.0 : 1.0, colG = isMulti ? 0.76 : 0.94, colB = isMulti ? 0.24 : 0.38;
        lines.push(pa.x, ya, pa.z, colR, colG, colB, 0.98, pb.x, yb, pb.z, colR, colG, colB, 0.98);
      }
      if (isMulti) {
        const end = uiState.hoverPath[uiState.hoverPath.length - 1];
        pushHexFill(end.col, end.row, 1.0, 0.78, 0.20, 0.26, 0.84, 0.05);
      }
    }

    gl.useProgram(this.overlayProg);
    gl.uniformMatrix4fv(this.overlayLoc.uVP, false, this.vpMatrix);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    const drawOverlay = (arr, mode) => {
      if (!arr.length) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.overlayBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
      const stride = 7 * 4;
      gl.enableVertexAttribArray(this.overlayLoc.aPos);
      gl.vertexAttribPointer(this.overlayLoc.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(this.overlayLoc.aColor);
      gl.vertexAttribPointer(this.overlayLoc.aColor, 4, gl.FLOAT, false, stride, 12);
      gl.drawArrays(mode, 0, arr.length / 7);
    };

    drawOverlay(tris, gl.TRIANGLES);
    drawOverlay(lines, gl.LINES);

    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  render(state, uiState) {
    if (!state.civs[0]) return;
    if (!this.gl) {
      this.octx.clearRect(0, 0, this.viewW, this.viewH);
      this.octx.fillStyle = '#0e1b2a';
      this.octx.fillRect(0, 0, this.viewW, this.viewH);
      this.octx.fillStyle = '#f3d88e';
      this.octx.font = 'bold 16px sans-serif';
      this.octx.textAlign = 'center';
      this.octx.fillText('WebGL 3D 未启用，请使用新版 Safari 或 Chrome 打开', this.viewW / 2, this.viewH / 2);
      return;
    }
    const gl = this.gl;
    const now = performance.now();
    const timeSec = now * 0.001;

    this._updateCameraMatrices(state);
    this._ensureWorldBuffers(state);
    const bounds = this._getVisibleHexBounds(state);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (this.menuOrbitMode) {
      this.targetYaw += 0.0018;
      this.targetPitch = 0.64;
      this.targetDistance = 12.6;
    }
    const preset = this.getLightingPreset();
    this._drawSkyBackdrop(preset);

    // 1. 3D 地形、海洋与全兵种模型
    gl.useProgram(this.solidProg);
    gl.uniformMatrix4fv(this.solidLoc.uVP, false, this.vpMatrix);
    gl.uniform3fv(this.solidLoc.uSunDir, preset.sunDir);
    gl.uniform3fv(this.solidLoc.uSunCol, preset.sunCol);
    gl.uniform3fv(this.solidLoc.uAmbCol, preset.ambCol);
    gl.uniform3fv(this.solidLoc.uFogCol, preset.fogCol);
    gl.uniform3f(this.solidLoc.uCamPos, this.camPos[0], this.camPos[1], this.camPos[2]);

    const idMat = mat4Identity();
    this._drawSolidBuffer(this.landBuf, this.landCount, idMat, timeSec, 0);
    this._drawSolidBuffer(this.waterBuf, this.waterCount, idMat, timeSec, 0);

    // 3D 单位渲染
    const pCiv = state.civs[0];
    const grouped = new Map();
    const aliveIds = new Set();
    for (const u of state.units) {
      aliveIds.add(u.id);
      if (u.civId !== 0 && pCiv.explored[u.row * state.mapWidth + u.col] !== 2) continue;
      const k = hexKey(u.col, u.row);
      if (!grouped.has(k)) grouped.set(k, []);
      grouped.get(k).push(u);
    }
    for (const oldId of this.unitVisuals.keys()) if (!aliveIds.has(oldId)) this.unitVisuals.delete(oldId);

    const visibleUnits = [];
    for (const list of grouped.values()) {
      list.forEach((u, idx) => {
        const p = hexToWorld3D(u.col, u.row);
        const tile = state.getTile(u.col, u.row);
        const targetY = tileTopY(tile) + 0.015;
        const ox = list.length > 1 ? (idx === 0 ? -0.34 : 0.34) : 0;
        const oz = list.length > 1 ? (idx === 0 ? -0.15 : 0.15) : 0;
        const tx = p.x + ox, tz = p.z + oz;

        let vis = this.unitVisuals.get(u.id);
        if (!vis) {
          vis = { x: tx, y: targetY, z: tz, yaw: (u.id % 6) * 0.45 - 1.1, lunge: 0 };
          this.unitVisuals.set(u.id, vis);
        } else {
          const dx = tx - vis.x, dz = tz - vis.z;
          if (Math.hypot(dx, dz) > 0.02) vis.yaw = Math.atan2(dx, dz);
          vis.x += dx * 0.24;
          vis.y += (targetY - vis.y) * 0.24;
          vis.z += dz * 0.24;
          vis.lunge *= 0.82;
        }

        const isSel = uiState.selectedUnitId === u.id;
        const bob = u.isNaval ? Math.sin(timeSec * 2.5 + u.id) * 0.035 : (isSel ? Math.abs(Math.sin(timeSec * 4.2)) * 0.045 : 0);
        const drawX = vis.x + Math.sin(vis.yaw) * vis.lunge;
        const drawZ = vis.z + Math.cos(vis.yaw) * vis.lunge;

        const civHex = u.civId === -1 ? '#991b1b' : CIVILIZATIONS[state.civs[u.civId].civKey].color;
        const secHex = u.civId === -1 ? '#fca5a5' : CIVILIZATIONS[state.civs[u.civId].civKey].secondaryColor;
        const mesh = this._getUnitMeshGPU(u.type, civHex, secHex);

        const modelMat = mat4ModelTRS(drawX, vis.y + bob, drawZ, vis.yaw, isSel ? 1.15 : 1.04);
        this._drawSolidBuffer(mesh.buf, mesh.count, modelMat, timeSec, isSel ? 0.42 : 0);
        visibleUnits.push({ u, wx: drawX, wy: vis.y + 0.96, wz: drawZ, isSel });
      });
    }

    // 柔和漂浮高空 3D 云团
    const maxW = hexToWorld3D(state.mapWidth, state.mapHeight);
    for (const cl of this.clouds) {
      const cx = (cl.x + timeSec * cl.speed) % (maxW.x + 12) - 6;
      const cz = cl.z % (maxW.z + 6);
      const cm = mat4ModelTRS(cx, cl.y, cz, cl.rot, cl.scale);
      this._drawSolidBuffer(this.cloudBuf, this.cloudCount, cm, timeSec, 0.25);
    }

    // 3D 抛物线弹道特效
    this.projectiles = this.projectiles.filter((pr) => now - pr.born < pr.duration);
    if (this.projectiles.length > 0) {
      const pmb = new MeshBuilder(MAT_CRAFT);
      for (const pr of this.projectiles) {
        const t = (now - pr.born) / pr.duration;
        const px = pr.x0 + (pr.x1 - pr.x0) * t;
        const pz = pr.z0 + (pr.z1 - pr.z0) * t;
        const py = pr.y0 + (pr.y1 - pr.y0) * t + Math.sin(t * Math.PI) * 1.45;
        pmb.addSphere(px, py, pz, 0.11, 5, 6, pr.color);
      }
      const pVerts = pmb.toFloat32Array();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.projBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pVerts, gl.DYNAMIC_DRAW);
      this._drawSolidBuffer(this.projBuf, pVerts.length / 10, idMat, timeSec, 0.9);
    }

    // 2. 地表 3D 滤镜与路径
    this._draw3DOverlays(state, uiState, timeSec, bounds);

    if (this.menuOrbitMode) { this.octx.clearRect(0, 0, this.viewW, this.viewH); return; }
    // 3. Retina 2D 精简军标、城市铭牌与产出图标（视锥剔除）
    this._render2DOverlay(state, uiState, visibleUnits, bounds);

    // 4. 小地图
    this._renderMinimap(state);
  }

  _render2DOverlay(state, uiState, visibleUnits, bounds) {
    const ctx = this.octx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    this.cityPlateHitboxes = [];
    const pCiv = state.civs[0];
    const proj = (wx, wy, wz) => projectWorldToScreen(this.vpMatrix, wx, wy, wz, this.viewW, this.viewH);

    // A. 地块产出小圆点（仅遍历视口内格子，流畅 60FPS）
    if (this.showYields && this.distance < 19.5) {
      ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let r = bounds.rMin; r <= bounds.rMax; r++) {
        for (let c = bounds.cMin; c <= bounds.cMax; c++) {
          const idx = r * state.mapWidth + c;
          if (pCiv.explored[idx] === 0) continue;
          const tile = state.tiles[idx];
          if (tile.elevation === 'mountain' || state.getCityAt(c, r)) continue;
          const { x: wx, z: wz } = hexToWorld3D(c, r);
          const scr = proj(wx, tileTopY(tile) + 0.05, wz + 0.56);
          if (!scr || scr.x < -30 || scr.x > this.viewW + 30 || scr.y < 36 || scr.y > this.viewH + 20) continue;
          const y = getTileYields(state, tile, 0);
          const pts = [];
          if (y.food) pts.push({ v: y.food, c: '#6ee787' });
          if (y.prod) pts.push({ v: y.prod, c: '#fb923c' });
          if (y.gold) pts.push({ v: y.gold, c: '#facc15' });
          if (y.science) pts.push({ v: y.science, c: '#38bdf8' });
          if (y.culture) pts.push({ v: y.culture, c: '#c084fc' });
          if (y.faith) pts.push({ v: y.faith, c: '#e2e8f0' });
          if (!pts.length) continue;
          let sx = scr.x - (pts.length * 12.5) / 2 + 6.2;
          for (const pt of pts) {
            ctx.fillStyle = 'rgba(11, 18, 28, 0.80)';
            ctx.beginPath(); ctx.arc(sx, scr.y, 5.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = pt.c;
            ctx.fillText(String(pt.v), sx, scr.y + 0.5);
            sx += 12.5;
          }
        }
      }
    }

    // A2. 清晰地图徽章：奢侈品 / 战略资源 / 加成资源 / 部落村庄 / 蛮族营地 / 自然奇观
    if (this.showResources && this.distance < 27.0) {
      const showLabels = this.distance < 17.5;
      const nowSec = performance.now() * 0.001;
      for (let r = bounds.rMin; r <= bounds.rMax; r++) {
        for (let c = bounds.cMin; c <= bounds.cMax; c++) {
          const idx = r * state.mapWidth + c;
          const vis = pCiv.explored[idx];
          if (vis === 0) continue;
          const tile = state.tiles[idx];
          const { x: wx, z: wz } = hexToWorld3D(c, r);
          const yBase = tileTopY(tile);

          // 1) 自然奇观金色横幅
          if (tile.naturalWonder && NATURAL_WONDERS[tile.naturalWonder]) {
            const nw = NATURAL_WONDERS[tile.naturalWonder];
            const scr = proj(wx, yBase + 1.25, wz);
            if (scr && scr.x > -60 && scr.x < this.viewW + 60 && scr.y > 32 && scr.y < this.viewH) {
              const txt = `✦ ${nw.name}`;
              ctx.font = 'bold 11px "Songti SC", "PingFang SC", sans-serif';
              const tw = ctx.measureText(txt).width + 18;
              ctx.fillStyle = 'rgba(20, 15, 8, 0.90)';
              ctx.beginPath(); ctx.roundRect(scr.x - tw / 2, scr.y - 11, tw, 22, 11); ctx.fill();
              ctx.strokeStyle = '#f3d88e'; ctx.lineWidth = 1.8; ctx.stroke();
              ctx.fillStyle = '#fae49c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(txt, scr.x, scr.y + 0.5);
            }
          }

          // 2) 部落村庄（高辨识度绿松石+流金呼吸标牌，探图绝不漏掉！）
          if (tile.goodyHut) {
            const scr = proj(wx, yBase + 0.58, wz);
            if (scr && scr.x > -50 && scr.x < this.viewW + 50 && scr.y > 36 && scr.y < this.viewH - 20) {
              const pulse = 0.65 + Math.sin(nowSec * 3.8 + c + r) * 0.35;
              const txt = showLabels ? '部落村庄' : '村';
              ctx.font = 'bold 10.5px "PingFang SC", sans-serif';
              const tw = showLabels ? ctx.measureText(txt).width + 24 : 24;
              ctx.save();
              ctx.fillStyle = 'rgba(10, 44, 52, 0.94)';
              ctx.beginPath(); ctx.roundRect(scr.x - tw / 2, scr.y - 11, tw, 22, 11); ctx.fill();
              ctx.strokeStyle = `rgba(246, 212, 112, ${pulse.toFixed(2)})`;
              ctx.lineWidth = 2.0; ctx.stroke();
              // 左侧金色帐篷菱形标记
              ctx.fillStyle = '#2dd4bf';
              ctx.beginPath();
              const ix = showLabels ? scr.x - tw / 2 + 11 : scr.x;
              ctx.moveTo(ix, scr.y - 5); ctx.lineTo(ix + 5, scr.y + 4); ctx.lineTo(ix - 5, scr.y + 4); ctx.closePath();
              ctx.fill();
              if (showLabels) {
                ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
                ctx.fillText(txt, scr.x - tw / 2 + 19, scr.y + 0.5);
              }
              ctx.restore();
            }
          }

          // 3) 蛮族营地警示牌
          if (tile.barbCamp) {
            const scr = proj(wx, yBase + 0.72, wz);
            if (scr && scr.x > -50 && scr.x < this.viewW + 50 && scr.y > 36 && scr.y < this.viewH - 20) {
              const txt = showLabels ? '蛮族营地' : '蛮';
              ctx.font = 'bold 10.5px "PingFang SC", sans-serif';
              const tw = showLabels ? ctx.measureText(txt).width + 20 : 22;
              ctx.fillStyle = 'rgba(78, 14, 18, 0.94)';
              ctx.beginPath(); ctx.roundRect(scr.x - tw / 2, scr.y - 10, tw, 20, 5); ctx.fill();
              ctx.strokeStyle = '#f87171'; ctx.lineWidth = 1.8; ctx.stroke();
              ctx.fillStyle = '#fee2e2'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(txt, scr.x, scr.y + 0.5);
            }
          }

          // 4) 奢侈品 / 战略资源 / 加成资源（原版文明6三色清晰徽章 + 中文名称 + 已改良绿勾）
          if (tile.resource && isResourceVisible(state, 0, tile.resource) && !state.getCityAt(c, r) && !tile.district && !tile.wonder) {
            const res = RESOURCES[tile.resource];
            if (!res) continue;
            // 略微放在地块左上方，避免挡住单位与下方产出数字
            const scr = proj(wx - 0.16, yBase + 0.36, wz - 0.18);
            if (!scr || scr.x < -40 || scr.x > this.viewW + 40 || scr.y < 34 || scr.y > this.viewH - 18) continue;

            const isLux = res.kind === 'luxury';
            const isStrat = res.kind === 'strategic';
            const bgCol = isLux ? '#5b21b6' : isStrat ? '#991b1b' : '#92400e';
            const ringCol = isLux ? '#f5d0fe' : isStrat ? '#fecaca' : '#fde68a';
            const kindTag = isLux ? '奢' : isStrat ? '战' : '';

            ctx.save();
            if (vis === 1) ctx.globalAlpha = 0.78;
            if (showLabels) {
              const label = kindTag ? `${res.name}` : res.name;
              ctx.font = 'bold 10.5px "PingFang SC", sans-serif';
              const labelW = ctx.measureText(label).width;
              const pillW = 24 + labelW + 8;
              const px = scr.x - pillW / 2, py = scr.y - 11;

              // 胶囊底色
              ctx.fillStyle = 'rgba(11, 20, 32, 0.90)';
              ctx.beginPath(); ctx.roundRect(px, py, pillW, 22, 11); ctx.fill();
              ctx.strokeStyle = isLux ? '#c084fc' : isStrat ? '#f87171' : '#eab308';
              ctx.lineWidth = isLux || isStrat ? 1.8 : 1.3;
              ctx.stroke();

              // 左侧三色圆形/六边形图标章
              ctx.fillStyle = bgCol;
              ctx.beginPath(); ctx.arc(px + 11, scr.y, 9.5, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = ringCol; ctx.lineWidth = 1.2; ctx.stroke();
              ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(res.icon, px + 11, scr.y + 0.5);

              // 右侧清晰中文资源名
              ctx.font = 'bold 10.5px "PingFang SC", sans-serif';
              ctx.fillStyle = isLux ? '#f3e8ff' : isStrat ? '#fee2e2' : '#fef3c7';
              ctx.textAlign = 'left';
              ctx.fillText(label, px + 24, scr.y + 0.5);

              // 奢侈品/战略资源右上角迷你分类徽标，已改良显示绿勾
              if (tile.improvement) {
                ctx.fillStyle = '#22c55e';
                ctx.beginPath(); ctx.arc(px + pillW - 2, py + 2, 5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fff'; ctx.font = 'bold 7.5px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText('✓', px + pillW - 2, py + 2.5);
              } else if (kindTag) {
                ctx.fillStyle = isLux ? '#a855f7' : '#ef4444';
                ctx.beginPath(); ctx.arc(px + pillW - 2, py + 2, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fff'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
                ctx.fillText(kindTag, px + pillW - 2, py + 2.5);
              }
            } else {
              // 远景模式：纯圆形高对比图标章
              ctx.fillStyle = bgCol;
              ctx.beginPath(); ctx.arc(scr.x, scr.y, 10, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = ringCol; ctx.lineWidth = 1.6; ctx.stroke();
              ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText(res.icon, scr.x, scr.y + 0.5);
            }
            ctx.restore();
          }
        }
      }
    }

    // A3. 多回合路径目的地回合数气泡（悬停预览 + 当前单位已排队目标）
    const selUnitForEta = uiState.selectedUnitId ? state.getUnitById(uiState.selectedUnitId) : null;
    if (uiState.mode === 'normal' && uiState.hoverPath && uiState.hoverPath.length >= 2) {
      const end = uiState.hoverPath[uiState.hoverPath.length - 1];
      const endTile = state.getTile(end.col, end.row);
      if (endTile) {
        const { x: wx, z: wz } = hexToWorld3D(end.col, end.row);
        const scr = proj(wx, tileTopY(endTile) + 0.42, wz);
        if (scr) {
          const turns = uiState.hoverPathTurns || 1;
          const label = turns > 1 ? `${turns} 回合到达` : '1 回合';
          ctx.font = 'bold 11px "PingFang SC", sans-serif';
          const tw = ctx.measureText(label).width + 16;
          ctx.fillStyle = turns > 1 ? 'rgba(28, 22, 8, 0.94)' : 'rgba(10, 32, 48, 0.92)';
          ctx.beginPath(); ctx.roundRect(scr.x - tw / 2, scr.y - 11, tw, 22, 11); ctx.fill();
          ctx.strokeStyle = turns > 1 ? '#fbbf24' : '#38bdf8'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = turns > 1 ? '#fde68a' : '#e0f2fe';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, scr.x, scr.y + 0.5);
        }
      }
    } else if (uiState.mode === 'normal' && selUnitForEta && selUnitForEta.moveTarget) {
      const mt = selUnitForEta.moveTarget;
      const qPath = findPathToHex(state, selUnitForEta, mt.col, mt.row);
      const tTile = state.getTile(mt.col, mt.row);
      if (qPath && qPath.length >= 2 && tTile) {
        const est = estimatePathTurns(state, selUnitForEta, qPath);
        const { x: wx, z: wz } = hexToWorld3D(mt.col, mt.row);
        const scr = proj(wx, tileTopY(tTile) + 0.45, wz);
        if (scr) {
          const label = `行军目标 · 余${est.turns}回合`;
          ctx.font = 'bold 10.5px "PingFang SC", sans-serif';
          const tw = ctx.measureText(label).width + 16;
          ctx.fillStyle = 'rgba(10, 30, 46, 0.94)';
          ctx.beginPath(); ctx.roundRect(scr.x - tw / 2, scr.y - 11, tw, 22, 11); ctx.fill();
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#bae6fd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, scr.x, scr.y + 0.5);
        }
      }
    }

    // B. 区域选址相邻加成气泡
    if (uiState.mode === 'place_item' && uiState.validPlacements) {
      const iconMap = { science: '科', faith: '信', gold: '金', prod: '锤', culture: '文', amenity: '宜' };
      const colMap = { science: '#38bdf8', faith: '#e2e8f0', gold: '#facc15', prod: '#fb923c', culture: '#c084fc', amenity: '#f472b6' };
      for (const spot of uiState.validPlacements) {
        if (!spot.adj) continue;
        const { x: wx, z: wz } = hexToWorld3D(spot.col, spot.row);
        const scr = proj(wx, tileTopY(state.getTile(spot.col, spot.row)) + 0.45, wz);
        if (!scr) continue;
        ctx.fillStyle = 'rgba(12, 22, 36, 0.94)';
        ctx.beginPath(); ctx.roundRect(scr.x - 24, scr.y - 12, 48, 24, 12); ctx.fill();
        ctx.strokeStyle = colMap[spot.adj.yieldType] || '#e5c578'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = colMap[spot.adj.yieldType] || '#fff';
        ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`+${spot.adj.amount} ${iconMap[spot.adj.yieldType] || ''}`, scr.x, scr.y);
      }
    }

    // C. 购买地块价格标签
    if (uiState.mode === 'buy_tile' && uiState.buyableTiles) {
      for (const spot of uiState.buyableTiles) {
        const { x: wx, z: wz } = hexToWorld3D(spot.col, spot.row);
        const scr = proj(wx, tileTopY(state.getTile(spot.col, spot.row)) + 0.35, wz);
        if (!scr) continue;
        ctx.fillStyle = 'rgba(16, 24, 38, 0.94)';
        ctx.beginPath(); ctx.roundRect(scr.x - 24, scr.y - 11, 48, 22, 6); ctx.fill();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`${spot.cost}G`, scr.x, scr.y);
      }
    }

    // D. 市民地块管理圆标
    if (uiState.mode === 'manage_citizens' && uiState.selectedCityId) {
      const city = state.getCityById(uiState.selectedCityId);
      if (city) {
        const owned = state.tiles.filter((t) => t.cityId === city.id && !(t.col === city.col && t.row === city.row) &&
          t.elevation !== 'mountain' && !t.district && !t.wonder && hexDistance(city.col, city.row, t.col, t.row) <= 3);
        for (const t of owned) {
          const { x: wx, z: wz } = hexToWorld3D(t.col, t.row);
          const scr = proj(wx, tileTopY(t) + 0.45, wz);
          if (!scr) continue;
          const k = hexKey(t.col, t.row);
          const worked = city.workedTiles.includes(k), locked = city.lockedTiles.includes(k);
          ctx.beginPath(); ctx.arc(scr.x, scr.y, 12, 0, Math.PI * 2);
          ctx.fillStyle = worked ? (locked ? '#c98a1c' : '#229954') : 'rgba(16, 26, 40, 0.85)';
          ctx.fill(); ctx.strokeStyle = '#f5e6c4'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(locked ? '锁' : worked ? '民' : '空', scr.x, scr.y);
        }
      }
    }

    // E. 文明6原版风格紧凑几何军标徽章（盾形/菱形/圆形，清透高级不挡 3D 模型！）
    for (const { u, wx, wy, wz, isSel } of visibleUnits) {
      const scr = proj(wx, wy, wz);
      if (!scr || scr.x < -40 || scr.x > this.viewW + 40 || scr.y < 36 || scr.y > this.viewH + 30) continue;
      const civColor = u.civId === -1 ? '#991b1b' : CIVILIZATIONS[state.civs[u.civId].civKey].color;
      const secColor = u.civId === -1 ? '#fecaca' : CIVILIZATIONS[state.civs[u.civId].civKey].secondaryColor;
      const cx = scr.x, cy = scr.y - 10;
      const r = isSel ? 13 : 11;

      ctx.save();
      ctx.beginPath();
      if (u.isCivilian) {
        // 平民单位：文明6经典优雅菱形徽章
        ctx.moveTo(cx, cy - r - 1);
        ctx.lineTo(cx + r + 1, cy);
        ctx.lineTo(cx, cy + r + 1);
        ctx.lineTo(cx - r - 1, cy);
        ctx.closePath();
      } else if (u.unitClass === 'ranged' || u.unitClass === 'siege') {
        // 远程/攻城：圆形徽章
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      } else {
        // 近战/骑兵/抗骑/侦察：文明6经典盾牌徽章
        ctx.moveTo(cx - r, cy - r * 0.85);
        ctx.lineTo(cx + r, cy - r * 0.85);
        ctx.lineTo(cx + r, cy + r * 0.15);
        ctx.quadraticCurveTo(cx + r, cy + r * 0.95, cx, cy + r * 1.15);
        ctx.quadraticCurveTo(cx - r, cy + r * 0.95, cx - r, cy + r * 0.15);
        ctx.closePath();
      }
      ctx.fillStyle = civColor;
      ctx.fill();
      ctx.lineWidth = isSel ? 2.4 : 1.5;
      ctx.strokeStyle = isSel ? '#fde047' : secColor;
      ctx.stroke();

      // 徽章内高对比度单字兵种标识
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${isSel ? 11 : 10}px "PingFang SC", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(UNIT_BADGE_GLYPH[u.type] || '兵', cx, cy + 0.5);

      // 可行动绿点 / 回城蓝点 / 休整心形
      if (u.civId === 0) {
        if (u.returnCityId || u.moveTarget || u.autoExplore) {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(cx + r, cy - r + 2, 4, 0, Math.PI * 2); ctx.fill();
        } else if (u.healUntilFull) {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath(); ctx.arc(cx + r, cy - r + 2, 4, 0, Math.PI * 2); ctx.fill();
        } else if (u.mp > 0 && !u.sleeping && !u.skippedTurn && u.fortifyTurns === 0) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(cx + r, cy - r + 2, 3.6, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 血条（仅受伤时显示）
      if (!u.isCivilian && u.hp < 100) {
        const bw = 28;
        ctx.fillStyle = 'rgba(20, 10, 10, 0.88)';
        ctx.fillRect(cx - bw / 2, cy - r - 7, bw, 4);
        ctx.fillStyle = u.hp > 50 ? '#4ade80' : u.hp > 25 ? '#facc15' : '#ef4444';
        ctx.fillRect(cx - bw / 2, cy - r - 7, (bw * u.hp) / 100, 4);
      }

      // 仅在选中或悬停该格时才展开完整兵种名标签，平时保持画面极致干净！
      const isHoverHex = uiState.hoverHex && uiState.hoverHex.col === u.col && uiState.hoverHex.row === u.row;
      if (isSel || isHoverHex) {
        const def = UNITS[u.type];
        const status = u.returnCityId ? ' · 回城中' : u.moveTarget ? ' · 多回合行军' : u.autoExplore ? ' · 自动探索' : u.healUntilFull ? ' · 休整中' : u.sleeping ? ' · 警戒休眠' : u.type === 'builder' ? ` · ${u.charges}次` : '';
        const txt = `${def.name}${status}`;
        ctx.font = 'bold 10.5px "PingFang SC", sans-serif';
        const tw = ctx.measureText(txt).width + 14;
        ctx.fillStyle = 'rgba(11, 19, 30, 0.90)';
        ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy + r + 4, tw, 17, 8); ctx.fill();
        ctx.strokeStyle = isSel ? '#fde047' : 'rgba(239,208,135,0.4)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#f8f2e4';
        ctx.fillText(txt, cx, cy + r + 13);
      }

      if (state.canUnitPromote(u)) {
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 10px sans-serif';
        ctx.fillText('★ 晋升', cx, cy - r - 11);
      }
      ctx.restore();
    }

    // F. 城市豪华铭牌
    for (const city of state.cities) {
      if (city.civId !== 0 && pCiv.explored[city.row * state.mapWidth + city.col] === 0) continue;
      const { x: wx, z: wz } = hexToWorld3D(city.col, city.row);
      const scr = proj(wx, tileTopY(state.getTile(city.col, city.row)) + 1.12, wz);
      if (!scr || scr.x < -80 || scr.x > this.viewW + 80 || scr.y < 20 || scr.y > this.viewH + 40) continue;

      const def = CIVILIZATIONS[state.civs[city.civId].civKey];
      const stats = computeCityStats(state, city);
      const pw = 150, ph = 34, px = scr.x - pw / 2, py = scr.y - ph / 2;
      this.cityPlateHitboxes.push({ cityId: city.id, x1: px, y1: py, x2: px + pw, y2: py + ph });

      const isSel = uiState.selectedCityId === city.id;
      ctx.fillStyle = 'rgba(13, 22, 35, 0.92)';
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 17); ctx.fill();
      ctx.strokeStyle = isSel ? '#fde047' : def.color;
      ctx.lineWidth = isSel ? 2.4 : 1.8; ctx.stroke();

      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.arc(px + 17, py + 17, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f5d78e'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(city.pop), px + 17, py + 17.5);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8f2e4'; ctx.font = 'bold 12px "Songti SC", "PingFang SC", sans-serif';
      ctx.fillText(`${city.isCapital ? '★ ' : ''}${city.name}`, px + 34, py + 12);

      ctx.fillStyle = '#a2b7cd'; ctx.font = '10px "PingFang SC", sans-serif';
      const sub = city.civId === 0
        ? (city.production ? `${city.production.name.replace(/^[^\u4e00-\u9fffA-Za-z]+/, '').slice(0, 6)} ${Math.ceil((city.production.cost - city.production.progress) / Math.max(1, stats.yields.prod))}T` : '待选择建造')
        : `${def.name}`;
      ctx.fillText(sub, px + 34, py + 25);

      // 城防盾徽
      ctx.fillStyle = 'rgba(26, 40, 58, 0.95)';
      ctx.beginPath(); ctx.roundRect(px + pw - 32, py + 8, 24, 18, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(239, 208, 135, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#efd087'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(stats.defenseCs), px + pw - 20, py + 17.5);

      if (city.wallHp > 0) {
        ctx.fillStyle = '#172e4d'; ctx.fillRect(px + 14, py - 6, pw - 28, 4);
        ctx.fillStyle = '#60a5fa'; ctx.fillRect(px + 14, py - 6, ((pw - 28) * city.wallHp) / city.maxWallHp, 4);
      }
      if (city.hp < city.maxHp) {
        ctx.fillStyle = '#3f1515'; ctx.fillRect(px + 14, py - 11, pw - 28, 4);
        ctx.fillStyle = '#4ade80'; ctx.fillRect(px + 14, py - 11, ((pw - 28) * city.hp) / city.maxHp, 4);
      }
    }

    // G. 城邦铭牌
    for (const cs of state.cityStates || []) {
      if (pCiv.explored[cs.row * state.mapWidth + cs.col] === 0) continue;
      const { x: wx, z: wz } = hexToWorld3D(cs.col, cs.row);
      const scr = proj(wx, tileTopY(state.getTile(cs.col, cs.row)) + 0.98, wz);
      if (!scr) continue;
      const suz = state.getSuzerainOf(cs.id);
      const label = `${cs.name} · ${suz !== null ? CIVILIZATIONS[state.civs[suz].civKey].name : `使者${cs.envoys?.[0] || 0}`}`;
      ctx.font = 'bold 11px "PingFang SC", sans-serif';
      const w = Math.max(96, ctx.measureText(label).width + 22);
      ctx.fillStyle = 'rgba(11, 16, 25, 0.92)';
      ctx.beginPath(); ctx.roundRect(scr.x - w / 2, scr.y - 12, w, 24, 12); ctx.fill();
      ctx.strokeStyle = cs.color; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#f8f4ea'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, scr.x, scr.y);
    }

    // H. 3D 浮动飘字
    const now = performance.now();
    state.floatingTexts = state.floatingTexts.filter((ft) => now - ft.born < ft.duration);
    for (const ft of state.floatingTexts) {
      const progress = (now - ft.born) / ft.duration;
      const { x: wx, z: wz } = hexToWorld3D(ft.col, ft.row);
      const scr = proj(wx, tileTopY(state.getTile(ft.col, ft.row)) + 0.9 + progress * 1.15, wz);
      if (!scr) continue;
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      ctx.font = 'bold 14.5px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillText(ft.text, scr.x + 1, scr.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, scr.x, scr.y);
      ctx.restore();
    }
  }

  _renderMinimap(state) {
    const mctx = this.miniCtx, mw = this.miniCanvas.width, mh = this.miniCanvas.height;
    const pCiv = state.civs[0];
    // 小地图未探索区域同样使用温暖古羊皮纸色
    mctx.fillStyle = '#cfc09f';
    mctx.fillRect(0, 0, mw, mh);
    const cw = mw / state.mapWidth, ch = mh / state.mapHeight;

    for (let r = 0; r < state.mapHeight; r++) {
      for (let c = 0; c < state.mapWidth; c++) {
        const idx = r * state.mapWidth + c, vis = pCiv.explored[idx];
        if (vis === 0) continue;
        const t = state.tiles[idx];
        let col = TERRAINS[t.terrain]?.color || '#14446b';
        if (t.ownerCivId !== null) col = CIVILIZATIONS[state.civs[t.ownerCivId].civKey].color;
        else if (t.ownerCsId) col = state.cityStates.find((x) => x.id === t.ownerCsId)?.color || '#fff';
        else if (t.elevation === 'mountain') col = '#8c96a0';
        mctx.fillStyle = col;
        mctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6);
        if (vis === 1) { mctx.fillStyle = 'rgba(20,24,32,0.34)'; mctx.fillRect(c * cw, r * ch, cw + 0.6, ch + 0.6); }
      }
    }
    for (const city of state.cities) {
      if (city.civId !== 0 && pCiv.explored[city.row * state.mapWidth + city.col] === 0) continue;
      mctx.fillStyle = '#fff';
      mctx.fillRect(city.col * cw - 1, city.row * ch - 1, 3.5, 3.5);
    }
    const maxW = hexToWorld3D(state.mapWidth, state.mapHeight);
    const cx = (this.camX / maxW.x) * mw, cy = (this.camZ / maxW.z) * mh;
    const rw = Math.max(16, (this.distance * 1.5 / maxW.x) * mw);
    const rh = Math.max(11, (this.distance * 1.0 / maxW.z) * mh);
    mctx.strokeStyle = '#991b1b'; mctx.lineWidth = 2.2;
    mctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
    mctx.strokeStyle = '#fde047'; mctx.lineWidth = 1.2;
    mctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
  }
}



exports.MapRenderer = MapRenderer;
exports.UNIT_CLASS_LABEL = UNIT_CLASS_LABEL;

  };

  __modules['renderer/math3d.js'] = function (__require, exports, module) {
// 轻量级 3D 向量与列主序 4x4 矩阵数学库（WebGL 透视投影、相机视图、射线拾取与 3D->2D 屏幕投影）

function vec3Sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vec3Add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vec3Scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function vec3Dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vec3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function vec3Normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function mat4LookAt(eye, center, up) {
  const z = vec3Normalize(vec3Sub(eye, center));
  const x = vec3Normalize(vec3Cross(up, z));
  const y = vec3Cross(z, x);
  const out = new Float32Array(16);
  out[0] = x[0]; out[1] = y[0]; out[2] = z[0]; out[3] = 0;
  out[4] = x[1]; out[5] = y[1]; out[6] = z[1]; out[7] = 0;
  out[8] = x[2]; out[9] = y[2]; out[10] = z[2]; out[11] = 0;
  out[12] = -vec3Dot(x, eye);
  out[13] = -vec3Dot(y, eye);
  out[14] = -vec3Dot(z, eye);
  out[15] = 1;
  return out;
}

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const c4 = c * 4;
    const b0 = b[c4], b1 = b[c4 + 1], b2 = b[c4 + 2], b3 = b[c4 + 3];
    out[c4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4ModelTRS(tx, ty, tz, rotY = 0, scale = 1) {
  const c = Math.cos(rotY) * scale;
  const s = Math.sin(rotY) * scale;
  const out = new Float32Array(16);
  out[0] = c;   out[1] = 0;     out[2] = -s;  out[3] = 0;
  out[4] = 0;   out[5] = scale; out[6] = 0;   out[7] = 0;
  out[8] = s;   out[9] = 0;     out[10] = c;  out[11] = 0;
  out[12] = tx; out[13] = ty;   out[14] = tz; out[15] = 1;
  return out;
}

function mat4Invert(a) {
  const out = new Float32Array(16);
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return null;
  det = 1.0 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

function mat4TransformVec4(m, v) {
  const x = v[0], y = v[1], z = v[2], w = v[3];
  return [
    m[0] * x + m[4] * y + m[8]  * z + m[12] * w,
    m[1] * x + m[5] * y + m[9]  * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
    m[3] * x + m[7] * y + m[11] * z + m[15] * w,
  ];
}

// 将 3D 世界坐标投影为 2D 屏幕坐标
function projectWorldToScreen(vpMatrix, wx, wy, wz, viewW, viewH) {
  const clip = mat4TransformVec4(vpMatrix, [wx, wy, wz, 1]);
  if (clip[3] <= 0.001) return null;
  const ndcX = clip[0] / clip[3];
  const ndcY = clip[1] / clip[3];
  const ndcZ = clip[2] / clip[3];
  if (ndcZ < -1.1 || ndcZ > 1.1) return null;
  return {
    x: (ndcX * 0.5 + 0.5) * viewW,
    y: (0.5 - ndcY * 0.5) * viewH,
    depth: clip[3],
  };
}

// 从屏幕坐标发射 3D 射线，与水平面 y = groundY 求交点
function unprojectScreenToPlane(invVP, sx, sy, viewW, viewH, groundY = 0) {
  if (!invVP) return null;
  const ndcX = (sx / viewW) * 2 - 1;
  const ndcY = 1 - (sy / viewH) * 2;
  const nearW = mat4TransformVec4(invVP, [ndcX, ndcY, -1, 1]);
  const farW = mat4TransformVec4(invVP, [ndcX, ndcY, 1, 1]);
  if (Math.abs(nearW[3]) < 1e-6 || Math.abs(farW[3]) < 1e-6) return null;

  const p0 = [nearW[0] / nearW[3], nearW[1] / nearW[3], nearW[2] / nearW[3]];
  const p1 = [farW[0] / farW[3], farW[1] / farW[3], farW[2] / farW[3]];
  const dir = vec3Sub(p1, p0);
  if (Math.abs(dir[1]) < 1e-6) return null;
  const t = (groundY - p0[1]) / dir[1];
  if (t < 0) return null;
  return { x: p0[0] + dir[0] * t, z: p0[2] + dir[2] * t };
}

exports.vec3Sub = vec3Sub;
exports.vec3Add = vec3Add;
exports.vec3Scale = vec3Scale;
exports.vec3Dot = vec3Dot;
exports.vec3Cross = vec3Cross;
exports.vec3Normalize = vec3Normalize;
exports.mat4Identity = mat4Identity;
exports.mat4Perspective = mat4Perspective;
exports.mat4LookAt = mat4LookAt;
exports.mat4Multiply = mat4Multiply;
exports.mat4ModelTRS = mat4ModelTRS;
exports.mat4Invert = mat4Invert;
exports.mat4TransformVec4 = mat4TransformVec4;
exports.projectWorldToScreen = projectWorldToScreen;
exports.unprojectScreenToPlane = unprojectScreenToPlane;

  };

  __modules['renderer/meshBuilder.js'] = function (__require, exports, module) {
// 低多边形 3D 几何体构建器 v4（支持材质通道 matId、斜面倒角六边形与柔和地面接触阴影盘）
// 顶点步长：10 floats = [x, y, z, nx, ny, nz, r, g, b, matId]
// matId: 0=彩绘陆地, 1=沙漠沙丘, 2=山脉岩雪, 3=动态海洋河流, 4=羊皮纸未探索迷雾, 5=金属/建筑/3D兵种, 6=地面柔和接触阴影

const { vec3Sub, vec3Cross, vec3Normalize } = __require('renderer/math3d.js');

const MAT_LAND = 0;
const MAT_DESERT = 1;
const MAT_ROCK = 2;
const MAT_WATER = 3;
const MAT_PARCHMENT = 4;
const MAT_CRAFT = 5;
const MAT_SHADOW = 6;

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function tint(rgb, f) {
  return [
    Math.min(1, Math.max(0, rgb[0] * f)),
    Math.min(1, Math.max(0, rgb[1] * f)),
    Math.min(1, Math.max(0, rgb[2] * f)),
  ];
}

function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

class MeshBuilder {
  constructor(defaultMat = MAT_CRAFT) {
    this.data = [];
    this.vertexCount = 0;
    this.defaultMat = defaultMat;
  }

  addTri(a, b, c, color, matId = this.defaultMat) {
    const n = vec3Normalize(vec3Cross(vec3Sub(b, a), vec3Sub(c, a)));
    const r = color[0], g = color[1], bl = color[2];
    this.data.push(
      a[0], a[1], a[2], n[0], n[1], n[2], r, g, bl, matId,
      b[0], b[1], b[2], n[0], n[1], n[2], r, g, bl, matId,
      c[0], c[1], c[2], n[0], n[1], n[2], r, g, bl, matId
    );
    this.vertexCount += 3;
  }

  addQuad(a, b, c, d, color, matId = this.defaultMat) {
    this.addTri(a, b, c, color, matId);
    this.addTri(a, c, d, color, matId);
  }

  // 地面柔和接触阴影盘（贴合地表略抬高 0.012，无 Z-fighting）
  addShadowDisc(cx, y0, cz, radius, segs = 10, darkness = 0.25) {
    const y = y0 + 0.012;
    const col = [darkness, darkness * 1.05, darkness * 1.25];
    const center = [cx, y, cz];
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius]);
    }
    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      this.addTri(center, pts[ni], pts[i], col, MAT_SHADOW);
    }
  }

  addBox(cx, cy, cz, sx, sy, sz, color, rotY = 0, rotX = 0, rotZ = 0, matId = this.defaultMat) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const raw = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy,  hz], [hx, -hy,  hz], [hx, hy,  hz], [-hx, hy,  hz],
    ];
    const cyr = Math.cos(rotY), syr = Math.sin(rotY);
    const cxr = Math.cos(rotX), sxr = Math.sin(rotX);
    const czr = Math.cos(rotZ), szr = Math.sin(rotZ);

    const pts = raw.map(([x, y, z]) => {
      let x1 = x * czr - y * szr, y1 = x * szr + y * czr, z1 = z;
      let y2 = y1 * cxr - z1 * sxr, z2 = y1 * sxr + z1 * cxr, x2 = x1;
      let x3 = x2 * cyr + z2 * syr, z3 = -x2 * syr + z2 * cyr, y3 = y2;
      return [cx + x3, cy + y3, cz + z3];
    });

    const topCol = tint(color, 1.08);
    const sideCol = color;
    const botCol = tint(color, 0.72);

    this.addQuad(pts[4], pts[5], pts[6], pts[7], sideCol, matId);
    this.addQuad(pts[1], pts[0], pts[3], pts[2], sideCol, matId);
    this.addQuad(pts[0], pts[4], pts[7], pts[3], sideCol, matId);
    this.addQuad(pts[5], pts[1], pts[2], pts[6], sideCol, matId);
    this.addQuad(pts[3], pts[7], pts[6], pts[2], topCol, matId);
    this.addQuad(pts[0], pts[1], pts[5], pts[4], botCol, matId);
  }

  addCylinder(cx, y0, cz, rBot, rTop, h, segs, color, tiltX = 0, tiltZ = 0, rotY = 0, matId = this.defaultMat) {
    const bot = [], top = [];
    const cyr = Math.cos(rotY), syr = Math.sin(rotY);
    const cxr = Math.cos(tiltX), sxr = Math.sin(tiltX);
    const czr = Math.cos(tiltZ), szr = Math.sin(tiltZ);

    const xform = (x, y, z) => {
      let x1 = x * czr - y * szr, y1 = x * szr + y * czr, z1 = z;
      let y2 = y1 * cxr - z1 * sxr, z2 = y1 * sxr + z1 * cxr, x2 = x1;
      let x3 = x2 * cyr + z2 * syr, z3 = -x2 * syr + z2 * cyr, y3 = y2;
      return [cx + x3, y0 + y3, cz + z3];
    };

    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      bot.push(xform(ca * rBot, 0, sa * rBot));
      top.push(xform(ca * rTop, h, sa * rTop));
    }
    const topCenter = xform(0, h, 0);
    const botCenter = xform(0, 0, 0);

    for (let i = 0; i < segs; i++) {
      const ni = (i + 1) % segs;
      if (rTop > 0.0005 && rBot > 0.0005) {
        this.addQuad(bot[i], bot[ni], top[ni], top[i], color, matId);
      } else if (rTop <= 0.0005) {
        this.addTri(bot[i], bot[ni], topCenter, color, matId);
      } else {
        this.addTri(botCenter, top[ni], top[i], color, matId);
      }
      if (rTop > 0.0005) this.addTri(topCenter, top[i], top[ni], tint(color, 1.06), matId);
      if (rBot > 0.0005) this.addTri(botCenter, bot[ni], bot[i], tint(color, 0.78), matId);
    }
  }

  addCone(cx, y0, cz, r, h, segs, color, matId = this.defaultMat) {
    this.addCylinder(cx, y0, cz, r, 0, h, segs, color, 0, 0, 0, matId);
  }

  addSphere(cx, cy, cz, r, latSegs, lonSegs, color, matId = this.defaultMat) {
    const ring = (lat) => {
      const theta = (lat / latSegs) * Math.PI;
      const y = cy + r * Math.cos(theta);
      const sr = r * Math.sin(theta);
      const pts = [];
      for (let j = 0; j < lonSegs; j++) {
        const phi = (j / lonSegs) * Math.PI * 2;
        pts.push([cx + sr * Math.cos(phi), y, cz + sr * Math.sin(phi)]);
      }
      return pts;
    };
    let prev = ring(0);
    for (let i = 1; i <= latSegs; i++) {
      const cur = ring(i);
      const shade = 0.85 + 0.22 * (1 - i / latSegs);
      const cShade = tint(color, shade);
      for (let j = 0; j < lonSegs; j++) {
        const nj = (j + 1) % lonSegs;
        if (i === 1) this.addTri(prev[0], cur[nj], cur[j], cShade, matId);
        else if (i === latSegs) this.addTri(prev[j], prev[nj], cur[0], cShade, matId);
        else this.addQuad(prev[j], prev[nj], cur[nj], cur[j], cShade, matId);
      }
      prev = cur;
    }
  }

  addPyramid(cx, y0, cz, halfBase, h, color, rotY = 0, matId = this.defaultMat) {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const pt = (x, z) => [cx + x * c + z * s, y0, cz - x * s + z * c];
    const p0 = pt(-halfBase, -halfBase);
    const p1 = pt(halfBase, -halfBase);
    const p2 = pt(halfBase, halfBase);
    const p3 = pt(-halfBase, halfBase);
    const apex = [cx, y0 + h, cz];
    this.addTri(p0, p1, apex, tint(color, 0.96), matId);
    this.addTri(p1, p2, apex, tint(color, 1.05), matId);
    this.addTri(p2, p3, apex, tint(color, 0.91), matId);
    this.addTri(p3, p0, apex, tint(color, 1.01), matId);
  }

  // 带柔和微斜倒角的六边形地形棱柱（消除生硬锯齿感，地形过渡更自然！）
  addBeveledHex(cx, cz, radius, yBot, yTop, topColor, sideColor, matId = MAT_LAND, bevel = 0.06, sideMatId = matId) {
    const innerR = radius * (1 - bevel);
    const yBevel = yTop - (bevel > 0 ? 0.045 : 0);
    const innerTop = [], outerRim = [], botPts = [];
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 180) * (60 * i - 30);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      innerTop.push([cx + innerR * ca, yTop, cz + innerR * sa]);
      outerRim.push([cx + radius * ca, yBevel, cz + radius * sa]);
      botPts.push([cx + radius * ca, yBot, cz + radius * sa]);
    }
    const centerTop = [cx, yTop, cz];
    const rimCol = tint(topColor, 0.94);

    for (let i = 0; i < 6; i++) {
      const ni = (i + 1) % 6;
      // 顶面中心六边形
      this.addTri(centerTop, innerTop[ni], innerTop[i], topColor, matId);
      // 柔和倒角斜面
      if (bevel > 0) {
        this.addQuad(innerTop[i], innerTop[ni], outerRim[ni], outerRim[i], rimCol, matId);
      }
      // 垂直崖壁
      if (yBevel > yBot + 0.002) {
        this.addQuad(botPts[i], botPts[ni], outerRim[ni], outerRim[i], sideColor, sideMatId);
      }
    }
  }

  addStrip(x1, z1, x2, z2, y, halfWidth, thickness, color, matId = this.defaultMat) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    const px = (-dz / len) * halfWidth;
    const pz = (dx / len) * halfWidth;
    const yt = y + thickness;
    const a = [x1 + px, yt, z1 + pz];
    const b = [x2 + px, yt, z2 + pz];
    const c = [x2 - px, yt, z2 - pz];
    const d = [x1 - px, yt, z1 - pz];
    this.addQuad(a, d, c, b, color, matId);
    if (thickness > 0.005) {
      const ab = [x1 + px, y, z1 + pz];
      const bb = [x2 + px, y, z2 + pz];
      const cb = [x2 - px, y, z2 - pz];
      const db = [x1 - px, y, z1 - pz];
      this.addQuad(ab, bb, b, a, tint(color, 0.8), matId);
      this.addQuad(cb, db, d, c, tint(color, 0.8), matId);
    }
  }

  toFloat32Array() {
    return new Float32Array(this.data);
  }
}

exports.MAT_LAND = MAT_LAND;
exports.MAT_DESERT = MAT_DESERT;
exports.MAT_ROCK = MAT_ROCK;
exports.MAT_WATER = MAT_WATER;
exports.MAT_PARCHMENT = MAT_PARCHMENT;
exports.MAT_CRAFT = MAT_CRAFT;
exports.MAT_SHADOW = MAT_SHADOW;
exports.hexToRgb = hexToRgb;
exports.tint = tint;
exports.mixRgb = mixRgb;
exports.MeshBuilder = MeshBuilder;

  };

  __modules['renderer/unitModels.js'] = function (__require, exports, module) {
// 《文明6》全兵种 3D 低多边形微缩模型工厂
// 每个兵种均具有一眼可辨的 3D 轮廓、编队人数、专属武器/坐骑/载具与文明配色！

const { MeshBuilder, hexToRgb, tint, mixRgb, MAT_CRAFT } = __require('renderer/meshBuilder.js');

const SKIN = [0.89, 0.72, 0.58];
const WOOD = [0.48, 0.31, 0.16];
const WOOD_DARK = [0.33, 0.21, 0.10];
const STEEL = [0.76, 0.80, 0.85];
const STEEL_DARK = [0.42, 0.46, 0.52];
const BRONZE = [0.76, 0.56, 0.24];
const GOLD = [0.95, 0.78, 0.28];
const CANVAS = [0.93, 0.90, 0.82];
const OLIVE = [0.33, 0.40, 0.27];
const HORSE_BROWN = [0.46, 0.27, 0.14];
const HORSE_WHITE = [0.88, 0.87, 0.84];
const HORSE_DARK = [0.24, 0.17, 0.13];

// 基础 3D 步兵人形（腿、铠甲/衣袍、头、头盔、双臂）
function addSoldierBody(mb, x, z, civRgb, secRgb, opts = {}) {
  const s = opts.scale || 1.0;
  const armor = opts.armorColor || civRgb;
  const pants = opts.pantsColor || [0.22, 0.20, 0.18];

  // 双腿
  mb.addBox(x - 0.045 * s, 0.08 * s, z, 0.055 * s, 0.16 * s, 0.06 * s, pants);
  mb.addBox(x + 0.045 * s, 0.08 * s, z, 0.055 * s, 0.16 * s, 0.06 * s, pants);
  // 躯干
  mb.addBox(x, 0.25 * s, z, 0.16 * s, 0.19 * s, 0.10 * s, armor);
  // 腰带/胸甲饰带
  mb.addBox(x, 0.17 * s, z, 0.17 * s, 0.035 * s, 0.11 * s, secRgb);
  // 头部
  mb.addSphere(x, 0.40 * s, z, 0.062 * s, 5, 6, SKIN);

  // 头盔样式
  if (opts.helmet === 'steel') {
    mb.addCylinder(x, 0.42 * s, z, 0.072 * s, 0.055 * s, 0.055 * s, 7, STEEL);
  } else if (opts.helmet === 'roman') {
    mb.addCylinder(x, 0.42 * s, z, 0.072 * s, 0.058 * s, 0.055 * s, 7, STEEL);
    mb.addBox(x, 0.50 * s, z, 0.03 * s, 0.07 * s, 0.14 * s, [0.85, 0.14, 0.14]); // 罗马红羽冠
  } else if (opts.helmet === 'corinthian') {
    mb.addCylinder(x, 0.41 * s, z, 0.072 * s, 0.060 * s, 0.065 * s, 7, BRONZE);
    mb.addBox(x, 0.50 * s, z, 0.03 * s, 0.075 * s, 0.15 * s, secRgb); // 希腊羽冠
  } else if (opts.helmet === 'kabuto') {
    mb.addCylinder(x, 0.42 * s, z, 0.085 * s, 0.055 * s, 0.06 * s, 7, [0.15, 0.14, 0.16]);
    // 标志性武士金色新月角盔
    mb.addBox(x - 0.05 * s, 0.49 * s, z + 0.05 * s, 0.025 * s, 0.09 * s, 0.015 * s, GOLD, 0, 0, 0.55);
    mb.addBox(x + 0.05 * s, 0.49 * s, z + 0.05 * s, 0.025 * s, 0.09 * s, 0.015 * s, GOLD, 0, 0, -0.55);
  } else if (opts.helmet === 'tricorn') {
    mb.addCylinder(x, 0.43 * s, z, 0.095 * s, 0.045 * s, 0.05 * s, 3, [0.16, 0.17, 0.22]);
  } else if (opts.helmet === 'shako') {
    mb.addCylinder(x, 0.43 * s, z, 0.068 * s, 0.072 * s, 0.10 * s, 7, [0.14, 0.16, 0.24]);
    mb.addCone(x, 0.53 * s, z + 0.03 * s, 0.022 * s, 0.06 * s, 5, secRgb);
  } else if (opts.helmet === 'modern') {
    mb.addCylinder(x, 0.42 * s, z, 0.082 * s, 0.068 * s, 0.055 * s, 8, OLIVE);
  } else if (opts.helmet === 'straw') {
    mb.addCone(x, 0.43 * s, z, 0.115 * s, 0.065 * s, 8, [0.86, 0.75, 0.44]);
  } else if (opts.helmet === 'hood') {
    mb.addCone(x, 0.41 * s, z - 0.01 * s, 0.08 * s, 0.09 * s, 6, tint(civRgb, 0.72));
  }
}

// 3D 战马模型（躯干、四肢、昂首马颈、马头、尾巴、可选披甲）
function addHorse(mb, x, z, horseCol, bardingCol = null, s = 1.0) {
  // 马身
  mb.addBox(x, 0.25 * s, z, 0.16 * s, 0.16 * s, 0.36 * s, horseCol);
  // 披甲马衣
  if (bardingCol) {
    mb.addBox(x, 0.22 * s, z, 0.175 * s, 0.14 * s, 0.34 * s, bardingCol);
  }
  // 四条奔跑马腿
  const legCol = tint(horseCol, 0.8);
  mb.addBox(x - 0.055 * s, 0.10 * s, z + 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, -0.22);
  mb.addBox(x + 0.055 * s, 0.10 * s, z + 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, 0.18);
  mb.addBox(x - 0.055 * s, 0.10 * s, z - 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, 0.22);
  mb.addBox(x + 0.055 * s, 0.10 * s, z - 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, -0.18);
  // 马颈与马头 (朝 +Z 方向)
  mb.addBox(x, 0.37 * s, z + 0.18 * s, 0.08 * s, 0.18 * s, 0.09 * s, horseCol, 0, 0.45);
  mb.addBox(x, 0.44 * s, z + 0.25 * s, 0.075 * s, 0.08 * s, 0.14 * s, horseCol, 0, 0.25);
  // 马尾
  mb.addBox(x, 0.24 * s, z - 0.21 * s, 0.04 * s, 0.15 * s, 0.045 * s, tint(horseCol, 0.55), 0, -0.35);
}

// 3D 车轮
function addWheel(mb, x, y, z, r, thick = 0.04) {
  mb.addCylinder(x, y, z, r, r, thick, 10, WOOD_DARK, 0, Math.PI / 2);
  mb.addCylinder(x, y, z, r * 0.35, r * 0.35, thick * 1.3, 6, BRONZE, 0, Math.PI / 2);
}

// 根据兵种与文明配色构建完整 3D 模型 MeshBuilder
function buildUnitMesh(unitType, civHex, secHex) {
  const mb = new MeshBuilder(MAT_CRAFT);
  const civ = hexToRgb(civHex);
  const sec = hexToRgb(secHex);
  const triForm = [[0, 0.19], [-0.22, -0.14], [0.22, -0.14]];
  const pairForm = [[-0.20, 0.05], [0.20, -0.06]];

  // 柔和地面接触阴影 + 精致古铜金细边底座（桌面微缩棋子高级质感）
  mb.addShadowDisc(0, 0.0, 0, 0.50, 14, 0.22);
  mb.addCylinder(0, 0.008, 0, 0.43, 0.41, 0.018, 16, GOLD);
  mb.addCylinder(0, 0.012, 0, 0.39, 0.38, 0.018, 16, mixRgb(civ, [0.14, 0.17, 0.22], 0.52));

  switch (unitType) {
    // === 平民单位 ===
    case 'settler': {
      // 大篷马车（木质车厢 + 弧形白帆篷布 + 四轮 + 文明旗帜 + 先驱者）
      mb.addBox(0, 0.16, -0.02, 0.34, 0.14, 0.50, WOOD);
      mb.addCylinder(0, 0.23, -0.02, 0.18, 0.18, 0.48, 8, CANVAS, Math.PI / 2, 0);
      // 文明彩带
      mb.addBox(0, 0.24, -0.02, 0.36, 0.05, 0.12, civ);
      addWheel(mb, -0.19, 0.11, 0.14, 0.10);
      addWheel(mb, 0.19, 0.11, 0.14, 0.10);
      addWheel(mb, -0.19, 0.11, -0.16, 0.10);
      addWheel(mb, 0.19, 0.11, -0.16, 0.10);
      // 高耸开拓旗杆
      mb.addCylinder(-0.22, 0.03, 0.24, 0.018, 0.014, 0.62, 5, WOOD_DARK);
      mb.addBox(-0.12, 0.55, 0.24, 0.20, 0.13, 0.02, civ);
      mb.addBox(-0.12, 0.55, 0.245, 0.07, 0.07, 0.022, sec);
      addSoldierBody(mb, 0.25, 0.22, civ, sec, { scale: 0.82, helmet: 'straw' });
      break;
    }

    case 'builder': {
      // 两名戴草帽的工匠 + 大锤 + 木箱建材
      for (const [fx, fz] of [[-0.18, 0.08], [0.16, -0.12]]) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.92, helmet: 'straw' });
        // 举起的铁锤
        mb.addCylinder(fx + 0.10, 0.24, fz + 0.05, 0.015, 0.015, 0.26, 5, WOOD, 0.35, -0.35);
        mb.addBox(fx + 0.17, 0.44, fz + 0.12, 0.09, 0.055, 0.055, STEEL_DARK, 0.2);
      }
      // 建材木箱与圆木堆
      mb.addBox(0.06, 0.08, 0.18, 0.14, 0.12, 0.14, WOOD);
      mb.addBox(-0.08, 0.06, -0.18, 0.16, 0.08, 0.10, tint(WOOD, 1.2));
      break;
    }

    case 'trader': {
      // 丝绸之路骆驼商队 + 彩布货包 + 商人
      const camelCol = [0.78, 0.62, 0.38];
      addHorse(mb, -0.06, 0.0, camelCol, null, 1.05);
      // 驼峰 + 彩色绸缎货包
      mb.addSphere(-0.06, 0.39, 0.0, 0.09, 5, 6, tint(camelCol, 0.92));
      mb.addBox(-0.18, 0.30, 0.0, 0.09, 0.14, 0.18, civ);
      mb.addBox(0.06, 0.30, 0.0, 0.09, 0.14, 0.18, sec);
      addSoldierBody(mb, 0.24, 0.16, sec, civ, { scale: 0.85, helmet: 'hood' });
      break;
    }

    // === 侦察兵（标志性猎犬伙伴！）===
    case 'scout': {
      addSoldierBody(mb, -0.10, 0.05, tint(civ, 0.8), sec, { scale: 0.95, helmet: 'hood' });
      // 长木杖与披风
      mb.addCylinder(-0.22, 0.04, 0.12, 0.015, 0.012, 0.50, 5, WOOD);
      mb.addBox(-0.10, 0.22, -0.04, 0.16, 0.24, 0.04, [0.22, 0.35, 0.20], 0, 0.2);
      // 忠实的 3D 侦察猎犬/雪橇犬！
      const dog = [0.58, 0.54, 0.48];
      mb.addBox(0.18, 0.12, 0.10, 0.09, 0.09, 0.20, dog);
      mb.addBox(0.18, 0.18, 0.20, 0.07, 0.07, 0.09, tint(dog, 1.1));
      mb.addBox(0.14, 0.05, 0.16, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.22, 0.05, 0.16, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.14, 0.05, 0.02, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.22, 0.05, 0.02, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.18, 0.16, -0.02, 0.025, 0.08, 0.025, dog, 0, -0.5);
      break;
    }

    // === 近战系 ===
    case 'warrior': {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.92, armorColor: mixRgb(civ, WOOD, 0.35) });
        // 举起的大战斧
        mb.addCylinder(fx + 0.10, 0.22, fz + 0.06, 0.014, 0.014, 0.32, 5, WOOD, 0.25, -0.25);
        mb.addBox(fx + 0.16, 0.46, fz + 0.12, 0.11, 0.08, 0.025, STEEL, 0.1);
        // 圆盾
        mb.addCylinder(fx - 0.10, 0.24, fz + 0.08, 0.085, 0.085, 0.025, 8, civ, Math.PI / 2, 0);
        mb.addSphere(fx - 0.10, 0.24, fz + 0.095, 0.025, 4, 5, BRONZE);
      }
      break;
    }

    case 'swordsman':
    case 'legion': {
      const isLegion = unitType === 'legion';
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, {
          scale: 0.94,
          armorColor: isLegion ? [0.72, 0.16, 0.18] : STEEL,
          helmet: isLegion ? 'roman' : 'steel',
        });
        // 弧形方盾 (罗马大盾尤为显著)
        mb.addBox(fx - 0.10, 0.24, fz + 0.09, 0.13, isLegion ? 0.24 : 0.19, 0.03, isLegion ? [0.78, 0.14, 0.16] : civ);
        mb.addBox(fx - 0.10, 0.24, fz + 0.108, 0.05, 0.05, 0.015, GOLD);
        // 钢剑
        mb.addBox(fx + 0.11, 0.33, fz + 0.09, 0.026, 0.24, 0.014, STEEL, 0, 0.35);
      }
      break;
    }

    case 'man_at_arms':
    case 'samurai': {
      const isSam = unitType === 'samurai';
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, {
          scale: 0.98,
          armorColor: isSam ? [0.16, 0.15, 0.18] : STEEL,
          helmet: isSam ? 'kabuto' : 'steel',
        });
        if (isSam) {
          // 标志性武士背旗 (指物 Sashimono) + 长太刀
          mb.addCylinder(fx - 0.04, 0.24, fz - 0.07, 0.010, 0.010, 0.44, 4, WOOD_DARK);
          mb.addBox(fx - 0.04, 0.56, fz - 0.12, 0.018, 0.22, 0.12, [0.82, 0.16, 0.16]);
          mb.addBox(fx + 0.11, 0.37, fz + 0.10, 0.022, 0.34, 0.012, [0.92, 0.95, 1.0], 0, 0.55);
        } else {
          // 巨斧戟 + 铁盾
          mb.addCylinder(fx + 0.11, 0.12, fz + 0.08, 0.015, 0.015, 0.50, 5, WOOD_DARK, 0.2);
          mb.addBox(fx + 0.11, 0.54, fz + 0.16, 0.12, 0.09, 0.02, STEEL);
          mb.addBox(fx - 0.11, 0.25, fz + 0.09, 0.12, 0.21, 0.03, civ);
        }
      }
      break;
    }

    case 'musketman':
    case 'line_infantry':
    case 'infantry': {
      const helm = unitType === 'musketman' ? 'tricorn' : unitType === 'line_infantry' ? 'shako' : 'modern';
      const coat = unitType === 'infantry' ? OLIVE : civ;
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.96, armorColor: coat, helmet: helm });
        // 长火枪/步枪瞄准前方 + 刺刀
        mb.addBox(fx + 0.07, 0.27, fz + 0.16, 0.028, 0.035, 0.34, unitType === 'infantry' ? STEEL_DARK : WOOD, 0, -0.08);
        mb.addCylinder(fx + 0.07, 0.28, fz + 0.30, 0.010, 0.008, 0.16, 5, STEEL, Math.PI / 2, 0);
        if (unitType === 'infantry') {
          mb.addBox(fx, 0.25, fz - 0.08, 0.11, 0.14, 0.06, tint(OLIVE, 0.78)); // 战术背包
        }
      }
      break;
    }

    // === 抗骑兵（超长斜举枪林，一眼识别！）===
    case 'spearman':
    case 'hoplite':
    case 'pikeman': {
      const isHop = unitType === 'hoplite';
      const isPike = unitType === 'pikeman';
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, {
          scale: 0.94,
          armorColor: isHop ? BRONZE : isPike ? STEEL : civ,
          helmet: isHop ? 'corinthian' : 'steel',
        });
        // 超长前倾长矛/长戟
        mb.addCylinder(fx + 0.09, 0.14, fz + 0.04, 0.013, 0.011, isPike ? 0.74 : 0.62, 5, WOOD_DARK, 0.55, 0);
        mb.addCone(fx + 0.09, isPike ? 0.75 : 0.65, fz + (isPike ? 0.43 : 0.37), 0.026, 0.09, 4, STEEL);
        // 圆盾
        mb.addCylinder(fx - 0.10, 0.24, fz + 0.08, 0.10, 0.10, 0.026, 8, isHop ? BRONZE : civ, Math.PI / 2, 0);
      }
      break;
    }

    // === 远程系 ===
    case 'slinger':
    case 'archer': {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.90, armorColor: mixRgb(civ, OLIVE, 0.4), helmet: 'hood' });
        if (unitType === 'archer') {
          // 弯曲木弓 + 背部箭筒
          mb.addBox(fx + 0.06, 0.32, fz + 0.14, 0.022, 0.26, 0.025, WOOD, 0, 0.2);
          mb.addBox(fx + 0.06, 0.30, fz + 0.18, 0.012, 0.012, 0.22, CANVAS); // 搭弦箭矢
          mb.addCylinder(fx - 0.05, 0.22, fz - 0.07, 0.026, 0.032, 0.16, 5, WOOD_DARK, -0.2);
        } else {
          // 投石索 + 举起的石弹
          mb.addBox(fx + 0.09, 0.46, fz + 0.05, 0.02, 0.14, 0.02, WOOD_DARK, 0, 0, -0.5);
          mb.addSphere(fx + 0.15, 0.52, fz + 0.05, 0.035, 4, 5, STEEL_DARK);
        }
      }
      break;
    }

    case 'crossbowman': {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.94, armorColor: civ, helmet: 'steel' });
        // 水平十字弩（T形特征明显）
        mb.addBox(fx + 0.04, 0.28, fz + 0.14, 0.035, 0.035, 0.22, WOOD);
        mb.addBox(fx + 0.04, 0.29, fz + 0.22, 0.22, 0.022, 0.025, STEEL);
      }
      break;
    }

    case 'crouching_tiger': {
      // 中国特色虎蹲炮：三脚架青铜重炮管 + 炮手
      mb.addCylinder(0, 0.16, 0.02, 0.075, 0.062, 0.42, 8, BRONZE, 1.18, 0);
      mb.addCylinder(0, 0.18, 0.03, 0.088, 0.088, 0.05, 8, GOLD, 1.18, 0);
      mb.addCylinder(-0.11, 0.02, 0.16, 0.022, 0.018, 0.24, 5, WOOD_DARK, -0.35, 0.35);
      mb.addCylinder(0.11, 0.02, 0.16, 0.022, 0.018, 0.24, 5, WOOD_DARK, -0.35, -0.35);
      mb.addCylinder(0, 0.02, -0.14, 0.024, 0.020, 0.22, 5, WOOD_DARK, 0.45, 0);
      addSoldierBody(mb, -0.24, -0.10, civ, sec, { scale: 0.92, helmet: 'steel' });
      addSoldierBody(mb, 0.24, -0.10, civ, sec, { scale: 0.92, helmet: 'steel' });
      break;
    }

    case 'field_cannon': {
      // 工业野战黄铜加农炮 + 双木轮 + 炮手
      mb.addBox(0, 0.14, -0.05, 0.12, 0.07, 0.42, WOOD);
      addWheel(mb, -0.16, 0.14, 0.08, 0.13);
      addWheel(mb, 0.16, 0.14, 0.08, 0.13);
      mb.addCylinder(0, 0.21, -0.04, 0.065, 0.045, 0.48, 8, BRONZE, 1.48, 0);
      addSoldierBody(mb, -0.26, -0.12, civ, sec, { scale: 0.90, helmet: 'shako' });
      break;
    }

    // === 骑兵与装甲系 ===
    case 'heavy_chariot':
    case 'maryannu': {
      // 双马拉战车
      addHorse(mb, -0.13, 0.16, HORSE_BROWN, null, 0.86);
      addHorse(mb, 0.13, 0.16, HORSE_WHITE, null, 0.86);
      // 战车车厢
      mb.addBox(0, 0.18, -0.20, 0.28, 0.18, 0.22, unitType === 'maryannu' ? GOLD : BRONZE);
      addWheel(mb, -0.17, 0.13, -0.20, 0.12);
      addWheel(mb, 0.17, 0.13, -0.20, 0.12);
      addSoldierBody(mb, 0, -0.20, civ, sec, { scale: 0.82, helmet: 'corinthian' });
      if (unitType === 'maryannu') {
        mb.addBox(0.08, 0.36, -0.08, 0.025, 0.24, 0.025, GOLD);
      }
      break;
    }

    case 'horseman': {
      for (const [fx, fz] of pairForm) {
        addHorse(mb, fx, fz, fx < 0 ? HORSE_BROWN : HORSE_DARK, null, 0.96);
        addSoldierBody(mb, fx, fz - 0.02, civ, sec, { scale: 0.78, helmet: 'steel' });
        // 骑枪（升高位置坐在马背上）
        mb.addBox(fx, 0.44, fz - 0.02, 0.13, 0.15, 0.09, civ);
        mb.addSphere(fx, 0.56, fz - 0.02, 0.052, 5, 6, SKIN);
        mb.addCylinder(fx + 0.10, 0.35, fz + 0.04, 0.013, 0.010, 0.58, 5, WOOD, 0.65, 0);
      }
      break;
    }

    case 'knight': {
      for (const [fx, fz] of pairForm) {
        addHorse(mb, fx, fz, fx < 0 ? HORSE_WHITE : HORSE_DARK, civ, 1.02);
        // 重甲骑士上身坐于马背
        mb.addBox(fx, 0.45, fz - 0.02, 0.15, 0.17, 0.11, STEEL);
        mb.addCylinder(fx, 0.55, fz - 0.02, 0.058, 0.052, 0.09, 6, STEEL);
        mb.addBox(fx - 0.10, 0.45, fz + 0.05, 0.10, 0.16, 0.025, sec);
        // 高举带文明旗帜的骑士长枪！
        mb.addCylinder(fx + 0.11, 0.36, fz + 0.05, 0.014, 0.010, 0.68, 5, STEEL, 0.38, 0);
        mb.addBox(fx + 0.11, 0.78, fz + 0.25, 0.02, 0.12, 0.16, sec);
      }
      break;
    }

    case 'tank': {
      // 主战坦克：双履带 + 倾斜装甲车体 + 旋转炮塔 + 长主炮！
      const hullCol = mixRgb(OLIVE, civ, 0.35);
      // 左右履带
      mb.addBox(-0.22, 0.09, 0.0, 0.11, 0.14, 0.62, [0.16, 0.17, 0.18]);
      mb.addBox(0.22, 0.09, 0.0, 0.11, 0.14, 0.62, [0.16, 0.17, 0.18]);
      // 车体主装甲
      mb.addBox(0, 0.16, -0.02, 0.38, 0.15, 0.56, hullCol);
      mb.addBox(0, 0.15, 0.26, 0.36, 0.10, 0.12, tint(hullCol, 1.1), 0, 0.45);
      // 文明识别条纹
      mb.addBox(0, 0.24, -0.22, 0.34, 0.03, 0.10, sec);
      // 炮塔
      mb.addBox(0, 0.29, 0.02, 0.28, 0.13, 0.30, tint(hullCol, 1.08));
      mb.addCylinder(-0.07, 0.35, -0.04, 0.055, 0.055, 0.045, 7, STEEL_DARK);
      // 长身管主炮 + 炮口制退器
      mb.addCylinder(0, 0.30, 0.14, 0.030, 0.024, 0.48, 7, STEEL_DARK, Math.PI / 2 - 0.05, 0);
      mb.addCylinder(0, 0.32, 0.60, 0.038, 0.038, 0.06, 7, [0.22, 0.24, 0.26], Math.PI / 2 - 0.05, 0);
      break;
    }

    // === 攻城器械系 ===
    case 'battering_ram': {
      // 带斜顶棚的四轮木质攻城槌
      addWheel(mb, -0.20, 0.09, 0.18, 0.09);
      addWheel(mb, 0.20, 0.09, 0.18, 0.09);
      addWheel(mb, -0.20, 0.09, -0.18, 0.09);
      addWheel(mb, 0.20, 0.09, -0.18, 0.09);
      mb.addBox(-0.16, 0.24, 0, 0.04, 0.28, 0.46, WOOD, 0, 0, -0.45);
      mb.addBox(0.16, 0.24, 0, 0.04, 0.28, 0.46, WOOD, 0, 0, 0.45);
      // 伸出前方的包铁撞木
      mb.addCylinder(0, 0.16, -0.18, 0.06, 0.06, 0.62, 7, WOOD_DARK, Math.PI / 2, 0);
      mb.addCone(0, 0.16, 0.44, 0.072, 0.12, 6, STEEL_DARK);
      break;
    }

    case 'catapult': {
      // 投石车：轮式木架 + 抛石长臂 + 巨石
      mb.addBox(0, 0.12, 0, 0.34, 0.08, 0.48, WOOD);
      addWheel(mb, -0.20, 0.10, 0.16, 0.10);
      addWheel(mb, 0.20, 0.10, 0.16, 0.10);
      addWheel(mb, -0.20, 0.10, -0.16, 0.10);
      addWheel(mb, 0.20, 0.10, -0.16, 0.10);
      mb.addBox(-0.14, 0.28, 0.08, 0.05, 0.28, 0.06, WOOD_DARK);
      mb.addBox(0.14, 0.28, 0.08, 0.05, 0.28, 0.06, WOOD_DARK);
      mb.addBox(0, 0.39, 0.08, 0.34, 0.05, 0.06, WOOD_DARK);
      // 抛臂与石弹
      mb.addBox(0, 0.34, -0.05, 0.045, 0.44, 0.045, WOOD, 0, -0.65);
      mb.addSphere(0, 0.50, -0.20, 0.085, 5, 6, [0.60, 0.60, 0.58]);
      break;
    }

    case 'trebuchet': {
      // 高耸 A 字形配重抛石机（超高轮廓，极其壮观！）
      mb.addBox(0, 0.07, 0, 0.40, 0.07, 0.54, WOOD);
      mb.addBox(-0.14, 0.34, 0.05, 0.05, 0.56, 0.06, WOOD_DARK, 0, 0, -0.18);
      mb.addBox(0.14, 0.34, 0.05, 0.05, 0.56, 0.06, WOOD_DARK, 0, 0, 0.18);
      mb.addBox(0, 0.58, 0.05, 0.26, 0.05, 0.06, WOOD_DARK);
      // 长投掷横梁 + 重型配重石箱
      mb.addBox(0, 0.58, -0.06, 0.045, 0.05, 0.72, WOOD, 0, 0.42);
      mb.addBox(0, 0.36, 0.24, 0.18, 0.18, 0.16, [0.46, 0.44, 0.42]);
      break;
    }

    case 'bombard':
    case 'artillery': {
      const isMod = unitType === 'artillery';
      addWheel(mb, -0.20, 0.14, 0.08, 0.13);
      addWheel(mb, 0.20, 0.14, 0.08, 0.13);
      mb.addBox(-0.10, 0.11, -0.16, 0.05, 0.05, 0.44, isMod ? OLIVE : WOOD, 0.18);
      mb.addBox(0.10, 0.11, -0.16, 0.05, 0.05, 0.44, isMod ? OLIVE : WOOD, -0.18);
      if (isMod) {
        // 现代重型榴弹炮防盾 + 超长炮管
        mb.addBox(0, 0.24, 0.10, 0.30, 0.20, 0.03, OLIVE);
        mb.addCylinder(0, 0.25, -0.02, 0.045, 0.032, 0.66, 8, STEEL_DARK, 1.25, 0);
      } else {
        // 粗黑重型攻城射石炮
        mb.addCylinder(0, 0.21, -0.08, 0.095, 0.075, 0.50, 9, [0.22, 0.23, 0.26], 1.42, 0);
        mb.addCylinder(0, 0.23, 0.08, 0.105, 0.105, 0.04, 9, BRONZE, 1.42, 0);
      }
      break;
    }

    // === 海军战船 ===
    case 'galley': {
      // 船体 + 船首撞角 + 桅杆 + 鼓风文明条纹方帆 + 船桨
      mb.addBox(0, 0.10, 0, 0.26, 0.14, 0.66, WOOD);
      mb.addCone(0, 0.10, 0.33, 0.13, 0.22, 4, tint(WOOD, 1.1));
      mb.addBox(0, 0.16, 0.38, 0.06, 0.16, 0.06, BRONZE, 0, 0.5);
      // 桅杆与文明色风帆
      mb.addCylinder(0, 0.14, 0.02, 0.022, 0.016, 0.56, 6, WOOD_DARK);
      mb.addBox(0, 0.44, 0.06, 0.42, 0.28, 0.03, CANVAS);
      mb.addBox(0, 0.44, 0.076, 0.42, 0.08, 0.012, civ);
      mb.addBox(0, 0.66, 0.06, 0.16, 0.07, 0.015, sec);
      // 两侧船桨
      for (const oz of [-0.16, 0, 0.16]) {
        mb.addBox(-0.22, 0.09, oz, 0.24, 0.018, 0.02, WOOD_DARK, 0, 0, 0.25);
        mb.addBox(0.22, 0.09, oz, 0.24, 0.018, 0.02, WOOD_DARK, 0, 0, -0.25);
      }
      break;
    }

    default: {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.92, helmet: 'steel' });
      }
      break;
    }
  }

  return mb.toFloat32Array();
}

exports.buildUnitMesh = buildUnitMesh;

  };

  __modules['renderer/worldModels.js'] = function (__require, exports, module) {
// 《文明6 3D典藏版》油画风立体世界建模引擎
// 升级：海岸金色沙滩、斜面柔边六边形、多层树冠林木、绿洲棕榈、雪顶层岩山脉、羊皮纸未探索地图、精细城池与地面柔和阴影

const { hexToPixel, getHexCorners, getNeighbors } = __require('core/hex.js');
const { CIVILIZATIONS } = __require('data/civilizations.js');
const { RESOURCES } = __require('data/entities.js');
const { isResourceVisible } = __require('engine/rules.js');
const { MeshBuilder, hexToRgb, tint, mixRgb, MAT_LAND, MAT_DESERT, MAT_ROCK, MAT_WATER, MAT_PARCHMENT, MAT_CRAFT } = __require('renderer/meshBuilder.js');

const HEX_RADIUS_3D = 1.0;

function hash2(c, r, salt = 0) {
  let n = Math.imul(c * 374761393 + r * 668265263 + salt * 1442695041, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return (n % 10000) / 10000;
}

function tileTopY(tile) {
  if (!tile) return 0;
  if (tile.terrain === 'ocean') return -0.24;
  if (tile.terrain === 'coast') return -0.14;
  if (tile.elevation === 'hills') return 0.24;
  if (tile.elevation === 'mountain') return 0.18;
  return 0.05;
}

function hexToWorld3D(col, row) {
  const p = hexToPixel(col, row, HEX_RADIUS_3D);
  return { x: p.x, z: p.y };
}

// 文明6经典温暖明快油画色板（摆脱灰暗低饱和）
const TERRAIN_RGB = {
  grassland: [0.38, 0.67, 0.30],
  plains:    [0.71, 0.64, 0.34],
  desert:    [0.88, 0.76, 0.49],
  tundra:    [0.62, 0.68, 0.65],
  snow:      [0.91, 0.95, 0.98],
  coast:     [0.14, 0.62, 0.78],
  ocean:     [0.06, 0.31, 0.56],
};

function addMountainRange(mb, cx, cz, y0, col, row, isNaturalWonder, nwId) {
  const rock = nwId === 'kilimanjaro' ? [0.38, 0.31, 0.28] : [0.48, 0.50, 0.54];
  const hMain = isNaturalWonder ? 1.58 : 0.96 + hash2(col, row, 1) * 0.40;
  const rMain = 0.72;

  mb.addShadowDisc(cx, y0, cz, 0.78, 10, 0.30);
  // 主峰（MAT_ROCK 着色器自动根据高度平滑渐变雪线与岩层纹理！）
  mb.addCylinder(cx, y0, cz, rMain, rMain * 0.34, hMain * 0.62, 7, rock, 0, 0, 0, MAT_ROCK);
  if (nwId === 'kilimanjaro') {
    mb.addCylinder(cx, y0 + hMain * 0.62, cz, rMain * 0.34, rMain * 0.18, hMain * 0.26, 7, [0.90, 0.32, 0.14], 0, 0, 0, MAT_CRAFT);
  } else {
    mb.addCone(cx, y0 + hMain * 0.62, cz, rMain * 0.34, hMain * 0.38, 7, [0.96, 0.98, 1.0], MAT_ROCK);
  }
  // 2~3 座错落副峰形成真实山脉山脊
  for (let i = 0; i < 3; i++) {
    const ang = hash2(col, row, 10 + i) * Math.PI * 2 + i * 2.1;
    const dist = 0.32 + hash2(col, row, 25 + i) * 0.14;
    const sx = cx + Math.cos(ang) * dist;
    const sz = cz + Math.sin(ang) * dist;
    const sh = hMain * (0.44 + (i % 2) * 0.18);
    mb.addCylinder(sx, y0, sz, 0.38, 0.12, sh * 0.62, 6, tint(rock, 0.92 + i * 0.04), 0, 0, 0, MAT_ROCK);
    mb.addCone(sx, y0 + sh * 0.62, sz, 0.12, sh * 0.38, 6, [0.95, 0.97, 0.99], MAT_ROCK);
  }
}

function addLushForest(mb, cx, cz, y0, col, row, isJungle, isTundra, fogDim) {
  const trunk = tint([0.38, 0.25, 0.13], fogDim);
  const pineLeaf = tint(isTundra ? [0.16, 0.36, 0.32] : [0.15, 0.45, 0.22], fogDim);
  const oakLeaf = tint([0.28, 0.58, 0.24], fogDim);
  const jungleLeaf = tint([0.11, 0.46, 0.22], fogDim);

  mb.addShadowDisc(cx, y0, cz, 0.66, 10, 0.34);
  const count = 7;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + hash2(col, row, i + 20) * 0.65;
    const r = i === 0 ? 0.08 : 0.24 + hash2(col, row, i + 40) * 0.36;
    const tx = cx + Math.cos(ang) * r;
    const tz = cz + Math.sin(ang) * r;
    const sc = 0.82 + hash2(col, row, i + 60) * 0.44;
    mb.addCylinder(tx, y0, tz, 0.034 * sc, 0.022 * sc, 0.18 * sc, 5, trunk, 0, 0, 0, MAT_LAND);

    if (isJungle) {
      // 层次分明的热带雨林伞冠 + 少量亮色花冠
      mb.addSphere(tx, y0 + 0.25 * sc, tz, 0.16 * sc, 4, 6, tint(jungleLeaf, 0.92 + (i % 3) * 0.10), MAT_LAND);
      mb.addSphere(tx + 0.05 * sc, y0 + 0.32 * sc, tz - 0.04 * sc, 0.10 * sc, 4, 5, tint([0.24, 0.60, 0.26], fogDim), MAT_LAND);
    } else if (!isTundra && i % 2 === 0) {
      // 温带阔叶橡树（饱满圆冠 + 阳光高光）
      mb.addSphere(tx, y0 + 0.24 * sc, tz, 0.15 * sc, 4, 6, tint(oakLeaf, 0.90 + (i % 3) * 0.09), MAT_LAND);
    } else {
      // 三层松柏针叶树
      mb.addCone(tx, y0 + 0.11 * sc, tz, 0.155 * sc, 0.22 * sc, 6, tint(pineLeaf, 0.90), MAT_LAND);
      mb.addCone(tx, y0 + 0.22 * sc, tz, 0.125 * sc, 0.20 * sc, 6, tint(pineLeaf, 1.02), MAT_LAND);
      mb.addCone(tx, y0 + 0.33 * sc, tz, 0.085 * sc, 0.17 * sc, 6, tint(pineLeaf, 1.14), MAT_LAND);
    }
  }
}

function addOasis(mb, waterMb, cx, cz, y0, fogDim) {
  waterMb.addCylinder(cx, y0 - 0.02, cz, 0.38, 0.36, 0.045, 10, tint([0.16, 0.72, 0.78], fogDim), 0, 0, 0, MAT_WATER);
  const trunk = tint([0.48, 0.34, 0.18], fogDim);
  const frond = tint([0.24, 0.62, 0.26], fogDim);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.55 + 0.4;
    const px = cx + Math.cos(a) * 0.44, pz = cz + Math.sin(a) * 0.44;
    mb.addCylinder(px, y0, pz, 0.032, 0.022, 0.34, 5, trunk, 0.18 * Math.sin(a), -0.18 * Math.cos(a), 0, MAT_LAND);
    mb.addCone(px + Math.cos(a) * 0.06, y0 + 0.31, pz + Math.sin(a) * 0.06, 0.17, 0.08, 6, frond, MAT_LAND);
  }
}

function addGrandCity(mb, cx, cz, y0, city, civRgb, secRgb) {
  const marble = [0.86, 0.83, 0.76];
  const terra = mixRgb(civRgb, [0.76, 0.34, 0.22], 0.42);
  const goldRoof = mixRgb(secRgb, [0.95, 0.78, 0.28], 0.62);

  mb.addShadowDisc(cx, y0, cz, 0.82, 12, 0.28);
  // 石质广场基台
  mb.addCylinder(cx, y0, cz, 0.66, 0.64, 0.05, 8, [0.70, 0.67, 0.61], 0, 0, 0, MAT_CRAFT);

  // 中心宫殿/市政厅
  const keepH = city.isCapital ? 0.56 : 0.40;
  mb.addBox(cx, y0 + 0.05 + keepH * 0.5, cz, 0.34, keepH, 0.34, marble, 0, 0, 0, MAT_CRAFT);
  mb.addBox(cx, y0 + 0.05 + keepH + 0.03, cz, 0.40, 0.06, 0.40, tint(marble, 1.05), 0, 0, 0, MAT_CRAFT);
  if (city.isCapital) {
    mb.addSphere(cx, y0 + 0.08 + keepH, cz, 0.17, 6, 10, goldRoof, MAT_CRAFT);
    mb.addCone(cx, y0 + 0.22 + keepH, cz, 0.04, 0.16, 6, goldRoof, MAT_CRAFT);
  } else {
    mb.addPyramid(cx, y0 + 0.08 + keepH, cz, 0.22, 0.20, terra, 0, MAT_CRAFT);
  }

  // 错落街区与塔楼
  const houseCount = Math.min(9, 4 + Math.floor(city.pop / 2));
  for (let i = 0; i < houseCount; i++) {
    const a = (i / houseCount) * Math.PI * 2 + 0.35;
    const d = 0.40 + (i % 2) * 0.07;
    const hx = cx + Math.cos(a) * d, hz = cz + Math.sin(a) * d;
    const hh = 0.16 + (i % 3) * 0.07;
    mb.addBox(hx, y0 + 0.05 + hh * 0.5, hz, 0.17, hh, 0.15, tint(marble, 0.92 + (i % 3) * 0.05), a, 0, 0, MAT_CRAFT);
    mb.addPyramid(hx, y0 + 0.05 + hh, hz, 0.115, 0.095, i % 3 === 0 ? goldRoof : terra, a, MAT_CRAFT);
  }

  // 宏伟 3D 城墙与旗帜角楼
  if (city.wallHp > 0) {
    const wallCol = city.buildings.includes('medieval_walls') ? [0.62, 0.64, 0.68] : [0.76, 0.70, 0.58];
    const wallH = city.buildings.includes('medieval_walls') ? 0.30 : 0.21;
    const r = 0.74;
    for (let i = 0; i < 6; i++) {
      const a1 = (Math.PI / 180) * (60 * i - 30);
      const a2 = (Math.PI / 180) * (60 * ((i + 1) % 6) - 30);
      const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      const x2 = cx + Math.cos(a2) * r, z2 = cz + Math.sin(a2) * r;
      mb.addStrip(x1, z1, x2, z2, y0, 0.048, wallH, wallCol, MAT_CRAFT);
      mb.addCylinder(x1, y0, z1, 0.08, 0.078, wallH + 0.13, 6, tint(wallCol, 1.07), 0, 0, 0, MAT_CRAFT);
      mb.addCone(x1, y0 + wallH + 0.13, z1, 0.092, 0.10, 6, civRgb, MAT_CRAFT);
    }
  }
}

function addDistrictMesh(mb, cx, cz, y0, distId, civRgb) {
  const stone = [0.86, 0.84, 0.79];
  mb.addShadowDisc(cx, y0, cz, 0.68, 10, 0.28);
  mb.addCylinder(cx, y0, cz, 0.56, 0.54, 0.035, 8, [0.72, 0.70, 0.65], 0, 0, 0, MAT_CRAFT);

  switch (distId) {
    case 'campus':
      mb.addBox(cx - 0.12, y0 + 0.20, cz, 0.34, 0.32, 0.26, stone);
      mb.addPyramid(cx - 0.12, y0 + 0.36, cz, 0.20, 0.14, [0.16, 0.66, 0.94]);
      mb.addCylinder(cx + 0.24, y0 + 0.03, cz + 0.06, 0.17, 0.17, 0.22, 10, stone);
      mb.addSphere(cx + 0.24, y0 + 0.26, cz + 0.06, 0.17, 6, 10, [0.22, 0.76, 0.98]);
      break;
    case 'holy_site':
      mb.addBox(cx, y0 + 0.09, cz, 0.54, 0.12, 0.44, [0.92, 0.91, 0.88]);
      mb.addBox(cx, y0 + 0.27, cz, 0.34, 0.26, 0.28, [0.97, 0.96, 0.94]);
      mb.addCone(cx, y0 + 0.40, cz, 0.14, 0.40, 8, [0.96, 0.84, 0.42]);
      break;
    case 'commercial_hub':
      mb.addBox(cx, y0 + 0.17, cz, 0.44, 0.28, 0.34, [0.90, 0.82, 0.66]);
      mb.addSphere(cx, y0 + 0.33, cz, 0.19, 6, 10, [0.97, 0.80, 0.24]);
      mb.addBox(cx - 0.30, y0 + 0.11, cz + 0.22, 0.18, 0.12, 0.14, [0.86, 0.26, 0.22]);
      mb.addBox(cx + 0.30, y0 + 0.11, cz + 0.22, 0.18, 0.12, 0.14, [0.18, 0.58, 0.86]);
      break;
    case 'industrial_zone':
    case 'hansa':
      mb.addBox(cx - 0.06, y0 + 0.19, cz, 0.48, 0.32, 0.36, [0.70, 0.36, 0.24]);
      mb.addCylinder(cx + 0.24, y0 + 0.03, cz - 0.14, 0.06, 0.045, 0.64, 8, [0.36, 0.35, 0.38]);
      mb.addCylinder(cx + 0.24, y0 + 0.03, cz + 0.14, 0.06, 0.045, 0.56, 8, [0.36, 0.35, 0.38]);
      mb.addSphere(cx + 0.26, y0 + 0.72, cz - 0.12, 0.08, 5, 6, [0.90, 0.92, 0.94]);
      break;
    case 'theater_square':
    case 'acropolis':
      mb.addCylinder(cx, y0 + 0.03, cz, 0.46, 0.40, 0.16, 12, [0.88, 0.84, 0.77]);
      mb.addCylinder(cx, y0 + 0.19, cz, 0.36, 0.32, 0.12, 12, [0.70, 0.34, 0.84]);
      mb.addBox(cx, y0 + 0.17, cz + 0.24, 0.42, 0.22, 0.10, [0.94, 0.90, 0.82]);
      break;
    case 'encampment':
      mb.addBox(cx, y0 + 0.19, cz, 0.44, 0.32, 0.44, [0.54, 0.56, 0.60]);
      for (const [ox, oz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
        mb.addCylinder(cx + ox, y0 + 0.03, cz + oz, 0.08, 0.08, 0.44, 6, [0.60, 0.62, 0.66]);
        mb.addCone(cx + ox, y0 + 0.47, cz + oz, 0.09, 0.10, 6, [0.86, 0.22, 0.22]);
      }
      break;
    case 'harbor':
      mb.addBox(cx - 0.10, y0 + 0.08, cz, 0.54, 0.08, 0.24, [0.54, 0.38, 0.22]);
      mb.addCylinder(cx + 0.26, y0 + 0.03, cz, 0.12, 0.075, 0.30, 8, [0.95, 0.95, 0.95]);
      mb.addCylinder(cx + 0.26, y0 + 0.33, cz, 0.075, 0.055, 0.24, 8, [0.86, 0.22, 0.22]);
      mb.addSphere(cx + 0.26, y0 + 0.61, cz, 0.068, 5, 6, [1.0, 0.94, 0.48]);
      break;
    case 'entertainment_complex':
    case 'bath':
      if (distId === 'bath') {
        mb.addBox(cx, y0 + 0.12, cz, 0.54, 0.18, 0.44, [0.92, 0.89, 0.82]);
        mb.addBox(cx, y0 + 0.21, cz, 0.38, 0.03, 0.28, [0.18, 0.74, 0.96], 0, 0, 0, MAT_WATER);
      } else {
        mb.addCylinder(cx, y0 + 0.03, cz, 0.38, 0.36, 0.18, 12, [0.95, 0.92, 0.88]);
        mb.addCone(cx, y0 + 0.21, cz, 0.41, 0.32, 12, [0.92, 0.32, 0.58]);
      }
      break;
    case 'spaceport':
      mb.addBox(cx, y0 + 0.08, cz, 0.72, 0.10, 0.72, [0.62, 0.64, 0.68]);
      mb.addBox(cx - 0.24, y0 + 0.38, cz, 0.10, 0.66, 0.10, [0.86, 0.32, 0.18]);
      mb.addCylinder(cx + 0.05, y0 + 0.13, cz, 0.095, 0.085, 0.64, 12, [0.97, 0.98, 1.0]);
      mb.addCone(cx + 0.05, y0 + 0.77, cz, 0.085, 0.24, 12, [0.92, 0.28, 0.18]);
      mb.addCylinder(cx - 0.06, y0 + 0.13, cz, 0.04, 0.035, 0.32, 6, [0.94, 0.64, 0.22]);
      mb.addCylinder(cx + 0.16, y0 + 0.13, cz, 0.04, 0.035, 0.32, 6, [0.94, 0.64, 0.22]);
      break;
    default:
      mb.addBox(cx, y0 + 0.18, cz, 0.42, 0.30, 0.42, civRgb);
  }
}

function addWonderMesh(mb, cx, cz, y0, wonderId) {
  const gold = [0.96, 0.80, 0.32], sand = [0.89, 0.76, 0.48], marble = [0.94, 0.92, 0.87];
  mb.addShadowDisc(cx, y0, cz, 0.76, 12, 0.26);
  switch (wonderId) {
    case 'pyramids':
      mb.addPyramid(cx - 0.08, y0, cz - 0.06, 0.40, 0.68, sand, 0.3);
      mb.addPyramid(cx + 0.28, y0, cz + 0.20, 0.24, 0.42, tint(sand, 1.05), 0.3);
      mb.addPyramid(cx - 0.30, y0, cz + 0.26, 0.17, 0.28, tint(sand, 0.95), 0.3);
      break;
    case 'stonehenge':
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        mb.addBox(cx + Math.cos(a) * 0.38, y0 + 0.22, cz + Math.sin(a) * 0.38, 0.11, 0.44, 0.09, [0.62, 0.63, 0.64], a);
      }
      mb.addCylinder(cx, y0 + 0.42, cz, 0.42, 0.42, 0.07, 12, [0.68, 0.69, 0.70]);
      break;
    case 'colosseum':
      mb.addCylinder(cx, y0, cz, 0.56, 0.54, 0.38, 14, [0.88, 0.80, 0.66]);
      mb.addCylinder(cx, y0 + 0.38, cz, 0.48, 0.48, 0.08, 14, [0.80, 0.72, 0.58]);
      break;
    case 'hanging_gardens':
      mb.addBox(cx, y0 + 0.10, cz, 0.64, 0.20, 0.64, sand);
      mb.addBox(cx, y0 + 0.26, cz, 0.48, 0.16, 0.48, [0.22, 0.68, 0.28]);
      mb.addBox(cx, y0 + 0.40, cz, 0.32, 0.14, 0.32, sand);
      mb.addSphere(cx, y0 + 0.54, cz, 0.17, 5, 8, [0.26, 0.76, 0.32]);
      break;
    case 'forbidden_city':
      mb.addBox(cx, y0 + 0.08, cz, 0.70, 0.14, 0.56, marble);
      mb.addBox(cx, y0 + 0.24, cz, 0.52, 0.22, 0.38, [0.82, 0.16, 0.14]);
      mb.addPyramid(cx, y0 + 0.35, cz, 0.38, 0.26, gold);
      break;
    case 'big_ben':
      mb.addBox(cx, y0 + 0.38, cz, 0.24, 0.76, 0.24, [0.86, 0.78, 0.62]);
      mb.addBox(cx, y0 + 0.64, cz, 0.26, 0.16, 0.26, [0.99, 0.97, 0.86]);
      mb.addPyramid(cx, y0 + 0.76, cz, 0.15, 0.28, [0.24, 0.29, 0.36]);
      break;
    default:
      mb.addBox(cx, y0 + 0.16, cz, 0.58, 0.32, 0.44, marble);
      mb.addPyramid(cx, y0 + 0.32, cz, 0.38, 0.28, gold);
  }
}

function addImprovementMesh(mb, cx, cz, y0, impId) {
  if (impId === 'farm') {
    for (let i = -2; i <= 2; i++) {
      mb.addBox(cx, y0 + 0.025, cz + i * 0.15, 0.66, 0.035, 0.08, i % 2 === 0 ? [0.89, 0.76, 0.24] : [0.76, 0.64, 0.20], 0, 0, 0, MAT_LAND);
    }
    mb.addBox(cx - 0.25, y0 + 0.10, cz - 0.22, 0.16, 0.13, 0.14, [0.78, 0.28, 0.20]);
    mb.addPyramid(cx - 0.25, y0 + 0.165, cz - 0.22, 0.11, 0.08, [0.56, 0.34, 0.18]);
  } else if (impId === 'mine' || impId === 'quarry') {
    const col = impId === 'mine' ? [0.44, 0.33, 0.22] : [0.78, 0.78, 0.75];
    mb.addBox(cx - 0.12, y0 + 0.12, cz, 0.24, 0.22, 0.20, col);
    mb.addBox(cx + 0.18, y0 + 0.07, cz + 0.12, 0.18, 0.10, 0.12, [0.38, 0.40, 0.45]);
  } else if (impId === 'pasture') {
    mb.addStrip(cx - 0.32, cz - 0.28, cx + 0.32, cz - 0.28, y0, 0.02, 0.08, [0.60, 0.44, 0.25]);
    mb.addStrip(cx - 0.32, cz + 0.28, cx + 0.32, cz + 0.28, y0, 0.02, 0.08, [0.60, 0.44, 0.25]);
    mb.addBox(cx - 0.10, y0 + 0.08, cz, 0.14, 0.10, 0.09, [0.94, 0.92, 0.88]);
    mb.addBox(cx + 0.12, y0 + 0.08, cz + 0.08, 0.14, 0.10, 0.09, [0.56, 0.38, 0.24]);
  } else if (impId === 'plantation') {
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        mb.addSphere(cx + i * 0.22, y0 + 0.10, cz + j * 0.22, 0.082, 4, 6, [0.24, 0.64, 0.26], MAT_LAND);
      }
    }
  } else if (impId === 'lumber_mill') {
    mb.addBox(cx, y0 + 0.11, cz, 0.26, 0.18, 0.20, [0.56, 0.36, 0.19]);
    mb.addPyramid(cx, y0 + 0.20, cz, 0.18, 0.12, [0.42, 0.26, 0.13]);
  } else if (impId === 'fishing_boats') {
    mb.addBox(cx, y0 + 0.06, cz, 0.13, 0.07, 0.30, [0.58, 0.39, 0.21]);
    mb.addBox(cx, y0 + 0.20, cz, 0.20, 0.16, 0.02, [0.97, 0.96, 0.92]);
  } else if (impId === 'camp') {
    mb.addCone(cx - 0.12, y0, cz, 0.16, 0.24, 5, [0.85, 0.74, 0.56]);
    mb.addCone(cx + 0.16, y0, cz + 0.10, 0.14, 0.20, 5, [0.78, 0.66, 0.46]);
  }
}

function addResourceProp(mb, cx, cz, y0, resId) {
  const r = RESOURCES[resId];
  if (!r) return;
  const px = cx - 0.12, pz = cz - 0.08;
  mb.addShadowDisc(px, y0, pz, 0.36, 8, 0.28);

  if (resId === 'gems') {
    // 璀璨紫晶矿簇
    mb.addCone(px, y0, pz, 0.13, 0.40, 5, [0.72, 0.24, 0.96]);
    mb.addCone(px + 0.15, y0, pz + 0.08, 0.10, 0.30, 5, [0.94, 0.42, 0.98]);
    mb.addCone(px - 0.13, y0, pz + 0.10, 0.09, 0.26, 5, [0.32, 0.84, 0.98]);
  } else if (resId === 'silk') {
    // 丝绸织亭与紫金彩缎
    mb.addBox(px, y0 + 0.14, pz, 0.32, 0.22, 0.28, [0.88, 0.82, 0.72]);
    mb.addPyramid(px, y0 + 0.25, pz, 0.22, 0.16, [0.64, 0.20, 0.84]);
    mb.addBox(px + 0.22, y0 + 0.09, pz + 0.10, 0.14, 0.12, 0.14, [0.96, 0.78, 0.24]);
  } else if (resId === 'wine') {
    // 葡萄架与酒桶
    for (let i = -1; i <= 1; i++) {
      mb.addBox(px, y0 + 0.11, pz + i * 0.16, 0.42, 0.14, 0.06, [0.24, 0.56, 0.22], 0, 0, 0, MAT_LAND);
      mb.addSphere(px + i * 0.10, y0 + 0.16, pz + i * 0.16, 0.05, 4, 5, [0.54, 0.12, 0.44]);
    }
  } else if (resId === 'marble') {
    // 洁白大理石巨块与古典立柱
    mb.addBox(px - 0.08, y0 + 0.11, pz, 0.28, 0.20, 0.22, [0.95, 0.95, 0.93]);
    mb.addCylinder(px + 0.16, y0, pz + 0.06, 0.065, 0.06, 0.36, 8, [0.97, 0.96, 0.92]);
    mb.addBox(px + 0.16, y0 + 0.37, pz + 0.06, 0.16, 0.05, 0.16, [0.94, 0.92, 0.88]);
  } else if (resId === 'ivory') {
    // 大象象群剪影
    for (const [ox, oz] of [[-0.12, 0], [0.16, 0.12]]) {
      mb.addBox(px + ox, y0 + 0.15, pz + oz, 0.16, 0.14, 0.24, [0.58, 0.57, 0.55]);
      mb.addBox(px + ox, y0 + 0.14, pz + oz + 0.14, 0.06, 0.12, 0.06, [0.96, 0.94, 0.86], 0, 0.4);
    }
  } else if (resId === 'spices' || resId === 'cotton') {
    const bud = resId === 'cotton' ? [0.97, 0.97, 0.96] : [0.90, 0.24, 0.18];
    for (const [ox, oz] of [[-0.16, -0.10], [0.14, -0.12], [0, 0.12], [-0.18, 0.14], [0.18, 0.10]]) {
      mb.addSphere(px + ox, y0 + 0.10, pz + oz, 0.09, 4, 5, [0.22, 0.58, 0.24], MAT_LAND);
      mb.addSphere(px + ox, y0 + 0.18, pz + oz, 0.055, 4, 5, bud);
    }
  } else if (resId === 'horses') {
    // 奔跑野马群
    for (const [ox, oz, col] of [[-0.14, -0.06, [0.52, 0.30, 0.15]], [0.16, 0.10, [0.90, 0.88, 0.84]]]) {
      mb.addBox(px + ox, y0 + 0.16, pz + oz, 0.10, 0.10, 0.24, col);
      mb.addBox(px + ox, y0 + 0.24, pz + oz + 0.12, 0.06, 0.12, 0.08, col, 0, 0.35);
      mb.addBox(px + ox - 0.04, y0 + 0.06, pz + oz + 0.08, 0.03, 0.12, 0.03, tint(col, 0.8));
      mb.addBox(px + ox + 0.04, y0 + 0.06, pz + oz - 0.08, 0.03, 0.12, 0.03, tint(col, 0.8));
    }
  } else if (resId === 'iron' || resId === 'coal' || resId === 'niter' || resId === 'copper' || resId === 'stone') {
    const rock = resId === 'coal' ? [0.18, 0.19, 0.21] : resId === 'stone' ? [0.72, 0.72, 0.70] : [0.42, 0.44, 0.48];
    const vein = resId === 'iron' ? [0.84, 0.42, 0.24] : resId === 'niter' ? [0.96, 0.86, 0.32] : resId === 'copper' ? [0.86, 0.54, 0.28] : [0.30, 0.32, 0.36];
    mb.addCone(px, y0, pz, 0.26, 0.30, 6, rock, MAT_ROCK);
    mb.addCone(px + 0.18, y0, pz + 0.10, 0.18, 0.22, 5, tint(rock, 0.9), MAT_ROCK);
    mb.addBox(px - 0.04, y0 + 0.18, pz + 0.10, 0.14, 0.12, 0.14, vein, 0.5);
  } else if (resId === 'oil') {
    mb.addCylinder(px, y0, pz, 0.32, 0.30, 0.03, 10, [0.10, 0.11, 0.14]);
    mb.addPyramid(px, y0 + 0.03, pz, 0.12, 0.42, [0.35, 0.37, 0.40]);
  } else if (resId === 'wheat') {
    for (const [ox, oz] of [[-0.18, -0.10], [0.12, -0.12], [-0.04, 0.12], [0.20, 0.10]]) {
      mb.addCylinder(px + ox, y0, pz + oz, 0.09, 0.11, 0.22, 6, [0.95, 0.79, 0.24], 0, 0, 0, MAT_LAND);
    }
  } else if (resId === 'cattle' || resId === 'sheep' || resId === 'deer') {
    const col = resId === 'sheep' ? [0.95, 0.94, 0.90] : resId === 'deer' ? [0.64, 0.44, 0.24] : [0.46, 0.30, 0.18];
    for (const [ox, oz] of [[-0.16, -0.04], [0.14, 0.08], [0.02, -0.18]]) {
      mb.addBox(px + ox, y0 + 0.11, pz + oz, 0.12, 0.10, 0.18, col);
      mb.addSphere(px + ox, y0 + 0.15, pz + oz + 0.10, 0.055, 4, 5, tint(col, 0.85));
    }
  } else if (resId === 'fish') {
    mb.addCylinder(px, y0 + 0.02, pz, 0.32, 0.30, 0.02, 10, [0.55, 0.92, 1.0]);
    mb.addBox(px - 0.08, y0 + 0.12, pz, 0.06, 0.08, 0.22, [0.85, 0.94, 1.0], 0.4, 0.3);
    mb.addBox(px + 0.12, y0 + 0.10, pz + 0.08, 0.05, 0.07, 0.18, [0.76, 0.90, 0.98], -0.5, 0.2);
  } else if (resId === 'bananas') {
    for (const [ox, oz] of [[-0.14, 0], [0.14, 0.10]]) {
      mb.addCylinder(px + ox, y0, pz + oz, 0.04, 0.03, 0.30, 5, [0.44, 0.32, 0.16], 0, 0, 0, MAT_LAND);
      mb.addCone(px + ox, y0 + 0.28, pz + oz, 0.18, 0.09, 6, [0.22, 0.66, 0.24], MAT_LAND);
      mb.addSphere(px + ox + 0.04, y0 + 0.23, pz + oz, 0.06, 4, 5, [0.98, 0.86, 0.18]);
    }
  } else {
    mb.addSphere(px, y0 + 0.12, pz, 0.14, 5, 6, [0.94, 0.80, 0.28]);
  }
}

function buildWorldGeometry(state) {
  const landMb = new MeshBuilder(MAT_CRAFT);
  const waterMb = new MeshBuilder(MAT_WATER);
  const playerCiv = state.civs[0];
  if (!playerCiv) return { landVerts: new Float32Array(0), waterVerts: new Float32Array(0) };

  const cornersCache = new Map();
  const getCorners = (cx, cz, rad) => {
    const k = `${cx.toFixed(2)},${cz.toFixed(2)},${rad}`;
    if (!cornersCache.has(k)) cornersCache.set(k, getHexCorners(cx, cz, rad));
    return cornersCache.get(k);
  };

  for (const tile of state.tiles) {
    const idx = tile.row * state.mapWidth + tile.col;
    const vis = playerCiv.explored[idx];
    const { x: cx, z: cz } = hexToWorld3D(tile.col, tile.row);

    // 未探索：文明6经典温暖古羊皮纸航海地图！(MAT_PARCHMENT)
    if (vis === 0) {
      const parch = ((tile.col + tile.row) & 1) ? [0.83, 0.75, 0.59] : [0.85, 0.77, 0.61];
      landMb.addBeveledHex(cx, cz, HEX_RADIUS_3D * 0.996, -0.35, 0.02, parch, [0.64, 0.56, 0.42], MAT_PARCHMENT, 0.03);
      continue;
    }

    const fogDim = vis === 1 ? 0.88 : 1.0;
    const fogOff = vis === 1 ? 10 : 0;
    const isWater = tile.terrain === 'ocean' || tile.terrain === 'coast';
    const yTop = tileTopY(tile);

    let baseRgb = TERRAIN_RGB[tile.terrain] || [0.35, 0.55, 0.35];
    if (tile.feature === 'floodplains') baseRgb = [0.58, 0.73, 0.32];
    else if (tile.feature === 'oasis') baseRgb = [0.86, 0.74, 0.48];
    else if (tile.feature === 'marsh') baseRgb = [0.34, 0.52, 0.36];

    const jitter = 0.95 + hash2(tile.col, tile.row, 99) * 0.10;
    let topCol = tint(baseRgb, jitter * fogDim);
    if (tile.ownerCivId !== null && !isWater) {
      const cRgb = hexToRgb(CIVILIZATIONS[state.civs[tile.ownerCivId].civKey].color);
      topCol = mixRgb(topCol, tint(cRgb, fogDim), 0.12);
    }

    const matId = (isWater ? MAT_WATER : (tile.terrain === 'desert' ? MAT_DESERT : (tile.elevation === 'mountain' ? MAT_ROCK : MAT_LAND))) + fogOff;
    const sideCol = isWater ? tint(baseRgb, 0.7 * fogDim) : tint([0.52, 0.44, 0.34], fogDim);
    const sideMat = (isWater ? MAT_WATER : MAT_ROCK) + fogOff;

    if (isWater) {
      waterMb.addBeveledHex(cx, cz, HEX_RADIUS_3D * 1.002, -0.45, yTop, topCol, sideCol, MAT_WATER + fogOff, 0, MAT_WATER + fogOff);
    } else {
      landMb.addBeveledHex(cx, cz, HEX_RADIUS_3D * 0.996, -0.45, yTop, topCol, sideCol, matId, 0.065, sideMat);

      // 与浅海相邻的陆地边缘自动生成温暖金色沙滩带！
      const corners = getCorners(cx, cz, HEX_RADIUS_3D * 0.97);
      const nbs = getNeighbors(tile.col, tile.row, state.mapWidth, state.mapHeight);
      for (const n of nbs) {
        const nt = state.getTile(n.col, n.row);
        if (nt && (nt.terrain === 'coast' || nt.terrain === 'ocean')) {
          const c1 = corners[n.dir], c2 = corners[(n.dir + 1) % 6];
          landMb.addStrip(c1.x, c1.y, c2.x, c2.y, -0.11, 0.10, 0.055, tint([0.92, 0.83, 0.60], fogDim), MAT_DESERT + fogOff);
        }
      }
    }

    // 柔和圆润丘陵
    if (tile.elevation === 'hills' && !tile.district && !tile.wonder && !state.getCityAt(tile.col, tile.row)) {
      landMb.addCone(cx - 0.18, yTop - 0.02, cz + 0.08, 0.48, 0.24, 7, tint(topCol, 1.04), matId);
      landMb.addCone(cx + 0.22, yTop - 0.02, cz - 0.12, 0.40, 0.20, 7, tint(topCol, 0.97), matId);
    }

    // 3D 雪顶山脉 / 自然奇观
    if (tile.elevation === 'mountain') {
      addMountainRange(landMb, cx, cz, yTop - 0.02, tile.col, tile.row, Boolean(tile.naturalWonder), tile.naturalWonder);
    } else if (tile.naturalWonder === 'reef') {
      landMb.addSphere(cx - 0.18, yTop + 0.08, cz, 0.19, 5, 7, tint([0.18, 0.88, 0.84], fogDim), MAT_CRAFT);
      landMb.addSphere(cx + 0.20, yTop + 0.06, cz + 0.12, 0.16, 5, 7, tint([0.98, 0.48, 0.54], fogDim), MAT_CRAFT);
    }

    // 绿洲 / 森林 / 雨林
    if (tile.feature === 'oasis') {
      addOasis(landMb, waterMb, cx, cz, yTop, fogDim);
    } else if ((tile.feature === 'woods' || tile.feature === 'rainforest') && !tile.district && !tile.wonder && !state.getCityAt(tile.col, tile.row)) {
      addLushForest(landMb, cx, cz, yTop, tile.col, tile.row, tile.feature === 'rainforest', tile.terrain === 'tundra', fogDim);
    }

    // 3D 动态水波河流边
    if (tile.hasRiver) {
      const corners = getCorners(cx, cz, HEX_RADIUS_3D * 0.99);
      for (let dir = 0; dir < 6; dir++) {
        if (!tile.rivers[dir]) continue;
        const c1 = corners[dir], c2 = corners[(dir + 1) % 6];
        waterMb.addStrip(c1.x, c1.y, c2.x, c2.y, yTop + 0.014, 0.078, 0.024, tint([0.16, 0.68, 0.92], fogDim), MAT_WATER + fogOff);
      }
    }

    // 3D 外沿国界彩带
    if (tile.ownerCivId !== null || tile.ownerCsId !== null) {
      const isCs = tile.ownerCsId !== null && tile.ownerCivId === null;
      const bHex = isCs
        ? (state.cityStates.find((c) => c.id === tile.ownerCsId)?.color || '#ffffff')
        : CIVILIZATIONS[state.civs[tile.ownerCivId].civKey].color;
      const bRgb = tint(hexToRgb(bHex), fogDim);
      const corners = getCorners(cx, cz, HEX_RADIUS_3D * 0.945);
      const nbs = getNeighbors(tile.col, tile.row, state.mapWidth, state.mapHeight);
      const nbMap = new Map(nbs.map((n) => [n.dir, state.getTile(n.col, n.row)]));
      for (let dir = 0; dir < 6; dir++) {
        const nt = nbMap.get(dir);
        const same = isCs ? (nt && nt.ownerCsId === tile.ownerCsId) : (nt && nt.ownerCivId === tile.ownerCivId);
        if (!same) {
          const c1 = corners[dir], c2 = corners[(dir + 1) % 6];
          landMb.addStrip(c1.x, c1.y, c2.x, c2.y, yTop + 0.020, 0.044, 0.042, bRgb, MAT_CRAFT);
        }
      }
    }

    // 道路
    if (tile.road) {
      for (const n of getNeighbors(tile.col, tile.row, state.mapWidth, state.mapHeight)) {
        const nt = state.getTile(n.col, n.row);
        if (nt && nt.road) {
          const np = hexToWorld3D(nt.col, nt.row);
          landMb.addStrip(cx, cz, (cx + np.x) * 0.5, (cz + np.z) * 0.5, yTop + 0.010, 0.062, 0.012, tint([0.72, 0.61, 0.42], fogDim), MAT_LAND);
        }
      }
    }

    // 城市 / 城邦 / 奇观 / 专业区域 / 改良 / 资源 / 部落 / 蛮族营地
    const cityHere = state.getCityAt(tile.col, tile.row);
    const csHere = state.getCityStateAt(tile.col, tile.row);
    if (cityHere) {
      const def = CIVILIZATIONS[state.civs[cityHere.civId].civKey];
      addGrandCity(landMb, cx, cz, yTop, cityHere, tint(hexToRgb(def.color), fogDim), tint(hexToRgb(def.secondaryColor), fogDim));
    } else if (csHere) {
      addGrandCity(landMb, cx, cz, yTop, { isCapital: false, pop: 3, wallHp: 100, buildings: [] }, tint(hexToRgb(csHere.color), fogDim), [0.95, 0.85, 0.45]);
    } else if (tile.wonder) {
      addWonderMesh(landMb, cx, cz, yTop, tile.wonder);
    } else if (tile.district) {
      const dCiv = tile.ownerCivId !== null ? hexToRgb(CIVILIZATIONS[state.civs[tile.ownerCivId].civKey].color) : [0.5, 0.6, 0.8];
      addDistrictMesh(landMb, cx, cz, yTop, tile.district, tint(dCiv, fogDim));
    } else if (tile.improvement) {
      addImprovementMesh(landMb, cx, cz, yTop, tile.improvement);
    }

    if (tile.resource && isResourceVisible(state, 0, tile.resource) && !cityHere && !tile.district && !tile.wonder) {
      addResourceProp(landMb, cx, cz, yTop, tile.resource);
    }

    if (tile.goodyHut) {
      // 醒目 3D 部落村庄（三座茅屋 + 温暖篝火 + 高耸绿松石金图腾旗）
      landMb.addShadowDisc(cx, yTop, cz, 0.64, 10, 0.30);
      for (const [ox, oz, sc] of [[-0.22, -0.14, 1.05], [0.22, -0.12, 0.92], [-0.04, 0.24, 0.95]]) {
        landMb.addCylinder(cx + ox, yTop, cz + oz, 0.14 * sc, 0.13 * sc, 0.13 * sc, 7, tint([0.84, 0.68, 0.42], fogDim));
        landMb.addCone(cx + ox, yTop + 0.13 * sc, cz + oz, 0.20 * sc, 0.22 * sc, 7, tint([0.94, 0.76, 0.34], fogDim));
      }
      // 中心篝火与高耸部落图腾柱
      landMb.addSphere(cx, yTop + 0.08, cz, 0.095, 5, 6, [1.0, 0.58, 0.14]);
      landMb.addCylinder(cx + 0.26, yTop, cz + 0.20, 0.025, 0.02, 0.58, 6, [0.54, 0.34, 0.16]);
      landMb.addBox(cx + 0.36, yTop + 0.48, cz + 0.20, 0.20, 0.14, 0.03, [0.14, 0.80, 0.76]);
    }

    if (tile.barbCamp) {
      // 醒目 3D 蛮族哨所（尖木栅栏 + 瞭望塔 + 猩红战旗）
      landMb.addShadowDisc(cx, yTop, cz, 0.68, 10, 0.28);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        landMb.addCylinder(cx + Math.cos(a) * 0.50, yTop, cz + Math.sin(a) * 0.50, 0.04, 0.015, 0.32, 5, [0.36, 0.21, 0.12]);
      }
      landMb.addCone(cx - 0.10, yTop, cz + 0.06, 0.26, 0.38, 6, [0.80, 0.14, 0.14]);
      landMb.addBox(cx + 0.18, yTop + 0.26, cz - 0.14, 0.18, 0.50, 0.18, [0.42, 0.26, 0.14]);
      landMb.addBox(cx + 0.18, yTop + 0.56, cz - 0.14, 0.24, 0.08, 0.24, [0.28, 0.18, 0.10]);
      landMb.addCylinder(cx + 0.18, yTop + 0.58, cz - 0.14, 0.018, 0.015, 0.32, 5, [0.25, 0.20, 0.16]);
      landMb.addBox(cx + 0.28, yTop + 0.80, cz - 0.14, 0.20, 0.13, 0.025, [0.92, 0.16, 0.16]);
    }
  }

  return {
    landVerts: landMb.toFloat32Array(),
    waterVerts: waterMb.toFloat32Array(),
  };
}

exports.HEX_RADIUS_3D = HEX_RADIUS_3D;
exports.tileTopY = tileTopY;
exports.hexToWorld3D = hexToWorld3D;
exports.buildWorldGeometry = buildWorldGeometry;

  };

  __modules['ui/portraits.js'] = function (__require, exports, module) {
// 《文明6》6大领袖精致手绘风格矢量肖像徽章 + 原版风格历史序言

const LEADER_LORE = {
  china: {
    quote: '“普天之下，莫非王土。愿你如始皇帝一般，筑起万世不朽之基业。”',
    dawn: '秦始皇陛下，在黄河与长江奔涌的沃土之上，无数先民正翘首以盼您的号令。以巧夺天工的建造者铸就奇观，凭深邃智慧触发尤里卡与鼓舞，让华夏文明的光辉照耀千秋万代。',
    uniqueSummary: '特色单位：虎蹲炮 · 奇观加速 · 尤里卡 50%',
  },
  rome: {
    quote: '“条条大路通罗马。以秩序与铁血，将文明的疆界推向世界尽头。”',
    dawn: '英明的图拉真大帝，罗马的鹰旗已然升起。您所建立的每一座城池都将自带纪念碑与通衢大道；率领无畏的罗马军团开疆拓土，兴建宏伟浴场，重现帝国的黄金时代。',
    uniqueSummary: '特色单位：罗马军团 · 特色区域：浴场 · 建城送纪念碑',
  },
  japan: {
    quote: '“疾如风，徐如林，侵掠如火，不动如山。”',
    dawn: '北条时宗殿下，海风正吹拂着群岛的樱林。依托明治维新紧凑精妙的区域规划，凝聚神风海岸的武士之魂，即便身处惊涛骇浪，日本亦将屹立于世界之巅。',
    uniqueSummary: '特色单位：日本武士 · 明治维新区域相邻 +1 · 海岸战力 +5',
  },
  germany: {
    quote: '“铁与火将锻造出坚不可摧的自由帝国。”',
    dawn: '神圣罗马帝国皇帝腓特烈一世，巍峨的丘陵与矿脉正等待您的工匠去唤醒。兴建半价高效的商业行会，突破人口限制规划超级工业集群，让帝国的产能震慑四方。',
    uniqueSummary: '特色区域：商业行会 · 额外区域槽 +1 · 额外军事政策槽',
  },
  greece: {
    quote: '“雅典是全希腊的学校，自由与智慧是我们最锋利的矛。”',
    dawn: '伟大的伯里克利，卫城的大理石柱在爱琴海阳光下熠熠生辉。以柏拉图理想国的通配符政策运筹帷幄，在丘陵之上筑起璀璨的剧场与哲学殿堂，用文化与思想征服世界。',
    uniqueSummary: '特色单位：重装步兵 · 特色区域：卫城 · 额外通配符槽',
  },
  egypt: {
    quote: '“尼罗河滋养着大地，而金字塔将向永恒诉说我们的荣耀。”',
    dawn: '尊贵的克娄巴特拉女王，尼罗河的洪泛平原正散发着丰饶的气息。沿河筑起傲视古今的宏伟奇观，派遣贵族战车射手与四方商队，让埃及成为地中海最璀璨的明珠。',
    uniqueSummary: '特色单位：贵族战车射手 · 沿河建造 +15% · 商路 +4 金币',
  },
};

function getLeaderPortraitSVG(civKey, size = 64) {
  const s = size;
  const portraits = {
    china: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_cn" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#357a54"/><stop offset="100%" stop-color="#0e291d"/></radialGradient>
          <linearGradient id="g_cn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f7df8b"/><stop offset="100%" stop-color="#b5862e"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_cn)" stroke="url(#g_cn)" stroke-width="3.5"/>
        <!-- 龙袍双肩 -->
        <path d="M16 92 C20 68 32 62 50 62 C68 62 80 68 84 92 Z" fill="#1b4d33"/>
        <path d="M36 63 L50 86 L64 63" fill="none" stroke="url(#g_cn)" stroke-width="4"/>
        <path d="M26 78 Q50 70 74 78" fill="none" stroke="#e5c158" stroke-width="2" opacity="0.7"/>
        <!-- 脸庞与胡须 -->
        <ellipse cx="50" cy="46" rx="14" ry="17" fill="#e6be98"/>
        <path d="M40 53 Q50 62 60 53 Q56 67 50 71 Q44 67 40 53 Z" fill="#1e1b18"/>
        <path d="M42 44 Q46 42 48 44 M52 44 Q54 42 58 44" stroke="#221d1a" stroke-width="2" fill="none"/>
        <!-- 始皇帝冕旒玉冠 -->
        <rect x="33" y="25" width="34" height="10" rx="2" fill="#1f1b18" stroke="url(#g_cn)" stroke-width="1.5"/>
        <rect x="20" y="19" width="60" height="6" rx="2" fill="#161412" stroke="url(#g_cn)" stroke-width="1.8"/>
        <g stroke="#f7df8b" stroke-width="1.4" opacity="0.9">
          <line x1="28" y1="25" x2="28" y2="39"/><line x1="36" y1="25" x2="36" y2="40"/>
          <line x1="44" y1="25" x2="44" y2="41"/><line x1="56" y1="25" x2="56" y2="41"/>
          <line x1="64" y1="25" x2="64" y2="40"/><line x1="72" y1="25" x2="72" y2="39"/>
        </g>
        <circle cx="50" cy="29" r="3" fill="#f7df8b"/>
      </svg>`,
    rome: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_rm" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#7c338d"/><stop offset="100%" stop-color="#270c33"/></radialGradient>
          <linearGradient id="g_rm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fae08c"/><stop offset="100%" stop-color="#b88428"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_rm)" stroke="url(#g_rm)" stroke-width="3.5"/>
        <!-- 罗马铠甲与紫红披风 -->
        <path d="M16 92 C20 68 34 62 50 62 C66 62 80 68 84 92 Z" fill="#c8cfd6"/>
        <path d="M16 92 C22 70 30 62 46 62 L32 92 Z" fill="#8f1d2c"/>
        <circle cx="34" cy="70" r="5" fill="url(#g_rm)"/>
        <path d="M36 68 Q50 74 64 68" stroke="url(#g_rm)" stroke-width="3" fill="none"/>
        <!-- 图拉真刚毅面庞 -->
        <ellipse cx="50" cy="45" rx="14" ry="17" fill="#e5b892"/>
        <path d="M36 39 C36 27 64 27 64 39 C61 32 39 32 36 39 Z" fill="#463529"/>
        <path d="M42 44 L48 44 M52 44 L58 44" stroke="#2d221c" stroke-width="2.2"/>
        <path d="M45 53 Q50 55 55 53" stroke="#996449" stroke-width="1.8" fill="none"/>
        <!-- 金色月桂皇冠 -->
        <path d="M31 37 Q34 23 50 22 Q66 23 69 37" fill="none" stroke="url(#g_rm)" stroke-width="4.2" stroke-dasharray="5 2"/>
        <circle cx="50" cy="22" r="3.5" fill="#fae08c"/>
      </svg>`,
    japan: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_jp" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#c93636"/><stop offset="100%" stop-color="#2c1015"/></radialGradient>
          <linearGradient id="g_jp" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f9e396"/><stop offset="100%" stop-color="#b8892c"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_jp)" stroke="url(#g_jp)" stroke-width="3.5"/>
        <circle cx="50" cy="42" r="24" fill="#f7eedc" opacity="0.18"/>
        <!-- 武士大铠 -->
        <path d="M16 92 C20 67 34 62 50 62 C66 62 80 67 84 92 Z" fill="#1e242d"/>
        <path d="M24 72 H76 M22 80 H78 M20 88 H80" stroke="#9e2a2b" stroke-width="2.5"/>
        <path d="M38 62 L50 75 L62 62" fill="#e8e2d5"/>
        <!-- 面庞 -->
        <ellipse cx="50" cy="48" rx="13" ry="15" fill="#ecc7a4"/>
        <path d="M42 47 L47 48 M53 48 L58 47" stroke="#1c1917" stroke-width="2.2"/>
        <path d="M46 56 Q50 58 54 56" stroke="#1c1917" stroke-width="1.8" fill="none"/>
        <!-- 兜 (Kabuto) 与金色新月立物 -->
        <path d="M31 44 C31 27 69 27 69 44 L74 52 L64 50 L62 41 L38 41 L36 50 L26 52 Z" fill="#1a1d24" stroke="url(#g_jp)" stroke-width="1.6"/>
        <path d="M50 32 C34 30 25 20 26 12 C33 20 42 25 50 25 C58 25 67 20 74 12 C75 20 66 30 50 32 Z" fill="url(#g_jp)"/>
      </svg>`,
    germany: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_de" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#4e5d6c"/><stop offset="100%" stop-color="#181e26"/></radialGradient>
          <linearGradient id="g_de" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f9df86"/><stop offset="100%" stop-color="#b48126"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_de)" stroke="url(#g_de)" stroke-width="3.5"/>
        <!-- 锁子甲与皇室金黑战袍 -->
        <path d="M16 92 C20 67 34 61 50 61 C66 61 80 67 84 92 Z" fill="#a8b2bc"/>
        <path d="M34 62 L50 92 L66 62 Z" fill="#d9a72e"/>
        <path d="M46 66 L54 66 L50 84 Z" fill="#1d2229"/>
        <!-- 红胡子腓特烈面庞与标志性火红浓须 -->
        <ellipse cx="50" cy="45" rx="14" ry="16" fill="#ecc09c"/>
        <path d="M36 47 C36 66 44 74 50 76 C56 74 64 66 64 47 C58 53 42 53 36 47 Z" fill="#b4431e"/>
        <path d="M42 43 L48 44 M52 44 L58 43" stroke="#5c210e" stroke-width="2.2"/>
        <!-- 神圣罗马八角皇冠 -->
        <path d="M32 34 L34 20 L42 25 L50 17 L58 25 L66 20 L68 34 Z" fill="url(#g_de)" stroke="#7a5414" stroke-width="1.4"/>
        <rect x="48.5" y="10" width="3" height="9" fill="#fae08c"/><rect x="45.5" y="13" width="9" height="2.8" fill="#fae08c"/>
      </svg>`,
    greece: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_gr" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#2e82bd"/><stop offset="100%" stop-color="#0d2a47"/></radialGradient>
          <linearGradient id="g_gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f7e29a"/><stop offset="100%" stop-color="#b88a32"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_gr)" stroke="url(#g_gr)" stroke-width="3.5"/>
        <!-- 雅典白蓝长袍 -->
        <path d="M16 92 C20 68 34 62 50 62 C66 62 80 68 84 92 Z" fill="#eae5da"/>
        <path d="M26 65 L68 92 L82 92 L38 62 Z" fill="#2d7ab8"/>
        <ellipse cx="50" cy="49" rx="13" ry="15" fill="#e6bc96"/>
        <path d="M38 52 Q50 66 62 52 Q58 67 50 69 Q42 67 38 52 Z" fill="#3a2d25"/>
        <!-- 伯里克利标志性上推科林斯青铜战盔 -->
        <path d="M34 40 C32 23 44 17 50 17 C56 17 68 23 66 40 Z" fill="#c99a42" stroke="#7d5818" stroke-width="1.5"/>
        <ellipse cx="44" cy="29" rx="3.2" ry="4.5" fill="#1d2c3d"/><ellipse cx="56" cy="29" rx="3.2" ry="4.5" fill="#1d2c3d"/>
        <path d="M39 19 Q50 6 61 19" fill="none" stroke="#f2f4f7" stroke-width="5" stroke-linecap="round"/>
      </svg>`,
    egypt: `
      <svg viewBox="0 0 100 100" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="bg_eg" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#b88824"/><stop offset="100%" stop-color="#2c1e08"/></radialGradient>
          <linearGradient id="g_eg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fce594"/><stop offset="100%" stop-color="#b88424"/></linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#bg_eg)" stroke="url(#g_eg)" stroke-width="3.5"/>
        <!-- 乌赛克黄金蓝宝石宽领 -->
        <path d="M18 92 C22 68 35 63 50 63 C65 63 78 68 82 92 Z" fill="#f3ebd8"/>
        <path d="M28 65 Q50 86 72 65" fill="none" stroke="url(#g_eg)" stroke-width="9"/>
        <path d="M31 67 Q50 83 69 67" fill="none" stroke="#188799" stroke-width="3.5"/>
        <!-- 埃及假发与精致面容 -->
        <path d="M30 40 C30 22 70 22 70 40 L74 68 L62 66 L62 42 L38 42 L38 66 L26 68 Z" fill="#141316"/>
        <ellipse cx="50" cy="47" rx="13" ry="15" fill="#dca97e"/>
        <path d="M40 45 L47 46 M53 46 L60 45" stroke="#111" stroke-width="2.2"/>
        <path d="M46 55 Q50 57 54 55" stroke="#a63c3c" stroke-width="2" fill="none"/>
        <!-- 金色蛇形额冠 (Uraeus) -->
        <rect x="34" y="31" width="32" height="5" rx="2" fill="url(#g_eg)"/>
        <circle cx="50" cy="28" r="4.5" fill="#1898aa" stroke="#fce594" stroke-width="2"/>
      </svg>`,
  };
  return portraits[civKey] || portraits.china;
}

exports.LEADER_LORE = LEADER_LORE;
exports.getLeaderPortraitSVG = getLeaderPortraitSVG;

  };

  __modules['ui/uiManager.js'] = function (__require, exports, module) {
// 《文明6 桌面复刻版 v2》完整 HUD 与交互弹窗控制器
// 支持 Electron 原生 IPC 本地存档 + HTTP 独立窗口备选存档、6时代科技/市政树、城邦宗主国、伟人招募、万神殿与航天项目

const { CIVILIZATIONS, CIV_LIST } = __require('data/civilizations.js');
const { ERAS, TECHS, TECH_LIST } = __require('data/techs.js');
const { CIVICS, CIVIC_LIST } = __require('data/civics.js');
const { GOVERNMENTS, GOV_LIST, POLICIES, POLICY_LIST } = __require('data/policies.js');
const { TERRAINS, FEATURES, NATURAL_WONDERS, RESOURCES, IMPROVEMENTS, DISTRICTS, BUILDINGS, WONDERS, UNITS, PROMOTIONS } = __require('data/entities.js');
const { PANTHEONS, GREAT_PEOPLE_POOL, SPACE_PROJECTS } = __require('data/worldSystems.js');
const { getTileYields, computeCityStats, calcDistrictAdjacency, isResourceVisible } = __require('engine/rules.js');
const { DIFFICULTIES, MAP_SIZES, GAME_SPEEDS, MAP_TYPES } = __require('engine/gameState.js');
const { getLeaderPortraitSVG, LEADER_LORE } = __require('ui/portraits.js');
const { sound } = __require('core/audio.js');
const { hexDistance } = __require('core/hex.js');
const { UNIT_CLASS_LABEL } = __require('renderer/glRenderer3D.js');

// 统一本地存档适配器：
// 1. 独立窗口模式 (http://127.0.0.1) -> 直接读写文件夹内 saves/*.json
// 2. 直接双击模式 (file://) -> 自动读写浏览器本地存储，并支持一键导出/导入 .json 存档文件
const LS_PREFIX = 'civ6_portable_save::';
function _sanitizeId(name) {
  return String(name || '').trim().replace(/[^a-zA-Z0-9_\-\u4e00-\u9fff]+/g, '_').slice(0, 64) || `save_${Date.now()}`;
}

const DesktopStorage = {
  isHttpServer: () => window.location.protocol === 'http:' || window.location.protocol === 'https:',
  modeLabel() {
    return this.isHttpServer() ? '本地 saves/ 文件夹直存' : '免安装直玩模式 (本地缓存 + JSON 导入导出)';
  },
  async listSaves() {
    if (this.isHttpServer()) {
      try {
        const res = await fetch('/api/saves');
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    const saves = [];
    try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(LS_PREFIX)) continue;
      try {
        const raw = localStorage.getItem(k);
        const parsed = JSON.parse(raw);
        const meta = parsed.meta || {};
        saves.push({
          id: k.slice(LS_PREFIX.length),
          name: meta.name || k.slice(LS_PREFIX.length),
          civName: meta.civName || '未知文明',
          leaderName: meta.leaderName || '',
          turn: meta.turn || 1,
          year: meta.year || '',
          difficulty: meta.difficulty || '王子',
          savedAt: meta.savedAt || '',
          sizeKB: Math.round((raw.length / 1024) * 10) / 10,
        });
      } catch (_) {}
    }
    } catch (_) {}
    saves.sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
    return { saves };
  },
  async loadSave(id) {
    if (this.isHttpServer()) {
      try {
        const res = await fetch(`/api/saves/${encodeURIComponent(id)}`);
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    const raw = localStorage.getItem(LS_PREFIX + _sanitizeId(id));
    if (!raw) return { error: '存档不存在' };
    return JSON.parse(raw);
  },
  async writeSave(payload) {
    const id = _sanitizeId(payload?.name);
    if (this.isHttpServer()) {
      try {
        const res = await fetch('/api/saves', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    try { localStorage.setItem(LS_PREFIX + id, JSON.stringify(payload)); } catch (_) {}
    return { ok: true, id, path: `${id} (本地存档)` };
  },
  async deleteSave(id) {
    if (this.isHttpServer()) {
      try {
        const res = await fetch(`/api/saves/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    try { localStorage.removeItem(LS_PREFIX + _sanitizeId(id)); } catch (_) {}
    return { ok: true };
  },
};

class UIManager {
  constructor(app) {
    this.app = app;
    this.cityTab = 'produce';
    this.setupCfg = {
      playerCivKey: 'china',
      mapType: 'continents',
      mapSize: 'standard',
      gameSpeed: 'standard',
      difficulty: 'prince',
      aiCount: 4,
      cityStateCount: 6,
      noBarbarians: false,
      seedText: '',
    };
    this._bindStaticEvents();
    this._initSetupControls();
  }

  _bindStaticEvents() {
    const byId = (id) => document.getElementById(id);

    // 主菜单 & 创建游戏 & 序幕页按钮
    byId('btn-title-create').onclick = () => this.showCreateGameScreen();
    byId('btn-title-quick').onclick = () => this._launchFromSetup(true);
    byId('btn-title-load').onclick = () => this.openSaveLoadModal();
    byId('btn-title-resume').onclick = () => this.enterInGameHUD();
    byId('btn-setup-back').onclick = () => this.showTitleScreen();
    byId('btn-setup-start').onclick = () => this._launchFromSetup(false);
    byId('btn-dawn-begin').onclick = () => this.enterInGameHUD();

    // 局内左上角启动栏与追踪器
    byId('btn-open-tech').onclick = () => this.openTechTree();
    byId('tracker-tech').onclick = () => this.openTechTree();
    byId('btn-open-civic').onclick = () => this.openCivicTree();
    byId('tracker-civic').onclick = () => this.openCivicTree();
    byId('btn-open-policy').onclick = () => this.openPolicyModal();
    byId('btn-open-cs').onclick = () => this.openCityStatesModal();
    byId('btn-open-gp').onclick = () => this.openGreatPeopleModal();
    byId('btn-open-pantheon').onclick = () => this.openPantheonModal();
    byId('btn-open-victory').onclick = () => this.openVictoryModal();
    byId('btn-open-save').onclick = () => this.openSaveLoadModal();
    byId('btn-open-mainmenu').onclick = () => this.showTitleScreen(true);

    // 顶部音效与全屏
    byId('btn-toggle-mute').onclick = () => {
      const m = sound.toggleMute();
      byId('btn-toggle-mute').textContent = m ? '音效:关' : '音效:开';
      this.toast(m ? '已静音' : '音效已开启');
    };
    byId('btn-toggle-fs').onclick = () => this.app.toggleFullscreen();

    // 左下角小地图滤镜与 3D 视角控制
    byId('btn-toggle-yields').onclick = () => {
      this.app.renderer.showYields = !this.app.renderer.showYields;
      byId('btn-toggle-yields').classList.toggle('active', this.app.renderer.showYields);
    };
    byId('btn-toggle-resources').onclick = () => {
      this.app.renderer.showResources = !this.app.renderer.showResources;
      byId('btn-toggle-resources').classList.toggle('active', this.app.renderer.showResources);
    };
    byId('btn-toggle-grid').onclick = () => {
      this.app.renderer.showGrid = !this.app.renderer.showGrid;
      byId('btn-toggle-grid').classList.toggle('active', this.app.renderer.showGrid);
    };
    byId('btn-lens-settler').onclick = () => {
      this.app.renderer.mapLens = this.app.renderer.mapLens === 'settler' ? 'none' : 'settler';
      this._syncLensButtons();
    };
    byId('btn-lens-empire').onclick = () => {
      this.app.renderer.mapLens = this.app.renderer.mapLens === 'empire' ? 'none' : 'empire';
      this._syncLensButtons();
    };
    byId('btn-cycle-tod').onclick = () => {
      const lbl = this.app.renderer.cycleTimeOfDay();
      byId('btn-cycle-tod').textContent = `☀ ${lbl}`;
      this.toast(`已切换 3D 光照时段：${lbl}`);
    };
    byId('btn-cam-rot-l').onclick = () => this.app.renderer.rotateYaw(-0.48);
    byId('btn-cam-rot-r').onclick = () => this.app.renderer.rotateYaw(0.48);
    byId('btn-cam-reset').onclick = () => this.app.renderer.resetCameraAngles();

    // 单位与城市操作
    byId('btn-zoom-unit').onclick = () => this.app.zoomToSelectedUnit();
    byId('btn-close-modal').onclick = () => this.closeModal();
    byId('modal-backdrop').onclick = (e) => { if (e.target.id === 'modal-backdrop') this.closeModal(); };
    byId('btn-close-city').onclick = () => this.app.closeCityPanel();
    byId('btn-cancel-mode').onclick = () => this.app.cancelSpecialMode();
    byId('action-blocker-btn').onclick = () => this.app.handleActionBlocker();
    byId('btn-cycle-stack').onclick = () => this.app.cycleUnitStack();
    byId('btn-city-citizens').onclick = () => this.app.toggleCitizenMode();
    byId('btn-city-buy-tile').onclick = () => this.app.enterBuyTileMode();
    byId('btn-city-attack').onclick = () => this.app.enterCityAttackMode();

    document.querySelectorAll('.city-tabs .tab-btn').forEach((btn) => {
      btn.onclick = () => {
        this.cityTab = btn.dataset.tab;
        document.querySelectorAll('.city-tabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderCityPanel();
      };
    });
  }

  _syncLensButtons() {
    document.getElementById('btn-lens-settler').classList.toggle('active', this.app.renderer.mapLens === 'settler');
    document.getElementById('btn-lens-empire').classList.toggle('active', this.app.renderer.mapLens === 'empire');
    document.getElementById('btn-toggle-yields').classList.toggle('active', this.app.renderer.showYields);
    document.getElementById('btn-toggle-resources').classList.toggle('active', this.app.renderer.showResources);
    document.getElementById('btn-toggle-grid').classList.toggle('active', this.app.renderer.showGrid);
  }

  // --- 主菜单 / 创建游戏 / 文明序幕 流程控制 ---
  _initSetupControls() {
    const sizeSel = document.getElementById('setup-map-size');
    sizeSel.innerHTML = Object.values(MAP_SIZES).map((m) => `<option value="${m.id}" ${m.id === this.setupCfg.mapSize ? 'selected' : ''}>${m.name}</option>`).join('');
    sizeSel.onchange = () => { this.setupCfg.mapSize = sizeSel.value; this._renderSetupSummary(); };

    const speedSel = document.getElementById('setup-game-speed');
    speedSel.innerHTML = Object.values(GAME_SPEEDS).map((s) => `<option value="${s.id}" ${s.id === this.setupCfg.gameSpeed ? 'selected' : ''}>${s.name}</option>`).join('');
    speedSel.onchange = () => { this.setupCfg.gameSpeed = speedSel.value; this._renderSetupSummary(); };

    const diffSel = document.getElementById('setup-difficulty');
    diffSel.innerHTML = Object.values(DIFFICULTIES).map((d) => `<option value="${d.id}" ${d.id === this.setupCfg.difficulty ? 'selected' : ''}>${d.name}</option>`).join('');
    diffSel.onchange = () => { this.setupCfg.difficulty = diffSel.value; this._renderSetupSummary(); };

    document.getElementById('setup-ai-count').onchange = (e) => { this.setupCfg.aiCount = Number(e.target.value); this._renderSetupSummary(); };
    document.getElementById('setup-cs-count').onchange = (e) => { this.setupCfg.cityStateCount = Number(e.target.value); this._renderSetupSummary(); };
    document.getElementById('setup-no-barbs').onchange = (e) => { this.setupCfg.noBarbarians = e.target.checked; this._renderSetupSummary(); };
    document.getElementById('setup-seed').oninput = (e) => { this.setupCfg.seedText = e.target.value.trim(); };

    this._renderSetupPanels();
  }

  _renderSetupPanels() {
    // 1. 左侧领袖列表
    const lList = document.getElementById('setup-leader-list');
    lList.innerHTML = '';
    for (const c of CIV_LIST) {
      const lore = LEADER_LORE[c.id] || {};
      const item = document.createElement('div');
      item.className = `leader-item ${this.setupCfg.playerCivKey === c.id ? 'selected' : ''}`;
      item.innerHTML = `
        <div style="flex-shrink:0">${getLeaderPortraitSVG(c.id, 46)}</div>
        <div style="min-width:0">
          <div class="leader-item-name">${c.leader} · ${c.name}</div>
          <div class="leader-item-sub">${lore.uniqueSummary || c.abilityName}</div>
        </div>`;
      item.onclick = () => { sound.click(); this.setupCfg.playerCivKey = c.id; this._renderSetupPanels(); };
      lList.appendChild(item);
    }

    // 2. 中栏地图类型卡片
    const mGrid = document.getElementById('setup-map-types');
    mGrid.innerHTML = '';
    for (const mt of Object.values(MAP_TYPES)) {
      const card = document.createElement('div');
      card.className = `map-type-card ${this.setupCfg.mapType === mt.id ? 'selected' : ''}`;
      card.innerHTML = `<div class="map-type-title">${mt.name}</div><div class="map-type-desc">${mt.desc}</div>`;
      card.onclick = () => { sound.click(); this.setupCfg.mapType = mt.id; this._renderSetupPanels(); };
      mGrid.appendChild(card);
    }

    // 3. 右栏羊皮纸领袖档案
    const civ = CIVILIZATIONS[this.setupCfg.playerCivKey];
    const lore = LEADER_LORE[civ.id] || {};
    document.getElementById('setup-dossier').innerHTML = `
      <div class="dossier-portrait-wrap">
        ${getLeaderPortraitSVG(civ.id, 108)}
        <div class="dossier-civ">${civ.name}</div>
        <div class="dossier-leader">领袖：${civ.leader}</div>
        <div class="dossier-quote">${lore.quote || ''}</div>
      </div>
      <div class="dossier-block">
        <div class="dossier-block-title">文明特色能力 · ${civ.abilityName}</div>
        <div class="dossier-block-desc">${civ.abilityDesc}</div>
      </div>
      <div class="dossier-block">
        <div class="dossier-block-title">领袖特色能力 · ${civ.leaderAbilityName}</div>
        <div class="dossier-block-desc">${civ.leaderAbilityDesc}</div>
      </div>
      <div class="dossier-block">
        <div class="dossier-block-title">帝国特色配置</div>
        <div class="dossier-block-desc">${lore.uniqueSummary || ''}</div>
      </div>
    `;
    this._renderSetupSummary();
  }

  _renderSetupSummary() {
    const civ = CIVILIZATIONS[this.setupCfg.playerCivKey];
    const mt = MAP_TYPES[this.setupCfg.mapType];
    const ms = MAP_SIZES[this.setupCfg.mapSize];
    const gs = GAME_SPEEDS[this.setupCfg.gameSpeed];
    const df = DIFFICULTIES[this.setupCfg.difficulty];
    document.getElementById('setup-summary').textContent =
      `已配置：${civ.leader}(${civ.name}) · ${mt.name} · ${ms.name} · ${gs.name} · ${df.name} · ${this.setupCfg.aiCount} AI / ${this.setupCfg.cityStateCount} 城邦${this.setupCfg.noBarbarians ? ' · 无蛮族' : ''}`;
  }

  showTitleScreen(allowResume = false) {
    this.closeModal();
    this.app.renderer.menuOrbitMode = true;
    document.getElementById('title-screen').classList.remove('hidden');
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('dawn-screen').classList.add('hidden');
    document.getElementById('ingame-hud').classList.add('hidden');
    document.getElementById('btn-title-resume').classList.toggle('hidden', !(allowResume || this.app.hasActiveSession));
  }

  showCreateGameScreen() {
    sound.click();
    this._renderSetupPanels();
    document.getElementById('title-screen').classList.add('hidden');
    document.getElementById('setup-screen').classList.remove('hidden');
    document.getElementById('dawn-screen').classList.add('hidden');
    document.getElementById('ingame-hud').classList.add('hidden');
  }

  _launchFromSetup(skipDawn = false) {
    try { sound.foundCity(); } catch (_) {}
    const rawSeed = this.setupCfg.seedText;
    let seed = Date.now();
    if (rawSeed) {
      const n = Number(rawSeed);
      seed = Number.isFinite(n) && n !== 0 ? Math.abs(Math.floor(n)) : Array.from(rawSeed).reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    }
    this.app.startNewGame({
      playerCivKey: this.setupCfg.playerCivKey,
      mapType: this.setupCfg.mapType,
      mapSize: this.setupCfg.mapSize,
      gameSpeed: this.setupCfg.gameSpeed,
      difficulty: this.setupCfg.difficulty,
      aiCount: this.setupCfg.aiCount,
      cityStateCount: this.setupCfg.cityStateCount,
      noBarbarians: this.setupCfg.noBarbarians,
      seed,
    });
    if (skipDawn) {
      this.enterInGameHUD();
    } else {
      const civ = CIVILIZATIONS[this.setupCfg.playerCivKey];
      const lore = LEADER_LORE[civ.id] || {};
      document.getElementById('dawn-portrait').innerHTML = getLeaderPortraitSVG(civ.id, 112);
      document.getElementById('dawn-title').textContent = `${civ.leader} · ${civ.name}`;
      document.getElementById('dawn-text').textContent = lore.dawn || '';
      document.getElementById('title-screen').classList.add('hidden');
      document.getElementById('setup-screen').classList.add('hidden');
      document.getElementById('dawn-screen').classList.remove('hidden');
    }
  }

  enterInGameHUD() {
    this.app.hasActiveSession = true;
    this.app.renderer.menuOrbitMode = false;
    this.app.renderer.resetCameraAngles();
    this.app.renderer.targetDistance = 10.4;
    const focus = this.app.state.units.find((u) => u.civId === 0) || this.app.state.cities.find((c) => c.civId === 0);
    if (focus) this.app.renderer.centerOnHex(focus.col, focus.row);
    document.getElementById('title-screen').classList.add('hidden');
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('dawn-screen').classList.add('hidden');
    document.getElementById('ingame-hud').classList.remove('hidden');
    this.refreshAll();
  }

  openNewGameModal() {
    this.showCreateGameScreen();
  }

  toast(msg) {
    const container = document.getElementById('toast-container');
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 3200);
  }

  openModal(title, htmlOrBuilder) {
    document.getElementById('modal-title').textContent = title;
    const body = document.getElementById('modal-body');
    body.innerHTML = '';
    if (typeof htmlOrBuilder === 'string') body.innerHTML = htmlOrBuilder;
    else htmlOrBuilder(body);
    document.getElementById('modal-backdrop').classList.remove('hidden');
  }

  closeModal() { document.getElementById('modal-backdrop').classList.add('hidden'); }
  isModalOpen() { return !document.getElementById('modal-backdrop').classList.contains('hidden'); }

  refreshAll() {
    const state = this.app.state;
    const civ = state.civs[0];
    if (!civ) return;
    const def = CIVILIZATIONS[civ.civKey];

    this._renderLeaderRibbon(state);
    document.getElementById('top-science').textContent = `+${civ.sciencePerTurn}`;
    document.getElementById('top-culture').textContent = `+${civ.culturePerTurn}`;
    document.getElementById('top-faith').textContent = `${Math.floor(civ.faith)} (+${civ.faithPerTurn})`;
    const gpt = civ.goldPerTurn >= 0 ? `+${civ.goldPerTurn}` : `${civ.goldPerTurn}`;
    document.getElementById('top-gold').textContent = `${Math.floor(civ.gold)} (${gpt})`;
    document.getElementById('res-horses').textContent = civ.strategic.horses || 0;
    document.getElementById('res-iron').textContent = civ.strategic.iron || 0;
    document.getElementById('res-niter').textContent = civ.strategic.niter || 0;
    document.getElementById('res-coal').textContent = civ.strategic.coal || 0;
    document.getElementById('res-oil').textContent = civ.strategic.oil || 0;
    document.getElementById('top-trades').textContent = `${state.getActiveTradeRoutes(0).length}/${state.getTradeRouteCapacity(0)}`;
    document.getElementById('top-era').textContent = state.getPlayerEraName();
    document.getElementById('top-turn').textContent = `第 ${state.turn} 回合`;
    document.getElementById('top-year').textContent = state.getYearString();

    document.getElementById('btn-open-policy').classList.toggle('pulse', Boolean(civ.canChangePoliciesFree));
    document.getElementById('btn-open-pantheon').classList.toggle('pulse', state.canChoosePantheon(0));

    const envBadge = document.getElementById('badge-envoys');
    envBadge.textContent = String(civ.availableEnvoys || 0);
    envBadge.classList.toggle('hidden', !(civ.availableEnvoys > 0));
    document.getElementById('btn-open-cs').classList.toggle('pulse', civ.availableEnvoys > 0);

    const anyGP = ['scientist', 'engineer', 'merchant', 'general'].some((t) => state.canRecruitGreatPerson(0, t));
    document.getElementById('badge-gp').classList.toggle('hidden', !anyGP);
    document.getElementById('btn-open-gp').classList.toggle('pulse', anyGP);

    this._syncLensButtons();

    this._refreshTrackers(civ);
    this._refreshEventFeed(state);
    this._refreshActionBlocker();
    this.renderUnitPanel();
    this.renderCityPanel();
    this._refreshModeBanner();

    if (state.winner && !this.app.winnerShown) {
      this.app.winnerShown = true;
      this.openVictoryBanner(state.winner);
    }
  }

  _renderLeaderRibbon(state) {
    const ribbon = document.getElementById('leader-ribbon');
    if (!ribbon) return;
    ribbon.innerHTML = '';
    for (const c of state.civs) {
      if (!c.alive) continue;
      const isPlayer = c.id === 0;
      const d = isPlayer ? { met: true, atWar: false } : state.getDiplo(0, c.id);
      if (!d.met) continue;
      const def = CIVILIZATIONS[c.civKey];
      const mil = state.units.filter((u) => u.civId === c.id && !u.isCivilian).reduce((a, u) => a + (UNITS[u.type]?.cs || 15), 0);
      const item = document.createElement('div');
      item.className = `ribbon-leader ${isPlayer ? 'is-player' : ''} ${d.atWar ? 'at-war' : ''}`;
      item.title = isPlayer ? `${def.leader}（我方）— 点击查看胜利进度` : `${def.leader}（${def.name}）— 点击打开外交`;
      item.innerHTML = `
        <div class="ribbon-portrait">${getLeaderPortraitSVG(c.civKey, 46)}</div>
        <div class="ribbon-stats">
          <div class="ribbon-name">${def.name}${d.atWar ? ' ⚔' : ''}</div>
          <div class="rs-row"><span style="color:var(--science)">科${Math.round(c.sciencePerTurn)}</span><span style="color:var(--culture)">文${Math.round(c.culturePerTurn)}</span></div>
          <div class="rs-row"><span style="color:#f87171">军${mil}</span><span style="color:var(--gold)">金${Math.floor(c.gold)}</span></div>
        </div>`;
      item.onclick = () => isPlayer ? this.openVictoryModal() : this.openDiplomacyModal();
      ribbon.appendChild(item);
    }
  }

  _refreshTrackers(civ) {
    const state = this.app.state;
    const tech = civ.currentTech ? TECHS[civ.currentTech] : null;
    if (tech) {
      const cost = state.getTechCost(tech.id);
      const prog = civ.techProgress[tech.id] || 0;
      const pct = Math.min(100, Math.round((prog / cost) * 100));
      const turns = Math.max(1, Math.ceil((cost - prog) / Math.max(0.5, civ.sciencePerTurn)));
      document.getElementById('tracker-tech-name').textContent = tech.name;
      document.getElementById('tracker-tech-turns').textContent = `${turns} 回合`;
      document.getElementById('tracker-tech-ring').style.setProperty('--pct', `${pct}%`);
      document.getElementById('tracker-tech-eureka').textContent = civ.eurekas[tech.id] ? '尤里卡已加速' : (tech.eurekaId ? `尤里卡: ${tech.eurekaDesc}` : '');
    } else {
      document.getElementById('tracker-tech-name').textContent = '选择下一项科技';
      document.getElementById('tracker-tech-turns').textContent = '--';
      document.getElementById('tracker-tech-ring').style.setProperty('--pct', '0%');
      document.getElementById('tracker-tech-eureka').textContent = '';
    }
    const civic = civ.currentCivic ? CIVICS[civ.currentCivic] : null;
    if (civic) {
      const cost = state.getCivicCost(civic.id);
      const prog = civ.civicProgress[civic.id] || 0;
      const pct = Math.min(100, Math.round((prog / cost) * 100));
      const turns = Math.max(1, Math.ceil((cost - prog) / Math.max(0.5, civ.culturePerTurn)));
      document.getElementById('tracker-civic-name').textContent = civic.name;
      document.getElementById('tracker-civic-turns').textContent = `${turns} 回合`;
      document.getElementById('tracker-civic-ring').style.setProperty('--pct', `${pct}%`);
      document.getElementById('tracker-civic-insp').textContent = civ.inspirations[civic.id] ? '鼓舞已加速' : (civic.inspId ? `鼓舞: ${civic.inspDesc}` : '');
    } else {
      document.getElementById('tracker-civic-name').textContent = '选择下一项市政';
      document.getElementById('tracker-civic-turns').textContent = '--';
      document.getElementById('tracker-civic-ring').style.setProperty('--pct', '0%');
      document.getElementById('tracker-civic-insp').textContent = '';
    }
  }

  _refreshEventFeed(state) {
    const feed = document.getElementById('event-feed');
    feed.innerHTML = '';
    for (const ev of state.events.slice(0, 5)) {
      const div = document.createElement('div');
      div.className = `event-item ${ev.kind}`;
      div.textContent = `[T${ev.turn}] ${ev.text}`;
      feed.appendChild(div);
    }
  }

  _refreshActionBlocker() {
    const btn = document.getElementById('action-blocker-btn');
    const b = this.app.getNextBlocker();
    btn.classList.remove('ready', 'warning');
    if (b.type === 'end_turn') {
      btn.classList.add('ready');
      document.getElementById('ab-icon').textContent = '▶';
      document.getElementById('ab-label').textContent = '下一回合';
    } else {
      btn.classList.add('warning');
      document.getElementById('ab-icon').textContent = b.icon;
      document.getElementById('ab-label').textContent = b.label;
    }
  }

  _refreshModeBanner() {
    const banner = document.getElementById('mode-banner');
    const ui = this.app.uiState;
    if (ui.mode === 'normal') { banner.classList.add('hidden'); return; }
    banner.classList.remove('hidden');
    const map = {
      place_item: `📍 点击地图绿色高亮地块放置【${ui.pendingPlacement?.name}】（数字为实时相邻加成）`,
      buy_tile: '💰 点击地图黄色高亮地块购入领土',
      manage_citizens: '👥 点击地图市民圆标锁定/解锁市民工作地块',
      city_attack: '🎯 点击 2 格内红色高亮敌方单位进行城防射击',
    };
    document.getElementById('mode-banner-text').textContent = map[ui.mode] || '';
  }

  // --- 单位面板 ---
  renderUnitPanel() {
    const panel = document.getElementById('unit-panel');
    const state = this.app.state;
    const unit = this.app.uiState.selectedUnitId ? state.getUnitById(this.app.uiState.selectedUnitId) : null;
    if (!unit || unit.civId !== 0) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    const def = UNITS[unit.type];
    document.getElementById('up-emblem').textContent = UNIT_CLASS_LABEL[unit.unitClass] || '单位';
    document.getElementById('up-name').textContent = def.name;
    const stStr = unit.returnCityId ? ' · 返回主城中' : unit.moveTarget ? ' · 多回合行军中' : unit.autoExplore ? ' · 自动探索中' : unit.healUntilFull ? ' · 休整至满血' : unit.sleeping ? ' · 警戒休眠' : unit.skippedTurn ? ' · 已跳过本回合' : unit.fortifyTurns > 0 ? ' · 已驻守' : '';
    document.getElementById('up-sub').textContent = unit.isCivilian ? `${UNIT_CLASS_LABEL[unit.unitClass] || '平民'} · ${def.desc.slice(0, 22)}` : `${UNIT_CLASS_LABEL[unit.unitClass] || '军事'} · ${unit.level}级${stStr}`;
    document.getElementById('up-hp').textContent = `${unit.hp}/100`;
    document.getElementById('up-hp-fill').style.width = `${unit.hp}%`;
    document.getElementById('up-mp').textContent = `${unit.mp}/${unit.maxMp}`;
    document.getElementById('up-cs-wrap').classList.toggle('hidden', unit.isCivilian);
    document.getElementById('up-xp-wrap').classList.toggle('hidden', unit.isCivilian);
    document.getElementById('up-rcs-wrap').classList.toggle('hidden', !def.rcs);
    document.getElementById('up-charges-wrap').classList.toggle('hidden', unit.type !== 'builder');
    if (!unit.isCivilian) { document.getElementById('up-cs').textContent = def.cs; document.getElementById('up-xp').textContent = `${unit.xp}/${unit.level * 15}`; }
    if (def.rcs) document.getElementById('up-rcs').textContent = `${def.rcs} (射程${def.range})`;
    if (unit.type === 'builder') document.getElementById('up-charges').textContent = `${unit.charges} 次`;

    const stack = state.getUnitsAt(unit.col, unit.row).filter((u) => u.civId === 0);
    document.getElementById('btn-cycle-stack').classList.toggle('hidden', stack.length <= 1);

    const actsEl = document.getElementById('up-actions');
    actsEl.innerHTML = '';
    const addBtn = (label, cls, fn, dis = false, title = '') => {
      const b = document.createElement('button');
      b.className = `action-btn ${cls || ''}`; b.textContent = label; b.disabled = dis;
      if (title) b.title = title;
      b.onclick = fn; actsEl.appendChild(b);
    };

    if (unit.type === 'settler') {
      const chk = state.canSettleAt(unit.col, unit.row);
      addBtn('🏛️ 建立城市 (B)', 'primary', () => {
        const city = state.foundCity(unit.id);
        if (city) { this.app.renderer.markWorldDirty(); this.app.selectCity(city.id); this.toast(`建立了新城市【${city.name}】！`); }
      }, !chk.ok || unit.mp <= 0, chk.ok ? chk.water.label : chk.reason);
    }
    if (unit.type === 'builder') {
      const bActs = state.getBuilderActions(unit);
      if (!bActs.length) addBtn('移至己方地块可建造改良', '', () => {}, true);
      else for (const ba of bActs) {
        addBtn(`${ba.icon} ${ba.label}`, 'primary', () => {
          if (state.executeBuilderAction(unit.id, ba.id)) {
            this.app.renderer.markWorldDirty();
            if (!state.getUnitById(unit.id)) this.app.uiState.selectedUnitId = null;
            this.app.updateUnitOverlays(); this.refreshAll();
          }
        });
      }
    }
    if (unit.type === 'trader') {
      const origin = state.getCityAt(unit.col, unit.row);
      addBtn('🐪 开辟商路', 'primary', () => this.openTradeRouteModal(unit), !origin || unit.mp <= 0);
    }
    if (!unit.isCivilian) {
      if (state.canUnitPromote(unit)) addBtn('★ 晋升 (+50HP)', 'promote', () => this.openPromotionModal(unit));
      const inOwnCity = state.getCityAt(unit.col, unit.row)?.civId === 0;
      const hasAnyCity = state.cities.some((c) => c.civId === 0);

      if (unit.returnCityId) {
        addBtn('取消自动回城', 'danger', () => { unit.returnCityId = null; this.refreshAll(); });
      } else if (!inOwnCity && hasAnyCity) {
        addBtn('回城休整 (H)', 'heal', () => {
          const res = state.orderUnitReturnHome(unit.id);
          if (res.ok) {
            this.app.renderer.markWorldDirty();
            this.toast(res.arrived ? `已回到【${res.cityName}】休整 (+20❤️/回合)` : `正沿最短路线返回【${res.cityName}】休整`);
            this.app.updateUnitOverlays();
            this.refreshAll();
          }
        }, unit.mp <= 0, '自动行军返回最近己方城市/主城，入城后每回合回复 +20 生命');
      }

      if (unit.hp < 100) {
        const healRate = inOwnCity ? '+20/回合' : (state.getTile(unit.col, unit.row)?.ownerCivId === 0 ? '+15/回合' : '+10/回合');
        addBtn(unit.healUntilFull ? `休整中(${healRate})` : `原地休整至满血(${healRate})`, 'heal', () => {
          unit.healUntilFull = true;
          unit.fortifyTurns = Math.max(1, unit.fortifyTurns);
          unit.returnCityId = null;
          unit.mp = 0;
          this.app.updateUnitOverlays();
          this.refreshAll();
        }, unit.mp <= 0 && !unit.healUntilFull);
      }

      addBtn('驻守警戒 (F)', '', () => { unit.fortifyTurns = Math.max(1, unit.fortifyTurns); unit.healUntilFull = false; unit.mp = 0; this.app.updateUnitOverlays(); this.refreshAll(); }, unit.mp <= 0);
      if (def.upgradesTo) {
        const nextId = state._resolveUniqueUnit(0, def.upgradesTo);
        const nextDef = UNITS[nextId];
        if (nextDef && (!nextDef.techReq || state.civHasTech(0, nextDef.techReq))) {
          const cost = Math.max(40, Math.round((nextDef.cost - def.cost) * 1.5));
          const inOwn = state.getTile(unit.col, unit.row)?.ownerCivId === 0;
          const hasRes = !nextDef.resourceReq || (state.civs[0].strategic[nextDef.resourceReq] || 0) > 0;
          addBtn(`⬆️ 升级${nextDef.name} (${cost}💰)`, 'primary', () => {
            if (state.upgradeUnit(unit.id)) { this.app.updateUnitOverlays(); this.refreshAll(); }
          }, !inOwn || !hasRes || state.civs[0].gold < cost || unit.mp <= 0);
        }
      }
    }
    if (unit.moveTarget) {
      addBtn('取消行军', 'danger', () => {
        unit.moveTarget = null;
        unit.skippedTurn = false;
        this.app.updateUnitOverlays();
        this.refreshAll();
      });
    }

    if (!unit.isCivilian && !unit.isNaval) {
      addBtn(unit.autoExplore ? '停止自动探索' : '自动探索', unit.autoExplore ? 'danger' : '', () => {
        unit.autoExplore = !unit.autoExplore;
        if (unit.autoExplore) {
          unit.moveTarget = null;
          unit.returnCityId = null;
          unit.sleeping = false;
          unit.skippedTurn = false;
          if (unit.mp > 0) state.advanceAutoExplore(unit);
          this.app.renderer.markWorldDirty();
        }
        this.app.updateUnitOverlays();
        this.refreshAll();
      });
    }

    // 跳过本回合：仅跳过当前回合，下一回合自动满移动力待命（不会永久休眠！）
    addBtn('跳过本回合', '', () => {
      unit.skippedTurn = true;
      unit.sleeping = false;
      this.app.uiState.selectedUnitId = null;
      this.app.updateUnitOverlays();
      this.refreshAll();
    }, unit.mp <= 0 || unit.skippedTurn, '仅跳过本回合剩余移动力，下一回合自动恢复待命');

    // 警戒休眠 / 唤醒：持续休眠直到手动唤醒或 2 格内出现敌军
    if (unit.sleeping) {
      addBtn('唤醒单位', 'primary', () => {
        unit.sleeping = false;
        unit.skippedTurn = false;
        this.app.updateUnitOverlays();
        this.refreshAll();
      });
    } else {
      addBtn('警戒休眠', '', () => {
        unit.sleeping = true;
        unit.skippedTurn = false;
        unit.moveTarget = null;
        unit.autoExplore = false;
        this.app.uiState.selectedUnitId = null;
        this.app.updateUnitOverlays();
        this.refreshAll();
      }, false, '持续休眠不再提示，直到手动唤醒或敌人接近');
    }
  }

  // --- 城市面板 ---
  renderCityPanel() {
    const panel = document.getElementById('city-panel');
    const state = this.app.state;
    const city = this.app.uiState.selectedCityId ? state.getCityById(this.app.uiState.selectedCityId) : null;
    if (!city || city.civId !== 0) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    const stats = computeCityStats(state, city), civ = state.civs[0];

    document.getElementById('city-capital-star').classList.toggle('hidden', !city.isCapital);
    document.getElementById('city-name').textContent = city.name;
    document.getElementById('city-pop-badge').textContent = city.pop;
    document.getElementById('city-sub').textContent = `${stats.turnsToGrow ? `${stats.turnsToGrow}回合成长` : '停滞'} · 城防 ${stats.defenseCs}${city.wallHp > 0 ? ` · 城墙 ${city.wallHp}/${city.maxWallHp}` : ''}`;

    document.getElementById('city-yields-grid').innerHTML = [
      { icon: '粮食', val: stats.netFood >= 0 ? `+${stats.netFood}` : stats.netFood, col: 'var(--food)' },
      { icon: '产能', val: `+${stats.yields.prod}`, col: 'var(--prod)' },
      { icon: '金币', val: `+${stats.yields.gold}`, col: 'var(--gold)' },
      { icon: '科技', val: `+${stats.yields.science}`, col: 'var(--science)' },
      { icon: '文化', val: `+${stats.yields.culture}`, col: 'var(--culture)' },
      { icon: '信仰', val: `+${stats.yields.faith}`, col: 'var(--faith)' },
    ].map((x) => `<div class="cy-cell" style="color:${x.col}"><div style="font-size:9.5px;opacity:.75">${x.icon}</div>${x.val}</div>`).join('');

    document.getElementById('city-housing').textContent = `${city.pop} / ${stats.housing}`;
    document.getElementById('city-housing-note').textContent = stats.housingNote;
    document.getElementById('city-amenities').textContent = `${stats.amenities} / ${stats.amenitiesNeeded}`;
    document.getElementById('city-amenities-note').textContent = stats.amenityStatus;
    document.getElementById('city-districts-cap').textContent = `${stats.popDistrictCount} / ${stats.districtLimit}`;
    document.getElementById('city-districts-note').textContent = `下槽需 ${1 + Math.max(1, stats.popDistrictCount) * 3} 人口`;

    document.getElementById('btn-city-citizens').classList.toggle('active', this.app.uiState.mode === 'manage_citizens');
    document.getElementById('btn-city-buy-tile').classList.toggle('active', this.app.uiState.mode === 'buy_tile');
    const hasEnemy2 = city.wallHp > 0 && !city.hasAttacked && state.units.some((u) => !u.isCivilian && u.civId !== 0 && state.areAtWar(0, u.civId) && hexDistance(city.col, city.row, u.col, u.row) <= 2);
    document.getElementById('btn-city-attack').classList.toggle('hidden', !hasEnemy2);

    if (city.production) {
      const p = city.production;
      const turns = Math.max(1, Math.ceil((p.cost - p.progress) / Math.max(0.5, stats.yields.prod)));
      document.getElementById('city-prod-name').textContent = p.name;
      document.getElementById('city-prod-turns').textContent = `${turns}T (${Math.floor(p.progress)}/${p.cost})`;
      document.getElementById('city-prod-fill').style.width = `${Math.min(100, (p.progress / p.cost) * 100)}%`;
    } else {
      document.getElementById('city-prod-name').textContent = '⚠️ 请选择建造项目';
      document.getElementById('city-prod-turns').textContent = '--';
      document.getElementById('city-prod-fill').style.width = '0%';
    }

    const content = document.getElementById('city-tab-content');
    content.innerHTML = '';
    const avail = state.getAvailableProduction(city);

    if (this.cityTab === 'produce') {
      const renderCat = (title, list) => {
        if (!list.length) return;
        const h = document.createElement('div'); h.className = 'prod-cat-title'; h.textContent = title; content.appendChild(h);
        for (const item of list) {
          const turns = Math.max(1, Math.ceil(item.cost / Math.max(0.5, stats.yields.prod)));
          const row = document.createElement('div');
          row.className = `prod-item ${item.disabledReason ? 'disabled' : ''}`;
          row.innerHTML = `<div><div class="prod-item-title">${item.name}</div><div class="prod-item-desc">${item.disabledReason ? `⚠️ ${item.disabledReason}` : item.desc}</div></div>
            <div class="prod-item-cost">🔨${item.cost}<br><span style="color:#9eb0c4;font-size:10px">${turns}回合</span></div>`;
          if (!item.disabledReason) {
            row.onclick = () => {
              if (item.kind === 'district' || item.kind === 'wonder') this.app.enterPlacementMode(city, item);
              else { state.setCityProduction(city.id, item.kind, item.id); sound.click(); this.refreshAll(); }
            };
          }
          content.appendChild(row);
        }
      };
      renderCat('🚀 太空竞赛项目（科技胜利）', avail.projects);
      renderCat('⚔️ 单位训练', avail.units);
      renderCat('🏗️ 专业区域（需选址）', avail.districts);
      renderCat('🏛️ 城市建筑', avail.buildings);
      renderCat('🌟 世界奇观（需选址）', avail.wonders);
    } else if (this.cityTab === 'purchase') {
      const all = [...avail.units, ...avail.buildings].filter((x) => x.goldCost !== null || x.faithCost !== null);
      for (const item of all) {
        const row = document.createElement('div');
        row.className = 'prod-item';
        row.style.cursor = 'default';
        const gOk = item.goldCost !== null && civ.gold >= item.goldCost && !item.disabledReason;
        const fOk = item.faithCost !== null && civ.faith >= item.faithCost && !item.disabledReason;
        row.innerHTML = `<div><div class="prod-item-title">${item.name}</div><div class="prod-item-desc">${item.disabledReason || item.desc}</div></div>
          <div style="display:flex;gap:4px">
            ${item.goldCost !== null ? `<button class="small-btn btn-buy-g" ${gOk ? '' : 'disabled'}>💰${item.goldCost}</button>` : ''}
            ${item.faithCost !== null ? `<button class="small-btn btn-buy-f" ${fOk ? '' : 'disabled'}>🕊️${item.faithCost}</button>` : ''}
          </div>`;
        const bg = row.querySelector('.btn-buy-g');
        if (bg) bg.onclick = () => {
          if (state.purchaseItem(city.id, item.kind, item.id, 'gold')) { this.toast(`金币购买了 ${item.name}！`); this.refreshAll(); }
          else this.toast('城市格已被同类单位占用！');
        };
        const bf = row.querySelector('.btn-buy-f');
        if (bf) bf.onclick = () => {
          if (state.purchaseItem(city.id, item.kind, item.id, 'faith')) { this.toast(`信仰购买了 ${item.name}！`); this.refreshAll(); }
          else this.toast('城市格已被同类单位占用！');
        };
        content.appendChild(row);
      }
    } else {
      const blocks = [];
      for (const d of city.districts) {
        const def = DISTRICTS[d.id], adj = calcDistrictAdjacency(state, city.civId, d.id, d.col, d.row);
        blocks.push(`<b>${def.icon} ${def.name}</b> — 相邻加成 +${adj.amount} (${adj.breakdown.join(', ') || '基础'})`);
      }
      for (const bId of city.buildings) blocks.push(`<b>🏛️ ${BUILDINGS[bId].name}</b> — ${BUILDINGS[bId].desc}`);
      for (const wId of city.wonders) blocks.push(`<b>${WONDERS[wId].icon} ${WONDERS[wId].name}</b> — ${WONDERS[wId].desc}`);
      content.innerHTML = blocks.length ? blocks.map((h) => `<div class="prod-item" style="cursor:default"><div>${h}</div></div>`).join('') : '<div class="tt-sub" style="padding:12px">尚未建成任何区域或建筑。</div>';
    }
  }

  updateHoverInfo(sx, sy, tile, combatPreview) {
    const cpEl = document.getElementById('combat-preview');
    if (combatPreview) {
      cpEl.classList.remove('hidden');
      document.getElementById('cp-atk-name').textContent = combatPreview.atkName;
      document.getElementById('cp-atk-cs').textContent = `⚔️ ${combatPreview.atkCs}`;
      document.getElementById('cp-atk-hp').style.width = `${combatPreview.atkHp}%`;
      document.getElementById('cp-atk-dmg').textContent = combatPreview.isRanged ? '远程无伤反击' : `预计受损 -${combatPreview.expectedAtkDmg}`;
      document.getElementById('cp-def-name').textContent = combatPreview.defName;
      document.getElementById('cp-def-cs').textContent = `🛡️ ${combatPreview.defCs}`;
      document.getElementById('cp-def-hp').style.width = `${Math.round((combatPreview.defHp / combatPreview.defMaxHp) * 100)}%`;
      document.getElementById('cp-def-dmg').textContent = `预计受损 -${combatPreview.expectedDefDmg}`;
      document.getElementById('cp-verdict').textContent = `战斗评估：${combatPreview.verdict}`;
      document.getElementById('cp-atk-mods').innerHTML = combatPreview.atkMods.map((m) => `<li>${m}</li>`).join('');
      document.getElementById('cp-def-mods').innerHTML = combatPreview.defMods.map((m) => `<li>${m}</li>`).join('');
    } else cpEl.classList.add('hidden');

    const tt = document.getElementById('tile-tooltip'), state = this.app.state;
    if (!tile || state.civs[0].explored[tile.row * state.mapWidth + tile.col] === 0) { tt.classList.add('hidden'); return; }
    const base = TERRAINS[tile.terrain];
    const elevStr = tile.elevation === 'mountain' ? ' · 山脉' : tile.elevation === 'hills' ? ' · 丘陵(+3防)' : '';
    const featStr = tile.feature ? ` · ${FEATURES[tile.feature].name}` : '';
    const riverStr = tile.hasRiver ? ' · 🌊沿河(淡水)' : '';
    const y = getTileYields(state, tile, 0);
    let extra = '';
    if (tile.naturalWonder) extra += `<div style="color:#f5cd47">✨ 自然奇观：${NATURAL_WONDERS[tile.naturalWonder].name}</div>`;
    if (tile.resource && isResourceVisible(state, 0, tile.resource)) {
      const r = RESOURCES[tile.resource];
      extra += `<div>${r.icon} ${r.name} <span class="tt-sub">(${r.kind === 'luxury' ? '奢侈品' : r.kind === 'strategic' ? '战略资源' : '加成'})</span></div>`;
    }
    if (tile.improvement) extra += `<div>改良：${IMPROVEMENTS[tile.improvement].name}</div>`;
    if (tile.district) extra += `<div style="color:#38bdf8">区域：${DISTRICTS[tile.district].name}</div>`;
    if (tile.wonder) extra += `<div style="color:#f5cd47">奇观：${WONDERS[tile.wonder].name}</div>`;
    if (tile.ownerCivId !== null) extra += `<div class="tt-sub">归属：${CIVILIZATIONS[state.civs[tile.ownerCivId].civKey].name}</div>`;
    else if (tile.ownerCsId) extra += `<div class="tt-sub">城邦领土：${state.cityStates.find((c) => c.id === tile.ownerCsId)?.name || ''}</div>`;

    const yHtml = [
      y.food ? `<span style="color:var(--food)">🌾${y.food}</span>` : '',
      y.prod ? `<span style="color:var(--prod)">🔨${y.prod}</span>` : '',
      y.gold ? `<span style="color:var(--gold)">💰${y.gold}</span>` : '',
      y.science ? `<span style="color:var(--science)">🔬${y.science}</span>` : '',
      y.culture ? `<span style="color:var(--culture)">🎭${y.culture}</span>` : '',
      y.faith ? `<span style="color:var(--faith)">🕊️${y.faith}</span>` : '',
    ].filter(Boolean).join('');

    tt.innerHTML = `<div class="tt-title">${base.name}${elevStr}${featStr}${riverStr}</div>${extra}<div class="tt-yields">${yHtml || '<span class="tt-sub">不可产出</span>'}</div>`;
    tt.classList.remove('hidden');
    tt.style.left = `${Math.min(window.innerWidth - 260, sx + 18)}px`;
    tt.style.top = `${Math.min(window.innerHeight - 150, sy + 18)}px`;
  }

  // --- 6 时代科技树 & 市政树 ---
  openTechTree() { this._openTreeModal('🔬 6时代科技树（含尤里卡加速）', TECH_LIST, TECHS, false); }
  openCivicTree() { this._openTreeModal('📜 6时代市政树（含鼓舞加速）', CIVIC_LIST, CIVICS, true); }

  _openTreeModal(title, list, dict, isCivic) {
    const civ = this.app.state.civs[0];
    const researched = isCivic ? civ.researchedCivics : civ.researchedTechs;
    const progress = isCivic ? civ.civicProgress : civ.techProgress;
    const boosts = isCivic ? civ.inspirations : civ.eurekas;
    const currentId = isCivic ? civ.currentCivic : civ.currentTech;
    const perTurn = isCivic ? civ.culturePerTurn : civ.sciencePerTurn;
    const colW = 246, rowH = 106, padX = 24, padY = 44;
    const maxCol = Math.max(...list.map((x) => x.col)), maxRow = Math.max(...list.map((x) => x.row));
    const totalW = (maxCol + 1) * colW + padX * 2, totalH = (maxRow + 1) * rowH + padY + 30;

    this.openModal(title, (body) => {
      const scroll = document.createElement('div'); scroll.className = 'tree-scroll';
      const wrap = document.createElement('div'); wrap.className = 'tree-canvas-wrap';
      wrap.style.width = `${totalW}px`; wrap.style.height = `${totalH}px`;

      let lines = '';
      for (const item of list) {
        const x2 = padX + item.col * colW, y2 = padY + item.row * rowH + 46;
        for (const preId of item.prereqs) {
          const pre = dict[preId]; if (!pre) continue;
          const x1 = padX + pre.col * colW + 205, y1 = padY + pre.row * rowH + 46, midX = (x1 + x2) / 2;
          const done = researched.includes(preId);
          lines += `<path d="M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}" fill="none" stroke="${done ? '#54c486' : 'rgba(184,148,79,0.45)'}" stroke-width="${done ? 2.8 : 2}" />`;
        }
      }
      wrap.innerHTML = `<svg class="tree-svg" width="${totalW}" height="${totalH}">${lines}</svg>`;

      const eraSpans = {};
      for (const item of list) {
        if (!eraSpans[item.era]) eraSpans[item.era] = { min: item.col, max: item.col };
        eraSpans[item.era].min = Math.min(eraSpans[item.era].min, item.col);
        eraSpans[item.era].max = Math.max(eraSpans[item.era].max, item.col);
      }
      for (const era of ERAS) {
        const sp = eraSpans[era.id]; if (!sp) continue;
        const colDiv = document.createElement('div'); colDiv.className = 'tree-era-col';
        colDiv.style.left = `${padX + sp.min * colW - 10}px`; colDiv.style.width = `${(sp.max - sp.min + 1) * colW}px`;
        colDiv.innerHTML = `<div class="tree-era-label">${era.name}</div>`;
        wrap.appendChild(colDiv);
      }

      for (const item of list) {
        const isDone = researched.includes(item.id), isActive = currentId === item.id;
        const canSelect = !isDone && item.prereqs.every((p) => researched.includes(p));
        const prog = progress[item.id] || 0;
        const effCost = isCivic ? this.app.state.getCivicCost(item.id) : this.app.state.getTechCost(item.id);
        const turns = Math.max(1, Math.ceil((effCost - prog) / Math.max(0.5, perTurn)));
        const boostDone = Boolean(boosts[item.id]);
        const node = document.createElement('div');
        node.className = `tree-node ${isCivic ? 'civic' : ''} ${isDone ? 'researched' : isActive ? 'active' : canSelect ? '' : 'locked'}`;
        node.style.left = `${padX + item.col * colW}px`; node.style.top = `${padY + item.row * rowH}px`;
        node.innerHTML = `
          <div class="tn-top"><span class="tn-name">${item.name}</span><span class="tn-cost">${isDone ? '✔ 已完成' : `${turns}T (${Math.floor(prog)}/${effCost})`}</span></div>
          <div class="tn-unlocks" title="${item.unlocks.join('、')}">解锁: ${item.unlocks.join('、')}</div>
          <div class="tn-boost ${boostDone ? 'done' : ''}">${boostDone ? '✨ 已触发加速！' : (isCivic ? item.inspDesc : item.eurekaDesc)}</div>`;
        if (canSelect) node.onclick = () => { if (isCivic) civ.currentCivic = item.id; else civ.currentTech = item.id; sound.click(); this.closeModal(); this.refreshAll(); };
        wrap.appendChild(node);
      }
      scroll.appendChild(wrap); body.appendChild(scroll);
    });
  }

  // --- 政体与政策卡 ---
  openPolicyModal() {
    const state = this.app.state, civ = state.civs[0];
    let draftGov = civ.government, draftPolicies = [...civ.policies];
    const renderBody = (body) => {
      body.innerHTML = '';
      const canEdit = civ.canChangePoliciesFree || civ.policies.length === 0 || civ.gold >= 30;
      const tip = document.createElement('div'); tip.style.marginBottom = '10px';
      tip.innerHTML = civ.canChangePoliciesFree
        ? '<span style="color:#52c47c;font-weight:700">✨ 本回合刚完成市政，可免费切换政体与政策卡！</span>'
        : `<span style="color:#f5cd47">非免费调整回合需花费 30 金币（当前金币：${Math.floor(civ.gold)}）。</span>`;
      body.appendChild(tip);

      const govGrid = document.createElement('div'); govGrid.className = 'gov-grid';
      for (const g of GOV_LIST) {
        const unlocked = !g.civicReq || state.civHasCivic(0, g.civicReq);
        const card = document.createElement('div');
        card.className = `gov-card ${draftGov === g.id ? 'selected' : ''} ${unlocked ? '' : 'locked'}`;
        card.innerHTML = `<div style="font-weight:700;color:var(--border-gold-bright)">${g.name} ${unlocked ? '' : `(需${CIVICS[g.civicReq].name})`}</div>
          <div style="font-size:11px;margin:4px 0">🔴${g.slots.military} 🟡${g.slots.economic} 🟢${g.slots.diplomatic} 🟣${g.slots.wildcard}</div>
          <div style="font-size:11px;color:var(--text-muted)">${g.bonusDesc}</div>`;
        if (unlocked && canEdit) card.onclick = () => { draftGov = g.id; draftPolicies = []; renderBody(body); };
        govGrid.appendChild(card);
      }
      body.appendChild(govGrid);

      const origGov = civ.government; civ.government = draftGov; const slots = state.getGovSlotCounts(0); civ.government = origGov;
      const slotOrder = [...Array(slots.military).fill('military'), ...Array(slots.economic).fill('economic'), ...Array(slots.diplomatic).fill('diplomatic'), ...Array(slots.wildcard).fill('wildcard')];
      const slotNames = { military: '🔴 军事槽', economic: '🟡 经济槽', diplomatic: '🟢 外交槽', wildcard: '🟣 通配符槽' };
      const assigned = new Array(slotOrder.length).fill(null);
      for (const pid of draftPolicies) {
        const p = POLICIES[pid]; if (!p) continue;
        let idx = slotOrder.findIndex((st, i) => !assigned[i] && st === p.type);
        if (idx === -1) idx = slotOrder.findIndex((st, i) => !assigned[i] && st === 'wildcard');
        if (idx !== -1) assigned[idx] = pid;
      }
      const slotRow = document.createElement('div'); slotRow.className = 'slot-row';
      slotOrder.forEach((st, i) => {
        const pid = assigned[i], div = document.createElement('div');
        div.className = `policy-slot ${st}`;
        if (pid) {
          const p = POLICIES[pid];
          div.innerHTML = `<div style="font-size:10px;color:var(--text-muted)">${slotNames[st]}</div><div style="font-weight:700;margin:3px 0">${p.name}</div><div style="font-size:11px;color:#cde">${p.desc}</div>`;
          if (canEdit) div.onclick = () => { draftPolicies = draftPolicies.filter((x) => x !== pid); renderBody(body); };
        } else div.innerHTML = `<div style="font-size:11px;color:var(--text-muted)">${slotNames[st]}<br><br>（空槽位）</div>`;
        slotRow.appendChild(div);
      });
      body.appendChild(slotRow);

      const saveBtn = document.createElement('button');
      saveBtn.className = 'action-btn primary'; saveBtn.style.marginBottom = '16px';
      saveBtn.textContent = civ.canChangePoliciesFree ? '✔ 确认政体与政策卡（免费）' : '✔ 确认并支付 30 金币生效';
      saveBtn.disabled = !canEdit;
      saveBtn.onclick = () => {
        if (!civ.canChangePoliciesFree && civ.policies.length > 0) civ.gold -= 30;
        state.setGovernmentAndPolicies(0, draftGov, assigned.filter(Boolean));
        sound.click(); this.closeModal(); this.toast('政体与政策卡已生效！'); this.refreshAll();
      };
      body.appendChild(saveBtn);

      const pool = document.createElement('div'); pool.className = 'policy-pool';
      for (const p of POLICY_LIST.filter((x) => !x.civicReq || state.civHasCivic(0, x.civicReq))) {
        const eq = assigned.includes(p.id), card = document.createElement('div');
        card.className = `policy-card ${p.type} ${eq ? 'equipped' : ''}`;
        card.innerHTML = `<div style="font-weight:700">${p.name}</div><div style="font-size:11px;color:var(--text-muted);margin-top:3px">${p.desc}</div>`;
        if (!eq && canEdit) card.onclick = () => {
          if (!slotOrder.some((st, i) => !assigned[i] && (st === p.type || st === 'wildcard'))) { this.toast('对应槽位已满！'); return; }
          draftPolicies.push(p.id); renderBody(body);
        };
        pool.appendChild(card);
      }
      body.appendChild(pool);
    };
    this.openModal('🏛️ 政体与四色政策卡槽', renderBody);
  }

  // --- [NEW] 城邦与使者宗主国 ---
  openCityStatesModal() {
    const state = this.app.state, civ = state.civs[0];
    this.openModal(`👑 独立城邦与使者（可用使者：${civ.availableEnvoys} · 影响力 ${civ.influenceStored || 0}/60）`, (body) => {
      const grid = document.createElement('div'); grid.className = 'card-grid';
      for (const cs of state.cityStates) {
        const met = cs.metBy.includes(0);
        const myEnv = cs.envoys?.[0] || 0;
        const suz = state.getSuzerainOf(cs.id);
        const suzLabel = suz !== null ? `${CIVILIZATIONS[state.civs[suz].civKey].icon} ${CIVILIZATIONS[state.civs[suz].civKey].name}` : '暂无宗主国（需 ≥3 使者且独占第一）';
        const card = document.createElement('div');
        card.className = `info-card ${suz === 0 ? 'highlight' : ''}`;
        if (!met) {
          card.innerHTML = `<div style="font-weight:700;font-size:15px">❓ 未发现的城邦</div><div class="tt-sub" style="margin-top:6px">派遣单位探索地图以首发遇见并免费获得 1 名使者！</div>`;
        } else {
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:16px;color:${cs.color}">${cs.icon} ${cs.name}</strong>
              <span style="font-weight:700;color:var(--border-gold-bright)">我方使者：${myEnv}</span>
            </div>
            <div class="tt-sub" style="margin:4px 0">当前宗主国：<b>${suzLabel}</b></div>
            <div class="cs-tier-row">
              <span class="cs-tier ${myEnv >= 1 ? 'active' : ''}">1使者: ${cs.envoy1}</span>
              <span class="cs-tier ${myEnv >= 3 ? 'active' : ''}">3使者: ${cs.envoy3}</span>
              <span class="cs-tier ${myEnv >= 6 ? 'active' : ''}">6使者: ${cs.envoy6}</span>
            </div>
            <div style="font-size:11px;color:#cde;margin:6px 0">${cs.suzerainDesc}</div>
            <div style="display:flex;gap:8px;margin-top:8px">
              <button class="action-btn primary btn-send" ${civ.availableEnvoys > 0 ? '' : 'disabled'}>📨 派遣 1 名使者</button>
              <button class="small-btn btn-locate">📍 定位城邦</button>
            </div>`;
          card.querySelector('.btn-send').onclick = () => {
            if (state.sendEnvoy(0, cs.id)) { this.openCityStatesModal(); this.refreshAll(); }
          };
          card.querySelector('.btn-locate').onclick = () => { this.closeModal(); this.app.renderer.centerOnHex(cs.col, cs.row); };
        }
        grid.appendChild(card);
      }
      body.appendChild(grid);
    });
  }

  // --- [NEW] 历史伟人招募面板 ---
  openGreatPeopleModal() {
    const state = this.app.state, civ = state.civs[0];
    const types = [
      { id: 'scientist', name: '大科学家', icon: '🔬', src: '学院区域每回合 +2 点' },
      { id: 'engineer',  name: '大工程师', icon: '⚙️', src: '工业区/商业行会每回合 +2 点' },
      { id: 'merchant',  name: '大商业家', icon: '💰', src: '商业中心每回合 +2 点' },
      { id: 'general',   name: '大将军',   icon: '⚔️', src: '军营区域每回合 +2 点' },
    ];
    this.openModal('🌟 历史伟人殿堂（积攒区域伟人点数或消耗信仰赞助招募）', (body) => {
      const grid = document.createElement('div'); grid.className = 'card-grid';
      for (const tp of types) {
        const gp = state.getNextGreatPerson(tp.id);
        const pts = Math.floor(civ.gpPoints?.[tp.id] || 0);
        const card = document.createElement('div');
        card.className = `info-card ${gp && pts >= gp.cost ? 'highlight' : ''}`;
        if (!gp) {
          card.innerHTML = `<div style="font-weight:700">${tp.icon} ${tp.name}</div><div class="tt-sub" style="margin-top:8px">该类型所有历史伟人均已被招募完毕。</div>`;
        } else {
          const canFree = pts >= gp.cost;
          const faithCost = Math.max(40, Math.round(Math.max(0, gp.cost - pts) * 2.2));
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between">
              <strong style="font-size:15px;color:var(--border-gold-bright)">${gp.icon} ${gp.name}</strong>
              <span class="tt-sub">${tp.name}</span>
            </div>
            <div class="gp-bar-wrap">
              <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px">
                <span>点数进度：${pts} / ${gp.cost}</span><span class="tt-sub">${tp.src}</span>
              </div>
              <div class="progress-bar"><div class="progress-fill science-bg" style="width:${Math.min(100, (pts / gp.cost) * 100)}%"></div></div>
            </div>
            <div style="font-size:12px;color:#dbeafe;margin:8px 0">${gp.desc}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="action-btn primary btn-rec" ${canFree ? '' : 'disabled'}>🌟 立即招募</button>
              <button class="small-btn btn-faith" ${civ.faith >= faithCost ? '' : 'disabled'}>🕊️ 信仰赞助 (${faithCost})</button>
            </div>`;
          card.querySelector('.btn-rec').onclick = () => {
            if (state.recruitGreatPerson(0, tp.id, false)) { this.openGreatPeopleModal(); this.refreshAll(); }
          };
          card.querySelector('.btn-faith').onclick = () => {
            if (state.recruitGreatPerson(0, tp.id, true)) { this.openGreatPeopleModal(); this.refreshAll(); }
          };
        }
        grid.appendChild(card);
      }
      body.appendChild(grid);
    });
  }

  // --- [NEW] 万神殿选择 ---
  openPantheonModal() {
    const state = this.app.state, civ = state.civs[0];
    this.openModal(`🕊️ 万神殿与信仰（当前信仰值：${Math.floor(civ.faith)}，满 25 可创立万神殿）`, (body) => {
      if (civ.pantheon) {
        const myP = PANTHEONS[civ.pantheon];
        body.innerHTML = `<div class="info-card highlight" style="margin-bottom:14px">
          <strong style="font-size:16px;color:var(--border-gold-bright)">已创立万神殿：${myP.icon} ${myP.name}</strong>
          <div style="margin-top:6px">${myP.desc}</div>
          <div class="tt-sub" style="margin-top:8px">提示：后续积累的信仰值可在城市【💰 购买】标签页购买开拓者/建造者/商人/宗教建筑，或在【🌟 伟人】面板赞助招募伟人！</div>
        </div>`;
        return;
      }
      const grid = document.createElement('div'); grid.className = 'card-grid';
      for (const p of Object.values(PANTHEONS)) {
        const taken = state.claimedPantheons.includes(p.id);
        const canPick = !taken && civ.faith >= 25;
        const card = document.createElement('div');
        card.className = `info-card ${canPick ? 'highlight' : ''}`;
        card.style.opacity = taken ? '0.42' : '1';
        card.innerHTML = `<div style="font-weight:700;font-size:15px;color:var(--border-gold-bright)">${p.icon} ${p.name} ${taken ? '(已被他国抢先)' : ''}</div>
          <div style="font-size:12px;margin:8px 0">${p.desc}</div>
          <button class="action-btn primary btn-pick" ${canPick ? '' : 'disabled'}>${taken ? '不可选' : civ.faith >= 25 ? '🕊️ 创立此万神殿' : `还需 ${Math.ceil(25 - civ.faith)} 信仰`}</button>`;
        card.querySelector('.btn-pick').onclick = () => {
          if (state.choosePantheon(0, p.id)) { this.closeModal(); this.refreshAll(); }
        };
        grid.appendChild(card);
      }
      body.appendChild(grid);
    });
  }

  // --- 外交 ---
  openDiplomacyModal() {
    const state = this.app.state, player = state.civs[0];
    this.openModal('🤝 外交与主要文明', (body) => {
      const grid = document.createElement('div'); grid.className = 'card-grid';
      for (const other of state.civs.filter((c) => c.id !== 0)) {
        const def = CIVILIZATIONS[other.civKey], d = state.getDiplo(0, other.id);
        const card = document.createElement('div'); card.className = 'info-card';
        if (!d.met) card.innerHTML = `<div style="font-weight:700">❓ 未知文明</div><div class="tt-sub" style="margin-top:6px">尚未相遇。</div>`;
        else if (!other.alive) card.innerHTML = `<div style="font-weight:700">${def.icon} ${def.name}（已覆灭）</div>`;
        else {
          const cities = state.cities.filter((c) => c.civId === other.id).length;
          const army = state.units.filter((u) => u.civId === other.id && !u.isCivilian).length;
          card.innerHTML = `
            <div style="display:flex;justify-content:space-between">
              <div style="display:flex;align-items:center;gap:10px">${getLeaderPortraitSVG(other.civKey, 42)}<strong style="font-size:16px;color:var(--brass-hi)">${def.name} · ${def.leader}</strong></div>
              <span style="color:${d.atWar ? '#ef4444' : '#52c47c'};font-weight:700">${d.atWar ? '⚔️ 交战中' : '🕊️ 和平'}</span>
            </div>
            <div class="tt-sub" style="margin:6px 0">城市: ${cities} · 军力: ${army} · 科技: ${other.researchedTechs.length} · 好感: ${d.score}</div>
            <div class="tt-sub" style="margin-bottom:10px">${def.abilityName}：${def.abilityDesc}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap" class="diplo-btns"></div>`;
          const btns = card.querySelector('.diplo-btns');
          const mk = (t, c, f, dis = false) => { const b = document.createElement('button'); b.className = `small-btn ${c}`; b.textContent = t; b.disabled = dis; b.onclick = f; btns.appendChild(b); };
          if (d.atWar) mk(`🕊️ 停战${d.peaceCooldown > 0 ? `(${d.peaceCooldown}T)` : ''}`, '', () => { state.makePeace(0, other.id); this.openDiplomacyModal(); this.refreshAll(); }, d.peaceCooldown > 0);
          else {
            mk('⚔️ 宣战', 'danger', () => { state.declareWar(0, other.id); this.openDiplomacyModal(); this.refreshAll(); });
            mk(d.openBorders ? '✔ 已开放边界' : '🚪 开放边界(30💰)', '', () => { if (player.gold < 30) return; player.gold -= 30; d.openBorders = true; d.score += 10; this.openDiplomacyModal(); this.refreshAll(); }, d.openBorders || !state.civHasCivic(0, 'early_empire'));
            mk('🎁 赠礼(40💰)', '', () => { if (player.gold < 40) return; player.gold -= 40; other.gold += 40; d.score += 15; this.openDiplomacyModal(); this.refreshAll(); });
          }
        }
        grid.appendChild(card);
      }
      body.appendChild(grid);
    });
  }

  // --- 胜利与太空竞赛 ---
  openVictoryModal() {
    const rows = this.app.state.getVictoryProgress();
    const myDone = this.app.state.civs[0].spaceProjectsDone || [];
    const spaceHtml = SPACE_PROJECTS.map((sp) => `<span class="cs-tier ${myDone.includes(sp.id) ? 'active' : ''}">${sp.icon} ${sp.name} ${myDone.includes(sp.id) ? '✔' : ''}</span>`).join('');
    this.openModal('🏆 胜利进度与太空竞赛', `
      <div style="margin-bottom:12px">
        <div style="font-weight:700;color:var(--science);margin-bottom:4px">🚀 我方科技胜利三阶段（需建造宇航中心）：</div>
        <div class="cs-tier-row">${spaceHtml}</div>
      </div>
      <p class="tt-sub" style="margin-bottom:12px">胜利条件：⚔️ 征服全部文明 | 🚀 完成太空竞赛三阶段（发射卫星→登月→火星殖民） | 🎭 完成现代意识形态与全市政并拥有 ≥3 奇观 | 🏆 300 回合总分最高。</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="border-bottom:2px solid var(--border-gold);text-align:left;color:var(--border-gold-bright)"><th style="padding:8px">文明</th><th>征服(首都)</th><th>科技与航天</th><th>文化与奇观</th><th>总分</th></tr></thead>
        <tbody>${rows.map((r) => `<tr style="border-bottom:1px solid var(--border-subtle);${r.civId === 0 ? 'background:rgba(229,197,120,0.12);font-weight:700' : ''}"><td style="padding:8px">${r.name} (${r.leader})${r.alive ? '' : ' 💀'}</td><td>${r.domination}</td><td>${r.science}</td><td>${r.culture}</td><td style="color:var(--gold)">${r.score}</td></tr>`).join('')}</tbody>
      </table>
    `);
  }

  openVictoryBanner(winner) {
    const def = CIVILIZATIONS[this.app.state.civs[winner.civId].civKey];
    this.openModal(winner.civId === 0 ? '🎉 史诗胜利！' : '💀 帝国陨落', (body) => {
      body.innerHTML = `<div style="text-align:center;padding:24px"><div style="font-size:56px">${def.icon}</div>
        <h2 style="margin:12px 0;color:var(--border-gold-bright)">${def.name}（${def.leader}）赢得【${winner.type}】！</h2>
        <p style="font-size:15px;margin-bottom:20px">${winner.reason}</p>
        <button id="btn-vic-new" class="action-btn primary">开启新一局游戏</button></div>`;
      body.querySelector('#btn-vic-new').onclick = () => this.openNewGameModal();
    });
  }

  openPromotionModal(unit) {
    this.openModal(`⭐ 为 ${UNITS[unit.type].name} 选择晋升（+50 HP）`, (body) => {
      const grid = document.createElement('div'); grid.className = 'card-grid';
      for (const p of Object.values(PROMOTIONS)) {
        const has = unit.promotions.includes(p.id), card = document.createElement('div');
        card.className = `info-card ${has ? '' : 'highlight'}`;
        card.style.cursor = has ? 'not-allowed' : 'pointer'; card.style.opacity = has ? '0.45' : '1';
        card.innerHTML = `<div style="font-weight:700;color:var(--border-gold-bright)">${p.name} ${has ? '(已拥有)' : ''}</div><div class="tt-sub" style="margin-top:5px">${p.desc}</div>`;
        if (!has) card.onclick = () => { this.app.state.promoteUnit(unit.id, p.id); this.closeModal(); this.app.updateUnitOverlays(); this.refreshAll(); };
        grid.appendChild(card);
      }
      body.appendChild(grid);
    });
  }

  openTradeRouteModal(trader) {
    const state = this.app.state, origin = state.getCityAt(trader.col, trader.row);
    const targets = state.cities.filter((c) => c.id !== origin?.id && !state.areAtWar(0, c.civId) && (c.civId === 0 || state.getDiplo(0, c.civId).met));
    this.openModal(`🐪 选择商路目的地（起点：${origin?.name}）`, (body) => {
      if (!targets.length) { body.innerHTML = '<p>暂无可通商城市（请先建第2城或遇见和平文明）。</p>'; return; }
      const grid = document.createElement('div'); grid.className = 'card-grid';
      for (const c of targets) {
        const isDom = c.civId === 0, def = CIVILIZATIONS[state.civs[c.civId].civKey];
        const card = document.createElement('div'); card.className = 'info-card highlight'; card.style.cursor = 'pointer';
        card.innerHTML = `<div style="font-weight:700">${def.icon} ${c.name} (${isDom ? '国内商路' : def.name})</div><div style="margin-top:6px;color:var(--gold)">收益：${isDom ? '+2🌾 +2🔨 +2💰' : '+1🌾 +6💰'}</div>`;
        card.onclick = () => { state.establishTradeRoute(trader.id, c.id); this.app.uiState.selectedUnitId = null; this.closeModal(); this.app.updateUnitOverlays(); this.refreshAll(); };
        grid.appendChild(card);
      }
      body.appendChild(grid);
    });
  }

  // --- 本地存档管理（支持直玩本地缓存 + saves/ 硬盘直存 + JSON 导出/导入） ---
  async openSaveLoadModal() {
    const modeTag = DesktopStorage.modeLabel();
    this.openModal(`💾 存档管理（${modeTag} · 每5回合自动存档）`, async (body) => {
      body.innerHTML = `
        <div class="setup-row">
          <input id="save-name-input" type="text" value="文明6_第${this.app.state.turn}回合" style="flex:1" />
          <button id="btn-do-save" class="action-btn primary">💾 保存存档</button>
          <button id="btn-export-json" class="action-btn">📤 导出 .json 文件</button>
          <button id="btn-import-json" class="action-btn">📥 导入 .json 文件</button>
          <input id="import-file-input" type="file" accept=".json" style="display:none" />
        </div>
        <div id="save-list-wrap" style="margin-top:12px">正在读取存档列表...</div>`;
      body.querySelector('#btn-export-json').onclick = () => {
        const name = body.querySelector('#save-name-input').value.trim() || `civ6_T${this.app.state.turn}`;
        const blob = new Blob([JSON.stringify(this.app.state.serialize(name))], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${name}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        this.toast(`已导出存档文件 ${name}.json`);
      };
      const fileInp = body.querySelector('#import-file-input');
      body.querySelector('#btn-import-json').onclick = () => fileInp.click();
      fileInp.onchange = (ev) => {
        const f = ev.target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            this.app.loadSerializedState(parsed);
            this.closeModal();
            this.enterInGameHUD();
            this.toast(`已导入存档【${f.name}】`);
          } catch (_) { this.toast('存档文件格式无效！'); }
        };
        reader.readAsText(f, 'utf-8');
      };
      body.querySelector('#btn-do-save').onclick = async () => {
        const name = body.querySelector('#save-name-input').value.trim() || `save_T${this.app.state.turn}`;
        try {
          const data = await DesktopStorage.writeSave(this.app.state.serialize(name));
          if (data.ok) { sound.click(); this.toast(`已保存至本地文件 ${data.path}`); this.openSaveLoadModal(); }
          else this.toast(`保存失败：${data.error}`);
        } catch (_) { this.toast('保存失败，请通过启动脚本或 Electron 启动游戏。'); }
      };

      try {
        const data = await DesktopStorage.listSaves();
        const wrap = body.querySelector('#save-list-wrap');
        if (!data.saves?.length) { wrap.innerHTML = '<p class="tt-sub">暂无本地存档。</p>'; return; }
        wrap.innerHTML = '';
        for (const s of data.saves) {
          const row = document.createElement('div'); row.className = 'prod-item'; row.style.marginBottom = '6px';
          row.innerHTML = `<div><div class="prod-item-title">${s.name} <span class="tt-sub">(${s.sizeKB} KB)</span></div>
            <div class="prod-item-desc">${s.civName} · ${s.leaderName} · 第${s.turn}回合 (${s.year}) · ${s.difficulty} · ${s.savedAt}</div></div>
            <div style="display:flex;gap:6px"><button class="small-btn btn-load">读取</button><button class="small-btn danger btn-del">删除</button></div>`;
          row.querySelector('.btn-load').onclick = async () => {
            const saveData = await DesktopStorage.loadSave(s.id);
            if (!saveData.error) { this.app.loadSerializedState(saveData); this.closeModal(); this.enterInGameHUD(); this.toast(`已读取存档【${s.name}】`); }
          };
          row.querySelector('.btn-del').onclick = async () => { await DesktopStorage.deleteSave(s.id); this.openSaveLoadModal(); };
          wrap.appendChild(row);
        }
      } catch (_) { body.querySelector('#save-list-wrap').innerHTML = '<p style="color:#ef4444">无法读取本地存档目录。</p>'; }
    });
  }

}

exports.DesktopStorage = DesktopStorage;
exports.UIManager = UIManager;

  };

  __require('main.js');
})();
