import { given, then } from 'test-fns';

import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { genSampleMechFileOfRole } from '@src/.test/assets/genSampleMechFileOfRole';
import { genSampleMechLine } from '@src/.test/assets/genSampleMechLine';
import type { MechLine } from '@src/domain.objects/MechLine';

import { asMechLineOfHookDispatchRule } from './asMechLineOfHookDispatchRule';

const AUTHOR = 'repo=ehmpathy/role=mechanic';
const genFiles = (lines: MechLine[]) => [
  genSampleMechFileOfRole({
    repoSlug: 'ehmpathy',
    roleSlug: 'mechanic',
    lines,
  }),
];
const LINE_GUARD = genSampleMechLine({
  name: 'guard',
  run: 'bash hooks/guard.sh',
});

describe('asMechLineOfHookDispatchRule', () => {
  given('[case1] a rule of a role that prices its hook', () => {
    const mechFiles = genFiles([LINE_GUARD]);

    then('a rule whose command runs the line file finds it', () => {
      const found = asMechLineOfHookDispatchRule({
        rule: genSampleHookDispatchRule({
          author: AUTHOR,
          command: 'bash hooks/guard.sh',
        }),
        mechFiles,
      });
      expect(found).toEqual({ line: LINE_GUARD, path: mechFiles[0]!.path });
    });

    then('a rule with a path and an rhx command finds it by its path', () => {
      const found = asMechLineOfHookDispatchRule({
        rule: genSampleHookDispatchRule({
          author: AUTHOR,
          kind: 'shell',
          path: 'hooks/guard.sh',
          command: 'rhx other',
        }),
        mechFiles,
      });
      expect(found?.line).toEqual(LINE_GUARD);
    });

    then('a rule of another file finds none', () => {
      expect(
        asMechLineOfHookDispatchRule({
          rule: genSampleHookDispatchRule({
            author: AUTHOR,
            command: 'bash hooks/sweep.sh',
          }),
          mechFiles,
        }),
      ).toBeNull();
    });

    then('a rule with no file in its command finds none', () => {
      expect(
        asMechLineOfHookDispatchRule({
          rule: genSampleHookDispatchRule({
            author: AUTHOR,
            command: 'echo hi',
          }),
          mechFiles,
        }),
      ).toBeNull();
    });
  });

  given('[case2] an author that is no repo and role pair', () => {
    const mechFiles = genFiles([LINE_GUARD]);
    const AUTHORS = [
      '',
      'mechanic',
      'repo=ehmpathy',
      'repo=ehmpathy/role=mechanic/extra',
      'repo=/role=mechanic',
      'prefix repo=ehmpathy/role=mechanic',
    ];
    AUTHORS.forEach((author) =>
      then(`author "${author}" finds none`, () => {
        expect(
          asMechLineOfHookDispatchRule({
            rule: genSampleHookDispatchRule({
              author,
              command: 'bash hooks/guard.sh',
            }),
            mechFiles,
          }),
        ).toBeNull();
      }),
    );
  });

  given('[case3] lines that bind no rule', () => {
    const TEST_CASES: Array<{ description: string; patch: Partial<MechLine> }> =
      [
        { description: 'a cron line', patch: { kind: 'cron' } },
        { description: 'a daemon line', patch: { kind: 'daemon' } },
        { description: 'a skill line', patch: { kind: 'skill' } },
        { description: 'a part of another line', patch: { parent: 'other' } },
        { description: 'a drop line', patch: { drop: true } },
      ];
    TEST_CASES.forEach((thisCase) =>
      then(`${thisCase.description} finds none`, () => {
        expect(
          asMechLineOfHookDispatchRule({
            rule: genSampleHookDispatchRule({
              author: AUTHOR,
              command: 'bash hooks/guard.sh',
            }),
            mechFiles: genFiles([
              genSampleMechLine({ ...LINE_GUARD, ...thisCase.patch }),
            ]),
          }),
        ).toBeNull();
      }),
    );
  });

  given('[case4] a mod that overrides the package line', () => {
    const lineMod = genSampleMechLine({
      name: 'guard',
      run: 'bash hooks/guard.sh',
      cost: {
        ...LINE_GUARD.cost,
        time: { wall: 25 },
      },
    });
    const mechFiles = [
      ...genFiles([LINE_GUARD]),
      genSampleMechFileOfRole({
        repoSlug: '.mods',
        roleSlug: 'mechanic',
        lines: [lineMod],
      }),
    ];

    then('the mod line and its file are found', () => {
      const found = asMechLineOfHookDispatchRule({
        rule: genSampleHookDispatchRule({
          author: AUTHOR,
          command: 'bash hooks/guard.sh',
        }),
        mechFiles,
      });
      expect(found?.line.cost.time.wall).toEqual(25);
      expect(found?.path).toEqual(mechFiles[1]!.path);
    });
  });

  given('[case5] no mech file for the role', () => {
    then('the rule finds none', () => {
      expect(
        asMechLineOfHookDispatchRule({
          rule: genSampleHookDispatchRule({
            author: AUTHOR,
            command: 'bash hooks/guard.sh',
          }),
          mechFiles: [],
        }),
      ).toBeNull();
    });
  });
});
