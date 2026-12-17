import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import {
  key, neighborKeys, hexDistanceCoord, hexesInRange,
} from '../src/hex.js';
import {
  TECHS, CIVICS, POLICIES, UNITS, DISTRICTS, BUILDINGS, WONDERS, PROJECTS, TERRAIN, YIELD_KEYS,
} from '../src/data.js';

const SEED = 'TEST-ENGINE-01';
function fresh(seed = SEED, factionId = 'yaochuan', difficulty = 'normal') {
  return G.newGame({ seed, factionId, difficulty });
}
function foundCapital(state) {
  const h = state.humanFactionId;
  const settler = state.units.find((u) => u.factionId === h && u.type === 'settler');
  assert.ok(settler, '缺少人类开拓者');
  const res = G.foundCity(state, settler.id);
  assert.equal(res.ok, true, res.reason);
  return res.city;
}
function advance(state, n = 1) {
  for (let i = 0; i < n && !state.over; i++) G.resolveRound(state);
}
function setMetAndWar(state, a, b) {
  const fa = state.factions[a], fb = state.factions[b];
  fa.relations[b].met = true; fb.relations[a].met = true;
  fa.relations[b].truceUntil = 0; fb.relations[a].truceUntil = 0;
  return G.declareWar(state, a, b);
}
function passableLand(state, tile) {
  const t = tile.terrain;
  return !!tile && !TERRAIN[t].water && t !== 'mountain';
}
function findEnemyCityTile(state, humanCity, minDist = 5) {
  for (const k of state.tileOrder) {
    const t = state.tiles[k];
    if (!passableLand(state, t)) continue;
    if (t.owner || t.resource || t.district) continue;
    if (state.cities.some((c) => hexDistanceCoord(c.q, c.r, t.q, t.r) < minDist)) continue;
    if (state.units.some((u) => u.q === t.q && u.r === t.r)) continue;
    // 建城后它的一圈邻格会被据为己有；测试需要至少一个可站立的相邻陆地地块供近战单位落脚。
    const hasNeighbor = hexesInRange(t.q, t.r, 1).some((c) => {
      if (c.q === t.q && c.r === t.r) return false;
      const nt = state.tiles[key(c.q, c.r)];
      return nt && passableLand(state, nt) && !state.units.some((u) => u.q === nt.q && u.r === nt.r);
    });
    if (!hasNeighbor) continue;
    return t;
  }
  return null;
}

test('城市：产出、食物成长、生产完成、研究完成', () => {
  const s = fresh();
  const city = foundCapital(s);
  const h = s.humanFactionId;
  const f = s.factions[h];
  const y0 = G.getCityYields(s, city).yields;
  for (const k of YIELD_KEYS) assert.ok(Number.isFinite(y0[k]) && y0[k] >= 0);
  const growth0 = G.getCityGrowthInfo(s, city);
  assert.ok(growth0.surplus > 0, '初始首都应有正的盈余食物');
  assert.ok(Number.isFinite(growth0.turns) && growth0.turns >= 1);

  const builderCost = UNITS.builder.cost;
  const r = G.setCityProduction(s, city, 'unit', 'builder');
  assert.equal(r.ok, true, r.reason);
  assert.equal(city.production.kind, 'unit');
  assert.equal(city.production.id, 'builder');
  let completed = false;
  for (let i = 0; i < 40 && !completed; i++) {
    G.resolveRound(s);
    completed = s.units.some((u) => u.factionId === h && u.type === 'builder');
  }
  assert.equal(completed, true, '应能在若干回合内完成工匠');
  assert.ok(city.pop >= 2, '结算应推动人口成长');
  assert.ok(G.getCityYields(s, city).yields.production > 0);
  assert.equal(city.production, null);

  // 研究：把当前项目推到差 1 点，再结算一次必完成并自动选择下一项
  f.techs = [];
  f.techProgress = {};
  f.currentTech = 'writing';
  f.techProgress.writing = TECHS.writing.cost - 1;
  G.resolveRound(s);
  assert.ok(f.techs.includes('writing'), '研究应在结算时完成');
  assert.notEqual(f.currentTech, null, '完成后应自动选择下一项研究');
  // 切换研究保留已积累的进度
  f.techs = [];
  f.techProgress = { farming: 7, writing: 11 };
  f.currentTech = 'farming';
  const cr = G.chooseResearch(s, h, 'tech', 'writing');
  assert.equal(cr.ok, true);
  assert.equal(f.currentTech, 'writing');
  assert.equal(f.techProgress.farming, 7);
  assert.equal(G.chooseResearch(s, h, 'tech', 'currency').ok, false, '未满足前置的科技不能选择');
});

test('生产锁：区域需要科技、图书馆需要学院区；可购买、可交换生产', () => {
  const s = fresh('TEST-PROD-02');
  const city = foundCapital(s);
  const h = s.humanFactionId;
  const f = s.factions[h];
  let choices = G.getProductionChoices(s, city);
  assert.ok(choices.find((c) => c.id === 'campus').status === 'locked');
  assert.ok(choices.find((c) => c.id === 'library').status === 'locked');
  assert.ok(choices.find((c) => c.id === 'builder').status === 'available');
  assert.equal(G.setCityProduction(s, city, 'building', 'library').ok, false);

  f.techs.push('writing');
  choices = G.getProductionChoices(s, city);
  assert.ok(choices.find((c) => c.id === 'campus').status === 'available', '解锁文字后学院区可建造');
  assert.ok(choices.find((c) => c.id === 'library').status === 'unavailable', '图书馆需要本城已建成的学院区');
  // 区域选址
  const spots = G.getDistrictPlacementTiles(s, city, 'campus');
  assert.ok(spots.length > 0, '城市应有能够建造学院区的地块');
  const spot = spots[0].key;
  let r = G.startDistrictProduction(s, city, 'campus', spot);
  assert.equal(r.ok, true, r.reason);
  assert.equal(city.production.kind, 'district');
  assert.equal(city.production.tileKey, spot);
  assert.equal(s.tiles[spot].district.type, 'campus');
  assert.equal(s.tiles[spot].district.complete, false);
  // 差 1 点完成并结算
  city.production.progress = city.production.cost - 1;
  G.resolveRound(s);
  assert.equal(s.tiles[spot].district.complete, true, '结算后学院区应完工');
  assert.equal(G.getCompletedDistrictCount(s, city), 1);
  assert.ok(G.getCityYields(s, city).districts.some((d) => d.type === 'campus'));
  assert.ok(G.getProductionChoices(s, city).find((c) => c.id === 'library').status === 'available', '学院区完工后图书馆解锁');

  // 金币购买建筑
  f.gold = 300;
  const beforeGold = f.gold;
  const buy = G.buyItem(s, city, 'building', 'library');
  assert.equal(buy.ok, true, buy.reason);
  assert.ok(city.buildings.includes('library'));
  assert.equal(f.gold, beforeGold - buy.price);
  // 用金币购买单位：应立刻部署在可站立的位置
  const unitsBefore = s.units.filter((u) => u.factionId === h).length;
  const buyUnit = G.buyItem(s, city, 'unit', 'builder');
  assert.equal(buyUnit.ok, true, buyUnit.reason);
  assert.equal(s.units.filter((u) => u.factionId === h).length, unitsBefore + 1);
  // 购买不可购买的奇观会被拒绝
  assert.equal(G.buyItem(s, city, 'wonder', 'orrery').ok, false);
});

test('地块改良：工匠消耗劳务与移动力，产出按科技提高', () => {
  const s = fresh('TEST-IMP-03');
  const city = foundCapital(s);
  const h = s.humanFactionId;
  let targetKey = null;
  for (const k of city.tiles) {
    const t = s.tiles[k];
    if (!(t.q === city.q && t.r === city.r) && G.improvementAllowed(s, t, 'farm')) { targetKey = k; break; }
  }
  if (!targetKey) {
    // 若首圈没有适合农田的地块，则直接借一块无主平地做确定性的规则测试。
    for (const k of s.tileOrder) {
      const t = s.tiles[k];
      if (t.owner) continue;
      if (G.improvementAllowed(s, t, 'farm')) { targetKey = k; t.owner = h; t.cityId = city.id; city.tiles.push(k); break; }
    }
  }
  assert.ok(targetKey, '需要找到可以修建农田的地块');
  const tile = s.tiles[targetKey];
  const before = G.tileYields(s, tile, h);
  const builder = G.createUnit(s, h, 'builder', tile.q, tile.r);
  const opts = G.getImprovementOptions(s, builder);
  assert.equal(opts.find((o) => o.id === 'farm').ok, true, '所在农田地块应可修建');
  const res = G.improveTile(s, builder.id, 'farm');
  assert.equal(res.ok, true, res.reason);
  assert.equal(tile.improvement, 'farm');
  assert.equal(builder.charges, 2);
  assert.equal(builder.movesLeft, 0);
  const after = G.tileYields(s, tile, h);
  assert.ok(after.food > before.food, '农田应提高食物产出');
  if (s.factions[h].techs.includes('farming')) {
    // 已研究农桑时再 +1 食物
    assert.ok(after.food >= before.food + 2);
  }
  s.factions[h].techs = [];
  s.factions[h].techs.push('farming');
  const afterTech = G.tileYields(s, tile, h);
  assert.equal(afterTech.food, after.food + 1, '农桑应让农田额外 +1 食物');
  // 不能在没有行动力时再次改良
  const opts2 = G.getImprovementOptions(s, builder);
  assert.ok(opts2.every((o) => !o.ok));
});

test('单位：可达范围、移动、近战击杀、远程无反击、休整与驻扎', () => {
  const s = fresh('TEST-WAR-04');
  const city = foundCapital(s);
  const h = s.humanFactionId;
  const warrior = s.units.find((u) => u.factionId === h && u.type === 'warrior');
  assert.ok(warrior);
  assert.equal(warrior.q, city.q);
  // 选择一个相邻的可站立、无单位地块作为敌人位置
  const neighbors = hexesInRange(city.q, city.r, 1).filter((c) => !(c.q === city.q && c.r === city.r));
  const enemyTile = neighbors.map((c) => s.tiles[key(c.q, c.r)]).find((t) => t && passableLand(s, t) && !G.unitsAt(s, key(t.q, t.r)).length);
  assert.ok(enemyTile, '需要一块相邻空陆地');
  const enemy = G.createUnit(s, 'canglan', 'warrior', enemyTile.q, enemyTile.r);
  const ekey = key(enemyTile.q, enemyTile.r);
  setMetAndWar(s, h, 'canglan');
  assert.equal(G.isAtWar(s, h, 'canglan'), true);
  const reach = G.computeReachable(s, warrior);
  assert.ok(reach.attackTargets[ekey], '相邻敌军应在攻击目标中');
  const info = G.getAttackInfo(s, warrior, ekey);
  assert.equal(info.valid, true, info.reason);
  assert.equal(info.targetType, 'unit');
  enemy.hp = 12;
  const beforeKills = s.factions[h].stats.kills || 0;
  const res = G.attack(s, warrior.id, ekey);
  assert.equal(res.ok, true, res.reason);
  assert.equal(res.defenderKilled, true);
  assert.equal(G.getUnit(s, enemy.id), null);
  assert.equal(G.getUnit(s, warrior.id).q, enemyTile.q);
  assert.equal(G.getUnit(s, warrior.id).movesLeft, 0);
  assert.equal(s.factions[h].stats.kills, beforeKills + 1);

  // 远程：在城市中心创建弓手，向 2 格外的敌军射击，不受反击且不前进
  const archer = G.createUnit(s, h, 'archer', city.q, city.r);
  const twoAway = hexesInRange(city.q, city.r, 2).find((c) => hexDistanceCoord(city.q, city.r, c.q, c.r) === 2 && s.tiles[key(c.q, c.r)] && passableLand(s, s.tiles[key(c.q, c.r)]) && !G.unitsAt(s, key(c.q, c.r)).length && !G.getCityAt(s, key(c.q, c.r)));
  assert.ok(twoAway, '应有距城市 2 格的空地');
  const targetTile = s.tiles[key(twoAway.q, twoAway.r)];
  const target = G.createUnit(s, 'canglan', 'warrior', targetTile.q, targetTile.r);
  target.hp = 100;
  const archerHp = archer.hp;
  const ainfo = G.getAttackInfo(s, archer, key(twoAway.q, twoAway.r));
  assert.equal(ainfo.valid, true, ainfo.reason);
  assert.equal(ainfo.ranged, true);
  const ares = G.attack(s, archer.id, key(twoAway.q, twoAway.r));
  assert.equal(ares.ok, true, ares.reason);
  assert.equal(G.getUnit(s, archer.id).q, city.q, '远程攻击后弓手不前进');
  assert.equal(G.getUnit(s, archer.id).hp, archerHp, '远程攻击不会受到反击');
  assert.ok(target.hp < 100 || G.getUnit(s, target.id) === null, '远程攻击应造成伤害');
  // 我方城市可发动城防射击（目标在射程 2 内）
  const targets = G.getCityAttackTargets(s, city);
  assert.ok(targets.includes(key(twoAway.q, twoAway.r)), '2 格内敌军应可作为城防目标');
  const targetHpBefore = target.hp;
  const cres = G.cityRangedAttack(s, city, key(twoAway.q, twoAway.r));
  assert.equal(cres.ok, true, cres.reason);
  assert.equal(city.attackUsed, true);
  assert.ok(G.getUnit(s, target.id) === null || target.hp < targetHpBefore, '城防射击应造成伤害');
  assert.equal(G.cityRangedAttack(s, city, key(twoAway.q, twoAway.r)).ok, false, '同一回合城防只能射击一次');
  // 休整与驻扎
  const w2 = G.createUnit(s, h, 'warrior', city.q, city.r);
  w2.hp = 40;
  assert.equal(G.healUnit(s, w2.id).ok, true);
  assert.equal(w2.hp, 60);
  assert.equal(w2.movesLeft, 0);
  const w3 = G.createUnit(s, h, 'warrior', city.q, city.r);
  assert.equal(G.fortifyUnit(s, w3.id).ok, true);
  assert.equal(w3.fortified, true);
  assert.equal(w3.movesLeft, 0);
  assert.equal(G.fortifyUnit(s, w3.id).ok, false);
});

test('城市占领：近战攻破城防后易主，首都与领土更新', () => {
  const s = fresh('TEST-CAP-05');
  const hcity = foundCapital(s);
  const h = s.humanFactionId;
  const enemyTile = findEnemyCityTile(s, hcity, 5);
  assert.ok(enemyTile, '需要找到可与首都间隔的新城地址');
  const es = G.createUnit(s, 'canglan', 'settler', enemyTile.q, enemyTile.r);
  const ef = G.foundCity(s, es.id);
  assert.equal(ef.ok, true, ef.reason);
  const eCity = ef.city;
  assert.equal(eCity.factionId, 'canglan');
  assert.equal(s.capitalsOriginal.canglan, eCity.id);
  setMetAndWar(s, h, 'canglan');
  // 在敌城旁边放一名人类近战单位
  const nbs = hexesInRange(eCity.q, eCity.r, 1).filter((c) => !(c.q === eCity.q && c.r === eCity.r));
  const spot = nbs.map((c) => s.tiles[key(c.q, c.r)]).find((t) => t && passableLand(s, t) && !G.unitsAt(s, key(t.q, t.r)).length);
  assert.ok(spot, '应在敌城旁找到可站立地块');
  const attacker = G.createUnit(s, h, 'warrior', spot.q, spot.r);
  eCity.hp = 8;
  const res = G.attack(s, attacker.id, key(eCity.q, eCity.r));
  assert.equal(res.ok, true, res.reason);
  assert.equal(res.capturedCity, true);
  assert.equal(eCity.factionId, h);
  assert.equal(s.tiles[key(eCity.q, eCity.r)].owner, h);
  assert.equal(G.getCityAt(s, key(eCity.q, eCity.r)).id, eCity.id);
  assert.equal(G.getUnit(s, attacker.id).q, eCity.q);
  assert.equal(s.factions.canglan.capitalCityId === eCity.id, false, '原首都失守后不能再是首都');
  assert.ok(eCity.hp > 0 && eCity.hp <= G.getCityMaxHp(s, eCity));
});

test('国策：国策位、解锁条件、生产效率加成；灵感触发 40% 进度', () => {
  const s = fresh('TEST-POL-06');
  const city = foundCapital(s);
  const h = s.humanFactionId;
  const f = s.factions[h];
  assert.equal(G.getPolicySlotCount(s, h), 1);
  let r = G.setPolicyActive(s, h, 'conscription', true);
  assert.equal(r.ok, false, '尚未完成部族议事时不能启用征召');
  f.civics.push('tribal');
  assert.equal(G.getPolicySlotCount(s, h), 2);
  assert.equal(G.getUnlockedPolicies(s, h).includes('conscription'), true);
  r = G.setPolicyActive(s, h, 'conscription', true);
  assert.equal(r.ok, true, r.reason);
  assert.deepEqual(f.policies.sort(), ['conscription', 'expansion']);
  assert.equal(G.getProductionMultiplier(s, h, 'unit', 'warrior'), 1.25);
  assert.equal(G.getProductionMultiplier(s, h, 'unit', 'settler'), 1.3);
  assert.equal(G.getProductionMultiplier(s, h, 'building', 'granary'), 1);
  // 取消与至少保留一项
  assert.equal(G.setPolicyActive(s, h, 'expansion', false).ok, true);
  assert.equal(G.setPolicyActive(s, h, 'conscription', false).ok, false, '不能取消最后一项现行国策');
  assert.equal(f.policies.length, 1);
  // 灵感：修建 2 块农田使农桑立即获得 40% 进度
  f.techs = []; f.techProgress = {}; f.boosted = {}; f.currentTech = 'farming';
  let n = 0;
  for (const k of s.tileOrder) {
    const t = s.tiles[k];
    if (t.owner === h && n < 2) { t.improvement = 'farm'; n++; }
    if (n >= 2) break;
  }
  assert.ok(n >= 2, '需要至少两块我方地块来测试灵感');
  G.evaluateBoosts(s, h);
  assert.ok(f.boosted['tech:farming']);
  const expected = Math.floor(TECHS.farming.cost * 0.4 * 100) / 100;
  assert.equal(f.techProgress.farming, expected);
  // 再次评估不会重复发放
  G.evaluateBoosts(s, h);
  assert.equal(f.techProgress.farming, expected);
  void city; void POLICIES;
});

test('外交：接触、赠礼、宣战与议和；关系随行为变化', () => {
  const s = fresh('TEST-DIP-07');
  const h = s.humanFactionId;
  foundCapital(s);
  const hf = s.factions[h];
  assert.equal(s.factions.qiwu.relations[h].met, false);
  assert.equal(G.sendGift(s, h, 'qiwu', 10).ok, false, '未建立联系不能赠礼');
  // 把栖梧的斥候放到人类首都旁 → 自动接触
  const cap = s.cities[0];
  const scout = s.units.find((u) => u.factionId === 'qiwu' && u.type === 'scout');
  if (scout) { scout.q = cap.q + 1; scout.r = cap.r; }
  G.checkContacts(s);
  assert.equal(s.factions.qiwu.relations[h].met, true);
  assert.equal(hf.relations.qiwu.met, true);
  const beforeOpinion = G.getOpinion(s, 'qiwu', h);
  hf.gold = 100;
  const gift = G.sendGift(s, h, 'qiwu', 25);
  assert.equal(gift.ok, true, gift.reason);
  assert.equal(hf.gold, 75);
  const afterOpinion = G.getOpinion(s, 'qiwu', h);
  assert.ok(afterOpinion > beforeOpinion, '赠礼应改善对方态度');
  hf.relations.qiwu.truceUntil = 0;
  const war = G.declareWar(s, h, 'qiwu');
  assert.equal(war.ok, true, war.reason);
  assert.equal(G.isAtWar(s, h, 'qiwu'), true);
  assert.equal(G.isAtWar(s, 'qiwu', h), true);
  // 休战期不能立刻再次宣战（先议和并验证）
  const duration = G.getWarDuration(s, h, 'qiwu');
  assert.ok(duration >= 0);
  // 让时间流逝、削弱栖梧军队，AI 应愿意接受和平
  for (const u of s.units.filter((x) => x.factionId === 'qiwu')) G.removeUnit(s, u.id);
  s.turn = s.turn + 6;
  if (G.aiWouldAcceptPeace(s, 'qiwu', h)) {
    const peace = G.proposePeace(s, h, 'qiwu');
    assert.equal(peace.ok, true, peace.reason);
    assert.equal(G.isAtWar(s, h, 'qiwu'), false);
    assert.equal(hf.relations.qiwu.status, 'peace');
    assert.ok(hf.relations.qiwu.truceUntil > s.turn);
  } else {
    // 如果战力比值条件尚未满足（例如主力仍在），至少验证未接受时不会改变战争状态
    const attempted = G.proposePeace(s, h, 'qiwu');
    assert.equal(attempted.ok, false);
    assert.equal(G.isAtWar(s, h, 'qiwu'), true);
  }
});

test('胜利：星穹方舟工程、统御所有最初首都、纪年结算', () => {
  // 科技胜利
  {
    const s = fresh('TEST-VIC-08');
    const city = foundCapital(s);
    const f = s.factions[s.humanFactionId];
    f.techs.push('star_nav');
    const cost = G.getItemCost(s, s.humanFactionId, 'project', 'star_ark');
    const ch = G.getProductionChoices(s, city).find((c) => c.kind === 'project' && c.id === 'star_ark');
    assert.equal(ch.status, 'available');
    city.production = { kind: 'project', id: 'star_ark', cost, progress: cost - 1 };
    G.resolveRound(s);
    assert.ok(s.over);
    assert.equal(s.over.type, 'science');
    assert.equal(s.over.winnerId, s.humanFactionId);
  }
  // 统御胜利：把所有其他文明的最初首都都划到玩家名下（纯胜利条件判定）
  {
    const s = fresh('TEST-VIC-09');
    const h = s.humanFactionId;
    const city = foundCapital(s);
    s.capitalsOriginal[h] = city.id;
    let id = 900;
    for (const fid of Object.keys(s.factions).filter((id) => id !== h)) {
      const dummy = { id: id++, factionId: h, name: '测试都城', q: 0, r: 0, tiles: [], pop: 1, isCapital: true, buildings: [], wonders: [], production: null, hp: 100, attackUsed: false, foundedTurn: 1, expansionCount: 0, expansionProgress: 0, foodStored: 0, focus: 'balanced', originalOwnerId: fid };
      s.cities.push(dummy);
      s.capitalsOriginal[fid] = dummy.id;
    }
    const v = G.checkVictoryConditions(s);
    assert.ok(v);
    assert.equal(v.type, 'domination');
    assert.equal(v.winnerId, h);
  }
  // 纪年结算：超过最大回合
  {
    const s = fresh('TEST-VIC-10');
    foundCapital(s);
    s.turn = s.maxTurns;
    s.over = null;
    G.resolveRound(s);
    assert.ok(s.over);
    assert.equal(s.over.type, 'score');
    assert.ok(s.over.winnerId);
  }
});

test('存档友好：核心状态是纯 JSON 数据，可往返序列化', () => {
  const s = fresh('TEST-JSON-11');
  const city = foundCapital(s);
  G.setCityProduction(s, city, 'unit', 'builder');
  G.resolveRound(s);
  const str = JSON.stringify(s);
  assert.ok(str.length < 4_000_000);
  const back = JSON.parse(str);
  assert.deepEqual(back.tiles, s.tiles);
  assert.equal(back.cities[0].name, city.name);
  assert.equal(back.turn, s.turn);
  // 反序列化后的状态可继续运行
  G.resolveRound(back);
  assert.ok(back.turn === s.turn + 1);
  void WONDERS; void PROJECTS; void CIVICS; void DISTRICTS; void BUILDINGS;
});

test('第二轮新增文明天赋：云岫学院、绯旗战力、青禾农田、镜潮购价', () => {
  const make = (fid) => {
    const s = fresh('TEST-TRAITS-12', fid);
    const city = foundCapital(s);
    return { s, city, f: s.factions[fid] };
  };
  // 云岫：学院区相邻山脉的加成翻倍（问天之学）
  {
    const y = make('yunxiu');
    y.f.techs.push('writing');
    const spot = G.getDistrictPlacementTiles(y.s, y.city, 'campus')[0];
    assert.ok(spot, '云岫需要一块可建学院区的地块');
    const tile = y.s.tiles[spot.key];
    for (const c of hexesInRange(tile.q, tile.r, 1)) {
      if (c.q === tile.q && c.r === tile.r) continue;
      const nt = y.s.tiles[key(c.q, c.r)];
      if (nt && nt.terrain !== 'mountain' && !(nt.q === y.city.q && nt.r === y.city.r)) {
        nt.terrain = 'mountain'; nt.hills = false; nt.feature = null; nt.improvement = null; nt.resource = null; nt.district = null;
        break;
      }
    }
    const gy = G.previewDistrictYields(y.s, y.city, 'campus', spot.key);
    assert.ok(gy.adjacency.some((a) => a.label.includes('问天')), '学院区应显示云岫的问天加成');
    // 把城市暂时视为普通文明，比较同一地块、同一圈山脉下的学院产出。
    const savedFaction = y.city.factionId;
    y.city.factionId = 'yaochuan';
    const gb = G.previewDistrictYields(y.s, y.city, 'campus', spot.key);
    y.city.factionId = savedFaction;
    assert.ok(gy.yields.science > gb.yields.science, '相邻山脉在云岫学院区应提供更高的科技');
    assert.equal(gy.yields.science - gb.yields.science, gy.adjacency.find((a) => a.label.includes('问天')).amount / 2, '云岫山脉加成应为基础的两倍');
    assert.equal(y.s.factions.yunxiu.isHuman, true);
    assert.equal(G.getCityYields(y.s, y.city).multipliers.science, 1.08);
  }
  // 绯旗：战斗单位攻防 +2；斥候不算战斗单位
  {
    const f = make('feiqi'); const a = make('yaochuan');
    const fw = f.s.units.find((u) => u.factionId === 'feiqi' && u.type === 'warrior');
    const aw = a.s.units.find((u) => u.factionId === 'yaochuan' && u.type === 'warrior');
    assert.equal(G.getUnitAttackStrength(f.s, fw) - G.getUnitAttackStrength(a.s, aw), 2);
    const withTrait = G.getUnitDefenseStrength(f.s, fw);
    f.s.factions.feiqi.id = 'plain_test';
    const withoutTrait = G.getUnitDefenseStrength(f.s, fw);
    f.s.factions.feiqi.id = 'feiqi';
    assert.equal(withTrait - withoutTrait, 2, '赤旗军魂同样应提高防御 2');
    const fs = f.s.units.find((u) => u.factionId === 'feiqi' && u.type === 'scout');
    const as = a.s.units.find((u) => u.factionId === 'yaochuan' && u.type === 'scout');
    assert.equal(G.getUnitAttackStrength(f.s, fs), G.getUnitAttackStrength(a.s, as), '斥候不是战斗单位，不应获得赤旗加成');
  }
  // 青禾：农田额外 +1 食物，文化倍率 +6%
  {
    const q = make('qinghe');
    const tile = Object.values(q.s.tiles).find((t) => !TERRAIN[t.terrain].water && t.terrain !== 'mountain' && !t.district);
    const before = G.tileYields(q.s, tile, 'yaochuan').food;
    tile.feature = null; tile.resource = null; tile.improvement = 'farm';
    const asQinghe = G.tileYields(q.s, tile, 'qinghe').food;
    const asYao = G.tileYields(q.s, tile, 'yaochuan').food;
    assert.equal(asQinghe - asYao, 1, '青禾农田额外 +1 食物');
    assert.ok(before >= 0);
    assert.ok(Math.abs(G.getCityYields(q.s, q.city).multipliers.culture - 1.06) < 1e-9);
    assert.equal(G.getCityYields(q.s, q.city).raw.food >= 1, true, '青禾每座城市还有基础食物加成');
  }
  // 镜潮：购买单位/建筑九折不到（−15%，按 5 金取整），金币倍率 +10%
  {
    const j = make('jingchao');
    const full = G.getPurchaseCost(j.s, 'yaochuan', 'unit', 'builder');
    const cheap = G.getPurchaseCost(j.s, 'jingchao', 'unit', 'builder');
    assert.ok(cheap < full, '镜潮购买单位应更便宜');
    assert.equal(cheap, Math.ceil((G.getItemCost(j.s, 'jingchao', 'unit', 'builder') * 2 * 0.85) / 5) * 5);
    assert.equal(G.getPurchaseCost(j.s, 'jingchao', 'district', 'campus'), G.getPurchaseCost(j.s, 'yaochuan', 'district', 'campus'), '区域不能被金币购买，价格保持 Infinity');
    assert.ok(Math.abs(G.getCityYields(j.s, j.city).multipliers.gold - 1.10) < 1e-9);
  }
});
