import { given, then, when } from 'test-fns';

import { asCloneBootDriftReader } from './asCloneBootDriftReader';

const SERIAL_INSPECTED = '7f3e9a02-4c1b-4d2e-9a8f-1b2c3d4e5f60';
const SERIAL_PEER = '0b9d4e17-2a6c-4f3b-8e5d-6c7a8b9c0d1e';

const TEST_CASES = [
  {
    description: 'the inspected clone reads its own readout',
    given: {
      callerSerial: SERIAL_INSPECTED,
      inspectedSerial: SERIAL_INSPECTED,
    },
    expect: { reader: 'self' },
  },
  {
    description:
      'a peer clone reads it, so a bare @self paste would compact the peer',
    given: { callerSerial: SERIAL_PEER, inspectedSerial: SERIAL_INSPECTED },
    expect: { reader: 'other' },
  },
  {
    description: 'a process in no clone (a human shell) reads it',
    given: { callerSerial: null, inspectedSerial: SERIAL_INSPECTED },
    expect: { reader: 'other' },
  },
] as const;

describe('asCloneBootDriftReader', () => {
  given('[case1] each reader of an inspected clone readout', () => {
    when('[t0] the reader is computed from the two serials', () => {
      TEST_CASES.forEach((thisCase) =>
        then(thisCase.description, () => {
          expect(asCloneBootDriftReader(thisCase.given)).toEqual(
            thisCase.expect.reader,
          );
        }),
      );
    });
  });
});
