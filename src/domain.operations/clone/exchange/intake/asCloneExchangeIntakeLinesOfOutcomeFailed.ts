import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asCloneExchangeIntakeStderrLinesShown } from './asCloneExchangeIntakeStderrLinesShown';

/**
 * .what = the stderr lines that name one consumer that failed or timed out
 * .why = the stop owes the human the cause and the fix of each consumer that did not absorb; the lines are
 *   a pure render of the outcome, so the stop orchestrates and this names
 */
export const asCloneExchangeIntakeLinesOfOutcomeFailed = (input: {
  outcome: {
    consumer: { slug: string; author: string; timeout: IsoDuration };
    handed: number;
    status: 'absorbed' | 'failed' | 'timeout';
    code: number | null;
    cause: string | null;
    stderr: string;
  };
}): string[] => {
  const { consumer, handed, status, code, cause, stderr } = input.outcome;
  const timeoutSeconds = toMilliseconds(consumer.timeout) / 1000;
  const head =
    status === 'timeout'
      ? `🪝 hooks.dispatch · Stop · intake:${consumer.slug} timed out after ${timeoutSeconds}s`
      : code === null
        ? `🪝 hooks.dispatch · Stop · intake:${consumer.slug} did not run`
        : `🪝 hooks.dispatch · Stop · intake:${consumer.slug} exited ${code}`;
  const linesCause = cause ? [`   ├─ cause = ${cause}`] : [];

  // what the consumer said on its own stderr, so its own diagnosis and class reach the human
  const linesOfStderr = asCloneExchangeIntakeStderrLinesShown({ stderr });
  const linesStderr = linesOfStderr.length
    ? [
        '   ├─ stderr',
        ...linesOfStderr.flatMap((line, index) => [
          `   │  ${index === linesOfStderr.length - 1 ? '└─' : '├─'} ${line}`,
        ]),
      ]
    : [];
  // the operator's way out: look at the records, or skip past one the consumer cannot take
  const linesSee = [
    `   ├─ show = rhx clone intake get --for ${consumer.slug} --output json`,
    `   └─ skip = rhx clone intake set --as absorbed --for ${consumer.slug} --through <id>`,
  ];
  const linesTail =
    status === 'timeout'
      ? [
          '   ├─ next = sent TERM, then KILL, to the consumer and its children; the same records come back at the next stop',
          `   ├─ fix = raise \`timeout\` (now ${timeoutSeconds}s) in Role.build hooks.onIntake, or make the consumer finish within it`,
          ...linesSee,
        ]
      : code === 2
        ? [
            '   ├─ blocks = no; a consumer never blocks a stop',
            '   ├─ fix = move the block into an onStop rule that reads what the consumer wrote',
            ...linesSee,
          ]
        : [
            '   ├─ next = the same records come back at the next stop',
            ...linesSee,
          ];
  return [
    head,
    `   ├─ consumer = ${consumer.author} · ${consumer.slug}`,
    `   ├─ records = ${handed} handed, 0 absorbed`,
    ...linesCause,
    ...linesStderr,
    ...linesTail,
  ];
};
