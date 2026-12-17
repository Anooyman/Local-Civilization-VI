// 六边形地图核心数学库 (Pointy-Top Odd-R Offset <-> Axial/Cube)
// 支持：邻居、距离、环形、六边形边河流方向、视野射线、文明6规则A*寻路与控制区(ZoC)

export const SQRT3 = Math.sqrt(3);

// Axial 6方向 (顺时针：0=东, 1=东南, 2=西南, 3=西, 4=西北, 5=东北)
// 注意：屏幕坐标 y 向下
export const AXIAL_DIRS = [
  { dq: 1, dr: 0 },   // 0: E
  { dq: 0, dr: 1 },   // 1: SE
  { dq: -1, dr: 1 },  // 2: SW
  { dq: -1, dr: 0 },  // 3: W
  { dq: 0, dr: -1 },  // 4: NW
  { dq: 1, dr: -1 },  // 5: NE
];

export function offsetToAxial(col, row) {
  const q = col - ((row - (row & 1)) >> 1);
  const r = row;
  return { q, r };
}

export function axialToOffset(q, r) {
  const col = q + ((r - (r & 1)) >> 1);
  const row = r;
  return { col, row };
}

export function hexKey(col, row) {
  return `${col},${row}`;
}

export function hexDistance(c1, r1, c2, r2) {
  const a = offsetToAxial(c1, r1);
  const b = offsetToAxial(c2, r2);
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = (-a.q - a.r) - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
}

export function getNeighbors(col, row, width, height) {
  const { q, r } = offsetToAxial(col, row);
  const out = [];
  for (let dir = 0; dir < 6; dir++) {
    const nq = q + AXIAL_DIRS[dir].dq;
    const nr = r + AXIAL_DIRS[dir].dr;
    const off = axialToOffset(nq, nr);
    if (off.col >= 0 && off.col < width && off.row >= 0 && off.row < height) {
      out.push({ col: off.col, row: off.row, dir });
    }
  }
  return out;
}

export function getDirectionBetween(c1, r1, c2, r2) {
  const a = offsetToAxial(c1, r1);
  const b = offsetToAxial(c2, r2);
  const dq = b.q - a.q;
  const dr = b.r - a.r;
  for (let i = 0; i < 6; i++) {
    if (AXIAL_DIRS[i].dq === dq && AXIAL_DIRS[i].dr === dr) return i;
  }
  return -1;
}

export function oppositeDir(dir) {
  return (dir + 3) % 6;
}

export function getHexesInRange(col, row, radius, width, height) {
  const center = offsetToAxial(col, row);
  const results = [];
  for (let dq = -radius; dq <= radius; dq++) {
    const rMin = Math.max(-radius, -dq - radius);
    const rMax = Math.min(radius, -dq + radius);
    for (let dr = rMin; dr <= rMax; dr++) {
      const off = axialToOffset(center.q + dq, center.r + dr);
      if (off.col >= 0 && off.col < width && off.row >= 0 && off.row < height) {
        const dist = Math.max(Math.abs(dq), Math.abs(dr), Math.abs(-dq - dr));
        results.push({ col: off.col, row: off.row, dist });
      }
    }
  }
  return results;
}

// Pointy-Top 六边形像素坐标转换
export function hexToPixel(col, row, size) {
  const x = size * SQRT3 * (col + 0.5 * (row & 1));
  const y = size * 1.5 * row;
  return { x, y };
}

export function pixelToHex(px, py, size) {
  const qf = (SQRT3 / 3 * px - 1 / 3 * py) / size;
  const rf = (2 / 3 * py) / size;
  const sf = -qf - rf;

  let rq = Math.round(qf);
  let rr = Math.round(rf);
  let rs = Math.round(sf);

  const qDiff = Math.abs(rq - qf);
  const rDiff = Math.abs(rr - rf);
  const sDiff = Math.abs(rs - sf);

  if (qDiff > rDiff && qDiff > sDiff) rq = -rr - rs;
  else if (rDiff > sDiff) rr = -rq - rs;

  return axialToOffset(rq, rr);
}

// 获取 Pointy-Top 六边形的6个顶点 (角度 -30°, 30°, 90°, 150°, 210°, 270°)
// 边 dir 对应顶点 [dir, (dir+1)%6]:
// dir=0(E): 顶点0(-30°) -> 顶点1(30°)
// dir=1(SE): 顶点1(30°) -> 顶点2(90°)
// dir=2(SW): 顶点2(90°) -> 顶点3(150°)
// dir=3(W): 顶点3(150°) -> 顶点4(210°)
// dir=4(NW): 顶点4(210°) -> 顶点5(270°)
// dir=5(NE): 顶点5(270°) -> 顶点0(-30°)
export function getHexCorners(cx, cy, size) {
  const corners = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({
      x: cx + size * Math.cos(angle),
      y: cy + size * Math.sin(angle),
    });
  }
  return corners;
}

// 视野直线采样：判断从 (c1,r1) 到 (c2,r2) 是否被山脉/丘陵/森林阻挡
export function hasLineOfSight(state, c1, r1, c2, r2, viewerOnHill = false) {
  const dist = hexDistance(c1, r1, c2, r2);
  if (dist <= 1) return true;
  const a = offsetToAxial(c1, r1);
  const b = offsetToAxial(c2, r2);
  const steps = dist;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const qf = a.q + (b.q - a.q) * t + 1e-6;
    const rf = a.r + (b.r - a.r) * t + 1e-6;
    const sf = -qf - rf;
    let rq = Math.round(qf), rr = Math.round(rf), rs = Math.round(sf);
    const qd = Math.abs(rq - qf), rd = Math.abs(rr - rf), sd = Math.abs(rs - sf);
    if (qd > rd && qd > sd) rq = -rr - rs;
    else if (rd > sd) rr = -rq - rs;
    const off = axialToOffset(rq, rr);
    const tile = state.getTile(off.col, off.row);
    if (!tile) return false;
    if (tile.elevation === 'mountain') return false;
    if (!viewerOnHill && (tile.elevation === 'hills' || tile.feature === 'woods' || tile.feature === 'rainforest')) {
      return false;
    }
  }
  return true;
}

// 计算单步移动力消耗 (文明6精确规则)
export function getStepMoveCost(state, unit, fromTile, toTile, remainingMp) {
  if (!toTile) return Infinity;
  if (toTile.elevation === 'mountain') return Infinity;

  const isNaval = unit.isNaval || false;
  const canEmbark = state.civHasTech(unit.civId, 'shipbuilding');

  if (toTile.terrain === 'ocean') {
    if (!isNaval && !state.civHasTech(unit.civId, 'cartography')) return Infinity;
  }
  if (toTile.terrain === 'coast' || toTile.terrain === 'ocean') {
    if (!isNaval && !canEmbark) return Infinity;
  } else if (isNaval) {
    // 海军不能上陆地（除非进入友方沿岸城市）
    const city = state.getCityAt(toTile.col, toTile.row);
    if (!city || city.civId !== unit.civId) return Infinity;
  }

  // 不能进入非交战文明领土(除非开放边界)
  if (toTile.ownerCivId !== null && toTile.ownerCivId !== unit.civId && unit.civId !== -1) {
    const atWar = state.areAtWar(unit.civId, toTile.ownerCivId);
    const openBorders = state.hasOpenBorders(unit.civId, toTile.ownerCivId);
    if (!atWar && !openBorders) return Infinity;
  }

  // 检查道路
  const hasRoad = fromTile.road && toTile.road;
  const dir = getDirectionBetween(fromTile.col, fromTile.row, toTile.col, toTile.row);
  const crossesRiver = dir >= 0 && fromTile.rivers && fromTile.rivers[dir];

  let cost = 1;
  if (hasRoad) {
    cost = 0.75;
  } else {
    if (toTile.elevation === 'hills') cost += 1;
    if (toTile.feature === 'woods' || toTile.feature === 'rainforest' || toTile.feature === 'marsh') {
      cost += 1;
    }
  }

  // 文明6跨河规则：无桥梁道路时跨河消耗所有剩余移动力
  if (crossesRiver && !hasRoad) {
    return Math.max(cost, remainingMp > 0 ? remainingMp : 1);
  }
  return cost;
}

// 检查该格是否受敌方战斗单位的控制区 (Zone of Control) 影响
export function isInEnemyZoC(state, unit, col, row) {
  if (unit.unitClass === 'light_cav' || unit.unitClass === 'heavy_cav' || unit.unitClass === 'recon') {
    return false; // 骑兵与侦察单位在文明6中无视控制区
  }
  const neighbors = getNeighbors(col, row, state.mapWidth, state.mapHeight);
  for (const n of neighbors) {
    const enemy = state.getCombatUnitAt(n.col, n.row);
    if (enemy && enemy.civId !== unit.civId && state.areAtWar(unit.civId, enemy.civId)) {
      if (enemy.unitClass !== 'ranged' && enemy.unitClass !== 'siege') {
        return true;
      }
    }
  }
  return false;
}

// 计算本回合可达地块（Dijkstra）以及到目标的最短路径
export function computeReachableTiles(state, unit) {
  const startKey = hexKey(unit.col, unit.row);
  const bestMpLeft = new Map();
  const cameFrom = new Map();
  bestMpLeft.set(startKey, unit.mp);

  const queue = [{ col: unit.col, row: unit.row, mp: unit.mp, inZoc: isInEnemyZoC(state, unit, unit.col, unit.row) }];

  while (queue.length > 0) {
    queue.sort((a, b) => b.mp - a.mp);
    const cur = queue.shift();
    if (cur.mp <= 0) continue;

    const fromTile = state.getTile(cur.col, cur.row);
    const neighbors = getNeighbors(cur.col, cur.row, state.mapWidth, state.mapHeight);

    for (const n of neighbors) {
      const toTile = state.getTile(n.col, n.row);
      if (!toTile) continue;

      // 不能停在敌方城市或敌方单位格(攻击另算)
      const enemyCity = state.getCityAt(n.col, n.row);
      if (enemyCity && enemyCity.civId !== unit.civId) continue;
      const otherCombat = state.getCombatUnitAt(n.col, n.row);
      const otherCiv = state.getCivilianUnitAt(n.col, n.row);

      // 检查是否被敌方阻挡，以及是否被友方同层单位占用（友方同层可穿越，但不可停留）
      let blockedEnd = false;
      if (unit.isCivilian) {
        if (otherCombat && otherCombat.civId !== unit.civId) continue;
        if (otherCiv && otherCiv.id !== unit.id) {
          if (otherCiv.civId !== unit.civId) continue;
          blockedEnd = true;
        }
      } else {
        if (otherCombat && otherCombat.id !== unit.id) {
          if (otherCombat.civId !== unit.civId) continue;
          blockedEnd = true;
        }
        if (otherCiv && otherCiv.civId !== unit.civId && !state.areAtWar(unit.civId, otherCiv.civId)) continue;
      }

      const stepCost = getStepMoveCost(state, unit, fromTile, toTile, cur.mp);
      if (!Number.isFinite(stepCost)) continue;

      let nextMp;
      if (cur.mp >= stepCost) {
        nextMp = Math.round((cur.mp - stepCost) * 100) / 100;
      } else if (cur.col === unit.col && cur.row === unit.row && cur.mp >= unit.maxMp - 0.01) {
        nextMp = 0;
      } else {
        continue;
      }

      const nextInZoc = isInEnemyZoC(state, unit, n.col, n.row);
      if (cur.inZoc && nextInZoc) nextMp = 0;

      // 如果该格被友方同层占用且剩余移动力为 0，则无法穿越停留
      if (blockedEnd && nextMp <= 0) continue;

      const nk = hexKey(n.col, n.row);
      if (!bestMpLeft.has(nk) || nextMp > bestMpLeft.get(nk)) {
        bestMpLeft.set(nk, nextMp);
        cameFrom.set(nk, { col: cur.col, row: cur.row });
        if (nextMp > 0) {
          queue.push({ col: n.col, row: n.row, mp: nextMp, inZoc: nextInZoc });
        }
      }
    }
  }

  // 过滤掉起点以及被友方同层单位占用的格子，确保 reachable 全部为合法可停靠格
  bestMpLeft.delete(startKey);
  for (const key of Array.from(bestMpLeft.keys())) {
    const [c, r] = key.split(',').map(Number);
    const sameLayer = unit.isCivilian ? state.getCivilianUnitAt(c, r) : state.getCombatUnitAt(c, r);
    if (sameLayer && sameLayer.id !== unit.id) bestMpLeft.delete(key);
  }
  return { reachable: bestMpLeft, cameFrom };
}

// A* 长距离寻路（支持多回合队列行军与「返回主城休整」）
export function findPathToHex(state, unit, targetCol, targetRow, maxNodes = 900) {
  const startKey = hexKey(unit.col, unit.row);
  const goalKey = hexKey(targetCol, targetRow);
  if (startKey === goalKey) return [];

  const targetTile = state.getTile(targetCol, targetRow);
  if (!targetTile || targetTile.elevation === 'mountain') return null;
  const targetEnemyCity = state.getCityAt(targetCol, targetRow);
  if (targetEnemyCity && targetEnemyCity.civId !== unit.civId) return null;

  const open = [{ col: unit.col, row: unit.row, g: 0, f: hexDistance(unit.col, unit.row, targetCol, targetRow) }];
  const gScore = new Map([[startKey, 0]]);
  const cameFrom = new Map();
  let expanded = 0;

  while (open.length > 0 && expanded++ < maxNodes) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const ck = hexKey(cur.col, cur.row);
    if (ck === goalKey) return reconstructPath(cameFrom, targetCol, targetRow);

    const fromTile = state.getTile(cur.col, cur.row);
    for (const n of getNeighbors(cur.col, cur.row, state.mapWidth, state.mapHeight)) {
      const toTile = state.getTile(n.col, n.row);
      if (!toTile) continue;
      const enemyCity = state.getCityAt(n.col, n.row);
      if (enemyCity && enemyCity.civId !== unit.civId) continue;

      // 规避可见敌方军事单位（避免寻路直撞敌人）
      const vis = unit.civId >= 0 ? state.civs[unit.civId]?.explored[n.row * state.mapWidth + n.col] : 2;
      if (vis === 2) {
        const enemyUnit = state.getCombatUnitAt(n.col, n.row);
        if (enemyUnit && enemyUnit.civId !== unit.civId) continue;
      }

      const step = getStepMoveCost(state, unit, fromTile, toTile, unit.maxMp);
      if (!Number.isFinite(step)) continue;
      const ng = cur.g + Math.min(step, unit.maxMp);
      const nk = hexKey(n.col, n.row);
      if (!gScore.has(nk) || ng < gScore.get(nk)) {
        gScore.set(nk, ng);
        cameFrom.set(nk, { col: cur.col, row: cur.row });
        open.push({ col: n.col, row: n.row, g: ng, f: ng + hexDistance(n.col, n.row, targetCol, targetRow) });
      }
    }
  }
  return null;
}

// 精确推算多回合路径所需回合数与每回合落脚点
export function estimatePathTurns(state, unit, path) {
  if (!path || path.length < 2) return { turns: 0, turnStops: [] };
  let mp = unit.mp;
  let turns = mp > 0 ? 1 : 2;
  if (mp <= 0) mp = unit.maxMp;
  const turnStops = [];

  for (let i = 0; i < path.length - 1; i++) {
    const fromTile = state.getTile(path[i].col, path[i].row);
    const toTile = state.getTile(path[i + 1].col, path[i + 1].row);
    const stepCost = getStepMoveCost(state, unit, fromTile, toTile, mp);
    if (!Number.isFinite(stepCost)) break;

    if (mp >= stepCost) {
      mp = Math.round((mp - stepCost) * 100) / 100;
    } else if (mp >= unit.maxMp - 0.01) {
      mp = 0;
    } else {
      // 当前回合剩余移动力不够跨过此地形 -> 在 path[i] 停步，下回合满移动力继续
      turnStops.push({ col: path[i].col, row: path[i].row, turn: turns });
      turns += 1;
      mp = unit.maxMp;
      const freshCost = getStepMoveCost(state, unit, fromTile, toTile, mp);
      mp = mp >= freshCost ? Math.round((mp - freshCost) * 100) / 100 : 0;
    }

    if (mp <= 0 && i < path.length - 2) {
      turnStops.push({ col: path[i + 1].col, row: path[i + 1].row, turn: turns });
      turns += 1;
      mp = unit.maxMp;
    }
  }
  return { turns, turnStops };
}

export function reconstructPath(cameFrom, targetCol, targetRow) {
  const path = [];
  let cur = { col: targetCol, row: targetRow };
  let guard = 0;
  while (cur && guard++ < 120) {
    path.push(cur);
    const prev = cameFrom.get(hexKey(cur.col, cur.row));
    if (!prev) break;
    cur = prev;
  }
  path.reverse();
  return path;
}
