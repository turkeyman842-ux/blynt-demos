// Makes a demo, then runs the starter's own checks on it. Usage: node scripts/verify-demo.mjs <name|all> [--browser]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDemo, demoNames } from './make-demo.mjs';

const run = (cmd, args, cwd) => { const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; const r = spawnSync(cmd, args, { cwd, env, encoding: 'utf8' }); const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' | '); return { ok: r.status === 0, tail }; };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2); const target = argv[0] || 'all'; const browser = argv.includes('--browser');
  const names = target === 'all' ? await demoNames() : [target]; let failed = 0;
  for (const name of names) {
    const { dest } = await makeDemo({ name });
    const steps = [['unit tests', 'node', ['--test']], ['build', 'node', ['scripts/build.mjs']], ['strict check', 'node', ['scripts/check.mjs', '--strict']]];
    if (browser) steps.push(['browser QA audit', 'python3', ['tests/browser/qa.py']], ['smoke test', 'python3', ['tests/browser/smoke.py']]);
    for (const [label, cmd, args] of steps) { const r = run(cmd, args, dest); if (!r.ok) failed++; console.log((r.ok ? 'PASS ' : 'FAIL ') + name + ': ' + label + '  ' + r.tail.slice(0, 140)); }
  }
  console.log(failed ? failed + ' step(s) failed' : 'all steps passed');
  process.exit(failed ? 1 : 0);
}
