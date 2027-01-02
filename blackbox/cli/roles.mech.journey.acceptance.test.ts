import { given, then, useBeforeAll, when } from 'test-fns';

import { asMechLedgerReachMasked } from '@/blackbox/.test/infra/asMechLedgerReachMasked';
import { asMechReportFigureless } from '@/blackbox/.test/infra/asMechReportFigureless';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';

jest.setTimeout(420_000);

const SOUND = 'echo began >> began.log\necho counted';
const LOOPED = 'echo began >> began.log\nwhile :; do sleep 0.1; done';

/** its author's first try, with a typo in one unit, and then as they meant it */
const asMech = (cpu: string): string[] => [
  'skills:',
  `  wave.count: { budget: { time: { wall: PT3S, cpu: ${cpu} } } }`,
];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

const stop = (repo: Repo, at: 'first' | 'later'): Promise<CliSaid> =>
  repo.fire('Stop', {
    session_id: 'e1a7c0de-0000-4000-8000-000000000003',
    stop_hook_active: at === 'later',
  });

const asWords = (said: CliSaid): string => `${said.stdout}${said.stderr}`;

/** what was said, with each path, time, figure and slug of this run out of it, each by a placeholder */
const asMasked = (repo: Repo, text: string): string =>
  asMechLedgerReachMasked(asMechReportFigureless(repo.asPlain(text))).replace(
    /\b[0-9a-f]{8}(?:-\d+){2}\b/g,
    '<slug>',
  );

/** whether that stop was refused, in either of the two forms claude reads */
const isRefused = (said: CliSaid): boolean =>
  said.exit === 2 || said.stdout.includes('"decision":"block"');

/**
 * .what = the whole of it, once: a role's author, a clone in each of two worktrees, and one skill that turns bad and
 *   is cured
 * .why = each part has a suite of its own. this one shows that they join: what one step leaves is what the next reads
 */
describe('roles.mech.journey.acceptance', () => {
  given('[case1] a role with one skill, in two worktrees of one person', () => {
    const repo = useBeforeAll(async () => {
      const one = genTestRepoOfMechs({
        slug: 'mech-journey-one',
        skills: { 'wave.count': SOUND },
        mech: ['skills: {}'],
      });
      const peer = genTestRepoOfMechs({
        slug: 'mech-journey-peer',
        skills: { 'wave.count': SOUND },
        mech: asMech('PT30S'),
        home: one.home,
      });
      await peer.rhx(['init']);
      return { one, peer };
    });
    afterAll(() => {
      repo.one.teardown();
      repo.peer.teardown();
    });
    const count = (): Promise<CliSaid> => repo.one.rhx(['wave.count']);
    const quarantine = (...args: string[]): Promise<CliSaid> =>
      repo.one.rhx(['roles', 'mech', 'quarantine', ...args]);

    /** how many times a line of it ran in the first worktree */
    const getCountBegun = (): number =>
      repo.one.read('began.log').split('\n').length - 1;

    when('[t0] the repo upgrades, and its role has no budget', () => {
      then('the init is fine, and the skill runs as before', async () => {
        expect((await repo.one.rhx(['init'])).exit).toEqual(0);
        const said = await count();
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('counted\n');
      });
    });

    when('[t1] its author asks what it costs', () => {
      then('it reads "no budget", beside what it used', async () => {
        const said = await repo.one.rhx(['roles', 'mech', 'cost']);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toMatch(
          /skill=wave\.count · call · 1 invocation · no budget/,
        );
        expect(asMasked(repo.one, said.stdout)).toMatchSnapshot();
      });
    });

    when('[t2] they write a budget, with a typo in one unit', () => {
      then('an init names it, and exits 0; its peer key binds', async () => {
        repo.one.putMech(asMech('soon'));
        const init = await repo.one.rhx(['init']);
        expect(init.exit).toEqual(0);
        expect(init.stdout).toContain('skills.wave.count.budget.time.cpu');
        expect(init.stdout).toContain("write one as 'PT15S'");
        expect(repo.one.asPlain(init.stdout)).toMatchSnapshot();
        const cost = await repo.one.rhx(['roles', 'mech', 'cost']);
        expect(cost.stdout).toMatch(/time\.wall += budget PT3S/);
        expect(cost.stdout).toMatch(/time\.cpu += no budget/);
        expect(asMasked(repo.one, cost.stdout)).toMatchSnapshot();
      });
    });

    when('[t3] they fix it', () => {
      then('the next call is under it, with its own words alone', async () => {
        repo.one.putMech(asMech('PT30S'));
        const init = await repo.one.rhx(['init']);
        expect(init.exit).toEqual(0);
        expect(init.stdout).not.toContain('fault');
        const said = await count();
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('counted\n');
      });
    });

    when('[t4] a change here has it loop, and a clone calls it', () => {
      const said = useBeforeAll(async () => {
        repo.one.putSkill('wave.count', LOOPED);
        return count();
      });

      then('it is ended, and its message leads with what it broke', () => {
        expect(said.exit).toEqual(201);
        expect(said.stderr).toMatch(
          /^✋ ConstraintError: wave\.count was cancelled at its budget/,
        );
        expect(said.stderr).toContain('time.wall PT3S');
        expect(said.stderr).toContain('strike = 1 of 3');
        expect(repo.one.asPlain(said.stderr)).toMatchSnapshot();
      });
      then('no process of it is alive', async () => {
        await getUntilSoWithin(() => repo.one.getAllProcesses().length === 0);
      });
    });

    when('[t5] the clone calls it twice more', () => {
      const said = useBeforeAll(async () => ({
        second: await count(),
        third: await count(),
      }));

      then('the third strike quarantines it, and says what lifts it', () => {
        expect(said.second.stderr).toContain('strike = 2 of 3');
        expect(said.third.exit).toEqual(201);
        expect(said.third.stderr).toContain('and is now quarantined');
        expect(said.third.stderr).toMatch(
          /rhx roles mech quarantine del .*--mode apply/,
        );
        expect(repo.one.asPlain(said.third.stderr)).toMatchSnapshot();
      });
    });

    when('[t6] it calls it again', () => {
      then('it is refused, before a line of it runs', async () => {
        const before = getCountBegun();
        const said = await count();
        expect(said.exit).toEqual(2);
        expect(said.stderr).toContain('wave.count is quarantined');
        expect(repo.one.asPlain(said.stderr)).toMatchSnapshot();
        expect(getCountBegun()).toEqual(before);
      });
    });

    when('[t7] the clone in the other worktree calls its own', () => {
      then('it runs: what broke in one branch stops one branch', async () => {
        const said = await repo.peer.rhx(['wave.count']);
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('counted\n');
      });
    });

    when('[t8] the first clone ends its turn', () => {
      const said = useBeforeAll(async () => ({
        first: await stop(repo.one, 'first'),
        later: await stop(repo.one, 'later'),
        peer: await stop(repo.peer, 'first'),
      }));

      then('it is told: which skill, why, how often, and the fix', () => {
        expect(isRefused(said.first)).toEqual(true);
        for (const word of [
          'skill=wave.count',
          'reason = 3 strikes in 1h',
          'refused = 1 call since',
          '.agent/repo=.this/role=any/mech.yml',
          'quarantine del',
        ])
          expect(asWords(said.first)).toContain(word);
        expect(repo.one.asPlain(asWords(said.first))).toMatchSnapshot();
      });
      then('it is told once in that turn, and its peer never', () => {
        expect(isRefused(said.later)).toEqual(false);
        expect(isRefused(said.peer)).toEqual(false);
        expect(asWords(said.peer)).not.toContain('wave.count');
        expect({
          later: asMasked(repo.one, asWords(said.later)),
          peer: asMasked(repo.peer, asWords(said.peer)),
        }).toMatchSnapshot();
      });
    });

    when('[t9] it lifts it, with no --mode', () => {
      then('that is a plan, and the skill stays refused', async () => {
        const plan = await quarantine('del', '--skill', 'wave.count');
        expect(plan.exit).toEqual(0);
        expect(plan.stdout).toContain('would lift 1');
        expect(repo.one.asPlain(plan.stdout)).toMatchSnapshot();
        expect((await count()).exit).toEqual(2);
      });
    });

    when('[t10] it cures the loop, and lifts it', () => {
      then('it is lifted, with who did it', async () => {
        repo.one.putSkill('wave.count', SOUND);
        const lift = await quarantine(
          ...['del', '--skill', 'wave.count', '--mode', 'apply'],
        );
        expect(lift.exit).toEqual(0);
        expect(lift.stdout).toContain('lifted by = a person');
        expect(lift.stdout).toContain('lifted 1');
        expect(repo.one.asPlain(lift.stdout)).toMatchSnapshot();
      });
    });

    when('[t11] it calls it', () => {
      then('it runs, under its budget', async () => {
        const said = await count();
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout).toContain('counted\n');
      });
    });

    when('[t12] it ends its turn, and looks back', () => {
      then('it is told naught, and none is quarantined', async () => {
        const said = await stop(repo.one, 'first');
        expect(said.exit).toEqual(0);
        expect(asWords(said)).not.toContain('wave.count');
        const got = await quarantine('get');
        expect(got.stdout).toContain('0 quarantined');
        expect({
          stop: asMasked(repo.one, asWords(said)),
          get: asMasked(repo.one, got.stdout),
        }).toMatchSnapshot();
      });
      then('the ledger has each step of it, in order', async () => {
        const steps = repo.one.getAllRecords().filter(
          (one) =>
            one.tree === repo.one.gitroot &&
            // a stop's own hook is on record too
            JSON.stringify(one).includes('skill=wave.count"'),
        );
        expect(steps).toMatchObject([
          { kind: 'invocation', outcome: { how: 'ended' }, strike: null },
          { kind: 'invocation', outcome: { how: 'ended' }, strike: null },
          { outcome: { how: 'cancelled' }, strike: { key: 'time.wall' } },
          { outcome: { how: 'cancelled' }, strike: { key: 'time.wall' } },

          // the third and its order: each is judged just below, as the order is written as the third is settled
          expect.anything(),
          expect.anything(),
          { outcome: { how: 'refused', cause: 'quarantined' } },
          { outcome: { how: 'refused', cause: 'quarantined' } },
          { kind: 'quarantine' },
          { kind: 'invocation', outcome: { how: 'ended' }, strike: null },
        ]);

        // the third is on one side of its quarantine or the other, and each is whole
        expect(steps.slice(4, 6)).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: 'invocation',
              outcome: expect.objectContaining({ how: 'cancelled' }),
              strike: expect.objectContaining({ key: 'time.wall' }),
            }),
            expect.objectContaining({ kind: 'quarantine' }),
          ]),
        );
        const said = await repo.one.rhx([
          ...['roles', 'mech', 'ledger', '--skill', 'wave.count'],
        ]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('struck, on time.wall');
        expect(said.stdout).toContain('refused');
        expect(asMasked(repo.one, said.stdout)).toMatchSnapshot();
      });
      then('no process of the skill, or of rhachet, is alive', async () => {
        await getUntilSoWithin(() => repo.one.getAllProcesses().length === 0);
        await getUntilSoWithin(() => repo.peer.getAllProcesses().length === 0);
      });
    });
  });
});
