// 《文明6 桌面复刻版 v2》完整 HUD 与交互弹窗控制器
// 支持 Electron 原生 IPC 本地存档 + HTTP 独立窗口备选存档、6时代科技/市政树、城邦宗主国、伟人招募、万神殿与航天项目

import { CIVILIZATIONS, CIV_LIST } from '../data/civilizations.js';
import { ERAS, TECHS, TECH_LIST } from '../data/techs.js';
import { CIVICS, CIVIC_LIST } from '../data/civics.js';
import { GOVERNMENTS, GOV_LIST, POLICIES, POLICY_LIST } from '../data/policies.js';
import {
  TERRAINS, FEATURES, NATURAL_WONDERS, RESOURCES, IMPROVEMENTS,
  DISTRICTS, BUILDINGS, WONDERS, UNITS, PROMOTIONS,
} from '../data/entities.js';
import { PANTHEONS, GREAT_PEOPLE_POOL, SPACE_PROJECTS } from '../data/worldSystems.js';
import {
  getTileYields, computeCityStats, calcDistrictAdjacency, isResourceVisible,
} from '../engine/rules.js';
import { DIFFICULTIES, MAP_SIZES, GAME_SPEEDS, MAP_TYPES } from '../engine/gameState.js';
import { getLeaderPortraitSVG, LEADER_LORE } from './portraits.js';
import { sound } from '../core/audio.js';
import { hexDistance } from '../core/hex.js';
import { UNIT_CLASS_LABEL } from '../renderer/glRenderer3D.js';

// 统一本地存档适配器：
// 1. 独立窗口模式 (http://127.0.0.1) -> 直接读写文件夹内 saves/*.json
// 2. 直接双击模式 (file://) -> 自动读写浏览器本地存储，并支持一键导出/导入 .json 存档文件
const LS_PREFIX = 'civ6_portable_save::';
function _sanitizeId(name) {
  return String(name || '').trim().replace(/[^a-zA-Z0-9_\-\u4e00-\u9fff]+/g, '_').slice(0, 64) || `save_${Date.now()}`;
}

export const DesktopStorage = {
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

export class UIManager {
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
