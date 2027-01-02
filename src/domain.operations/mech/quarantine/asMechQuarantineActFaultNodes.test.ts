import { given, then, when } from 'test-fns';

import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechQuarantineActFaultNodes } from './asMechQuarantineActFaultNodes';

const asText = (
  input: Parameters<typeof asMechQuarantineActFaultNodes>[0],
): string =>
  asTreeNodeLines({
    nodes: asMechQuarantineActFaultNodes(input),
    indent: '   ',
  }).join('\n');

describe('asMechQuarantineActFaultNodes', () => {
  given('[case1] a quarantine that was just set or lifted', () => {
    when('[t0] all went well beside it', () => {
      then('no word of it', () => {
        expect(asText({ faults: [], unheard: [], lost: null })).toEqual('');
      });
    });
    when('[t1] a box, a sock, and the disk each refused', () => {
      then('each is told, with what sees to it', () => {
        const text = asText({
          faults: ['systemd did not stop rhachet-keeper-tide.feed.slice'],
          unheard: [{ trigg: 'sock://tide.events', tree: '/a/peer' }],
          lost: 'ENOSPC: no space left on device, write',
        });
        expect(text).toContain('its next call sees to it');
        expect(text).toContain('systemd did not stop');
        expect(text).toContain('at sock://tide.events of /a/peer');
        expect(text).toContain('rhx init binds it anew');
        expect(text).toContain('not on record, since the disk said ENOSPC');
        expect(text).toMatchSnapshot();
      });
    });
    when('[t2] the disk alone refused', () => {
      then('that is all that is told', () => {
        const text = asText({
          faults: [],
          unheard: [],
          lost: 'EROFS: read-only file system, open',
        });
        expect(text.split('\n')).toHaveLength(1);
        expect(text).toMatchSnapshot();
      });
    });
  });
});
