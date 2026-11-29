import { spawnSync } from 'node:child_process';
const candidates = process.env.CYMATYX_PYTHON ? [[process.env.CYMATYX_PYTHON]] :
  process.platform === 'win32' ? [['py','-3.11'], ['py','-3.10'], ['py','-3.12'], ['python']] : [['python3.11'], ['python3.12'], ['python3.10'], ['python3']];
for (const [command, ...args] of candidates) {
  const found = spawnSync(command, [...args, '-c', 'import sys; sys.exit(not ((3,10) <= sys.version_info[:2] <= (3,12)))']);
  if (found.status !== 0) continue;
  process.exit(spawnSync(command, [...args, 'speech/setup.py'], { stdio: 'inherit' }).status ?? 1);
}
console.error('Local speech setup requires Python 3.10, 3.11 or 3.12. You can set CYMATYX_PYTHON to its executable.');
process.exit(1);
