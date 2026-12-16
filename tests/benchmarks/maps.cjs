// Run from the repository root. Uses the same planner for Rome and its rivals.
'use strict';
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const assert = require('node:assert/strict');

const read = path => readFileSync(path, 'utf8');
const scripts = [...read('index.html').matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
const cutoff = scripts.indexOf('game/ART.js');
assert(cutoff > 0, 'Cannot locate the boundary between rules and rendering');
const rules = scripts.slice(0, cutoff).map(read).join('\n;\n');

const mode = process.argv[2] === 'standard' ? 1 : 0;
function simulate() {
  console.log('map,seed,turn,route,winner_index');
  for (const type of Object.keys(REALMS)) {
    for (let seed = 1; seed <= 6; seed++) {
      newMap({seed, type, civ:'rome', mode, speed:'quick', size:'small', ai:2, startStyle:'developed'});
      const check = () => assert(valid(JSON.parse(JSON.stringify(G))), type + '/' + seed + ' turn ' + G.turn);
      check();
      for (let n = 0; !G.end && n < MAX; n++) {
        plan(0);
        for (const unit of [...army(0)]) if (!G.end) aiAction(unit);
        tick();
        check();
      }
      assert(G.end, 'No result for ' + type + '/' + seed);
      console.log([type, seed, G.turn, G.end.route, G.end.f].join(','));
    }
  }
}
runInNewContext(rules + '\n;(' + simulate.toString() + ')()', { assert, console, mode });
