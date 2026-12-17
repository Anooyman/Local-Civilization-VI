// 《文明6》完整游戏状态机 v2
// 包含：6时代科技/市政、万神殿与信仰购买、城邦使者与宗主国、伟人点数与招募激活、三阶段航天科技胜利、自动存档序列化

import {
  hexKey, hexDistance, getNeighbors, getHexesInRange,
  hasLineOfSight, computeReachableTiles, reconstructPath, findPathToHex, estimatePathTurns,
} from '../core/hex.js';
import { sound } from '../core/audio.js';
import { CIVILIZATIONS, CIV_LIST } from '../data/civilizations.js';
import { TECHS, TECH_LIST } from '../data/techs.js';
import { CIVICS, CIVIC_LIST } from '../data/civics.js';
import { GOVERNMENTS, POLICIES } from '../data/policies.js';
import {
  RESOURCES, IMPROVEMENTS, DISTRICTS, BUILDINGS, WONDERS, UNITS, FEATURES, NATURAL_WONDERS,
} from '../data/entities.js';
import {
  PANTHEONS, CITY_STATES, GREAT_PEOPLE_POOL, SPACE_PROJECTS,
} from '../data/worldSystems.js';
import { generateMap, MAP_TYPES } from './mapgen.js';
import {
  computeCityStats, calcCombatPreview, civHasPolicy, getWaterQuality,
  isResourceVisible, getCityPopDistrictCount,
} from './rules.js';

export const GAME_SPEEDS = {
  online:   { id: 'online',   name: '联机速度 (极快)', costMult: 0.55, maxTurns: 200 },
  quick:    { id: 'quick',    name: '快速 (0.75×)',   costMult: 0.75, maxTurns: 250 },
  standard: { id: 'standard', name: '标准 (1.0×)',    costMult: 1.00, maxTurns: 300 },
  epic:     { id: 'epic',     name: '史诗 (1.4×)',    costMult: 1.40, maxTurns: 400 },
};

export { MAP_TYPES };

export const DIFFICULTIES = {
  settler: { id: 'settler', name: '开拓者', aiYieldMult: 0.85, aiExtraSettlers: 0, aiExtraWarriors: 0 },
  prince:  { id: 'prince',  name: '王子',   aiYieldMult: 1.00, aiExtraSettlers: 0, aiExtraWarriors: 1 },
  king:    { id: 'king',    name: '国王',   aiYieldMult: 1.25, aiExtraSettlers: 1, aiExtraWarriors: 2 },
  deity:   { id: 'deity',   name: '神标',   aiYieldMult: 1.60, aiExtraSettlers: 1, aiExtraWarriors: 3 },
};

export const MAP_SIZES = {
  small:    { id: 'small',    name: '小地图 (40×26)',   width: 40, height: 26 },
  standard: { id: 'standard', name: '标准大世界 (54×34)', width: 54, height: 34 },
  large:    { id: 'large',    name: '宏伟大陆 (68×42)', width: 68, height: 42 },
  huge:     { id: 'huge',     name: '史诗巨图 (84×52)', width: 84, height: 52 },
};

export class GameState {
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
