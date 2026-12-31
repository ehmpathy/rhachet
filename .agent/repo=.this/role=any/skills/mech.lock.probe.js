// the probe behind mech.lock.probe.sh: a file lock taken through flock(1), kept by a child whose
// stdin is a pipe from us. see the shell file for what it proves and why.
const { spawn } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { join } = require('node:path');

/** take the lock, or learn that a peer has it. resolves { taken, ms, free } */
const takeLock = (path) =>
  new Promise((done, fail) => {
    const since = process.hrtime.bigint();
    const child = spawn(
      'flock',
      ['-n', '-E', '75', path, 'sh', '-c', 'echo taken; exec cat >/dev/null'],
      { stdio: ['pipe', 'pipe', 'inherit'] },
    );
    const msSince = () => Number(process.hrtime.bigint() - since) / 1e6;
    child.on('error', fail);
    child.stdout.once('data', () =>
      done({
        taken: true,
        ms: msSince(),
        free: () =>
          new Promise((ended) => {
            child.once('exit', ended);
            child.stdin.end();
          }),
      }),
    );
    child.once('exit', (code) => {
      if (code === 75)
        done({ taken: false, ms: msSince(), free: async () => {} });
    });
  });

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// a keeper, run as a process of its own, that the probe ends by kill -9
if (process.argv[2] === '--keep') {
  takeLock(process.argv[3]).then((lock) => {
    process.stdout.write(lock.taken ? 'kept\n' : 'refused\n');
    setInterval(() => {}, 1000);
  });
} else {
  const main = async () => {
    const dir = mkdtempSync(join(process.argv[2], 'lock-'));
    const path = join(dir, 'one.lock');
    const say = (line) => process.stdout.write(`   ├─ ${line}\n`);

    // the cost of one take, over 30
    const costs = [];
    for (let at = 0; at < 30; at += 1) {
      const lock = await takeLock(path);
      costs.push(lock.ms);
      await lock.free();
    }
    costs.sort((a, b) => a - b);
    say(
      `one take = ${costs[15].toFixed(1)} ms at the median, ${costs[29].toFixed(1)} ms at most`,
    );

    // 40 at once: exactly one may have it
    const crowd = await Promise.all(
      Array.from({ length: 40 }, () => takeLock(path)),
    );
    say(`40 at once = ${crowd.filter((lock) => lock.taken).length} took it`);
    for (const lock of crowd) await lock.free();

    // its keeper ended by kill -9: how soon is it free, with no sweep?
    const keeper = spawn(process.execPath, [__filename, '--keep', path], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise((done) => keeper.stdout.once('data', done));
    const peer = await takeLock(path);
    say(`while a peer keeps it = ${peer.taken ? '🔴 taken twice' : 'refused'}`);
    keeper.kill('SIGKILL');
    const since = Date.now();
    let after = await takeLock(path);
    while (!after.taken && Date.now() - since < 5000) {
      await wait(1);
      after = await takeLock(path);
    }
    say(
      `its keeper ended by kill -9 = ${after.taken ? `free after ${Date.now() - since} ms` : '🔴 still kept after 5 s'}`,
    );
    await after.free();
    rmSync(dir, { recursive: true, force: true });
  };
  main().catch((error) => {
    process.stderr.write(`💥 MalfunctionError: ${error.message}\n`);
    process.exit(1);
  });
}
