import { genTempDir, given, then, useBeforeAll, useThen, when } from 'test-fns';

import {
  setupEnrollFixture,
  setupRichStubBrainPath,
} from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  asSnapshotSafe,
  asSnapshotSafeOfHostLogin,
  invokeRhachetCliBinary,
} from '@/blackbox/.test/infra/invokeRhachetCliBinary';

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the cache boundary literal is spelled here by parts, never whole
 * .why = this file sits in the repo whose own boot is rendered; a whole copy in any brief
 *        would trip the very guard this test proves. a test file is no brief, but the parts
 *        keep a grep for the literal clean
 */
const BOUNDARY_LITERAL = ['__SYSTEM_PROMPT', 'DYNAMIC_BOUNDARY__'].join('_');

/** words of the brief that no boot may have while it quotes the literal */
const WORDS_OF_BRIEF = 'the render splits the prompt at this line';

/** the check at a stop, as the init installs it */
const STOP_CHECK = ['roles', 'cost', '--all', '--when', 'hook.onStop'];

const BRAIN_DIR = '.agent/.actors/actor.via.repo=ambient/brain/.claude';

/** what claude would boot from */
const readBootMd = (dir: string): string =>
  readFileSync(join(dir, BRAIN_DIR, 'boot.md'), 'utf8');

/**
 * .what = proves a role whose brief quotes the cache boundary is left out of the boot, and stops no one
 * .why = the render owns that line; a brief that quotes it, even inside a code fence, would split
 *   the cached prefix at the wrong place, silently. and a clone is what mends such a brief, so an enroll and
 *   an init go on without the role, name it with its fix, and each turn's stop asks for that fix
 */
describe('a role whose brief quotes the boot boundary (acceptance)', () => {
  given('[case1] a repo brief that quotes the boundary literal inside a code fence', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'enroll-bootboundary' });
      const configDir = genTempDir({ slug: 'enroll-bootboundary-cfg' });
      setupEnrollFixture({ dir });
      const stubPath = setupRichStubBrainPath({ dir });

      // an init installs hooks for the brains that the repo declares
      const packagePath = join(dir, 'package.json');
      const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
      writeFileSync(
        packagePath,
        JSON.stringify({
          ...packageJson,
          devDependencies: { 'rhachet-brains-anthropic': '*' },
        }),
      );

      // a repo brief that quotes the literal, fenced, as a doc about the boot would
      const roleDir = join(dir, '.agent', 'repo=.this', 'role=any');
      const briefPath = join(roleDir, 'briefs', 'about-the-boot.md');
      mkdirSync(join(roleDir, 'briefs'), { recursive: true });
      writeFileSync(
        briefPath,
        [
          '# about the boot',
          '',
          `${WORDS_OF_BRIEF}:`,
          '',
          '```',
          BOUNDARY_LITERAL,
          '```',
          '',
        ].join('\n'),
      );
      // say the brief whole: with no boot.yml a repo brief boots as a path-only ref, and its
      //   body never reaches the corpus
      writeFileSync(
        join(roleDir, 'boot.yml'),
        ['always:', '  briefs:', '    say:', '      - briefs/about-the-boot.md', ''].join(
          '\n',
        ),
      );
      return {
        dir,
        briefPath,
        env: { PATH: stubPath, CLAUDE_CONFIG_DIR: configDir },
      };
    });

    const rhx = (args: string[], envMore: Record<string, string> = {}) =>
      invokeRhachetCliBinary({
        args,
        cwd: scene.dir,
        env: { ...scene.env, ...envMore },
        logOnError: false,
        timeoutMs: 60_000,
      });

    when('[t0] a clone is enrolled', () => {
      const run = useThen('it returns', () => rhx(['enroll', 'claude']));

      then('it exits 0, and the clone is up', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).toContain('clone enrolled');
      });

      then('the role is named, with why, and a way out', () => {
        expect(run.stderr).toContain('.this/any is left out of boot.md');
        expect(run.stderr).toContain('the cache boundary literal');
        expect(run.stderr).toContain('name it another way');
        expect(run.stderr).toContain('rhx init --roles -<role>');
      });

      then('its boot has no word of that brief, and no boundary but the one of the render', () => {
        const boot = readBootMd(scene.dir);
        expect(boot).not.toContain(WORDS_OF_BRIEF);
        expect(boot.split(BOUNDARY_LITERAL).length - 1).toBeLessThanOrEqual(1);
      });

      then('its boot tells the clone which role it lacks', () => {
        const boot = readBootMd(scene.dir);
        expect(boot).toContain('<roles.skipped>');
        expect(boot).toContain('- .this/any, since');
      });

      then('what a human reads is as snapped', () => {
        expect(asSnapshotSafeOfHostLogin(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] a clone is enrolled with --output json', () => {
      const run = useThen('it returns', () =>
        rhx(['enroll', 'claude', '--output', 'json']),
      );

      then('it exits 0, and stdout is the handoff alone', () => {
        expect(run.status).toEqual(0);
        const parsed: unknown = JSON.parse(run.stdout);
        expect(parsed).toMatchObject({ outcome: 'baked' });
      });

      then('the role is named on stderr all the same', () => {
        expect(run.stderr).toContain('.this/any is left out of boot.md');
      });
    });

    when('[t2] an init renders the repo brain dir', () => {
      const run = useThen('it returns', () => rhx(['init']));

      then('it exits 0, and names the role, with why, and a way out', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).toContain('.this/any is left out of boot.md');
        expect(run.stderr).toContain('name it another way');
      });

      then('the boot has no word of that brief', () => {
        expect(readBootMd(scene.dir)).not.toContain(WORDS_OF_BRIEF);
      });

      then('what a human reads is as snapped', () => {
        expect(asSnapshotSafe(run.stderr)).toMatchSnapshot();
      });
    });

    when('[t3] turns stop, with the brief as it is', () => {
      const stops = useThen('each stop returns', () => ({
        first: rhx(STOP_CHECK),
        later: rhx(STOP_CHECK, { RHACHET_HOOKS_STOP_HELD: '1' }),
        next: rhx(STOP_CHECK),
      }));

      then('the init installed that check at a stop', () => {
        expect(
          readFileSync(join(scene.dir, BRAIN_DIR, 'hooks.dispatch.manifest'), 'utf8'),
        ).toContain(STOP_CHECK.join(' '));
      });

      then('the first stop is refused, with the role and its fix', () => {
        expect(stops.first.status).toEqual(2);
        expect(stops.first.stderr).toContain('.this/any');
        expect(stops.first.stderr).toContain('name it another way');
        expect(stops.first.stderr).toContain('then run rhx init');
        expect(asSnapshotSafe(stops.first.stderr)).toMatchSnapshot();
      });

      then('a later stop of that turn is not, so no clone loops on it', () => {
        expect(stops.later.status).toEqual(0);
      });

      then('the next turn asks again', () => {
        expect(stops.next.status).toEqual(2);
      });
    });

    when('[t4] the brief names the line another way', () => {
      const cured = useThen('a stop and an init return', () => {
        writeFileSync(scene.briefPath, `# about the boot\n\n${WORDS_OF_BRIEF}\n`);
        const stop = rhx(STOP_CHECK);
        const init = rhx(['init']);
        return { stop, init, boot: readBootMd(scene.dir) };
      });

      then('the very next stop goes by', () => {
        expect(cured.stop.status).toEqual(0);
        expect(cured.stop.stderr).toEqual('');
      });

      then('the init names no role, and the boot has the brief again', () => {
        expect(cured.init.status).toEqual(0);
        expect(cured.init.stderr).not.toContain('left out of boot.md');
        expect(cured.boot).toContain(WORDS_OF_BRIEF);
        expect(cured.boot).not.toContain('<roles.skipped>');
      });
    });
  });

  given('[case2] a repo brief that quotes the literal, booted as a ref only', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'enroll-bootboundary-ref' });
      const configDir = genTempDir({ slug: 'enroll-bootboundary-ref-cfg' });
      setupEnrollFixture({ dir });
      const stubPath = setupRichStubBrainPath({ dir });

      // no boot.yml: the brief boots as a path-only ref, so its body never reaches the corpus
      const briefsDir = join(dir, '.agent', 'repo=.this', 'role=any', 'briefs');
      mkdirSync(briefsDir, { recursive: true });
      writeFileSync(
        join(briefsDir, 'about-the-boot.md'),
        ['# about the boot', '', '```', BOUNDARY_LITERAL, '```', ''].join('\n'),
      );
      return { dir, env: { PATH: stubPath, CLAUDE_CONFIG_DIR: configDir } };
    });

    when('[t0] an init renders the repo brain dir', () => {
      const run = useThen('it returns', () =>
        invokeRhachetCliBinary({
          args: ['init'],
          cwd: scene.dir,
          env: scene.env,
          logOnError: false,
          timeoutMs: 60_000,
        }),
      );

      then('the role is in the boot: only a booted body can split the prefix', () => {
        expect(run.status).toEqual(0);
        expect(run.stderr).not.toContain('left out of boot.md');
        expect(readBootMd(scene.dir)).not.toContain('<roles.skipped>');
      });
    });
  });
});
