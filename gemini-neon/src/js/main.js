// 《文明6 3D便携版》主控制器：WebGL 3D 镜头操控、全兵种 3D 渲染联动、Mac 触控板手势与回合驱动

import {
  hexKey, hexDistance, getNeighbors, computeReachableTiles, reconstructPath, findPathToHex, estimatePathTurns,
} from './core/hex.js';
import { sound } from './core/audio.js';
import { UNITS } from './data/entities.js';
import { TECH_LIST } from './data/techs.js';
import { CIVIC_LIST } from './data/civics.js';
import { GameState } from './engine/gameState.js';
import { AIController } from './ai/aiController.js';
import { calcCombatPreview, getValidPlacementTiles } from './engine/rules.js';
import { MapRenderer } from './renderer/glRenderer3D.js';
import { UIManager, DesktopStorage } from './ui/uiManager.js';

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
