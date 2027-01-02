import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechQuarantineReadout } from './asMechQuarantineReadout';

describe('asMechQuarantineReadout', () => {
  given('[case1] a marker whose name was too long for a path', () => {
    when('[t0] it is told', () => {
      const lines = asTreeNodeLines({
        nodes: [
          asMechQuarantineReadout({
            seen: { kind: 'unnamed', marker: '/a/tree/.quarantine/x' },
            tree: '/a/tree',
            now: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
          }),
        ],
        indent: '',
      });

      then(
        'it says that it binds, where its marker is, and where the lift is told',
        () => {
          expect(lines.join('\n')).toContain('binds all the same');
          expect(lines.join('\n')).toContain('marker = /a/tree/.quarantine/x');
          expect(lines.join('\n')).toMatchSnapshot();
        },
      );
    });
  });
});
