import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { asMechCachePath } from '@src/domain.operations/mech/budget/asMechCachePath';

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(60_000);

/** rhachet's own program, as it is built */
const COMPILES = `exec '${join(process.cwd(), 'bin', 'run.bun.rhachet-roles.bc')}' "$@"`;

const WALL_SHORT = [
  'skills: { say.hello: { budget: { time: { wall: PT0.3S } } } }',
];
const WALL_LONG = [
  'skills: { say.hello: { budget: { time: { wall: PT1M } } } }',
];

const useGate = (slug: string, own?: string[]): Gate => {
  const gate = useBeforeAll(async () => {
    const made = await genSampleMechGate({ slug, files: own ? { own } : {} });
    made.setPeer(COMPILES);
    return made;
  });
  afterAll(() => gate.teardown());
  return gate;
};

/** how one that takes a second ends */
const verdictOf = async (gate: Gate): Promise<string | undefined> =>
  (await gate.invoke({ does: 'sleep 1' })).verdicts.at(-1);

const compilesOf = (gate: Gate): number =>
  gate.getAsked().filter((line) => line === 'mech compile').length;

describe('mech.gate, a source of the budgets that changed', () => {
  given('[case1] a repo with no budget at all', () => {
    const gate = useGate('sources');

    when('[t0] naught of it changed', () => {
      then('no one is asked to compile', async () => {
        expect(await verdictOf(gate)).toEqual('ended');
        expect(compilesOf(gate)).toEqual(0);
      });
    });
    when('[t1] a role file is added', () => {
      then('it binds the very next call, and is read once', async () => {
        gate.repo.put('own', WALL_SHORT);
        expect(await verdictOf(gate)).toEqual('cancelled time.wall');
        expect(await verdictOf(gate)).toEqual('cancelled time.wall');
        expect(compilesOf(gate)).toEqual(1);
      });
    });
    when('[t2] it is changed', () => {
      then('the new figure binds the very next call', async () => {
        gate.repo.put('own', WALL_LONG);
        expect(await verdictOf(gate)).toEqual('ended');
      });
    });
    when("[t3] the repo's own budget is added", () => {
      then('it binds too', async () => {
        gate.repo.put('repo', ['budget: { time: { wall: PT0.3S } }']);
        gate.repo.put('own', null);
        expect(await verdictOf(gate)).toEqual('cancelled time.wall');
      });
    });
    when('[t4] each is taken away', () => {
      then('naught binds any more', async () => {
        gate.repo.put('repo', null);
        expect(await verdictOf(gate)).toEqual('ended');
      });
    });
  });

  given('[case2] a source that is edited as it is compiled', () => {
    const gate = useGate('sources-midway', WALL_LONG);
    when('[t0] a call comes after that', () => {
      then('the edit binds it', async () => {
        const own = join(
          gate.repo.gitroot,
          '.agent/repo=.this/role=any/mech.yml',
        );
        gate.setPeer(
          `'${join(process.cwd(), 'bin', 'run.bun.rhachet-roles.bc')}' "$@"; echo "${WALL_SHORT}" > '${own}'`,
        );
        gate.repo.put('own', [...WALL_LONG, '# touched']);
        expect(await verdictOf(gate)).toEqual('ended');
        gate.setPeer(COMPILES);
        expect(await verdictOf(gate)).toEqual('cancelled time.wall');
      });
    });
  });

  given('[case3] a compile that fails', () => {
    const gate = useGate('sources-fails', WALL_SHORT);
    when('[t0] a source changed since', () => {
      then('what bound till now still does', async () => {
        gate.setPeer('exit 1');
        gate.repo.put('own', WALL_LONG);
        expect(await verdictOf(gate)).toEqual('cancelled time.wall');
      });
    });
    when('[t1] there never was a flat file', () => {
      then('it runs, and naught binds', async () => {
        rmSync(asMechCachePath({ gitroot: gate.repo.gitroot, of: 'budgets' }));
        expect(await verdictOf(gate)).toEqual('ended');
      });
    });
    when('[t2] ten come at once, and it works again', () => {
      then('each is bound by what is there', async () => {
        gate.setPeer(COMPILES);
        gate.repo.put('own', WALL_SHORT);
        const all = await Promise.all(
          Array.from({ length: 10 }, () => verdictOf(gate)),
        );
        expect(new Set(all)).toEqual(new Set(['cancelled time.wall']));
      });
    });
  });

  given('[case4] a budget for a skill whose file is not there yet', () => {
    const gate = useGate('sources-skill', [
      'skills: { say.bye: { budget: { time: { wall: PT0.3S } } } }',
    ]);
    const BYE = 'skill://repo=.this/role=any/skill=say.bye';
    when('[t0] its file lands, and no manifest changes', () => {
      then('the budget binds its very first call', async () => {
        expect(await verdictOf(gate)).toEqual('ended');
        expect(compilesOf(gate)).toEqual(0);
        writeFileSync(
          join(
            gate.repo.gitroot,
            '.agent/repo=.this/role=any/skills/say.bye.sh',
          ),
          '#!/usr/bin/env bash\n',
        );

        // compiled by the code as it is here, the moment the gate asks
        await gate.invoke({ does: 'true' });
        expect(compilesOf(gate)).toEqual(1);
        await gate.compile();
        const { verdicts } = await gate.invoke({ skill: BYE, does: 'sleep 1' });
        expect(verdicts.at(-1)).toEqual('cancelled time.wall');
        expect(compilesOf(gate)).toEqual(1);
      });
    });
    when('[t1] one more lands, and no name lacks a file', () => {
      then('no one is asked to compile', async () => {
        writeFileSync(
          join(
            gate.repo.gitroot,
            '.agent/repo=.this/role=any/skills/say.more.sh',
          ),
          '#!/usr/bin/env bash\n',
        );
        await gate.invoke({ does: 'true' });
        expect(compilesOf(gate)).toEqual(1);
      });
    });
  });
});
