// 《万境纪元》浏览器交互层：菜单、地图操作、面板与模态窗口。
import {
  UNITS, BUILDINGS, DISTRICTS, WONDERS, PROJECTS, TECHS, CIVICS, POLICIES,
  FACTIONS, FACTION_LIST, DIFFICULTIES, YIELD_KEYS, YIELD_META, FOCUS_OPTIONS,
  SAVE_KEY, SETTINGS_KEY, GAME_VERSION, MAX_TURNS, VICTORY_ROUTES, VICTORY_LABELS,
  TERRAIN, FEATURES, RESOURCES, IMPROVEMENTS,
} from './data.js';
import * as G from './game.js';
import { takeAITurn } from './ai.js';
import { WorldRenderer, drawMinimap } from './renderer.js';
import { World3D } from './render3d.js';
import * as UI from './ui.js';
import { audio } from './audio.js';
import { key, hexesInRange } from './hex.js';

const $ = (sel, root = document) => root.querySelector(sel);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const raf = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
const REDUCED_MOTION = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

const DEFAULT_SETTINGS = { sound: true, showYields: true, view3d: true, lastFaction: 'yaochuan' };

// 运行期变量（不写入存档）。
let state = null;
let modal = null;
let confirmState = null;
let renderer = null;
let renderer3d = null;
let menuRenderer = null;
let menuState = null;
let renderQueued = false;
let saveTimer = null;
let lastSidebarHTML = '';
let lastSidebarKey = '';
let dragState = null;
let audioStarted = false;

let settings = { ...DEFAULT_SETTINGS };
let ui = {
  screen: 'title',
  selectedUnitId: null,
  selectedCityId: null,
  selectedTileKey: null,
  hoverKey: null,
  reach: null,
  hoverPath: null,
  placement: null,
  cityAttack: null,
  lastEventId: 0,
  objectiveHidden: false,
  victoryShownKey: null,
  processing: false,
  minimapT: null,
  minimapDrag: false,
  pointer: null,
};

// ---------------------------------------------------------------------------
// 本地设置与存档
// ---------------------------------------------------------------------------
function readJSON(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
function loadSettings() {
  const raw = readJSON(SETTINGS_KEY);
  settings = { ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
  if (typeof settings.sound !== 'boolean') settings.sound = true;
  if (typeof settings.showYields !== 'boolean') settings.showYields = true;
  if (typeof settings.view3d !== 'boolean') settings.view3d = true;
  if (!FACTIONS[settings.lastFaction]) settings.lastFaction = 'yaochuan';
}
function persistSettings() { writeJSON(SETTINGS_KEY, settings); }
function readSavePayload() {
  const p = readJSON(SAVE_KEY);
  if (!p || p.version !== 1 || !p.state || typeof p.state !== 'object') return null;
  const s = p.state;
  if (!s.factions || !s.tiles || !s.units || !s.cities || !s.tileOrder || !FACTIONS[s.humanFactionId]) return null;
  return p;
}
function readSaveInfo() {
  const p = readSavePayload();
  if (!p) return null;
  const s = p.state;
  return { savedAt: p.savedAt || null, factionId: s.humanFactionId, turn: s.turn, difficulty: s.difficulty, over: s.over || null };
}
function hasSave() { return !!readSaveInfo(); }
function updateTitleSaveUI() {
  const btn = $('#btn-continue');
  if (!btn) return;
  const info = readSaveInfo();
  btn.disabled = !info;
  const meta = $('#continue-meta');
  if (meta) {
    if (!info) meta.textContent = '尚无存档';
    else {
      const fd = FACTIONS[info.factionId];
      const when = UI.saveDateText(info.savedAt);
      meta.textContent = `${fd.short} · 第 ${Math.min(info.turn, MAX_TURNS)} 回合${when ? ' · ' + when : ''}`;
    }
  }
  btn.title = info ? '载入上一次的自动存档' : '还没有可继续的征程';
}
function saveGame(manual = false) {
  if (!state) return false;
  try {
    const payload = { version: 1, savedAt: new Date().toISOString(), state };
    if (!writeJSON(SAVE_KEY, payload)) throw new Error('storage unavailable');
    updateTitleSaveUI();
    return true;
  } catch (e) {
    if (manual) toast('保存失败：浏览器本地存储不可用。', 'danger');
    return false;
  }
}
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (state && ui.screen === 'game' && !ui.processing) saveGame(false);
  }, 420);
}

// ---------------------------------------------------------------------------
// 通用 UI 工具：toast / confirm / modal
// ---------------------------------------------------------------------------
const TOAST_GLYPH = { info: 'i', good: '✓', warn: '!', danger: '!', science: '研', culture: '文', military: '军', diplomacy: '邦', gold: '金', city: '城', wonder: '✦' };
function toast(text, kind = 'info', ms = 4200) {
  const box = $('#toasts');
  if (!box) return;
  while (box.children.length >= 4) box.firstElementChild?.remove();
  const el = document.createElement('div');
  el.className = `toast kind-${kind}`;
  const ic = document.createElement('span');
  ic.className = 'toast-ic'; ic.textContent = TOAST_GLYPH[kind] || 'i';
  const body = document.createElement('span');
  body.className = 'toast-text'; body.textContent = text;
  el.append(ic, body);
  el.addEventListener('click', () => dismissToast(el), { once: true });
  box.appendChild(el);
  setTimeout(() => dismissToast(el), ms);
}
function dismissToast(el) {
  if (!el || !el.isConnected) return;
  el.classList.add('is-leaving');
  setTimeout(() => el.remove(), 300);
}
function flushEvents() {
  if (!state) return;
  const fresh = state.events.filter((e) => e.id > ui.lastEventId);
  if (!fresh.length) return;
  ui.lastEventId = Math.max(ui.lastEventId, ...fresh.map((e) => e.id));
  for (const e of fresh) if (e.toast) toast(e.text, e.kind || 'info', e.kind === 'danger' || e.kind === 'wonder' ? 5600 : 4300);
}

function askConfirm({ title, text, confirmLabel = '确认', cancelLabel = '取消', danger = false }) {
  return new Promise((resolve) => {
    if (confirmState) settleConfirm(false);
    confirmState = { resolve };
    const root = $('#confirm-root');
    root.innerHTML = `<div class="confirm-card ${danger ? 'is-danger' : ''}" role="alertdialog" aria-modal="true" aria-label="${UI.esc(title)}">
      <div class="confirm-mark">${danger ? '!' : '?'}</div>
      <h3>${UI.esc(title)}</h3><p>${UI.esc(text)}</p>
      <div class="confirm-actions"><button class="btn btn-ghost btn-sm" data-action="confirm-no">${UI.esc(cancelLabel)}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" data-action="confirm-yes">${UI.esc(confirmLabel)}</button></div>
    </div>`;
    root.hidden = false;
    setTimeout(() => root.querySelector('[data-action="confirm-yes"]')?.focus(), 20);
  });
}
function settleConfirm(value) {
  if (!confirmState) return;
  const { resolve } = confirmState;
  confirmState = null;
  const root = $('#confirm-root');
  root.hidden = true; root.innerHTML = '';
  resolve(value);
}

function modalContext() { return { settings, saveInfo: readSaveInfo(), hasSave: hasSave() }; }
function openModal(type, data = {}) {
  modal = { type, ...data, _fresh: true };
  renderModal();
}
function closeModal() {
  if (!modal) return;
  if (modal.type === 'setup' && modal.returnTo === 'victory' && state?.over) {
    modal = { type: 'victory', _fresh: true }; renderModal(); return;
  }
  modal = null;
  const root = $('#modal-root');
  root.hidden = true; root.innerHTML = '';
}
function renderModal() {
  const root = $('#modal-root');
  if (!modal) { root.hidden = true; root.innerHTML = ''; return; }
  const prevBody = root.querySelector('.modal-body');
  const prevScroll = prevBody ? prevBody.scrollTop : 0;
  const fresh = !!modal._fresh;
  delete modal._fresh;
  let html = '';
  try { html = UI.modalHTML(state, modal, modalContext()); }
  catch (err) { console.error(err); html = `<div class="modal modal-small"><div class="modal-body"><h3>窗口无法打开</h3><p class="panel-sub">${UI.esc(String(err.message || err))}</p><div class="modal-foot"><button class="btn btn-primary" data-action="close-modal">关闭</button></div></div></div>`; }
  root.innerHTML = html;
  root.hidden = false;
  const body = root.querySelector('.modal-body');
  if (body && !fresh) body.scrollTop = prevScroll;
}
function hideModalSilently() { modal = null; const root = $('#modal-root'); root.hidden = true; root.innerHTML = ''; }

// ---------------------------------------------------------------------------
// 画面尺寸、菜单预览与屏幕切换
// ---------------------------------------------------------------------------
function showScreen(name) {
  ui.screen = name;
  $('#title-screen').classList.toggle('is-active', name === 'title');
  $('#game-screen').classList.toggle('is-active', name === 'game');
}
function makeRenderers() {
  renderer = new WorldRenderer($('#map-canvas'));
  menuRenderer = new WorldRenderer($('#menu-canvas'));
  try {
    renderer3d = new World3D($('#map3d-canvas'));
    if (renderer3d.ready) renderer3d.camSource = renderer.camera;
    else renderer3d = null;
  } catch (e) {
    console.error('WebGL 3D 初始化失败，将使用平面视图。', e);
    renderer3d = null;
  }
}
function renderMenuBackground() {
  const canvas = $('#menu-canvas');
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return;
  try {
    if (!menuState) menuState = G.newGame({ seed: 'MYRIAD-01', factionId: 'qiwu', difficulty: 'normal' });
    menuRenderer.setSize(rect.width, rect.height, Math.min(2, window.devicePixelRatio || 1));
    menuRenderer.fitToMap(menuState, 0.96);
    // 把大陆中心略微向右偏一点，让左侧的标题有更安静的空间。
    menuRenderer.camera.x = menuRenderer.camera.x - 110 / menuRenderer.camera.zoom;
    menuRenderer.clampCamera();
    menuRenderer.render(menuState, { menu: true, showYields: false });
  } catch (err) {
    console.error('title background failed', err);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b1b25'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}
function resizeGameRenderer() {
  if (!state) return;
  if (renderer.resizeFromClient()) scheduleRender();
  if (renderer3d) renderer3d.resizeFromClient();
}
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    if (state && ui.screen === 'game' && renderer.width > 0 && renderer.height > 0) {
      try {
        const opts = renderOptions();
        renderer.render(state, opts);
        drawMinimapNow();
        if (settings.view3d && renderer3d && renderer3d.ready) renderer3d.render(state, opts);
        update3DMapLabels();
      } catch (err) { console.error('map render failed', err); }
    }
  });
}
function renderOptions() {
  const sel = getSelectedKey();
  const placement = ui.placement ? { tiles: ui.placement.tiles, districtId: ui.placement.districtId } : null;
  let attackHighlights = null;
  if (ui.cityAttack) attackHighlights = Object.fromEntries(ui.cityAttack.targets.map((k) => [k, true]));
  return {
    showYields: settings.showYields, hoverKey: ui.hoverKey,
    selectedUnitId: ui.selectedUnitId, selectedCityId: ui.selectedCityId, selectedKey: sel,
    reach: ui.reach, hoverPath: ui.hoverPath, placement, attackHighlights,
  };
}
function drawMinimapNow() {
  if (!state || ui.screen !== 'game') return;
  const info = { x: renderer.camera.x, y: renderer.camera.y, zoom: renderer.camera.zoom, width: renderer.width, height: renderer.height };
  const t = drawMinimap($('#minimap'), state, info);
  if (t) ui.minimapT = t;
}
// 3D 地图上的 HTML 叠加标签：地块产出、资源/奢侈品、古村与同格队伍徽记。
// 独立于 Three.js 画布更新，保持文字水平、清晰、可点击。
function update3DMapLabels() {
  const layer = $('#map3d-label-layer');
  if (!layer) return;
  if (!is3DView() || !state || ui.screen !== 'game') {
    if (layer.innerHTML) layer.innerHTML = '';
    layer.hidden = true;
    return;
  }
  layer.hidden = false;
  const h = state.humanFactionId;
  const f = state.factions[h];
  const W = renderer3d.width, H = renderer3d.height;
  if (W < 10 || H < 10) { layer.innerHTML = ''; return; }
  const visible = renderer3d.visible || {};
  const html = [];
  const inside = (p) => p && p.x > -50 && p.y > -40 && p.x < W + 50 && p.y < H + 50;
  const shown = new Set();
  for (const tk of Object.keys(visible)) {
    if (!visible[tk]) continue;
    shown.add(tk);
    const tile = state.tiles[tk]; if (!tile) continue;
    const p = renderer3d.projectTileTop(tile); if (!inside(p)) continue;
    let yieldHtml = '', resHtml = '';
    const zoom = renderer.camera.zoom || 0.86;
    if (settings.showYields && zoom >= 0.78) {
      const y = G.displayTileYields(state, tile);
      const ks = YIELD_KEYS.filter((k) => y[k] > 0.0001);
      if (ks.length) yieldHtml = `<span class="tile3d-yields" title="${UI.esc(ks.map((k) => `${YIELD_META[k].name} +${y[k]}`).join(' · '))}">${ks.map((k) => `<i style="--c:${YIELD_META[k].color}">${YIELD_META[k].glyph}</i>`).join('')}</span>`;
    }
    if (tile.resource) {
      const r = RESOURCES[tile.resource];
      const showName = tk === ui.hoverKey || zoom >= 1.28;
      resHtml = `<span class="tile3d-resource ${r.category === 'luxury' ? 'is-luxury' : ''} ${showName ? 'show-name' : ''}" style="--rc:${r.color}" title="${UI.esc((r.categoryName || '') + ' · ' + r.desc)}"><b>${r.glyph}</b><span class="res-name">${UI.esc(r.name)}</span>${r.category === 'luxury' ? '<em>奢</em>' : ''}</span>`;
    }
    if (yieldHtml || resHtml) html.push(`<div class="tile3d-info" style="left:${p.x.toFixed(1)}px;top:${(p.y + 8).toFixed(1)}px">${resHtml}${yieldHtml}</div>`);
  }
  // 古村：即使当前不在视野里，只要是已探索过的，也保留位置提示。
  for (const v of state.villages || []) {
    if (v.visited) continue;
    const tk = key(v.q, v.r);
    if (!f.explored[tk]) continue;
    const tile = state.tiles[tk]; if (!tile) continue;
    const p = renderer3d.projectTileTop(tile, 0.38); if (!inside(p)) continue;
    html.push(`<div class="tile3d-village" style="left:${p.x.toFixed(1)}px;top:${(p.y - 6).toFixed(1)}px" title="中立古村：单位踏足可获得一次奖励"><b>村</b>古村</div>`);
  }
  // 同格多支我方队伍的循环切换徽记（必须能接收点击，所以是 button）。
  const stacks = {};
  for (const u of state.units) {
    if (u.factionId !== h) continue;
    const tk = key(u.q, u.r);
    if (!visible[tk]) continue;
    (stacks[tk] ||= []).push(u);
  }
  for (const [tk, us] of Object.entries(stacks)) {
    if (us.length < 2) continue;
    const p = renderer3d.projectTileTop(state.tiles[tk], 0.55); if (!inside(p)) continue;
    const labels = us.map((u) => UNITS[u.type].name).join(' / ');
    html.push(`<button class="map3d-stack" data-action="cycle-stack" data-key="${tk}" style="left:${(p.x + 20).toFixed(1)}px;top:${(p.y + 6).toFixed(1)}px" title="同格队伍：${UI.esc(labels)} · 点击循环切换">⇄ ${us.length} 队</button>`);
  }
  layer.innerHTML = html.join('');
}

// ---------------------------------------------------------------------------
// 计算与选择缓存
// ---------------------------------------------------------------------------
function getSelectedKey() {
  if (ui.selectedUnitId) { const u = G.getUnit(state, ui.selectedUnitId); if (u) return key(u.q, u.r); }
  if (ui.selectedCityId) { const c = G.getCity(state, ui.selectedCityId); if (c) return key(c.q, c.r); }
  if (ui.selectedTileKey) return ui.selectedTileKey;
  return null;
}
function refreshSelectionCaches() {
  if (!state) return;
  const h = state.humanFactionId;
  if (ui.selectedUnitId) {
    const u = G.getUnit(state, ui.selectedUnitId);
    if (!u || u.factionId !== h) { ui.selectedUnitId = null; ui.reach = null; }
    else if (!ui.placement) ui.reach = G.computeReachable(state, u);
  }
  if (ui.selectedCityId) {
    const c = G.getCity(state, ui.selectedCityId);
    if (!c || c.factionId !== h) ui.selectedCityId = null;
  }
  if (ui.selectedTileKey && !state.tiles[ui.selectedTileKey]) ui.selectedTileKey = null;
  if (!ui.selectedUnitId && !ui.selectedCityId && !ui.selectedTileKey && !ui.placement) ui.reach = null;
  if (!ui.selectedUnitId) ui.reach = null;
  if (ui.cityAttack) {
    const c = G.getCity(state, ui.cityAttack.cityId);
    if (!c || c.factionId !== h || c.attackUsed) ui.cityAttack = null;
    else {
      const targets = G.getCityAttackTargets(state, c);
      if (!targets.length) ui.cityAttack = null; else ui.cityAttack.targets = targets;
    }
  }
}
function validateSelection() {
  if (!state) return;
  const h = state.humanFactionId;
  if (ui.selectedUnitId) { const u = G.getUnit(state, ui.selectedUnitId); if (!u || u.factionId !== h) ui.selectedUnitId = null; }
  if (ui.selectedCityId) { const c = G.getCity(state, ui.selectedCityId); if (!c || c.factionId !== h) ui.selectedCityId = null; }
  if (ui.selectedTileKey && !state.tiles[ui.selectedTileKey]) ui.selectedTileKey = null;
  if (ui.placement) {
    const c = G.getCity(state, ui.placement.cityId);
    if (!c || c.factionId !== h) ui.placement = null;
  }
  refreshSelectionCaches();
}
function clearModeCaches() {
  ui.cityAttack = null; ui.placement = null; ui.cityAttack = null;
  ui.hoverPath = null;
}
function selectUnit(id, { center = false } = {}) {
  if (!state) return;
  const u = G.getUnit(state, id);
  if (!u) return;
  if (u.factionId !== state.humanFactionId) { selectTile(key(u.q, u.r)); return; }
  ui.selectedUnitId = id; ui.selectedCityId = null; ui.selectedTileKey = null;
  ui.cityAttack = null; ui.placement = null; ui.hoverPath = null;
  if (center) renderer.centerOnTile(u.q, u.r);
  refreshSelectionCaches();
  renderAll();
}
function selectCity(id, { center = false } = {}) {
  if (!state) return;
  const c = G.getCity(state, id);
  if (!c) return;
  if (c.factionId !== state.humanFactionId) { selectTile(key(c.q, c.r)); return; }
  ui.selectedUnitId = null; ui.selectedCityId = id; ui.selectedTileKey = null;
  ui.cityAttack = null; ui.placement = null; ui.hoverPath = null;
  if (center) renderer.centerOnTile(c.q, c.r);
  refreshSelectionCaches();
  renderAll();
}
function selectTile(tk) {
  if (!state || !state.tiles[tk]) return;
  ui.selectedUnitId = null; ui.selectedCityId = null; ui.selectedTileKey = tk;
  ui.cityAttack = null; ui.placement = null; ui.hoverPath = null;
  refreshSelectionCaches();
  renderAll();
}
function clearSelection() {
  ui.selectedUnitId = null; ui.selectedCityId = null; ui.selectedTileKey = null;
  ui.cityAttack = null; ui.reach = null; ui.hoverPath = null;
  renderAll();
}
function nextFrame() { return new Promise((resolve) => requestAnimationFrame(() => resolve())); }

// ---------------------------------------------------------------------------
// 主界面重绘
// ---------------------------------------------------------------------------
function applyFactionTheme() {
  const def = FACTIONS[state.humanFactionId];
  const root = document.documentElement.style;
  root.setProperty('--faction', def.color); root.setProperty('--faction-deep', def.deep);
  root.setProperty('--faction-light', def.light); root.setProperty('--faction-ink', def.ink);
}
function renderAll() {
  if (!state || ui.screen !== 'game') return;
  const h = state.humanFactionId;
  const f = state.factions[h];
  const def = FACTIONS[h];
  applyFactionTheme();
  const seal = $('#brand-seal');
  seal.textContent = def.glyph;
  seal.title = `${def.name}：${def.traitName}`;
  $('#faction-name').textContent = def.name;
  $('#era-label').textContent = UI.eraName(state.turn);
  $('#turn-label').textContent = `第 ${Math.min(state.turn, state.maxTurns)} / ${state.maxTurns} 回合`;
  $('#top-resources').innerHTML = UI.topResourcesHTML(state);
  $('#trackers').innerHTML = UI.trackersHTML(state);
  const objEl = $('#objective-card');
  const objHtml = UI.objectiveHTML(state, ui);
  objEl.innerHTML = objHtml;
  objEl.hidden = !objHtml;
  renderSidebar();
  renderEndTurn();
  renderPlacementBanner();
  const yBtn = $('#toggle-yields-btn');
  if (yBtn) { yBtn.classList.toggle('is-on', !!settings.showYields); yBtn.setAttribute('aria-pressed', settings.showYields ? 'true' : 'false'); }
  const v3Btn = $('#toggle-view3d-btn');
  if (v3Btn) { v3Btn.classList.toggle('is-on', !!settings.view3d); v3Btn.setAttribute('aria-pressed', settings.view3d ? 'true' : 'false'); }
  ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null; ui.pointer = null; hideTooltip();
  scheduleRender();
  void f;
}
function renderSidebar() {
  const el = $('#panel-content');
  if (!state) { el.innerHTML = ''; lastSidebarHTML = ''; lastSidebarKey = ''; return; }
  const pk = ui.placement ? `placement:${ui.placement.cityId}:${ui.placement.districtId}` : (ui.cityAttack ? `attack:${ui.cityAttack.cityId}` : (ui.selectedUnitId ? `unit:${ui.selectedUnitId}` : (ui.selectedCityId ? `city:${ui.selectedCityId}` : (ui.selectedTileKey ? `tile:${ui.selectedTileKey}` : 'world'))));
  const html = UI.sidebarHTML(state, ui);
  if (html !== lastSidebarHTML || pk !== lastSidebarKey) {
    const keep = pk === lastSidebarKey;
    const scroll = el.scrollTop;
    el.innerHTML = html;
    lastSidebarHTML = html; lastSidebarKey = pk;
    el.scrollTop = keep ? scroll : 0;
  } else if (el.innerHTML === '') {
    el.innerHTML = html;
  }
}
function renderEndTurn() {
  const btn = $('#end-turn'); const hint = $('#end-hint');
  if (!btn || !state) return;
  const h = state.humanFactionId;
  if (ui.processing) {
    btn.disabled = true; btn.classList.remove('has-pending');
    btn.innerHTML = `<span class="end-turn-main"><span class="spinner-inline" aria-hidden="true"></span> 万邦行动中</span><span class="end-turn-sub">…</span>`;
    hint.textContent = '其他文明正在行动，回合尚未结束';
    return;
  }
  if (state.over) {
    btn.disabled = true; btn.classList.remove('has-pending');
    btn.innerHTML = `<span class="end-turn-main">纪元已终章</span><span class="end-turn-sub">终</span>`;
    hint.textContent = '关闭终局画面可查看地图，或回到标题再启新程';
    return;
  }
  const pending = G.getFactionUnits(state, h).filter((u) => u.movesLeft > 0 && !u.fortified).length;
  btn.disabled = false;
  btn.classList.toggle('has-pending', pending > 0);
  btn.innerHTML = `<span class="end-turn-main">结束回合${pending > 0 ? `<span class="end-pending" aria-label="${pending} 支队伍仍可行动">${pending}</span>` : ''}</span><span class="end-turn-sub">ENTER</span>`;
  hint.textContent = pending > 0 ? `还有 ${pending} 支队伍可行动 · 仍可直接结束回合` : '所有队伍已就绪 · 按 Enter 结束回合';
}
function renderPlacementBanner() {
  const el = $('#placement-banner');
  if (!el) return;
  if (ui.placement) {
    const def = DISTRICTS[ui.placement.districtId];
    el.hidden = false;
    el.className = 'placement-banner is-placement';
    el.innerHTML = `<span class="placement-glyph" style="--pc:${def.color}">${def.glyph}</span><div class="placement-text"><b>为「${def.name}」选址</b><small>${UI.esc(def.desc)}</small></div><button class="btn btn-ghost btn-tiny" data-action="cancel-placement">取消 <kbd>Esc</kbd></button>`;
  } else if (ui.cityAttack) {
    const c = G.getCity(state, ui.cityAttack.cityId);
    el.hidden = false;
    el.className = 'placement-banner is-attack';
    el.innerHTML = `<span class="placement-glyph">射</span><div class="placement-text"><b>${c ? UI.esc(c.name) : '城市'} · 城防射击</b><small>选择 2 格高亮范围内的敌方单位。每回合一次，不会遭到反击。</small></div><button class="btn btn-ghost btn-tiny" data-action="cancel-city-attack">取消 <kbd>Esc</kbd></button>`;
  } else {
    el.hidden = true; el.className = 'placement-banner'; el.innerHTML = '';
  }
}
function invalidateHover() {
  ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null; ui.pointer = null;
  hideTooltip();
}

// ---------------------------------------------------------------------------
// 地图提示（悬停）
// ---------------------------------------------------------------------------
function describeTileForApp(tile) {
  // 与图鉴模块一致的简短地块名。
  const t = TERRAIN[tile.terrain];
  if (t.water || t.mountain) return t.name;
  return `${t.name}${tile.hills ? '丘陵' : ''}${tile.feature ? ' · ' + FEATURES[tile.feature].name : ''}`;
}
function tileYieldsForPanel(tile, tk) {
  const city = G.getCityAt(state, tk);
  if (tile.district && tile.district.complete && city) return G.getDistrictYields(state, city, tile).yields;
  return G.displayTileYields(state, tile);
}
function tooltipHTML(tile, tk) {
  const h = state.humanFactionId;
  const explored = state.factions[h].explored[tk];
  if (!explored) return `<div class="tt-head"><b>未探明之地</b></div><p class="tt-note">派出单位靠近，才能将它写入你的地图。</p>`;
  const owner = tile.owner ? FACTIONS[tile.owner] : null;
  let html = `<div class="tt-head"><b>${UI.esc(describeTileForApp(tile))}</b>${owner ? `<span style="color:${owner.color}">${owner.short}</span>` : ''}</div>`;
  if (ui.placement && ui.placement.tiles.includes(tk)) {
    const def = DISTRICTS[ui.placement.districtId];
    const city = G.getCity(state, ui.placement.cityId);
    const pv = G.previewDistrictYields(state, city, ui.placement.districtId, tk);
    html += `<div class="tt-placement"><b>在此建造「${def.name}」</b><span>${UI.yieldChips(pv.yields, 'plain tt')}</span><small>${UI.esc(def.adjacency || def.desc)}</small></div>`;
  } else {
    html += `<div class="tt-yields">${UI.yieldChips(tileYieldsForPanel(tile, tk), 'plain tt')}</div>`;
  }
  const bits = [];
  if (tile.resource) { const rd = RESOURCES[tile.resource]; bits.push(`<span class="tt-res"><i>${rd.glyph}</i>${UI.esc(rd.name)}${rd.category === 'luxury' ? ' · 奢侈品' : rd.category === 'mineral' ? ' · 矿产' : ' · 粮食加成'}</span>`); }
  if ((state.villages || []).some((v) => !v.visited && v.q === tile.q && v.r === tile.r)) bits.push('<span>古村 · 单位踏足可获一次奖励</span>');
  if (tile.improvement) bits.push(`<span>改良 · ${UI.esc(IMPROVEMENTS[tile.improvement].name)}</span>`);
  if (tile.district) bits.push(`<span>${UI.esc(DISTRICTS[tile.district.type].name)}${tile.district.complete ? '' : ' · 施工中'}</span>`);
  if (tile.river) bits.push('<span>临河</span>');
  if (bits.length) html += `<div class="tt-tags">${bits.join('')}</div>`;
  if (ui.selectedUnitId && ui.reach?.attackTargets?.[tk]) {
    const u = G.getUnit(state, ui.selectedUnitId);
    if (u) {
      const info = G.getAttackInfo(state, u, tk);
      if (info.valid) {
        let txt = `${info.ranged ? '远程' : '近战'}攻击 · 预计伤害 <b>${info.dmgMin}–${info.dmgMax}</b>`;
        if (info.targetType === 'city') txt += ` · 城防 ${Math.ceil(info.city.hp)} / ${info.targetMaxHp}`;
        else txt += ` · 目标生命 ${Math.ceil(info.unit.hp)}`;
        if (info.counterMax > 0) txt += ` · 预计反击 ${info.counterMin}–${info.counterMax}`;
        else txt += ' · 不会遭到反击';
        if (info.targetType === 'city' && info.likelyFalls && !info.ranged) txt += ' · 可占领';
        else if (info.likelyFalls) txt += info.ranged && info.targetType === 'city' ? ' · 可击穿城防' : ' · 预计击败';
        html += `<div class="tt-combat">${txt}</div>`;
      }
    }
  } else if (ui.cityAttack?.targets.includes(tk)) {
    html += `<div class="tt-combat">点击此处进行城防射击</div>`;
  }
  if (G.getCityAt(state, tk)) html += `<p class="tt-note">点击城市横幅可进入城市管理。</p>`;
  return html;
}
function hideTooltip() {
  const el = $('#map-tooltip');
  if (el) el.hidden = true;
}
function showTooltip(tile, tk) {
  if (ui.processing || modal) { hideTooltip(); return; }
  const el = $('#map-tooltip');
  const sig = `${tk}|${ui.selectedUnitId || ''}|${ui.cityAttack?.cityId || ''}|${ui.placement?.districtId || ''}|${ui.reach?.attackTargets?.[tk] ? 'a' : ''}`;
  if (el.dataset.sig !== sig) { el.innerHTML = tooltipHTML(tile, tk); el.dataset.sig = sig; }
  el.hidden = false;
  if (ui.pointer) {
    const area = $('#map-area');
    const W = area.clientWidth, H = area.clientHeight;
    const tw = el.offsetWidth, th = el.offsetHeight;
    const px = Number.isFinite(ui.pointer.clientX) ? ui.pointer.clientX : ui.pointer.sx;
    const py = Number.isFinite(ui.pointer.clientY) ? ui.pointer.clientY : ui.pointer.sy;
    let x = px + 20, y = py + 22;
    if (x + tw > W - 10) x = px - tw - 18;
    if (y + th > H - 12) y = py - th - 16;
    el.style.left = `${Math.max(8, x)}px`; el.style.top = `${Math.max(8, y)}px`;
  }
}

// ---------------------------------------------------------------------------
// 音频同步
// ---------------------------------------------------------------------------
function syncAudio() {
  if (settings.sound) audio.enable();
  else audio.disable();
}
function ensureAudioUnlocked() {
  if (settings.sound && !audio.ctx) audio.enable();
}

// ---------------------------------------------------------------------------
// 新游戏、继续、回到标题
// ---------------------------------------------------------------------------
function resetUIForNewView() {
  ui = {
    screen: 'game', selectedUnitId: null, selectedCityId: null, selectedTileKey: null,
    hoverKey: null, reach: null, hoverPath: null, placement: null, cityAttack: null,
    lastEventId: 0, objectiveHidden: false, victoryShownKey: null, processing: false,
    minimapT: null, minimapDrag: false, pointer: null, hoverSig: null,
  };
  lastSidebarHTML = ''; lastSidebarKey = '';
  hideTooltip();
}
function showLoading(title, sub) {
  $('#loading-title').textContent = title || '正在编织大陆';
  $('#loading-sub').textContent = sub || '';
  const l = $('#loading'); l.hidden = false;
}
function hideLoading() { const l = $('#loading'); l.hidden = true; }
async function startNewGame(seed, factionId, difficulty) {
  hideModalSilently();
  if (confirmState) settleConfirm(false);
  showLoading('正在编织大陆', `种子「${seed}」· 抬升山脉、引河入海，寻找八方的起跑线……`);
  await nextFrame();
  await sleep(REDUCED_MOTION ? 90 : 520);
  let next;
  try { next = G.newGame({ seed, factionId, difficulty }); }
  catch (err) {
    console.error(err); hideLoading();
    toast('无法生成这个世界，请换一个种子再试。', 'danger');
    return false;
  }
  state = next;
  resetUIForNewView();
  settings.lastFaction = factionId; persistSettings();
  syncAudio();
  showScreen('game');
  await nextFrame();
  renderer.resizeFromClient();
  const h = state.humanFactionId;
  const settler = state.units.find((u) => u.factionId === h && u.type === 'settler') || state.units.find((u) => u.factionId === h);
  renderer.camera.zoom = 0.86;
  if (settler) renderer.centerOnTile(settler.q, settler.r);
  ui.lastEventId = state.nextEventId - 1;
  if (settler) { ui.selectedUnitId = settler.id; refreshSelectionCaches(); }
  hideLoading();
  renderAll();
  saveGame(false);
  openModal('welcome');
  return true;
}
async function continueGame() {
  if (ui.processing) return;
  const payload = readSavePayload();
  if (!payload) { updateTitleSaveUI(); return; }
  showLoading('正在展开旧卷', '把城市、旗帜与山河重新铺回桌面……');
  await nextFrame(); await sleep(REDUCED_MOTION ? 60 : 280);
  const loaded = payload.state;
  // 兼容处理：补齐可能缺失的运行期字段。
  if (!Array.isArray(loaded.events)) loaded.events = [];
  if (!loaded.stats) loaded.stats = { battles: 0 };
  if (!loaded.wonders) loaded.wonders = {};
  if (!loaded.capitalsOriginal) loaded.capitalsOriginal = {};
  state = loaded;
  resetUIForNewView();
  syncAudio();
  showScreen('game');
  await nextFrame();
  renderer.resizeFromClient();
  const h = state.humanFactionId;
  const cap = G.getCity(state, state.factions[h].capitalCityId) || G.getFactionCities(state, h)[0] || state.units.find((u) => u.factionId === h);
  renderer.camera.zoom = 0.86;
  if (cap) renderer.centerOnTile(cap.q, cap.r);
  ui.lastEventId = state.nextEventId - 1;
  hideLoading();
  renderAll();
  if (state.over) { ui.victoryShownKey = null; maybeShowVictory(); }
  else { toast('征程继续。山河仍旧记得你的名字。', 'info', 2800); }
}
function goTitle() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  hideModalSilently();
  if (confirmState) settleConfirm(false);
  hideLoading();
  ui.processing = false;
  document.body.classList.remove('is-processing');
  $('#ai-overlay').hidden = true;
  $('#toasts').innerHTML = '';
  state = null;
  resetUIForNewView();
  ui.screen = 'title';
  showScreen('title');
  updateTitleSaveUI();
  renderMenuBackground();
}

// ---------------------------------------------------------------------------
// 放置与城防射击模式
// ---------------------------------------------------------------------------
function beginPlacement(cityId, districtId) {
  const city = G.getCity(state, cityId);
  if (!city || city.factionId !== state.humanFactionId) return;
  const spots = G.getDistrictPlacementTiles(state, city, districtId);
  if (!spots.length) { toast('本城当前没有可用的区域地块。', 'warn'); return; }
  hideModalSilently();
  ui.placement = { cityId, districtId, tiles: spots.map((s) => s.key) };
  ui.cityAttack = null; ui.selectedUnitId = null; ui.selectedCityId = null; ui.selectedTileKey = null;
  ui.reach = null; ui.hoverPath = null;
  renderAll();
  toast(`请为「${DISTRICTS[districtId].name}」选择一块高亮地块；按 Esc 取消。`, 'info', 3200);
}
function cancelPlacement() {
  if (!ui.placement) return;
  ui.placement = null;
  renderAll();
}
function beginCityAttack(cityId) {
  const city = G.getCity(state, cityId);
  if (!city || city.factionId !== state.humanFactionId) return;
  const targets = G.getCityAttackTargets(state, city);
  if (city.attackUsed) { toast('本回合城防已经射击过了。', 'info'); return; }
  if (!targets.length) { toast('射程内没有敌方单位。', 'info'); return; }
  ui.cityAttack = { cityId, targets };
  ui.selectedCityId = cityId; ui.selectedUnitId = null; ui.selectedTileKey = null;
  ui.reach = null; ui.placement = null; ui.hoverPath = null;
  renderAll();
  toast('选择 2 格范围内的敌方单位；按 Esc 取消。', 'info', 3000);
}
function cancelCityAttack() {
  if (!ui.cityAttack) return;
  ui.cityAttack = null;
  renderAll();
}
function randomSeed() {
  const words = ['星历', '晨雾', '远潮', '赤霞', '霜原', '青岚', '流火', '镜海', '长风', '新月', '暮雪', '归帆'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}-${Math.floor(1000 + Math.random() * 9000)}`;
}
function openSetupModal({ returnTo = null } = {}) {
  const fid = settings.lastFaction && FACTIONS[settings.lastFaction] ? settings.lastFaction : 'yaochuan';
  const diff = state?.difficulty || 'normal';
  modal = { type: 'setup', factionId: fid, difficulty: diff, seed: randomSeed(), returnTo, _fresh: true };
  renderModal();
}
function syncSetupSeed() {
  if (modal?.type !== 'setup') return;
  const inp = $('#seed-input');
  if (inp) modal.seed = inp.value;
}
async function handleStartSetup() {
  if (!modal || modal.type !== 'setup') return;
  syncSetupSeed();
  let seed = String(modal.seed || '').trim();
  if (!seed) seed = randomSeed();
  if (seed.length > 28) seed = seed.slice(0, 28);
  const info = readSaveInfo();
  if (info && !info.over && !(state && state.over)) {
    const ok = await askConfirm({ title: '覆盖现有征程？', text: `已有一局进行中的存档（${FACTIONS[info.factionId]?.short || ''}，第 ${info.turn} 回合）。开始新纪元会用新世界替换它。`, confirmLabel: '开始新纪元', cancelLabel: '留在当前存档' });
    if (!ok) return;
  }
  await startNewGame(seed, modal.factionId || 'yaochuan', modal.difficulty || 'normal');
}

function maybeShowVictory() {
  if (!state?.over) return;
  const o = state.over;
  const k = `${o.type}:${o.winnerId ?? 'none'}:${o.turn ?? state.turn}:${o.loserId ?? ''}`;
  if (ui.victoryShownKey === k) return;
  ui.victoryShownKey = k;
  const humanWon = o.winnerId === state.humanFactionId;
  if (settings.sound && audio.ready) audio.sfx(humanWon ? 'victory' : 'error');
  openModal('victory');
}
function afterAction() {
  if (!state) return;
  G.evaluateBoosts(state, state.humanFactionId);
  validateSelection();
  refreshSelectionCaches();
  flushEvents();
  renderAll();
  scheduleSave();
  maybeShowVictory();
}

function focusNextActionable() {
  if (!state || state.over || ui.processing) return;
  const cur = ui.selectedUnitId && G.getUnit(state, ui.selectedUnitId) ? ui.selectedUnitId : null;
  const id = G.nextActionableUnitId(state, cur);
  if (!id) { toast('目前没有其他可行动的队伍。按 Enter 结束回合。', 'info', 2400); return; }
  const u = G.getUnit(state, id);
  if (!u) return;
  renderer.centerOnTile(u.q, u.r);
  selectUnit(id);
}
function tryFoundCity() {
  if (!state || state.over || ui.processing) return;
  const u = ui.selectedUnitId ? G.getUnit(state, ui.selectedUnitId) : null;
  if (!u) { toast('先选中一名开拓者。', 'info', 2200); return; }
  if (u.type !== 'settler') { toast('只有开拓者可以建立城市。', 'info', 2400); return; }
  const res = G.foundCity(state, u.id);
  if (!res.ok) { toast(res.reason, 'warn'); return; }
  audio.sfx('chime');
  ui.selectedUnitId = null;
  ui.selectedCityId = res.city.id; ui.selectedTileKey = null; ui.reach = null;
  afterAction();
  if (!state.over) openModal('city', { cityId: res.city.id, filter: 'all' });
}
function toggleYieldsSetting() {
  settings.showYields = !settings.showYields;
  persistSettings();
  if (settings.sound && audio.ready) audio.sfx('click');
  renderAll();
  if (modal?.type === 'menu') renderModal();
}
// ---------------------------------------------------------------------------
// 3D / 平面视角切换。3D 由 render3d.js 的 WebGL 场景负责；平面继续使用 2D Canvas。
// ---------------------------------------------------------------------------
function applyViewMode(resize = true) {
  const area = $('#map-area');
  if (!area) return;
  area.classList.toggle('view-3d', !!settings.view3d);
  if (renderer3d) renderer3d.setEnabled(!!settings.view3d);
  if (resize && renderer && state && ui.screen === 'game') {
    requestAnimationFrame(() => {
      if (!state) return;
      if (renderer3d) renderer3d.resizeFromClient();
      renderer.clampCamera();
      scheduleRender();
    });
  }
}
function toggleView3dSetting() {
  settings.view3d = !settings.view3d;
  persistSettings();
  if (settings.sound && audio.ready) audio.sfx('click');
  applyViewMode(true);
  renderAll();
  if (modal?.type === 'menu') renderModal();
}
function clientToCanvasLocal(clientX, clientY) {
  const area = $('#map-area');
  const ar = area.getBoundingClientRect();
  const areaX = clientX - ar.left, areaY = clientY - ar.top;
  // 2D 平面画布铺满 map-area，局部坐标即区域坐标；3D 走 WebGL 射线拾取，不使用这里的坐标。
  return { sx: areaX, sy: areaY, areaX, areaY };
}
function centerOnCapital() {
  if (!state) return;
  const h = state.humanFactionId;
  const c = G.getCity(state, state.factions[h].capitalCityId) || G.getFactionCities(state, h)[0];
  if (!c) { toast('你还没有可以定位的城市。', 'info', 2200); return; }
  renderer.centerOnTile(c.q, c.r);
  scheduleRender();
}
function zoomBy(factor) {
  if (!renderer || !state) return;
  renderer.zoomAt(factor, renderer.width / 2, renderer.height / 2);
  scheduleRender();
}

function playerDoFortify() {
  if (!ui.selectedUnitId) return;
  const res = G.fortifyUnit(state, ui.selectedUnitId);
  if (!res.ok) toast(res.reason, 'info', 2200); else afterAction();
}
function playerDoHeal() {
  if (!ui.selectedUnitId) return;
  const res = G.healUnit(state, ui.selectedUnitId);
  if (!res.ok) toast(res.reason, 'info', 2200); else { audio.sfx('chime'); afterAction(); }
}
function playerDoSkip() {
  if (!ui.selectedUnitId) return;
  const prev = ui.selectedUnitId;
  const res = G.skipUnit(state, prev);
  if (!res.ok) return;
  afterAction();
}

// ---------------------------------------------------------------------------
// 回合进行：其他文明依次行动 → 世界结算 → 新回合
// ---------------------------------------------------------------------------
function updateAIOverlay(currentId = null) {
  if (!state) return;
  const list = FACTION_LIST.filter((fid) => fid !== state.humanFactionId);
  const idx = list.indexOf(currentId);
  $('#ai-overlay-title').textContent = currentId ? `${FACTIONS[currentId].name} 正在行动` : '万邦正在行动';
  $('#ai-overlay-sub').textContent = currentId ? `${FACTIONS[currentId].epithet}的旗帜正在移动……` : '世界正在他们手中改变……';
  $('#ai-overlay-flags').innerHTML = list.map((fid, i) => {
    const dead = state.factions[fid].eliminated;
    const cls = dead ? 'is-out' : i < idx ? 'is-done' : i === idx ? 'is-current' : '';
    return `<span class="ai-flag ${cls}" style="--af:${FACTIONS[fid].color}">${FACTIONS[fid].glyph}</span>`;
  }).join('');
}
async function requestEndTurn() {
  if (!state || state.over || ui.processing || modal) return;
  const pending = G.getFactionUnits(state, state.humanFactionId).filter((u) => u.movesLeft > 0 && !u.fortified);
  if (pending.length) {
    const ok = await askConfirm({
      title: '仍有队伍可以行动',
      text: `还有 ${pending.length} 支队伍本回合没有收到指令。现在结束回合，它们会留在原地。`,
      confirmLabel: '结束回合', cancelLabel: '继续行动',
    });
    if (!ok) { focusNextActionable(); return; }
  }
  await runRound();
}
async function runRound() {
  if (!state || state.over || ui.processing) return;
  if (confirmState) settleConfirm(false);
  const backup = JSON.stringify(state);
  const overlay = $('#ai-overlay');
  ui.processing = true; document.body.classList.add('is-processing'); overlay.hidden = false;
  ui.placement = null; ui.cityAttack = null; invalidateHover();
  hideModalSilently();
  updateAIOverlay(null);
  renderAll();
  try {
    await sleep(REDUCED_MOTION ? 40 : 240);
    for (const fid of FACTION_LIST) {
      if (fid === state.humanFactionId || state.factions[fid].eliminated || state.over) continue;
      updateAIOverlay(fid);
      await sleep(REDUCED_MOTION ? 15 : 190);
      takeAITurn(state, fid);
      flushEvents();
      validateSelection(); refreshSelectionCaches();
      renderAll();
      await sleep(REDUCED_MOTION ? 15 : 190);
      if (state.over) break;
    }
    if (!state.over) { G.resolveRound(state); flushEvents(); }
    ui.processing = false; document.body.classList.remove('is-processing'); overlay.hidden = true;
    validateSelection(); refreshSelectionCaches();
    flushEvents(); renderAll();
    saveGame(false);
    if (state.over) maybeShowVictory();
  } catch (err) {
    console.error('round failed', err);
    state = JSON.parse(backup);
    ui.processing = false; document.body.classList.remove('is-processing'); overlay.hidden = true;
    ui.lastEventId = state.nextEventId - 1;
    validateSelection(); refreshSelectionCaches();
    renderAll();
    toast('回合结算出现异常，已回滚到本回合开始。', 'danger', 6500);
  }
}

// ---------------------------------------------------------------------------
// 地图鼠标、键盘与悬停
// ---------------------------------------------------------------------------
function canvasCoords(e) {
  return clientToCanvasLocal(e.clientX, e.clientY);
}
function resolvePointer(sx, sy) {
  const hit = renderer.hitTest(sx, sy);
  if (hit) {
    if (hit.type === 'city') { const c = G.getCity(state, hit.id); if (c) { const tile = state.tiles[key(c.q, c.r)]; if (tile) return { tile, tk: key(c.q, c.r), hit }; } }
    else if (hit.type === 'unit') { const u = G.getUnit(state, hit.id); if (u) { const tile = state.tiles[key(u.q, u.r)]; if (tile) return { tile, tk: key(u.q, u.r), hit }; } }
  }
  const tile = renderer.tileAtScreen(sx, sy);
  if (!tile) return { tile: null, tk: null, hit: null };
  return { tile, tk: key(tile.q, tile.r), hit: null };
}
function is3DView() {
  return !!(settings.view3d && renderer3d && renderer3d.ready);
}
function handleHoverResolved(resolved) {
  const tk = resolved.tk;
  let path = null;
  if (ui.selectedUnitId && ui.reach && tk && ui.reach.reachable[tk] && !ui.placement) {
    path = G.reconstructPath(ui.reach.prev, ui.reach.startKey, tk);
  }
  const sig = `${tk || ''}|${path ? path.join(',') : ''}|${ui.placement?.districtId || ''}|${ui.cityAttack?.cityId || ''}|${ui.reach?.attackTargets?.[tk] ? 'a' : ''}`;
  if (sig !== ui.hoverSig) {
    ui.hoverSig = sig; ui.hoverKey = tk; ui.hoverPath = path;
    scheduleRender();
  }
  if (resolved.tile) showTooltip(resolved.tile, tk); else hideTooltip();
}
function handleHover(sx, sy) { handleHoverResolved(resolvePointer(sx, sy)); }
function onCanvasPointerDown(e) {
  if (!state || ui.processing || ui.screen !== 'game') return;
  if (e.button !== 0) return;
  if (modal || confirmState) return;
  const c = canvasCoords(e);
  dragState = { startX: e.clientX, startY: e.clientY, camX: renderer.camera.x, camY: renderer.camera.y, active: false, pointerId: e.pointerId, downSx: c.sx, downSy: c.sy, downClientX: e.clientX, downClientY: e.clientY };
  try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
}
function onCanvasPointerMove(e) {
  if (!state || ui.screen !== 'game') return;
  const c = canvasCoords(e);
  ui.pointer = { sx: c.sx, sy: c.sy, clientX: c.areaX, clientY: c.areaY, inside: true };
  if (dragState) {
    const dx = e.clientX - dragState.startX, dy = e.clientY - dragState.startY;
    if (!dragState.active && Math.hypot(dx, dy) > 5) {
      dragState.active = true;
      ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null; hideTooltip();
    }
    if (dragState.active) {
      renderer.camera.x = dragState.camX - dx / renderer.camera.zoom;
      renderer.camera.y = dragState.camY - dy / renderer.camera.zoom;
      renderer.clampCamera();
      scheduleRender();
      return;
    }
  }
  if (ui.processing || modal) { hideTooltip(); return; }
  if (is3DView()) {
    const resolved = renderer3d.resolveAtClient(e.clientX, e.clientY, state);
    if (resolved) handleHoverResolved(resolved);
    else if (ui.hoverSig !== null) { ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null; hideTooltip(); scheduleRender(); }
  } else handleHover(c.sx, c.sy);
}
function onCanvasPointerUp(e) {
  if (!dragState) return;
  const d = dragState; dragState = null;
  try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  if (!state || ui.screen !== 'game') return;
  if (!d.active && e.button === 0 && !ui.processing && !modal) {
    if (is3DView()) {
      const resolved = renderer3d.resolveAtClient(e.clientX, e.clientY, state);
      if (resolved) processResolvedClick(resolved);
    } else handleCanvasClick(d.downSx, d.downSy);
  }
}
function onCanvasPointerCancel() { dragState = null; }
function onCanvasPointerLeave() {
  if (dragState?.active) return;
  ui.pointer = null; ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null;
  hideTooltip(); scheduleRender();
}
function onCanvasWheel(e) {
  if (!state || ui.screen !== 'game' || ui.processing || modal) return;
  e.preventDefault();
  const c = canvasCoords(e);
  if (is3DView()) renderer.zoomAt(e.deltaY < 0 ? 1.12 : 0.89, renderer.width / 2, renderer.height / 2);
  else renderer.zoomAt(e.deltaY < 0 ? 1.12 : 0.89, c.sx, c.sy);
  ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null; ui.pointer = { sx: c.sx, sy: c.sy, clientX: c.areaX, clientY: c.areaY, inside: true }; hideTooltip();
  scheduleRender();
}
function onCanvasContextMenu(e) {
  e.preventDefault();
  if (!state || ui.processing) return;
  if (ui.placement) { cancelPlacement(); return; }
  if (ui.cityAttack) { cancelCityAttack(); return; }
  if (ui.selectedUnitId || ui.selectedCityId || ui.selectedTileKey) clearSelection();
}
function doAttack(tileKey) {
  const id = ui.selectedUnitId;
  if (!id) return;
  const res = G.attack(state, id, tileKey);
  if (!res.ok) { toast(res.reason, 'warn'); return; }
  if (settings.sound && audio.ready) audio.sfx(res.capturedCity || res.defenderKilled ? 'chime' : 'click');
  afterAction();
}
function handleCanvasClick(sx, sy) {
  if (!state || ui.processing || modal) return;
  const resolved = resolvePointer(sx, sy);
  processResolvedClick(resolved);
}
function processResolvedClick(resolved) {
  const { tile, tk, hit } = resolved;
  if (!state || ui.processing || modal || !tile) return;
  if (ui.placement) {
    if (ui.placement.tiles.includes(tk)) {
      const city = G.getCity(state, ui.placement.cityId);
      if (!city) { ui.placement = null; renderAll(); return; }
      const res = G.startDistrictProduction(state, city, ui.placement.districtId, tk);
      if (!res.ok) { toast(res.reason || '此处无法选址。', 'warn'); return; }
      const cityId = city.id;
      ui.placement = null; ui.selectedUnitId = null; ui.selectedTileKey = null; ui.selectedCityId = cityId; ui.reach = null;
      audio.sfx('chime'); afterAction();
      if (!state.over) openModal('city', { cityId, filter: 'all' });
    } else {
      toast('这里无法建造该区域，请选择高亮地块。', 'info', 2500);
    }
    return;
  }
  if (ui.cityAttack) {
    if (ui.cityAttack.targets.includes(tk)) {
      const c = G.getCity(state, ui.cityAttack.cityId);
      const res = G.cityRangedAttack(state, c, tk);
      if (!res.ok) { toast(res.reason, 'warn'); return; }
      ui.cityAttack = null; audio.sfx('click'); afterAction();
    } else {
      toast('请选择高亮范围内的敌方单位，或按 Esc 取消。', 'info', 2400);
    }
    return;
  }
  // 先处理城市横幅与单位标记：点击它们应该选择，而不是在误选到后方地块时移动队伍。
  if (hit) {
    if (hit.type === 'city') {
      const c = G.getCity(state, hit.id);
      if (c) {
        if (c.factionId === state.humanFactionId) { selectCity(c.id); return; }
        if (!state.over && ui.selectedUnitId && ui.reach?.attackTargets?.[tk]) { doAttack(tk); return; }
        selectTile(tk); return;
      }
    } else if (hit.type === 'unit') {
      const u = G.getUnit(state, hit.id);
      if (u) {
        if (u.factionId === state.humanFactionId) {
          // 3D 模型会互相遮挡：同格有多支我方队伍时，再次点击同一支（或点 ⇄ 徽记）循环切换。
          const stack = G.unitsAt(state, tk).filter((x) => x.factionId === state.humanFactionId);
          let chosen = u;
          if (stack.length > 1 && ui.selectedUnitId === u.id) {
            const idx = stack.findIndex((x) => x.id === u.id);
            chosen = stack[(idx + 1) % stack.length];
          }
          selectUnit(chosen.id); return;
        }
        if (!state.over && ui.selectedUnitId && ui.reach?.attackTargets?.[tk]) { doAttack(tk); return; }
        selectTile(tk); return;
      }
    }
  }
  const sel = ui.selectedUnitId ? G.getUnit(state, ui.selectedUnitId) : null;
  if (sel && !state.over && ui.reach) {
    if (ui.reach.attackTargets[tk]) { doAttack(tk); return; }
    if (ui.reach.reachable[tk]) {
      const res = G.moveUnit(state, sel.id, tk);
      if (!res.ok) { toast(res.reason, 'warn'); return; }
      afterAction();
      return;
    }
  }
  const city = G.getCityAt(state, tk);
  if (city && city.factionId === state.humanFactionId) { selectCity(city.id); return; }
  const ownUnits = G.unitsAt(state, tk).filter((u) => u.factionId === state.humanFactionId);
  if (ownUnits.length) {
    const u = ownUnits.find((x) => x.movesLeft > 0 && !x.fortified) || ownUnits[0];
    selectUnit(u.id); return;
  }
  selectTile(tk);
}
function minimapJump(e) {
  if (!state || !ui.minimapT || ui.processing) return;
  const rect = $('#minimap').getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  const t = ui.minimapT;
  const wx = (x - t.ox) / t.scale, wy = (y - t.oy) / t.scale;
  renderer.centerOnWorld(wx, wy);
  hideTooltip();
  scheduleRender();
}

// ---------------------------------------------------------------------------
// 全局点击分发
// ---------------------------------------------------------------------------
function validateFocusAndBlur(e, el) {
  // 鼠标点击后让出按钮焦点，这样 Enter 空格快捷键仍然可用；键盘 Tab 访问不受影响。
  if (e.detail > 0 && el === document.activeElement && typeof el.blur === 'function') {
    setTimeout(() => { try { if (el === document.activeElement) el.blur(); } catch { /* ignore */ } }, 0);
  }
}
async function handleClick(e) {
  const el = e.target.closest ? e.target.closest('[data-action]') : null;
  if (!el) return;
  const action = el.dataset.action;
  if (confirmState) {
    if (action === 'confirm-yes') settleConfirm(true);
    else if (action === 'confirm-no') settleConfirm(false);
    return;
  }
  if (ui.processing) return;
  if (settings.sound && !audio.ctx) ensureAudioUnlocked();
  try {
    await dispatchAction(action, el, e);
  } catch (err) {
    console.error('action failed', action, err);
    toast('操作未能完成：' + (err?.message || err), 'danger', 5200);
  } finally {
    validateFocusAndBlur(e, el);
  }
}

async function dispatchAction(action, el, e) {
  const ds = el.dataset || {};
  switch (action) {
    case 'open-setup': openSetupModal(); break;
    case 'continue-game': await continueGame(); break;
    case 'open-help': openModal('help', { section: 'loop' }); break;
    case 'open-about': openModal('help', { section: 'credits' }); break;
    case 'open-diplomacy': if (state) openModal('diplomacy'); break;
    case 'open-menu': if (state) openModal('menu'); break;
    case 'open-tech': if (state) openModal('tech', { tab: ds.tab || 'tech' }); break;
    case 'cycle-stack': {
      if (!state) break;
      const stack = G.unitsAt(state, ds.key).filter((u) => u.factionId === state.humanFactionId);
      if (!stack.length) { toast('这里没有我方队伍。', 'info', 1800); break; }
      const idx = stack.findIndex((u) => u.id === ui.selectedUnitId);
      selectUnit(stack[(idx + 1) % stack.length].id);
      break;
    }
    case 'open-religion': if (state) openModal('religion'); break;
    case 'open-world-overview': if (state) openModal('log'); break;
    case 'close-modal': closeModal(); break;
    case 'help-section': if (modal?.type === 'help') { modal.section = ds.section; modal._fresh = true; renderModal(); } break;
    case 'tech-tab': if (modal?.type === 'tech') { modal.tab = ds.tab; modal._fresh = true; renderModal(); } break;
    case 'pick-faction': if (modal?.type === 'setup') { syncSetupSeed(); modal.factionId = ds.faction; renderModal(); } break;
    case 'pick-difficulty': if (modal?.type === 'setup') { syncSetupSeed(); modal.difficulty = ds.difficulty; renderModal(); } break;
    case 'random-seed': if (modal?.type === 'setup') { modal.seed = randomSeed(); modal._fresh = false; renderModal(); } break;
    case 'start-game': await handleStartSetup(); break;
    case 'set-research': {
      if (modal?.type !== 'tech') break; const f = state.humanFactionId;
      const res = G.chooseResearch(state, f, ds.kind, ds.id);
      if (!res.ok) { toast(res.reason, 'warn'); break; }
      if (settings.sound && audio.ready) audio.sfx('chime');
      renderAll(); renderModal(); scheduleSave();
      break;
    }
    case 'toggle-policy': {
      if (!state) break;
      const res = G.setPolicyActive(state, state.humanFactionId, ds.policy, !state.factions[state.humanFactionId].policies.includes(ds.policy));
      if (!res.ok) { toast(res.reason, 'warn'); break; }
      if (settings.sound && audio.ready) audio.sfx('click');
      afterAction();
      if (modal?.type === 'tech') renderModal();
      break;
    }
    case 'found-religion': {
      if (!state) break;
      const res = G.foundReligion(state, state.humanFactionId, ds.religion);
      if (!res.ok) { toast(res.reason, 'warn'); break; }
      if (settings.sound && audio.ready) audio.sfx('chime');
      flushEvents(); afterAction();
      if (modal?.type === 'religion') renderModal();
      break;
    }
    case 'spread-religion': {
      if (!state) break;
      const res = G.spreadReligion(state, state.humanFactionId, Number(ds.city));
      if (!res.ok) { toast(res.reason, 'warn'); break; }
      if (settings.sound && audio.ready) audio.sfx('chime');
      flushEvents(); afterAction();
      if (modal?.type === 'religion') renderModal();
      break;
    }
    case 'city-filter': if (modal?.type === 'city') { modal.filter = ds.filter || 'all'; renderModal(); } break;
    case 'set-focus': {
      if (modal?.type !== 'city') break; const c = G.getCity(state, modal.cityId);
      if (!c) break;
      if (FOCUS_OPTIONS.some((o) => o.id === ds.focus)) c.focus = ds.focus;
      afterAction(); if (modal?.type === 'city') renderModal();
      break;
    }
    case 'set-production': {
      if (modal?.type !== 'city') break;
      const city = G.getCity(state, Number(ds.city || modal.cityId));
      if (!city) break;
      if (city.production && city.production.kind === ds.kind && city.production.id === ds.id) break;
      const choice = G.getProductionChoices(state, city).find((c) => c.kind === ds.kind && c.id === ds.id);
      if (!choice || choice.status !== 'available') { toast(choice?.reason || '当前不可生产。', 'warn'); break; }
      if (city.production && ((city.production.progress || 0) > 0 || city.production.kind === 'district')) {
        const old = city.production;
        const ok = await askConfirm({ title: '更换生产项目？', text: `「${UI.itemLabel(old)}」中已投入的进度${old.kind === 'district' ? '与预留地块' : ''}将会丢失。`, confirmLabel: '更换生产', cancelLabel: '继续当前项目' });
        if (!ok) break;
      }
      const res = G.setCityProduction(state, city, ds.kind, ds.id);
      if (!res.ok) { toast(res.reason || '当前不可生产。', 'warn'); break; }
      audio.sfx('chime'); afterAction(); if (modal?.type === 'city') renderModal();
      break;
    }
    case 'begin-district': {
      if (modal?.type !== 'city') break;
      const city = G.getCity(state, Number(ds.city || modal.cityId));
      if (city) beginPlacement(city.id, ds.id);
      break;
    }
    case 'buy-item': {
      if (modal?.type !== 'city') break;
      const city = G.getCity(state, Number(ds.city || modal.cityId));
      if (!city) break;
      const res = G.buyItem(state, city, ds.kind, ds.id);
      if (!res.ok) { toast(res.reason || '无法购买。', 'warn'); break; }
      audio.sfx('chime'); afterAction(); if (modal?.type === 'city') renderModal();
      break;
    }
    case 'send-gift': {
      if (!state) break;
      const res = G.sendGift(state, state.humanFactionId, ds.fid, Number(ds.amount));
      if (!res.ok) { toast(res.reason || '无法赠礼。', 'warn'); break; }
      audio.sfx('chime'); flushEvents(); afterAction(); if (modal?.type === 'diplomacy') renderModal();
      break;
    }
    case 'declare-war': {
      if (!state) break;
      const fid = ds.fid; const name = FACTIONS[fid]?.name || '对方';
      const ok = await askConfirm({ title: `向 ${name} 宣战？`, text: '战争会急剧恶化你们的关系，并让其他文明更加警惕你。宣战之后，双方的军队与城市才能互相攻击。', confirmLabel: '宣战', cancelLabel: '暂缓', danger: true });
      if (!ok) break;
      const res = G.declareWar(state, state.humanFactionId, fid);
      if (!res.ok) { toast(res.reason || '无法宣战。', 'warn'); break; }
      if (settings.sound && audio.ready) audio.sfx('error');
      afterAction(); flushEvents(); if (modal?.type === 'diplomacy') renderModal();
      break;
    }
    case 'propose-peace': {
      if (!state) break;
      const res = G.proposePeace(state, state.humanFactionId, ds.fid);
      if (res.ok) { audio.sfx('chime'); flushEvents(); afterAction(); if (modal?.type === 'diplomacy') renderModal(); }
      else { flushEvents(); toast(res.reason || '对方拒绝议和。', 'warn'); if (modal?.type === 'diplomacy') renderModal(); }
      break;
    }
    case 'toggle-sound': {
      settings.sound = !settings.sound; persistSettings(); syncAudio();
      if (settings.sound && audio.ready) audio.sfx('chime');
      if (modal?.type === 'menu') renderModal();
      break;
    }
    case 'toggle-yields': toggleYieldsSetting(); break;
    case 'toggle-view3d': toggleView3dSetting(); break;
    case 'save-now': if (saveGame(true)) toast('已保存当前纪元。', 'good'); if (modal?.type === 'menu') renderModal(); break;
    case 'return-title': {
      if (state && !state.over) {
        const ok = await askConfirm({ title: '回到标题画面？', text: '当前进度会自动保存。你可以在标题画面选择「继续征程」回来。', confirmLabel: '保存并回到标题', cancelLabel: '继续游戏' });
        if (!ok) break;
      }
      saveGame(false); goTitle();
      break;
    }
    case 'new-game-again': if (state) openSetupModal({ returnTo: 'victory' }); break;
    case 'dismiss-objective': ui.objectiveHidden = true; renderAll(); break;
    case 'end-turn': await requestEndTurn(); break;
    case 'next-unit': focusNextActionable(); break;
    case 'zoom-in': zoomBy(1.16); break;
    case 'zoom-out': zoomBy(0.86); break;
    case 'center-capital': centerOnCapital(); break;
    case 'found-city': tryFoundCity(); break;
    case 'improve': {
      if (!ui.selectedUnitId) break;
      const res = G.improveTile(state, ui.selectedUnitId, ds.improvement);
      if (!res.ok) { toast(res.reason || '无法改良。', 'warn'); break; }
      audio.sfx('chime'); afterAction();
      break;
    }
    case 'fortify': playerDoFortify(); break;
    case 'heal': playerDoHeal(); break;
    case 'wake': if (ui.selectedUnitId) { if (G.wakeUnit(state, ui.selectedUnitId)) afterAction(); } break;
    case 'skip-unit': playerDoSkip(); break;
    case 'begin-city-attack': beginCityAttack(Number(ds.city)); break;
    case 'cancel-placement': cancelPlacement(); break;
    case 'cancel-city-attack': cancelCityAttack(); break;
    case 'select-city': if (ds.city) selectCity(Number(ds.city)); break;
    case 'select-unit': if (ds.id) selectUnit(Number(ds.id)); break;
    case 'deselect-tile': clearSelection(); break;
    case 'open-city-modal': {
      if (!state) break;
      const c = G.getCity(state, Number(ds.city));
      if (!c || c.factionId !== state.humanFactionId) break;
      ui.selectedUnitId = null; ui.selectedCityId = c.id; ui.selectedTileKey = null; ui.reach = null; ui.cityAttack = null; ui.placement = null;
      refreshSelectionCaches(); renderAll();
      openModal('city', { cityId: c.id, filter: 'all' });
      break;
    }
    default:
      console.warn('unhandled action', action);
  }
}

// ---------------------------------------------------------------------------
// 键盘
// ---------------------------------------------------------------------------
function onKeyDown(e) {
  if (confirmState) {
    if (e.key === 'Escape') { e.preventDefault(); settleConfirm(false); }
    return;
  }
  const active = document.activeElement;
  const tag = active?.tagName || '';
  if (modal) {
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
    return;
  }
  if (ui.screen !== 'game' || !state) return;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'Escape') {
    if (ui.placement) { cancelPlacement(); e.preventDefault(); return; }
    if (ui.cityAttack) { cancelCityAttack(); e.preventDefault(); return; }
    if (ui.selectedUnitId || ui.selectedCityId || ui.selectedTileKey) { clearSelection(); e.preventDefault(); }
    return;
  }
  if (ui.processing) return;
  if (tag === 'BUTTON') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  switch (e.key) {
    case 'Enter': case ' ':
      e.preventDefault(); requestEndTurn(); break;
    case 'Tab': case 'n': case 'N':
      e.preventDefault(); focusNextActionable(); break;
    case 'b': case 'B':
      e.preventDefault(); tryFoundCity(); break;
    case 'f': case 'F':
      e.preventDefault(); playerDoFortify(); break;
    case 'h': case 'H':
      e.preventDefault(); playerDoHeal(); break;
    case 'y': case 'Y':
      e.preventDefault(); toggleYieldsSetting(); break;
    case 'c': case 'C':
      e.preventDefault(); centerOnCapital(); break;
    case '+': case '=': e.preventDefault(); zoomBy(1.16); break;
    case '-': case '_': e.preventDefault(); zoomBy(0.86); break;
    case 'ArrowUp': case 'w': case 'W': e.preventDefault(); panCamera(0, -80); break;
    case 'ArrowDown': case 's': case 'S': e.preventDefault(); panCamera(0, 80); break;
    case 'ArrowLeft': case 'a': case 'A': e.preventDefault(); panCamera(-80, 0); break;
    case 'ArrowRight': case 'd': case 'D': e.preventDefault(); panCamera(80, 0); break;
    default: break;
  }
}
function panCamera(dx, dy) {
  if (!renderer) return;
  renderer.camera.x += dx / renderer.camera.zoom; renderer.camera.y += dy / renderer.camera.zoom;
  renderer.clampCamera();
  ui.hoverKey = null; ui.hoverPath = null; ui.hoverSig = null; ui.pointer = null; hideTooltip();
  scheduleRender();
}

// ---------------------------------------------------------------------------
// 启动
// ---------------------------------------------------------------------------
function onResize() {
  if (ui.screen === 'title') { if (menuRenderer) renderMenuBackground(); }
  else if (ui.screen === 'game' && state) { renderer.resizeFromClient(); if (renderer3d) renderer3d.resizeFromClient(); scheduleRender(); }
}
function init() {
  // 可选的本地重置入口：?reset-local=1 清除本游戏的存档、设置与自检记录后恢复正常标题画面。
  try {
    const p0 = new URLSearchParams(location.search);
    if (p0.has('reset-local')) {
      localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SETTINGS_KEY); localStorage.removeItem('wj_selftest_last');
      history.replaceState(null, '', location.pathname);
    }
  } catch { /* ignore */ }
  loadSettings();
  makeRenderers();
  if (settings.view3d && (!renderer3d || !renderer3d.ready)) {
    console.warn('WebGL 3D 不可用，自动切换到平面俯视。');
    settings.view3d = false;
  }
  applyViewMode(false);
  for (const canvasEl of [$('#map-canvas'), $('#map3d-canvas')]) {
    if (!canvasEl) continue;
    canvasEl.addEventListener('pointerdown', onCanvasPointerDown);
    canvasEl.addEventListener('pointermove', onCanvasPointerMove);
    canvasEl.addEventListener('pointerup', onCanvasPointerUp);
    canvasEl.addEventListener('pointercancel', onCanvasPointerCancel);
    canvasEl.addEventListener('pointerleave', onCanvasPointerLeave);
    canvasEl.addEventListener('wheel', onCanvasWheel, { passive: false });
    canvasEl.addEventListener('contextmenu', onCanvasContextMenu);
  }
  const mini = $('#minimap');
  mini.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; ui.minimapDrag = true; try { mini.setPointerCapture(e.pointerId); } catch { /* ignore */ } minimapJump(e); });
  mini.addEventListener('pointermove', (e) => { if (ui.minimapDrag) minimapJump(e); });
  mini.addEventListener('pointerup', (e) => { ui.minimapDrag = false; try { mini.releasePointerCapture(e.pointerId); } catch { /* ignore */ } });
  mini.addEventListener('pointercancel', () => { ui.minimapDrag = false; });
  window.addEventListener('pointerup', () => { ui.minimapDrag = false; });
  const modalRoot = $('#modal-root');
  modalRoot.addEventListener('pointerdown', (e) => { if (e.target === modalRoot) closeModal(); });
  modalRoot.addEventListener('input', (e) => { if (modal?.type === 'setup' && e.target?.id === 'seed-input') modal.seed = e.target.value; });
  const confirmRoot = $('#confirm-root');
  confirmRoot.addEventListener('pointerdown', (e) => { if (e.target === confirmRoot) settleConfirm(false); });
  document.addEventListener('click', handleClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (ui.screen === 'game' && state) { renderer.resizeFromClient(); if (renderer3d) renderer3d.resizeFromClient(); scheduleRender(); }
      else if (ui.screen === 'title') renderMenuBackground();
    });
    ro.observe($('#map-area'));
    ro.observe($('#title-screen'));
  }
  showScreen('title');
  updateTitleSaveUI();
  renderMenuBackground();
  audio.disable();
  try {
    const params = new URLSearchParams(location.search);
    const showcase = params.get('showcase');
    if (showcase) setTimeout(() => { runShowcase(showcase).catch((e) => console.error('showcase crash', e)); }, 300);
    else if (params.get('selftest')) setTimeout(() => { runBrowserSelfTest(params.get('selftest')).catch((e) => console.error('selftest crash', e)); }, 300);
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// 浏览器端自检（仅在 URL 带 ?selftest=smoke 时运行；不影响正常游玩）
// 通过真实 DOM click 驱动界面，再把结果 POST 给本地测试服务器。
// ---------------------------------------------------------------------------
async function reportSelfTest(result) {
  try { localStorage.setItem('wj_selftest_last', JSON.stringify(result)); } catch { /* ignore */ }
  try {
    await fetch('/__wj_test_result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) });
    document.title = `SELFTEST ${result.ok ? 'PASS' : 'FAIL'} · 万境纪元`;
  } catch (e) { console.error('selftest report failed', e); }
}
async function runBrowserSelfTest(mode = 'smoke') {
  const R = { mode, ok: true, checks: [], errors: [], steps: [], startedAt: new Date().toISOString(), viewport: { w: innerWidth, h: innerHeight, dpr: window.devicePixelRatio || 1 } };
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.error?.stack || e.message || e)));
  window.addEventListener('unhandledrejection', (e) => errors.push('unhandledRejection: ' + String(e.reason?.stack || e.reason)));
  const step = (name, ok, detail = '') => { R.checks.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) R.ok = false; };
  const waitForCond = async (fn, ms = 6000, label = '') => { const start = Date.now(); while (Date.now() - start < ms) { try { if (fn()) return true; } catch { /* retry */ } await sleep(40); } throw new Error('timeout waiting for ' + (label || fn.toString())); };
  const q = (sel) => document.querySelector(sel);
  const click = (sel) => { const el = q(sel); if (!el) throw new Error('missing element: ' + sel); el.click(); return el; };
  try {
    settings.sound = false; audio.disable();
    settings.showYields = true; settings.view3d = true; applyViewMode(false);
    localStorage.removeItem(SAVE_KEY);
    // 确保从标题画面开始
    if (modal) hideModalSilently();
    if (confirmState) settleConfirm(false);
    if (state) { state = null; resetUIForNewView(); }
    showScreen('title'); ui.screen = 'title'; updateTitleSaveUI();
    await sleep(150);
    step('标题画面可见', q('#title-screen.is-active') !== null);
    step('无存档时“继续征程”禁用', q('#btn-continue').disabled === true);
    step('标题背景程序化世界已生成', !!(menuRenderer && menuRenderer.state && menuRenderer.width > 0));
    // 新纪元设置
    click('#btn-new');
    await waitForCond(() => q('.setup-modal'), 3000, 'setup modal');
    step('新纪元设置窗口打开并列出八个文明', q('.faction-card')?.length !== 0 && document.querySelectorAll('.faction-card').length === 8);
    const inp = q('#seed-input'); inp.value = 'SELFTEST-01'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    click('.faction-card[data-faction="qiwu"]'); await sleep(60);
    click('.difficulty-card[data-difficulty="easy"]'); await sleep(60);
    step('文明与难度可选择', !!q('.faction-card.is-picked[data-faction="qiwu"]') && !!q('.difficulty-card.is-picked[data-difficulty="easy"]'));
    click('[data-action="start-game"]');
    await waitForCond(() => state && state.humanFactionId === 'qiwu' && q('#game-screen.is-active') && q('#loading').hidden, 20000, 'new game');
    step('新游戏载入（栖梧林庭，八个文明共 24 个开局单位）', state.turn === 1 && state.units.length === 24 && Object.keys(state.factions).length === 8);
    await waitForCond(() => modal?.type === 'welcome', 2500, 'welcome modal');
    step('开局引导窗口出现', q('.welcome-modal') !== null);
    click('.welcome-modal .modal-foot [data-action="close-modal"]');
    await waitForCond(() => modal === null, 2500, 'welcome closed');
    step('初始开拓者被选中且建城按钮可用', G.getUnit(state, ui.selectedUnitId)?.type === 'settler' && q('[data-action="found-city"]') && !q('[data-action="found-city"]').disabled);
    await waitForCond(() => renderer.state === state && renderer.width > 100 && renderer.hits.length > 0, 2500, 'first map render');
    step('地图 Canvas 已挂载并渲染出单位命中区', q('#map-canvas').width > 100 && renderer.state === state && renderer.hits.length > 0);
    // 真正的 WebGL 3D 场景
    await waitForCond(() => renderer3d && renderer3d.ready && renderer3d.state === state && renderer3d.unitModels.size > 0, 4000, 'first 3d sync');
    step('WebGL 3D 渲染器已就绪并默认开启', !!(renderer3d?.ready && renderer3d.renderer?.getContext()) && settings.view3d === true && q('#map-area').classList.contains('view-3d'));
    step('3D 场景已同步全部地块（1040）与立体单位模型', renderer3d.tileMesh.count === state.tileOrder.length && renderer3d.tileMesh.count === 1040 && renderer3d.unitModels.size >= 3);
    step('各单位的 3D 模型由多件几何体组成（不是单张贴图）', [...renderer3d.unitModels.values()].every((m) => { let meshes = 0; m.group.traverse((o) => { if (o.isMesh) meshes++; }); return meshes >= 6; }));
    {
      const uw = state.units.find((u) => u.factionId === state.humanFactionId && u.type === 'warrior');
      const sp = renderer3d.tileScreenPoint(uw.q, uw.r, state);
      const picked = renderer3d.resolveAtClient(sp.x, sp.y, state);
      step('3D 视角下按屏幕投影可以拾取到正确的地块', picked?.tk === key(uw.q, uw.r), picked ? picked.tk : 'null');
      click('.map-controls [data-action="toggle-view3d"]');
      await waitForCond(() => settings.view3d === false && !q('#map-area').classList.contains('view-3d') && renderer3d.enabled === false, 2000, 'flat view');
      step('可从 3D 立体世界切换到平面俯视', getComputedStyle(q('#map3d-canvas')).display === 'none');
      click('.map-controls [data-action="toggle-view3d"]');
      await waitForCond(() => settings.view3d === true && q('#map-area').classList.contains('view-3d') && renderer3d.enabled === true, 2500, '3d view again');
      step('可切回 3D 立体世界', getComputedStyle(q('#map3d-canvas')).display !== 'none' && renderer3d.unitModels.size >= 3);
    }
    // 3D 地面产出徽记、资源/奢侈品、古村与同格队伍切换
    await waitForCond(() => document.querySelectorAll('#map3d-label-layer .tile3d-yields').length > 0, 2500, '3d yield labels');
    step('3D 地图地面产出徽记已恢复显示', document.querySelectorAll('#map3d-label-layer .tile3d-yields').length > 0);
    step('3D 地图资源与奢侈品标签可见', document.querySelectorAll('#map3d-label-layer .tile3d-resource').length > 0);
    step('3D 地图古村徽记可见', document.querySelectorAll('#map3d-label-layer .tile3d-village').length > 0);
    {
      const beforeSel = ui.selectedUnitId;
      const stackBtn = q('#map3d-label-layer [data-action="cycle-stack"]');
      step('3D 同格队伍切换徽记可见', !!stackBtn);
      if (stackBtn) {
        stackBtn.click();
        await waitForCond(() => ui.selectedUnitId !== beforeSel, 1800, 'stack cycle');
        step('同格重叠队伍可循环切换选中', ui.selectedUnitId !== beforeSel);
        await waitForCond(() => q('#map3d-label-layer [data-action="cycle-stack"]') !== null, 1800, 'stack badge rebuilt');
        q('#map3d-label-layer [data-action="cycle-stack"]').click();
        await waitForCond(() => ui.selectedUnitId === beforeSel, 1800, 'stack cycle back');
        step('再次点击同格徽记可切回原队伍', ui.selectedUnitId === beforeSel);
      }
    }
    // 建城
    click('[data-action="found-city"]');
    await waitForCond(() => state.cities.length === 1 && modal?.type === 'city' && q('.city-modal'), 5000, 'city modal');
    step('建立首都并打开城市全览', state.cities[0].name === '栖梧' && state.cities[0].isCapital === true && !!q('.city-yield-grid'));
    step('城市生产列表与产出面板已渲染', q('.prod-row') !== null && q('.city-modal .city-yield-grid .yield-box') !== null);
    {
      const cur0 = state.cities[0].production;
      const eligible0 = G.getProductionChoices(state, state.cities[0]).filter((c) => c.status === 'available' || (cur0 && cur0.kind === c.kind && cur0.id === c.id));
      const rows0 = [...document.querySelectorAll('.prod-list .prod-row')];
      step('城市生产列表只显示当前可生产的项目', rows0.length === eligible0.length && rows0.every((el) => el.classList.contains('is-available') || el.classList.contains('is-current')) && document.querySelectorAll('.prod-row.is-locked, .prod-row.is-built, .prod-row.is-unavailable, .prod-row.is-unique').length === 0);
    }
    const prodBtn = q('.production-col .prod-row.is-available [data-action="set-production"]');
    if (prodBtn) {
      const pid = prodBtn.dataset.id;
      prodBtn.click(); await sleep(100);
      if (q('.confirm-card')) click('[data-action="confirm-yes"]');
      await waitForCond(() => state.cities[0].production?.id === pid, 3000, 'production set');
      step('可在城市全览安排生产：' + pid, state.cities[0].production?.id === pid);
    } else { step('城市生产存在可选项', false, 'no available production button'); }
    const ginfo = G.getCityGrowthInfo(state, state.cities[0]);
    step('城市食物盈余与成长计算正常', G.getCityYields(state, state.cities[0]).yields.food > 0 && ginfo.surplus > 0);
    click('[data-action="set-focus"][data-focus="production"]');
    await waitForCond(() => state.cities[0].focus === 'production', 2000, 'focus switch');
    step('城市全览可切换市民倾向', state.cities[0].focus === 'production' && !!q('[data-action="set-focus"][data-focus="production"].is-active'));
    click('.city-modal [data-action="close-modal"]');
    await waitForCond(() => modal === null, 2000, 'city modal closed');
    step('关闭城市全览后返回地图', !!q('#game-screen.is-active'));
    clearSelection(); await sleep(120);
    step('世界面板显示总人口与逐城成长回合', q('.pop-card')?.textContent.includes('人口与成长') === true && q('.pop-card')?.textContent.includes('总人口') === true && q('.pop-card')?.textContent.includes('回合后 +1') === true);
    // 科技 / 市政 / 国策
    click('.tracker.tracker-tech');
    await waitForCond(() => modal?.type === 'tech', 2500, 'tech modal');
    step('科技树打开且存在可选/当前节点', q('.tech-stage .tree-node') !== null && q('.node-boost') !== null);
    step('科技树节点数完整（24 项、六阶）', document.querySelectorAll('.tree-node').length === 24 && document.querySelectorAll('.tech-stage .tree-tier-label').length === 6);
    step('科技树具有 36 条前置连线', document.querySelectorAll('.tech-stage .tree-link').length === 36);
    const availNode = q('.tree-node.state-available');
    if (availNode) {
      const newTechId = availNode.dataset.id;
      availNode.click();
      await waitForCond(() => state.factions.qiwu.currentTech === newTechId, 2500, 'switch research');
      step('科技树可点击切换当前研究：' + newTechId, state.factions.qiwu.currentTech === newTechId);
    } else { step('科技树存在可点击的可用科技', false); }
    click('[data-action="tech-tab"][data-tab="civic"]'); await sleep(120);
    step('市政页可切换并显示六阶市政树（13 项）', q('.tech-stage') !== null && document.querySelectorAll('.tree-node').length === 13 && document.querySelectorAll('.tech-stage .tree-tier-label').length === 6);
    step('市政树同样带 18 条前置连线', document.querySelectorAll('.tech-stage .tree-link').length === 18);
    click('[data-action="tech-tab"][data-tab="policy"]'); await sleep(120);
    step('国策页可切换并显示现行国策', q('.policy-card.is-active') !== null && q('.policy-slots') !== null);
    step('国策页只显示已解锁国策', document.querySelectorAll('.policy-card.is-locked').length === 0 && document.querySelectorAll('.policy-card').length === G.getUnlockedPolicies(state, state.humanFactionId).length);
    click('.modal-close'); await waitForCond(() => modal === null, 2000, 'tech modal closed');
    // 万邦
    click('#topbar [data-action="open-diplomacy"]');
    await waitForCond(() => modal?.type === 'diplomacy', 2500, 'diplomacy modal');
    step('万邦窗口打开并列出其他七个文明', document.querySelectorAll('.diplo-card').length === 7);
    click('.modal-close'); await waitForCond(() => modal === null, 2000, 'diplomacy closed');
    // 信仰面板
    click('.res-faith[data-action="open-religion"]');
    await waitForCond(() => modal?.type === 'religion', 2500, 'religion modal');
    step('信仰面板打开并列出六种可立信仰', document.querySelectorAll('.religion-card').length === 6 && q('.religion-grid') !== null);
    step('顶栏信仰产出已显示', q('.res-faith') !== null && state.factions.qiwu.faith !== undefined);
    click('.modal-close'); await waitForCond(() => modal === null, 2000, 'religion closed');
    // 图鉴
    click('#topbar [data-action="open-help"]');
    await waitForCond(() => modal?.type === 'help', 2500, 'help modal');
    step('图鉴窗口打开并展示条目', q('.help-article') !== null && document.querySelectorAll('.help-nav-item').length >= 5);
    click('[data-action="help-section"][data-section="shortcuts"]'); await sleep(100);
    step('图鉴章节可切换', q('.help-article')?.innerText.includes('快捷键') === true);
    click('.modal-close'); await waitForCond(() => modal === null, 2000, 'help closed');
    // 结束回合（真实按钮 → 确认 → AI → 结算）
    click('#end-turn');
    await waitForCond(() => q('.confirm-card') || ui.processing || state.turn > 1, 2500, 'end turn started');
    if (q('.confirm-card')) { click('[data-action="confirm-yes"]'); }
    await waitForCond(() => ui.processing === false && state.turn === 2, 45000, 'round resolved');
    step('结束回合后进入第 2 回合', state.turn === 2 && !state.over);
    step('AI 与回合结算未产生异常', errors.length === 0);
    await sleep(250);
    // 存档 → 标题 → 继续
    saveGame(false);
    step('本地存档写入成功', readSavePayload()?.state?.turn === 2);
    goTitle(); await sleep(250);
    step('返回标题后“继续征程”可用', q('#title-screen.is-active') !== null && q('#btn-continue').disabled === false);
    await continueGame();
    await waitForCond(() => state && state.turn === 2 && q('#game-screen.is-active') && q('#loading').hidden, 12000, 'continue loaded');
    step('继续征程恢复城市、回合与文明', state.turn === 2 && state.cities.length >= 1 && state.humanFactionId === 'qiwu');
    // 产出显示切换
    const yb = settings.showYields; click('.map-controls [data-action="toggle-yields"]');
    await waitForCond(() => settings.showYields === !yb && (settings.showYields ? document.querySelectorAll('#map3d-label-layer .tile3d-yields').length > 0 : document.querySelectorAll('#map3d-label-layer .tile3d-yields').length === 0), 2000, 'yield labels toggled');
    step('地块产出显示可切换，3D 产出徽记同步隐藏/显示', true);
    click('.map-controls [data-action="toggle-yields"]');
    await waitForCond(() => settings.showYields === yb && (settings.showYields ? document.querySelectorAll('#map3d-label-layer .tile3d-yields').length > 0 : true), 2000, 'yield labels restored');
    // 选择军事单位并点击可到达地块
    const warrior = state.units.find((u) => u.factionId === 'qiwu' && u.type === 'warrior');
    if (warrior) {
      selectUnit(warrior.id); await sleep(120);
      const keys = Object.keys(ui.reach?.reachable || {});
      step('选中卫士后计算出可达地块', keys.length > 0);
      const emptyKeys = keys.filter((k) => G.unitsAt(state, k).length === 0);
      const targetKey = emptyKeys[0] || keys[0];
      if (targetKey) {
        const target = state.tiles[targetKey];
        const before = { q: warrior.q, r: warrior.r };
        const screenPoint = renderer3d.tileScreenPoint(target.q, target.r, state);
        const picked = renderer3d.resolveAtClient(screenPoint.x, screenPoint.y, state);
        step('3D 屏幕拾取可到达地块成功', picked?.tk === targetKey, picked ? picked.tk : 'null');
        if (picked) processResolvedClick(picked);
        await sleep(200);
        step('3D 中点击可达地块后单位移动成功', (warrior.q === target.q && warrior.r === target.r) || !G.getUnit(state, warrior.id));
        void before;
      }
    } else step('找到可用于移动测试的卫士', false);
    R.final = { turn: state.turn, cities: state.cities.length, units: state.units.length, humanFaction: state.humanFactionId, gold: state.factions.qiwu.gold, modal: modal?.type || null, selectedUnit: ui.selectedUnitId };
    R.errors = errors;
    if (errors.length) R.ok = false;
    R.finishedAt = new Date().toISOString();
    await reportSelfTest(R);
  } catch (err) {
    R.ok = false; R.errors = [...errors, String(err?.stack || err)];
    R.finishedAt = new Date().toISOString();
    await reportSelfTest(R);
  }
}

// 视觉验收用：?showcase=city / tech / civic / policy / diplomacy / help / victory / setup / welcome
// 把游戏直接放到对应界面，便于截图检查。不会影响正常入口。
async function runShowcase(stage) {
  const waitFor = async (fn, ms = 6000) => { const start = Date.now(); while (Date.now() - start < ms) { try { if (fn()) return; } catch { /* retry */ } await sleep(50); } throw new Error('showcase timeout: ' + stage); };
  const domClick = (sel) => { const el = document.querySelector(sel); if (el) el.click(); else throw new Error('showcase missing ' + sel); };
  try {
    settings.sound = false; audio.disable();
    settings.showYields = true; settings.view3d = true; applyViewMode(false);
    localStorage.removeItem(SAVE_KEY);
    if (modal) hideModalSilently();
    if (state) { state = null; resetUIForNewView(); }
    showScreen('title'); ui.screen = 'title'; updateTitleSaveUI(); renderMenuBackground();
    await sleep(200);
    if (stage === 'title') { document.title = 'SHOWCASE title · 万境纪元'; return; }
    if (stage === 'setup') { openSetupModal(); document.title = 'SHOWCASE setup · 万境纪元'; return; }
    await startNewGame('MYRIAD-01', 'qiwu', 'normal');
    await waitFor(() => modal?.type === 'welcome');
    if (stage === 'welcome') { document.title = 'SHOWCASE welcome · 万境纪元'; return; }
    domClick('.welcome-modal .modal-foot [data-action="close-modal"]');
    await waitFor(() => modal === null);
    await sleep(200);
    if (stage === 'stack') { renderAll(); await sleep(350); document.title = 'SHOWCASE stack · 万境纪元'; return; }
    domClick('[data-action="found-city"]');
    await waitFor(() => state.cities.length === 1 && modal?.type === 'city');
    await sleep(200);
    if (stage === 'city') { document.title = 'SHOWCASE city · 万境纪元'; return; }
    domClick('.city-modal [data-action="close-modal"]');
    await waitFor(() => modal === null);
    await sleep(150);
    if (stage === 'population') { clearSelection(); renderAll(); await sleep(350); document.title = 'SHOWCASE population · 万境纪元'; return; }
    if (stage === 'tech' || stage === 'civic' || stage === 'policy') {
      domClick('.tracker.tracker-tech');
      await waitFor(() => modal?.type === 'tech');
      if (stage !== 'tech') { domClick(`[data-action="tech-tab"][data-tab="${stage}"]`); }
      await sleep(200);
      document.title = `SHOWCASE ${stage} · 万境纪元`;
      return;
    }
    if (stage === 'diplomacy') {
      const h = state.humanFactionId; const hf = state.factions[h];
      const others = FACTION_LIST.filter((x) => x !== h);
      others.forEach((oid, i) => {
        hf.relations[oid].met = true; state.factions[oid].relations[h].met = true;
        state.factions[oid].relations[h].opinionMod = [18, 38, -12][i] || 0;
        if (i === 2) { hf.relations[oid].status = 'war'; state.factions[oid].relations[h].status = 'war'; hf.relations[oid].warStartTurn = state.turn - 3; state.factions[oid].relations[h].warStartTurn = state.turn - 3; }
      });
      renderAll(); openModal('diplomacy'); await sleep(200);
      document.title = 'SHOWCASE diplomacy · 万境纪元'; return;
    }
    if (stage === 'religion') { openModal('religion'); await sleep(200); document.title = 'SHOWCASE religion · 万境纪元'; return; }
    if (stage === 'models') {
      // 3D 模型陈列（仅用于视觉验收）：在首都周围摆出全部兵种，清空遮挡物后拉近镜头。
      const h = state.humanFactionId, cap = state.cities[0];
      if (cap) {
        const spots = hexesInRange(cap.q, cap.r, 2).filter((s) => {
          const t = state.tiles[key(s.q, s.r)];
          return t && t.terrain !== 'mountain' && !TERRAIN[t.terrain].water && !G.getCityAt(state, key(s.q, s.r)) && !G.unitsAt(state, key(s.q, s.r)).length;
        });
        // 按与首都的距离和角度排成两圈，让所有模型尽量不被遮挡。
        spots.sort((a, b) => (Math.abs(Math.atan2(a.r - cap.r, a.q - cap.q)) - Math.abs(Math.atan2(b.r - cap.r, b.q - cap.q))));
        Object.keys(UNITS).forEach((type, i) => {
          const s = spots[i]; if (!s) return;
          const t = state.tiles[key(s.q, s.r)];
          t.feature = null; t.improvement = null; t.resource = null; t.district = null;
          const u = G.createUnit(state, h, type, s.q, s.r);
          u.movesLeft = 0;
        });
        renderer.centerOnTile(cap.q, cap.r);
        renderer.camera.zoom = 0.96;
        renderer.clampCamera();
        ui.selectedUnitId = null; ui.selectedCityId = null; ui.selectedTileKey = null; ui.reach = null;
        renderAll();
        await sleep(500);
      }
      document.title = 'SHOWCASE models · 万境纪元'; return;
    }
    if (stage === 'help') { openModal('help', { section: 'loop' }); await sleep(200); document.title = 'SHOWCASE help · 万境纪元'; return; }
    if (stage === 'victory') {
      state.over = { winnerId: state.humanFactionId, type: 'science', turn: 86 };
      state.turn = 86; renderAll(); ui.victoryShownKey = null; openModal('victory'); await sleep(200);
      document.title = 'SHOWCASE victory · 万境纪元'; return;
    }
    document.title = 'SHOWCASE play · 万境纪元';
  } catch (e) {
    console.error('showcase failed', e);
    document.title = 'SHOWCASE ERROR · 万境纪元';
  }
}

// 面向本地调试、教学与自动化验证的只读入口。游戏仍然完整运行在浏览器端，不依赖任何服务端逻辑。
if (typeof window !== 'undefined') {
  window.__WJ__ = {
    get state() { return state; },
    get ui() { return ui; },
    get renderer() { return renderer; },
    get modal() { return modal; },
    game: G, factions: FACTIONS, factionList: FACTION_LIST, techs: TECHS, civics: CIVICS,
    units: UNITS, districts: DISTRICTS, buildings: BUILDINGS, wonders: WONDERS, projects: PROJECTS,
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
