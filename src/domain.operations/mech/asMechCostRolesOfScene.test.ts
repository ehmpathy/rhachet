import { asIsoTimeStamp } from 'iso-time';
import { given, then } from 'test-fns';

import { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import { asMechCostRolesOfScene } from './asMechCostRolesOfScene';
import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asMechRecordLines } from './asMechRecordLines';
import { asMechRecordText } from './asMechRecordText';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const DIR = '.agent/repo=ehmpathy/role=mechanic/inits/claude.hooks';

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
        '    cost:',
        '      pute:',
        '        cpu: 40',
        '      time:',
        '        wall: 100',
        '  check:',
        '    on: onTool Write',
        `    run: bash ${DIR}/check.sh`,
        '    cost:',
        '      pute:',
        '        cpu: 40',
        '      time:',
        '        wall: 100',
        '  spare:',
        '    on: onTool Edit',
        `    run: bash ${DIR}/spare.sh`,
        'cron:',
        '  sweep:',
        "    timer: '*-*-* 03:00'",
        '    run: bash sweep.sh',
      ].join('\n'),
    }),
  };
})();

/**
 * .what = the compiled record of the two wired hooks, as the dispatcher reads it
 */
const RECORD_LINES = asMechRecordLines({
  recordText: asMechRecordText({
    rules: ['guard.sh', 'check.sh'].map(
      (file) =>
        new HookDispatchRule({
          event: 'PreToolUse',
          matcher: 'Bash',
          timeoutSeconds: 10,
          author: 'repo=ehmpathy/role=mechanic',
          kind: 'shell',
          path: `${DIR}/${file}`,
          frame: '',
          args: [],
          command: `bash ${DIR}/${file}`,
          when: 'before',
        }),
    ),
    mechFiles: [MECHANIC],
  }),
});

/**
 * .what = `count` runs of one line, each at the given cpu and wall
 */
const genEntries = (input: {
  key: string;
  count: number;
  cpu: number;
  wall: number;
}): MechLedgerEntry[] =>
  Array.from(
    { length: input.count },
    () =>
      new MechLedgerEntry({
        mech: input.key,
        at: asIsoTimeStamp('2026-11-29T01:00:00.000Z'),
        event: 'PreToolUse',
        exit: 0,
        cpu: input.cpu,
        wall: input.wall,
        delegated: false,
        struck: false,
        load1: 0,
        cut: null,
      }),
  );

const ENTRIES = [
  ...genEntries({
    key: 'ehmpathy.mechanic.guard',
    count: 20,
    cpu: 90,
    wall: 150,
  }),
  ...genEntries({
    key: 'ehmpathy.mechanic.check',
    count: 20,
    cpu: 5,
    wall: 10,
  }),
];

describe('asMechCostRolesOfScene', () => {
  given('[case1] two wired hooks, one over its line, and one idle hook', () => {
    const roles = asMechCostRolesOfScene({
      mechFiles: [MECHANIC],
      recordLines: RECORD_LINES,
      keysQuarantined: new Set(),
      entries: ENTRIES,
      kind: 'hook',
      minRuns: 20,
    });

    then('the role counts each hook once, and judges the one over', () => {
      expect(roles).toEqual([
        {
          label: 'ehmpathy/mechanic',
          counts: {
            run: 2,
            in: 0,
            quarantined: 0,
            retired: 0,
            external: 0,
            planned: 0,
            idle: 1,
            unwired: 0,
          },
          over: 1,
          measured: 2,
        },
      ]);
    });
  });

  given('[case2] the same scene, with the guard benched', () => {
    const roles = asMechCostRolesOfScene({
      mechFiles: [MECHANIC],
      recordLines: RECORD_LINES,
      keysQuarantined: new Set(['ehmpathy.mechanic.guard']),
      entries: ENTRIES,
      kind: 'hook',
      minRuns: 20,
    });

    then('the guard reads quarantined', () => {
      expect(roles[0]!.counts.quarantined).toEqual(1);
      expect(roles[0]!.counts.run).toEqual(1);
    });
  });

  given('[case3] a floor above the runs seen', () => {
    const roles = asMechCostRolesOfScene({
      mechFiles: [MECHANIC],
      recordLines: RECORD_LINES,
      keysQuarantined: new Set(),
      entries: ENTRIES,
      kind: 'hook',
      minRuns: 30,
    });

    then('a line under the floor is measured, never judged over', () => {
      expect(roles[0]!.over).toEqual(0);
      expect(roles[0]!.measured).toEqual(2);
    });
  });

  given('[case4] the cron kind', () => {
    const roles = asMechCostRolesOfScene({
      mechFiles: [MECHANIC],
      recordLines: RECORD_LINES,
      keysQuarantined: new Set(),
      entries: ENTRIES,
      kind: 'cron',
      minRuns: 20,
    });

    then('only the cron line counts, idle with no status', () => {
      expect(roles).toHaveLength(1);
      expect(roles[0]!.counts.idle).toEqual(1);
      expect(roles[0]!.measured).toEqual(0);
    });
  });

  given('[case5] a kind the role prices no line of', () => {
    then('the role is left out', () => {
      expect(
        asMechCostRolesOfScene({
          mechFiles: [MECHANIC],
          recordLines: RECORD_LINES,
          keysQuarantined: new Set(),
          entries: ENTRIES,
          kind: 'daemon',
          minRuns: 20,
        }),
      ).toEqual([]);
    });
  });
});
