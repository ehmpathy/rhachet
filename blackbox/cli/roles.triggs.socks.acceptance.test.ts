import { type IsoTimeStamp, subDuration } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { endClonesBakedIn } from '@/blackbox/.test/infra/endClonesBakedIn';
import { setupRichStubBrainPath } from '@/blackbox/.test/infra/enrollCloneHarness';
import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { genTestTerminal } from '@/blackbox/.test/infra/genTestTerminal';
import { getUntilSoWithin } from '@/blackbox/.test/infra/getUntilSoWithin';
import { setMechInvocationAged } from '@/blackbox/.test/infra/setMechInvocationAged';
import { genSampleSockPeer } from '@src/.test/infra/genSampleSockPeer';

import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const SOCK = 'sock://github.events';
const REVIEW = 'skill://repo=.this/role=any/skill=git.review';
const CREW = '.agent/repo=.this/role=crew';

/**
 * a skill that notes each batch it was handed and for whom, and then goes as the events and the files say:
 * `never` is one it can't take, `bad` fails till a file `mended` is there, `linger` has it stay till `go` is
 */
const GIT_REVIEW = [
  'all=$(cat)',
  'printf "%s\\n" "$all" >> reviewed',
  'echo "${RHACHET_SOCK_FOR-by hand}" >> whom',
  'case "$all" in *linger*) echo > up; until [ -e go ]; do sleep 0.1; done ;; esac',
  'case "$all" in',
  '  *never*) echo "no such pull"; exit 2 ;;',
  '  *bad*) [ -e mended ] || { echo "the credential is locked"; exit 1; } ;;',
  'esac',
].join('\n');

const asMech = (of: { limit?: number; filter?: string }): string[] => [
  // one place in all. a width of the skill's own is one per trigg, so a call by hand would never fill its sock's
  'budget:',
  '  sum: { proc: { width: TASK 1 } }',
  'triggs:',
  '  sock:',
  `    - source: rhx get ${SOCK}${of.limit ? ` --limit ${of.limit}` : ''} --output echo`,
  `      filter: ${of.filter ? `{ what: ${of.filter} }` : 'null'}`,
  '      invoke: rhx git.review',
];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

/** what is asked of the sock in these tests */
const asSockOf = (get: () => Repo) => {
  /** by stdin, as a publisher's program would */
  const send = (
    exid: string,
    of: { kind?: string | null; flags?: string[] } = {},
  ): Promise<CliSaid> => {
    const kind = of.kind === undefined ? 'review' : of.kind;
    const event = { exid, ...(kind ? { kind } : {}), body: { pr: 42 } };
    return get().rhx(
      ['set', SOCK, '--what', '@stdin', ...(of.flags ?? [])],
      JSON.stringify(event),
    );
  };

  /**
   * the branch that `rhx get` has of it, from its status on: `served`, `kept · its role is full`, `absent`
   *
   * .note = by the branch, as the head of the tree says back the `--exid` it was asked for
   */
  const statusOf = async (exid: string): Promise<string> => {
    const { stdout } = await get().rhx(['get', SOCK, '--exid', exid]);
    const [line = ''] = stdout
      .split('\n')
      .filter((one) => one.includes(`─ ${exid} `));
    return /(kept|served|failed|absent).*$/.exec(line)?.[0] ?? '';
  };
  return {
    send,
    statusOf,
    untilIt: (exid: string, word: string): Promise<void> =>
      getUntilSoWithin(async () => (await statusOf(exid)).includes(word)),

    /** each line of the batches that the skill was handed */
    getAllReviewed: (): string[] =>
      get()
        .read('reviewed')
        .split('\n')
        .filter((line) => line !== ''),

    /** a call by hand, that has the one place there is till it is let go */
    takePlace: async () => {
      const repo = get();
      for (const name of ['up', 'go'])
        rmSync(join(repo.gitroot, name), { force: true });
      const over = repo.rhx(['git.review'], '{"exid":"hand:linger"}');
      await getUntilSoWithin(() => repo.read('up') !== '');
      return {
        letGo: async (): Promise<void> => {
          repo.put('go', []);
          expect((await over).exit).toEqual(0);
        },
      };
    },
  };
};

/**
 * .what = a skill that runs as an event comes, from a sender's one line to the word of what became of it
 */
describe('roles.triggs.socks.acceptance', () => {
  given('[case1] a sock whose skill takes one event at a time', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'triggs-socks',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({ filter: 'review' }),
      }),
    );
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);

    when('[t0] an event comes before any init', () => {
      then('it is refused, with the way to install it', async () => {
        const said = await sock.send('gh:0');
        expect(said.exit).toEqual(2);
        expect(said.stdout).toContain('"refused":"no-sock"');
        expect(said.stderr).toContain('rhx init');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
      });
    });

    when('[t1] one comes after it', () => {
      const said = useBeforeAll(async () => {
        const init = await repo.rhx(['init']);
        expect(init.exit).toEqual(0);
        expect(init.stdout).toContain(SOCK);
        return { ...(await sock.send('gh:1')), init };
      });

      then('the init before it said what it installed', () => {
        const { stdout } = said.init;
        expect(
          repo.asPlain(stdout.slice(stdout.indexOf('🔧 init'))),
        ).toMatchSnapshot();
      });
      then('it is kept, by one line on stdout', () => {
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        expect(said.stdout.trim()).toEqual('{"kept":"gh:1"}');
        expect(said.stdout).toMatchSnapshot();
      });
      then('its skill has it once, byte for byte, for the tree', async () => {
        await sock.untilIt('gh:1', 'served');
        expect(sock.getAllReviewed()).toEqual([
          '{"exid":"gh:1","kind":"review","body":{"pr":42}}',
        ]);
        expect(repo.read('whom')).toEqual('tree\n');
        expect(
          repo.getAllRecords().filter(({ kind }) => kind === 'invocation'),
        ).toMatchObject([
          {
            invoked: { skill: REVIEW, trigg: SOCK, invoke: 'rhx git.review' },
            outcome: { how: 'ended', exit: 0 },
            strike: null,
          },
        ]);
      });
      then('no one else on the box, and no network, can reach it', () => {
        const units = join(repo.home, '.config', 'systemd', 'user');
        const [unit = '', ...others] = repo
          .getAllUnits()
          .filter((name) => name.endsWith('.socket'));
        expect(others).toEqual([]);
        const listens = readFileSync(join(units, unit), 'utf8')
          .split('\n')
          .flatMap((line) => /^Listen\w+=(.*)$/.exec(line)?.[1] ?? []);
        const [at = '', ...more] = listens;
        expect(more).toEqual([]);
        const runtime = process.env['XDG_RUNTIME_DIR'] ?? '';
        const stat = statSync(at.replace('%t', runtime));
        expect(stat.isSocket()).toEqual(true);
        expect(stat.mode & 0o777).toEqual(0o600);
      });
      then('the same one again is a repeat, and runs naught', async () => {
        const again = await sock.send('gh:1');
        expect(again.exit).toEqual(0);
        expect(again.stdout.trim()).toEqual('{"repeat":"gh:1"}');
        expect(again.stdout).toMatchSnapshot();
        expect(sock.getAllReviewed()).toHaveLength(1);
      });
    });

    when('[t2] events come that it isn’t for, or that are not whole', () => {
      then('one of a different kind is let go', async () => {
        const said = await sock.send('gh:c', { kind: 'check' });
        expect(said.exit).toEqual(0);
        expect(said.stdout.trim()).toEqual('{"filtered":"gh:c"}');
        expect(said.stdout).toMatchSnapshot();
        expect(await sock.statusOf('gh:c')).toEqual('absent');
      });
      then('a person who types one at a terminal is told how', async () => {
        const terminal = await genTestTerminal({
          cwd: repo.gitroot,
          env: repo.env,
        });
        const call = `./node_modules/.bin/rhx set ${SOCK} --what @stdin`;
        const typed = '{"exid":"gh:typed","kind":"check","body":null}';
        terminal.type(call);
        await terminal.untilShown('or pipe it in');
        terminal.type(typed);
        terminal.press('ctrl-d');
        await terminal.untilShown('{"filtered":"gh:typed"}');
        const lines = terminal.getShown().split(/[\r\n]+/);
        terminal.end();
        expect(
          lines.filter((line) => line.startsWith('ℹ')).join('\n'),
        ).toMatchSnapshot();
      });
      then('each refusal says why, and is on record', async () => {
        const whole = { exid: 'gh:x', kind: 'review', body: null };
        const lines = {
          'no-exid': JSON.stringify({ ...whole, exid: undefined }),
          'no-body': JSON.stringify({ ...whole, body: undefined }),
          'no-kind': JSON.stringify({ ...whole, kind: undefined }),
          'bad-time': JSON.stringify({ ...whole, occurredAt: 'at noon' }),
          'too-large': JSON.stringify({ ...whole, body: 'x'.repeat(300_000) }),
        };
        for (const [cause, line] of Object.entries(lines)) {
          const said = await repo.rhx(['set', SOCK, '--what', '@stdin'], line);
          expect({ cause, exit: said.exit }).toEqual({ cause, exit: 2 });
          expect(said.stdout).toContain(`"refused":"${cause}"`);
          expect(said.stderr).toContain('not kept');
          expect(repo.asPlain(said.stderr)).toMatchSnapshot(cause);
        }
        const causes = repo
          .getAllRecords()
          .flatMap((one) => (one.kind === 'event-refused' ? [one.cause] : []));
        expect(causes).toEqual(['no-sock', ...Object.keys(lines)]);
        const ledger = await repo.rhx(['roles', 'mech', 'ledger']);
        expect(ledger.stdout).toContain('an event was refused, by too-large');
        expect(sock.getAllReviewed()).toHaveLength(1);
      });
    });

    when('[t3] its skill is full as one comes', () => {
      then('it waits, and is served as the place frees, by itself', async () => {
        const peer = await sock.takePlace();
        expect(await sock.send('gh:2')).toMatchObject({ exit: 0, stderr: '' });
        await sock.untilIt('gh:2', 'its role is full');
        expect(await sock.statusOf('gh:2')).toContain('kept');
        await peer.letGo();
        await sock.untilIt('gh:2', 'served');
        const strikes = repo.getAllRecords().filter((one) => one.strike);
        expect(strikes).toEqual([]);
      });
    });

    when('[t4] one fails at each try', () => {
      const said = useBeforeAll(async () => {
        await sock.send('gh:bad');
        await sock.untilIt('gh:bad', '1 of 3');

        // each wake after that is one try more: by an event, or by an init
        await sock.send('gh:3');
        await sock.untilIt('gh:bad', '2 of 3');
        await repo.rhx(['init']);
        await sock.untilIt('gh:bad', 'failed');
        return repo.rhx(['get', SOCK, '--exid', 'gh:bad']);
      });

      then('it is given up on, and those behind it go on', async () => {
        await sock.untilIt('gh:3', 'served');
        expect(said.stdout).toContain('3 tries · exit 1');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
        expect(repo.getAllRecords().filter((one) => one.strike)).toEqual([]);
      });
      then('what its last invocation wrote can be read', async () => {
        const [, slug = ''] = /--invocation (\S+)/.exec(said.stdout) ?? [];
        const words = await repo.rhx([
          ...['roles', 'mech', 'ledger', '--invocation', slug],
        ]);
        expect(words.stdout).toContain('the credential is locked');
      });
      then('once its cause is cured, `--again` has it served', async () => {
        repo.put('mended', []);
        const again = await repo.rhx([
          ...['set', SOCK, '--exid', 'gh:bad', '--again'],
        ]);
        expect(again).toMatchObject({ exit: 0, stderr: '' });
        expect(again.stdout).toContain('owed once more');
        await sock.untilIt('gh:bad', 'served');
      });
    });

    when('[t5] its skill can never take one', () => {
      then('it has one try, and a `del` has it told of no more', async () => {
        await sock.send('gh:never');
        await sock.untilIt('gh:never', 'failed');
        const status = await sock.statusOf('gh:never');
        expect(status).toMatch(/^failed · 1 .*· exit 2/);
        const del = await repo.rhx(['del', SOCK, '--exid', 'gh:never']);
        expect(del).toMatchObject({ exit: 0, stderr: '' });
        expect(repo.asPlain(del.stdout)).toMatchSnapshot();
        const seen = await repo.rhx(['get', SOCK, '--exid', 'gh:never']);
        expect(seen.stdout).toContain('dropped by');
      });
    });

    when('[t6] its skill is quarantined on it as one waits', () => {
      const quarantine = (verb: string, ...flags: string[]) =>
        repo.rhx([
          ...['roles', 'mech', 'quarantine', verb, '--skill', 'git.review'],
          ...['--trigg', SOCK, '--mode', 'apply', ...flags],
        ]);

      then('that one waits on, and a new one is refused', async () => {
        const peer = await sock.takePlace();
        await sock.send('gh:4');
        await sock.untilIt('gh:4', 'its role is full');
        const set = await quarantine('set', '--reason', 'it floods the log');
        expect(set.exit).toEqual(0);
        await peer.letGo();
        const said = await sock.send('gh:5');
        expect(said.exit).toEqual(2);
        expect(said.stdout).toContain('"refused":"quarantined"');
        expect(said.stderr).toContain('rhx roles mech quarantine del');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        expect(await sock.statusOf('gh:4')).toContain('kept');
      });
      then('its lift serves the one that waited, with no new one', async () => {
        expect((await quarantine('del')).exit).toEqual(0);
        await sock.untilIt('gh:4', 'served');
        expect(await sock.statusOf('gh:5')).toEqual('absent');
      });
    });

    when('[t7] it is asked how it goes', () => {
      then('each event is there, with what became of it', async () => {
        const said = await repo.rhx(['get', SOCK]);
        expect(said.exit).toEqual(0);
        expect(said.stdout).toContain('0 kept');
        expect(repo.asPlain(said.stdout)).toMatchSnapshot();
      });
      then('no process of this worktree is alive', async () => {
        await getUntilSoWithin(() => repo.getAllProcesses().length === 0);
        expect(repo.getAllProcesses()).toEqual([]);
      });
    });
  });

  given('[case2] a sock whose skill takes a hundred at once', () => {
    const repo = useBeforeAll(async () =>
      genTestRepoOfMechs({
        slug: 'triggs-socks-many',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({ limit: 100 }),
      }),
    );
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);
    const exids = Array.from({ length: 12 }, (_, n) =>
      n === 7 ? 'gh:bad' : `gh:${n}`,
    );
    const getCounts = async (): Promise<string> => {
      const { stdout } = await repo.rhx(['get', SOCK]);
      return /\d+ events, \d+ kept, \d+ failed/.exec(stdout)?.[0] ?? '';
    };
    const countRuns = (): number =>
      repo.read('whom').trim().split('\n').length;

    when('[t0] a bad one is among twelve that waited', () => {
      then('the rest are served, and it alone spends a try', async () => {
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        const peer = await sock.takePlace();
        for (const exid of exids)
          expect((await sock.send(exid)).exit).toEqual(0);
        await sock.untilIt('gh:11', 'its role is full');
        const linesBefore = sock.getAllReviewed().length;
        const runsBefore = countRuns();
        await peer.letGo();
        await getUntilSoWithin(
          async () => (await getCounts()) === '12 events, 1 kept, 0 failed',
        );
        await sock.untilIt('gh:bad', '1 of 3');

        // all at once, oldest first; then two by two; then the bad one and its peer, each alone
        const first = sock
          .getAllReviewed()
          .slice(linesBefore, linesBefore + 12)
          .flatMap((line) => [JSON.parse(line).exid]);
        expect(first).toEqual(exids);
        expect(countRuns() - runsBefore).toEqual(9);
      });
    });

    when('[t1] it is given up on, and its cause is cured', () => {
      then('one command serves each that failed', async () => {
        await repo.rhx(['init']);
        await sock.untilIt('gh:bad', '2 of 3');
        await repo.rhx(['init']);
        await sock.untilIt('gh:bad', 'failed');
        repo.put('mended', []);
        const said = await repo.rhx([
          ...['set', SOCK, '--status', 'failed', '--again'],
        ]);
        expect(said).toMatchObject({ exit: 0, stderr: '' });
        await sock.untilIt('gh:bad', 'served');
        expect(await getCounts()).toEqual('12 events, 0 kept, 0 failed');
      });
    });
  });

  given('[case3] two roles that read one sock', () => {
    const CREW_ROLE = {
      skills: { 'sail.log': 'cat >> sailed' },
      mech: [
        'triggs:',
        '  sock:',
        `    - source: rhx get ${SOCK} --output echo`,
        '      filter: null',
        '      invoke: rhx sail.log',
      ],
    };
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-roles',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      made.putRole(CREW, CREW_ROLE);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);
    const countSailed = (): number =>
      repo.read('sailed').split('"exid"').length - 1;

    when('[t0] an event comes', () => {
      then('each has it once', async () => {
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        await sock.send('gh:1');
        await getUntilSoWithin(
          () => sock.getAllReviewed().length === 1 && countSailed() === 1,
        );
      });
    });

    // as a checkout of a commit from before that file does
    const setAside = (): void => rmSync(join(repo.gitroot, CREW, 'mech.yml'));

    when('[t1] one comes as the file of one is not there', () => {
      then('its peer runs at once, and it once that is back', async () => {
        setAside();
        const said = await sock.send('gh:2');
        expect(said.stdout.trim()).toEqual('{"kept":"gh:2"}');
        await getUntilSoWithin(() => sock.getAllReviewed().length === 2);
        expect(countSailed()).toEqual(1);

        repo.put(join(CREW, 'mech.yml'), CREW_ROLE.mech);
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        await getUntilSoWithin(() => countSailed() === 2);
        expect(sock.getAllReviewed()).toHaveLength(2);
      });
      then('where it has a typo, it runs by its last whole words', async () => {
        repo.put(join(CREW, 'mech.yml'), ['triggs: [ {']);
        await sock.send('gh:typo');
        await getUntilSoWithin(
          () => sock.getAllReviewed().length === 3 && countSailed() === 3,
        );
        repo.put(join(CREW, 'mech.yml'), CREW_ROLE.mech);
      });
    });

    when('[t2] one goes with an event owed to it', () => {
      const getEvent = async (): Promise<string> =>
        (await repo.rhx(['get', SOCK, '--exid', 'gh:3'])).stdout;

      then('it reads failed, since its trigg is gone', async () => {
        setAside();
        await sock.send('gh:3');
        await getUntilSoWithin(() => sock.getAllReviewed().length === 4);
        rmSync(join(repo.gitroot, CREW), { recursive: true });
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        const said = await getEvent();
        expect(said).toContain('a trigg that is gone · failed');
        expect(repo.asPlain(said)).toMatchSnapshot();
      });
      then('it runs by an `--again` once that role is back', async () => {
        repo.putRole(CREW, CREW_ROLE);
        const again = ['set', SOCK, '--exid', 'gh:3', '--again'];
        const early = await repo.rhx(again);
        expect(early.exit).toEqual(2);
        expect(early.stderr).toContain('rhx init');

        expect((await repo.rhx(['init'])).exit).toEqual(0);
        expect((await repo.rhx(again)).exit).toEqual(0);
        await getUntilSoWithin(() => countSailed() === 4);
        await getUntilSoWithin(
          async () => !/· (kept|failed)( ·|$)/m.test(await getEvent()),
        );
        expect(sock.getAllReviewed()).toHaveLength(4);
      });
    });

    when('[t3] the skill of one is quarantined on it', () => {
      then('an event is kept, that one is named, and its peer runs', async () => {
        const set = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'set', '--skill', 'sail.log'],
          ...['--trigg', SOCK, '--reason', 'it floods the log'],
          ...['--mode', 'apply'],
        ]);
        expect(set.exit).toEqual(0);
        const said = await sock.send('gh:4');
        expect(said.exit).toEqual(0);
        expect(JSON.parse(said.stdout)).toEqual({
          kept: 'gh:4',
          skipped: ['skill://repo=.this/role=crew/skill=sail.log'],
        });
        expect(said.stderr).toContain('kept, and not for sail.log');
        await sock.untilIt('gh:4', 'served');
        expect(sock.getAllReviewed()).toHaveLength(5);
        expect(countSailed()).toEqual(4);
      });
    });
  });

  given('[case4] two clones that both read the sock', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-clones',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      /**
       * .mock = the claude on the PATH, a stub that stays up and takes a prompt
       * .why = a real one costs credit on each run, and what is asked here is what rhachet does around it
       * .real = clone.realbrain and hooks.dispatch.mech.realbrain, both acceptance suites beside this one
       */
      made.env.PATH = setupRichStubBrainPath({ dir: made.gitroot });
      return made;
    });
    const sock = asSockOf(() => repo);
    const serials = useBeforeAll(async () => {
      expect((await repo.rhx(['init', '--hooks'])).exit).toEqual(0);
      const enroll = async (slug: string): Promise<string> => {
        const said = await repo.rhx([
          ...['enroll', 'claude', '--as', `@:${slug}`],
          ...['--async', '--output', 'json'],
        ]);
        expect(said.exit).toEqual(0);
        return /"serial":\s*"([0-9a-f-]{36})"/.exec(said.stdout)?.[1] ?? '';
      };
      return { kai: await enroll('kai'), noa: await enroll('noa') };
    });
    afterAll(() => {
      endClonesBakedIn({
        repoDir: repo.gitroot,
        env: { HOME: repo.home, PATH: repo.env.PATH ?? '' },
      });
      repo.teardown();
    });
    const getAllWhom = (): string[] => repo.read('whom').trim().split('\n');

    when('[t0] an event of the tree’s comes', () => {
      then('its skill runs once, and not once a clone', async () => {
        await sock.send('gh:tree');
        await sock.untilIt('gh:tree', 'served');
        expect(getAllWhom()).toEqual(['tree']);
      });
    });

    when('[t1] one event is sent for each, by one exid', () => {
      then('each is served once, and its skill reads for whom', async () => {
        for (const slug of ['kai', 'noa']) {
          const said = await sock.send('gh:both', {
            flags: ['--for-clone', `@:${slug}`],
          });
          expect(said.stdout.trim()).toEqual('{"kept":"gh:both"}');
        }
        await getUntilSoWithin(() => getAllWhom().length === 3);
        expect(getAllWhom().slice(1).sort()).toEqual(
          [`@:${serials.kai}`, `@:${serials.noa}`].sort(),
        );
      });
      then('one for no clone here is refused', async () => {
        const said = await sock.send('gh:x', {
          flags: ['--for-clone', '@:nobody'],
        });
        expect(said.exit).toEqual(2);
      });
    });

    when('[t2] one exits before its event could run', () => {
      then('it reads failed, since no one is left to have it', async () => {
        const peer = await sock.takePlace();
        const sent = await sock.send('gh:late', {
          flags: ['--for-clone', '@:noa'],
        });
        expect(sent.exit).toEqual(0);
        await sock.untilIt('gh:late', 'its role is full');
        const exit = await repo.rhx([
          ...['clone', 'say', '@:noa', '--what', '/exit'],
        ]);
        expect(exit.exit).toEqual(0);
        await sock.untilIt('gh:late', 'the clone it was for is gone');
        expect(await sock.statusOf('gh:late')).toContain('failed');
        await peer.letGo();
        expect(getAllWhom()).toHaveLength(4);
      });
      then('the sock goes on for its peer', async () => {
        await sock.send('gh:after', { flags: ['--for-clone', '@:kai'] });
        await sock.untilIt('gh:after', 'served');
      });
    });
  });

  given('[case5] a skill with no wall, that hangs on an event', () => {
    // `hang` never ends by itself, till a file `cured` is there
    const HANGS = [
      GIT_REVIEW,
      'case "$all" in',
      '  *hang*) [ -e cured ] || { sleep 3000 & echo $! > child; wait; } ;;',
      'esac',
    ].join('\n');
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-hang',
        skills: { 'git.review': HANGS },
        mech: asMech({}),
      });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);

    when('[t0] a wall is written, and an init runs once it is past it', () => {
      const said = useBeforeAll(async () => {
        await sock.send('gh:hang');
        await getUntilSoWithin(() => repo.read('child').trim() !== '');
        const since = Date.now();
        const behind = await sock.send('gh:behind');
        const waits = await sock.statusOf('gh:behind');
        await getUntilSoWithin(() => Date.now() - since > 6_000);
        repo.put('cured', []);
        repo.putMech([
          'skills:',
          '  git.review: { budget: { time: { wall: PT5S } } }',
          ...asMech({}),
        ]);
        const init = await repo.rhx(['init']);
        return { behind, waits, init };
      });

      then('the one behind it was kept, and waited', () => {
        expect(said.behind.stdout.trim()).toEqual('{"kept":"gh:behind"}');
        expect(said.waits).toContain('kept');
      });
      then('the init ends it, with all it started', async () => {
        expect(said.init.exit).toEqual(0);
        expect(said.init.stdout).toContain(
          '1 invocation ended, past the time.wall',
        );
        const pid = repo.read('child').trim();
        expect(pid).toMatch(/^\d+$/);
        await getUntilSoWithin(() => !existsSync(`/proc/${pid}`));
      });
      then('it and the one behind are served, with no new event', async () => {
        await sock.untilIt('gh:hang', 'served');
        await sock.untilIt('gh:behind', 'served');
        const runs = repo
          .getAllRecords()
          .filter(({ kind }) => kind === 'invocation');
        expect(runs).toMatchObject([
          { outcome: { how: 'cancelled', cause: 'interrupted' }, strike: null },
          { outcome: { how: 'ended', exit: 0 }, strike: null },
          { outcome: { how: 'ended', exit: 0 }, strike: null },
        ]);
      });
      then('its event has used up no try', async () => {
        const { stdout } = await repo.rhx([
          ...['get', SOCK, '--exid', 'gh:hang', '--output', 'json'],
        ]);
        expect(stdout).toMatch(/"tries":\s*0\b/);
      });
    });
  });

  given('[case6] a sock that is taken out as events wait', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-out',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);
    const AGAIN = ['set', SOCK, '--status', 'failed', '--again'];

    /** what the first stop of a turn says, on either stream */
    const getStopWords = async (session: string): Promise<string> => {
      const said = await repo.fire('Stop', {
        session_id: `e1a7c0de-0000-4000-8000-${session}`,
        stop_hook_active: false,
      });
      return `${said.stdout}${said.stderr}`;
    };
    const expectRefused = async (exid: string): Promise<void> => {
      const since = performance.now();
      const said = await sock.send(exid);
      expect(said.exit).toEqual(2);
      expect(said.stdout).toContain('"refused":"no-sock"');

      // a sender waits 10 s for a sock that may be on its way, and this one isn't
      expect(performance.now() - since).toBeLessThan(9_000);
    };

    when('[t0] an init leaves socks out', () => {
      then('each reads failed, is told, and a new one is refused', async () => {
        const peer = await sock.takePlace();
        for (const exid of ['gh:1', 'gh:2'])
          expect((await sock.send(exid)).exit).toEqual(0);
        await sock.untilIt('gh:1', 'its role is full');
        const init = await repo.rhx(['init', '--mechs', '-socks']);
        expect(init.exit).toEqual(0);
        for (const exid of ['gh:1', 'gh:2'])
          expect(await sock.statusOf(exid)).toEqual("failed");
        const words = await getStopWords('000000000011');
        expect(words).toContain('2 events failed');
        expect(words).toContain(`rhx del ${SOCK} --status failed`);
        expect(words).toContain('rhx init --mechs socks');
        expect(words).toContain(`rhx ${AGAIN.join(' ')}`);
        expect(repo.asPlain(words)).toMatchSnapshot();
        await expectRefused('gh:new');
        await peer.letGo();
      });
      then('what the stop prints, run too soon, is refused', async () => {
        const said = await repo.rhx(AGAIN);
        expect(said).toMatchObject({ exit: 2, stdout: '' });
        expect(said.stderr).toContain('rhx init --mechs socks');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        for (const exid of ['gh:1', 'gh:2'])
          expect(await sock.statusOf(exid)).toEqual("failed");
      });
      then('a del settles one', async () => {
        const del = await repo.rhx(['del', SOCK, '--exid', 'gh:1']);
        expect(del).toMatchObject({ exit: 0, stderr: '' });
        expect(await getStopWords('000000000012')).toContain('1 event failed');
      });
      then('what the stop prints, in its order, serves the other', async () => {
        const one = ['set', SOCK, '--exid', 'gh:2', '--again'];
        expect((await repo.rhx(one)).exit).toEqual(2);
        const init = await repo.rhx(['init', '--mechs', 'socks']);
        expect(init.exit).toEqual(0);
        expect((await repo.rhx(AGAIN)).exit).toEqual(0);
        await sock.untilIt('gh:2', 'served');
        expect(await getStopWords('000000000013')).not.toContain('failed');

        // the one by hand, and then that one alone
        expect(sock.getAllReviewed()).toHaveLength(2);
      });
    });

    when('[t1] the repo forbids it', () => {
      const BAN = '.agent/budget.mech.yml';

      then('one it owed reads failed, and a new one is refused', async () => {
        const peer = await sock.takePlace();
        await sock.send('gh:3');
        await sock.untilIt('gh:3', 'its role is full');
        repo.put(BAN, [
          'triggs:',
          '  sock:',
          `    - source: ${SOCK}`,
          '      forbid: { reason: the lagoon is closed }',
        ]);
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        expect(await sock.statusOf('gh:3')).toEqual("failed");
        const words = await getStopWords('000000000014');
        expect(words).toContain('1 event failed');
        expect(words).toContain('let a role here have this sock again');
        const said = await repo.rhx(AGAIN);
        expect(said).toMatchObject({ exit: 2, stdout: '' });
        expect(said.stderr).toContain(`rhx del ${SOCK} --status failed`);
        await expectRefused('gh:new');
        await peer.letGo();
      });
      then('once it is allowed again, that one can be served', async () => {
        rmSync(join(repo.gitroot, BAN));
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        const again = ['set', SOCK, '--exid', 'gh:3', '--again'];
        expect((await repo.rhx(again)).exit).toEqual(0);
        await sock.untilIt('gh:3', 'served');
      });
    });
  });

  given('[case7] a sock that can’t say `kept`', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-unkept',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);
    const expectUnkept = (said: CliSaid): void => {
      expect(said).toMatchObject({ exit: 1, stdout: '' });
      expect(said.stderr).toContain('not known to be kept');
      expect(said.stderr).toContain('send it again');
      expect(repo.asPlain(said.stderr)).toMatchSnapshot();
    };

    when('[t0] its event can’t be written to disk', () => {
      then('its sender is told to send it again, and none runs', async () => {
        await sock.send('gh:1');
        await sock.untilIt('gh:1', 'served');
        const events = join(
          repo.gitroot,
          '.agent/.socks/github.events.ledger/tree',
        );
        chmodSync(events, 0o500);
        try {
          expectUnkept(await sock.send('gh:2'));
          expect(await sock.statusOf('gh:2')).toEqual('absent');
          expect(sock.getAllReviewed()).toHaveLength(1);
        } finally {
          chmodSync(events, 0o700);
        }
        expect((await sock.send('gh:3')).exit).toEqual(0);
        await sock.untilIt('gh:3', 'served');
      });
    });

    when('[t1] no one takes it, as when it has all the wakes it may', () => {
      then('its sender tries for 10 s, and is told so', async () => {
        const peer = await genSampleSockPeer({ onLine: () => 'close' });
        const link = join(repo.gitroot, '.agent/.socks/github.events.sock');
        rmSync(link);
        symlinkSync(peer.path, link);
        expectUnkept(await sock.send('gh:4'));
        expect(peer.heard.length).toBeGreaterThan(10);
        await peer.teardown();

        // an init has the link lead to its own socket again
        expect((await repo.rhx(['init'])).exit).toEqual(0);
        expect((await sock.send('gh:4')).stdout.trim()).toEqual(
          '{"kept":"gh:4"}',
        );
        await sock.untilIt('gh:4', 'served');
      });
    });
  });

  given('[case8] events that wait for longer than ten minutes', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-wait',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);

    /**
     * the first stop of a turn
     *
     * .note = while the role is full, each says that a hook of that role was skipped. so one that refuses naught is
     *   known by its exit, and not by an empty stderr
     */
    const stop = (session: string): Promise<CliSaid> =>
      repo.fire('Stop', {
        session_id: `e1a7c0de-0000-4000-8000-${session}`,
        stop_hook_active: false,
      });

    /** its slug and its age are by the box */
    const asAgeless = (words: string): string =>
      repo
        .asPlain(words)
        .replace(/· [\dwdhms. ]+ so far/g, '· <age> so far')
        .replace(/\b[0-9a-f]{8}-\d+-\d+\b/g, '<slug>');

    /** no test can wait that long, so the event's own file says that it came eleven minutes before it did */
    const setCameEarlier = (exid: string): void => {
      const path = `.agent/.socks/github.events.ledger/tree/${exid.replace(':', '%3A')}.json`;
      const event: { observedAt: IsoTimeStamp } = JSON.parse(repo.read(path));
      const observedAt = subDuration(event.observedAt, { minutes: 11 });
      repo.put(path, [JSON.stringify({ ...event, observedAt })]);
    };

    when('[t0] one waits for a place in its role', () => {
      then('a stop tells of it only past ten minutes', async () => {
        const peer = await sock.takePlace();
        await sock.send('gh:1');
        await sock.untilIt('gh:1', 'its role is full');
        const early = await stop('000000000021');
        expect(early.exit).not.toEqual(2);
        expect(early.stderr).not.toContain('not served');
        setCameEarlier('gh:1');
        const late = await stop('000000000022');

        // let go before it is judged, so that a word amiss leaves no one in that place
        await peer.letGo();
        expect(late.exit).toEqual(2);
        expect(late.stderr).toContain('1 event not served');
        expect(late.stderr).toContain("solve = raise its width");
        expect(asAgeless(late.stderr)).toMatchSnapshot();
      });
      then('once it is served, no stop does', async () => {
        await sock.untilIt('gh:1', 'served');
        const said = await stop('000000000023');
        expect(said).toMatchObject({ exit: 0, stderr: '' });
      });
    });

    when('[t1] one is at work for eleven minutes, with no wall', () => {
      then('a stop tells of it only once one waits behind it', async () => {
        for (const name of ['up', 'go'])
          rmSync(join(repo.gitroot, name), { force: true });
        await sock.send('gh:linger');
        await getUntilSoWithin(() => repo.read('up') !== '');
        setMechInvocationAged({
          ...{ gitroot: repo.gitroot, trigg: SOCK },
          by: 'PT11M',
        });

        // its own event isn't served yet either, and that one doesn't wait
        const alone = await stop('000000000024');
        expect(alone.exit).not.toEqual(2);
        expect(alone.stderr).not.toContain('time.wall');
        await sock.send('gh:behind');
        const late = await stop('000000000025');
        expect(late.exit).toEqual(2);
        expect(late.stderr).toContain('no time.wall');
        expect(late.stderr).toContain('1 event behind it');
        expect(asAgeless(late.stderr)).toMatchSnapshot();
      });
      then('once it is over, no stop does', async () => {
        repo.put('go', []);
        await sock.untilIt('gh:behind', 'served');
        const said = await stop('000000000026');
        expect(said).toMatchObject({ exit: 0, stderr: '' });
      });
    });
  });

  given('[case9] a skill that is full, beside one that exits 2', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-beside',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      made.putRole(CREW, {
        skills: { 'sail.log': 'cat >> sailed\nexit 2' },
        mech: [
          'triggs:',
          '  sock:',
          `    - source: rhx get ${SOCK} --output echo`,
          '      filter: null',
          '      invoke: rhx sail.log',
        ],
      });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);
    const getEvent = async (): Promise<string> =>
      (await repo.rhx(['get', SOCK, '--exid', 'gh:1'])).stdout;

    when('[t0] each is due one event', () => {
      then('one waits with no try used, and one reads failed', async () => {
        const peer = await sock.takePlace();
        expect((await sock.send('gh:1')).exit).toEqual(0);
        await getUntilSoWithin(async () => {
          const text = await getEvent();
          return text.includes('exit 2') && text.includes('its role is full');
        });
        const said = await getEvent();

        // a line per entry, below the event's own: `├─ skill://…/skill=sail.log · failed · 1 try · exit 2`
        const [, below = ''] = said.split(' gh:1 · ');
        const lineOf = (skill: string): string =>
          below
            .split('\n')
            .find((line) => line.includes(`/skill=${skill} · `)) ?? '';
        expect(lineOf('sail.log')).toContain('failed · 1 try · exit 2');
        expect(lineOf('git.review')).toContain('kept');
        expect(lineOf('git.review')).not.toMatch(/\d (try|tries)/);
        await peer.letGo();
        await getUntilSoWithin(() => repo.read('reviewed').includes('gh:1'));
        expect(repo.read('sailed').split('"exid"')).toHaveLength(2);
      });
    });
  });

  given('[case10] a sock past the room it has, or for a clone not there', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'triggs-socks-room',
        skills: { 'git.review': GIT_REVIEW },
        mech: asMech({}),
      });
      expect((await made.rhx(['init'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());
    const sock = asSockOf(() => repo);
    const LEDGER = '.agent/.socks/github.events.ledger';
    const asPath = (exid: string): string =>
      `${LEDGER}/tree/${exid.replace(':', '%3A')}.json`;

    /**
     * no test can send so many, so each is a copy of one that was sent, as a file of the ledger
     *
     * .note = the figure beside the dir is left out, so that the dir is what the sock counts
     */
    const putCopiesOf = (input: {
      from: string;
      exids: string[];
      line?: string;
      status: 'served' | 'kept';
    }): void => {
      const event = JSON.parse(repo.read(asPath(input.from)));
      mkdirSync(join(repo.gitroot, `${LEDGER}/tree.open`), { recursive: true });
      rmSync(join(repo.gitroot, `${LEDGER}/tree.count`), { force: true });
      for (const exid of input.exids) {
        const triggs = Object.fromEntries(
          Object.entries<object>(event.triggs).flatMap(([trigg8, at]) => [
            [trigg8, { ...at, status: input.status, tries: 0, cause: null }],
          ]),
        );
        repo.put(asPath(exid), [
          JSON.stringify({
            ...event,
            ...{ exid, triggs },
            ...(input.line ? { line: input.line } : {}),
          }),
        ]);
        if (input.status === 'kept')
          repo.put(`${LEDGER}/tree.open/${exid.replace(':', '%3A')}`, []);
      }
    };
    const delCopiesOf = (exids: string[]): void => {
      for (const exid of exids) {
        rmSync(join(repo.gitroot, asPath(exid)), { force: true });
        rmSync(
          join(repo.gitroot, `${LEDGER}/tree.open/${exid.replace(':', '%3A')}`),
          { force: true },
        );
      }
    };

    when('[t0] 120 events came this minute', () => {
      then('one more is refused, no one is struck, and it says when', async () => {
        // the minute is not to turn as the 120 are laid down
        await getUntilSoWithin(() => new Date().getSeconds() < 25);
        expect((await sock.send('gh:first')).exit).toEqual(0);
        await sock.untilIt('gh:first', 'served');
        const exids = Array.from({ length: 120 }, (_, n) => `gh:fill-${n}`);
        putCopiesOf({ from: 'gh:first', exids, status: 'served' });
        const said = await sock.send('gh:more');
        expect(said.exit).toEqual(2);
        expect(said.stdout).toContain('"refused":"too-many"');
        expect(said.stderr).toContain('not kept');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        expect(await sock.statusOf('gh:more')).toEqual('absent');
        expect(repo.getAllRecords().filter((one) => one.strike)).toEqual([]);
        delCopiesOf(exids);
      });
    });

    when('[t1] the events that wait have all the size there is', () => {
      then('one more is refused, and none that waits is lost', async () => {
        const peer = await sock.takePlace();
        const exids = ['gh:big-1', 'gh:big-2'];
        putCopiesOf({
          ...{ from: 'gh:first', exids, status: 'kept' },
          line: 'x'.repeat(5_400_000),
        });
        const said = await sock.send('gh:more');
        expect(said.exit).toEqual(2);
        expect(said.stdout).toContain('"refused":"sock-full"');
        expect(said.stderr).toContain('not kept');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        expect(await sock.statusOf('gh:more')).toEqual('absent');
        for (const exid of exids)
          expect(await sock.statusOf(exid)).toContain('kept');
        delCopiesOf(exids);
        await peer.letGo();
      });
    });

    when('[t2] an event is sent for a clone that is not there', () => {
      then('it is refused, and told who could have it', async () => {
        const said = await sock.send('gh:ghost', {
          flags: ['--for-clone', '@:0b5e55ed-0000-4000-8000-000000000000'],
        });
        expect(said.exit).toEqual(2);
        expect(said.stdout).toContain('"refused":"no-recipient"');
        expect(said.stderr).toContain('not kept');
        expect(repo.asPlain(said.stderr)).toMatchSnapshot();
        expect(await sock.statusOf('gh:ghost')).toEqual('absent');
      });
    });
  });
});
