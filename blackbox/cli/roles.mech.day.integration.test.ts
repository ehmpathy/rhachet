import { given, then, useBeforeAll, when } from 'test-fns';

import { endClonesBakedIn } from '@/blackbox/.test/infra/endClonesBakedIn';
import { setupRichStubBrainPath } from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';

import { rmSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const BLOCKED = 'sock://crew.blocked';
const TEXTS = 'sock://phone.text';
const APPROVALS = 'sock://crew.approvals';
const HITS = 'sock://quarantine.hits';
const PULSE = 'cron://P1W';

/** what each of these skills says into its director, whose address the event came with */
const SAY = 'node_modules/.bin/rhx clone say';

/** someone waits on the director: each event is one line said to it, now. where it can’t be said, the event stays owed */
const DIRECTOR_WAKE = [
  'about="$(grep -o \'"about":"[^"]*"\' | cut -d \'"\' -f 4)"',
  `${SAY} "$RHACHET_SOCK_FOR" --what "$about" >> said.log 2>&1`,
].join('\n');

/** worth a read, and no turn: a line each in the feed of that director */
const FEED_ADD = 'cat >> "feed.${RHACHET_SOCK_FOR#@:}"';

/** each feed past its place: one digest where it has grown, and naught where it has not */
const FEED_REVIEW = [
  'cat > /dev/null',
  'for feed in feed.*; do',
  '  [ -e "$feed" ] || exit 0',
  '  whom="${feed#feed.}"',
  '  all="$(wc -l < "$feed")"',
  '  seen="$(cat "place.$whom" 2> /dev/null || echo 0)"',
  '  [ "$all" -gt "$seen" ] || continue',
  `  ${SAY} "@:$whom" --what "digest of $((all - seen))" >> said.log 2>&1 || exit 1`,
  '  echo "$all" > "place.$whom"',
  'done',
].join('\n');

/**
 * a batch of hits, graded by how many crews are in it: one line said for a fire, once, and a line in the feed for
 * each batch. a file `busy` keeps it at work, and while `down` is there what it leans on is not
 */
const HITS_TRIAGE = [
  'batch="$(cat)"',
  'hits="$(printf "%s\\n" "$batch" | grep -c exid)"',
  '[ -z "$RHACHET_SOCK_FOR" ] || echo "$hits" >> batches',
  'if [ -e busy ]; then echo up > up; while [ -e busy ]; do sleep 0.1; done; fi',
  '[ ! -e down ] || { echo "the tracker is down"; exit 1; }',
  '[ -n "$RHACHET_SOCK_FOR" ] || exit 0',
  'crews="$(printf "%s\\n" "$batch" | grep -o \'"crew":[0-9]*\' | sort -u | wc -l)"',
  'echo "hits = $hits · crews = $crews" >> feed',
  '[ "$crews" -ge 10 ] || exit 0',
  '[ ! -e fire ] || exit 0',
  `${SAY} "$RHACHET_SOCK_FOR" --what "fire in $crews crews" >> said.log 2>&1 && echo lit > fire`,
].join('\n');

const asSockLines = (of: {
  sock: string;
  limit?: number;
  invoke: string;
}): string[] => [
  `    - source: rhx get ${of.sock}${of.limit ? ` --limit ${of.limit}` : ''} --output echo`,
  '      filter: null',
  `      invoke: rhx ${of.invoke}`,
];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** a repo with that role, installed, and `@:director`, a clone that is up */
const genSceneOfDirector = async (of: {
  slug: string;
  skills: Record<string, string>;
  mech: string[];
}): Promise<Repo> => {
  const repo = genTestRepoOfMechs(of);
  /**
   * .mock = the claude on the PATH, a stub that stays up and takes a prompt
   * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
   * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
   */
  repo.env.PATH = setupRichStubBrainPath({ dir: repo.gitroot });
  expect((await repo.rhx(['init', '--hooks'])).exit).toEqual(0);
  await enroll({ repo, slug: 'director' });
  return repo;
};

const enroll = async (of: { repo: Repo; slug: string }): Promise<void> => {
  const said = await of.repo.rhx([
    ...['enroll', 'claude', '--as', `@:${of.slug}`, '--async'],
  ]);
  expect(said.exit).toEqual(0);
};

const endScene = (repo: Repo): void => {
  endClonesBakedIn({
    repoDir: repo.gitroot,
    env: { HOME: repo.home, PATH: repo.env.PATH ?? '' },
  });
  repo.teardown();
};

/** an event for one director, set by hand in place of its publisher */
const send = (of: {
  repo: Repo;
  sock: string;
  exid: string;
  body: Record<string, unknown>;
  whom?: string;
}): Promise<CliSaid> =>
  of.repo.rhx(
    [
      ...['set', of.sock, '--what', '@stdin'],
      ...['--for-clone', `@:${of.whom ?? 'director'}`],
    ],
    JSON.stringify({ exid: of.exid, body: of.body }),
  );

/** each line that was said to the director, in order: each is a turn of its brain */
const getAllWakes = async (repo: Repo): Promise<string[]> => {
  const { stdout } = await repo.rhx([
    ...['clone', 'get', '@:director', '--output', 'json', '--tail', 'all'],
  ]);
  const parsed: { messages?: { direction: 'in' | 'out'; text: string }[] } =
    JSON.parse(stdout);
  return (parsed.messages ?? []).flatMap(({ direction, text }) =>
    direction === 'in' ? [text.trim()] : [],
  );
};

/** as `12 events, 1 kept, 0 failed`, of the director's own */
const getCounts = async (repo: Repo): Promise<string> => {
  const { stdout } = await repo.rhx(['get', HITS, '--for-clone', '@:director']);
  return /\d+ events?, \d+ kept, \d+ failed/.exec(stdout)?.[0] ?? '';
};

const getAllRunsOf = (repo: Repo, trigg: string): Record<string, unknown>[] =>
  repo
    .getAllRecords()
    .filter(
      (one) =>
        one.kind === 'invocation' &&
        JSON.stringify(one.invoked).includes(`"trigg":"${trigg}"`),
    );

/**
 * .what = a director's day: what waits on it wakes it, what is only worth a read waits for its pulse, and a storm at
 *   its crews is one line to it
 * .why = it is the whole of why a sock and a cron are here: no skill polls a crew, and no process stays up to listen
 */
describe('roles.mech.day.integration', () => {
  given('[case1] a director with socks for its crews, and a pulse', () => {
    const repo = useBeforeAll(async () => {
      const made = await genSceneOfDirector({
        slug: 'mech-day',
        skills: {
          'crew.blocked.escalate': DIRECTOR_WAKE,
          'phone.text.receive': DIRECTOR_WAKE,
          'crew.approvals.observe': FEED_ADD,
          'feed.review': FEED_REVIEW,
        },
        mech: [
          'budget: { per: { default: { time: { wall: PT1M } } } }',
          'triggs:',
          '  sock:',
          ...asSockLines({ sock: BLOCKED, invoke: 'crew.blocked.escalate' }),
          ...asSockLines({ sock: TEXTS, invoke: 'phone.text.receive' }),
          ...asSockLines({
            ...{ sock: APPROVALS, limit: 100 },
            invoke: 'crew.approvals.observe',
          }),
          '  cron:',
          `    - source: rhx get ${PULSE} --output echo`,
          '      invoke: rhx feed.review',
        ],
      });

      // its own brain and its host are up all day, and no more than these are to be. an enroll has work of its own to
      // end first, so they are those of two looks alike
      const looks: string[][] = [];
      await getUntilSoWithin(async () => {
        await new Promise((done) => setTimeout(done, 2000));
        looks.push(made.getAllProcesses().sort());
        return looks.at(-1)?.join() === looks.at(-2)?.join();
      });
      return { ...made, atRest: looks.at(-1) ?? [] };
    });
    afterAll(() => endScene(repo));

    when('[t0] a crew waits on it, a crew dies, and a person texts', () => {
      then('it is told of each at once', async () => {
        const replies: string[] = [];
        for (const [sock, exid, about] of [
          [BLOCKED, 'crewB:deaf', 'crewB awaits a permission'],
          [BLOCKED, 'crewC:dead', 'crewC is gone'],
          [TEXTS, 'text:1', 'a person asks how it goes'],
        ] as const) {
          const said = await send({ repo, sock, exid, body: { about } });
          expect(said.stdout.trim()).toEqual(`{"kept":"${exid}"}`);
          replies.push(said.stdout.trim());
          await getUntilSoWithin(async () =>
            (await getAllWakes(repo)).includes(about),
          );
        }
        const wakes = await getAllWakes(repo);
        expect(wakes).toEqual([
          'crewB awaits a permission',
          'crewC is gone',
          'a person asks how it goes',
        ]);
        expect({ replies, wakes }).toMatchSnapshot();
      });
    });

    when('[t1] two pulls are approved', () => {
      then('each is a line in its feed, and it is not woken', async () => {
        for (const pull of [42, 51]) {
          const exid = `pull:${pull}`;
          await send({ repo, sock: APPROVALS, exid, body: { pull } });
          await getUntilSoWithin(async () => {
            const args = ['get', APPROVALS, '--for-clone', '@:director'];
            const { stdout } = await repo.rhx([...args, '--exid', exid]);
            return stdout.includes('served');
          });
        }
        expect(await getAllWakes(repo)).toHaveLength(3);
      });
    });

    when('[t2] its pulse comes', () => {
      then('it has one digest of both', async () => {
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        const wakes = await getAllWakes(repo);
        expect(wakes.slice(3)).toEqual(['digest of 2']);
        expect(wakes.slice(3)).toMatchSnapshot();
      });
    });

    when('[t3] the next comes, and no crew needed it', () => {
      then('it is not woken', async () => {
        repo.wakeWeekly({ weeks: 1, wait: 'till-it-ends' });
        const runs = getAllRunsOf(repo, PULSE);
        expect(runs).toHaveLength(2);
        for (const run of runs)
          expect(run).toMatchObject({
            outcome: { how: 'ended', exit: 0 },
            strike: null,
          });
        expect(await getAllWakes(repo)).toHaveLength(4);
      });
      then('no process of its roles is alive between those', async () => {
        await getUntilSoWithin(
          () => repo.getAllProcesses().length <= repo.atRest.length,
        );
        expect(repo.getAllProcesses().sort()).toEqual(repo.atRest);
      });
    });

    when('[t4] it is mid-turn as a crew waits on it', () => {
      then('its brain has the line, for its next input gap', async () => {
        repo.env.RHACHET_STUB_MODE = 'busy';
        await enroll({ repo, slug: 'busy' });
        delete repo.env.RHACHET_STUB_MODE;
        rmSync(join(repo.gitroot, 'said.log'), { force: true });
        await send({
          ...{ repo, sock: BLOCKED, exid: 'crewA:deaf', whom: 'busy' },
          body: { about: 'crewA awaits a permission' },
        });
        await getUntilSoWithin(async () => {
          const args = ['get', BLOCKED, '--for-clone', '@:busy'];
          const { stdout } = await repo.rhx([...args, '--exid', 'crewA:deaf']);
          return stdout.includes('served');
        });
        expect(repo.read('said.log').toLowerCase()).toMatch(
          /enqueued|mid-turn|lands next/,
        );
      });
    });

    when('[t5] the day is over', () => {
      then('each event ran once, and no one was struck', () => {
        for (const [sock, count] of [
          [BLOCKED, 3],
          [TEXTS, 1],
          [APPROVALS, 2],
        ] as const)
          expect(getAllRunsOf(repo, sock)).toHaveLength(count);
        const struck = repo.getAllRecords().filter((one) => one.strike);
        expect(struck).toEqual([]);
      });
    });
  });

  given('[case2] a director whose sock takes up to a thousand hits', () => {
    const repo = useBeforeAll(async () =>
      genSceneOfDirector({
        slug: 'mech-day-storm',
        skills: { 'quarantine.hits.triage': HITS_TRIAGE },
        mech: [
          'budget:',
          "  sum: { proc: { width: 'TASK 1' } }",
          '  per: { default: { time: { wall: PT2M } } }',
          'triggs:',
          '  sock:',
          ...asSockLines({
            ...{ sock: HITS, limit: 1000 },
            invoke: 'quarantine.hits.triage',
          }),
        ],
      }),
    );
    afterAll(() => endScene(repo));

    const sendHit = async (exid: string, crew: number): Promise<void> => {
      const said = await send({ repo, sock: HITS, exid, body: { crew } });
      expect(said.stdout.trim()).toEqual(`{"kept":"${exid}"}`);
    };
    const getAllBatches = (): number[] =>
      repo
        .read('batches')
        .split('\n')
        .flatMap((line) => (line === '' ? [] : [Number(line)]));
    const setIdle = (): void => {
      for (const name of ['busy', 'up'])
        rmSync(join(repo.gitroot, name), { force: true });
    };

    when('[t0] fifty crews hit one quarantine, a hundred times', () => {
      then('two invocations have them all, and never one per hit', async () => {
        // the first is still at it as the rest come
        repo.put('busy', []);
        await sendHit('hit:0', 0);
        await getUntilSoWithin(() => repo.read('up') !== '');
        for (let n = 1; n < 100; n += 11)
          await Promise.all(
            Array.from({ length: 11 }, (_, k) =>
              sendHit(`hit:${n + k}`, (n + k) % 50),
            ),
          );
        setIdle();
        await getUntilSoWithin(
          async () => (await getCounts(repo)) === '100 events, 0 kept, 0 failed',
        );
        expect(getAllBatches()).toEqual([1, 99]);
        expect(getAllRunsOf(repo, HITS)).toHaveLength(2);
      });
      then('the director is woken once', async () => {
        expect(await getAllWakes(repo)).toEqual(['fire in 50 crews']);
      });
    });

    when('[t1] what its skill leans on is down, as twelve more wait', () => {
      then('each stays kept, with one try spent, and no strike', async () => {
        // a call by hand has the one place of its role till all of them wait
        repo.put('busy', []);
        const peer = repo.rhx(['quarantine.hits.triage']);
        await getUntilSoWithin(() => repo.read('up') !== '');
        for (let n = 0; n < 12; n += 1) await sendHit(`late:${n}`, n);
        repo.put('down', []);
        setIdle();
        await peer;

        // all at once, and then in tenths: where each of those fails too, it stops
        const countFailed = (): number =>
          getAllRunsOf(repo, HITS).filter((run) =>
            JSON.stringify(run.outcome).includes('"exit":1'),
          ).length;
        await getUntilSoWithin(() => countFailed() >= 7);
        expect(getAllBatches().slice(2)).toEqual([12, 2, 2, 2, 2, 2, 2]);
        expect(await getCounts(repo)).toEqual('112 events, 12 kept, 0 failed');
        const struck = repo.getAllRecords().filter((one) => one.strike);
        expect(struck).toEqual([]);
      });
    });

    when('[t2] it is back, and one more hit comes', () => {
      then('one invocation takes all that waited', async () => {
        rmSync(join(repo.gitroot, 'down'));
        await sendHit('late:12', 12);
        await getUntilSoWithin(
          async () => (await getCounts(repo)) === '113 events, 0 kept, 0 failed',
        );
        expect(getAllBatches().slice(9)).toEqual([13]);
      });
      then('the director is not woken again for the same fire', async () => {
        expect(await getAllWakes(repo)).toEqual(['fire in 50 crews']);
        expect(repo.read('feed').trim().split('\n')).toEqual([
          'hits = 1 · crews = 1',
          'hits = 99 · crews = 50',
          'hits = 13 · crews = 13',
        ]);
        expect({
          wakes: await getAllWakes(repo),
          feed: repo.read('feed').trim().split('\n'),
          counts: await getCounts(repo),
        }).toMatchSnapshot();
      });
    });
  });
});
