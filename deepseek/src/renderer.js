// 程序化地图渲染：所有地形、森林、山脉、城市、单位、河流、边界与特效都在 Canvas 上现画，
// 不使用任何外部图片素材。
import {
  TERRAIN, FEATURES, RESOURCES, IMPROVEMENTS, DISTRICTS, YIELD_META, YIELD_KEYS,
  FACTIONS, TILE_SIZE, UNITS,
} from './data.js';
import {
  DIRS, key, hexToPixel, pixelToHex, hexCorners, hexPath, EDGE_FOR_DIR,
} from './hex.js';
import {
  computeVisibility, getEffectiveProduction, getDistrictYields, getCityAt, getCityMaxHp, displayTileYields,
} from './game.js';
import { hash2 } from './rng.js';

const UI_FONT = '"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif';
const DISPLAY_FONT = '"STZhongsong", "FangSong", "Songti SC", "SimSun", serif';
const TS = TILE_SIZE;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function rgba(hex, alpha) {
  if (!hex) return `rgba(0,0,0,${alpha})`;
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function rrect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function fillRR(ctx, x, y, w, h, r, fill, stroke = null, lw = 1) {
  rrect(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function getMapBounds(state) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const k of state.tileOrder) {
    const t = state.tiles[k];
    const p = hexToPixel(t.q, t.r, TS);
    minX = Math.min(minX, p.x - 0.866 * TS);
    maxX = Math.max(maxX, p.x + 0.866 * TS);
    minY = Math.min(minY, p.y - TS);
    maxY = Math.max(maxY, p.y + TS);
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

export class WorldRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 0, y: 0, zoom: 0.86 };
    this.width = 0; this.height = 0; this.dpr = 1;
    this.hits = [];
    this.pattern = null;
    this.state = null;
    this.menuMode = false;
  }

  setSize(width, height, dpr) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = dpr || 1;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  resizeFromClient() {
    // 使用布局尺寸（clientWidth/clientHeight），不要用变换后的包围盒：
    // 该 2D 渲染器现在承担平面俯视备用视图与小地图，不再依赖 CSS 视角变换。
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w < 10 || h < 10) return false;
    this.setSize(w, h, dpr);
    return true;
  }

  worldToScreen(wx, wy) {
    return {
      x: this.width / 2 + (wx - this.camera.x) * this.camera.zoom,
      y: this.height / 2 + (wy - this.camera.y) * this.camera.zoom,
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: this.camera.x + (sx - this.width / 2) / this.camera.zoom,
      y: this.camera.y + (sy - this.height / 2) / this.camera.zoom,
    };
  }

  tileScreenPos(tile) {
    const p = hexToPixel(tile.q, tile.r, TS);
    return this.worldToScreen(p.x, p.y);
  }

  tileAtScreen(sx, sy) {
    if (!this.state) return null;
    const w = this.screenToWorld(sx, sy);
    const h = pixelToHex(w.x, w.y, TS);
    return this.state.tiles[key(h.q, h.r)] || null;
  }

  centerOnTile(q, r) {
    const p = hexToPixel(q, r, TS);
    this.camera.x = p.x; this.camera.y = p.y;
    this.clampCamera();
  }

  centerOnWorld(wx, wy) {
    this.camera.x = wx; this.camera.y = wy;
    this.clampCamera();
  }

  clampCamera() {
    if (!this.state) return;
    const b = getMapBounds(this.state);
    const margin = 160;
    this.camera.x = clamp(this.camera.x, b.minX - margin, b.maxX + margin);
    this.camera.y = clamp(this.camera.y, b.minY - margin, b.maxY + margin);
    this.camera.zoom = clamp(this.camera.zoom, 0.56, 1.7);
  }

  fitToMap(state, fraction = 0.92) {
    this.state = state;
    const b = getMapBounds(state);
    const zoom = Math.min(this.width * fraction / b.width, this.height * fraction / b.height);
    this.camera.zoom = clamp(zoom, 0.5, 1.5);
    this.camera.x = b.cx; this.camera.y = b.cy;
  }

  zoomAt(factor, sx, sy) {
    const before = this.screenToWorld(sx, sy);
    const nextZoom = clamp(this.camera.zoom * factor, 0.56, 1.7);
    if (nextZoom === this.camera.zoom) return;
    this.camera.zoom = nextZoom;
    // 让光标下的世界坐标保持不动。
    this.camera.x = before.x - (sx - this.width / 2) / nextZoom;
    this.camera.y = before.y - (sy - this.height / 2) / nextZoom;
    this.clampCamera();
  }

  hitTest(sx, sy) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (h.type === 'unit') {
        const dx = sx - h.x, dy = sy - h.y;
        if (dx * dx + dy * dy <= h.r * h.r) return h;
      } else if (h.type === 'city') {
        if (sx >= h.x && sx <= h.x + h.w && sy >= h.y && sy <= h.y + h.h) return h;
      }
    }
    return null;
  }

  ensurePattern() {
    if (this.pattern) return this.pattern;
    const c = document.createElement('canvas');
    c.width = 320; c.height = 320;
    const p = c.getContext('2d');
    p.clearRect(0, 0, 320, 320);
    for (let i = 0; i < 90; i++) {
      const x = hash2(i, 7, 901) * 320, y = hash2(i, 13, 902) * 320;
      const r = 0.4 + hash2(i, 17, 903) * 1.0;
      p.fillStyle = `rgba(180,215,215,${0.025 + hash2(i, 19, 904) * 0.08})`;
      p.beginPath(); p.arc(x, y, r, 0, Math.PI * 2); p.fill();
    }
    // 淡淡的经纬线
    p.strokeStyle = 'rgba(175,210,210,0.022)';
    p.lineWidth = 0.6;
    for (let i = 0; i < 320; i += 64) {
      p.beginPath(); p.moveTo(i + 0.5, 0); p.lineTo(i + 0.5, 320); p.stroke();
      p.beginPath(); p.moveTo(0, i + 0.5); p.lineTo(320, i + 0.5); p.stroke();
    }
    this.pattern = this.ctx.createPattern(c, 'repeat');
    return this.pattern;
  }

  // -------------------------------------------------------------------------
  // 主渲染入口
  // -------------------------------------------------------------------------
  render(state, ui = {}) {
    if (!this.width || !this.height) return;
    this.state = state;
    this.menuMode = !!ui.menu;
    const ctx = this.ctx;
    const dpr = this.dpr;
    const w = this.width, h = this.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1b25'); bg.addColorStop(1, '#07121a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = this.ensurePattern(); ctx.fillRect(0, 0, w, h);
    if (!state) { this.hits = []; return; }

    this.hits = [];
    const explored = this.menuMode ? null : (state.factions[state.humanFactionId]?.explored || {});
    const visible = this.menuMode ? null : computeVisibility(state, state.humanFactionId);
    const isExplored = (k) => this.menuMode || !!explored[k];
    const isVisible = (k) => this.menuMode || !!visible[k];

    const cityAt = new Map();
    if (!this.menuMode) for (const c of state.cities) cityAt.set(key(c.q, c.r), c);

    const zoom = this.camera.zoom;
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - this.camera.x * zoom), dpr * (h / 2 - this.camera.y * zoom));

    // 1. 地块
    for (const k of state.tileOrder) {
      const t = state.tiles[k];
      this.drawTile(ctx, state, t, k, isExplored(k), isVisible(k), ui, cityAt.get(k) || null);
    }

    // 2. 河流
    for (const e of Object.keys(state.rivers || {})) {
      const [ka, kb] = e.split('|');
      if (!state.tiles[ka] || !state.tiles[kb]) continue;
      if (!isExplored(ka) || !isExplored(kb)) continue;
      this.drawRiver(ctx, state.tiles[ka], state.tiles[kb], isVisible(ka) || isVisible(kb));
    }

    // 3. 边界
    for (const k of state.tileOrder) {
      const t = state.tiles[k];
      if (!t.owner || !isExplored(k)) continue;
      const x = hexToPixel(t.q, t.r, TS).x, y = hexToPixel(t.q, t.r, TS).y;
      const corners = hexCorners(x, y, TS * 0.955);
      const ownerColor = FACTIONS[t.owner]?.color || '#ffffff';
      for (let di = 0; di < 6; di++) {
        const [dq, dr] = DIRS[di];
        const nk = key(t.q + dq, t.r + dr);
        const nt = state.tiles[nk];
        if (nt) {
          if (nt.owner === t.owner) continue;
          if (!isExplored(nk)) continue;
        }
        const ei = EDGE_FOR_DIR[di];
        const a = corners[ei], b = corners[(ei + 1) % 6];
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = isVisible(k) ? 0.96 : 0.55;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        ctx.strokeStyle = 'rgba(3,12,17,0.62)'; ctx.lineWidth = 6.8; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        ctx.strokeStyle = ownerColor; ctx.lineWidth = 3.6; ctx.stroke();
        if (t.owner === state.humanFactionId) {
          ctx.beginPath(); ctx.moveTo(lerp(a[0], b[0], 0.2), lerp(a[1], b[1], 0.2)); ctx.lineTo(lerp(a[0], b[0], 0.8), lerp(a[1], b[1], 0.8));
          ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 0.9; ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (!this.menuMode) {
      // 4. 高亮：移动范围、攻击目标、区域选址
      this.drawHighlights(ctx, state, ui);
      // 5. 单位
      this.drawUnits(ctx, state, ui, cityAt);
      // 6. 城市横幅
      for (const c of state.cities) {
        if (!isExplored(key(c.q, c.r))) continue;
        this.drawCityBanner(ctx, state, c, ui, isVisible(key(c.q, c.r)));
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 画面四周的暗角
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(3,10,15,0)'); vg.addColorStop(1, 'rgba(3,10,15,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  }

  // -------------------------------------------------------------------------
  // 地块与地形
  // -------------------------------------------------------------------------
  drawTile(ctx, state, tile, tileKey, explored, visible, ui, city) {
    const { x, y } = hexToPixel(tile.q, tile.r, TS);
    const s = TS;
    if (!explored) {
      hexPath(ctx, x, y, s * 0.955);
      ctx.fillStyle = '#0c202b'; ctx.fill();
      ctx.strokeStyle = 'rgba(120,155,160,0.07)'; ctx.lineWidth = 1; ctx.stroke();
      // 未探索区域的星点
      for (let i = 0; i < 3; i++) {
        const dx = (hash2(tile.q * 3 + i, tile.r * 5 + i, 77) - 0.5) * s * 0.95;
        const dy = (hash2(tile.q * 5 + i, tile.r * 7 + i, 78) - 0.5) * s * 0.95;
        const rr = 0.6 + hash2(tile.q + i, tile.r - i, 79) * 0.9;
        ctx.beginPath(); ctx.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(175,214,216,${0.07 + hash2(tile.q + 9, tile.r + i, 80) * 0.10})`; ctx.fill();
      }
      return;
    }

    const td = TERRAIN[tile.terrain];
    // 基础色与渐变
    const g = ctx.createLinearGradient(x, y - s, x, y + s);
    g.addColorStop(0, td.colors[0]); g.addColorStop(1, td.colors[1]);
    hexPath(ctx, x, y, s * 0.955); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(4,13,19,0.34)'; ctx.lineWidth = 1; ctx.stroke();
    // 内侧高光
    hexPath(ctx, x, y, s * 0.955);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke();

    if (tile.terrain === 'mountain') {
      this.drawMountains(ctx, x, y, tile);
    } else {
      this.drawTerrainTexture(ctx, x, y, tile, td, s);
      if (tile.hills) this.drawHills(ctx, x, y, tile);
      if (tile.feature && !tile.district) this.drawFeature(ctx, x, y, tile);
    }

    if (tile.improvement && !tile.district) {
      this.drawImprovement(ctx, x, y, tile);
    }

    if (tile.district) {
      if (tile.district.complete) this.drawDistrict(ctx, x, y, tile, tile.district.type);
      else this.drawDistrictSite(ctx, x, y, tile, tile.district.type);
    }

    if (city && !tile.district) {
      this.drawCityCenter(ctx, x, y, state, city, tile);
    }

    // 资源印记
    if (tile.resource) {
      const rd = RESOURCES[tile.resource];
      ctx.save();
      ctx.beginPath(); ctx.arc(x - 22, y - 24, 10.5, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1d25'; ctx.fill();
      ctx.strokeStyle = rgba(rd.color, 0.95); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f8efd9'; ctx.font = `700 12px ${DISPLAY_FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(rd.glyph, x - 22, y - 23);
      ctx.restore();
    }
    if (tile.improvement && !tile.district) {
      const imp = IMPROVEMENTS[tile.improvement];
      ctx.save();
      ctx.beginPath(); ctx.arc(x + 22, y - 23, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f2e6ca'; ctx.fill();
      ctx.strokeStyle = 'rgba(65,45,23,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#3a2a18'; ctx.font = `700 11px ${DISPLAY_FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(imp.glyph, x + 22, y - 22);
      ctx.restore();
    }

    // 产出提示
    if (ui.showYields && visible && !this.menuMode && !city && !(tile.district && !tile.district.complete)) {
      let yields = null;
      if (tile.district && tile.district.complete) {
        const c = getCityAt(state, tileKey);
        if (c) yields = getDistrictYields(state, c, tile);
      } else {
        yields = { yields: this._displayYields(state, tile) };
      }
      if (yields) this.drawYieldPill(ctx, x, y, tile, yields.yields);
    }

    // 战争迷雾
    if (!visible) {
      hexPath(ctx, x, y, s * 0.955);
      ctx.fillStyle = 'rgba(6,20,30,0.56)'; ctx.fill();
      hexPath(ctx, x, y, s * 0.955);
      ctx.strokeStyle = 'rgba(160,200,205,0.05)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  _displayYields(state, tile) {
    return displayTileYields(state, tile);
  }

  drawTerrainTexture(ctx, x, y, tile, td, s) {
    const h = (i, salt = 17) => hash2(tile.q * 5 + i, tile.r * 7 + i, salt);
    ctx.save();
    ctx.lineCap = 'round';
    if (tile.terrain === 'grass') {
      ctx.strokeStyle = rgba(td.brush, 0.45); ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const px = x + (h(i, 11) - 0.5) * 46, py = y + (h(i, 12) - 0.5) * 38;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 2.5, py - 4); ctx.moveTo(px, py); ctx.lineTo(px + 2.7, py - 3.5); ctx.stroke();
      }
    } else if (tile.terrain === 'plains') {
      ctx.strokeStyle = rgba(td.brush, 0.36); ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const px = x + (h(i, 21) - 0.5) * 44, py = y + (h(i, 22) - 0.5) * 34;
        ctx.beginPath(); ctx.moveTo(px - 4, py + 2); ctx.lineTo(px + 4, py - 2); ctx.stroke();
      }
    } else if (tile.terrain === 'desert') {
      ctx.strokeStyle = rgba(td.brush, 0.42); ctx.lineWidth = 1.1;
      for (let i = 0; i < 3; i++) {
        const px = x + (h(i, 31) - 0.5) * 42, py = y + (h(i, 32) - 0.5) * 34;
        ctx.beginPath(); ctx.moveTo(px - 7, py); ctx.quadraticCurveTo(px - 3, py - 3, px, py); ctx.quadraticCurveTo(px + 4, py + 3, px + 8, py); ctx.stroke();
      }
    } else if (tile.terrain === 'tundra' || tile.terrain === 'snow') {
      ctx.fillStyle = rgba(td.brush, tile.terrain === 'snow' ? 0.5 : 0.35);
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(x + (h(i, 41) - 0.5) * 48, y + (h(i, 42) - 0.5) * 38, 1 + h(i, 43) * 1.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (tile.terrain === 'coast' || tile.terrain === 'ocean') {
      const isCoast = tile.terrain === 'coast';
      ctx.strokeStyle = rgba(td.brush, isCoast ? 0.38 : 0.22); ctx.lineWidth = 1.4;
      for (let i = 0; i < 2; i++) {
        const px = x + (h(i, 51) - 0.5) * 32, py = y + (h(i, 52) - 0.5) * 32;
        ctx.beginPath(); ctx.moveTo(px - 9, py); ctx.quadraticCurveTo(px - 4, py - 4, px, py); ctx.quadraticCurveTo(px + 4, py + 4, px + 9, py); ctx.stroke();
      }
      if (isCoast) {
        ctx.strokeStyle = 'rgba(255,255,255,0.11)'; ctx.lineWidth = 1;
        for (let i = 0; i < 2; i++) {
          const px = x + (h(i, 61) - 0.5) * 50, py = y + (h(i, 62) - 0.5) * 40;
          ctx.beginPath(); ctx.arc(px, py, 3, 0.2, 2.1); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  drawHills(ctx, x, y) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(24,38,29,0.28)'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(x - 25, y + 13); ctx.quadraticCurveTo(x - 11, y - 2, x + 3, y + 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 2, y + 4); ctx.quadraticCurveTo(x + 12, y - 5, x + 24, y + 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,245,215,0.17)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 23, y + 10); ctx.quadraticCurveTo(x - 11, y - 4, x + 2, y + 8); ctx.stroke();
    ctx.restore();
  }

  drawMountains(ctx, x, y, tile) {
    const seed = hash2(tile.q, tile.r, 44);
    ctx.save();
    // 左侧主峰
    let peak = (cx, baseY, topY, halfW, shade = 0.86) => {
      ctx.beginPath();
      ctx.moveTo(cx - halfW, baseY); ctx.lineTo(cx, topY); ctx.lineTo(cx + halfW, baseY); ctx.closePath();
      ctx.fillStyle = shade > 0.82 ? '#6e7e7f' : '#627275'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, topY); ctx.lineTo(cx + halfW, baseY); ctx.lineTo(cx + halfW * 0.16, baseY); ctx.closePath();
      ctx.fillStyle = 'rgba(20,35,42,0.38)'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.58, topY + (baseY - topY) * 0.42);
      ctx.lineTo(cx - halfW * 0.16, topY + (baseY - topY) * 0.2);
      ctx.lineTo(cx + halfW * 0.18, topY + (baseY - topY) * 0.44);
      ctx.lineTo(cx + halfW * 0.42, topY + (baseY - topY) * 0.35);
      ctx.lineTo(cx + halfW * 0.72, topY + (baseY - topY) * 0.58);
      ctx.lineTo(cx + halfW * 0.46, topY + (baseY - topY) * 0.5);
      ctx.lineTo(cx + halfW * 0.18, topY + (baseY - topY) * 0.58);
      ctx.closePath();
      ctx.fillStyle = 'rgba(232,239,232,0.86)'; ctx.fill();
    };
    peak(x - 9 + (seed - 0.5) * 4, y + 29, y - 28, 27, 0.88);
    peak(x + 15, y + 28, y - 17, 19, 0.72);
    // 山脚
    ctx.fillStyle = 'rgba(48,67,69,0.45)';
    ctx.beginPath(); ctx.ellipse(x, y + 27, 29, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawFeature(ctx, x, y, tile) {
    const f = tile.feature;
    const seed = hash2(tile.q * 3, tile.r * 5, 51);
    ctx.save();
    if (f === 'forest') {
      const cols = FEATURES.forest.colors;
      const spots = [
        [-18, 9, 0.92], [-5, -6, 1.04], [11, 5, 0.9], [20, 16, 0.7], [-2, 20, 0.78],
      ];
      for (const [dx, dy, sc] of spots) {
        const jx = (seed - 0.5) * 2;
        this.drawPine(ctx, x + dx + jx, y + dy, 15 * sc, cols, 0.5 + sc * 0.45);
      }
    } else if (f === 'rainforest') {
      const cols = FEATURES.rainforest.colors;
      const spots = [[-15, 8, 1], [2, -5, 1.12], [16, 12, 0.92], [-2, 19, 0.82]];
      for (const [dx, dy, sc] of spots) {
        ctx.fillStyle = 'rgba(7,23,18,0.24)';
        ctx.beginPath(); ctx.ellipse(x + dx, y + dy + 9 * sc, 15 * sc, 6 * sc, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cols[0];
        ctx.beginPath(); ctx.arc(x + dx - 4 * sc, y + dy, 10 * sc, 0, Math.PI * 2); ctx.arc(x + dx + 5 * sc, y + dy + 2 * sc, 10.5 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cols[1];
        ctx.beginPath(); ctx.arc(x + dx - 1 * sc, y + dy - 5 * sc, 9 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(210,238,150,0.17)';
        ctx.beginPath(); ctx.arc(x + dx - 3 * sc, y + dy - 7 * sc, 4 * sc, 0, Math.PI * 2); ctx.fill();
      }
    } else if (f === 'marsh') {
      ctx.fillStyle = 'rgba(41,98,100,0.55)';
      ctx.beginPath(); ctx.ellipse(x - 4, y + 6, 25, 12, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(150,207,194,0.25)';
      ctx.beginPath(); ctx.ellipse(x - 10, y + 2, 12, 4, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(36,83,61,0.85)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      for (const [dx, dy, hh] of [[8, 8, 18], [14, 10, 14], [-17, 11, 15], [1, 12, 12]]) {
        const bx = x + dx, by = y + dy;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 2, by - hh * 0.5, bx - 1, by - hh); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(bx + 1, by - hh * 0.55, 2.3, 5, 0.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(86,125,83,0.9)'; ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPine(ctx, cx, cy, h, cols, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(7,22,17,0.28)';
    ctx.beginPath(); ctx.ellipse(cx + 3, cy + 5, h * 0.6, h * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4b3626';
    ctx.fillRect(cx - 1.6, cy - h * 0.1, 3.2, h * 0.55);
    ctx.fillStyle = cols[0];
    for (let i = 0; i < 3; i++) {
      const top = cy - h * 1.05 + i * h * 0.3;
      const w = h * (0.3 + i * 0.16);
      ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx + w, top + h * 0.55); ctx.lineTo(cx - w, top + h * 0.55); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = cols[1];
    ctx.beginPath(); ctx.moveTo(cx, cy - h * 1.05); ctx.lineTo(cx - h * 0.2, cy - h * 0.55); ctx.lineTo(cx - h * 0.03, cy - h * 0.55); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawImprovement(ctx, x, y, tile) {
    ctx.save();
    const imp = tile.improvement;
    if (imp === 'farm') {
      ctx.strokeStyle = 'rgba(236,222,157,0.78)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(x - 22, y + 9 + i * 3.4); ctx.quadraticCurveTo(x, y + 4 + i * 3.4, x + 22, y + 9 + i * 3.4); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(122,161,84,0.45)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    } else if (imp === 'mine') {
      ctx.fillStyle = 'rgba(49,62,64,0.75)'; ctx.beginPath(); ctx.ellipse(x, y + 15, 21, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d6c29d'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 12, y + 12); ctx.lineTo(x - 2, y - 6); ctx.lineTo(x + 10, y + 12); ctx.moveTo(x - 10, y - 1); ctx.lineTo(x + 6, y - 5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,222,150,0.75)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x - 7, y + 8); ctx.lineTo(x + 1, y + 6); ctx.stroke();
      ctx.fillStyle = '#c7d1cd';
      ctx.beginPath(); ctx.moveTo(x + 4, y + 18); ctx.lineTo(x + 11, y + 7); ctx.lineTo(x + 18, y + 18); ctx.closePath(); ctx.fill();
    } else if (imp === 'grove') {
      // 林场：在森林之间添一处小木屋与栅栏
      ctx.fillStyle = '#4d3523'; ctx.fillRect(x + 2, y + 6, 13, 8);
      ctx.fillStyle = '#d8bf90'; ctx.beginPath(); ctx.moveTo(x, y + 7); ctx.lineTo(x + 8.5, y); ctx.lineTo(x + 17, y + 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(238,219,178,0.7)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - 22, y + 16); ctx.lineTo(x - 22, y + 10); ctx.moveTo(x - 17, y + 16); ctx.lineTo(x - 17, y + 10); ctx.moveTo(x - 23, y + 12); ctx.lineTo(x - 16, y + 12); ctx.stroke();
    }
    ctx.restore();
  }

  drawDistrictSite(ctx, x, y, tile, type) {
    const def = DISTRICTS[type];
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(x, y + 2, 20, 0, Math.PI * 2);
    ctx.fillStyle = rgba(def.color, 0.12); ctx.fill();
    ctx.strokeStyle = rgba(def.color, 0.8); ctx.lineWidth = 2; ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f4e6c8'; ctx.font = `700 19px ${DISPLAY_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, x, y + 3);
    ctx.strokeStyle = 'rgba(244,230,200,0.5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 17, y - 17); ctx.lineTo(x + 17, y - 17); ctx.moveTo(x - 17, y - 17); ctx.lineTo(x - 17, y + 17); ctx.stroke();
    ctx.restore();
  }

  drawDistrict(ctx, x, y, tile, type) {
    const def = DISTRICTS[type];
    ctx.save();
    // 每个区域都坐落在淡淡的基座光晕中
    const glow = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 28);
    glow.addColorStop(0, rgba(def.color, 0.22)); glow.addColorStop(1, rgba(def.color, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + 2, 28, 0, Math.PI * 2); ctx.fill();
    if (type === 'campus') {
      ctx.fillStyle = 'rgba(11,35,46,0.55)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d8d1be'; ctx.beginPath(); ctx.ellipse(x - 4, y + 5, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8dec8'; ctx.beginPath(); ctx.arc(x - 4, y + 1, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#5c9bc0'; ctx.beginPath(); ctx.arc(x - 4, y + 1, 11, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(21,48,61,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = '#e6c37b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 1, y + 1); ctx.lineTo(x + 11, y - 11); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 13, y - 13, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#f4e4b1'; ctx.fill();
      ctx.fillStyle = 'rgba(132,214,239,0.8)';
      for (const [dx, dy] of [[-18, -14], [20, -6], [-19, 20]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 1.3, 0, Math.PI * 2); ctx.fill(); }
    } else if (type === 'market') {
      ctx.fillStyle = 'rgba(27,23,15,0.4)'; ctx.beginPath(); ctx.ellipse(x, y + 17, 23, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6e5035'; ctx.fillRect(x - 17, y + 3, 34, 12);
      ctx.fillStyle = '#3a2a1b'; ctx.fillRect(x - 14, y + 15, 3, 6); ctx.fillRect(x + 11, y + 15, 3, 6);
      const cols = ['#e3ae5e', '#f3e3c4'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = cols[i % 2];
        ctx.beginPath(); ctx.moveTo(x - 20 + i * 6.7, y + 3); ctx.lineTo(x - 17 + i * 6.7, y - 10); ctx.lineTo(x - 10.4 + i * 6.7, y - 10); ctx.lineTo(x - 13.4 + i * 6.7, y + 3); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#e9c770'; ctx.beginPath(); ctx.arc(x - 10, y + 10, 2.4, 0, Math.PI * 2); ctx.arc(x + 3, y + 11, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9fbe86'; ctx.beginPath(); ctx.arc(x + 13, y + 8, 3, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'theater') {
      ctx.fillStyle = 'rgba(38,29,46,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 17, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 0 ? '#e7d8bd' : i === 1 ? '#bfa7c6' : '#8c739d';
        ctx.lineWidth = 3 - i * 0.5 * (1 / 2);
        ctx.beginPath(); ctx.ellipse(x, y + 14 + i * 2.2, 21 - i * 5, 9 - i * 2, 0, Math.PI, 0); ctx.stroke();
      }
      ctx.fillStyle = '#e8c77d'; ctx.beginPath(); ctx.arc(x - 18, y - 4, 3, 0, Math.PI * 2); ctx.arc(x + 18, y - 4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#bf9de2'; ctx.beginPath(); ctx.arc(x, y - 9, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(x - 1.5, y - 10.5, 1.5, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'industry') {
      ctx.fillStyle = 'rgba(33,24,16,0.4)'; ctx.beginPath(); ctx.ellipse(x, y + 17, 23, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6e5540'; ctx.fillRect(x - 19, y + 1, 28, 15);
      ctx.fillStyle = '#8b6b4c'; ctx.beginPath(); ctx.moveTo(x - 19, y + 1); ctx.lineTo(x - 11, y - 7); ctx.lineTo(x - 3, y + 1); ctx.lineTo(x + 5, y - 7); ctx.lineTo(x + 9, y + 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4e3a2c'; ctx.fillRect(x + 11, y - 9, 6, 25);
      ctx.fillStyle = '#e6a96d'; ctx.beginPath(); ctx.arc(x - 6, y + 8, 7.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4e3a2c'; ctx.beginPath(); ctx.arc(x - 6, y + 8, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(238,231,214,0.28)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + 14, y - 18, 5, Math.PI * 0.1, Math.PI * 1.4); ctx.stroke();
    }
    ctx.restore();
  }

  drawCityCenter(ctx, x, y, state, city, tile) {
    const f = FACTIONS[city.factionId];
    ctx.save();
    // 阴影与地基
    ctx.fillStyle = 'rgba(4,14,20,0.38)';
    ctx.beginPath(); ctx.ellipse(x, y + 17, 31, 12, 0, 0, Math.PI * 2); ctx.fill();
    // 外围城墙与垛口
    ctx.fillStyle = '#d8c9aa'; ctx.strokeStyle = '#4a3a29'; ctx.lineWidth = 1.3;
    rrect(ctx, x - 27, y + 3, 54, 12, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b39d7a';
    for (let i = 0; i < 7; i++) ctx.fillRect(x - 25 + i * 7.6, y + 1.5, 3.3, 3);
    // 后层塔
    if (city.pop >= 4 || city.wonders.length) {
      ctx.fillStyle = '#cdbb99'; ctx.fillRect(x - 24, y - 17, 9, 23);
      ctx.fillStyle = f.deep; ctx.beginPath(); ctx.moveTo(x - 27, y - 17); ctx.lineTo(x - 19.5, y - 27); ctx.lineTo(x - 12, y - 17); ctx.closePath(); ctx.fill();
    }
    // 主堡
    const mainH = 21 + Math.min(8, city.pop * 1.2);
    ctx.fillStyle = '#e9dbc0'; ctx.fillRect(x - 8, y - mainH + 2, 16, mainH + 3);
    ctx.strokeStyle = '#493929'; ctx.lineWidth = 1.3; ctx.strokeRect(x - 8, y - mainH + 2, 16, mainH + 3);
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.moveTo(x - 12, y - mainH + 2); ctx.lineTo(x, y - mainH - 13); ctx.lineTo(x + 12, y - mainH + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = f.deep; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(x, y - mainH - 13); ctx.lineTo(x + 12, y - mainH + 2); ctx.lineTo(x + 4, y - mainH + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = f.deep; ctx.fillRect(x - 2, y - 9, 4, 8);
    ctx.fillStyle = '#f6d581'; ctx.fillRect(x - 5.5, y - mainH + 8, 2.4, 3.2); ctx.fillRect(x + 3.2, y - mainH + 8, 2.4, 3.2);
    // 旗帜
    ctx.strokeStyle = '#f1e4c9'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y - mainH - 13); ctx.lineTo(x, y - mainH - 24); ctx.stroke();
    ctx.fillStyle = f.color; ctx.beginPath(); ctx.moveTo(x, y - mainH - 24); ctx.lineTo(x + 12, y - mainH - 21); ctx.lineTo(x, y - mainH - 17); ctx.closePath(); ctx.fill();
    // 侧屋
    ctx.fillStyle = '#ddcfb3'; ctx.strokeStyle = '#4a3a29'; ctx.lineWidth = 1.1;
    ctx.fillRect(x + 10, y - 5, 12, 18); ctx.strokeRect(x + 10, y - 5, 12, 18);
    ctx.fillStyle = f.color; ctx.beginPath(); ctx.moveTo(x + 7, y - 5); ctx.lineTo(x + 16, y - 14); ctx.lineTo(x + 25, y - 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f.deep; ctx.fillRect(x + 14.5, y + 2, 3.3, 6);
    // 左侧小屋
    ctx.fillStyle = '#d2c1a0'; ctx.fillRect(x - 22, y - 3, 11, 15);
    ctx.fillStyle = f.deep; ctx.beginPath(); ctx.moveTo(x - 24, y - 3); ctx.lineTo(x - 16.5, y - 11); ctx.lineTo(x - 9, y - 3); ctx.closePath(); ctx.fill();
    // 人口越多，灯火越多
    if (city.pop >= 3) {
      ctx.fillStyle = '#ffdc86';
      ctx.beginPath(); ctx.arc(x + 19, y + 1, 1.2, 0, Math.PI * 2); ctx.arc(x - 17, y + 3, 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawYieldPill(ctx, x, y, tile, yields) {
    const parts = [];
    for (const k of YIELD_KEYS) if (yields && yields[k] > 0) parts.push(k);
    if (!parts.length) return;
    const step = 14, pw = parts.length * step + 8, ph = 16, py = y + 20;
    ctx.save();
    fillRR(ctx, x - pw / 2, py, pw, ph, 8, 'rgba(7,19,27,0.78)', 'rgba(245,230,196,0.16)', 0.9);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < parts.length; i++) {
      const k = parts[i], meta = YIELD_META[k];
      const cx = x - pw / 2 + 4 + step / 2 + i * step, cy = py + ph / 2;
      ctx.beginPath(); ctx.arc(cx, cy, 6.2, 0, Math.PI * 2); ctx.fillStyle = meta.color; ctx.fill();
      ctx.fillStyle = 'rgba(12,25,29,0.9)'; ctx.font = `800 8.5px ${UI_FONT}`;
      ctx.fillText(meta.glyph, cx, cy + 0.8);
    }
    ctx.restore();
  }

  drawRiver(ctx, ta, tb, bright) {
    const pa = hexToPixel(ta.q, ta.r, TS), pb = hexToPixel(tb.q, tb.r, TS);
    const dq = tb.q - ta.q, dr = tb.r - ta.r;
    let dir = -1;
    for (let i = 0; i < 6; i++) if (DIRS[i][0] === dq && DIRS[i][1] === dr) { dir = i; break; }
    if (dir < 0) return;
    const corners = hexCorners(pa.x, pa.y, TS * 0.955);
    const ei = EDGE_FOR_DIR[dir];
    const a = corners[ei], b = corners[(ei + 1) % 6];
    ctx.save();
    ctx.lineCap = 'round';
    // 略微弯曲的河道
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const nx = -(b[1] - a[1]), ny = (b[0] - a[0]);
    const norm = Math.hypot(nx, ny) || 1;
    const bow = ((ta.q + tb.r) % 2 === 0 ? 1 : -1) * 2.0;
    const cx = mx + (nx / norm) * bow, cy = my + (ny / norm) * bow;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cx, cy, b[0], b[1]);
    ctx.strokeStyle = 'rgba(3,14,22,0.55)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cx, cy, b[0], b[1]);
    ctx.strokeStyle = bright ? '#56b1cb' : 'rgba(62,126,148,0.72)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cx, cy, b[0], b[1]);
    ctx.strokeStyle = 'rgba(196,239,238,0.35)'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.restore();
    void pb;
  }

  // -------------------------------------------------------------------------
  // 高亮与路径
  // -------------------------------------------------------------------------
  drawHighlights(ctx, state, ui) {
    const hover = ui.hoverKey ? state.tiles[ui.hoverKey] : null;
    const outline = (tile, stroke, width, fill = null, dash = null) => {
      const p = hexToPixel(tile.q, tile.r, TS);
      ctx.save();
      hexPath(ctx, p.x, p.y, TS * 0.90);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (dash) ctx.setLineDash(dash);
      ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke();
      ctx.restore();
    };
    // 可到达
    if (ui.reach && !ui.placement) {
      for (const k of Object.keys(ui.reach.reachable || {})) {
        const t = state.tiles[k];
        if (!t) continue;
        outline(t, 'rgba(255,236,184,0.45)', 1.6, 'rgba(255,236,184,0.075)', [5, 5]);
        const p = hexToPixel(t.q, t.r, TS);
        ctx.save();
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,239,200,0.6)'; ctx.fill();
        ctx.restore();
      }
    }
    const attacks = ui.reach?.attackTargets || ui.attackHighlights || {};
    for (const k of Object.keys(attacks)) {
      const t = state.tiles[k];
      if (!t) continue;
      const p = hexToPixel(t.q, t.r, TS);
      ctx.save();
      hexPath(ctx, p.x, p.y, TS * 0.91);
      ctx.fillStyle = ui.hoverKey === k ? 'rgba(214,82,66,0.28)' : 'rgba(214,82,66,0.14)';
      ctx.fill();
      ctx.strokeStyle = '#ff9a7e'; ctx.lineWidth = 2.7;
      ctx.shadowColor = 'rgba(255,110,80,0.75)'; ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,214,190,0.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 11, p.y); ctx.lineTo(p.x - 3, p.y); ctx.moveTo(p.x + 3, p.y); ctx.lineTo(p.x + 11, p.y); ctx.stroke();
      ctx.restore();
    }
    // 区域选址
    if (ui.placement && ui.placement.tiles) {
      for (const k of ui.placement.tiles) {
        const t = state.tiles[k];
        if (!t) continue;
        const isHover = ui.hoverKey === k;
        const p = hexToPixel(t.q, t.r, TS);
        ctx.save();
        hexPath(ctx, p.x, p.y, TS * 0.9);
        ctx.fillStyle = isHover ? 'rgba(104,213,198,0.28)' : 'rgba(104,213,198,0.13)';
        ctx.fill();
        ctx.strokeStyle = isHover ? '#b9f4e9' : 'rgba(124,222,207,0.8)';
        ctx.lineWidth = isHover ? 3 : 2;
        ctx.setLineDash(isHover ? [] : [5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(197,246,237,0.95)';
        ctx.beginPath(); ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x + 6, p.y); ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x, p.y + 6); ctx.stroke();
        ctx.restore();
      }
    }
    // 路径预览
    if (ui.hoverPath && ui.hoverPath.length >= 2 && !ui.placement) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash([1.5, 7]);
      ctx.strokeStyle = 'rgba(255,238,188,0.92)'; ctx.lineWidth = 3.2;
      ctx.shadowColor = 'rgba(255,212,128,0.65)'; ctx.shadowBlur = 6;
      ctx.beginPath();
      ui.hoverPath.forEach((k, i) => {
        const t = state.tiles[k]; if (!t) return;
        const p = hexToPixel(t.q, t.r, TS);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();
    }
    // 悬停与选中
    if (hover) outline(hover, 'rgba(255,243,214,0.55)', 2.1, null, null);
    if (ui.selectedKey && state.tiles[ui.selectedKey]) {
      outline(state.tiles[ui.selectedKey], 'rgba(255,221,146,0.95)', 2.8, null, null);
    }
  }

  // -------------------------------------------------------------------------
  // 单位与城市横幅
  // -------------------------------------------------------------------------
  drawUnits(ctx, state, ui, cityAt) {
    const visible = computeVisibility(state, state.humanFactionId);
    const explored = state.factions[state.humanFactionId]?.explored || {};
    const visibleUnits = state.units.filter((u) => u.factionId === state.humanFactionId || (visible[key(u.q, u.r)] && explored[key(u.q, u.r)]));
    if (!visibleUnits.length) return;
    const stacks = new Map();
    for (const u of visibleUnits) {
      const k = key(u.q, u.r);
      if (!stacks.has(k)) stacks.set(k, []);
      stacks.get(k).push(u);
    }
    // 先画上方行，再画下方行。
    visibleUnits.sort((a, b) => (a.r - b.r) || (a.q - b.q) || (a.id - b.id));
    for (const u of visibleUnits) {
      const tk = key(u.q, u.r);
      const t = state.tiles[tk];
      if (!t) continue;
      const p = hexToPixel(t.q, t.r, TS);
      const stack = stacks.get(tk).slice().sort((a, b) => (a.unitClass === 'military' ? -1 : 1) - (b.unitClass === 'military' ? -1 : 1) || a.id - b.id);
      const idx = stack.findIndex((x) => x.id === u.id);
      let ox = 0;
      if (stack.length === 2) ox = idx === 0 ? -12.5 : 12.5;
      else if (stack.length > 2) ox = (idx - (stack.length - 1) / 2) * 18;
      const inCity = cityAt.has(tk);
      const baseY = p.y + (inCity ? 16 : 2);
      this.drawUnit(ctx, state, u, p.x + ox, baseY, ui);
    }
  }

  drawUnit(ctx, state, unit, cx, cy, ui) {
    const f = FACTIONS[unit.factionId];
    const def = UNITS[unit.type];
    const selected = ui.selectedUnitId === unit.id;
    const human = unit.factionId === state.humanFactionId;
    const spent = human && unit.movesLeft <= 0;
    ctx.save();
    // 阴影
    ctx.fillStyle = 'rgba(3,12,18,0.42)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 18, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
    if (selected) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffe2a3'; ctx.lineWidth = 2.6;
      ctx.shadowColor = 'rgba(255,206,122,0.9)'; ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();
    }
    // 外缘
    ctx.beginPath(); ctx.arc(cx, cy, 17.6, 0, Math.PI * 2);
    ctx.fillStyle = '#f4e8ce'; ctx.fill();
    ctx.strokeStyle = selected ? '#ffe2a3' : 'rgba(30,21,12,0.75)'; ctx.lineWidth = selected ? 2 : 1.4; ctx.stroke();
    // 内圆
    const g = ctx.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, 17);
    g.addColorStop(0, f.light); g.addColorStop(0.55, f.color); g.addColorStop(1, f.deep);
    ctx.beginPath(); ctx.arc(cx, cy, 14.4, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = rgba(f.ink, 0.55); ctx.lineWidth = 1; ctx.stroke();
    // 行动不消耗时的强调弧：可行动的人类单位外圈有一圈金线。
    if (human && unit.movesLeft > 0 && !unit.fortified && !spent) {
      ctx.beginPath(); ctx.arc(cx, cy, 20.3, -Math.PI * 0.85, Math.PI * 0.15);
      ctx.strokeStyle = 'rgba(255,217,138,0.9)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.stroke();
    }
    // 单位字
    ctx.fillStyle = f.ink; ctx.font = `700 18px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, cx, cy + 1.2);
    if (spent) {
      ctx.beginPath(); ctx.arc(cx, cy, 17.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7,19,26,0.38)'; ctx.fill();
      ctx.fillStyle = 'rgba(248,235,209,0.7)'; ctx.font = `700 16px ${DISPLAY_FONT}`;
      ctx.fillText('·', cx, cy);
    }
    // 生命条
    if (unit.hp < unit.maxHp || selected) {
      const bw = 34, bh = 3.8, bx = cx - bw / 2, by = cy + 21;
      fillRR(ctx, bx - 1, by - 1, bw + 2, bh + 2, 2.4, 'rgba(6,16,22,0.8)');
      const frac = clamp(unit.hp / unit.maxHp, 0, 1);
      fillRR(ctx, bx, by, bw * frac, bh, 1.8, frac > 0.6 ? '#8bd18e' : frac > 0.3 ? '#efc16f' : '#ee7b6c');
    }
    // 等级
    if (unit.level > 1) {
      ctx.beginPath(); ctx.arc(cx - 13, cy - 13, 6.6, 0, Math.PI * 2);
      ctx.fillStyle = '#1a2630'; ctx.fill(); ctx.strokeStyle = '#f0cd80'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#ffe4a5'; ctx.font = `700 9px ${UI_FONT}`; ctx.fillText(String(unit.level), cx - 13, cy - 12);
    }
    // 驻守徽记
    if (unit.fortified) {
      ctx.beginPath(); ctx.arc(cx + 13, cy - 13, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#182a31'; ctx.fill(); ctx.strokeStyle = '#e9c886'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#f3d592'; ctx.font = `700 9px ${DISPLAY_FONT}`; ctx.fillText('守', cx + 13, cy - 12);
    }
    // 生成点击命中区
    const sp = this.worldToScreen(cx, cy);
    this.hits.push({ type: 'unit', id: unit.id, x: sp.x, y: sp.y, r: 21 * this.camera.zoom + 3 });
    ctx.restore();
  }

  drawCityBanner(ctx, state, city, ui, visible) {
    if (this.menuMode) return;
    const f = FACTIONS[city.factionId];
    const p = hexToPixel(city.q, city.r, TS);
    const selected = ui.selectedCityId === city.id;
    ctx.save();
    const title = city.name;
    ctx.font = `700 13px ${DISPLAY_FONT}`;
    const nameW = ctx.measureText(title).width;
    let badgeW = 0, badgeText = '';
    if (city.production) {
      badgeText = this._productionGlyph(city.production);
      badgeW = 30;
    }
    const w = 23 + nameW + badgeW + 16;
    const h = 27;
    const bx = p.x - w / 2, by = p.y - 73;
    const x0 = bx, y0 = by;
    ctx.globalAlpha = visible ? 1 : 0.82;
    // 阴影
    fillRR(ctx, x0 + 1.5, y0 + 2.5, w, h, 9, 'rgba(2,10,15,0.45)');
    // 主体
    const grade = ctx.createLinearGradient(0, y0, 0, y0 + h);
    grade.addColorStop(0, f.light); grade.addColorStop(1, f.color);
    fillRR(ctx, x0, y0, w, h, 9, grade, f.deep, 1.5);
    if (selected) {
      ctx.save(); rrect(ctx, x0 - 3, y0 - 3, w + 6, h + 6, 11);
      ctx.strokeStyle = '#ffe2a1'; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(255,207,121,0.8)'; ctx.shadowBlur = 11; ctx.stroke(); ctx.restore();
    }
    // 人口徽章
    ctx.beginPath(); ctx.arc(x0 + 13, y0 + h / 2, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12,26,32,0.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,195,0.75)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffe8b1'; ctx.font = `700 11px ${UI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(city.pop), x0 + 13, y0 + h / 2 + 0.5);
    // 城市名
    ctx.fillStyle = f.ink; ctx.font = `700 13px ${DISPLAY_FONT}`; ctx.textAlign = 'left';
    ctx.fillText(title, x0 + 26, y0 + h / 2 + 0.7);
    // 首都标记 / 生产标记
    if (city.isCapital) {
      ctx.fillStyle = f.ink; ctx.beginPath();
      const sx = x0 + w - 8, sy = y0 + 7;
      ctx.moveTo(sx, sy - 4); ctx.lineTo(sx + 3.8, sy - 1.2); ctx.lineTo(sx + 2.6, sy + 3.8); ctx.lineTo(sx - 2.6, sy + 3.8); ctx.lineTo(sx - 3.8, sy - 1.2); ctx.closePath(); ctx.fill();
    } else if (city.production) {
      ctx.fillStyle = 'rgba(15,28,33,0.86)'; ctx.beginPath(); ctx.arc(x0 + w - 12, y0 + h / 2, 8.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.light; ctx.font = `700 10px ${DISPLAY_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, x0 + w - 12, y0 + h / 2 + 0.5);
    }
    // 生命条
    const maxHp = getCityMaxHp(state, city);
    if (city.hp < maxHp || selected) {
      fillRR(ctx, x0 + 3, y0 + h + 2.5, w - 6, 3.2, 2, 'rgba(5,15,21,0.72)');
      const frac = clamp(city.hp / maxHp, 0, 1);
      fillRR(ctx, x0 + 4, y0 + h + 3.2, Math.max(1, (w - 8) * frac), 1.8, 1, frac > 0.55 ? '#9ed38d' : frac > 0.25 ? '#f0c56e' : '#f08a77');
    }
    ctx.restore();
    if (!this.menuMode) {
      const sp = this.worldToScreen(x0, y0);
      const z = this.camera.zoom;
      this.hits.push({ type: 'city', id: city.id, x: sp.x, y: sp.y, w: w * z, h: h * z });
    }
  }

  _productionGlyph(p) {
    if (!p) return '·';
    if (p.kind === 'unit') return UNITS[p.id]?.glyph || '兵';
    if (p.kind === 'district') return DISTRICTS[p.id]?.glyph || '区';
    if (p.kind === 'wonder') return '奇';
    if (p.kind === 'project') return '程';
    const defs = { granary: '仓', barracks: '校', council: '议', observatory: '观', library: '书', shop: '铺', hall: '乐', foundry: '锻' };
    return defs[p.id] || '建';
  }
}

// 小地图：使用与主地图相同的世界坐标，但用极简色块呈现地形与势力。
export function drawMinimap(canvas, state, cameraInfo, opts = {}) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = rect.width, h = rect.height;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(6,18,26,0.72)';
  rrect(ctx, 0, 0, w, h, 11); ctx.fill();
  const b = getMapBounds(state);
  const pad = 8;
  const scale = Math.min((w - pad * 2) / b.width, (h - pad * 2) / b.height);
  const ox = (w - b.width * scale) / 2 - b.minX * scale;
  const oy = (h - b.height * scale) / 2 - b.minY * scale;
  const explored = opts.menu ? null : (state.factions[state.humanFactionId]?.explored || {});
  const visible = opts.visible || null;
  for (const k of state.tileOrder) {
    const t = state.tiles[k];
    const p = hexToPixel(t.q, t.r, TS);
    const sx = ox + p.x * scale, sy = oy + p.y * scale;
    if (!opts.menu && !explored[k]) {
      hexPath(ctx, sx, sy, TS * scale * 0.97);
      ctx.fillStyle = '#0a1c27'; ctx.fill();
      continue;
    }
    const td = TERRAIN[t.terrain];
    hexPath(ctx, sx, sy, TS * scale * 0.97);
    let color = td.colors[0];
    if (t.terrain === 'mountain') color = '#647474';
    if (t.district && t.district.complete) color = DISTRICTS[t.district.type].color;
    ctx.fillStyle = color; ctx.fill();
    if (!opts.menu && visible && !visible[k]) {
      ctx.fillStyle = 'rgba(5,17,26,0.48)'; ctx.fill();
    }
    if (t.owner) {
      hexPath(ctx, sx, sy, TS * scale * 0.83);
      ctx.strokeStyle = rgba(FACTIONS[t.owner].color, 0.82); ctx.lineWidth = 1.1; ctx.stroke();
    }
  }
  for (const c of state.cities) {
    const k = key(c.q, c.r);
    if (!opts.menu && !explored[k]) continue;
    const p = hexToPixel(c.q, c.r, TS);
    const sx = ox + p.x * scale, sy = oy + p.y * scale;
    ctx.beginPath(); ctx.arc(sx, sy, c.isCapital ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = FACTIONS[c.factionId].color; ctx.fill();
    ctx.strokeStyle = 'rgba(6,18,25,0.95)'; ctx.lineWidth = 1.2; ctx.stroke();
    if (c.factionId === state.humanFactionId) {
      ctx.beginPath(); ctx.arc(sx, sy, c.isCapital ? 5.8 : 4.7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,246,222,0.9)'; ctx.lineWidth = 0.9; ctx.stroke();
    }
  }
  if (cameraInfo && !opts.hideViewport) {
    const vx1 = cameraInfo.x - cameraInfo.width / 2 / cameraInfo.zoom;
    const vy1 = cameraInfo.y - cameraInfo.height / 2 / cameraInfo.zoom;
    const vw = cameraInfo.width / cameraInfo.zoom;
    const vh = cameraInfo.height / cameraInfo.zoom;
    const rx = ox + vx1 * scale, ry = oy + vy1 * scale;
    rrect(ctx, Math.max(1, rx), Math.max(1, ry), Math.max(8, vw * scale), Math.max(6, vh * scale), 3);
    ctx.fillStyle = 'rgba(255,244,214,0.055)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,205,0.82)'; ctx.lineWidth = 1.1; ctx.stroke();
  }
  return { ox, oy, scale, w, h };
}
