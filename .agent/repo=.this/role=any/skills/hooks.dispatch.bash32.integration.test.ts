import { MalfunctionError } from 'helpful-errors';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

/**
 * .what = the dispatcher judges each event alike under the host bash and under bash 3.2
 * .why = a seat on macos may run bin/hooks.dispatch.sh with /bin/bash 3.2, and the bash < 5 branch
 *   is read on a linux bash only. a real 3.2 runs in the official `bash:3.2` image, so a case that
 *   the two bashes judge apart turns red here, in the place of a line in a probe that no one reads
 *
 * .note = integration tier: it spawns bash and docker, and writes a temp dir
 */

const REPO = join(__dirname, '..', '..', '..', '..');
const IMAGE = 'bash:3.2';
const US = '\x1f';
const PAYLOAD = JSON.stringify({
  hook_event_name: 'PreToolUse',
  tool_name: 'Bash',
  tool_input: { command: 'pwd' },
});

/** one manifest entry: event, tool, timeout, role, kind, path, two empties, command, one empty */
const asEntry = (input: {
  timeout: number;
  kind: 'foreign' | 'shell';
  path: string;
  command: string;
}) =>
  [
    'PreToolUse',
    'Bash',
    input.timeout,
    'repo=test/role=tester',
    input.kind,
    input.path,
    '',
    '',
    input.command,
    '',
  ].join(US);

const asManifest = (entries: string[]) =>
  ['# rhachet hooks.dispatch manifest v1', ...entries].join('\n') + '\n';

/** one dispatcher run, as the verdict it gave */
type Verdict = { exit: number | null; stdout: string; stderr: string };

const asVerdict = (run: ReturnType<typeof spawnSync>): Verdict => ({
  exit: run.status,
  stdout: run.stdout.toString(),
  stderr: run.stderr.toString(),
});

const runOnHost = (input: { dir: string; manifest: string }): Verdict =>
  asVerdict(
    spawnSync('bash', ['./hooks.dispatch.sh', input.manifest, 'PreToolUse'], {
      cwd: input.dir,
      input: PAYLOAD,
      timeout: 120_000,
    }),
  );

const runOnBash32 = (input: { dir: string; manifest: string }): Verdict =>
  asVerdict(
    spawnSync(
      'docker',
      [
        ...['run', '--rm', '-i', '-v', `${input.dir}:/w`, '-w', '/w', IMAGE],
        ...['bash', './hooks.dispatch.sh', input.manifest, 'PreToolUse'],
      ],
      { input: PAYLOAD, timeout: 120_000 },
    ),
  );

describe('hooks.dispatch under bash 3.2', () => {
  given('[case1] a fixture for each kind of verdict: allow, block, ask, hang', () => {
    const scene = useBeforeAll(async () => {
      // a box that lacks the image pulls it here, since a run that pulls writes its progress on stderr
      const pulled = spawnSync('docker', ['pull', '--quiet', IMAGE], {
        timeout: 120_000,
      });
      if (pulled.status !== 0)
        throw new MalfunctionError('docker could not pull the image', {
          image: IMAGE,
          stderr: pulled.stderr?.toString(),
          hint: 'check that docker runs here: docker info',
        });

      const dir = genTempDir({ slug: 'hooks-dispatch-bash32' });
      mkdirSync(join(dir, 'rules'));
      writeFileSync(
        join(dir, 'rules', 'block.sh'),
        'cat > /dev/null; echo "nope from block.sh" >&2; exit 2\n',
      );
      writeFileSync(
        join(dir, 'rules', 'ask.sh'),
        'cat > /dev/null; echo "{\\"hookSpecificOutput\\":{\\"hookEventName\\":\\"PreToolUse\\",\\"permissionDecision\\":\\"ask\\"}}"\n',
      );
      cpSync(join(REPO, 'bin', 'hooks.dispatch.sh'), join(dir, 'hooks.dispatch.sh'));
      cpSync(join(REPO, 'bin', 'hooks.dispatch'), join(dir, 'hooks.dispatch'), {
        recursive: true,
      });
      const allow = asEntry({ timeout: 5, kind: 'foreign', path: '', command: 'echo allowed' });
      const block = asEntry({
        timeout: 5,
        kind: 'shell',
        path: 'rules/block.sh',
        command: 'bash rules/block.sh',
      });
      const ask = asEntry({
        timeout: 5,
        kind: 'shell',
        path: 'rules/ask.sh',
        command: 'bash rules/ask.sh',
      });
      const hang = asEntry({ timeout: 1, kind: 'foreign', path: '', command: 'sleep 8' });
      writeFileSync(join(dir, 'allow.manifest'), asManifest([allow]));
      writeFileSync(join(dir, 'block.manifest'), asManifest([allow, block]));
      writeFileSync(join(dir, 'ask.manifest'), asManifest([allow, ask]));
      writeFileSync(join(dir, 'hang.manifest'), asManifest([hang]));
      return { dir };
    });

    [
      { name: 'allow', exit: 0 },
      { name: 'block', exit: 2 },
      { name: 'ask', exit: 0 },
      { name: 'hang', exit: 124 },
    ].forEach(({ name, exit }, index) => {
      when(`[t${index}] the ${name} fixture is judged by each bash`, () => {
        const verdicts = useBeforeAll(async () => ({
          host: runOnHost({ dir: scene.dir, manifest: `${name}.manifest` }),
          b32: runOnBash32({ dir: scene.dir, manifest: `${name}.manifest` }),
        }));

        then('the exit, stdout, and stderr are the same on both', () => {
          expect(verdicts.b32).toEqual(verdicts.host);
        });

        then(`both exit ${exit}`, () => {
          expect(verdicts.host.exit).toEqual(exit);
          expect(verdicts.b32.exit).toEqual(exit);
        });

        then('the verdict matches the snapshot', () => {
          const { stdout, stderr } = verdicts.b32;
          expect(
            `exit = ${verdicts.b32.exit}\n--- stdout ---\n${stdout || '(empty)'}\n--- stderr ---\n${stderr || '(empty)'}`
              .split(scene.dir)
              .join('$DIR'),
          ).toMatchSnapshot();
        });
      });
    });
  });
});
