// Run the offline rules checks in separate Node.js processes.
const { readdirSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

const suites = readdirSync(__dirname).filter(f => f.endsWith('.cjs') && f !== 'run.cjs').sort();
const failed = [];
for (const file of suites) {
  console.log('\n--- ' + file + ' ---');
  const result = spawnSync(process.execPath, [join(__dirname, file)], {
    cwd: join(__dirname, '..'), stdio: 'inherit'
  });
  if (result.error) console.error(result.error);
  if (result.status !== 0) failed.push(file);
}
console.log('\nPassed ' + (suites.length - failed.length) + '/' + suites.length);
if (failed.length) {
  console.error('Failed: ' + failed.join(', '));
  process.exitCode = 1;
}
