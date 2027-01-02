import { given, then, when } from 'test-fns';

import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
  genSampleMechTriggsView,
} from '@src/.test/assets/genSampleMechTriggs';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechUnitInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';

import { getOneMechSockWayBack } from './getOneMechSockWayBack';

const SOCK = 'sock://github.events';
const SERIAL = '0b5e55ed-0000-4000-8000-000000000000';
const ROLE = { repo: '.this', role: 'any' };
const DIVER = { repo: 'surfschool', role: 'diver' };

const asUnits = (declared: MechTriggDeclared[]): MechUnitInstalled[] => [
  {
    ...{ kind: 'sock', trigg: SOCK, path: '/bin', links: 'linked' },
    triggs: declared.flatMap((of) => [genSampleMechTriggInstalled({ of })]),
    file: 'rhachet-x.socket',
  },
];

const CASES: {
  description: string;
  declared: MechTriggDeclared[];
  installed?: MechTriggDeclared[];
  clone?: string;
  clones?: { serial: string; roles: (typeof ROLE)[] }[];
  expect: 'ready' | 'to-install' | 'to-declare';
}[] = [
  {
    description: 'no role declares it',
    declared: [],
    expect: 'to-declare',
  },
  {
    description: 'a role that no one here has declares it',
    declared: [genSampleMechTriggDeclared({ role: DIVER })],
    expect: 'to-declare',
  },
  {
    description: 'one is declared, for events of another kind',
    declared: [genSampleMechTriggDeclared({ filter: 'check' })],
    expect: 'to-declare',
  },
  {
    description: 'one is declared, and its socks were left out',
    declared: [genSampleMechTriggDeclared({})],
    expect: 'to-install',
  },
  {
    description: 'one that takes its place is installed',
    declared: [genSampleMechTriggDeclared({})],
    installed: [genSampleMechTriggDeclared({})],
    expect: 'ready',
  },
  {
    description: 'the clone it is for has the role, and the tree has not',
    declared: [genSampleMechTriggDeclared({ role: DIVER })],
    clone: SERIAL,
    clones: [{ serial: SERIAL, roles: [DIVER] }],
    expect: 'to-install',
  },
];

describe('getOneMechSockWayBack', () => {
  given('[case1] an event whose trigg is gone', () => {
    when('[t0] it is asked what an `--again` lacks', () => {
      for (const one of CASES)
        then(`${one.description} · ${one.expect}`, () => {
          const { declared, installed = [], clone = null, clones = [] } = one;
          const event = genSampleMechSockEvent({
            ...{ exid: 'gh:1', trigg8: 'bbbbbbbb', status: 'failed' },
            of: { kind: 'review', clone },
          });
          expect(
            getOneMechSockWayBack(
              { recipient: { trigg: SOCK, clone }, event },
              {
                view: genSampleMechTriggsView({ declared, clones }),
                units: asUnits(installed),
              },
            ),
          ).toEqual({ word: one.expect });
        });
    });
  });
});
