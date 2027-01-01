import type { MechKeeperEngineKept } from '@src/domain.objects/mech/MechKeeperEngine';

import { asMechKeeperOutsideText } from './asMechKeeperOutsideText';

const SKILL = 'skill://repo=.this/role=any/skill=tide.watch';
const keptOf = (name: string): MechKeeperEngineKept => ({
  box: null,
  noun: 'container',
  name,
  cure: `docker rm -f ${name}`,
});

const TEST_CASES = [
  {
    description: 'none outside is told to no one',
    given: { outside: [] },
    expect: { output: null },
  },
  {
    description: 'one is named by its noun, and how to limit it',
    given: { outside: [keptOf('reef')] },
    expect: {
      output: [
        '⚡ tide.watch uses a container outside its box, so no limit binds it',
        '   ├─ container = reef',
        '   └─ to limit it, remove it and start it again',
        '      ├─ docker rm -f reef',
        '      └─ rhx tide.watch',
        '',
      ].join('\n'),
    },
  },
  {
    description: 'two are counted, and each is named',
    given: { outside: [keptOf('reef'), keptOf('tide')] },
    expect: {
      output: [
        '⚡ tide.watch uses 2 containers outside its box, so no limit binds them',
        '   ├─ container = reef',
        '   ├─ container = tide',
        '   └─ to limit them, remove them and start them again',
        '      ├─ docker rm -f reef',
        '      ├─ docker rm -f tide',
        '      └─ rhx tide.watch',
        '',
      ].join('\n'),
    },
  },
  {
    description: 'two of engines that differ are counted as processes',
    given: { outside: [keptOf('reef'), { ...keptOf('tide'), noun: 'vat' }] },
    expect: {
      output: [
        '⚡ tide.watch uses 2 processes outside its box, so no limit binds them',
        '   ├─ container = reef',
        '   ├─ vat = tide',
        '   └─ to limit them, remove them and start them again',
        '      ├─ docker rm -f reef',
        '      ├─ docker rm -f tide',
        '      └─ rhx tide.watch',
        '',
      ].join('\n'),
    },
  },
];

describe('asMechKeeperOutsideText', () => {
  for (const thisCase of TEST_CASES)
    test(thisCase.description, () => {
      expect(
        asMechKeeperOutsideText({ skill: SKILL, ...thisCase.given }),
      ).toEqual(thisCase.expect.output);
    });
});
