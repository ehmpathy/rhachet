import { given, then, when } from 'test-fns';

import { MECH_BUDGET_KEYS_LISTED } from '@src/domain.objects/mech/MechBudgetKey';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asMechInvocationOutcomeOfWords } from './asMechInvocationOutcomeOfWords';

const GATE_WORDS = join(process.cwd(), 'src/.test/assets/mech/gateWords.tsv');
const watch = 'watched';
const LOST = { outcome: { watch, how: 'lost' } };

const CASES: {
  description: string;
  given: { verdicts: string[]; exit: number | null };
  expect: ReturnType<typeof asMechInvocationOutcomeOfWords> | typeof LOST;
}[] = [
  {
    description: 'it ended by itself, with an exit that reads like one of ours',
    given: { verdicts: ['began', 'ended'], exit: 201 },
    expect: { outcome: { watch, how: 'ended', exit: 201, loss: null } },
  },
  ...MECH_BUDGET_KEYS_LISTED.flatMap((key) => [
    {
      description: `it broke ${key}`,
      given: { verdicts: ['began', `cancelled ${key}`], exit: 201 },
      expect: { outcome: { watch, how: 'cancelled', cause: key } } as const,
    },
  ]),
  ...(['box-kill', 'interrupted'] as const).flatMap((cause) => [
    {
      description: `it was cut short: ${cause}`,
      given: { verdicts: ['began', `cancelled ${cause}`], exit: 130 },
      expect: { outcome: { watch, how: 'cancelled', cause } } as const,
    },
  ]),
  ...(['self', 'peers'] as const).flatMap((spentBy) => [
    {
      description: `a sum ran out, by ${spentBy}`,
      given: {
        verdicts: ['began', `cancelled role-spent ${spentBy}`],
        exit: 0,
      },
      expect: {
        outcome: { watch, how: 'cancelled', cause: 'role-spent', spentBy },
      } as const,
    },
  ]),
  {
    description: "its hook's time ran out",
    given: { verdicts: ['began', 'timedout'], exit: 124 },
    expect: { outcome: { watch, how: 'timedout' } },
  },
  ...(
    [
      'quarantined',
      'skill-full',
      'role-full',
      'repo-full',
      'keeper-in-fence',
    ] as const
  ).flatMap((cause) => [
    {
      description: `it was refused: ${cause}`,
      given: { verdicts: [`refused ${cause}`], exit: 2 },
      expect: { outcome: { watch, how: 'refused', cause } } as const,
    },
  ]),
  ...(['flags', 'no-node', 'no-runtime-dir', 'no-start'] as const).flatMap(
    (unable) => [
      {
        description: `the gate can't: ${unable}`,
        given: { verdicts: [`unable ${unable}`], exit: 1 },
        expect: { unable },
      },
    ],
  ),
  {
    description: 'the gate never came up',
    given: { verdicts: [], exit: null },
    expect: { unable: 'silent' },
  },
  {
    description: 'a word ahead of `began` that this one does not know',
    given: { verdicts: ['unable by-the-moon'], exit: 1 },
    expect: { unable: 'silent' },
  },
  {
    description: 'a refusal whose cause this one does not know',
    given: { verdicts: ['refused by-the-moon'], exit: 2 },
    expect: { outcome: { watch, how: 'refused', cause: 'unknown' } },
  },
  {
    description: 'the gate died at work',
    given: { verdicts: ['began'], exit: null },
    expect: LOST,
  },
  {
    description: 'the gate died as it was to pass the exit on',
    given: { verdicts: ['began', 'ended'], exit: null },
    expect: LOST,
  },
  {
    description: 'a word past `began` that this one does not know',
    given: { verdicts: ['began', 'cancelled moon.phase'], exit: 0 },
    expect: LOST,
  },
];

// `words.rs` reads this same list
const GATE_WORD_LINES = readFileSync(GATE_WORDS, 'utf8')
  .split('\n')
  .filter((line) => line !== '' && !line.startsWith('# '));

describe('asMechInvocationOutcomeOfWords', () => {
  CASES.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] its words are read', () => {
        then('it is the outcome that they tell', () => {
          expect(asMechInvocationOutcomeOfWords(thisCase.given)).toEqual(
            thisCase.expect,
          );
        });
      });
    }),
  );

  GATE_WORD_LINES.forEach((line, index) => {
    const [at, word = ''] = line.split('\t');
    given(
      `[case${CASES.length + index + 1}] the gate's own word: ${word}`,
      () => {
        when('[t0] it is read', () => {
          then('it is known, and read as itself', () => {
            const verdicts = at === 'last' ? ['began', word] : [word];
            const read = asMechInvocationOutcomeOfWords({ verdicts, exit: 0 });
            expect(asWord(read)).toEqual(word);
          });
        });
      },
    );
  });
});

/** what was read, said as a gate says it */
const asWord = (
  read: ReturnType<typeof asMechInvocationOutcomeOfWords>,
): string => {
  if ('unable' in read) return `unable ${read.unable}`;
  const { outcome } = read;
  return [
    outcome.how,
    ...('cause' in outcome ? [outcome.cause] : []),
    ...('spentBy' in outcome ? [outcome.spentBy] : []),
  ].join(' ');
};
