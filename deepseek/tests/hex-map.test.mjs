import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRS, key, hexDistanceCoord, hexToPixel, pixelToHex, EDGE_FOR_DIR, hexCorners } from '../src/hex.js';
import { generateWorld } from '../src/mapgen.js';
import * as G from '../src/game.js';
import { TILE_SIZE, TERRAIN, UNITS, FACTION_LIST } from '../src/data.js';

test('六边形坐标：六个邻居、距离与像素往返', () => {
  assert.equal(DIRS.length, 6);
  const origin = { q: 0, r: 0 };
  const around = DIRS.map(([dq, dr]) => ({ q: dq, r: dr }));
  assert.equal(new Set(around.map((p) => key(p.q, p.r))).size, 6);
  for (const p of around) assert.equal(hexDistanceCoord(origin.q, origin.r, p.q, p.r), 1);
  assert.equal(hexDistanceCoord(0, 0, 3, -1), 3);
  assert.equal(hexDistanceCoord(4, 2, 4, 2), 0);
  for (const [q, r] of [[0, 0], [5, 2], [-3, 8], [11, -4], [18, 10]]) {
    const p = hexToPixel(q, r, TILE_SIZE);
    const back = pixelToHex(p.x, p.y, TILE_SIZE);
    assert.deepEqual(back, { q, r });
  }
});

test('六边形边与方向的映射自洽', () => {
  assert.deepEqual([...EDGE_FOR_DIR].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
  const corners = hexCorners(0, 0, TILE_SIZE);
  assert.equal(corners.length, 6);
  // 相邻六边形共享一条边；从两边的角点坐标都能得到同一条边段（方向相反）。
  const a = hexToPixel(2, 3, 46), b = hexToPixel(3, 3, 46);
  const ca = hexCorners(a.x, a.y, 46), cb = hexCorners(b.x, b.y, 46);
  const segA = [ca[EDGE_FOR_DIR[0]], ca[(EDGE_FOR_DIR[0] + 1) % 6]]; // d0 = 东
  const c = hexCorners(b.x, b.y, 46);
  let matched = false;
  for (let d = 0; d < 6; d++) {
    const s = [c[EDGE_FOR_DIR[d]], c[(EDGE_FOR_DIR[d] + 1) % 6]];
    if (DIRS[d][0] === -1 && DIRS[d][1] === 0) {
      const same = (Math.abs(segA[0][0] - s[0][0]) < 1e-6 && Math.abs(segA[0][1] - s[0][1]) < 1e-6 && Math.abs(segA[1][0] - s[1][0]) < 1e-6 && Math.abs(segA[1][1] - s[1][1]) < 1e-6) ||
        (Math.abs(segA[0][0] - s[1][0]) < 1e-6 && Math.abs(segA[0][1] - s[1][1]) < 1e-6 && Math.abs(segA[1][0] - s[0][0]) < 1e-6 && Math.abs(segA[1][1] - s[0][1]) < 1e-6);
      matched = same;
    }
  }
  assert.equal(matched, true);
});

test('程序化世界：40×26、可复现、八个有效出生点、有河流与资源', () => {
  const a = generateWorld('TEST-ONE');
  const b = generateWorld('TEST-ONE');
  assert.equal(a.meta.cols, 40);
  assert.equal(a.meta.rows, 26);
  assert.equal(a.tileOrder.length, 40 * 26);
  assert.ok(a.meta.landCount >= 440 && a.meta.landCount <= 590, '陆地比例应在合理范围');
  assert.equal(Object.keys(a.tiles).length, 1040);
  assert.equal(a.tileOrder.length, new Set(a.tileOrder).size);
  // 可复现性（比较全部地块和河流）
  assert.deepEqual(a.tiles, b.tiles);
  assert.deepEqual(a.rivers, b.rivers);
  assert.ok(Object.keys(a.rivers).length > 0, '应生成河流');
  const resources = Object.values(a.tiles).filter((t) => t.resource).length;
  assert.ok(resources >= 15, '应生成足够资源');
  const starts = Object.entries(a.starts);
  assert.equal(starts.length, FACTION_LIST.length);
  const pos = [];
  for (const [fid, s] of starts) {
    const t = a.tiles[s.key];
    assert.ok(t, `${fid} 的出生点必须在地图内`);
    assert.ok(!TERRAIN[t.terrain].water && t.terrain !== 'mountain', `${fid} 的出生点必须是可站立陆地`);
    pos.push(s);
  }
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
    assert.ok(hexDistanceCoord(pos[i].q, pos[i].r, pos[j].q, pos[j].r) >= 5, '出生点应互相保持距离');
  }
  // 每块地貌都有合法的邻接未越界
  for (const t of Object.values(a.tiles)) {
    assert.ok(t.q !== undefined && t.r !== undefined && t.col >= 0 && t.col < 40 && t.row >= 0 && t.row < 26);
  }
});

test('新游戏：八派系二十四个开局单位、首都可立即建立、研究市政有初始方向', () => {
  const s = G.newGame({ seed: 'TEST-UNIT-01', factionId: 'yaochuan', difficulty: 'normal' });
  assert.equal(s.turn, 1);
  assert.equal(s.humanFactionId, 'yaochuan');
  assert.equal(s.units.length, 24);
  assert.equal(s.cities.length, 0);
  assert.equal(Object.keys(s.factions).length, 8);
  for (const fid of FACTION_LIST) {
    const f = s.factions[fid];
    assert.equal(s.units.filter((u) => u.factionId === fid).length, 3);
    assert.ok(s.units.filter((u) => u.factionId === fid).every((u) => UNITS[u.type]));
    assert.ok(f.currentTech, '应默认选择一项科技');
    assert.ok(f.currentCivic, '应默认选择一项市政');
    assert.equal(f.policies.length, 1);
    assert.deepEqual(f.policies, ['expansion']);
  }
  const humanSettler = s.units.find((u) => u.factionId === 'yaochuan' && u.type === 'settler');
  assert.ok(humanSettler);
  assert.equal(s.tiles[key(humanSettler.q, humanSettler.r)].resource, null, '开局应清理起跑点上的资源以便立即建城');
  const chk = G.canFoundCity(s, humanSettler);
  assert.equal(chk.ok, true, chk.reason);
  const res = G.foundCity(s, humanSettler.id);
  assert.equal(res.ok, true);
  assert.equal(s.cities.length, 1);
  const c = s.cities[0];
  assert.equal(c.isCapital, true);
  assert.equal(s.factions.yaochuan.capitalCityId, c.id);
  assert.equal(s.capitalsOriginal.yaochuan, c.id);
  assert.equal(G.getUnit(s, humanSettler.id), null);
  assert.ok(c.tiles.length >= 7, '建城后应拥有中心与一格内的地块');
  assert.ok(G.getCityYields(s, c).yields.food > 0);
  assert.ok(G.getCityYields(s, c).yields.production > 0);
  // 首都周边不能立刻再建一城
  assert.equal(G.canFoundCity(s, { ...humanSettler, id: 99999, type: 'settler', factionId: 'yaochuan' }, key(c.q, c.r)).ok, false);
});
