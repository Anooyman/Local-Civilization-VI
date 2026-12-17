import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import { TECHS, CIVICS, POLICIES, BUILDINGS, WONDERS, UNITS, DISTRICTS, RELIGIONS, YIELD_KEYS } from '../src/data.js';

function setup() {
  const s = G.newGame({ seed: 'TEST-FAITH-01', factionId: 'qinghe', difficulty: 'normal' });
  const fid = s.humanFactionId;
  const settler = s.units.find((u) => u.factionId === fid && u.type === 'settler');
  const res = G.foundCity(s, settler.id);
  assert.equal(res.ok, true, res.reason);
  return { s, fid, city: res.city, f: s.factions[fid] };
}

test('第三轮内容规模：24 科技、13 市政、23 建筑、9 奇观、11 单位、6 宗教', () => {
  assert.equal(Object.keys(TECHS).length, 24);
  assert.equal(Object.keys(CIVICS).length, 13);
  assert.equal(Object.keys(POLICIES).length, 11);
  assert.equal(Object.keys(BUILDINGS).length, 23);
  assert.equal(Object.keys(WONDERS).length, 9);
  assert.equal(Object.keys(UNITS).length, 11);
  assert.equal(Object.keys(DISTRICTS).length, 5);
  assert.equal(Object.keys(RELIGIONS).length, 6);
  assert.ok(YIELD_KEYS.includes('faith'));
  assert.equal(Math.max(...Object.values(TECHS).map((t) => t.tier)), 6);
  assert.equal(Math.max(...Object.values(CIVICS).map((t) => t.tier)), 6);
  // 所有前置都必须存在
  for (const defs of [TECHS, CIVICS]) for (const [id, d] of Object.entries(defs)) for (const p of d.prereqs) assert.ok(defs[p], `${id} 的前置 ${p} 存在`);
  // 星穹航行真的被新的第五阶科技链卡住
  assert.deepEqual(TECHS.star_nav.prereqs.sort(), ['cosmology', 'navigation', 'steam']);
});

test('信仰：圣所区、祭坛可建，产生信仰；立教与布道可用', () => {
  const { s, fid, city, f } = setup();
  assert.equal(f.faith, 0);
  assert.deepEqual(s.religions, {});
  // 未完成礼祀时，圣所区不可选
  assert.equal(G.getProductionChoices(s, city).find((c) => c.id === 'sanctum').status, 'locked');
  f.civics.push('ritual');
  let ch = G.getProductionChoices(s, city).find((c) => c.id === 'sanctum');
  assert.equal(ch.status, 'available');
  assert.equal(ch.kind, 'district');
  const spots = G.getDistrictPlacementTiles(s, city, 'sanctum');
  assert.ok(spots.length > 0, '圣所区应有可选地址');
  const r = G.startDistrictProduction(s, city, 'sanctum', spots[0].key);
  assert.equal(r.ok, true, r.reason);
  city.production.progress = city.production.cost - 1;
  const beforeFaith = G.getFactionYields(s, fid).faith;
  G.resolveRound(s);
  assert.equal(s.tiles[spots[0].key].district.complete, true);
  assert.ok(G.getFactionYields(s, fid).faith > beforeFaith, '圣所区完工后应有信仰产出');
  // 祭坛
  const shrine = G.getProductionChoices(s, city).find((c) => c.id === 'shrine');
  assert.equal(shrine.status, 'available');
  // 未满足条件不能立教
  assert.equal(G.canFoundReligion(s, fid, 'starfire').ok, false);
  f.faith = 0;
  assert.equal(G.foundReligion(s, fid, 'starfire').ok, false, '信仰不足不能立教');
  // 满足条件后可立教
  f.faith = 100;
  assert.equal(G.canFoundReligion(s, fid, 'starfire').ok, true);
  const fr = G.foundReligion(s, fid, 'starfire');
  assert.equal(fr.ok, true, fr.reason);
  assert.equal(f.faith, 70);
  assert.equal(f.religionId, 'starfire');
  assert.equal(s.religions.starfire, fid);
  assert.equal(city.religion, 'starfire');
  assert.equal(G.getAvailableReligions(s).some((r) => r.id === 'starfire'), false);
  assert.equal(G.canFoundReligion(s, fid, 'grove').ok, false, '一个文明只能立一种教');
  // 信奉星火道：+1 科技、+1 信仰，且布道与礼拜政策生效
  const cy = G.getCityYields(s, city);
  assert.ok(cy.raw.science >= 1, '星火道应提供科技');
  assert.ok(cy.raw.faith >= 2, '信奉城市应有 +1 信仰（外加星火道）');
  // 布道：把城市暂时视为无信仰，再花费 20 信仰布道
  f.faith = 50; city.religion = null;
  const sp = G.spreadReligion(s, fid, city.id);
  assert.equal(sp.ok, true, sp.reason);
  assert.equal(f.faith, 30);
  assert.equal(city.religion, 'starfire');
  // 已信奉的城市不能再次布道
  assert.equal(G.spreadReligion(s, fid, city.id).ok, false);
  // 不能给他国城市布道
  const foreign = s.cities.find((c) => c.factionId !== fid) || { id: 99999 };
  assert.equal(G.spreadReligion(s, fid, foreign.id).ok, false);
  // 国策对信仰/宗教城市的加成
  f.policies = ['expansion', 'piety'];
  assert.equal(G.getCityYields(s, city).multipliers.faith, 1.2);
  const cultureWithPiety = G.getCityYields(s, city).raw.culture;
  f.policies = ['expansion', 'liturgy'];
  assert.equal(G.getCityYields(s, city).raw.culture, cultureWithPiety + 1, '礼拜应让信奉本国宗教的城市 +1 文化');
});

test('新科技/市政节点可解锁建筑与单位，并可正常完成一轮', () => {
  const { s, fid, city, f } = setup();
  // 新科技线：砌筑 → 石工坊；巧艺 → 巧作坊；冶铁 → 铁刃卫队
  f.techs.push('masonry');
  const c1 = G.getProductionChoices(s, city).find((c) => c.id === 'stonemill');
  assert.equal(c1.status, 'available');
  f.techs.push('craftsmanship');
  assert.equal(G.getProductionChoices(s, city).find((c) => c.id === 'workshop').status, 'available');
  f.techs.push('iron');
  assert.equal(G.getProductionChoices(s, city).find((c) => c.id === 'swordsman').status, 'available');
  f.civics.push('archives');
  assert.equal(G.getProductionChoices(s, city).find((c) => c.id === 'scriptorium').status, 'available');
  // 从新科技开始研究，AI 仍能正常推进
  f.techs = []; f.techProgress = {}; f.currentTech = 'masonry';
  f.civics = []; f.civicProgress = {}; f.currentCivic = 'ritual';
  assert.ok(hasAvailableTech(s, f));
  // 新建筑建成后应贡献产出
  f.techs.push('masonry');
  const b = G.setCityProduction(s, city, 'building', 'stonemill');
  assert.equal(b.ok, true, b.reason);
  city.production.progress = city.production.cost - 1;
  const beforeProd = G.getCityYields(s, city).raw.production;
  G.resolveRound(s);
  assert.ok(city.buildings.includes('stonemill'));
  assert.ok(G.getCityYields(s, city).raw.production >= beforeProd, '石工坊应贡献产出');
  assert.equal(s.over, null);
});

function hasAvailableTech(state, f) {
  return Object.entries(TECHS).some(([id, d]) => !f.techs.includes(id) && d.prereqs.every((p) => f.techs.includes(p)));
}
