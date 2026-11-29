import { MechLine } from '@src/domain.objects/MechLine';

import { asMechCostStatusOfLine } from './asMechCostStatusOfLine';
import { asMechFileOfYamlText } from './asMechFileOfYamlText';

/**
 * .what = a copy of `line` with some fields set
 */
const withLine = (line: MechLine, patch: Partial<MechLine>): MechLine =>
  new MechLine({ ...line, ...patch });

/**
 * .what = one plain hook line and one plain cron line, from a real mech.yml
 */
const [LINE_HOOK, LINE_CRON] = ((): [MechLine, MechLine] => {
  const file = asMechFileOfYamlText({
    path: '.agent/repo=ehmpathy/role=mechanic/mech.yml',
    text: [
      'hook:',
      '  guard:',
      '    on: onTool Bash',
      '    run: bash guard.sh',
      'cron:',
      '  sweep:',
      "    timer: '*-*-* 03:00'",
      '    run: bash sweep.sh',
    ].join('\n'),
  });
  return [
    file.lines.find((line) => line.name === 'guard')!,
    file.lines.find((line) => line.name === 'sweep')!,
  ];
})();

const TEST_CASES: {
  description: string;
  given: { line: MechLine; isWired: boolean; isQuarantined: boolean };
  expect: ReturnType<typeof asMechCostStatusOfLine>;
}[] = [
  {
    description: 'a wired hook runs',
    given: { line: LINE_HOOK, isWired: true, isQuarantined: false },
    expect: 'run',
  },
  {
    description: 'a hook no manifest wires, with no status, is idle',
    given: { line: LINE_HOOK, isWired: false, isQuarantined: false },
    expect: 'idle',
  },
  {
    description: 'a marked hook reads quarantined before its wire',
    given: { line: LINE_HOOK, isWired: true, isQuarantined: true },
    expect: 'quarantined',
  },
  {
    description: 'a marked safety hook stays live, as the dispatcher keeps it',
    given: {
      line: withLine(LINE_HOOK, { safety: true }),
      isWired: true,
      isQuarantined: true,
    },
    expect: 'run',
  },
  {
    description: 'a part reads `in` before its own status',
    given: {
      line: withLine(LINE_HOOK, { parent: 'guard-all', status: 'planned' }),
      isWired: false,
      isQuarantined: false,
    },
    expect: 'in',
  },
  {
    description: 'a drop line is retired',
    given: {
      line: withLine(LINE_HOOK, { drop: true }),
      isWired: false,
      isQuarantined: false,
    },
    expect: 'retired',
  },
  {
    description: '`status: retire` is retired, even where a manifest wires it',
    given: {
      line: withLine(LINE_HOOK, { status: 'retire' }),
      isWired: true,
      isQuarantined: false,
    },
    expect: 'retired',
  },
  {
    description: '`status: planned`, unwired, is planned',
    given: {
      line: withLine(LINE_HOOK, { status: 'planned' }),
      isWired: false,
      isQuarantined: false,
    },
    expect: 'planned',
  },
  {
    description: '`status: external`, unwired, is external',
    given: {
      line: withLine(LINE_HOOK, { status: 'external' }),
      isWired: false,
      isQuarantined: false,
    },
    expect: 'external',
  },
  {
    description: '`status: wired` with no manifest wire is unwired, a defect',
    given: {
      line: withLine(LINE_HOOK, { status: 'wired' }),
      isWired: false,
      isQuarantined: false,
    },
    expect: 'unwired',
  },
  {
    description: 'a cron with a status names it in use: run',
    given: {
      line: withLine(LINE_CRON, { status: 'built' }),
      isWired: false,
      isQuarantined: false,
    },
    expect: 'run',
  },
  {
    description: 'a cron with no status is idle',
    given: { line: LINE_CRON, isWired: false, isQuarantined: false },
    expect: 'idle',
  },
];

describe('asMechCostStatusOfLine', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asMechCostStatusOfLine(thisCase.given)).toEqual(thisCase.expect);
    }),
  );
});
