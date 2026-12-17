import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import { RESOURCES, UNITS, FACTION_LIST } from '../src/data.js';
import { DIRS, key } from '../src/hex.js';

test('地图资源分类：粮食加成、矿产、三种奢侈品，丝绸与瑶玉会实际生成', () => {
  assert.equal(Object.keys(RESOURCES).length, 7);
  const lux = Object.values(RESOURCES).filter((r) => r.category === 'luxury').map((r) => r.name);
  assert.deepEqual(lux.sort(), ['丝绸', '瑶玉', '香料'].sort());
  const cats = new Set(Object.values(RESOURCES).map((r) => r.categoryName));
  assert.ok(cats.has('矿产') && cats.has('粮食加成') && cats.has('奢侈品'));
  const s = G.newGame({ seed: 'TEST-RESOURCE-01', factionId: 'yaochuan', difficulty: 'normal' });
  const counts = {};
  for (const t of Object.values(s.tiles)) if (t.resource) counts[t.resource] = (counts[t.resource] || 0) + 1;
  for (const id of Object.keys(RESOURCES)) assert.ok((counts[id] || 0) >= 1, `地图应生成至少一处 ${RESOURCES[id].name}（${JSON.stringify(counts)}）`);
  assert.ok((counts.spice || 0) + (counts.silk || 0) + (counts.jade || 0) >= 8, '应有足够多的奢侈品');
  // 丝绸 + 林场的产出：+2 金币、+1 文化、林场本身 +1 食物/+1 生产力
  const tile = { q: 0, r: 0, terrain: 'grass', hills: false, feature: 'forest', improvement: 'grove', resource: 'silk' };
  const y = G.tileYields(s, tile, 'yaochuan');
  assert.ok(y.gold >= 2 && y.culture >= 1 && y.food >= 1 && y.production >= 1);
});

test('中立古村：新游戏生成 16 处、不压资源不与起点/单位重叠；踏足可获奖励', () => {
  const s = G.newGame({ seed: 'TEST-VILLAGE-01', factionId: 'yaochuan', difficulty: 'normal' });
  assert.equal(s.villages.length, 16);
  assert.equal(new Set(s.villages.map((v) => key(v.q, v.r))).size, 16);
  const human = s.factions[s.humanFactionId];
  for (const v of s.villages) {
    const t = s.tiles[key(v.q, v.r)];
    assert.ok(t, '古村在地图内');
    assert.equal(t.resource, null, '古村不占资源');
    assert.ok(!t.owner, '古村是无主地块');
    assert.notEqual(t.terrain, 'mountain');
    assert.ok(['gold', 'science', 'culture', 'faith'].includes(v.reward));
    assert.ok(!s.units.some((u) => u.q === v.q && u.r === v.r));
  }
  // 直接让一位人类单位站上古村，领取金币奖励
  const v = s.villages.find((x) => x.reward === 'gold');
  assert.ok(v, '该种子应至少有一个金币古村');
  const u = s.units.find((x) => x.factionId === s.humanFactionId && x.type === 'scout');
  u.q = v.q; u.r = v.r;
  const before = human.gold;
  const res = G.resolveVillage(s, u);
  assert.ok(res && res.ok);
  assert.equal(human.gold, before + 30);
  assert.equal(s.villages.some((x) => x.id === v.id), false, '古村奖励只能领取一次');
  assert.equal(G.resolveVillage(s, u), null);
});

test('古村与移动整合：moveUnit 踏上古村会自动触发奖励；人口成长与 UI 数据仍正常', () => {
  const s = G.newGame({ seed: 'TEST-VILLAGE-02', factionId: 'yaochuan', difficulty: 'normal' });
  const h = s.humanFactionId;
  const settler = s.units.find((x) => x.factionId === h && x.type === 'settler');
  const warrior = s.units.find((x) => x.factionId === h && x.type === 'warrior');
  assert.ok(settler && warrior);
  let target = null;
  for (const [dq, dr] of DIRS) {
    const t = s.tiles[key(settler.q + dq, settler.r + dr)];
    if (!t || t.terrain === 'mountain' || ['coast', 'ocean'].includes(t.terrain) || t.resource || t.district) continue;
    if (G.unitsAt(s, key(t.q, t.r)).length) continue;
    // 临时整成一块平地，确保本例只测试古村奖励，不测试地形移动成本。
    t.terrain = 'grass'; t.hills = false; t.feature = null; t.improvement = null;
    target = t; break;
  }
  assert.ok(target, '起点应有可通行的相邻空地');
  s.villages.push({ id: 99001, q: target.q, r: target.r, reward: 'gold', visited: false });
  warrior.movesLeft = 2;
  const reach = G.computeReachable(s, warrior);
  assert.ok(reach.reachable[key(target.q, target.r)], '相邻平地应可达');
  const before = s.factions[h].gold;
  const res = G.moveUnit(s, warrior.id, key(target.q, target.r));
  assert.equal(res.ok, true, res.reason);
  assert.ok(res.village, 'moveUnit 应返回古村奖励信息');
  assert.equal(s.factions[h].gold, before + 30);
  assert.equal(s.villages.some((v) => v.id === 99001), false);
  // 人口与成长：建城后至少有 1 人口且成长信息有限
  const fr = G.foundCity(s, settler.id);
  assert.equal(fr.ok, true, fr.reason);
  const city = fr.city;
  assert.equal(city.pop, 1);
  const gi = G.getCityGrowthInfo(s, city);
  assert.ok(gi.surplus > 0 && Number.isFinite(gi.turns) && gi.turns >= 1);
  const y = G.getFactionYields(s, h);
  assert.ok(Number.isFinite(y.faith));
  for (const fid of FACTION_LIST) assert.ok(typeof s.factions[fid].faith === 'number');
  assert.equal(UNITS.settler.role, 'civilian');
});
