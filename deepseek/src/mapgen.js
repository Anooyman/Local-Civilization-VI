// 程序化世界生成：一块被镜海环抱的大陆、丘陵与山脉、森林与资源、蜿蜒河流，以及八个文明的起跑线。
import { MAP_COLS, MAP_ROWS, FEATURES, RESOURCES, TERRAIN, FACTION_LIST, FACTIONS } from './data.js';
import {
  DIRS, key, offsetToAxial, neighborCoord, hexDistanceCoord, canonicalEdge, hexesInRange,
} from './hex.js';
import { makeRng, hashString, fbm2D, shuffle, clamp } from './rng.js';

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function rawYieldValue(tile) {
  let y = { food: 0, production: 0, gold: 0, science: 0, culture: 0 };
  const t = TERRAIN[tile.terrain];
  for (const k of Object.keys(t.yields || {})) y[k] += t.yields[k];
  if (tile.hills) y.production += 1;
  if (tile.feature) for (const k of Object.keys(FEATURES[tile.feature].yields || {})) y[k] += FEATURES[tile.feature].yields[k];
  if (tile.resource) for (const k of Object.keys(RESOURCES[tile.resource].yields || {})) y[k] += RESOURCES[tile.resource].yields[k];
  return y;
}

function neighborsOf(tiles, tile) {
  const out = [];
  for (const [dq, dr] of DIRS) {
    const n = tiles[key(tile.q + dq, tile.r + dr)];
    if (n) out.push(n);
  }
  return out;
}

function componentOf(tiles, startKey, passable) {
  const seen = {};
  const stack = [startKey];
  seen[startKey] = true;
  while (stack.length) {
    const k = stack.pop();
    const t = tiles[k];
    for (const n of neighborsOf(tiles, t)) {
      const nk = key(n.q, n.r);
      if (seen[nk] || !passable(n)) continue;
      seen[nk] = true;
      stack.push(nk);
    }
  }
  return seen;
}

function isLandForStart(t) {
  return !!t && !TERRAIN[t.terrain].water && t.terrain !== 'mountain';
}

function terrainFor(elevation, moisture, temperature, hillBand) {
  if (temperature < 0.16) return 'snow';
  if (temperature < 0.31) return 'tundra';
  if (temperature > 0.5 && moisture < 0.41) return 'desert';
  if (moisture > 0.56) return 'grass';
  return 'plains';
}

function tryGenerate(seed, attempt) {
  const seedStr = String(seed);
  const seedInt = hashString(`${seedStr}:map`);
  const rng = makeRng(hashString(`${seedStr}:map:attempt:${attempt}`));
  const salt = attempt * 37.13 + 3.7;
  const tiles = {};
  const tileOrder = [];
  const list = [];

  // 1. 海陆与高程
  for (let row = 0; row < MAP_ROWS; row++) {
    for (let col = 0; col < MAP_COLS; col++) {
      const { q, r } = offsetToAxial(col, row);
      const nx = (col + 0.5) / MAP_COLS;
      const ny = (row + 0.5) / MAP_ROWS;
      const dx = (nx - 0.5) * 1.07;
      const dy = (ny - 0.5) * 1.18;
      const distCenter = Math.sqrt(dx * dx + dy * dy);
      const mask = 1 - smoothstep(0.2, 0.6, distCenter);
      const elev = fbm2D(nx * 4.6 + salt, ny * 4.0 - salt * 0.7, seedInt + 11, 4);
      const detail = fbm2D(nx * 9.5 - salt * 0.5, ny * 8.1 + salt, seedInt + 103, 3);
      const score = elev * 0.8 + detail * 0.13 + mask * 0.3 - 0.47;
      const tile = {
        q, r, col, row,
        terrain: 'ocean', hills: false, feature: null, resource: null, improvement: null,
        owner: null, cityId: null, district: null, river: false,
        elevation: elev * 0.75 + detail * 0.25, moisture: 0, temperature: 0, _landScore: score,
      };
      tiles[key(q, r)] = tile;
      tileOrder.push(key(q, r));
      list.push(tile);
    }
  }

  const landScoreList = list.map((t) => t._landScore).sort((a, b) => a - b);
  const threshold = landScoreList[Math.floor(landScoreList.length * 0.51)];
  for (const t of list) {
    const nx = (t.col + 0.5) / MAP_COLS;
    const ny = (t.row + 0.5) / MAP_ROWS;
    t._land = t._landScore > threshold;
    t.temperature = clamp(1.0 - Math.abs((t.row + 0.5) / MAP_ROWS - 0.5) * 2.0 + (fbm2D(nx * 3.1, ny * 3.2, seedInt + 301, 2) - 0.5) * 0.25, 0, 1);
    let moist = fbm2D(nx * 5.1 + 17.3 + salt, ny * 4.5 - 8.2, seedInt + 211, 4);
    t.moisture = clamp(moist, 0, 1);
  }

  // 先标记水系，再以临水增湿修正地形。
  for (const t of list) {
    if (t._land) continue;
    let adjacentLand = false;
    for (const n of neighborsOf(tiles, t)) {
      if (n._land) { adjacentLand = true; break; }
    }
    t.terrain = adjacentLand ? 'coast' : 'ocean';
  }
  for (const t of list) {
    if (!t._land) continue;
    const nearWater = neighborsOf(tiles, t).some((n) => TERRAIN[n.terrain].water);
    t.moisture = clamp(t.moisture + (nearWater ? 0.07 : 0), 0, 1);
  }

  // 2. 平原陆地的丘陵与山脉分位
  const landTiles = list.filter((t) => t._land);
  const sortedElev = landTiles.slice().sort((a, b) => a.elevation - b.elevation);
  const nLand = sortedElev.length;
  const mountainCount = Math.max(4, Math.round(nLand * 0.075));
  const hillCount = Math.max(10, Math.round(nLand * 0.24));
  const mountainSet = new Set(sortedElev.slice(-mountainCount));
  const hillSet = new Set(sortedElev.slice(-(mountainCount + hillCount), nLand - mountainCount));

  for (const t of landTiles) {
    const temp = t.temperature;
    const base = terrainFor(t.elevation, t.moisture, temp, null);
    if (mountainSet.has(t)) {
      t.terrain = 'mountain';
      t.hills = false;
    } else {
      t.terrain = base;
      t.hills = hillSet.has(t);
    }
  }

  // 3. 地貌
  for (const t of landTiles) {
    if (t.terrain === 'mountain') continue;
    const hills = t.hills;
    const r = rng();
    let feature = null;
    if (t.terrain === 'grass') {
      if (t.temperature > 0.7 && t.moisture > 0.62) feature = r < 0.56 ? 'rainforest' : 'forest';
      else if (t.moisture > 0.5) feature = r < 0.42 ? 'forest' : null;
    } else if (t.terrain === 'plains') {
      if (t.moisture > 0.52) feature = r < 0.32 ? 'forest' : null;
    } else if (t.terrain === 'tundra') {
      if (t.moisture > 0.5) feature = r < 0.26 ? 'forest' : null;
    }
    if (hills && feature === 'rainforest') feature = 'forest';
    t.feature = feature;
  }
  // 少量近水湿地
  for (const t of landTiles) {
    if (t.terrain === 'mountain' || t.hills || t.feature || t.terrain === 'snow' || t.terrain === 'desert') continue;
    const nearWater = neighborsOf(tiles, t).some((n) => TERRAIN[n.terrain].water);
    if (nearWater && t.moisture > 0.52 && rng() < 0.16) t.feature = 'marsh';
  }

  // 4. 河流：从丘陵向低处入海
  const rivers = {};
  const riverEdges = [];
  const riverCountTarget = Math.max(4, Math.round((MAP_COLS * MAP_ROWS) / 150));
  let riverStarts = 0;
  const riverSourceCandidates = shuffle(rng, landTiles.filter((t) => t.hills && t.terrain !== 'mountain'));
  const usedSource = new Set();
  for (const src of riverSourceCandidates) {
    if (riverStarts >= riverCountTarget) break;
    if (usedSource.has(key(src.q, src.r))) continue;
    const path = [src];
    const visited = new Set([key(src.q, src.r)]);
    let prev = null;
    let cur = src;
    let reachedWater = false;
    for (let step = 0; step < 11; step++) {
      const ns = neighborsOf(tiles, cur);
      const waterN = ns.find((n) => TERRAIN[n.terrain].water);
      if (waterN && step >= 2) {
        const e = canonicalEdge(key(cur.q, cur.r), key(waterN.q, waterN.r));
        if (!rivers[e]) { rivers[e] = true; riverEdges.push(e); }
        reachedWater = true;
        break;
      }
      const options = ns.filter((n) => !TERRAIN[n.terrain].water && n.terrain !== 'mountain' && key(n.q, n.r) !== prev && !visited.has(key(n.q, n.r)));
      if (!options.length) break;
      // 倾向较低处，留下一点蜿蜒
      options.sort((a, b) => (a.elevation + rng() * 0.045) - (b.elevation + rng() * 0.045));
      const next = options[0];
      const e = canonicalEdge(key(cur.q, cur.r), key(next.q, next.r));
      if (!rivers[e]) { rivers[e] = true; riverEdges.push(e); }
      prev = key(cur.q, cur.r);
      cur = next;
      path.push(cur);
      visited.add(key(cur.q, cur.r));
    }
    if (reachedWater || path.length >= 5) {
      riverStarts++;
      for (const p of path) usedSource.add(key(p.q, p.r));
    }
  }
  for (const t of list) t.river = false;
  for (const e of riverEdges) {
    const [a, b] = e.split('|');
    if (tiles[a]) tiles[a].river = true;
    if (tiles[b]) tiles[b].river = true;
  }

  // 5. 资源
  const passableTiles = landTiles.filter((t) => t.terrain !== 'mountain');
  const usedResourceTile = new Set();
  function validFor(resId, t) {
    if (t.terrain === 'mountain' || t.resource) return false;
    const temp = t.temperature;
    switch (resId) {
      case 'wheat':
        return !t.hills && !t.feature && (t.terrain === 'grass' || t.terrain === 'plains');
      case 'stone':
        return t.terrain !== 'snow' && t.terrain !== 'desert' && (t.hills || t.terrain === 'plains' || t.terrain === 'grass');
      case 'gold_ore':
        return t.terrain === 'desert' || t.hills || t.terrain === 'tundra';
      case 'crystal':
        return t.hills || t.terrain === 'tundra' || t.terrain === 'snow';
      case 'spice':
        return t.feature === 'rainforest' || t.feature === 'forest' || (t.terrain === 'plains' && !t.hills);
      case 'silk':
        return !t.hills && (t.feature === 'forest' || t.feature === 'rainforest');
      case 'jade':
        return t.hills || t.terrain === 'tundra' || (t.terrain === 'grass' && t.feature === 'forest');
      default:
        return false;
    }
  }
  const resourcePlan = [
    ['wheat', 0.075], ['stone', 0.052], ['gold_ore', 0.033], ['crystal', 0.025], ['spice', 0.034],
    ['silk', 0.018], ['jade', 0.015],
  ];
  for (const [resId, ratio] of resourcePlan) {
    const target = Math.max(1, Math.round(nLand * ratio));
    const candidates = shuffle(rng, passableTiles.filter((t) => validFor(resId, t) && !usedResourceTile.has(key(t.q, t.r))));
    let placed = 0;
    for (const t of candidates) {
      if (placed >= target) break;
      t.resource = resId;
      usedResourceTile.add(key(t.q, t.r));
      placed++;
    }
  }
  // 保证至少有一处马匹？没有牧马资源，跳过。清理内部字段。
  for (const t of list) { delete t._land; delete t._landScore; }

  // 6. 最大可通行陆地连通块
  const landPassable = passableTiles;
  const seenAll = new Set();
  let biggest = null;
  for (const t of landPassable) {
    const k = key(t.q, t.r);
    if (seenAll.has(k)) continue;
    const comp = componentOf(tiles, k, (n) => isLandForStart(n));
    for (const ck of Object.keys(comp)) seenAll.add(ck);
    if (!biggest || Object.keys(comp).length > Object.keys(biggest).length) biggest = comp;
  }
  if (!biggest || Object.keys(biggest).length < Math.min(62, passableTiles.length * 0.7)) return null;

  // 7. 开拓者出生点评分
  function startScore(t, factionId) {
    let score = 0;
    let forestCount = 0, mountainCount = 0, hillCount = 0, coast = false, fresh = false, desertCount = 0;
    const around = hexesInRange(t.q, t.r, 2);
    for (const c of around) {
      const tt = tiles[key(c.q, c.r)];
      if (!tt) { score -= 2; continue; }
      if (hexDistanceCoord(t.q, t.r, c.q, c.r) > 2) continue;
      if (TERRAIN[tt.terrain].water) {
        if (tt.terrain === 'coast') { coast = true; score += 0.5; }
        else score -= 0.5;
        continue;
      }
      if (tt.terrain === 'mountain') { mountainCount++; continue; }
      const y = rawYieldValue(tt);
      const dist = hexDistanceCoord(t.q, t.r, c.q, c.r);
      const w = dist === 0 ? 0.35 : dist === 1 ? 1.0 : 0.72;
      score += w * (y.food * 1.55 + y.production * 1.45 + y.gold * 0.5 + y.science * 1.2 + y.culture * 1.05);
      if (tt.feature === 'forest' || tt.feature === 'rainforest') forestCount++;
      if (tt.hills) hillCount++;
      if (tt.terrain === 'desert') desertCount++;
      if (tt.resource) score += dist <= 1 ? 0.9 : 0.5;
    }
    if (t.river) { fresh = true; score += 3.2; }
    if (coast) score += 2.2;
    for (const n of neighborsOf(tiles, t)) if (n.terrain === 'mountain') { score += 0.5; break; }
    if (factionId === 'yaochuan') score += Math.min(3, mountainCount * 0.8);
    if (factionId === 'qiwu') score += Math.min(5, forestCount * 0.8);
    if (factionId === 'canglan') score += coast ? 5 : 0;
    if (factionId === 'shahai') score += Math.min(4.5, hillCount * 0.6 + desertCount * 0.45);
    if (factionId === 'yunxiu') score += Math.min(3.4, mountainCount * 0.9);
    if (factionId === 'feiqi') score += Math.min(3.6, hillCount * 0.7 + forestCount * 0.15);
    if (factionId === 'qinghe') score += fresh ? 2.6 : 0;
    if (factionId === 'jingchao') score += coast ? 4.4 : 0;
    // 中央地带略微优先，避免开局被挤在角落
    const edgeDist = Math.min(t.col, MAP_COLS - 1 - t.col, t.row, MAP_ROWS - 1 - t.row);
    score += clamp(edgeDist, 0, 3) * 0.35;
    if (t.terrain === 'snow') score -= 6;
    if (!fresh && !coast) score -= 1.2;
    return { score, forestCount, mountainCount, hillCount, coast, fresh };
  }

  const candidates = [];
  for (const t of landPassable) {
    const k = key(t.q, t.r);
    if (!biggest[k]) continue;
    if (TERRAIN[t.terrain].impassable) continue;
    const scores = {};
    for (const fid of FACTION_LIST) scores[fid] = startScore(t, fid).score;
    candidates.push({ q: t.q, r: t.r, key: k, scores });
  }
  const starts = {};
  const started = [];
  for (const fid of FACTION_LIST) {
    const ordered = candidates.slice().sort((a, b) => b.scores[fid] - a.scores[fid]);
    let pick = null;
    for (const minD of [10, 9, 8, 7, 6]) {
      pick = ordered.find((c) => !started.some((s) => s.key === c.key) && started.every((s) => hexDistanceCoord(c.q, c.r, s.q, s.r) >= minD));
      if (pick) break;
    }
    if (!pick) return null;
    starts[fid] = { q: pick.q, r: pick.r, key: pick.key, score: Math.round(pick.scores[fid] * 10) / 10 };
    started.push(starts[fid]);
  }

  const total = list.length;
  const landCount = landTiles.length;
  return {
    tiles, tileOrder, rivers,
    starts,
    meta: {
      seed: seedStr, attempt,
      cols: MAP_COLS, rows: MAP_ROWS,
      landCount, waterCount: total - landCount, totalTiles: total,
      largestComponent: Object.keys(biggest).length,
    },
  };
}

export function generateWorld(seed) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const world = tryGenerate(seed, attempt);
    if (world) return world;
  }
  throw new Error('无法为种子 ' + seed + ' 生成可用世界，请更换种子。');
}

export function describeTile(tile) {
  if (!tile) return '';
  const t = TERRAIN[tile.terrain];
  if (t.water || t.mountain) return t.name;
  const base = tile.hills ? `${t.name}丘陵` : t.name;
  if (tile.feature) return `${base} · ${FEATURES[tile.feature].name}`;
  return base;
}
