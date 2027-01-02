import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  type MechGateAsk,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import type { MechQuarantinePlace } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineDir';
import { asMechQuarantineOrderPath } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineOrderPath';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';

import {
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

const CLONE = '1a2b3c4d-0000-4000-8000-000000000001';
const HOOK = 'hook://brain.onStop';

const OF_HELLO = 'repo=.this/role=any/skill=say.hello';
const OF_ALL = 'repo=all/role=all/skill=all';
const OF_HOOK = 'trigg=hook%3A%2F%2Fbrain.onStop';

type Case = {
  description: string;
  marker: string;
  refused: Partial<MechGateAsk>[];
  letIn: Partial<MechGateAsk>[];
};

const CASES: Case[] = [
  {
    description: 'a skill, on each trigg',
    marker: `${OF_HELLO}/trigg=all/clone=all`,
    refused: [{}, { trigg: HOOK }, { flags: ['--clone', CLONE] }],
    letIn: [{ skill: WAX }],
  },
  {
    description: 'a skill on one trigg',
    marker: `${OF_HELLO}/${OF_HOOK}/clone=all`,
    refused: [{ trigg: HOOK }],
    letIn: [{}, { trigg: 'hook://brain.onTool' }],
  },
  {
    description: 'a skill for one clone',
    marker: `${OF_HELLO}/trigg=call/clone=${CLONE}`,
    refused: [{ flags: ['--clone', CLONE] }],
    letIn: [{}, { flags: ['--clone', 'another'] }],
  },
  {
    description: 'a trigg, whichever skill is on it',
    marker: `${OF_ALL}/${OF_HOOK}/clone=all`,
    refused: [{ trigg: HOOK }, { trigg: HOOK, skill: WAX }],
    letIn: [{}],
  },
  {
    description: 'all there is',
    marker: `${OF_ALL}/trigg=all/clone=all`,
    refused: [{}, { trigg: HOOK, skill: WAX }],
    letIn: [],
  },
];

describe('mech.gate, a quarantine', () => {
  const gate = useBeforeAll(() =>
    genSampleMechGate({ slug: 'gate-marker', files: {} }),
  );
  afterAll(() => gate.teardown());
  const home = genTempDir({ slug: 'gate-marker-home' });
  const placeOf = {
    worktree: () =>
      join(
        gate.repo.gitroot,
        '.agent/.cache/repo=rhachet/skill=mech/quarantine',
      ),
    grove: () => join(home, '.rhachet/quarantine'),

    /** where one waits that the worktree's disk would not take */
    ram: () => join(gate.runtimeOfTree, 'unwritten'),
  };

  given('[case1] a marker', () => {
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] it is of ${thisCase.description}`, () => {
        for (const place of ['worktree', 'grove', 'ram'] as const)
          then(`it binds those alone, in the ${place}`, async () => {
            const marker = join(placeOf[place](), thisCase.marker);
            mkdirSync(dirname(marker), { recursive: true });
            // what is in it is no part of whether it binds
            writeFileSync(`${marker}.json`, '{ "cut sho');
            const ask = (one: Partial<MechGateAsk>) =>
              gate.invoke({
                skill: HELLO,
                does: 'echo ran',
                env: { HOME: home },
                ...one,
              });
            for (const one of thisCase.refused)
              expect(await ask(one)).toMatchObject({
                exit: 2,
                stdout: '',
                verdicts: ['refused quarantined'],
              });
            for (const one of thisCase.letIn)
              expect(await ask(one)).toMatchObject({
                exit: 0,
                stdout: 'ran\n',
                verdicts: ['began', 'ended'],
              });

            // and each one that it turned away is counted beside it
            expect(statSync(`${marker}.refused`).size).toEqual(
              thisCase.refused.length,
            );
            rmSync(placeOf[place](), { recursive: true });
          });
      }),
    );
  });

  given('[case2] each marker that could refuse one call, in each place', () => {
    when(
      '[t0] the one that refused it is taken away, till none is left',
      () => {
        then('the gate goes by the same order as we do', async () => {
          const reaches = [HELLO, null].flatMap((skill) =>
            [HOOK, null].flatMap((trigg) =>
              [CLONE, null].flatMap((clone) => [{ skill, trigg, clone }]),
            ),
          );
          const places: MechQuarantinePlace[] = [
            { kind: 'tree', tree: gate.repo.gitroot },
            { kind: 'grove' },
            { kind: 'unwritten', runtime: gate.runtimeOfTree },
          ];
          const homeWas = process.env.HOME;
          process.env.HOME = home;
          try {
            for (const place of places)
              for (const reach of reaches) {
                const path = asMechQuarantineOrderPath({
                  place,
                  reach,
                  file: 'json',
                });
                mkdirSync(dirname(path), { recursive: true });
                writeFileSync(path, '');
              }
            const expected = getAllMechQuarantineOrdersInReach(
              { skill: HELLO, trigg: HOOK, clone: CLONE },
              { tree: gate.repo.gitroot, runtime: gate.runtimeOfTree },
            ).flatMap((marker) => [marker.path]);
            expect(expected).toHaveLength(24);

            // the one that refuses has its count beside it
            const found: string[] = [];
            for (const _path of expected) {
              await gate.invoke({
                trigg: HOOK,
                flags: ['--clone', CLONE],
                does: 'echo ran',
                env: { HOME: home },
              });
              const refused = expected.filter((path) =>
                existsSync(path.replace(/json$/, 'refused')),
              );
              for (const path of refused) {
                found.push(path);
                rmSync(path);
                rmSync(path.replace(/json$/, 'refused'));
              }
            }
            expect(found).toEqual(expected);
          } finally {
            process.env.HOME = homeWas;
          }
        });
      },
    );
  });

  given('[case3] strikes and a lift, and no marker', () => {
    when('[t0] it is called', () => {
      then('neither refuses', async () => {
        const beside = join(
          placeOf.worktree(),
          `${OF_HELLO}/trigg=all/clone=all`,
        );
        mkdirSync(dirname(beside), { recursive: true });
        writeFileSync(`${beside}.strikes`, '{}\n{}\n');
        writeFileSync(`${beside}.lifted`, '{}\n');
        expect(await gate.invoke({ does: 'exit 0' })).toMatchObject({
          verdicts: ['began', 'ended'],
        });
      });
    });
  });
});
