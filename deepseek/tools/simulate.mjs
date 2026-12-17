// 无头自动对局：八个派系均由 AI 操作，用来检查规则异常与节奏平衡。
// 用法：node tools/simulate.mjs [--seeds 6] [--verbose] [--difficulty normal]
import { newGame, resolveRound, getCityYields, getFactionYields, computeScore, getScores, getFactionCities } from '../src/game.js';
import { takeAITurn } from '../src/ai.js';
import { FACTION_LIST, FACTIONS, MAX_TURNS } from '../src/data.js';

function parseArgs() {
  const args = process.argv.slice(2);
  let seeds = 4, verbose = false, difficulty = 'normal';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--seeds') seeds = Number(args[++i]);
    else if (args[i] === '--verbose') verbose = true;
    else if (args[i] === '--difficulty') difficulty = args[++i];
  }
  return { seeds, verbose, difficulty };
}

function runGame(seed, difficulty, verbose, humanId = 'yaochuan') {
  const state = newGame({ seed, factionId: humanId, difficulty });
  const holidays = [];
  let round = 0;
  while (!state.over && round < 180) {
    round++;
    for (const fid of FACTION_LIST) {
      if (state.over) break;
      if (state.factions[fid].eliminated) continue;
      takeAITurn(state, fid);
    }
    if (!state.over) resolveRound(state);
    if (verbose && (round % 10 === 0 || state.over)) {
      const scores = getScores(state).map((x) => `${FACTIONS[x.factionId].short}:${x.score}`).join(' ');
      holidays.push(`T${state.turn} ${scores}`);
    }
  }
  const winners = state.over || { type: 'stalled', turn: state.turn, winnerId: null };
  const citiesBy = Object.fromEntries(FACTION_LIST.map((fid) => [fid, getFactionCities(state, fid).length]));
  return {
    seed, rounds: round, turn: state.turn, over: state.over, winners,
    scores: getScores(state), citiesBy,
    techsBy: Object.fromEntries(FACTION_LIST.map((fid) => [fid, state.factions[fid].techs.length])),
    civicsBy: Object.fromEntries(FACTION_LIST.map((fid) => [fid, state.factions[fid].civics.length])),
    wonders: state.wonders,
    log: holidays,
    eventsTail: state.events.slice(-12).map((e) => `${e.turn}:${e.text}`),
  };
}

const { seeds, verbose, difficulty } = parseArgs();
const results = [];
let failed = 0;
for (let i = 0; i < seeds; i++) {
  const seed = `SIM-${String(i + 1).padStart(2, '0')}`;
  try {
    const r = runGame(seed, difficulty, verbose, FACTION_LIST[i % FACTION_LIST.length]);
    results.push(r);
    console.log(`#${seed} -> ${r.over ? `${r.over.type} winner=${r.over.winnerId} turn=${r.over.turn}` : 'STALLED turn=' + r.turn} | cities ${JSON.stringify(r.citiesBy)} | techs ${JSON.stringify(r.techsBy)} | civics ${JSON.stringify(r.civicsBy)} | scores ${r.scores.map((x) => x.factionId + ':' + x.score).join(' ')}`);
    if (r.over && r.over.type === 'elimination') console.log('  (human eliminated)', r.eventsTail.slice(-2));
    if (verbose) for (const l of r.log) console.log('   ', l);
  } catch (e) {
    failed++;
    console.error(`#${seed} FAILED:`, e.stack || e);
  }
}
const finished = results.filter((r) => r.over).length;
console.log(`\n${finished}/${seeds} games finished; ${failed} script failures.`);
if (results.length) {
  const avgTurn = results.reduce((s, r) => s + (r.over?.turn || r.turn), 0) / results.length;
  console.log(`avg end/turn ${avgTurn.toFixed(1)}; wins:`, results.reduce((m, r) => { const t = r.over?.type || 'stalled'; m[t] = (m[t] || 0) + 1; return m; }, {}));
}
process.exitCode = failed ? 1 : 0;
