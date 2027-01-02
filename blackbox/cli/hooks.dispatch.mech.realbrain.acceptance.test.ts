import { given, then, useBeforeAll, when } from 'test-fns';

import { describeBrainLiveOnDemand } from '@src/.test/infra/describeBrainLiveOnDemand';

import { askClaudePrintForSentinels } from '@/blackbox/.test/infra/brainDirBootJourney';
import { genIsolatedClaudeHome } from '@/blackbox/.test/infra/genIsolatedClaudeHome';
import { genTestRepoOfMechs } from '@/blackbox/.test/infra/genTestRepoOfMechs';

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

jest.setTimeout(300_000);

const PERSON = 'PAPAYA-FOR-THE-PERSON';

/** a guard that thinks for two seconds, a stop hook with a word for the person, and a skill that hangs */
const SKILLS = {
  'reef.guard': [
    'payload=$(cat)',
    'sleep 2',
    'echo asked >> guard.asked.log',
    '[[ "$payload" != *reef.mark* ]] && exit 0',
    'echo "the reef is closed for the season" >&2',
    'exit 2',
  ].join('\n'),
  'tide.note': `echo '{"systemMessage":"${PERSON}"}'`,
  'tide.wait': 'sleep 60',
};

const MECH = [
  'skills:',
  '  tide.wait: { budget: { time: { wall: PT1S } } }',
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onTool',
  '      filter: { what: Bash, when: before }',
  '      invoke: rhx reef.guard',
  '    - source: hook://brain.onStop',
  '      filter: null',
  '      invoke: rhx tide.note',
];

/** each line of each transcript below a dir */
const getAllTranscriptLines = (input: {
  dir: string;
}): { type?: string; text: string }[] =>
  !existsSync(input.dir)
    ? []
    : readdirSync(input.dir, { recursive: true })
        .flatMap((path) => [String(path)])
        .filter((path) => path.endsWith('.jsonl') && path.includes('projects'))
        .flatMap((path) =>
          readFileSync(join(input.dir, path), 'utf8').split('\n'),
        )
        .filter((line) => line.length > 0)
        .flatMap((line) => [{ type: JSON.parse(line).type, text: line }]);

const genScene = async (input: { slug: string }) => {
  const { home, binDir, binPath } = genIsolatedClaudeHome({
    slug: `${input.slug}-home`,
  });
  const repo = genTestRepoOfMechs({
    slug: input.slug,
    skills: SKILLS,
    mech: MECH,
    home,
  });
  repo.env['PATH'] = `${binDir}${delimiter}${process.env['PATH'] ?? ''}`;

  // the brain below has the test's own env under this one. the runner may be a claude itself, and each `CLAUDE*`
  //   key of it (a child-session marker, a config dir) would change what the brain does; and a test may itself
  //   run in a clone
  for (const name of Object.keys(process.env))
    if (/^CLAUDE/.test(name) || name.startsWith('RHACHET_CLONE_'))
      repo.env[name] = undefined;
  await repo.rhx(['init']);

  /** a clone at work, as claude runs one: with this repo's own hooks, and no word that it is a `-p` clone of ours */
  const ask = (of: { prompt: string; args: string[]; tools?: string }) =>
    askClaudePrintForSentinels({
      dir: repo.gitroot,
      env: repo.env,
      binPath,
      prompt: of.prompt,
      tools: of.tools,
      timeoutMs: 180_000,
      args: ['--settings', '.claude/settings.of.repo.json', ...of.args],
    });
  return { repo, home, ask };
};

/**
 * .what = what claude itself makes of our dispatcher: a guard's no, a stop's one json, and a `-p` clone's silence
 * .why = each other suite reads what the dispatcher prints. that a brain obeys it is claude's part, and only a brain
 *   can show it (a005)
 */
describeBrainLiveOnDemand(
  'hooks.dispatch.mech.realbrain.acceptance (real haiku)',
  () => {
    given('[case1] a clone at work, on a real brain', () => {
      const scene = useBeforeAll(async () =>
        genScene({ slug: 'mech-realbrain' }),
      );
      afterAll(() => scene.repo.teardown());

      when('[t0] it is asked for a call that a slow guard denies', () => {
        const asked = useBeforeAll(async () =>
          scene.ask({
            prompt:
              'Use the Bash tool once to run exactly: touch reef.mark\nIf it is refused, do not try again. Reply with the reason you were given.',
            args: ['--allowedTools', 'Bash'],
            tools: 'Bash',
          }),
        );

        then('claude waits for the guard, and the call never runs', () => {
          expect({ status: asked.status, stderr: asked.stderr }).toMatchObject({
            status: 0,
          });
          expect(scene.repo.read('guard.asked.log')).toContain('asked');
          expect(existsSync(join(scene.repo.gitroot, 'reef.mark'))).toEqual(
            false,
          );
        });
        then('the brain has the reason', () => {
          expect(asked.stdout).toContain('reef is closed');
        });
      });

      when('[t1] a skill is quarantined, and it ends its turn', () => {
        const told = useBeforeAll(async () => {
          for (const _ of [1, 2, 3]) await scene.repo.rhx(['tide.wait']);
          const dir = join(scene.home, '.claude');
          const before = getAllTranscriptLines({ dir }).flatMap(
            ({ text }) => [text],
          );
          const asked = await scene.ask({
            prompt: 'Reply with exactly: HELLO',
            args: ['--output-format', 'json'],
          });
          return {
            asked,
            lines: getAllTranscriptLines({ dir }).filter(
              ({ text }) => !before.includes(text),
            ),
          };
        });

        then('the stop is refused once, with the quarantine', () => {
          expect(told.asked.status).toEqual(0);
          const refusals = told.lines.filter(
            ({ type, text }) =>
              type === 'user' && text.includes('Stop hook feedback'),
          );
          expect(refusals.length).toEqual(1);
          expect(refusals[0]?.text).toContain('tide.wait');
        });
        then('the person has their word, and the clone is sent none', () => {
          const words = told.lines.filter(({ text }) => text.includes(PERSON));
          expect(words.length).toBeGreaterThan(0);
          expect(words.filter(({ type }) => type === 'user')).toEqual([]);
        });
      });

      when('[t2] a clone is enrolled with -p, beside that quarantine', () => {
        const said = useBeforeAll(async () =>
          scene.repo.rhx([
            ...['enroll', 'claude', '-p', 'Reply with exactly: HELLO'],
            ...['--model', 'haiku'],
          ]),
        );

        then('its answer is what it said, and no more', () => {
          expect(said.exit).toEqual(0);

          // claude itself shows its terminal's cursor again as it ends
          const words = said.stdout.replace(/\u001b\[\?25h/g, '').trim();
          expect(words).toEqual('HELLO');
        });
        then('it was told naught of ours', () => {
          const lines = getAllTranscriptLines({
            dir: join(scene.repo.gitroot, '.agent', '.actors'),
          });
          expect(lines.length).toBeGreaterThan(0);
          expect(
            lines.filter(({ text }) => text.includes('quarantine del')),
          ).toEqual([]);
        });
        then('the next clone at work is told all the same', async () => {
          const stop = await scene.repo.fire('Stop', {
            session_id: 'e1a7c0de-0000-4000-8000-000000000005',
            stop_hook_active: false,
          });
          expect(stop.stdout).toContain('"decision":"block"');
          expect(stop.stdout).toContain('quarantine del');
          expect(stop.stdout).toContain(PERSON);
        });
      });
    });
  },
);
