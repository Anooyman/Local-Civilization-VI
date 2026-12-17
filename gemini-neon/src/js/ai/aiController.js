// 《文明6》AI 文明与蛮族控制器 v2

import { hexDistance, getNeighbors, computeReachableTiles } from '../core/hex.js';
import { TECH_LIST } from '../data/techs.js';
import { CIVIC_LIST } from '../data/civics.js';
import { GOVERNMENTS, POLICY_LIST } from '../data/policies.js';
import { UNITS } from '../data/entities.js';
import { PANTHEONS } from '../data/worldSystems.js';
import { getValidPlacementTiles, calcCombatPreview } from '../engine/rules.js';

export class AIController {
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
