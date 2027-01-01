import { MalfunctionError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';

import {
  genSampleMechGate,
  HELLO,
  WAX,
} from '@src/.test/infra/genSampleMechGate';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';

type Gate = Awaited<ReturnType<typeof genSampleMechGate>>;

jest.setTimeout(60_000);

/** a skill of a worktree, as whatever runs inside another skill would call it */
const callOf = (gate: Gate, skill: string, does: string): string =>
  `'${gate.gate}' start --tree '${gate.repo.gitroot}' --skill '${skill}' --trigg call --invoke - --words -- bash -c "${does}"`;

/** the parts of the node that a process is in, below its person's own */
const NODE = 'tail -n 1 /proc/self/cgroup | sed s,.*/user@[0-9]*.service/,,';

const SLUG = /^[0-9a-f]{8}-\d+-\d+$/;

describe('mech.gate, who called', () => {
  given('[case1] two worktrees', () => {
    const here = useBeforeAll(() =>
      genSampleMechGate({ slug: 'invoker-here', files: {} }),
    );
    const there = useBeforeAll(() =>
      genSampleMechGate({ slug: 'invoker-there', files: {} }),
    );
    afterAll(() => here.teardown());
    afterAll(() => there.teardown());
    const tree8 = (): string => asMechTreeHash({ path: here.repo.gitroot });

    when('[t0] a person calls a skill', () => {
      then('it is in its own role, and in no other invocation', async () => {
        const parts = (await here.invoke({ does: NODE })).stdout
          .trim()
          .split('/');
        expect(parts.slice(0, 3)).toEqual(['rhachet', tree8(), '.this.any']);
        expect(parts.filter((part) => SLUG.test(part))).toHaveLength(1);
      });
    });
    when('[t1] a skill here calls one there, which calls one here', () => {
      then('all three are in the sums of the first one', async () => {
        const last = callOf(here, HELLO, NODE).replace(/"/g, '\\"');
        const said = await here.invoke({ does: callOf(there, WAX, last) });
        const parts = said.stdout.trim().split('/');
        expect(parts.slice(0, 3)).toEqual(['rhachet', tree8(), '.this.any']);
        expect(parts.filter((part) => SLUG.test(part))).toHaveLength(3);
        const records = here.getAllRecords().slice(-3);
        for (const record of records)
          expect(record.report?.around.sums).toMatchObject({
            tree8: tree8(),
            role: { of: '.this.any' },
          });
        // and each is on record as of the worktree that it is a skill of
        expect(records.flatMap((record) => [record.tree])).toEqual([
          here.repo.gitroot,
          there.repo.gitroot,
          here.repo.gitroot,
        ]);
      });
    });
    when('[t2] what is left of one that is over calls', () => {
      then('that is a start of its own, in its own sums', async () => {
        const said = await here.invoke({
          does: `(sleep 0.4; ${callOf(there, WAX, NODE)} > '${here.repo.gitroot}/late' 2> /dev/null; echo > '${here.repo.gitroot}/late.done') > /dev/null 2>&1 & exit 0`,
        });
        expect(said.exit).toEqual(0);
        const record = await (async () => {
          for (let tries = 0; tries < 300; tries++) {
            const found = here
              .getAllRecords()
              .filter(({ invoked }) => invoked.skill === WAX)
              .at(1);
            if (found) return found;
            await new Promise((done) => setTimeout(done, 20));
          }
          throw new MalfunctionError('it never came to an end', {
            skill: WAX,
          });
        })();
        expect(record.outcome).toMatchObject({ how: 'ended', exit: 0 });
        expect(record.report?.used.proc.width).toEqual('TASK 1');
      });
    });
  });
});
