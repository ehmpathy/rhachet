// the probe behind mech.verdict.probe.sh: how a child started by spawnSync can say a line to us apart from its
// exit code, its stdout, and its stderr. see the shell file for what it proves and why.
const { spawnSync } = require('node:child_process');
const {
  mkdtempSync,
  openSync,
  closeSync,
  readFileSync,
  rmSync,
} = require('node:fs');
const { join } = require('node:path');

const say = (line) => process.stdout.write(`   │  ├─ ${line}\n`);

// the child ends 2 by itself, and says so on descriptor 3; one it leaves alive has descriptor 3 closed, as the gate's would
const CHILD = `
  sleep 2 3>&- > /dev/null 2>&1 &
  printf 'go\\nended 2\\n' >&3
  exit 2
`;

const dir = mkdtempSync(join(process.argv[2], 'verdict-'));

// by a pipe: the runtime must read a descriptor past 2
const byPipe = spawnSync('bash', ['-c', CHILD], {
  stdio: ['inherit', 'inherit', 'inherit', 'pipe'],
});
say(
  `by a pipe = exit ${byPipe.status}, reads ${JSON.stringify(byPipe.output?.[3]?.toString() ?? null)}`,
);

// by a file: the runtime need only pass a descriptor on
const path = join(dir, 'verdict');
const fd = openSync(path, 'w+', 0o600);
const since = Date.now();
const byFile = spawnSync('bash', ['-c', CHILD], {
  stdio: ['inherit', 'inherit', 'inherit', fd],
});
closeSync(fd);
say(
  `by a file = exit ${byFile.status}, reads ${JSON.stringify(readFileSync(path, 'utf8'))}, after ${Date.now() - since} ms`,
);

// a child ended before it says a word: the file is there, and empty
const fdNone = openSync(join(dir, 'none'), 'w+', 0o600);
const none = spawnSync('bash', ['-c', 'kill -9 $$'], {
  stdio: ['inherit', 'inherit', 'inherit', fdNone],
});
closeSync(fdNone);
say(
  `ended by kill -9 before a word = signal ${none.signal}, reads ${JSON.stringify(readFileSync(join(dir, 'none'), 'utf8'))}`,
);
rmSync(dir, { recursive: true, force: true });
