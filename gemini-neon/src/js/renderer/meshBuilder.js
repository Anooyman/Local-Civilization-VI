// 低多边形 3D 几何体构建器 v4（支持材质通道 matId、斜面倒角六边形与柔和地面接触阴影盘）
// 顶点步长：10 floats = [x, y, z, nx, ny, nz, r, g, b, matId]
// matId: 0=彩绘陆地, 1=沙漠沙丘, 2=山脉岩雪, 3=动态海洋河流, 4=羊皮纸未探索迷雾, 5=金属/建筑/3D兵种, 6=地面柔和接触阴影

import { vec3Sub, vec3Cross, vec3Normalize } from './math3d.js';

export const MAT_LAND = 0;
export const MAT_DESERT = 1;
export const MAT_ROCK = 2;
export const MAT_WATER = 3;
export const MAT_PARCHMENT = 4;
export const MAT_CRAFT = 5;
export const MAT_SHADOW = 6;

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function tint(rgb, f) {
  return [
    Math.min(1, Math.max(0, rgb[0] * f)),
    Math.min(1, Math.max(0, rgb[1] * f)),
    Math.min(1, Math.max(0, rgb[2] * f)),
  ];
}

export function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export class MeshBuilder {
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
