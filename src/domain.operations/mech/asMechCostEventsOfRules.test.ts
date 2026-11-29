import { given, then } from 'test-fns';

import { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asMechCostEventsOfRules } from './asMechCostEventsOfRules';
import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const DIR = '.agent/repo=ehmpathy/role=mechanic/inits/claude.hooks';
const AUTHOR = 'repo=ehmpathy/role=mechanic';

const MECHANIC: MechFileOfRole = ((): MechFileOfRole => {
  const path = '.agent/repo=ehmpathy/role=mechanic/mech.yml';
  return {
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    path,
    file: asMechFileOfYamlText({
      path,
      text: [
        'hook:',
        '  guard:',
        '    on: onTool Bash',
        `    run: bash ${DIR}/guard.sh`,
        '  forbid-planmode:',
        '    on: onTool Write',
        `    run: bash ${DIR}/forbid-planmode.sh`,
        "    deny: 'writes are forbidden here'",
      ].join('\n'),
    }),
  };
})();

/**
 * .what = one shell rule of the mechanic, on one event and matcher
 */
const genRule = (input: {
  event: string;
  matcher: string;
  file: string;
}): HookDispatchRule =>
  new HookDispatchRule({
    event: input.event,
    matcher: input.matcher,
    timeoutSeconds: 10,
    author: AUTHOR,
    kind: 'shell',
    path: `${DIR}/${input.file}`,
    frame: '',
    args: [],
    command: `bash ${DIR}/${input.file}`,
    when: 'before',
  });

describe('asMechCostEventsOfRules', () => {
  given(
    '[case1] a benched guard on Bash, a deny on Write|Edit, an unpriced `*` rule, and a Stop rule',
    () => {
      const events = asMechCostEventsOfRules({
        rules: [
          genRule({ event: 'PreToolUse', matcher: 'Bash', file: 'guard.sh' }),
          genRule({
            event: 'PreToolUse',
            matcher: 'Write|Edit',
            file: 'forbid-planmode.sh',
          }),
          genRule({ event: 'PreToolUse', matcher: '*', file: 'unpriced.sh' }),
          genRule({ event: 'Stop', matcher: '*', file: 'onstop.sh' }),
        ],
        mechFiles: [MECHANIC],
        keysQuarantined: new Set(['ehmpathy.mechanic.guard']),
      });

      then(
        'each event lists `*` first, then its tools sorted, in manifest order',
        () => {
          expect(events.map((one) => `${one.event} ${one.matcher}`)).toEqual([
            'PreToolUse *',
            'PreToolUse Bash',
            'PreToolUse Edit',
            'PreToolUse Write',
            'Stop *',
          ]);
        },
      );

      then('a tool meets its own rules and every `*` rule', () => {
        expect(events.find((one) => one.matcher === 'Bash')).toEqual({
          event: 'PreToolUse',
          matcher: 'Bash',
          rules: 2,
          live: 1,
          quarantined: 1,
          starts: 1,
        });
      });

      then('a deny rule is live, yet starts no process', () => {
        expect(events.find((one) => one.matcher === 'Write')).toEqual({
          event: 'PreToolUse',
          matcher: 'Write',
          rules: 2,
          live: 2,
          quarantined: 0,
          starts: 1,
        });
      });

      then('`*` counts the `*` rules alone', () => {
        expect(events[0]).toEqual({
          event: 'PreToolUse',
          matcher: '*',
          rules: 1,
          live: 1,
          quarantined: 0,
          starts: 1,
        });
      });
    },
  );

  given('[case2] no rule', () => {
    then('no event', () => {
      expect(
        asMechCostEventsOfRules({
          rules: [],
          mechFiles: [MECHANIC],
          keysQuarantined: new Set(),
        }),
      ).toEqual([]);
    });
  });
});
