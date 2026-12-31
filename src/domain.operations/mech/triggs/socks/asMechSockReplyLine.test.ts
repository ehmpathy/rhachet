import type { MechSockReply } from '@src/domain.objects/mech/MechSockReply';

import { asMechSockReplyLine } from './asMechSockReplyLine';
import { asMechSockReplyOfLine } from './asMechSockReplyOfLine';

const CASES: { reply: MechSockReply; line: string }[] = [
  { reply: { word: 'heard' }, line: 'heard' },
  {
    reply: { word: 'kept', exid: 'gh:1', skipped: [] },
    line: '{"kept":"gh:1"}',
  },
  {
    reply: { word: 'kept', exid: 'gh:1', skipped: ['say.hello'] },
    line: '{"kept":"gh:1","skipped":["say.hello"]}',
  },
  { reply: { word: 'repeat', exid: 'gh:1' }, line: '{"repeat":"gh:1"}' },
  { reply: { word: 'filtered', exid: 'gh:1' }, line: '{"filtered":"gh:1"}' },
  {
    reply: { word: 'refused', cause: 'no-body', by: [] },
    line: '{"refused":"no-body"}',
  },
  {
    reply: { word: 'refused', cause: 'quarantined', by: ['say.hello'] },
    line: '{"refused":"quarantined","by":["say.hello"]}',
  },
];

describe('asMechSockReplyLine', () => {
  for (const { reply, line } of CASES)
    test(`${line} is said, and read back whole`, () => {
      expect(asMechSockReplyLine({ reply })).toEqual(line);
      expect(asMechSockReplyOfLine({ line })).toEqual(reply);
    });
  for (const line of ['', 'hea', '{"kept":', '{"refused":"tide"}', '{}'])
    test(`"${line}" is no reply of ours`, () => {
      expect(asMechSockReplyOfLine({ line })).toEqual(null);
    });
});
