import { then } from 'test-fns';

import { asMechKeyOfName, type MechKeyOfName } from './asMechKeyOfName';
import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';
import type { MechRecordLine } from './asMechRecordLines';

const genLine = (input: {
  key: string;
  author: string;
  lineName: string;
}): MechRecordLine => ({
  ...input,
  command: 'bash guard.sh',
  safety: false,
  breach: null,
  cpu: 44,
  wall: 85,
});

const LINES: MechRecordLine[] = [
  genLine({
    key: 'ehmpathy.mechanic.guard.fast',
    author: 'repo=ehmpathy/role=mechanic',
    lineName: 'guard.fast',
  }),
  genLine({
    key: 'ehmpathy.mechanic.forbid-planmode',
    author: 'repo=ehmpathy/role=mechanic',
    lineName: 'forbid-planmode',
  }),
  genLine({
    key: 'bhrain.driver.forbid-planmode',
    author: 'repo=bhrain/role=driver',
    lineName: 'forbid-planmode',
  }),
];
const MARKERS = [
  asMechQuarantineMarkerOfJson({
    key: 'bhrain.driver.onstop',
    text: JSON.stringify({ tool: 'onstop' }),
  }),
];

const TEST_CASES: Array<{
  description: string;
  name: string;
  expect: MechKeyOfName;
}> = [
  {
    description: 'a full key casts to itself',
    name: 'ehmpathy.mechanic.guard.fast',
    expect: { kind: 'found', key: 'ehmpathy.mechanic.guard.fast' },
  },
  {
    description: 'a line name casts to its key',
    name: 'guard.fast',
    expect: { kind: 'found', key: 'ehmpathy.mechanic.guard.fast' },
  },
  {
    description: 'a marker key with no line casts to itself',
    name: 'bhrain.driver.onstop',
    expect: { kind: 'found', key: 'bhrain.driver.onstop' },
  },
  {
    description: 'a marker line name casts to its key',
    name: 'onstop',
    expect: { kind: 'found', key: 'bhrain.driver.onstop' },
  },
  {
    description: 'a line name two roles share is ambiguous, with each full key',
    name: 'forbid-planmode',
    expect: {
      kind: 'ambiguous',
      keys: [
        'ehmpathy.mechanic.forbid-planmode',
        'bhrain.driver.forbid-planmode',
      ],
    },
  },
  {
    description: 'the full key of a shared line name names that one alone',
    name: 'bhrain.driver.forbid-planmode',
    expect: { kind: 'found', key: 'bhrain.driver.forbid-planmode' },
  },
  {
    description: 'a name no line and no marker knows is unknown',
    name: 'guard.fst',
    expect: { kind: 'unknown' },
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
