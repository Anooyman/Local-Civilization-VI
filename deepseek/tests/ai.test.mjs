import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import { takeAITurn } from '../src/ai.js';
import { FACTION_LIST, FACTIONS, TERRAIN } from '../src/data.js';
import { key } from '../src/hex.js';

function autoGame(seed, humanOverride = null) {
  const s = G.newGame({ seed, factionId: humanOverride || 'yaochuan', difficulty: 'normal' });
  let rounds = 0;
  while (!s.over && rounds < 180) {
    rounds++;
    for (const fid of FACTION_LIST) {
      if (s.over) break;
      if (s.factions[fid].eliminated) continue;
      takeAITurn(s, fid);
    }
    if (!s.over) G.resolveRound(s);
  }
  return { s, rounds };
}

test('AI：开局立即建都、同一回合不会无故卡死', () => {
  const s = G.newGame({ seed: 'TEST-AI-OPEN', factionId: 'yaochuan', difficulty: 'normal' });
  const aiFactions = FACTION_LIST.filter((fid) => fid !== 'yaochuan');
  for (const fid of aiFactions) {
    takeAITurn(s, fid);
    assert.ok(G.getFactionCities(s, fid).length >= 1, `${fid} 应在第一次行动后拥有城市`);
  }
  assert.equal(s.cities.length, aiFactions.length, '所有 AI 都应已建国');
  G.resolveRound(s);
  assert.equal(s.turn, 2);
  assert.ok(s.cities.length >= aiFactions.length);
});

test('AI 全自动对局：两局均能正常完赛（含政策、建造、研究、单位与胜利）', () => {
  for (const seed of ['TEST-AI-GAME-1', 'TEST-AI-GAME-2']) {
    const { s, rounds } = autoGame(seed, 'yaochuan');
    assert.ok(s.over, `${seed} 应在回合上限内产生胜者`);
    assert.ok(s.turn <= 145, `${seed} 结束回合 ${s.turn} 不应超过 145`);
    assert.ok(['science', 'culture', 'domination', 'score'].includes(s.over.type));
    assert.ok(s.over.winnerId);
    // 基础状态一致性
    for (const c of s.cities) {
      assert.ok(c.hp >= 0 && c.hp <= G.getCityMaxHp(s, c) + 0.001);
      assert.ok(c.factionId && FACTIONS[c.factionId]);
      for (const k of c.tiles) assert.ok(s.tiles[k], '城市地块必须存在');
    }
    for (const u of s.units) {
      assert.ok(s.tiles[key(u.q, u.r)], '单位必须站在地图上');
      assert.ok(u.hp > 0 && u.hp <= u.maxHp);
    }
    // 至少有一些可观察的 AI 发展与互动痕迹
    const anyTech = FACTION_LIST.some((f) => s.factions[f].techs.length >= 3);
    const anyDistrict = Object.values(s.tiles).some((t) => t.district && t.district.complete);
    assert.ok(anyTech, 'AI 应至少研究出若干科技');
    assert.ok(anyDistrict, 'AI 应至少建成区域');
    assert.ok(s.events.length > 10);
    assert.ok(JSON.stringify(s).length < 6_000_000);
    void rounds;
  }
});

test('AI：不同难度设置均可正常生成且产生差异', () => {
  const easy = G.newGame({ seed: 'TEST-AI-DIFF', factionId: 'qiwu', difficulty: 'easy' });
  const hard = G.newGame({ seed: 'TEST-AI-DIFF', factionId: 'qiwu', difficulty: 'hard' });
  assert.equal(easy.difficulty, 'easy');
  assert.equal(hard.difficulty, 'hard');
  const aiEasy = easy.factions.yaochuan, aiHard = hard.factions.yaochuan;
  assert.ok(aiHard.gold > aiEasy.gold, '砺锋难度 AI 应多 30 开局金币');
  assert.ok(hard.units.filter((u) => u.factionId === 'yaochuan' && u.type === 'warrior').length >
    easy.units.filter((u) => u.factionId === 'yaochuan' && u.type === 'warrior').length, '砺锋难度 AI 应多一名卫士');
  // 相同初始局面下，在无城市/产出前，AI 的科技进度由难度决定得较慢或常规——这里仅检查地图确定性相同。
  assert.deepEqual(easy.tiles, hard.tiles);
});

test('世界生成边界：每个起始单位都站在可通行陆地上，且不会叠放同类单位', () => {
  for (const seed of ['TEST-AI-GAME-1', 'TEST-AI-GAME-2', 'TEST-SEED-A', 'TEST-SEED-B']) {
    const s = G.newGame({ seed, factionId: 'shahai', difficulty: 'normal' });
    for (const u of s.units) {
      const t = s.tiles[key(u.q, u.r)];
      assert.ok(t, '单位坐标在地图内');
      assert.ok(!TERRAIN[t.terrain].water && t.terrain !== 'mountain', '单位只能出生在陆地上');
    }
    const seen = new Set();
    for (const u of s.units) {
      const k = key(u.q, u.r) + ':' + (u.type === 'settler' || u.type === 'builder' ? 'civilian' : 'military');
      assert.equal(seen.has(k), false, '同类单位不应出生在同一格');
      seen.add(k);
    }
  }
});
