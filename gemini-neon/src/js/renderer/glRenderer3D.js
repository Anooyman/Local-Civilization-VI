// 《文明6 3D典藏版》油画风 WebGL 3D 渲染引擎 + 视锥剔除优化 + 经典文明6微缩军标叠层
// 特性：程序化 PBR 材质着色器、羊皮纸航海迷雾、动态波光海面、晴空大气远雾、3D 漂浮云层、全兵种 3D 模型与 60FPS 巨图剔除

import {
  hexKey, pixelToHex, getHexCorners, hexDistance, findPathToHex, estimatePathTurns,
} from '../core/hex.js';
import { CIVILIZATIONS } from '../data/civilizations.js';
import { TERRAINS, UNITS, RESOURCES, NATURAL_WONDERS } from '../data/entities.js';
import { getTileYields, computeCityStats, isResourceVisible } from '../engine/rules.js';
import {
  mat4Identity, mat4Perspective, mat4LookAt, mat4Multiply,
  mat4ModelTRS, mat4Invert, projectWorldToScreen, unprojectScreenToPlane,
} from './math3d.js';
import { MeshBuilder, MAT_CRAFT } from './meshBuilder.js';
import { buildUnitMesh } from './unitModels.js';
import { buildWorldGeometry, hexToWorld3D, tileTopY, HEX_RADIUS_3D } from './worldModels.js';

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

export class MapRenderer {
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

export { UNIT_CLASS_LABEL };
