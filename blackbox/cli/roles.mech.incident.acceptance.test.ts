import { given, then, useBeforeAll, when } from 'test-fns';

import { ROLES_OF_INCIDENT } from '@/blackbox/.test/assets/rolesOfIncident';
import { asMechReportFigureless } from '@/blackbox/.test/infra/asMechReportFigureless';
import { genCpusBusy } from '@/blackbox/.test/infra/genCpusBusy';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';

import { readdirSync, readlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const WAITS = 'skill://repo=.this/role=director/skill=director.waits';
const SHIPTREE = 'skill://repo=.this/role=director/skill=director.shiptree';
const ASKS = 'skill://repo=.this/role=director/skill=fleet.asks';
const POLL = 'skill://repo=.this/role=any/skill=git.crew.poll';
const FOUR = [WAITS, SHIPTREE, ASKS, POLL];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** what was said, with each path, time, figure and slug of this run out of it, each by a placeholder */
const asMasked = (repo: Repo, text: string): string =>
  asMechReportFigureless(repo.asPlain(text)).replace(
    /\b[0-9a-f]{8}(?:-\d+){2}\b/g,
    '<slug>',
  );

/** each process alive that works in that dir, whatever it calls itself */
const getAllPidsIn = (dir: string): string[] =>
  readdirSync('/proc').filter((pid) => {
    if (!/^\d+$/.test(pid)) return false;
    try {
      return readlinkSync(`/proc/${pid}/cwd`) === dir;
    } catch {
      // it ended between the two reads, or is another person's
      return false;
    }
  });

/**
 * .what = six skills that once starved a box, on a box loaded past its cores, with naught but a budget on each role
 * .why = this is what the budgets are for: each is caught by what it does, and no seat needs a hand-written guard
 */
describe('roles.mech.incident.acceptance', () => {
  given('[case1] the six skills, a busy box, and a clone next door', () => {
    const scene = useBeforeAll(async () => {
      const load = genCpusBusy();
      const { cpus } = load;
      const repo = genTestRepoOfMechs({
        slug: 'mech-incident',
        ...ROLES_OF_INCIDENT.any,
        cpus,
      });
      for (const role of ['director', 'prioritizer'] as const)
        repo.putRole(`.agent/repo=.this/role=${role}`, ROLES_OF_INCIDENT[role]);
      const peer = genTestRepoOfMechs({
        slug: 'mech-incident-peer',
        skills: { 'log.surf': 'echo "a set of 3" >> surfed' },
        mech: ['skills:', '  log.surf: { budget: { time: { wall: PT1M } } }'],
        home: repo.home,
        cpus,
      });
      expect((await repo.rhx(['init', '--hooks'])).exit).toEqual(0);
      return { load, repo, peer };
    });
    afterAll(() => {
      scene.load.end();
      scene.repo.teardown();
      scene.peer.teardown();
    });

    /** so many calls of it, each after the last */
    const callEach = async (
      of: { times: number; skill: string },
      repo = scene.repo,
    ): Promise<CliSaid[]> => {
      const said: CliSaid[] = [];
      for (let n = 0; n < of.times; n += 1) said.push(await repo.rhx([of.skill]));
      return said;
    };
    const getAllRunsOf = (skill: string): Record<string, unknown>[] =>
      scene.repo
        .getAllRecords()
        .filter(
          (one) =>
            one.kind === 'invocation' &&
            JSON.stringify(one.invoked).includes(`"${skill}"`),
        );

    when('[t0] the three heavy ones are each called three times', () => {
      const said = useBeforeAll(async () => {
        const [waits, shiptree, asks, peer] = await Promise.all([
          callEach({ times: 3, skill: 'director.waits' }),
          callEach({ times: 3, skill: 'director.shiptree' }),
          callEach({ times: 3, skill: 'fleet.asks' }),
          callEach({ times: 5, skill: 'log.surf' }, scene.peer),
        ]);
        return { waits, shiptree, asks, peer };
      });

      then('one process per seat is ended at its count of them', () => {
        expect(said.waits.flatMap(({ exit }) => [exit])).toEqual([
          ...[201, 201, 201],
        ]);
        for (const run of getAllRunsOf(WAITS))
          expect(run).toMatchObject({
            outcome: { how: 'cancelled', cause: 'proc.depth' },
            strike: { key: 'proc.depth' },
          });
      });
      then('the burner is spread, and then ended at its cpu', () => {
        expect(said.shiptree.flatMap(({ exit }) => [exit])).toEqual([
          ...[201, 201, 201],
        ]);
        for (const run of getAllRunsOf(SHIPTREE))
          expect(run).toMatchObject({
            outcome: { how: 'cancelled', cause: 'time.cpu' },
            strike: { key: 'time.cpu' },
            report: {
              slowed: { byBudget: { 'iron.cpu.rate': expect.any(String) } },
            },
          });
      });
      then('the one that detaches has its leftover ended', () => {
        for (const one of said.asks) expect(one.stdout).toContain('3 asks');
        const runs = getAllRunsOf(ASKS);
        expect(runs).toHaveLength(3);
        for (const run of runs)
          expect(run).toMatchObject({
            outcome: { how: 'ended', exit: 0 },
            strike: { kind: 'orphan' },
            report: { cleanup: { left: ['asks-refresh 60'] } },
          });
      });
      then('the third of each says that it is quarantined', () => {
        for (const all of [said.waits, said.shiptree, said.asks]) {
          expect(all[1]?.stderr).not.toContain('is now quarantined');
          expect(all[2]?.stderr).toContain('is now quarantined');
        }
        expect({
          waits: asMasked(scene.repo, said.waits[2]?.stderr ?? ''),
          shiptree: asMasked(scene.repo, said.shiptree[2]?.stderr ?? ''),
          asks: asMasked(scene.repo, said.asks[2]?.stderr ?? ''),
        }).toMatchSnapshot();
      });
      then('the next call of each is refused before it starts', async () => {
        const refusals: Record<string, string> = {};
        for (const skill of ['director.waits', 'director.shiptree', 'fleet.asks']) {
          const next = await scene.repo.rhx([skill]);
          expect(next.exit).toEqual(2);
          expect(next.stderr).toContain('rhx roles mech quarantine del');
          refusals[skill] = asMasked(scene.repo, next.stderr);
        }
        expect(refusals).toMatchSnapshot();
      });
      then('all that while, the clone next door had its work done', () => {
        for (const one of said.peer) expect(one.exit).toEqual(0);
        expect(scene.peer.read('surfed').trim().split('\n')).toHaveLength(5);
      });
    });

    when('[t1] five call the poll at once, three times', () => {
      const rounds = useBeforeAll(async () => {
        const said: CliSaid[][] = [];
        for (let n = 0; n < 3; n += 1) {
          rmSync(join(scene.repo.gitroot, 'go'), { force: true });
          const calls = Array.from({ length: 5 }, () =>
            scene.repo.rhx(['git.crew.poll']),
          );

          // four of them stay till `go`, so the first to end is the one with no place
          await Promise.race(calls);
          const count = 4 * (n + 1);
          await getUntilSoWithin(
            () => scene.repo.read('polled').split('up').length - 1 === count,
          );
          scene.repo.put('go', []);
          said.push(await Promise.all(calls));
        }
        return { said };
      });

      then('four are served, and the fifth is refused each time', () => {
        for (const said of rounds.said) {
          const exits = said.flatMap(({ exit }) => [exit]);
          expect(exits.sort()).toEqual([0, 0, 0, 0, 2]);
          const refused = said.find(({ exit }) => exit === 2);
          expect(refused?.stderr).toContain('proc.width');
        }
        const first = rounds.said[0]?.find(({ exit }) => exit === 2);
        expect(asMasked(scene.repo, first?.stderr ?? '')).toMatchSnapshot();
      });
      then('the third refusal quarantines it', async () => {
        const last = rounds.said[2]?.find(({ exit }) => exit === 2);
        expect(last?.stderr).toContain('is now quarantined');
        expect(asMasked(scene.repo, last?.stderr ?? '')).toMatchSnapshot();
        const struck = getAllRunsOf(POLL).filter((run) => run.strike !== null);
        expect(struck).toHaveLength(3);
        for (const run of struck)
          expect(run).toMatchObject({
            outcome: { how: 'refused', cause: 'skill-full' },
            strike: { key: 'proc.width' },
          });
        expect((await scene.repo.rhx(['git.crew.poll'])).exit).toEqual(2);
      });
    });

    when('[t2] the two small ones are called alone', () => {
      then('each does its work, and neither is struck', async () => {
        for (const [skill, says] of [
          ['git.pull.get', 'pull 42 is open'],
          ['eco.priority', '1 tide'],
        ] as const) {
          for (const one of await callEach({ times: 3, skill })) {
            expect(one).toMatchObject({ exit: 0, stderr: '' });
            expect(one.stdout).toContain(says);
          }
        }
        const struck = scene.repo
          .getAllRecords()
          .filter((one) => one.kind === 'invocation' && one.strike !== null);
        expect(struck).toHaveLength(12);
        for (const one of struck)
          expect(FOUR.some((skill) => JSON.stringify(one).includes(skill))).toEqual(
            true,
          );
      });
    });

    when('[t3] a clone of those roles boots', () => {
      const boot = useBeforeAll(async () =>
        scene.repo.fire('SessionStart', { source: 'startup' }),
      );

      then('it is told of each of the four, with what lifts it', () => {
        expect(boot.exit).toEqual(0);
        for (const skill of FOUR)
          expect(boot.stdout).toMatch(
            new RegExp(`quarantine del[^\\n]*${skill}[^\\n]*--mode apply`),
          );
        for (const slug of ['git.pull.get', 'eco.priority'])
          expect(boot.stdout).not.toContain(`skill=${slug}`);
      });
      then('that is all it is told of them', () => {
        expect(scene.repo.asPlain(boot.stdout)).toMatchSnapshot();
      });
    });

    when('[t4] it is all over', () => {
      then('the clone next door still works, with no strike', async () => {
        const [said] = await callEach({ times: 1, skill: 'log.surf' }, scene.peer);
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        const listed = await scene.peer.rhx([
          ...['roles', 'mech', 'quarantine', 'get'],
        ]);
        expect(listed.stdout).not.toContain('log.surf');
        expect(asMasked(scene.peer, listed.stdout)).toMatchSnapshot();
      });
      then('none of what they started is alive', async () => {
        const { gitroot } = scene.repo;
        await getUntilSoWithin(() => getAllPidsIn(gitroot).length === 0);
        expect(getAllPidsIn(gitroot)).toEqual([]);
      });
    });
  });
});
