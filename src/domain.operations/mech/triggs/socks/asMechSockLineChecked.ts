import { asIsoTimeStamp, type IsoTimeStamp } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockEventRefusedRecord } from '@src/domain.objects/mech/MechSockEventRefusedRecord';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

/**
 * .what = what rhachet itself reads of an event's line. all else in it is for the skill
 */
export interface MechSockLineRead {
  exid: string;
  kind: string | null;
  occurredAt: IsoTimeStamp | null;
}

const SIZE_MOST = asQuantCount({
  quant: MECH_BUILTIN_LIMITS.socks.sockEventSize,
});

/** a moment as iso has it, its zone in it: with none, no one could say which moment it is */
const STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/;

/**
 * .what = an event's line → its own name, its kind, and when it was, or why it is turned away
 * .why = its sender has it still, so whatever we could not keep whole is refused now, and never found out later
 *
 * .note = the first lack that fits. a body may be of any shape, null too, but it has to be there
 */
export const asMechSockLineChecked = (input: {
  line: string;
}):
  | { event: MechSockLineRead; lack: null }
  | {
      event: null;
      lack: Extract<
        MechSockEventRefusedRecord['cause'],
        'too-large' | 'no-exid' | 'no-body' | 'bad-time'
      >;
    } => {
  const { line } = input;
  if (Buffer.byteLength(line, 'utf8') > SIZE_MOST)
    return { event: null, lack: 'too-large' };
  const read = asJsonParsedOrNull({ content: line });
  if (typeof read !== 'object' || read === null)
    return { event: null, lack: 'no-exid' };
  const exid = 'exid' in read ? read.exid : null;
  if (typeof exid !== 'string' || exid === '')
    return { event: null, lack: 'no-exid' };
  if (!('body' in read)) return { event: null, lack: 'no-body' };
  const at = 'occurredAt' in read ? read.occurredAt : null;
  const isStamp =
    typeof at === 'string' && STAMP.test(at) && !Number.isNaN(Date.parse(at));
  if ('occurredAt' in read && !isStamp)
    return { event: null, lack: 'bad-time' };
  const kind = 'kind' in read ? read.kind : null;
  return {
    event: {
      exid,
      kind: typeof kind === 'string' && kind !== '' ? kind : null,
      occurredAt: isStamp ? asIsoTimeStamp(new Date(at)) : null,
    },
    lack: null,
  };
};
