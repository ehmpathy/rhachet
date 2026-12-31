// the probe behind mech.unit.run.probe.sh, both ends of a sock that systemd serves with one process per sender (Accept=yes).
//   wake <log> <lockdir> <run s>   reads one line, replies at once; the one that gets the lock stays to run a child
//   send <sock> <exid> <again s>   one line, one reply; closed with no reply → it tries again, till <again s> is over
const { spawnSync } = require('node:child_process');
const {
  appendFileSync,
  closeSync,
  mkdirSync,
  readSync,
  rmdirSync,
  writeSync,
} = require('node:fs');
const net = require('node:net');

const [mode, ...args] = process.argv.slice(2);

if (mode === 'wake') {
  const [log, lockdir, runWall] = args;
  const chunk = Buffer.alloc(4096);
  let text = '';
  while (!text.includes('\n')) {
    const size = readSync(0, chunk);
    if (size === 0) break;
    text += chunk.toString('utf8', 0, size);
  }
  appendFileSync(log, `kept ${text.trim()}\n`);
  // the reply goes out on fd 0, which is the sender's; fd 1 and fd 2 are the journal's, and so are the skill's
  writeSync(0, 'kept\n');
  closeSync(0);
  try {
    mkdirSync(lockdir);
  } catch {
    process.exit(0);
  }
  appendFileSync(log, `runner began\n`);
  appendFileSync(`${log}.wake`, `${process.env.INVOCATION_ID}\n`);
  spawnSync('bash', ['-c', `echo skill said on stdout; echo skill said on stderr >&2; sleep ${runWall}`], {
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  rmdirSync(lockdir);
  appendFileSync(log, `runner ended\n`);
}

if (mode === 'send') {
  const [path, exid, againFor] = args;
  const until = Date.now() + Number(againFor) * 1000;
  let tries = 0;
  const attempt = () => {
    tries += 1;
    let reply = '';
    const socket = net.connect(path, () => socket.write(`${exid}\n`));
    socket.on('data', (part) => (reply += part.toString()));
    socket.on('error', () => {});
    socket.on('close', () => {
      if (reply) return console.log(`${reply.trim()} ${tries > 1 ? 'after more than one try' : 'at once'}`);
      if (Date.now() > until) return console.log('no reply');
      return setTimeout(attempt, 50 + Math.random() * 100);
    });
  };
  attempt();
}
