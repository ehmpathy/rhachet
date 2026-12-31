import { asCloneSerialHuman } from '@src/domain.operations/clone/asCloneSerialHuman';

import { asCloneExchangeIntakeConsumerLagText } from './asCloneExchangeIntakeConsumerLagText';
import { asCloneExchangeIntakeWordsShown } from './asCloneExchangeIntakeWordsShown';
import type { getOneCloneExchangeIntakeSummary } from './getOneCloneExchangeIntakeSummary';

/**
 * .what = the tree `rhx clone intake get` prints for one clone's intake
 * .why = one glance answers what the human said last, and which consumers still owe a read
 */
export const asCloneExchangeIntakeSummaryText = (input: {
  address: string;
  serial: string;
  dir: string;
  summary: ReturnType<typeof getOneCloneExchangeIntakeSummary>;
}): string => {
  const { summary } = input;
  const serialShort = asCloneSerialHuman({ serial: input.serial });

  // an unslugged clone's address is its short serial, so the serial is named once
  const lineClone = input.address.endsWith(serialShort)
    ? `   ├─ clone = ${input.address}`
    : `   ├─ clone = ${input.address} (serial ${serialShort})`;
  const lineRecords = summary.total
    ? `   ├─ records = ${summary.today} today · ${summary.total} across ${summary.days} ${summary.days === 1 ? 'day' : 'days'}`
    : '   ├─ records = none yet';
  return [
    '📥 clone intake',
    lineClone,
    `   ├─ dir = ${input.dir}`,
    lineRecords,
    summary.last
      ? `   ├─ last = ${summary.last.at} · ${asCloneExchangeIntakeWordsShown({ text: summary.last.text })}`
      : '   ├─ last = none yet',
    '   └─ consumers',
    ...(summary.consumers.length
      ? summary.consumers.flatMap((consumer, at) => {
          const branch = at === summary.consumers.length - 1 ? '└─' : '├─';
          const lag = asCloneExchangeIntakeConsumerLagText({ consumer });
          return [
            `      ${branch} ${consumer.author} · ${consumer.slug} · ${lag}`,
          ];
        })
      : ['      └─ none declared']),
  ].join('\n');
};
