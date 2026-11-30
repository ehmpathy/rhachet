/**
 * .what = drive ONE interactive claude turn through a pty, and report the banner line that
 *         names how the session pays, the reply, and whether the api refused the turn
 * .why = the print mode and the interactive mode can reach the model on different
 *        credentials; only a pty turn measures what an enrolled clone does
 *
 * .note = called by claude.auth.credit.probe.sh --mode interactive, which sets HOME and the
 *         one credential in the env. argv: <claude-bin-path> <cwd>
 */
const { join } = require('path');
const { execSync } = require('child_process');

const repoRoot = execSync('git rev-parse --show-toplevel', { encoding: 'utf-8' }).trim();
const pty = require(join(repoRoot, 'node_modules', 'node-pty'));

const [claudeBin, cwd] = process.argv.slice(2);
const PROMPT = 'what is 17 plus 25? reply with only the number';
const ANSWER = /\b42\b/;
const REFUSAL = /credit balance (is )?too low|invalid api key|please run \/login/i;
const READY = /Welcome|Usage[^\r\n]*Billing|manual[^\r\n]*mode[^\r\n]*on|for[^\r\n]*shortcuts/;

// the bytes as a human reads them: each escape becomes one space
const asPlain = (raw) =>
  raw
    .replace(/\u001b\][^\u0007]*\u0007/g, ' ')
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, ' ')
    .replace(/\u001b[()][A-Z0-9]/g, ' ')
    .replace(/[ \t]+/g, ' ');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const main = async () => {
  const term = pty.spawn(claudeBin, ['--model', 'haiku'], {
    name: 'xterm-256color',
    cols: 160,
    rows: 50,
    cwd,
    env: process.env,
  });
  let raw = '';
  let exited = false;
  term.onData((chunk) => {
    raw += chunk;
  });
  term.onExit(() => {
    exited = true;
  });

  // await the tui, and step through a trust or api-key menu if one is drawn
  const deadlineReady = Date.now() + 60000;
  let ready = false;
  while (Date.now() < deadlineReady && !exited) {
    await sleep(1000);
    const plain = asPlain(raw);
    const menuYes = plain.match(/(\d)\.\s*Yes[^\r\n]*(trust|use this API key)/i);
    if (menuYes && !READY.test(raw.slice(-2000))) {
      term.write(menuYes[1]);
      await sleep(300);
      term.write('\r');
      continue;
    }
    if (READY.test(raw)) {
      ready = true;
      break;
    }
  }
  const banner = (asPlain(raw).match(/[^\r\n]*(Billing|Claude (Max|Pro|Team|Enterprise))[^\r\n]*/) ?? [''])[0].trim();
  if (!ready) {
    term.kill();
    return { verdict: 'unready', banner, tail: asPlain(raw).slice(-600) };
  }

  // ask the one turn
  await sleep(1500);
  const sentAt = raw.length;
  term.write(PROMPT);
  await sleep(800);
  term.write('\r');

  // await the reply or the refusal
  const deadlineReply = Date.now() + 90000;
  let verdict = 'silent';
  while (Date.now() < deadlineReply && !exited) {
    await sleep(1000);
    const after = asPlain(raw.slice(sentAt));
    const refusal = after.match(REFUSAL);
    if (refusal) {
      verdict = `refused: ${refusal[0]}`;
      break;
    }
    if (ANSWER.test(after)) {
      verdict = 'answered';
      break;
    }
  }
  const tail = asPlain(raw.slice(sentAt)).slice(-400);
  term.kill();
  return { verdict, banner, tail };
};

main()
  .then((result) => {
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exit(0);
  })
  .catch((error) => {
    process.stderr.write(`💥 MalfunctionError: ${error.message}\n`);
    process.exit(1);
  });
