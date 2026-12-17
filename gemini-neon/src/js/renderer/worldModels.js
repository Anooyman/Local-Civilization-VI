// 《文明6 3D典藏版》油画风立体世界建模引擎
// 升级：海岸金色沙滩、斜面柔边六边形、多层树冠林木、绿洲棕榈、雪顶层岩山脉、羊皮纸未探索地图、精细城池与地面柔和阴影

import { hexToPixel, getHexCorners, getNeighbors } from '../core/hex.js';
import { CIVILIZATIONS } from '../data/civilizations.js';
import { RESOURCES } from '../data/entities.js';
import { isResourceVisible } from '../engine/rules.js';
import {
  MeshBuilder, hexToRgb, tint, mixRgb,
  MAT_LAND, MAT_DESERT, MAT_ROCK, MAT_WATER, MAT_PARCHMENT, MAT_CRAFT,
} from './meshBuilder.js';

export const HEX_RADIUS_3D = 1.0;

function hash2(c, r, salt = 0) {
  let n = Math.imul(c * 374761393 + r * 668265263 + salt * 1442695041, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return (n % 10000) / 10000;
}

export function tileTopY(tile) {
  if (!tile) return 0;
  if (tile.terrain === 'ocean') return -0.24;
  if (tile.terrain === 'coast') return -0.14;
  if (tile.elevation === 'hills') return 0.24;
  if (tile.elevation === 'mountain') return 0.18;
  return 0.05;
}

export function hexToWorld3D(col, row) {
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

export function buildWorldGeometry(state) {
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
