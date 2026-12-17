// 《文明6》全兵种 3D 低多边形微缩模型工厂
// 每个兵种均具有一眼可辨的 3D 轮廓、编队人数、专属武器/坐骑/载具与文明配色！

import { MeshBuilder, hexToRgb, tint, mixRgb, MAT_CRAFT } from './meshBuilder.js';

const SKIN = [0.89, 0.72, 0.58];
const WOOD = [0.48, 0.31, 0.16];
const WOOD_DARK = [0.33, 0.21, 0.10];
const STEEL = [0.76, 0.80, 0.85];
const STEEL_DARK = [0.42, 0.46, 0.52];
const BRONZE = [0.76, 0.56, 0.24];
const GOLD = [0.95, 0.78, 0.28];
const CANVAS = [0.93, 0.90, 0.82];
const OLIVE = [0.33, 0.40, 0.27];
const HORSE_BROWN = [0.46, 0.27, 0.14];
const HORSE_WHITE = [0.88, 0.87, 0.84];
const HORSE_DARK = [0.24, 0.17, 0.13];

// 基础 3D 步兵人形（腿、铠甲/衣袍、头、头盔、双臂）
function addSoldierBody(mb, x, z, civRgb, secRgb, opts = {}) {
  const s = opts.scale || 1.0;
  const armor = opts.armorColor || civRgb;
  const pants = opts.pantsColor || [0.22, 0.20, 0.18];

  // 双腿
  mb.addBox(x - 0.045 * s, 0.08 * s, z, 0.055 * s, 0.16 * s, 0.06 * s, pants);
  mb.addBox(x + 0.045 * s, 0.08 * s, z, 0.055 * s, 0.16 * s, 0.06 * s, pants);
  // 躯干
  mb.addBox(x, 0.25 * s, z, 0.16 * s, 0.19 * s, 0.10 * s, armor);
  // 腰带/胸甲饰带
  mb.addBox(x, 0.17 * s, z, 0.17 * s, 0.035 * s, 0.11 * s, secRgb);
  // 头部
  mb.addSphere(x, 0.40 * s, z, 0.062 * s, 5, 6, SKIN);

  // 头盔样式
  if (opts.helmet === 'steel') {
    mb.addCylinder(x, 0.42 * s, z, 0.072 * s, 0.055 * s, 0.055 * s, 7, STEEL);
  } else if (opts.helmet === 'roman') {
    mb.addCylinder(x, 0.42 * s, z, 0.072 * s, 0.058 * s, 0.055 * s, 7, STEEL);
    mb.addBox(x, 0.50 * s, z, 0.03 * s, 0.07 * s, 0.14 * s, [0.85, 0.14, 0.14]); // 罗马红羽冠
  } else if (opts.helmet === 'corinthian') {
    mb.addCylinder(x, 0.41 * s, z, 0.072 * s, 0.060 * s, 0.065 * s, 7, BRONZE);
    mb.addBox(x, 0.50 * s, z, 0.03 * s, 0.075 * s, 0.15 * s, secRgb); // 希腊羽冠
  } else if (opts.helmet === 'kabuto') {
    mb.addCylinder(x, 0.42 * s, z, 0.085 * s, 0.055 * s, 0.06 * s, 7, [0.15, 0.14, 0.16]);
    // 标志性武士金色新月角盔
    mb.addBox(x - 0.05 * s, 0.49 * s, z + 0.05 * s, 0.025 * s, 0.09 * s, 0.015 * s, GOLD, 0, 0, 0.55);
    mb.addBox(x + 0.05 * s, 0.49 * s, z + 0.05 * s, 0.025 * s, 0.09 * s, 0.015 * s, GOLD, 0, 0, -0.55);
  } else if (opts.helmet === 'tricorn') {
    mb.addCylinder(x, 0.43 * s, z, 0.095 * s, 0.045 * s, 0.05 * s, 3, [0.16, 0.17, 0.22]);
  } else if (opts.helmet === 'shako') {
    mb.addCylinder(x, 0.43 * s, z, 0.068 * s, 0.072 * s, 0.10 * s, 7, [0.14, 0.16, 0.24]);
    mb.addCone(x, 0.53 * s, z + 0.03 * s, 0.022 * s, 0.06 * s, 5, secRgb);
  } else if (opts.helmet === 'modern') {
    mb.addCylinder(x, 0.42 * s, z, 0.082 * s, 0.068 * s, 0.055 * s, 8, OLIVE);
  } else if (opts.helmet === 'straw') {
    mb.addCone(x, 0.43 * s, z, 0.115 * s, 0.065 * s, 8, [0.86, 0.75, 0.44]);
  } else if (opts.helmet === 'hood') {
    mb.addCone(x, 0.41 * s, z - 0.01 * s, 0.08 * s, 0.09 * s, 6, tint(civRgb, 0.72));
  }
}

// 3D 战马模型（躯干、四肢、昂首马颈、马头、尾巴、可选披甲）
function addHorse(mb, x, z, horseCol, bardingCol = null, s = 1.0) {
  // 马身
  mb.addBox(x, 0.25 * s, z, 0.16 * s, 0.16 * s, 0.36 * s, horseCol);
  // 披甲马衣
  if (bardingCol) {
    mb.addBox(x, 0.22 * s, z, 0.175 * s, 0.14 * s, 0.34 * s, bardingCol);
  }
  // 四条奔跑马腿
  const legCol = tint(horseCol, 0.8);
  mb.addBox(x - 0.055 * s, 0.10 * s, z + 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, -0.22);
  mb.addBox(x + 0.055 * s, 0.10 * s, z + 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, 0.18);
  mb.addBox(x - 0.055 * s, 0.10 * s, z - 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, 0.22);
  mb.addBox(x + 0.055 * s, 0.10 * s, z - 0.13 * s, 0.04 * s, 0.20 * s, 0.045 * s, legCol, 0, -0.18);
  // 马颈与马头 (朝 +Z 方向)
  mb.addBox(x, 0.37 * s, z + 0.18 * s, 0.08 * s, 0.18 * s, 0.09 * s, horseCol, 0, 0.45);
  mb.addBox(x, 0.44 * s, z + 0.25 * s, 0.075 * s, 0.08 * s, 0.14 * s, horseCol, 0, 0.25);
  // 马尾
  mb.addBox(x, 0.24 * s, z - 0.21 * s, 0.04 * s, 0.15 * s, 0.045 * s, tint(horseCol, 0.55), 0, -0.35);
}

// 3D 车轮
function addWheel(mb, x, y, z, r, thick = 0.04) {
  mb.addCylinder(x, y, z, r, r, thick, 10, WOOD_DARK, 0, Math.PI / 2);
  mb.addCylinder(x, y, z, r * 0.35, r * 0.35, thick * 1.3, 6, BRONZE, 0, Math.PI / 2);
}

// 根据兵种与文明配色构建完整 3D 模型 MeshBuilder
export function buildUnitMesh(unitType, civHex, secHex) {
  const mb = new MeshBuilder(MAT_CRAFT);
  const civ = hexToRgb(civHex);
  const sec = hexToRgb(secHex);
  const triForm = [[0, 0.19], [-0.22, -0.14], [0.22, -0.14]];
  const pairForm = [[-0.20, 0.05], [0.20, -0.06]];

  // 柔和地面接触阴影 + 精致古铜金细边底座（桌面微缩棋子高级质感）
  mb.addShadowDisc(0, 0.0, 0, 0.50, 14, 0.22);
  mb.addCylinder(0, 0.008, 0, 0.43, 0.41, 0.018, 16, GOLD);
  mb.addCylinder(0, 0.012, 0, 0.39, 0.38, 0.018, 16, mixRgb(civ, [0.14, 0.17, 0.22], 0.52));

  switch (unitType) {
    // === 平民单位 ===
    case 'settler': {
      // 大篷马车（木质车厢 + 弧形白帆篷布 + 四轮 + 文明旗帜 + 先驱者）
      mb.addBox(0, 0.16, -0.02, 0.34, 0.14, 0.50, WOOD);
      mb.addCylinder(0, 0.23, -0.02, 0.18, 0.18, 0.48, 8, CANVAS, Math.PI / 2, 0);
      // 文明彩带
      mb.addBox(0, 0.24, -0.02, 0.36, 0.05, 0.12, civ);
      addWheel(mb, -0.19, 0.11, 0.14, 0.10);
      addWheel(mb, 0.19, 0.11, 0.14, 0.10);
      addWheel(mb, -0.19, 0.11, -0.16, 0.10);
      addWheel(mb, 0.19, 0.11, -0.16, 0.10);
      // 高耸开拓旗杆
      mb.addCylinder(-0.22, 0.03, 0.24, 0.018, 0.014, 0.62, 5, WOOD_DARK);
      mb.addBox(-0.12, 0.55, 0.24, 0.20, 0.13, 0.02, civ);
      mb.addBox(-0.12, 0.55, 0.245, 0.07, 0.07, 0.022, sec);
      addSoldierBody(mb, 0.25, 0.22, civ, sec, { scale: 0.82, helmet: 'straw' });
      break;
    }

    case 'builder': {
      // 两名戴草帽的工匠 + 大锤 + 木箱建材
      for (const [fx, fz] of [[-0.18, 0.08], [0.16, -0.12]]) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.92, helmet: 'straw' });
        // 举起的铁锤
        mb.addCylinder(fx + 0.10, 0.24, fz + 0.05, 0.015, 0.015, 0.26, 5, WOOD, 0.35, -0.35);
        mb.addBox(fx + 0.17, 0.44, fz + 0.12, 0.09, 0.055, 0.055, STEEL_DARK, 0.2);
      }
      // 建材木箱与圆木堆
      mb.addBox(0.06, 0.08, 0.18, 0.14, 0.12, 0.14, WOOD);
      mb.addBox(-0.08, 0.06, -0.18, 0.16, 0.08, 0.10, tint(WOOD, 1.2));
      break;
    }

    case 'trader': {
      // 丝绸之路骆驼商队 + 彩布货包 + 商人
      const camelCol = [0.78, 0.62, 0.38];
      addHorse(mb, -0.06, 0.0, camelCol, null, 1.05);
      // 驼峰 + 彩色绸缎货包
      mb.addSphere(-0.06, 0.39, 0.0, 0.09, 5, 6, tint(camelCol, 0.92));
      mb.addBox(-0.18, 0.30, 0.0, 0.09, 0.14, 0.18, civ);
      mb.addBox(0.06, 0.30, 0.0, 0.09, 0.14, 0.18, sec);
      addSoldierBody(mb, 0.24, 0.16, sec, civ, { scale: 0.85, helmet: 'hood' });
      break;
    }

    // === 侦察兵（标志性猎犬伙伴！）===
    case 'scout': {
      addSoldierBody(mb, -0.10, 0.05, tint(civ, 0.8), sec, { scale: 0.95, helmet: 'hood' });
      // 长木杖与披风
      mb.addCylinder(-0.22, 0.04, 0.12, 0.015, 0.012, 0.50, 5, WOOD);
      mb.addBox(-0.10, 0.22, -0.04, 0.16, 0.24, 0.04, [0.22, 0.35, 0.20], 0, 0.2);
      // 忠实的 3D 侦察猎犬/雪橇犬！
      const dog = [0.58, 0.54, 0.48];
      mb.addBox(0.18, 0.12, 0.10, 0.09, 0.09, 0.20, dog);
      mb.addBox(0.18, 0.18, 0.20, 0.07, 0.07, 0.09, tint(dog, 1.1));
      mb.addBox(0.14, 0.05, 0.16, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.22, 0.05, 0.16, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.14, 0.05, 0.02, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.22, 0.05, 0.02, 0.025, 0.10, 0.025, tint(dog, 0.8));
      mb.addBox(0.18, 0.16, -0.02, 0.025, 0.08, 0.025, dog, 0, -0.5);
      break;
    }

    // === 近战系 ===
    case 'warrior': {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.92, armorColor: mixRgb(civ, WOOD, 0.35) });
        // 举起的大战斧
        mb.addCylinder(fx + 0.10, 0.22, fz + 0.06, 0.014, 0.014, 0.32, 5, WOOD, 0.25, -0.25);
        mb.addBox(fx + 0.16, 0.46, fz + 0.12, 0.11, 0.08, 0.025, STEEL, 0.1);
        // 圆盾
        mb.addCylinder(fx - 0.10, 0.24, fz + 0.08, 0.085, 0.085, 0.025, 8, civ, Math.PI / 2, 0);
        mb.addSphere(fx - 0.10, 0.24, fz + 0.095, 0.025, 4, 5, BRONZE);
      }
      break;
    }

    case 'swordsman':
    case 'legion': {
      const isLegion = unitType === 'legion';
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, {
          scale: 0.94,
          armorColor: isLegion ? [0.72, 0.16, 0.18] : STEEL,
          helmet: isLegion ? 'roman' : 'steel',
        });
        // 弧形方盾 (罗马大盾尤为显著)
        mb.addBox(fx - 0.10, 0.24, fz + 0.09, 0.13, isLegion ? 0.24 : 0.19, 0.03, isLegion ? [0.78, 0.14, 0.16] : civ);
        mb.addBox(fx - 0.10, 0.24, fz + 0.108, 0.05, 0.05, 0.015, GOLD);
        // 钢剑
        mb.addBox(fx + 0.11, 0.33, fz + 0.09, 0.026, 0.24, 0.014, STEEL, 0, 0.35);
      }
      break;
    }

    case 'man_at_arms':
    case 'samurai': {
      const isSam = unitType === 'samurai';
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, {
          scale: 0.98,
          armorColor: isSam ? [0.16, 0.15, 0.18] : STEEL,
          helmet: isSam ? 'kabuto' : 'steel',
        });
        if (isSam) {
          // 标志性武士背旗 (指物 Sashimono) + 长太刀
          mb.addCylinder(fx - 0.04, 0.24, fz - 0.07, 0.010, 0.010, 0.44, 4, WOOD_DARK);
          mb.addBox(fx - 0.04, 0.56, fz - 0.12, 0.018, 0.22, 0.12, [0.82, 0.16, 0.16]);
          mb.addBox(fx + 0.11, 0.37, fz + 0.10, 0.022, 0.34, 0.012, [0.92, 0.95, 1.0], 0, 0.55);
        } else {
          // 巨斧戟 + 铁盾
          mb.addCylinder(fx + 0.11, 0.12, fz + 0.08, 0.015, 0.015, 0.50, 5, WOOD_DARK, 0.2);
          mb.addBox(fx + 0.11, 0.54, fz + 0.16, 0.12, 0.09, 0.02, STEEL);
          mb.addBox(fx - 0.11, 0.25, fz + 0.09, 0.12, 0.21, 0.03, civ);
        }
      }
      break;
    }

    case 'musketman':
    case 'line_infantry':
    case 'infantry': {
      const helm = unitType === 'musketman' ? 'tricorn' : unitType === 'line_infantry' ? 'shako' : 'modern';
      const coat = unitType === 'infantry' ? OLIVE : civ;
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.96, armorColor: coat, helmet: helm });
        // 长火枪/步枪瞄准前方 + 刺刀
        mb.addBox(fx + 0.07, 0.27, fz + 0.16, 0.028, 0.035, 0.34, unitType === 'infantry' ? STEEL_DARK : WOOD, 0, -0.08);
        mb.addCylinder(fx + 0.07, 0.28, fz + 0.30, 0.010, 0.008, 0.16, 5, STEEL, Math.PI / 2, 0);
        if (unitType === 'infantry') {
          mb.addBox(fx, 0.25, fz - 0.08, 0.11, 0.14, 0.06, tint(OLIVE, 0.78)); // 战术背包
        }
      }
      break;
    }

    // === 抗骑兵（超长斜举枪林，一眼识别！）===
    case 'spearman':
    case 'hoplite':
    case 'pikeman': {
      const isHop = unitType === 'hoplite';
      const isPike = unitType === 'pikeman';
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, {
          scale: 0.94,
          armorColor: isHop ? BRONZE : isPike ? STEEL : civ,
          helmet: isHop ? 'corinthian' : 'steel',
        });
        // 超长前倾长矛/长戟
        mb.addCylinder(fx + 0.09, 0.14, fz + 0.04, 0.013, 0.011, isPike ? 0.74 : 0.62, 5, WOOD_DARK, 0.55, 0);
        mb.addCone(fx + 0.09, isPike ? 0.75 : 0.65, fz + (isPike ? 0.43 : 0.37), 0.026, 0.09, 4, STEEL);
        // 圆盾
        mb.addCylinder(fx - 0.10, 0.24, fz + 0.08, 0.10, 0.10, 0.026, 8, isHop ? BRONZE : civ, Math.PI / 2, 0);
      }
      break;
    }

    // === 远程系 ===
    case 'slinger':
    case 'archer': {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.90, armorColor: mixRgb(civ, OLIVE, 0.4), helmet: 'hood' });
        if (unitType === 'archer') {
          // 弯曲木弓 + 背部箭筒
          mb.addBox(fx + 0.06, 0.32, fz + 0.14, 0.022, 0.26, 0.025, WOOD, 0, 0.2);
          mb.addBox(fx + 0.06, 0.30, fz + 0.18, 0.012, 0.012, 0.22, CANVAS); // 搭弦箭矢
          mb.addCylinder(fx - 0.05, 0.22, fz - 0.07, 0.026, 0.032, 0.16, 5, WOOD_DARK, -0.2);
        } else {
          // 投石索 + 举起的石弹
          mb.addBox(fx + 0.09, 0.46, fz + 0.05, 0.02, 0.14, 0.02, WOOD_DARK, 0, 0, -0.5);
          mb.addSphere(fx + 0.15, 0.52, fz + 0.05, 0.035, 4, 5, STEEL_DARK);
        }
      }
      break;
    }

    case 'crossbowman': {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.94, armorColor: civ, helmet: 'steel' });
        // 水平十字弩（T形特征明显）
        mb.addBox(fx + 0.04, 0.28, fz + 0.14, 0.035, 0.035, 0.22, WOOD);
        mb.addBox(fx + 0.04, 0.29, fz + 0.22, 0.22, 0.022, 0.025, STEEL);
      }
      break;
    }

    case 'crouching_tiger': {
      // 中国特色虎蹲炮：三脚架青铜重炮管 + 炮手
      mb.addCylinder(0, 0.16, 0.02, 0.075, 0.062, 0.42, 8, BRONZE, 1.18, 0);
      mb.addCylinder(0, 0.18, 0.03, 0.088, 0.088, 0.05, 8, GOLD, 1.18, 0);
      mb.addCylinder(-0.11, 0.02, 0.16, 0.022, 0.018, 0.24, 5, WOOD_DARK, -0.35, 0.35);
      mb.addCylinder(0.11, 0.02, 0.16, 0.022, 0.018, 0.24, 5, WOOD_DARK, -0.35, -0.35);
      mb.addCylinder(0, 0.02, -0.14, 0.024, 0.020, 0.22, 5, WOOD_DARK, 0.45, 0);
      addSoldierBody(mb, -0.24, -0.10, civ, sec, { scale: 0.92, helmet: 'steel' });
      addSoldierBody(mb, 0.24, -0.10, civ, sec, { scale: 0.92, helmet: 'steel' });
      break;
    }

    case 'field_cannon': {
      // 工业野战黄铜加农炮 + 双木轮 + 炮手
      mb.addBox(0, 0.14, -0.05, 0.12, 0.07, 0.42, WOOD);
      addWheel(mb, -0.16, 0.14, 0.08, 0.13);
      addWheel(mb, 0.16, 0.14, 0.08, 0.13);
      mb.addCylinder(0, 0.21, -0.04, 0.065, 0.045, 0.48, 8, BRONZE, 1.48, 0);
      addSoldierBody(mb, -0.26, -0.12, civ, sec, { scale: 0.90, helmet: 'shako' });
      break;
    }

    // === 骑兵与装甲系 ===
    case 'heavy_chariot':
    case 'maryannu': {
      // 双马拉战车
      addHorse(mb, -0.13, 0.16, HORSE_BROWN, null, 0.86);
      addHorse(mb, 0.13, 0.16, HORSE_WHITE, null, 0.86);
      // 战车车厢
      mb.addBox(0, 0.18, -0.20, 0.28, 0.18, 0.22, unitType === 'maryannu' ? GOLD : BRONZE);
      addWheel(mb, -0.17, 0.13, -0.20, 0.12);
      addWheel(mb, 0.17, 0.13, -0.20, 0.12);
      addSoldierBody(mb, 0, -0.20, civ, sec, { scale: 0.82, helmet: 'corinthian' });
      if (unitType === 'maryannu') {
        mb.addBox(0.08, 0.36, -0.08, 0.025, 0.24, 0.025, GOLD);
      }
      break;
    }

    case 'horseman': {
      for (const [fx, fz] of pairForm) {
        addHorse(mb, fx, fz, fx < 0 ? HORSE_BROWN : HORSE_DARK, null, 0.96);
        addSoldierBody(mb, fx, fz - 0.02, civ, sec, { scale: 0.78, helmet: 'steel' });
        // 骑枪（升高位置坐在马背上）
        mb.addBox(fx, 0.44, fz - 0.02, 0.13, 0.15, 0.09, civ);
        mb.addSphere(fx, 0.56, fz - 0.02, 0.052, 5, 6, SKIN);
        mb.addCylinder(fx + 0.10, 0.35, fz + 0.04, 0.013, 0.010, 0.58, 5, WOOD, 0.65, 0);
      }
      break;
    }

    case 'knight': {
      for (const [fx, fz] of pairForm) {
        addHorse(mb, fx, fz, fx < 0 ? HORSE_WHITE : HORSE_DARK, civ, 1.02);
        // 重甲骑士上身坐于马背
        mb.addBox(fx, 0.45, fz - 0.02, 0.15, 0.17, 0.11, STEEL);
        mb.addCylinder(fx, 0.55, fz - 0.02, 0.058, 0.052, 0.09, 6, STEEL);
        mb.addBox(fx - 0.10, 0.45, fz + 0.05, 0.10, 0.16, 0.025, sec);
        // 高举带文明旗帜的骑士长枪！
        mb.addCylinder(fx + 0.11, 0.36, fz + 0.05, 0.014, 0.010, 0.68, 5, STEEL, 0.38, 0);
        mb.addBox(fx + 0.11, 0.78, fz + 0.25, 0.02, 0.12, 0.16, sec);
      }
      break;
    }

    case 'tank': {
      // 主战坦克：双履带 + 倾斜装甲车体 + 旋转炮塔 + 长主炮！
      const hullCol = mixRgb(OLIVE, civ, 0.35);
      // 左右履带
      mb.addBox(-0.22, 0.09, 0.0, 0.11, 0.14, 0.62, [0.16, 0.17, 0.18]);
      mb.addBox(0.22, 0.09, 0.0, 0.11, 0.14, 0.62, [0.16, 0.17, 0.18]);
      // 车体主装甲
      mb.addBox(0, 0.16, -0.02, 0.38, 0.15, 0.56, hullCol);
      mb.addBox(0, 0.15, 0.26, 0.36, 0.10, 0.12, tint(hullCol, 1.1), 0, 0.45);
      // 文明识别条纹
      mb.addBox(0, 0.24, -0.22, 0.34, 0.03, 0.10, sec);
      // 炮塔
      mb.addBox(0, 0.29, 0.02, 0.28, 0.13, 0.30, tint(hullCol, 1.08));
      mb.addCylinder(-0.07, 0.35, -0.04, 0.055, 0.055, 0.045, 7, STEEL_DARK);
      // 长身管主炮 + 炮口制退器
      mb.addCylinder(0, 0.30, 0.14, 0.030, 0.024, 0.48, 7, STEEL_DARK, Math.PI / 2 - 0.05, 0);
      mb.addCylinder(0, 0.32, 0.60, 0.038, 0.038, 0.06, 7, [0.22, 0.24, 0.26], Math.PI / 2 - 0.05, 0);
      break;
    }

    // === 攻城器械系 ===
    case 'battering_ram': {
      // 带斜顶棚的四轮木质攻城槌
      addWheel(mb, -0.20, 0.09, 0.18, 0.09);
      addWheel(mb, 0.20, 0.09, 0.18, 0.09);
      addWheel(mb, -0.20, 0.09, -0.18, 0.09);
      addWheel(mb, 0.20, 0.09, -0.18, 0.09);
      mb.addBox(-0.16, 0.24, 0, 0.04, 0.28, 0.46, WOOD, 0, 0, -0.45);
      mb.addBox(0.16, 0.24, 0, 0.04, 0.28, 0.46, WOOD, 0, 0, 0.45);
      // 伸出前方的包铁撞木
      mb.addCylinder(0, 0.16, -0.18, 0.06, 0.06, 0.62, 7, WOOD_DARK, Math.PI / 2, 0);
      mb.addCone(0, 0.16, 0.44, 0.072, 0.12, 6, STEEL_DARK);
      break;
    }

    case 'catapult': {
      // 投石车：轮式木架 + 抛石长臂 + 巨石
      mb.addBox(0, 0.12, 0, 0.34, 0.08, 0.48, WOOD);
      addWheel(mb, -0.20, 0.10, 0.16, 0.10);
      addWheel(mb, 0.20, 0.10, 0.16, 0.10);
      addWheel(mb, -0.20, 0.10, -0.16, 0.10);
      addWheel(mb, 0.20, 0.10, -0.16, 0.10);
      mb.addBox(-0.14, 0.28, 0.08, 0.05, 0.28, 0.06, WOOD_DARK);
      mb.addBox(0.14, 0.28, 0.08, 0.05, 0.28, 0.06, WOOD_DARK);
      mb.addBox(0, 0.39, 0.08, 0.34, 0.05, 0.06, WOOD_DARK);
      // 抛臂与石弹
      mb.addBox(0, 0.34, -0.05, 0.045, 0.44, 0.045, WOOD, 0, -0.65);
      mb.addSphere(0, 0.50, -0.20, 0.085, 5, 6, [0.60, 0.60, 0.58]);
      break;
    }

    case 'trebuchet': {
      // 高耸 A 字形配重抛石机（超高轮廓，极其壮观！）
      mb.addBox(0, 0.07, 0, 0.40, 0.07, 0.54, WOOD);
      mb.addBox(-0.14, 0.34, 0.05, 0.05, 0.56, 0.06, WOOD_DARK, 0, 0, -0.18);
      mb.addBox(0.14, 0.34, 0.05, 0.05, 0.56, 0.06, WOOD_DARK, 0, 0, 0.18);
      mb.addBox(0, 0.58, 0.05, 0.26, 0.05, 0.06, WOOD_DARK);
      // 长投掷横梁 + 重型配重石箱
      mb.addBox(0, 0.58, -0.06, 0.045, 0.05, 0.72, WOOD, 0, 0.42);
      mb.addBox(0, 0.36, 0.24, 0.18, 0.18, 0.16, [0.46, 0.44, 0.42]);
      break;
    }

    case 'bombard':
    case 'artillery': {
      const isMod = unitType === 'artillery';
      addWheel(mb, -0.20, 0.14, 0.08, 0.13);
      addWheel(mb, 0.20, 0.14, 0.08, 0.13);
      mb.addBox(-0.10, 0.11, -0.16, 0.05, 0.05, 0.44, isMod ? OLIVE : WOOD, 0.18);
      mb.addBox(0.10, 0.11, -0.16, 0.05, 0.05, 0.44, isMod ? OLIVE : WOOD, -0.18);
      if (isMod) {
        // 现代重型榴弹炮防盾 + 超长炮管
        mb.addBox(0, 0.24, 0.10, 0.30, 0.20, 0.03, OLIVE);
        mb.addCylinder(0, 0.25, -0.02, 0.045, 0.032, 0.66, 8, STEEL_DARK, 1.25, 0);
      } else {
        // 粗黑重型攻城射石炮
        mb.addCylinder(0, 0.21, -0.08, 0.095, 0.075, 0.50, 9, [0.22, 0.23, 0.26], 1.42, 0);
        mb.addCylinder(0, 0.23, 0.08, 0.105, 0.105, 0.04, 9, BRONZE, 1.42, 0);
      }
      break;
    }

    // === 海军战船 ===
    case 'galley': {
      // 船体 + 船首撞角 + 桅杆 + 鼓风文明条纹方帆 + 船桨
      mb.addBox(0, 0.10, 0, 0.26, 0.14, 0.66, WOOD);
      mb.addCone(0, 0.10, 0.33, 0.13, 0.22, 4, tint(WOOD, 1.1));
      mb.addBox(0, 0.16, 0.38, 0.06, 0.16, 0.06, BRONZE, 0, 0.5);
      // 桅杆与文明色风帆
      mb.addCylinder(0, 0.14, 0.02, 0.022, 0.016, 0.56, 6, WOOD_DARK);
      mb.addBox(0, 0.44, 0.06, 0.42, 0.28, 0.03, CANVAS);
      mb.addBox(0, 0.44, 0.076, 0.42, 0.08, 0.012, civ);
      mb.addBox(0, 0.66, 0.06, 0.16, 0.07, 0.015, sec);
      // 两侧船桨
      for (const oz of [-0.16, 0, 0.16]) {
        mb.addBox(-0.22, 0.09, oz, 0.24, 0.018, 0.02, WOOD_DARK, 0, 0, 0.25);
        mb.addBox(0.22, 0.09, oz, 0.24, 0.018, 0.02, WOOD_DARK, 0, 0, -0.25);
      }
      break;
    }

    default: {
      for (const [fx, fz] of triForm) {
        addSoldierBody(mb, fx, fz, civ, sec, { scale: 0.92, helmet: 'steel' });
      }
      break;
    }
  }

  return mb.toFloat32Array();
}
