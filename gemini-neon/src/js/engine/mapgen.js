// 《文明6》风格程序化地图生成器 v2
// 支持：大陆噪声、气候带、六边形边河流、自然奇观、五类战略/奢侈/加成资源、城邦领地、部落村庄、蛮族营地

import { getNeighbors, getHexesInRange, hexDistance, oppositeDir } from '../core/hex.js';
import { NATURAL_WONDERS, RESOURCES } from '../data/entities.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeValueNoise(seed, gridW = 32, gridH = 32) {
  const rng = mulberry32(seed);
  const grid = new Float32Array(gridW * gridH);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  return function sample(x, y) {
    const gx = ((x % gridW) + gridW) % gridW;
    const gy = ((y % gridH) + gridH) % gridH;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = (x0 + 1) % gridW;
    const y1 = (y0 + 1) % gridH;
    const fx = fade(gx - x0);
    const fy = fade(gy - y0);
    const v00 = grid[y0 * gridW + x0];
    const v10 = grid[y0 * gridW + x1];
    const v01 = grid[y1 * gridW + x0];
    const v11 = grid[y1 * gridW + x1];
    return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
  };
}

function fbm(noiseFn, x, y, octaves = 4) {
  let val = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += noiseFn(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

export const MAP_TYPES = {
  continents:  { id: 'continents',  name: '大陆',     desc: '被宽阔大洋分隔的多座主要大陆，平衡海陆探索与征服。' },
  pangaea:     { id: 'pangaea',     name: '盘古大陆', desc: '所有文明诞生于同一块超级大陆，适合陆军会战与早期扩张。' },
  archipelago: { id: 'archipelago', name: '群岛',     desc: '星罗棋布的岛屿与狭窄海峡，海军、港口与航海科技至关重要。' },
  inland_sea:  { id: 'inland_sea',  name: '内海',     desc: '四周肥沃陆地环抱中央广阔地中海，资源密集且多线博弈。' },
};

export function generateMap(width, height, civCount, cityStateCount = 4, seed = Date.now(), mapType = 'continents', noBarbarians = false) {
  const rng = mulberry32(seed);
  const elevNoise = makeValueNoise(seed + 11, 24, 24);
  const moistNoise = makeValueNoise(seed + 97, 24, 24);
  const detailNoise = makeValueNoise(seed + 313, 32, 32);

  const continents = [];
  if (mapType === 'pangaea') {
    continents.push({ cx: width * 0.50, cy: height * 0.50, rx: width * 0.42, ry: height * 0.40 });
    continents.push({ cx: width * 0.34, cy: height * 0.44, rx: width * 0.24, ry: height * 0.28 });
    continents.push({ cx: width * 0.66, cy: height * 0.56, rx: width * 0.24, ry: height * 0.28 });
  } else if (mapType === 'archipelago') {
    const islandCount = Math.max(8, Math.floor((width * height) / 140));
    for (let i = 0; i < islandCount; i++) {
      continents.push({
        cx: width * (0.12 + rng() * 0.76),
        cy: height * (0.14 + rng() * 0.72),
        rx: 3.6 + rng() * 3.8,
        ry: 2.8 + rng() * 3.0,
      });
    }
  } else {
    const contCount = width >= 72 ? 5 : width >= 54 ? 4 : width >= 38 ? 3 : 2;
    for (let i = 0; i < contCount; i++) {
      continents.push({
        cx: width * ((i + 0.5) / contCount) + (rng() - 0.5) * 4,
        cy: height * (0.34 + rng() * 0.32),
        rx: width / (contCount * 1.42),
        ry: height * 0.36,
      });
    }
  }

  const tiles = [];
  const heightMap = new Float32Array(width * height);

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      let h;
      const n = fbm(elevNoise, col * 0.14, row * 0.14, 4);

      if (mapType === 'inland_sea') {
        const dx = (col - width * 0.5) / (width * 0.34);
        const dy = (row - height * 0.5) / (height * 0.32);
        const centerDist = Math.sqrt(dx * dx + dy * dy);
        // 中央低洼成内海，四周隆起成大陆环
        const ringFactor = Math.min(1, Math.max(0, (centerDist - 0.45) * 1.15));
        const polarEdge = Math.min(1, Math.min(row, height - 1 - row) / 1.8);
        h = (ringFactor * 0.58 + n * 0.52) * (0.35 + 0.65 * polarEdge);
      } else {
        let contFactor = 0;
        for (const c of continents) {
          const dx = (col - c.cx) / c.rx;
          const dy = (row - c.cy) / c.ry;
          const d = Math.sqrt(dx * dx + dy * dy);
          contFactor = Math.max(contFactor, Math.max(0, 1 - d * (mapType === 'archipelago' ? 0.92 : 0.85)));
        }
        const edgeX = Math.min(col, width - 1 - col) / 3.0;
        const edgeY = Math.min(row, height - 1 - row) / 2.4;
        const edgeMask = Math.min(1, edgeX, edgeY);
        const weight = mapType === 'archipelago' ? 0.72 : 0.62;
        h = (contFactor * weight + n * (mapType === 'archipelago' ? 0.38 : 0.55)) * (0.25 + 0.75 * edgeMask);
      }
      heightMap[row * width + col] = h;

      const lat = Math.abs((row / (height - 1)) * 2 - 1);
      const moist = fbm(moistNoise, col * 0.16, row * 0.16, 3);
      const det = detailNoise(col * 0.4, row * 0.4);

      let terrain = 'ocean';
      let elevation = 'flat';
      let feature = null;

      if (h > 0.43) {
        if (lat > 0.87) terrain = 'snow';
        else if (lat > 0.73) terrain = moist > 0.48 ? 'tundra' : 'plains';
        else if (lat > 0.27 && lat < 0.52 && moist < 0.37) terrain = 'desert';
        else if (moist > 0.50) terrain = 'grassland';
        else terrain = 'plains';

        if (h > 0.78 || (h > 0.71 && det > 0.72)) elevation = 'mountain';
        else if (h > 0.60 || (h > 0.52 && det > 0.66)) elevation = 'hills';

        if (elevation !== 'mountain') {
          if (terrain === 'grassland' || terrain === 'plains') {
            if (lat < 0.30 && moist > 0.58 && det > 0.42) feature = 'rainforest';
            else if (moist > 0.53 && det > 0.46) feature = 'woods';
            else if (terrain === 'grassland' && elevation === 'flat' && moist > 0.72 && det < 0.25) feature = 'marsh';
          } else if (terrain === 'tundra' && moist > 0.55 && det > 0.52) {
            feature = 'woods';
          } else if (terrain === 'desert' && elevation === 'flat' && det > 0.90) {
            feature = 'oasis';
          }
        }
      }

      tiles.push({
        col, row, terrain, elevation, feature,
        rivers: [false, false, false, false, false, false],
        hasRiver: false,
        resource: null,
        naturalWonder: null,
        improvement: null,
        district: null,
        wonder: null,
        road: false,
        ownerCivId: null,
        ownerCsId: null,
        cityId: null,
        goodyHut: false,
        barbCamp: false,
      });
    }
  }

  const getTile = (c, r) => (c >= 0 && c < width && r >= 0 && r < height ? tiles[r * width + c] : null);

  for (const t of tiles) {
    if (t.terrain === 'ocean') {
      const nbs = getNeighbors(t.col, t.row, width, height);
      if (nbs.some((n) => {
        const nt = getTile(n.col, n.row);
        return nt && nt.terrain !== 'ocean' && nt.terrain !== 'coast';
      })) t.terrain = 'coast';
    }
  }

  // 生成六边形边河流
  const riverSources = tiles
    .filter((t) => (t.elevation === 'mountain' || t.elevation === 'hills') && t.terrain !== 'snow')
    .sort(() => rng() - 0.5);

  let riversBuilt = 0;
  const maxRivers = Math.max(10, Math.floor((width * height) / 72));
  for (const src of riverSources) {
    if (riversBuilt >= maxRivers) break;
    if (src.hasRiver) continue;
    let cur = src;
    const visited = new Set([`${cur.col},${cur.row}`]);
    let steps = 0;
    const pathEdges = [];
    while (steps < 16) {
      const nbs = getNeighbors(cur.col, cur.row, width, height)
        .map((n) => ({ ...n, tile: getTile(n.col, n.row) }))
        .filter((n) => n.tile && !visited.has(`${n.col},${n.row}`));
      if (nbs.length === 0) break;
      const waterNb = nbs.find((n) => n.tile.terrain === 'coast' || n.tile.terrain === 'ocean');
      if (waterNb) {
        if (steps >= 2) pathEdges.push({ a: cur, dir: waterNb.dir, b: waterNb.tile });
        break;
      }
      nbs.sort((x, y) => heightMap[x.row * width + x.col] - heightMap[y.row * width + y.col]);
      const next = nbs[0];
      const sideNb = nbs.length > 1 ? nbs[1] : next;
      pathEdges.push({ a: cur, dir: sideNb.dir, b: sideNb.tile });
      visited.add(`${next.col},${next.row}`);
      cur = next.tile;
      steps++;
    }
    if (pathEdges.length >= 3) {
      for (const e of pathEdges) {
        if (e.a.terrain !== 'ocean' && e.a.terrain !== 'coast') { e.a.rivers[e.dir] = true; e.a.hasRiver = true; }
        if (e.b.terrain !== 'ocean' && e.b.terrain !== 'coast') { e.b.rivers[oppositeDir(e.dir)] = true; e.b.hasRiver = true; }
      }
      riversBuilt++;
    }
  }

  for (const t of tiles) {
    if (t.hasRiver && t.terrain === 'desert' && t.elevation === 'flat' && !t.feature) t.feature = 'floodplains';
  }

  // 自然奇观
  const wonderDefs = Object.values(NATURAL_WONDERS).sort(() => rng() - 0.5);
  const placedWonders = [];
  for (const nw of wonderDefs) {
    if (placedWonders.length >= Math.min(4, Math.max(3, Math.floor(width / 16)))) break;
    const candidates = tiles.filter((t) => nw.isWater ? t.terrain === 'coast' : (t.elevation === 'mountain' && t.terrain !== 'snow' && t.terrain !== 'tundra'));
    if (!candidates.length) continue;
    const pick = candidates[Math.floor(rng() * candidates.length)];
    if (placedWonders.some((w) => hexDistance(w.col, w.row, pick.col, pick.row) < 8)) continue;
    pick.naturalWonder = nw.id;
    placedWonders.push(pick);
  }

  // 资源分布
  const resourceList = Object.values(RESOURCES);
  const bonusRes = resourceList.filter((r) => r.kind === 'bonus');
  const luxRes = resourceList.filter((r) => r.kind === 'luxury');
  const stratRes = resourceList.filter((r) => r.kind === 'strategic');

  for (const t of tiles) {
    if (t.elevation === 'mountain' || t.naturalWonder || t.feature === 'oasis' || t.terrain === 'ocean') continue;
    const roll = rng();
    if (roll < 0.055) {
      const valid = stratRes.filter((r) => r.terrains.includes(t.terrain));
      if (valid.length) t.resource = valid[Math.floor(rng() * valid.length)].id;
    } else if (roll < 0.105) {
      const valid = luxRes.filter((r) => r.terrains.includes(t.terrain));
      if (valid.length) t.resource = valid[Math.floor(rng() * valid.length)].id;
    } else if (roll < 0.22) {
      const valid = bonusRes.filter((r) => r.terrains.includes(t.terrain));
      if (valid.length) t.resource = valid[Math.floor(rng() * valid.length)].id;
    }
  }

  // 主要文明出生地
  const startCandidates = tiles.filter((t) => {
    if (t.terrain === 'ocean' || t.terrain === 'coast' || t.terrain === 'snow' || t.terrain === 'tundra') return false;
    if (t.elevation === 'mountain' || t.naturalWonder) return false;
    const landCount = getNeighbors(t.col, t.row, width, height)
      .filter((n) => {
        const nt = getTile(n.col, n.row);
        return nt && nt.terrain !== 'ocean' && nt.terrain !== 'coast' && nt.elevation !== 'mountain';
      }).length;
    return landCount >= 4;
  });

  const scoredStarts = startCandidates.map((t) => {
    let score = (t.hasRiver ? 8 : 0) + (t.terrain === 'grassland' || t.terrain === 'plains' ? 5 : 0) + (t.elevation === 'hills' ? 3 : 0);
    for (const h of getHexesInRange(t.col, t.row, 2, width, height)) {
      const ht = getTile(h.col, h.row);
      if (ht) score += (ht.resource ? 2 : 0) + (ht.hasRiver ? 0.5 : 0) + (ht.elevation === 'hills' ? 0.6 : 0);
    }
    return { tile: t, score };
  }).sort((a, b) => b.score - a.score);

  const startPositions = [];
  const minStartDist = Math.max(9, Math.floor(Math.min(width, height) / 2.4));
  for (let d = minStartDist; d >= 2 && startPositions.length < civCount; d--) {
    for (const cand of scoredStarts) {
      if (startPositions.length >= civCount) break;
      if (startPositions.every((s) => hexDistance(s.col, s.row, cand.tile.col, cand.tile.row) >= d)) {
        startPositions.push(cand.tile);
      }
    }
  }

  for (const sp of startPositions) {
    const ring = getHexesInRange(sp.col, sp.row, 2, width, height)
      .map((h) => getTile(h.col, h.row))
      .filter((t) => t && t !== sp && t.elevation !== 'mountain' && t.terrain !== 'ocean' && t.terrain !== 'coast');
    if (!ring.some((t) => t.resource && RESOURCES[t.resource].kind === 'luxury') && ring.length > 0) {
      const empty = ring.find((t) => !t.resource);
      if (empty) empty.resource = 'silk';
    }
    if (!ring.some((t) => t.resource === 'horses' || t.resource === 'iron') && ring.length > 1) {
      const empty = ring.find((t) => !t.resource);
      if (empty) empty.resource = 'iron';
    }
  }

  // 城邦出生地 (距离主要文明 >= 5 格，互相 >= 5 格)
  const csPositions = [];
  for (const cand of scoredStarts) {
    if (csPositions.length >= cityStateCount) break;
    if (startPositions.some((sp) => hexDistance(sp.col, sp.row, cand.tile.col, cand.tile.row) < 5)) continue;
    if (csPositions.some((cp) => hexDistance(cp.col, cp.row, cand.tile.col, cand.tile.row) < 5)) continue;
    csPositions.push(cand.tile);
  }

  const allOccupiedStarts = [...startPositions, ...csPositions];

  // 部落村庄 & 蛮族营地
  const freeLand = tiles
    .filter((t) =>
      t.terrain !== 'ocean' && t.terrain !== 'coast' && t.terrain !== 'snow' &&
      t.elevation !== 'mountain' && !t.naturalWonder &&
      allOccupiedStarts.every((sp) => hexDistance(sp.col, sp.row, t.col, t.row) >= 3)
    )
    .sort(() => rng() - 0.5);

  const hutsCount = Math.max(12, Math.floor((width * height) / 65));
  const placedHuts = [];
  for (const t of freeLand) {
    if (placedHuts.length >= hutsCount) break;
    if (placedHuts.some((h) => hexDistance(h.col, h.row, t.col, t.row) < 4)) continue;
    t.goodyHut = true;
    placedHuts.push(t);
  }

  const campCount = noBarbarians ? 0 : Math.max(6, Math.floor((width * height) / 210) + civCount);
  const placedCamps = [];
  for (const t of freeLand) {
    if (placedCamps.length >= campCount) break;
    if (t.goodyHut) continue;
    if (allOccupiedStarts.some((sp) => hexDistance(sp.col, sp.row, t.col, t.row) < 4)) continue;
    if (placedCamps.some((c) => hexDistance(c.col, c.row, t.col, t.row) < 6)) continue;
    t.barbCamp = true;
    placedCamps.push(t);
  }

  return { tiles, startPositions, csPositions, barbCamps: placedCamps };
}
