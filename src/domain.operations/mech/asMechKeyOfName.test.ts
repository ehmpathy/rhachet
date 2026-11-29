import { then } from 'test-fns';

import { asMechKeyOfName } from './asMechKeyOfName';
import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';
import type { MechRecordLine } from './asMechRecordLines';

const LINES: MechRecordLine[] = [
  {
    key: 'ehmpathy.mechanic.guard.fast',
    author: 'repo=ehmpathy/role=mechanic',
    command: 'bash guard.sh',
    lineName: 'guard.fast',
    safety: false,
    breach: null,
    cpu: 44,
    wall: 85,
  },
];
const MARKERS = [
  asMechQuarantineMarkerOfJson({
    key: 'bhrain.driver.onstop',
    text: JSON.stringify({ tool: 'onstop' }),
  }),
];

const TEST_CASES = [
  {
    description: 'a full key casts to itself',
    name: 'ehmpathy.mechanic.guard.fast',
    expect: 'ehmpathy.mechanic.guard.fast',
  },
  {
    description: 'a line name casts to its key',
    name: 'guard.fast',
    expect: 'ehmpathy.mechanic.guard.fast',
  },
  {
    description: 'a marker key with no line casts to itself',
    name: 'bhrain.driver.onstop',
    expect: 'bhrain.driver.onstop',
  },
  {
    description: 'a marker line name casts to its key',
    name: 'onstop',
    expect: 'bhrain.driver.onstop',
  },
  {
    description: 'a name no line and no marker knows casts to null',
    name: 'guard.fst',
    expect: null,
  },
];

describe('asMechKeyOfName', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        asMechKeyOfName({
          name: thisCase.name,
          lines: LINES,
          markers: MARKERS,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});
