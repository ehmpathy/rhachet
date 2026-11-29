import { ConstraintError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleRoleWithHooks } from '@src/.test/assets/genSampleRoleWithHooks';

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { MECH_RECORD_HEAD } from './asMechRecordText';
import { assertNoMechSilentDropForRepo } from './assertNoMechSilentDropForRepo';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const MECHANIC = 'repo=ehmpathy/role=mechanic';
const FAST = 'bash .agent/repo=.mods/role=mechanic/inits/x.fast.sh';
const PATH = '.agent/repo=.mods/role=mechanic/mech.yml';

/**
 * .what = the mods mech.yml of the mechanic, parsed from its text
 */
const genMods = (text: string): MechFileOfRole[] => [
  {
    repoSlug: '.mods',
    roleSlug: 'mechanic',
    path: PATH,
    file: asMechFileOfYamlText({ path: PATH, text }),
  },
];

/**
 * .what = a prior compiled record that bound the `x.fast` line to a live rule
 */
const RECORD = [
  MECH_RECORD_HEAD,
  `#@source\x1f${PATH}`,
  [MECHANIC, FAST, 'x.fast', '', '', '0', '4', '', PATH].join('\x1f'),
  '',
].join('\n');

/**
 * .what = the mechanic role, with the given onTool hooks
 */
const roleWith = (commands: string[]) =>
  genSampleRoleWithHooks({
    repo: 'ehmpathy',
    slug: 'mechanic',
    onBrain: {
      onTool: Array.from(commands, (command) => ({
        command,
        timeout: 'PT5S',
      })),
    },
  });

/**
 * .what = a repo whose `.claude/` has the prior record, or none
 */
const genRepo = (input: { record: string | null }): string => {
  const repoPath = genTempDir({ slug: 'mech-silent-drop' });
  mkdirSync(join(repoPath, '.claude'), { recursive: true });
  if (input.record !== null)
    writeFileSync(
      join(repoPath, '.claude', 'hooks.dispatch.mech'),
      input.record,
    );
  return repoPath;
};

describe('assertNoMechSilentDropForRepo', () => {
  given(
    '[case1] a prior record binds a line its mech.yml no longer has',
    () => {
      const scene = useBeforeAll(async () => ({
        repoPath: genRepo({ record: RECORD }),
      }));

      when('[t0] the role no longer runs the hook', () => {
        const outcome = useBeforeAll(async () => ({
          error: await getError(() =>
            assertNoMechSilentDropForRepo({
              repoPath: scene.repoPath,
              roles: [roleWith([])],
              mechFiles: genMods('hook: {}'),
            }),
          ),
        }));

        then('it refuses as a constraint', () => {
          expect(outcome.error).toBeInstanceOf(ConstraintError);
          expect(outcome.error.message).toContain(
            'this render would drop a live rule with no account of why',
          );
        });

        then('the refusal names the rule and the fix', () => {
          expect(outcome.error.message).toContain(
            `${MECHANIC} · x.fast · ${FAST}`,
          );
          expect(outcome.error.message).toContain('`drop: true`');
        });
      });

      when('[t1] the role still runs the hook', () => {
        then('it passes', () => {
          expect(() =>
            assertNoMechSilentDropForRepo({
              repoPath: scene.repoPath,
              roles: [roleWith([FAST])],
              mechFiles: genMods('hook: {}'),
            }),
          ).not.toThrow();
        });
      });
    },
  );

  given('[case2] a repo with no prior record', () => {
    const scene = useBeforeAll(async () => ({
      repoPath: genRepo({ record: null }),
    }));

    when('[t0] the render drops the hook', () => {
      then('it passes: naught was live to drop', () => {
        expect(() =>
          assertNoMechSilentDropForRepo({
            repoPath: scene.repoPath,
            roles: [roleWith([])],
            mechFiles: genMods('hook: {}'),
          }),
        ).not.toThrow();
      });
    });
  });
});
