import type { CloneExchangeIntakeCursor } from '@src/domain.objects/CloneExchangeIntakeCursor';
import type { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { asCloneExchangeIntakeWordsShown } from './asCloneExchangeIntakeWordsShown';

/**
 * .what = the tree `rhx clone intake get --for <consumer>` prints: the records past one consumer's cursor
 * .why = a read never moves a cursor; it shows what the consumer would be handed next
 */
export const asCloneExchangeIntakeRecordsText = (input: {
  cursor: CloneExchangeIntakeCursor;
  records: CloneExchangeIntakeRecord[];
}): string =>
  [
    `📥 clone intake get --for ${input.cursor.consumer}`,
    `   ├─ cursor = ${input.cursor.through ?? 'none yet'}`,
    `   └─ ${input.records.length} ${input.records.length === 1 ? 'record' : 'records'}`,
    ...(input.records.length
      ? input.records.flatMap((record, at) => [
          `      ${at === input.records.length - 1 ? '└─' : '├─'} ${record.at} · ${asCloneExchangeIntakeWordsShown({ text: record.text })}`,
        ])
      : ['      └─ caught up']),
  ].join('\n');
