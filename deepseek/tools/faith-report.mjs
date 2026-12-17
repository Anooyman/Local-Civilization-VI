// 单局全 AI 对局中的信仰/宗教可复现报告。
import * as G from '../src/game.js';
import { takeAITurn } from '../src/ai.js';
import { FACTION_LIST, RELIGIONS, CIVICS, BUILDINGS } from '../src/data.js';

const seed = process.argv[2] || 'FAITH-FULL-1';
const state = G.newGame({ seed, factionId: 'qinghe', difficulty: 'normal' });
let guard = 0;
while (!state.over && guard < state.maxTurns + 2) {
  guard++;
  for (const fid of FACTION_LIST) {
    if (state.factions[fid].eliminated) continue;
    takeAITurn(state, fid);
    if (state.over) break;
  }
  if (!state.over) G.resolveRound(state);
}
const founded = Object.entries(state.religions || {}).map(([id, fid]) => `${RELIGIONS[id]?.name || id} ← ${fid}`);
const followers = state.cities.filter((c) => c.religion).length;
console.log(`seed=${seed} turn=${state.turn} over=${state.over?.type || 'none'} winner=${state.over?.winnerId || '-'}`);
console.log(`religions=${JSON.stringify(state.religions || {})}`);
console.log(`founded=${founded.join(' | ')}`);
console.log(`cities_following=${followers}/${state.cities.length}`);
console.log(`faction_religions=${FACTION_LIST.map((f) => `${f}:${state.factions[f].religionId || '-'}`).join(' ')}`);
console.log(`faith=${FACTION_LIST.map((f) => `${f}:${Math.round(state.factions[f].faith || 0)}`).join(' ')}`);
const counts = {};
for (const c of state.cities) for (const id of c.buildings) counts[id] = (counts[id] || 0) + 1;
const faithBuildings = ['shrine', 'temple', 'seminary'];
console.log(`faith_buildings=${faithBuildings.map((id) => `${BUILDINGS[id]?.name || id}:${counts[id] || 0}`).join(' ')}`);
console.log(`civics_unlocked=${JSON.stringify(Object.fromEntries(FACTION_LIST.map((f) => [f, state.factions[f].civics.length])))}`);
void CIVICS;
