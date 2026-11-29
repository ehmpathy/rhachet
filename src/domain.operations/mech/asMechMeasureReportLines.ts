import { getOneTreeElbow } from '@src/utils/getOneTreeElbow';

import type {
  MechMeasurePath,
  MechMeasureRun,
} from './asMechMeasureRunOfOutputs';
import { asPercentileOfNumbers } from './asPercentileOfNumbers';
import type { MechMeasurePayload } from './getAllMechMeasurePayloads';

/**
 * .what = one payload of a measure, with each run of the stock twin and of the prefiltered hook
 * .note = the verdict of each side is read from its first run; the later runs measure cost
 */
export interface MechMeasureCase {
  payload: MechMeasurePayload;
  stock: MechMeasureRun[];
  fast: MechMeasureRun[];
}

/**
 * .what = the words of each path the prefiltered hook took, in the readout
 */
const PATH_WORDS: Record<MechMeasurePath, string> = {
  ran: 'the hook ran',
  deny: 'deny text, no process',
  fits: 'its fits skip it',
  matcher: 'the matcher skips it',
  quarantined: 'a marker benches it',
  absent: 'no rule of its event',
};

/**
 * .what = a payload in one short line: its tool and input, else its raw text
 */
const asPayloadWords = (input: { payload: MechMeasurePayload }): string => {
  const words = ((): string => {
    try {
      const parsed = JSON.parse(input.payload.text) as {
        tool_name?: unknown;
        tool_input?: unknown;
      };
      if (typeof parsed.tool_name !== 'string') return input.payload.text;
      return `${parsed.tool_name} ${JSON.stringify(parsed.tool_input ?? {})}`;
    } catch (error) {
      // a payload that is no json reads as its raw text; any other error is real
      if (!(error instanceof SyntaxError)) throw error;
      return input.payload.text;
    }
  })().replace(/\s+/g, ' ');
  return words.length > 96 ? `${words.slice(0, 95)}…` : words;
};

/**
 * .what = the verdict a side gave, with the path the prefiltered hook took where it skipped
 */
const asVerdictWords = (input: { run: MechMeasureRun }): string => {
  if (input.run.path === 'fits' || input.run.path === 'matcher')
    return `skipped (${PATH_WORDS[input.run.path]})`;
  if (input.run.verdict === 'errored')
    return `errored (exit ${input.run.exit})`;
  return input.run.verdict;
};

/**
 * .what = the fix a disagreement names, by which side refused
 */
const asFixOfMismatch = (input: { theCase: MechMeasureCase }): string => {
  const stock = input.theCase.stock[0]!;
  const fast = input.theCase.fast[0]!;
  if (stock.verdict === 'errored' || fast.verdict === 'errored')
    return 'the hook exits neither 0 nor 2 on this payload: fix the hook, then measure again';
  if (stock.verdict === 'blocked' && fast.path === 'fits')
    return 'widen the fits: regex of its mech.yml line so every stock refusal fits it';
  if (fast.path === 'deny')
    return 'the deny text refuses every call its matcher meets: narrow the matcher, or drop deny: from its mech.yml line';
  return 'the hook gave two verdicts on one payload: make it deterministic, then measure again';
};

/**
 * .what = the median of one figure over every run of a list of cases, one side
 */
const asMedianOfRuns = (input: {
  cases: MechMeasureCase[];
  side: 'stock' | 'fast';
  pick: (run: MechMeasureRun) => number;
}): number =>
  asPercentileOfNumbers({
    values: input.cases.flatMap((one) => one[input.side].map(input.pick)),
    percentile: 50,
  }) ?? 0;

/**
 * .what = the `roles mech measure` readout: parity of a priced hook against its stock twin, and
 *   the cost of each, on stdout; one refusal per disagreement, on stderr
 * .why = a fits regex or a deny text cuts a hook's cost only while it keeps the hook's verdict;
 *   this proves both on a corpus of real payloads (vision `roles mech measure`)
 *
 * .note = a payload is `fit` where the prefiltered hook met it (it ran, or its deny text stood
 *   in), else `misfit` (its fits or its matcher skipped it)
 * .note = `stderr` is null where every verdict matches the stock twin
 */
export const asMechMeasureReportLines = (input: {
  invocation: string;
  key: string;
  corpusPath: string;
  runs: number;
  cases: MechMeasureCase[];
}): { stdout: string[]; stderr: string[] | null } => {
  // each payload, by its class and its parity
  const isFit = (one: MechMeasureCase): boolean =>
    one.fast[0]!.path === 'ran' || one.fast[0]!.path === 'deny';
  const fits = input.cases.filter(isFit);
  const misfits = input.cases.filter((one) => !isFit(one));
  const matched = input.cases.filter(
    (one) => one.stock[0]!.verdict === one.fast[0]!.verdict,
  );
  const mismatched = input.cases.filter((one) => !matched.includes(one));

  // the parity line
  const blocked = matched.filter((one) => one.stock[0]!.verdict === 'blocked');
  const sameText = blocked.filter(
    (one) => one.stock[0]!.text === one.fast[0]!.text,
  );
  const allowed = matched.filter((one) => one.stock[0]!.verdict === 'allowed');
  const errored = matched.length - blocked.length - allowed.length;
  const parityWords = [
    `${blocked.length} blocked, ${sameText.length} of them with the same text`,
    `${allowed.length} allowed`,
    ...(errored ? [`${errored} errored`] : []),
  ].join('; ');

  // the cost of each class
  const linesCost = [
    { label: 'fit', cases: fits },
    { label: 'misfit', cases: misfits },
  ]
    .filter((one) => one.cases.length > 0)
    .map((one, index, all) => {
      const figure = (side: 'stock' | 'fast', pick: keyof MechMeasureRun) =>
        asMedianOfRuns({
          cases: one.cases,
          side,
          pick: (run) => Number(run[pick]),
        });
      const notes = [...new Set(one.cases.map((c) => c.fast[0]!.path))]
        .map((path) => PATH_WORDS[path])
        .join(', ');
      return `      ${getOneTreeElbow({ index, length: all.length })} ${one.label} = cpu ${figure('fast', 'cpuMs')} ms · wall ${figure('fast', 'wallMs')} ms (stock ${figure('stock', 'cpuMs')} · ${figure('stock', 'wallMs')}) · ${notes}`;
    });

  const stdout = [
    `🧮 ${input.invocation}`,
    `   ├─ hook = ${input.key}`,
    `   ├─ corpus = ${input.corpusPath}`,
    `   ├─ payloads = ${input.cases.length} (${fits.length} fit, ${misfits.length} misfit)`,
    '   ├─ parity',
    `   │  └─ ${matched.length} of ${input.cases.length} verdicts match the stock twin (${parityWords})`,
    `   └─ cost, median of ${input.runs}, through the dispatcher`,
    ...linesCost,
  ];
  if (mismatched.length === 0) return { stdout, stderr: null };

  // one branch per disagreement, each with the fix it names
  const stderr = [
    `✋ ConstraintError: the prefiltered hook disagrees with its stock twin on ${mismatched.length} of ${input.cases.length} payloads`,
    `   ├─ hook = ${input.key}`,
    ...mismatched.flatMap((one, index) => {
      const elbow = getOneTreeElbow({ index, length: mismatched.length });
      const spine = index === mismatched.length - 1 ? '      ' : '   │  ';
      return [
        `   ${elbow} ${one.payload.name}`,
        `${spine}├─ payload = ${asPayloadWords({ payload: one.payload })}`,
        `${spine}├─ stock = ${asVerdictWords({ run: one.stock[0]! })} · prefiltered = ${asVerdictWords({ run: one.fast[0]! })}`,
        `${spine}└─ fix: ${asFixOfMismatch({ theCase: one })}`,
      ];
    }),
  ];
  return { stdout, stderr };
};
