// 《万境纪元》WebGL 3D 世界渲染器。
// Three.js 0.160（MIT，本地 vendor/three.module.min.js）负责底层渲染；
// 地图、地形、人物、城市与标志物全部由本项目用基础几何体现场建模，不使用任何外部模型或贴图。
import * as THREE from '../vendor/three.module.min.js';
import { TERRAIN, FEATURES, RESOURCES, FACTIONS, DISTRICTS, UNITS, BUILDINGS, WONDERS } from './data.js';
import { key, hexToPixel } from './hex.js';
import * as G from './game.js';

const PI = Math.PI;
const SQRT3 = Math.sqrt(3);

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function hash01(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function tileWorld(t) { const p = hexToPixel(t.q, t.r, 1); return { x: p.x, z: p.y }; }
function isWater(tile) { return !!TERRAIN[tile.terrain].water; }
function tileTop(tile) {
  if (!tile) return 0.3;
  if (tile.terrain === 'ocean') return 0.08;
  if (tile.terrain === 'coast') return 0.12;
  if (tile.terrain === 'mountain') return 0.46;
  if (tile.hills) return 0.46;
  return 0.30;
}
function isLowSnow(tile) { return tile.terrain === 'snow' || tile.terrain === 'tundra' || (tile.temperature !== undefined && tile.temperature < 0.36); }

export class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ready = false;
    this.enabled = false;
    this.state = null;
    this.opts = {};
    this.camSource = null;
    this.width = 0; this.height = 0; this.dpr = 1;
    this.sig = '';
    this.clock = 0;
    this.unitModels = new Map();
    this._labelTextures = [];
    this._materials = new Map();
    this._disposedGroups = [];
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    try { this.init(); this.ready = true; } catch (e) { console.error('WebGL 3D init failed', e); this.ready = false; }
  }

  init() {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(1);
    r.setClearColor(0x081a24, 1);
    r.shadowMap.enabled = false;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.renderer = r;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071821);
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 260);
    this.camera.position.set(35, 24, 42);

    const hemi = new THREE.HemisphereLight(0xb8d8ef, 0x1a2420, 1.25);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d1, 2.5);
    sun.position.set(78, 44, 54);
    sun.target.position.set(35, 0, 19);
    scene.add(sun); scene.add(sun.target);
    const amb = new THREE.AmbientLight(0x4a6470, 0.55);
    scene.add(amb);

    // 深海底色（覆盖相机可能看到的岛外区域）
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 260),
      new THREE.MeshStandardMaterial({ color: 0x0b2735, roughness: 0.93, metalness: 0.02 }),
    );
    sea.rotation.x = -PI / 2; sea.position.set(35, -0.08, 19);
    scene.add(sea);
    // 水波般的浅色圆环，让未探索区域也有“镜海”的感觉
    const seaRing = new THREE.Mesh(
      new THREE.RingGeometry(38, 39, 64, 1),
      new THREE.MeshBasicMaterial({ color: 0x184556, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
    );
    seaRing.rotation.x = -PI / 2; seaRing.position.set(35, -0.06, 19);
    scene.add(seaRing);

    // 基础几何体缓存
    this.geo = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
      cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
      cone: new THREE.ConeGeometry(1, 1, 7),
      cone4: new THREE.ConeGeometry(1, 1, 4),
      ico: new THREE.IcosahedronGeometry(1, 1),
      ico0: new THREE.IcosahedronGeometry(1, 0),
      octa: new THREE.OctahedronGeometry(1, 0),
      sphere: new THREE.SphereGeometry(1, 8, 6),
      dodeca: new THREE.DodecahedronGeometry(1, 0),
    };

    // 六边形地块：尖顶朝上，旋转 30° 与轴坐标布局对齐。
    const tileGeo = new THREE.CylinderGeometry(0.965, 0.965, 1, 6, 1, false);
    tileGeo.rotateY(PI / 6);
    const tileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.02, flatShading: true });
    this.tileMesh = new THREE.InstancedMesh(tileGeo, tileMat, 1200);
    this.tileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tileMesh.frustumCulled = false;
    this.tileMesh.renderOrder = 0;
    scene.add(this.tileMesh);

    const ringGeo = new THREE.RingGeometry(0.84, 0.97, 6, 1, PI / 6, PI * 2);
    ringGeo.rotateX(-PI / 2);
    this.borderMesh = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }), 1200);
    this.borderMesh.frustumCulled = false;
    this.borderMesh.renderOrder = 1;
    scene.add(this.borderMesh);

    // 高亮用的半透明六边形
    const hg = new THREE.CircleGeometry(0.9, 6, PI / 6, PI * 2);
    hg.rotateX(-PI / 2);
    const mkHL = (hex, opacity) => {
      const m = new THREE.InstancedMesh(hg, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }), 1200);
      m.frustumCulled = false; m.count = 0; m.renderOrder = 3; scene.add(m); return m;
    };
    this.hl = {
      reach: mkHL(0x8bd69a, 0.26),
      attack: mkHL(0xff8b75, 0.42),
      placement: mkHL(0xf4c76e, 0.32),
      cityAttack: mkHL(0xff8b75, 0.38),
      hover: mkHL(0xfff1c9, 0.14),
      selected: mkHL(0xf5d18a, 0.20),
    };

    // 地景实例：树干、树冠、山峰、资源、农田
    const mkInst = (geo, mat, cap) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; scene.add(m); return m; };
    const whiteStd = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.02, flatShading: true });
    this.trunks = mkInst(new THREE.CylinderGeometry(0.05, 0.07, 0.28, 5), new THREE.MeshStandardMaterial({ color: 0x6d4f36, roughness: 1, flatShading: true }), 900);
    this.crowns = mkInst(new THREE.ConeGeometry(0.245, 0.58, 6), whiteStd(), 1600);
    this.peaks = mkInst(new THREE.ConeGeometry(0.62, 1.05, 5), whiteStd(), 520);
    this.resources = mkInst(new THREE.OctahedronGeometry(0.12, 0), whiteStd(), 420);
    this.farmMesh = mkInst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), 500);

    // 动态对象根
    this.districtRoot = new THREE.Group(); this.districtRoot.name = 'districts'; scene.add(this.districtRoot);
    this.improvementRoot = new THREE.Group(); scene.add(this.improvementRoot);
    this.cityRoot = new THREE.Group(); scene.add(this.cityRoot);
    this.unitRoot = new THREE.Group(); scene.add(this.unitRoot);
    this.villageRoot = new THREE.Group(); scene.add(this.villageRoot);

    // 选中圆环
    const selGeo = new THREE.RingGeometry(0.34, 0.47, 28);
    selGeo.rotateX(-PI / 2);
    this.selectionRing = new THREE.Mesh(selGeo, new THREE.MeshBasicMaterial({ color: 0xffdf9e, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
    this.selectionRing.visible = false; this.selectionRing.renderOrder = 6; scene.add(this.selectionRing);

    // 路径高亮线
    const lineGeo = new THREE.BufferGeometry();
    this.pathLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffe09d, transparent: true, opacity: 0.95, depthTest: false }));
    this.pathLine.renderOrder = 7; this.pathLine.visible = false; scene.add(this.pathLine);

    this._tileOrder = [];
    this._tileM = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this._rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 6, 0));
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _loop() {
    requestAnimationFrame(this._loop);
    if (!this.ready || !this.enabled || this.canvas.clientWidth < 10) return;
    const now = performance.now();
    if (now - (this._last || 0) < 28) return;
    const dt = Math.min(0.1, (now - (this._last || now)) / 1000);
    this._last = now; this.clock += dt;
    this.resizeFromClient();
    if (this.state) {
      // 人物轻微呼吸/悬浮动画；驻守的单位更稳定。
      for (const m of this.unitModels.values()) {
        const amp = m.still ? 0.006 : 0.022;
        m.group.position.y = m.baseY + Math.sin(this.clock * 2.1 + m.phase) * amp;
      }
      this.updateCamera();
      this.renderer.render(this.scene, this.camera);
    }
  }

  resizeFromClient() {
    if (!this.ready) return false;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w < 10 || h < 10) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.width && h === this.height && dpr === this.dpr) return false;
    this.width = w; this.height = h; this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    return true;
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.enabled) this.resizeFromClient();
    if (!this.enabled) {
      // 释放一点 GPU 压力；再次开启时会根据 state 重新同步
      this.lastRenderAt = 0;
    }
  }

  material(color, opts = {}) {
    const k = `${color}|${opts.roughness ?? 0.86}|${opts.metalness ?? 0.04}|${opts.opacity ?? 1}|${opts.emissive ?? ''}`;
    let m = this._materials.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color, roughness: opts.roughness ?? 0.86, metalness: opts.metalness ?? 0.04, flatShading: true,
        transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1,
        emissive: opts.emissive ? new THREE.Color(opts.emissive) : 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 0,
      });
      this._materials.set(k, m);
    }
    return m;
  }

  part(group, geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, matOpts = {}) {
    const geo = typeof geometry === 'string' ? this.geo[geometry] : geometry;
    const mesh = new THREE.Mesh(geo, this.material(color, matOpts));
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.set(rx, ry, rz);
    group.add(mesh);
    return mesh;
  }

  tag(group, hit) {
    group.traverse((o) => { if (o.isMesh || o.isSprite) o.userData.hit = hit; });
    return group;
  }

  updateCamera() {
    const src = this.camSource || { x: 34, y: 19, zoom: 0.86 };
    const tx = src.x / TS3D, tz = src.y / TS3D;
    const d = 19 / clamp(src.zoom || 0.86, 0.4, 2.2);
    const az = PI / 4, el = PI * 0.295; // 仰角约 53°，从东南侧俯瞰
    const horiz = Math.cos(el) * d;
    this.camera.position.set(tx + Math.sin(az) * horiz, Math.sin(el) * d, tz + Math.cos(az) * horiz);
    this.camera.lookAt(tx, 0.25, tz);
    this.camera.updateMatrixWorld();
  }

  makeSignature(state) {
    const h = state.humanFactionId; const f = state.factions[h];
    let s = `${state.turn}|${state.humanFactionId}|${Object.keys(f.explored).length}|`;
    for (const u of state.units) s += `${u.id}:${u.type}:${u.factionId}:${u.q},${u.r}:${Math.round(u.hp)}:${u.fortified ? 1 : 0};`;
    for (const c of state.cities) s += `C${c.id}:${c.factionId}:${c.q},${c.r}:${c.pop}:${c.buildings.length}:${c.wonders.length}:${c.isCapital ? 1 : 0}:${c.hp | 0};`;
    for (const v of state.villages || []) s += `V${v.id}:${v.q},${v.r}:${v.reward}:${v.visited ? 1 : 0};`;
    for (const k of state.tileOrder) {
      const t = state.tiles[k];
      s += (t.owner ? t.owner[0] : '.') + (t.district ? t.district.type[0] + (t.district.complete ? '1' : '0') : '.') + (t.improvement ? t.improvement[0] : '.') + (t.feature ? t.feature[0] : '.');
    }
    return s;
  }

  syncWorld(state) {
    const h = state.humanFactionId; const f = state.factions[h];
    let visible = {};
    try { visible = G.computeVisibility(state, h); } catch { visible = {}; }
    this.visible = visible;
    this._tileOrder = state.tileOrder.slice();
    const n = this._tileOrder.length;
    this.tileMesh.count = n; this.borderMesh.count = n;
    this._tileOrder.forEach((k, i) => {
      const t = state.tiles[k];
      const exp = !!f.explored[k], vis = !!visible[k];
      const top = tileTop(t);
      const w = tileWorld(t);
      if (!exp) {
        this._tileM.makeScale(0.00001, 0.00001, 0.00001); this._tileM.setPosition(0, -100, 0);
        this.tileMesh.setMatrixAt(i, this._tileM);
        this.tileMesh.setColorAt(i, this._c.set(0x000000));
        this.borderMesh.setMatrixAt(i, this._tileM);
        this.borderMesh.setColorAt(i, this._c.set(0x000000));
        return;
      }
      this._q.copy(this._rot);
      this._v.set(w.x, top / 2, w.z); this._s.set(1, top, 1);
      this._tileM.compose(this._v, this._q, this._s);
      this.tileMesh.setMatrixAt(i, this._tileM);
      const def = TERRAIN[t.terrain];
      const c = new THREE.Color(def.colors ? def.colors[0] : '#7d8e88');
      if (t.terrain === 'grass' && t.hills) c.lerp(new THREE.Color('#8ca677'), 0.45);
      const variant = (hash01(t.q * 173 + t.r * 331 + 7) - 0.5) * 0.075;
      c.offsetHSL(0, 0, variant);
      if (t.feature === 'forest') c.lerp(new THREE.Color('#537a54'), 0.30);
      else if (t.feature === 'rainforest') c.lerp(new THREE.Color('#3f7c54'), 0.34);
      else if (t.feature === 'marsh') c.lerp(new THREE.Color('#668b78'), 0.22);
      if (t.terrain === 'mountain') c.lerp(new THREE.Color('#7f8d8c'), 0.2);
      if (!vis) c.multiplyScalar(0.36);
      this.tileMesh.setColorAt(i, c);

      // 领土边缘
      if (t.owner && vis) {
        const own = FACTIONS[t.owner] || FACTIONS[h];
        this._v.set(w.x, top + 0.018, w.z); this._q.identity(); this._s.set(1, 1, 1);
        this._tileM.compose(this._v, this._q, this._s);
        this.borderMesh.setMatrixAt(i, this._tileM);
        this.borderMesh.setColorAt(i, this._c.set(own.color || '#e6b35e'));
      } else {
        this._tileM.makeScale(0.00001, 0.00001, 0.00001); this._tileM.setPosition(0, -100, 0);
        this.borderMesh.setMatrixAt(i, this._tileM);
        this.borderMesh.setColorAt(i, this._c.set(0x000000));
      }
    });
    this.tileMesh.instanceMatrix.needsUpdate = true; this.tileMesh.instanceColor.needsUpdate = true;
    this.borderMesh.instanceMatrix.needsUpdate = true; this.borderMesh.instanceColor.needsUpdate = true;

    this._syncScenery(state, f, visible);
    this._syncFeaturesOfCiv(state, f, visible);

    this._clearDynamic(this.cityRoot, true);
    this._clearDynamic(this.unitRoot, false);
    this._clearDynamic(this.districtRoot, false);
    this._clearDynamic(this.improvementRoot, false);
    this._clearDynamic(this.villageRoot, false);
    this.unitModels.clear();

    // 城市与区域
    for (const city of state.cities) {
      const t = state.tiles[key(city.q, city.r)];
      if (!t || !f.explored[key(city.q, city.r)]) continue;
      const w = tileWorld(t), top = tileTop(t);
      const g = this.makeCityModel(city, state);
      g.position.set(w.x, top, w.z);
      g.scale.setScalar(1.20);
      this.cityRoot.add(g);
      // 城市名牌（始终面向相机）
      const sb = this.makeCityLabel(city, state);
      sb.position.set(w.x, top + (city.isCapital ? 1.95 : 1.62), w.z);
      this.cityRoot.add(this.tagSprite(sb, { type: 'city', id: city.id }));
    }
    for (const k of state.tileOrder) {
      const t = state.tiles[k];
      if (!t.district) continue;
      if (!f.explored[k]) continue;
      const def = DISTRICTS[t.district.type];
      if (!def) continue;
      const g = this.makeDistrictModel(t, state);
      const w = tileWorld(t), top = tileTop(t);
      g.position.set(w.x, top, w.z);
      this.districtRoot.add(g);
      void def;
    }
    for (const k of state.tileOrder) {
      const t = state.tiles[k];
      if (!t.improvement || !f.explored[k]) continue;
      const g = this.makeImprovementModel(t);
      const w = tileWorld(t), top = tileTop(t);
      g.position.set(w.x, top, w.z);
      this.improvementRoot.add(g);
    }
    // 古村：坐落在地图上的中立聚落，单位踏足即可获得一次奖励。
    for (const v of state.villages || []) {
      if (v.visited) continue;
      const t = state.tiles[key(v.q, v.r)];
      if (!t || !f.explored[key(v.q, v.r)]) continue;
      const g = this.makeVillageModel(v);
      const w = tileWorld(t), top = tileTop(t);
      g.position.set(w.x, top, w.z);
      g.scale.setScalar(1.12);
      this.villageRoot.add(g);
    }

    // 单位人物
    for (const u of state.units) {
      const k = key(u.q, u.r);
      const t = state.tiles[k];
      if (!t) continue;
      const vis = !!visible[k] || u.factionId === h;
      if (!vis) continue;
      const w = tileWorld(t), top = tileTop(t);
      const at = G.unitsAt(state, k);
      const idx = Math.max(0, at.findIndex((x) => x.id === u.id));
      const cityHere = G.getCityAt(state, k);
      const offs = cityHere
        ? (at.length > 1 ? [[-0.24, 0.33], [0.26, 0.33], [0.05, -0.3]] : [[0.03, 0.32]])
        : (at.length > 1 ? [[-0.16, -0.13], [0.16, 0.13], [0.18, -0.16]] : [[0, 0]]);
      const off = offs[idx % offs.length];
      const g = this.makeUnitModel(u, state);
      g.position.set(w.x + off[0], top, w.z + off[1]);
      g.rotation.y = PI / 4 + ((u.id * 37) % 5 - 2) * 0.09;
      g.scale.setScalar(1.52);
      this.tag(g, { type: 'unit', id: u.id });
      this.unitRoot.add(g);
      this.unitModels.set(u.id, { group: g, baseY: top, phase: (u.id % 17) * 0.37, still: !!u.fortified });
    }
    this.lastBuiltState = state;
  }

  _clearDynamic(group, disposeTextures) {
    group.children.slice().forEach((g) => {
      group.remove(g);
      if (g.isSprite) {
        if (g.material?.map) g.material.map.dispose();
        if (g.material) g.material.dispose();
      }
    });
    void disposeTextures;
  }

  _syncScenery(state, f, visible) {
    let nt = 0, nc = 0, np = 0, nr = 0, nf = 0;
    const tmpM = new THREE.Matrix4(); const tmpQ = new THREE.Quaternion(); const tmpS = new THREE.Vector3(); const tmpV = new THREE.Vector3(); const tmpC = new THREE.Color();
    const qRot = new THREE.Quaternion();
    for (const k of state.tileOrder) {
      if (!f.explored[k]) continue;
      const t = state.tiles[k];
      const w = tileWorld(t), top = tileTop(t);
      const dim = visible[k] ? 1 : 0.45;
      if (t.feature === 'forest' || t.feature === 'rainforest') {
        const count = t.feature === 'rainforest' ? 4 : 3;
        for (let j = 0; j < count; j++) {
          const a = hash01(t.q * 7.1 + t.r * 3.3 + j * 2.7) * PI * 2;
          const rad = 0.2 + hash01(t.q + t.r * 3 + j * 1.9) * 0.35;
          const x = w.x + Math.cos(a) * rad, z = w.z + Math.sin(a) * rad;
          const sc = 0.8 + hash01(t.q * 2.1 + t.r * 1.3 + j) * 0.45;
          // 树干
          tmpQ.identity(); tmpV.set(x, top + 0.14, z); tmpS.set(0.9, 1, 0.9);
          tmpM.compose(tmpV, tmpQ, tmpS); this.trunks.setMatrixAt(nt++, tmpM);
          // 树冠
          qRot.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
          tmpV.set(x, top + 0.47 * sc, z); tmpS.set(sc, sc, sc);
          tmpM.compose(tmpV, qRot, tmpS); this.crowns.setMatrixAt(nc, tmpM);
          const base = t.feature === 'rainforest' ? new THREE.Color('#3c8b5e') : new THREE.Color('#4e8a58');
          base.offsetHSL(0, 0, (hash01(j * 17 + t.q * 2 + t.r) - 0.5) * 0.08);
          if (t.feature === 'rainforest') base.offsetHSL(0.02, 0.02, 0);
          base.multiplyScalar(dim);
          this.crowns.setColorAt(nc, base); nc++;
        }
      }
      if (t.terrain === 'mountain') {
        const count = 2 + (hash01(t.q * 9 + t.r * 17) > 0.55 ? 1 : 0);
        for (let j = 0; j < count; j++) {
          const a = hash01(t.q * 3 + t.r * 5 + j * 7) * PI * 2;
          const rad = j === 0 ? 0.05 : 0.36;
          const sc = (j === 0 ? 1.0 : 0.62) * (0.85 + hash01(t.q + t.r + j) * 0.3);
          tmpQ.identity(); tmpV.set(w.x + Math.cos(a) * rad, top + 1.05 * sc * 0.5, w.z + Math.sin(a) * rad); tmpS.set(sc, sc, sc);
          tmpM.compose(tmpV, tmpQ, tmpS); this.peaks.setMatrixAt(np, tmpM);
          const c = isLowSnow(t) ? new THREE.Color('#e6eeea') : new THREE.Color('#8b9c9f');
          c.offsetHSL(0, 0, (hash01(j + t.q) - 0.5) * 0.10); c.multiplyScalar(dim);
          this.peaks.setColorAt(np, c); np++;
        }
      }
      if (t.resource) {
        const def = RESOURCES[t.resource];
        const count = 2 + Math.floor(hash01(t.q * 5 + t.r * 9) * 2);
        for (let j = 0; j < count; j++) {
          const a = hash01(t.q + t.r * 4 + j * 3) * PI * 2;
          const rad = 0.26 + hash01(j + t.q * 1.7) * 0.28;
          tmpQ.identity(); tmpV.set(w.x + Math.cos(a) * rad, top + 0.16, w.z + Math.sin(a) * rad); tmpS.set(1.0 + hash01(j + t.r) * 0.5, 1.05 + hash01(j + t.q) * 0.55, 1.0 + hash01(j + t.q * 2) * 0.5);
          tmpM.compose(tmpV, tmpQ, tmpS); this.resources.setMatrixAt(nr, tmpM);
          tmpC.set(def.color || '#e6b35e'); tmpC.multiplyScalar(dim); this.resources.setColorAt(nr, tmpC); nr++;
        }
      }
      if (t.improvement === 'farm') {
        for (let j = 0; j < 3; j++) {
          tmpQ.identity(); tmpV.set(w.x, top + 0.035, w.z - 0.28 + j * 0.28); tmpS.set(0.62, 0.035, 0.1);
          tmpM.compose(tmpV, tmpQ, tmpS); this.farmMesh.setMatrixAt(nf, tmpM);
          tmpC.set(j === 1 ? '#9bbd60' : '#83a94f'); if (!visible[k]) tmpC.multiplyScalar(0.5); this.farmMesh.setColorAt(nf, tmpC); nf++;
        }
      }
    }
    const apply = (mesh, count) => { mesh.count = count; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; };
    apply(this.trunks, nt); apply(this.crowns, nc); apply(this.peaks, np); apply(this.resources, nr); apply(this.farmMesh, nf);
  }

  _syncFeaturesOfCiv(state, f, visible) { void state; void f; void visible; }

  // -------------------------- 城市、区域与改良 --------------------------
  makeCityModel(city, state) {
    const fid = city.factionId; const def = FACTIONS[fid] || FACTIONS.yaochuan;
    const g = new THREE.Group();
    const cloth = def.color, light = def.light || '#f4e6c8', deep = def.deep || '#544232';
    // 城基与环形石墙
    this.part(g, 'cyl6', '#8c8c80', 0, 0.055, 0, 0.82, 0.11, 0.82, 0, PI / 6, 0, { roughness: 0.95 });
    this.part(g, 'cyl6', '#c9b895', 0, 0.12, 0, 0.74, 0.04, 0.74, 0, PI / 6, 0);
    const houses = clamp(3 + Math.floor(city.pop * 0.6) + Math.min(3, city.buildings.length), 4, 9);
    for (let i = 0; i < houses; i++) {
      const a = i * 2.399 + (city.id % 5) * 0.7;
      const rad = 0.28 + (i % 2) * 0.17;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const h = 0.20 + hash01(i * 3.1 + city.id) * 0.16;
      const wcol = i % 3 === 0 ? light : '#d8c7a5';
      this.part(g, 'box', wcol, x, 0.13 + h / 2, z, 0.19, h, 0.19, 0, a, 0, { roughness: 0.95 });
      this.part(g, 'cone4', i % 2 ? cloth : deep, x, 0.13 + h + 0.07, z, 0.18, 0.14, 0.18, 0, a + PI / 4, 0);
    }
    // 中央塔楼与旗帜
    const th = city.isCapital ? 0.62 : 0.44;
    this.part(g, 'cyl', '#d7c6a5', 0, 0.15 + th / 2, 0, 0.13, th, 0.13);
    this.part(g, 'cyl6', '#aa9c82', 0, 0.15 + th + 0.04, 0, 0.17, 0.08, 0.17, 0, PI / 6, 0);
    this.part(g, 'cone', cloth, 0, 0.15 + th + 0.22, 0, 0.2, 0.28, 0.2);
    this.part(g, 'cyl', '#66523e', 0.17, 0.15 + th + 0.28, 0, 0.014, 0.42, 0.014);
    this.part(g, 'box', cloth, 0.25, 0.15 + th + 0.44, 0, 0.17, 0.10, 0.012);
    if (city.isCapital) {
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + PI / 4;
        this.part(g, 'box', '#bbb19e', Math.cos(a) * 0.63, 0.2, Math.sin(a) * 0.63, 0.17, 0.2, 0.17, 0, a, 0);
      }
    }
    if (city.wonders?.length) {
      this.part(g, 'cyl', '#d8c38a', -0.26, 0.38, 0.1, 0.05, 0.52, 0.05, 0, 0, 0.2);
      this.part(g, 'octa', '#ffe1a1', -0.31, 0.69, 0.1, 0.075, 0.11, 0.075);
    }
    return g;
  }

  makeDistrictModel(tile, state) {
    const type = tile.district.type; const complete = !!tile.district.complete;
    const def = DISTRICTS[type] || { color: '#e6b35e' };
    const g = new THREE.Group();
    if (!complete) {
      this.part(g, 'cyl6', '#9a927f', 0, 0.04, 0, 0.42, 0.06, 0.42, 0, PI / 6, 0, { opacity: 0.95 });
      this.part(g, 'box', '#c4a66c', 0.22, 0.22, 0.08, 0.04, 0.36, 0.04, 0, 0, 0.12);
      this.part(g, 'box', '#c4a66c', -0.2, 0.18, -0.1, 0.04, 0.3, 0.04, 0, 0, -0.15);
      this.part(g, 'box', '#c4a66c', 0.02, 0.36, 0.02, 0.45, 0.035, 0.05);
      return g;
    }
    if (type === 'campus') {
      this.part(g, 'cyl6', '#a6a08d', 0, 0.05, 0, 0.4, 0.08, 0.4, 0, PI / 6, 0);
      this.part(g, 'box', '#d8d1ba', 0, 0.28, 0, 0.3, 0.38, 0.3);
      this.part(g, 'sphere', def.color, 0, 0.54, 0, 0.18, 0.15, 0.18);
      this.part(g, 'cyl', '#e6c581', 0.23, 0.3, 0.18, 0.03, 0.55, 0.03, 0.08, 0, -0.12);
      this.part(g, 'sphere', '#ffe09a', 0.25, 0.6, 0.19, 0.07, 0.07, 0.07);
    } else if (type === 'market') {
      this.part(g, 'cyl6', '#a5936f', 0, 0.04, 0, 0.4, 0.06, 0.4, 0, PI / 6, 0);
      this.part(g, 'box', '#c99052', 0, 0.22, 0, 0.45, 0.26, 0.32);
      for (let i = -2; i <= 2; i++) this.part(g, 'box', i % 2 ? '#e9d49c' : def.color, i * 0.09, 0.37, 0.02, 0.09, 0.025, 0.43, 0.16, 0, 0);
      this.part(g, 'cyl', '#73573b', 0.24, 0.25, -0.18, 0.035, 0.46, 0.035);
    } else if (type === 'theater') {
      this.part(g, 'cyl6', '#b7a98a', 0, 0.06, 0, 0.46, 0.1, 0.46, 0, PI / 6, 0);
      for (let i = -1; i <= 1; i++) this.part(g, 'cyl', '#e5dabd', i * 0.22, 0.32, -0.05, 0.055, 0.48, 0.055);
      this.part(g, 'box', '#d0bc91', 0, 0.58, -0.05, 0.62, 0.08, 0.22);
      this.part(g, 'cone4', def.color, 0, 0.68, -0.05, 0.39, 0.15, 0.24, 0, PI / 4, 0);
    } else if (type === 'industry') {
      this.part(g, 'cyl6', '#978f80', 0, 0.05, 0, 0.43, 0.08, 0.43, 0, PI / 6, 0);
      this.part(g, 'box', '#b29e7f', -0.08, 0.26, 0, 0.44, 0.32, 0.33);
      this.part(g, 'cyl', '#7e7466', 0.18, 0.5, 0.03, 0.085, 0.44, 0.085);
      this.part(g, 'box', '#e0a861', 0.13, 0.43, 0.22, 0.15, 0.15, 0.03);
      this.part(g, 'sphere', '#4a4d4d', 0.21, 0.76, 0.03, 0.08, 0.06, 0.08);
    } else if (type === 'sanctum') {
      this.part(g, 'cyl6', '#b5a990', 0, 0.06, 0, 0.42, 0.09, 0.42, 0, PI / 6, 0);
      this.part(g, 'box', '#ded4bd', 0, 0.29, 0, 0.32, 0.35, 0.32);
      this.part(g, 'cone4', def.color, 0, 0.57, 0, 0.27, 0.2, 0.27, 0, PI / 4, 0);
      this.part(g, 'cyl', '#e3c779', 0, 0.77, 0, 0.028, 0.32, 0.028);
      this.part(g, 'sphere', '#ffe9ac', 0, 0.93, 0, 0.075, 0.075, 0.075);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; this.part(g, 'cyl', '#d9cba9', Math.cos(a) * 0.28, 0.27, Math.sin(a) * 0.28, 0.04, 0.4, 0.04); }
    } else {
      this.part(g, 'cyl6', def.color, 0, 0.08, 0, 0.38, 0.14, 0.38, 0, PI / 6, 0);
    }
    return g;
  }

  makeImprovementModel(tile) {
    const g = new THREE.Group();
    if (tile.improvement === 'mine') {
      this.part(g, 'ico0', '#7a7e7b', -0.24, 0.1, 0.12, 0.12, 0.1, 0.12);
      this.part(g, 'ico0', '#8e928a', 0.22, 0.09, -0.1, 0.1, 0.08, 0.1);
      this.part(g, 'box', '#806145', 0.02, 0.16, 0.02, 0.06, 0.3, 0.06);
      this.part(g, 'box', '#a9865c', 0.02, 0.32, 0.02, 0.3, 0.04, 0.05);
    } else if (tile.improvement === 'grove') {
      this.part(g, 'cone4', '#b88c51', -0.26, 0.14, 0.08, 0.13, 0.2, 0.13);
      this.part(g, 'box', '#7c6243', 0.14, 0.2, -0.17, 0.22, 0.12, 0.03, 0, 0.4, 0);
    }
    return g;
  }

  makeVillageModel(village) {
    const g = new THREE.Group();
    // 中立古村：土路、石井、三间茅屋与一堆篝火；造型与任何文明的首都都不同。
    this.part(g, 'cyl6', '#8d8069', 0, 0.035, 0, 0.55, 0.05, 0.55, 0, PI / 6, 0, { roughness: 0.98 });
    const huts = [[-0.22, -0.1, 0.18], [0.2, 0.08, 0.23], [-0.02, 0.25, 0.15]];
    huts.forEach(([x, z, s], i) => {
      const h = 0.2 + s * 0.35;
      this.part(g, 'cyl6', i === 1 ? '#c0a37c' : '#b6966f', x, 0.06 + h * 0.45, z, s, h, s, 0, 0, 0, { roughness: 0.98 });
      this.part(g, 'cone', i === 1 ? '#a9864f' : '#9a7a4d', x, 0.06 + h + 0.09, z, s * 1.35, 0.24, s * 1.35);
      this.part(g, 'box', '#57422c', x, 0.06 + h * 0.25, z + s * 0.92, s * 0.36, h * 0.5, 0.035);
    });
    this.part(g, 'cyl', '#74827a', 0.04, 0.11, -0.22, 0.075, 0.16, 0.075);
    this.part(g, 'sphere', '#ffd07a', 0.02, 0.19, 0.02, 0.055, 0.065, 0.055, 0, 0, 0, { emissive: '#ffae4c', emissiveIntensity: 0.9, roughness: 0.6 });
    this.part(g, 'cyl', '#6e5436', 0.02, 0.09, 0.02, 0.016, 0.22, 0.016);
    this.part(g, 'box', '#b89863', -0.05, 0.27, 0.02, 0.26, 0.035, 0.035, 0, 0, 0.38);
    this.part(g, 'box', '#b89863', 0.06, 0.25, 0.02, 0.24, 0.03, 0.03, 0, 0, -0.55);
    void village;
    return g;
  }

  makeCityLabel(city, state) {
    const def = FACTIONS[city.factionId] || FACTIONS.yaochuan;
    const c = document.createElement('canvas'); c.width = 384; c.height = 108;
    const x = c.getContext('2d');
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(5, 18, 26, 0.84)';
    x.strokeStyle = def.color; x.lineWidth = 3;
    // rounded plate
    const rx = 16, rw = c.width - 32, rh = c.height - 28, ry = 10, rr = 18;
    x.beginPath(); x.moveTo(rx + rr, ry); x.lineTo(rx + rw - rr, ry); x.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
    x.lineTo(rx + rw, ry + rh - rr); x.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh); x.lineTo(rx + rr, ry + rh);
    x.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr); x.lineTo(rx, ry + rr); x.quadraticCurveTo(rx, ry, rx + rr, ry); x.closePath();
    x.fill(); x.stroke();
    x.fillStyle = def.color; x.beginPath(); x.arc(62, 46, 26, 0, PI * 2); x.fill();
    x.fillStyle = def.ink || '#13232b'; x.font = '700 30px "Microsoft YaHei", "PingFang SC", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(def.glyph, 62, 48);
    x.textAlign = 'left'; x.fillStyle = '#f4e6ca'; x.font = '700 34px "Microsoft YaHei", "PingFang SC", serif'; x.fillText(city.name, 104, 40);
    x.fillStyle = '#b4c2b7'; x.font = '500 20px "Microsoft YaHei", "PingFang SC", sans-serif';
    let growthText = city.isCapital ? '首都' : '城市';
    try {
      const gi = G.getCityGrowthInfo(state, city);
      growthText = gi.surplus > 0 ? (Number.isFinite(gi.turns) ? `${gi.turns} 回合后 +1 人口` : '成长中') : '食物不足 · 停止成长';
    } catch { /* keep fallback */ }
    x.fillText(`${city.pop} 人口 · ${growthText}`, 106, 74);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sprite = new THREE.Sprite(mat); sprite.scale.set(2.3, 0.65, 1); sprite.renderOrder = 20;
    void state;
    return sprite;
  }

  tagSprite(sprite, hit) { sprite.userData.hit = hit; return sprite; }

  // ------------------------------ 单位人物 ------------------------------
  makeUnitModel(unit, state) {
    const def = UNITS[unit.type] || UNITS.warrior;
    const fd = FACTIONS[unit.factionId] || FACTIONS.yaochuan;
    const cloth = fd.color, deep = fd.deep || '#4b3a29', light = fd.light || '#f0e2c4', ink = fd.ink || '#17232c';
    const g = new THREE.Group();
    const skin = '#d9a87f', skin2 = '#c68f6d', pants = '#4c443b', leather = '#775439', wood = '#8a603b', steel = '#9da7aa', darkSteel = '#4b555b';
    if (unit.type === 'catapult') {
      this.part(g, 'box', wood, 0, 0.13, 0, 0.52, 0.10, 0.74);
      this.part(g, 'box', '#6c4d31', 0, 0.27, 0.12, 0.14, 0.30, 0.14);
      this.part(g, 'box', '#6c4d31', 0, 0.27, -0.12, 0.14, 0.30, 0.14);
      for (const [wx, wz] of [[-0.28, -0.25], [0.28, -0.25], [-0.28, 0.25], [0.28, 0.25]]) {
        this.part(g, 'cyl', '#4e3928', wx, 0.12, wz, 0.12, 0.06, 0.12, 0, 0, PI / 2);
      }
      this.part(g, 'box', '#8d6841', 0, 0.55, 0, 0.075, 0.68, 0.075, 0.38, 0, 0.2);
      this.part(g, 'box', '#a17d51', 0.14, 0.77, 0.08, 0.26, 0.09, 0.24, 0, 0, 0.2);
      this.part(g, 'sphere', '#8c8d8b', 0.25, 0.81, 0.12, 0.1, 0.1, 0.1);
      this.part(g, 'box', cloth, -0.25, 0.32, -0.1, 0.03, 0.24, 0.19);
      return g;
    }
    if (unit.type === 'cavalry') {
      const horse = new THREE.Group();
      this.part(horse, 'box', '#7c5a40', 0, 0.46, 0, 0.28, 0.26, 0.62);
      this.part(horse, 'box', '#7c5a40', 0, 0.65, 0.30, 0.17, 0.34, 0.18, -0.45, 0, 0);
      this.part(horse, 'box', '#7c5a40', 0, 0.82, 0.44, 0.18, 0.19, 0.27);
      this.part(horse, 'box', '#4d3527', 0, 0.82, 0.60, 0.13, 0.12, 0.16);
      for (const [lx, lz] of [[-0.11, -0.24], [0.11, -0.24], [-0.11, 0.24], [0.11, 0.24]]) {
        this.part(horse, 'cyl', '#5c4331', lx, 0.22, lz, 0.043, 0.42, 0.043);
      }
      this.part(horse, 'cyl', '#3d2c20', 0, 0.52, -0.37, 0.035, 0.42, 0.035, 0.55, 0, 0);
      this.part(horse, 'box', cloth, 0, 0.61, -0.02, 0.34, 0.05, 0.36);
      this.part(horse, 'box', light, 0, 0.61, 0.04, 0.09, 0.25, 0.32);
      horse.position.y = 0.0;
      g.add(horse);
      // 骑手
      const rider = new THREE.Group();
      this.buildHumanoid(rider, { cloth, deep, light, ink, skin, pants, leather, steel, darkSteel });
      rider.position.set(0, 0.54, -0.06); rider.scale.setScalar(0.62);
      g.add(rider);
      // 骑枪
      this.part(g, 'cyl', wood, 0.20, 1.0, 0.25, 0.018, 1.05, 0.018, 0.26, 0, 0.15);
      this.part(g, 'cone', light, 0.28, 1.46, 0.43, 0.035, 0.14, 0.035, 0.26, 0, 0.15);
      return g;
    }
    // 通用人形
    const body = new THREE.Group();
    this.buildHumanoid(body, { cloth, deep, light, ink, skin, pants, leather, steel, darkSteel });
    g.add(body);
    this.addUnitGear(g, unit.type, { cloth, deep, light, ink, skin, skin2, pants, leather, wood, steel, darkSteel });
    return g;
  }

  buildHumanoid(g, c) {
    // 腿与靴
    this.part(g, 'cyl', c.pants, -0.07, 0.17, 0, 0.052, 0.32, 0.058);
    this.part(g, 'cyl', c.pants, 0.07, 0.17, 0, 0.052, 0.32, 0.058);
    this.part(g, 'box', '#342b23', -0.07, 0.035, 0.025, 0.1, 0.07, 0.16);
    this.part(g, 'box', '#342b23', 0.07, 0.035, 0.025, 0.1, 0.07, 0.16);
    // 躯干与腰封
    this.part(g, 'cyl', c.cloth, 0, 0.46, 0, 0.155, 0.36, 0.105);
    this.part(g, 'box', c.leather, 0, 0.35, 0, 0.31, 0.055, 0.20);
    this.part(g, 'box', c.light, 0, 0.48, 0.102, 0.075, 0.26, 0.016);
    // 手臂
    this.part(g, 'cyl', c.cloth, -0.20, 0.46, 0, 0.042, 0.27, 0.045, 0, 0, 0.38);
    this.part(g, 'cyl', c.cloth, 0.20, 0.46, 0, 0.042, 0.27, 0.045, 0, 0, -0.38);
    this.part(g, 'sphere', c.skin, -0.255, 0.335, 0, 0.047, 0.047, 0.047);
    this.part(g, 'sphere', c.skin, 0.255, 0.335, 0, 0.047, 0.047, 0.047);
    // 头与颈部
    this.part(g, 'cyl', c.skin, 0, 0.665, 0, 0.05, 0.09, 0.05);
    this.part(g, 'ico', c.skin, 0, 0.78, 0, 0.118, 0.125, 0.112);
    // 鼻梁/目线，增加面朝感
    this.part(g, 'box', '#2b211b', -0.043, 0.80, 0.105, 0.035, 0.015, 0.02);
    this.part(g, 'box', '#2b211b', 0.043, 0.80, 0.105, 0.035, 0.015, 0.02);
  }

  addUnitGear(g, type, c) {
    if (type === 'settler') {
      // 宽檐帽、旅行背囊与旗杖
      this.part(g, 'cone', '#c8ad78', 0, 0.89, 0, 0.22, 0.075, 0.22);
      this.part(g, 'cyl', '#b89562', 0, 0.94, 0, 0.1, 0.09, 0.1);
      this.part(g, 'box', '#7e5e3e', 0, 0.50, -0.14, 0.25, 0.27, 0.13);
      this.part(g, 'sphere', '#b7945e', 0, 0.66, -0.14, 0.09, 0.07, 0.09);
      this.part(g, 'cyl', '#7d603f', 0.27, 0.55, 0.05, 0.017, 0.94, 0.017, 0, 0, -0.06);
      this.part(g, 'box', c.cloth, 0.35, 0.90, 0.05, 0.17, 0.12, 0.012);
    } else if (type === 'builder') {
      this.part(g, 'cyl', c.deep, 0, 0.87, 0, 0.132, 0.07, 0.132);
      this.part(g, 'box', '#b7a580', 0, 0.935, 0, 0.16, 0.045, 0.16);
      this.part(g, 'box', c.light, 0.05, 0.965, 0.08, 0.14, 0.025, 0.07);
      // 大锤
      this.part(g, 'cyl', '#6c5136', 0.265, 0.53, 0.065, 0.022, 0.55, 0.022, 0, 0, -0.22);
      this.part(g, 'box', '#8e9897', 0.32, 0.78, 0.065, 0.22, 0.12, 0.13, 0, 0, -0.22);
      this.part(g, 'box', '#5e4935', -0.16, 0.34, 0.02, 0.12, 0.1, 0.14);
    } else if (type === 'scout') {
      this.part(g, 'cone', c.deep, 0, 0.88, -0.015, 0.17, 0.22, 0.16);
      this.part(g, 'box', c.cloth, 0, 0.47, -0.145, 0.33, 0.48, 0.045, 0.08, 0, 0);
      this.part(g, 'cyl', '#73543a', 0.255, 0.54, 0.03, 0.016, 0.9, 0.016, 0, 0, -0.04);
      this.part(g, 'octa', c.light, 0.28, 0.99, 0.03, 0.045, 0.07, 0.045);
      this.part(g, 'box', '#5d4a33', -0.13, 0.34, 0.02, 0.10, 0.12, 0.16);
    } else if (type === 'warrior') {
      this.part(g, 'cyl', c.deep, 0, 0.90, 0, 0.13, 0.08, 0.13);
      this.part(g, 'cone', c.deep, 0, 0.95, 0, 0.12, 0.10, 0.12);
      // 斧与圆盾
      this.part(g, 'cyl', '#725237', -0.255, 0.49, 0.11, 0.017, 0.62, 0.017, 0, 0, -0.12);
      this.part(g, 'box', '#a8b1af', -0.31, 0.77, 0.11, 0.20, 0.16, 0.045, 0, 0, -0.12);
      this.part(g, 'cyl', c.cloth, 0.255, 0.45, 0.075, 0.215, 0.06, 0.215, PI / 2, 0, 0);
      this.part(g, 'cyl', c.light, 0.255, 0.45, 0.14, 0.09, 0.03, 0.09, PI / 2, 0, 0);
      this.part(g, 'cyl', '#875b38', 0.25, 0.45, 0.04, 0.02, 0.26, 0.02, 0, 0, PI / 2);
    } else if (type === 'archer') {
      this.part(g, 'cone', '#587c54', 0, 0.89, -0.01, 0.165, 0.19, 0.17);
      // 弓与箭袋
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 5, 14, PI * 1.25), this.material('#8d643d'));
      bow.position.set(0.27, 0.48, 0.08); bow.rotation.z = -PI * 0.62; bow.rotation.y = 0.22; g.add(bow);
      this.part(g, 'cyl', '#d8d4c2', 0.36, 0.48, 0.08, 0.006, 0.48, 0.006, 0, 0, 0.1);
      this.part(g, 'cyl', '#6e4e31', -0.15, 0.5, -0.16, 0.06, 0.34, 0.06, 0.25, 0, 0);
      for (let i = -1; i <= 1; i++) this.part(g, 'cone', '#e0c999', -0.15 + i * 0.035, 0.7, -0.17 + i * 0.01, 0.018, 0.09, 0.018);
      this.part(g, 'box', '#6c5035', 0.17, 0.35, 0.02, 0.13, 0.15, 0.13);
    } else if (type === 'spearman') {
      this.part(g, 'cyl', '#a38f6f', 0, 0.90, 0, 0.135, 0.09, 0.135);
      this.part(g, 'box', c.cloth, 0, 1.0, -0.04, 0.04, 0.18, 0.24);
      // 长矛
      this.part(g, 'cyl', '#7d5b37', 0.265, 0.72, 0.025, 0.018, 1.3, 0.018);
      this.part(g, 'cone', '#a7b3b2', 0.265, 1.43, 0.025, 0.046, 0.17, 0.046);
      // 长盾
      this.part(g, 'box', c.cloth, -0.275, 0.44, 0.06, 0.07, 0.48, 0.30, 0, 0, 0.05);
      this.part(g, 'sphere', c.light, -0.322, 0.46, 0.06, 0.05, 0.05, 0.05);
    } else if (type === 'heavy') {
      // 厚重肩甲与全盔
      this.part(g, 'sphere', c.darkSteel, -0.2, 0.58, 0, 0.1, 0.08, 0.13);
      this.part(g, 'sphere', c.darkSteel, 0.2, 0.58, 0, 0.1, 0.08, 0.13);
      this.part(g, 'cyl', c.steel, 0, 0.46, 0, 0.175, 0.39, 0.125);
      this.part(g, 'cyl', c.steel, 0, 0.86, 0, 0.135, 0.2, 0.135);
      this.part(g, 'box', '#202a2d', 0, 0.845, 0.12, 0.16, 0.035, 0.02);
      this.part(g, 'cone', c.cloth, 0, 0.99, 0, 0.12, 0.09, 0.12);
      // 塔盾与战锤
      this.part(g, 'box', c.deep, -0.30, 0.42, 0.07, 0.085, 0.53, 0.34, 0, 0, 0.05);
      this.part(g, 'box', c.light, -0.348, 0.47, 0.07, 0.02, 0.3, 0.16);
      this.part(g, 'cyl', '#60492f', 0.27, 0.58, 0.08, 0.025, 0.7, 0.025, 0, 0, -0.15);
      this.part(g, 'box', '#8c9695', 0.33, 0.9, 0.08, 0.24, 0.15, 0.15, 0, 0, -0.15);
    } else if (type === 'swordsman') {
      // 铁刃卫队：铁盔 + 长剑 + 鸢盾
      this.part(g, 'cyl', c.steel, 0, 0.88, 0, 0.135, 0.11, 0.135);
      this.part(g, 'cone', c.steel, 0, 0.975, 0, 0.12, 0.11, 0.12);
      this.part(g, 'box', c.cloth, 0, 1.005, -0.04, 0.045, 0.14, 0.2);
      this.part(g, 'box', c.steel, 0.265, 0.55, 0.07, 0.055, 0.62, 0.025, 0, 0, -0.12);
      this.part(g, 'box', c.light, 0.30, 0.90, 0.07, 0.12, 0.06, 0.045, 0, 0, -0.12);
      this.part(g, 'box', c.cloth, -0.25, 0.43, 0.07, 0.07, 0.44, 0.29, 0, 0, 0.05);
      this.part(g, 'sphere', c.light, -0.295, 0.45, 0.07, 0.055, 0.055, 0.055);
    } else if (type === 'musketeer') {
      // 火铳手：宽檐帽 + 长铳
      this.part(g, 'cone', c.deep, 0, 0.92, 0, 0.22, 0.07, 0.22);
      this.part(g, 'cyl', c.deep, 0, 0.97, 0, 0.11, 0.10, 0.11);
      this.part(g, 'box', c.cloth, -0.04, 0.50, -0.14, 0.30, 0.44, 0.04, 0.06, 0, 0);
      this.part(g, 'box', '#6d4e34', 0.285, 0.55, 0.12, 0.035, 0.82, 0.035, 0.88, 0, -0.18);
      this.part(g, 'cyl', '#5f6869', 0.32, 0.93, 0.25, 0.023, 0.5, 0.023, 0.88, 0, -0.18);
      this.part(g, 'box', '#9b5f3a', 0.12, 0.32, 0.06, 0.15, 0.17, 0.14);
    } else {
      this.part(g, 'cyl', c.deep, 0, 0.90, 0, 0.13, 0.08, 0.13);
    }
  }

  _syncFeaturesOfCivClear() {}

  // ------------------------------ 高亮 ------------------------------
  _fillHL(mesh, keys, state) {
    let n = 0;
    if (keys && state) {
      for (const k of keys) {
        const t = state.tiles[k];
        if (!t) continue;
        const w = tileWorld(t);
        this._tileM.makeScale(1, 1, 1);
        this._tileM.setPosition(w.x, tileTop(t) + 0.055, w.z);
        mesh.setMatrixAt(n++, this._tileM);
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  updateHighlights(state, opts) {
    const reach = opts.reach ? Object.keys(opts.reach.reachable || {}) : [];
    const attack = opts.reach ? Object.keys(opts.reach.attackTargets || {}) : [];
    const placement = opts.placement?.tiles || [];
    const cityAttack = opts.attackHighlights ? Object.keys(opts.attackHighlights) : [];
    this._fillHL(this.hl.reach, reach, state);
    this._fillHL(this.hl.attack, attack, state);
    this._fillHL(this.hl.placement, placement, state);
    this._fillHL(this.hl.cityAttack, cityAttack, state);
    this._fillHL(this.hl.hover, opts.hoverKey ? [opts.hoverKey] : [], state);
    this._fillHL(this.hl.selected, opts.selectedKey ? [opts.selectedKey] : [], state);

    // 选中的单位或城市脚下的亮环
    let ringKey = null;
    let selectedUnitModel = null;
    if (opts.selectedUnitId) { const u = G.getUnit(state, opts.selectedUnitId); if (u) { ringKey = key(u.q, u.r); selectedUnitModel = this.unitModels.get(u.id); } }
    else if (opts.selectedCityId) { const c = G.getCity(state, opts.selectedCityId); if (c) ringKey = key(c.q, c.r); }
    if (selectedUnitModel) {
      const gp = selectedUnitModel.group.position;
      this.selectionRing.position.set(gp.x, (selectedUnitModel.baseY || 0.3) + 0.07, gp.z);
      this.selectionRing.visible = true;
    } else if (ringKey && state.tiles[ringKey]) {
      const t = state.tiles[ringKey]; const w = tileWorld(t);
      this.selectionRing.position.set(w.x, tileTop(t) + 0.07, w.z);
      this.selectionRing.visible = true;
    } else this.selectionRing.visible = false;
    this.selectionRing.material.opacity = 0.72 + Math.sin(this.clock * 4) * 0.18;

    // 悬停路径
    if (opts.hoverPath && opts.hoverPath.length >= 2) {
      const pts = opts.hoverPath.map((k) => { const t = state.tiles[k]; if (!t) return null; const w = tileWorld(t); return new THREE.Vector3(w.x, tileTop(t) + 0.14, w.z); }).filter(Boolean);
      if (pts.length >= 2) { this.pathLine.geometry.setFromPoints(pts); this.pathLine.visible = true; } else this.pathLine.visible = false;
    } else this.pathLine.visible = false;
  }

  // ------------------------------ 交互拾取 ------------------------------
  updateRay(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.ndc.set(x, y);
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  resolveAtClient(clientX, clientY, state) {
    if (!this.ready || !this.camera) return null;
    this.updateRay(clientX, clientY);
    // 人物与城市优先于路面，便于点选立体模型。
    const structureHits = this.raycaster.intersectObjects([this.unitRoot, this.cityRoot], true);
    for (const h of structureHits) {
      const hit = h.object.userData?.hit; if (!hit) continue;
      if (hit.type === 'unit') {
        const u = G.getUnit(state, hit.id); if (!u) continue;
        const tk = key(u.q, u.r), tile = state.tiles[tk]; if (tile) return { tile, tk, hit };
      } else if (hit.type === 'city') {
        const c = G.getCity(state, hit.id); if (!c) continue;
        const tk = key(c.q, c.r), tile = state.tiles[tk]; if (tile) return { tile, tk, hit };
      }
    }
    const tileHits = this.raycaster.intersectObject(this.tileMesh, false);
    if (tileHits.length) {
      const id = tileHits[0].instanceId;
      const tk = this._tileOrder[id]; const tile = tk ? state.tiles[tk] : null;
      if (tile) return { tile, tk, hit: null };
    }
    return null;
  }

  tileScreenPoint(q, r, state = this.state) {
    if (!this.camera) return null;
    this.updateCamera();
    const tile = state?.tiles?.[key(q, r)];
    const w = hexToPixel(q, r, 1);
    const v = new THREE.Vector3(w.x, tile ? tileTop(tile) + 0.1 : 0.3, w.y).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height, ndcX: v.x, ndcY: v.y };
  }

  // 给 HTML 叠加层用：返回相对 map-area 左上角的 CSS 像素坐标（不含画布外部偏移）。
  projectTileTop(tile, lift = 0.10) {
    if (!this.camera || !tile || !this.width || !this.height) return null;
    const w = hexToPixel(tile.q, tile.r, 1);
    const v = new THREE.Vector3(w.x, tileTop(tile) + lift, w.y).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height, ndcX: v.x, ndcY: v.y };
  }

  render(state, opts) {
    this.state = state; this.opts = opts || {};
    if (!this.ready || !this.enabled) return;
    this.resizeFromClient();
    const sig = this.makeSignature(state);
    if (sig !== this.sig) { this.sig = sig; this.syncWorld(state); }
    this.updateCamera();
    this.updateHighlights(state, this.opts);
    this.renderer.render(this.scene, this.camera);
  }
}

const TS3D = 46;
