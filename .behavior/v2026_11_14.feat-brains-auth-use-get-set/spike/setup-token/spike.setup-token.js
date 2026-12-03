#!/usr/bin/env node
/**
 * .what = poc: prove the claude setup-token flow end to end, never print a token
 * .why  = the vision (S9, F31) rests on two premises no one had measured here:
 *         q9  — which usage read accepts a setup token
 *         q10 — what the mint leaves on disk, and whether the token can be captured unseen
 *
 * usage:
 *   node spike.setup-token.js mint              # run `claude setup-token` in an isolated config dir; a human approves in the browser
 *   node spike.setup-token.js probe             # read identity + usage with the captured token
 *   node spike.setup-token.js fingerprint       # print the captured token's fingerprint (sha256, first 12)
 *   cat <token> | node spike.setup-token.js match   # compare a piped token to the captured one, by fingerprint
 *
 * guarantees:
 *   - the token is written only to .temp/spike.setup-token/token (mode 0600, gitignored); never to stdout or stderr
 *   - every printed reply has `sk-ant-*` shapes masked
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO = path.resolve(__dirname, '../../../..');
const HOME = path.join(REPO, '.temp/spike.setup-token');
const CFG = path.join(HOME, 'cfg');
const TOKEN = path.join(HOME, 'token');
const CODE = path.join(HOME, 'code.txt');
const BIN = path.join(REPO, '.temp/claude-cli.probe/node_modules/.bin/claude');
const UA = 'claude-cli/2.1.280 (external, cli)';
const CLIENT_ID = '9d1c250a-e61b-44d9-88ed-5944d1962f5e';

const mask = (text) => String(text).replace(/sk-ant-[A-Za-z0-9_-]+/g, 'sk-ant-***');
const say = (line) => process.stdout.write(mask(line) + '\n');
const fingerprint = (token) => crypto.createHash('sha256').update(token).digest('hex').slice(0, 12);
const asPlain = (text) => String(text).replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

// mint: run setup-token under a pty in an empty config dir
const mint = async () => {
  const pty = require(path.join(REPO, 'node_modules/node-pty'));
  fs.mkdirSync(CFG, { recursive: true, mode: 0o700 });
  fs.chmodSync(HOME, 0o700);
  say(`🔑 mint`);
  say(`   ├─ config dir = ${path.relative(REPO, CFG)} (empty, isolated)`);
  say(`   └─ approve the claude.ai page that opens; if a code is shown instead, put it in ${path.relative(REPO, CODE)}`);

  const env = { ...process.env, CLAUDE_CONFIG_DIR: CFG };
  delete env.CLAUDE_CODE_OAUTH_TOKEN;
  delete env.ANTHROPIC_API_KEY;
  const child = pty.spawn(BIN, ['setup-token'], { name: 'xterm-256color', cols: 400, rows: 50, cwd: HOME, env });

  let screen = '';
  let urlShown = false;
  let codeSent = false;
  const outcome = await new Promise((done) => {
    const poll = setInterval(() => {
      if (codeSent || !/paste code/i.test(asPlain(screen)) || !fs.existsSync(CODE)) return;
      const code = fs.readFileSync(CODE, 'utf8').trim();
      if (!code) return;
      child.write(code + '\r');
      codeSent = true;
      fs.rmSync(CODE);
      say('   ├─ code sent');
    }, 1000);
    const timer = setTimeout(() => done({ kind: 'timeout' }), 10 * 60 * 1000);
    child.onData((data) => {
      screen += data;
      const plain = asPlain(screen);
      const url = plain.match(/https:\/\/claude\.ai\/oauth\/authorize\S+/);
      if (url && !urlShown) {
        urlShown = true;
        say(`   ├─ authorize url (if no browser opened) = ${url[0]}`);
      }
      // only a token followed by a delimiter is whole; a chunk may end mid-token
      const token = plain.match(/sk-ant-oat\d\d-[A-Za-z0-9_-]{40,}(?=[^A-Za-z0-9_-])/);
      if (token) {
        clearTimeout(timer);
        clearInterval(poll);
        done({ kind: 'token', token: token[0] });
      }
    });
    child.onExit(({ exitCode }) => {
      clearTimeout(timer);
      clearInterval(poll);
      done({ kind: 'exit', exitCode });
    });
  });
  try { child.kill(); } catch { /* already exited */ }

  // keep a masked transcript, for the record
  fs.writeFileSync(path.join(HOME, 'mint.screen.masked.txt'), mask(asPlain(screen)), { mode: 0o600 });

  if (outcome.kind !== 'token') {
    say(`   └─ ✋ no token captured (${outcome.kind}${outcome.exitCode !== undefined ? ` ${outcome.exitCode}` : ''}); masked screen at .temp/spike.setup-token/mint.screen.masked.txt`);
    process.exit(2);
  }
  fs.writeFileSync(TOKEN, outcome.token, { mode: 0o600 });
  say(`   ├─ token captured unseen → ${path.relative(REPO, TOKEN)} (0600)`);
  say(`   ├─ shape = ${outcome.token.slice(0, 14)}… · length ${outcome.token.length} · fingerprint ${fingerprint(outcome.token)}`);

  // what the mint left on disk (q10)
  const files = fs.readdirSync(CFG, { recursive: true });
  say(`   ├─ files the mint left in the config dir = ${files.length ? files.join(', ') : '(none)'}`);
  const record = [path.join(CFG, '.claude.json'), path.join(CFG, '.config.json')].find((p) => fs.existsSync(p));
  if (!record) {
    say('   └─ no account record on disk');
    return;
  }
  const json = JSON.parse(fs.readFileSync(record, 'utf8'));
  const account = json.oauthAccount ?? null;
  say(`   ├─ account record = ${path.basename(record)} · top keys = ${Object.keys(json).join(', ')}`);
  say(`   └─ oauthAccount = ${account ? JSON.stringify({ email: account.emailAddress, org: account.organizationUuid, orgName: account.organizationName, keys: Object.keys(account) }) : '(absent)'}`);
};

// probe: identity + usage with the captured token (q9)
const readStdin = async () => {
  let text = '';
  for await (const chunk of process.stdin) text += chunk;
  return text.trim();
};

const probe = async (input) => {
  // a piped token (verb probe.piped) wins; else the captured one
  const token = input?.token ?? fs.readFileSync(TOKEN, 'utf8').trim();
  const oauthHeaders = { Authorization: `Bearer ${token}`, 'anthropic-beta': 'oauth-2025-04-20', 'User-Agent': UA, 'Content-Type': 'application/json' };
  say(`🔭 probe · token fingerprint ${fingerprint(token)}`);

  // a. the usage endpoint
  const usage = await fetch('https://api.anthropic.com/api/oauth/usage?cedar_ember=1&at_wall=1', { headers: oauthHeaders });
  const usageBody = await usage.text();
  say(`   ├─ a. GET /api/oauth/usage → ${usage.status}`);
  say(`   │  └─ ${usageBody.slice(0, 600)}`);
  const usageJson = (() => { try { return JSON.parse(usageBody); } catch { return null; } })();
  if (usageJson) say(`   │  └─ gift = ${JSON.stringify({ cedar_ember: usageJson.cedar_ember ?? '(absent)', juniper_tide: usageJson.juniper_tide ?? '(absent)' })}`);

  // b. the profile endpoint
  const profile = await fetch('https://api.anthropic.com/api/oauth/profile', { headers: oauthHeaders });
  const profileBody = await profile.text();
  say(`   ├─ b. GET /api/oauth/profile → ${profile.status}`);
  say(`   │  └─ ${profileBody.slice(0, 400)}`);

  // c. the usage headers on a minimal inference call
  const messages = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { ...oauthHeaders, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: 'claude-haiku-4-5',
      max_tokens: 1,
      system: "You are Claude Code, Anthropic's official CLI for Claude.",
      messages: [{ role: 'user', content: 'hi' }],
    }),
  });
  const messagesBody = await messages.text();
  say(`   └─ c. POST /v1/messages (haiku, max_tokens 1) → ${messages.status}`);
  const limits = [...messages.headers.entries()].filter(([k]) => /ratelimit|unified|organization|request-id/i.test(k));
  for (const [k, v] of limits) say(`      ├─ ${k} = ${v}`);
  say(`      └─ body = ${messagesBody.slice(0, 300)}`);
};

// match: compare a piped token to the captured one, by fingerprint only
const match = async () => {
  const captured = fs.readFileSync(TOKEN, 'utf8').trim();
  const piped = fs.readFileSync(0, 'utf8').trim();
  say(`🔁 match · captured ${fingerprint(captured)} · piped ${fingerprint(piped)} · ${fingerprint(captured) === fingerprint(piped) ? 'equal' : 'DIFFER'}`);
  if (fingerprint(captured) !== fingerprint(piped)) process.exit(1);
};

// mintDirect: rhachet's own pkce flow — the setup-token request, with `user:profile` added
//   the cli hardcodes setup-token to scope `user:inference` with `expires_in: 31536000`;
//   this asks for both scopes at the same expiry, to learn whether the server grants it
const mintDirect = async () => {
  const http = require('http');
  const { spawn } = require('child_process');
  const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const state = b64url(crypto.randomBytes(32));
  const scope = process.env.SPIKE_SCOPE ?? 'user:inference user:profile';
  fs.mkdirSync(HOME, { recursive: true, mode: 0o700 });

  const server = http.createServer();
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const port = server.address().port;
  const redirectUri = `http://localhost:${port}/callback`;
  const url = new URL('https://claude.ai/oauth/authorize');
  for (const [k, v] of Object.entries({ code: 'true', client_id: CLIENT_ID, response_type: 'code', redirect_uri: redirectUri, scope, code_challenge: challenge, code_challenge_method: 'S256', state }))
    url.searchParams.append(k, v);

  say(`🔑 mint.direct · scope = ${scope} · expires_in = 31536000`);
  say(`   ├─ approve the page that opens; or open it yourself`);
  say(`   ├─ ${url.toString()}`);
  spawn('xdg-open', [url.toString()], { stdio: 'ignore', detached: true }).unref();

  const code = await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('no approval within 10 minutes')), 10 * 60 * 1000);
    server.on('request', (req, res) => {
      const got = new URL(req.url, redirectUri);
      if (got.pathname !== '/callback') { res.writeHead(404).end(); return; }
      res.writeHead(302, { Location: 'https://platform.claude.com/oauth/code/success?app=claude-code' }).end();
      clearTimeout(timer);
      if (got.searchParams.get('state') !== state) return fail(new Error('state mismatch'));
      if (got.searchParams.get('error')) return fail(new Error(`authorize refused: ${got.searchParams.get('error')} ${got.searchParams.get('error_description') ?? ''}`));
      done(got.searchParams.get('code'));
    });
  });
  server.close();

  const reply = await fetch('https://platform.claude.com/v1/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: CLIENT_ID, code_verifier: verifier, state, expires_in: 31536000 }),
  });
  const body = await reply.json().catch(() => ({}));
  say(`   ├─ token exchange → ${reply.status}`);
  if (reply.status !== 200 || !body.access_token) {
    say(`   └─ ✋ ${JSON.stringify(body).slice(0, 400)}`);
    process.exit(2);
  }
  fs.writeFileSync(TOKEN, body.access_token, { mode: 0o600 });
  say(`   ├─ token captured unseen → ${path.relative(REPO, TOKEN)} (0600) · fingerprint ${fingerprint(body.access_token)}`);
  say(`   ├─ granted scope = ${body.scope}`);
  say(`   ├─ expires_in = ${body.expires_in} (${Math.round((body.expires_in ?? 0) / 86400)}d)`);
  say(`   ├─ refresh token returned = ${body.refresh_token ? 'yes (discarded)' : 'no'}`);
  say(`   └─ account = ${JSON.stringify({ email: body.account?.email_address, org: body.organization?.uuid })}`);
};

// cli: run claude code on a piped token, in an empty config dir, so no box login can stand in
const cli = async () => {
  const { spawnSync } = require('child_process');
  const token = fs.readFileSync(0, 'utf8').trim();
  const bare = path.join(HOME, 'cfg.bare');
  fs.rmSync(bare, { recursive: true, force: true });
  fs.mkdirSync(bare, { recursive: true, mode: 0o700 });
  const env = { ...process.env, CLAUDE_CONFIG_DIR: bare, CLAUDE_CODE_OAUTH_TOKEN: token };
  delete env.ANTHROPIC_API_KEY;
  const result = spawnSync(BIN, ['-p', 'reply with exactly OK', '--model', 'haiku'], { env, cwd: HOME, encoding: 'utf8', timeout: 120000 });
  say(`🧠 claude -p in an empty config dir, on the piped token (fingerprint ${fingerprint(token)})`);
  say(`   ├─ exit = ${result.status}`);
  say(`   ├─ stdout = ${(result.stdout ?? '').trim().slice(0, 200)}`);
  say(`   └─ stderr = ${(result.stderr ?? '').trim().slice(0, 300)}`);
  if (result.status !== 0) process.exit(1);
};

// clone: a real rhachet clone (`rhx enroll claude`, haiku, no driver) on a piped token
//   a control run with a garbage token first: it must fail, so a pass on the real token proves
//   the token authenticates the clone, never the box login
const clone = async () => {
  const { spawnSync } = require('child_process');
  const token = await readStdin();
  const enroll = (withToken) => {
    const env = { ...process.env, CLAUDE_CODE_OAUTH_TOKEN: withToken };
    delete env.ANTHROPIC_API_KEY;
    return spawnSync('npx', ['rhx', 'enroll', 'claude', '--roles', '-driver', '-p', 'reply with exactly OK', '--model', 'haiku'], { env, cwd: REPO, encoding: 'utf8', timeout: 180000 });
  };
  say(`😶 clone · rhx enroll claude --roles -driver -p · haiku`);
  const control = enroll('sk-ant-oat01-' + 'x'.repeat(95));
  const cause = asPlain(control.stdout + control.stderr).split('\n').filter((line) => /auth|401|403|invalid|login|token|credential/i.test(line)).slice(0, 3).join(' | ');
  say(`   ├─ control (garbage token) · exit ${control.status} · cause = ${cause.slice(0, 400) || '(no auth line)'}`);
  const real = enroll(token);
  say(`   └─ real token ${fingerprint(token)} · exit ${real.status} · stdout = ${(real.stdout ?? '').trim().slice(-120)}`);
  if (real.status !== 0 || control.status === 0) process.exit(1);
};

const verb = process.argv[2];
const run = { mint, 'mint.direct': mintDirect, probe: () => probe(null), 'probe.piped': async () => probe({ token: await readStdin() }), match, cli, clone, fingerprint: async () => say(fingerprint(fs.readFileSync(TOKEN, 'utf8').trim())) }[verb];
if (!run) {
  process.stderr.write('usage: node spike.setup-token.js mint | probe | fingerprint | match\n');
  process.exit(2);
}
run().catch((error) => {
  process.stderr.write(mask(error.stack ?? error) + '\n');
  process.exit(1);
});
