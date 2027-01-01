import { given, then, useBeforeAll, when } from 'test-fns';

import {
  type CliSaid,
  genTestRepoOfMechs,
} from '@/blackbox/.test/infra/genTestRepoOfMechs';
import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';
import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

jest.setTimeout(420_000);

const MECH_YML = '.agent/repo=.this/role=any/mech.yml';

/** a skill that hangs while a file by its name is there, one that does its work, and a hook that may hang */
const SKILLS = {
  'tide.wait': '[ ! -e tide.wait.hangs ] || sleep 60\necho calm',
  'wax.board': 'echo waxed',
  'note.stop': '[ ! -e note.stop.hangs ] || sleep 60\nexit 0',
  'note.tool': '[ ! -e note.tool.hangs ] || sleep 60\nexit 0',
  'note.talk': '[ ! -e note.talk.hangs ] || sleep 60\nexit 0',
};

const MECH = [
  'budget:',
  '  per: { default: { time: { wall: PT2S } } }',
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onStop',
  '      filter: null',
  '      invoke: rhx note.stop',
  '    - source: hook://brain.onTool',
  '      filter: { what: Bash, when: after }',
  '      invoke: rhx note.tool',
  '    - source: hook://brain.onTalk',
  '      filter: null',
  '      invoke: rhx note.talk',
];

type Repo = ReturnType<typeof genTestRepoOfMechs>;

const SESSION = 'e1a7c0de-0000-4000-8000-000000000002';

const stop = (repo: Repo, at: 'first' | 'later'): Promise<CliSaid> =>
  repo.fire('Stop', { session_id: SESSION, stop_hook_active: at === 'later' });

const boot = (repo: Repo): Promise<CliSaid> =>
  repo.fire('SessionStart', { session_id: SESSION, source: 'startup' });

/** what an event said, on either stream, less the line that rhx puts above each skill it runs */
const asWords = (said: CliSaid): string =>
  `${said.stdout}${said.stderr}`.replace(
    /^\n🪨 run solid skill [^\n]+\n\n/u,
    '',
  );

/** whether that stop was refused, in either of the two forms claude reads */
const isRefused = (said: CliSaid): boolean =>
  said.exit === 2 || said.stdout.includes('"decision":"block"');

/**
 * .what = what a clone is told at its boot and its stops, till it is cured
 * .why = a skill that was struck, on a hook or by a peer, has no one to say so to. the one who can fix it has to hear
 *   it by the end of that turn, and no clone may be stopped for it twice
 */
describe('roles.mech.notices.acceptance', () => {
  given('[case1] a clone at work, and all is well', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-notices',
        skills: SKILLS,
        mech: MECH,
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());
    const setHangs = (skill: string): void => repo.put(`${skill}.hangs`, []);
    const setCalm = (skill: string): void =>
      rmSync(join(repo.gitroot, `${skill}.hangs`));

    when('[t0] it boots, works, and stops', () => {
      then('it is told naught', async () => {
        expect(asWords(await boot(repo))).toEqual('');
        expect((await repo.rhx(['wax.board'])).exit).toEqual(0);
        const said = await stop(repo, 'first');
        expect(said.exit).toEqual(0);
        expect(asWords(said)).toEqual('');
      });
    });

    // `after` is run ahead of its tool, till the brain's package tells the two events apart
    when('[t1] a hook on a tool call goes past its wall', () => {
      const said = useBeforeAll(async () => {
        setHangs('note.tool');
        const call = await repo.fire('PreToolUse', {
          session_id: SESSION,
          tool_name: 'Bash',
        });
        setCalm('note.tool');
        return {
          call,
          first: await stop(repo, 'first'),
          later: await stop(repo, 'later'),
          next: await stop(repo, 'first'),
        };
      });

      then('ahead of its tool it is a guard, so that call is denied', () => {
        expect(said.call.exit).toEqual(2);
        expect(said.call.stderr).toContain('guard gave no verdict');
        expect(said.call.stderr).toContain('time.wall');
      });
      then('the next stop is refused with it', () => {
        expect(isRefused(said.first)).toEqual(true);
        expect(asWords(said.first)).toContain('note.tool');
        expect(repo.asPlain(asWords(said.first))).toMatchSnapshot();
      });
      then('and none after it speaks of it', () => {
        for (const one of [said.later, said.next]) {
          expect(isRefused(one)).toEqual(false);
          expect(asWords(one)).toEqual('');
        }
      });
    });

    when('[t1.1] a plain hook goes past its wall, and it is no stop', () => {
      const said = useBeforeAll(async () => {
        setHangs('note.talk');
        const talk = await repo.fire('UserPromptSubmit', {
          session_id: SESSION,
          prompt: 'how is the surf?',
        });
        setCalm('note.talk');
        return {
          talk,
          first: await stop(repo, 'first'),
          later: await stop(repo, 'later'),
        };
      });

      then('the turn goes on, and the person sees one line of it', () => {
        expect(said.talk).toMatchObject({ exit: 201, stdout: '' });
        expect(said.talk.stderr.trimEnd().split('\n')).toHaveLength(1);
        expect(said.talk.stderr).toContain('note.talk');
        expect(said.talk.stderr).toContain('time.wall');
        expect(repo.asPlain(said.talk.stderr)).toMatchSnapshot();
      });
      then('the next stop has the rest of it, once', () => {
        expect(isRefused(said.first)).toEqual(true);
        expect(asWords(said.first)).toContain('note.talk');
        expect(asWords(said.first)).toContain('strike = 1 of 3');
        expect(asWords(said.later)).toEqual('');
      });
    });

    when('[t2] a stop hook goes past its own', () => {
      then('that very stop is refused, and says so', async () => {
        setHangs('note.stop');
        const said = await stop(repo, 'first');
        setCalm('note.stop');
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain('note.stop');
        expect(isRefused(await stop(repo, 'later'))).toEqual(false);
      });
    });

    when('[t3] a skill strikes out', () => {
      const said = useBeforeAll(async () => {
        setHangs('tide.wait');
        for (const _ of [1, 2, 3]) await repo.rhx(['tide.wait']);
        setCalm('tide.wait');
        return {
          boot: await boot(repo),
          first: await stop(repo, 'first'),
          later: await stop(repo, 'later'),
          next: await stop(repo, 'first'),
        };
      });

      then('a boot names it, and goes on', () => {
        expect(said.boot.exit).toEqual(0);
        expect(asWords(said.boot)).toContain('tide.wait');
        expect(repo.asPlain(asWords(said.boot))).toMatchSnapshot();
      });
      then('each turn is told once, with the command that lifts it', () => {
        expect(isRefused(said.first)).toEqual(true);
        expect(asWords(said.first)).toContain('quarantine del');
        expect(isRefused(said.later)).toEqual(false);
        expect(isRefused(said.next)).toEqual(true);
        expect(repo.asPlain(asWords(said.next))).toMatchSnapshot();
      });
      then('a clone enrolled with -p is told naught', async () => {
        repo.env['RHACHET_CLONE_LEAF'] = '1';
        const leaf = {
          boot: await boot(repo),
          stop: await stop(repo, 'first'),
        };
        delete repo.env['RHACHET_CLONE_LEAF'];
        expect(asWords(leaf.boot)).toEqual('');
        expect(leaf.stop.exit).toEqual(0);
        expect(asWords(leaf.stop)).toEqual('');
      });
      then('once snoozed, a boot alone names it', async () => {
        const snooze = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'snooze'],
          ...['--skill', 'tide.wait', '--trigg', 'call'],
          ...['--for', 'PT15M', '--reason', 'kai is on it'],
        ]);
        expect(snooze).toMatchObject({ exit: 0, stderr: '' });
        expect(asWords(await stop(repo, 'first'))).toEqual('');
        const booted = await boot(repo);
        expect(asWords(booted)).toContain('kai is on it');
        expect(repo.asPlain(asWords(booted))).toMatchSnapshot();
      });
      then('once lifted, no one is told', async () => {
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del', '--skill', 'tide.wait'],
          ...['--trigg', 'call', '--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
        expect((await repo.rhx(['tide.wait'])).exit).toEqual(0);
        expect(asWords(await boot(repo))).toEqual('');
        expect(asWords(await stop(repo, 'first'))).toEqual('');
      });
    });

    when('[t4] someone sets one by hand', () => {
      then('it is told once, with who and why, and not each turn', async () => {
        const set = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'set', '--skill', 'wax.board'],
          ...['--reason', 'the wax is off', '--mode', 'apply'],
        ]);
        expect(set.exit).toEqual(0);
        const first = await stop(repo, 'first');
        expect(isRefused(first)).toEqual(true);
        expect(asWords(first)).toContain('the wax is off');
        expect(asWords(await stop(repo, 'first'))).toEqual('');
        const lift = await repo.rhx([
          ...['roles', 'mech', 'quarantine', 'del', '--skill', 'wax.board'],
          ...['--mode', 'apply'],
        ]);
        expect(lift.exit).toEqual(0);
      });
    });

    when('[t5] a typo lands within a turn', () => {
      then('the next stop tells it, once, till it is fixed', async () => {
        const sound = repo.read(MECH_YML);
        await stop(repo, 'first');
        repo.putMech(['budgit: {}', ...MECH]);
        const told = await stop(repo, 'later');
        expect(isRefused(told)).toEqual(true);
        expect(asWords(told)).toContain('budgit');
        expect(isRefused(await stop(repo, 'later'))).toEqual(false);
        repo.put(MECH_YML, [sound.trimEnd()]);
        expect(asWords(await stop(repo, 'first'))).toEqual('');
      });
    });

    when('[t6] the shell of the clone leaves a process alive', () => {
      then('the person is told, with its kill, and the stop goes on', async () => {
        const { serial } = await genSampleCloneOndisk({
          repoPath: repo.gitroot,
          serial: randomUUID(),
          slug: null,
          socketEligible: false,
        });
        repo.env[CLONE_ENV_KEYS.serial] = serial;
        const shell = spawnSync(
          'bash',
          ['-c', 'nohup sleep 307 < /dev/null > /dev/null 2>&1 & echo $!'],
          { cwd: repo.gitroot, env: repo.env },
        );
        const pid = Number(shell.stdout.toString('utf8').trim());

        // it is ended here whatever comes of the stop, and a stop never ends it: the kill throws where it is gone
        const told = await stop(repo, 'first').finally(() =>
          process.kill(pid, 'SIGKILL'),
        );
        const next = await stop(repo, 'first');
        delete repo.env[CLONE_ENV_KEYS.serial];

        expect(told).toMatchObject({ exit: 0, stderr: '' });
        const json: Record<string, unknown> = JSON.parse(told.stdout);
        expect(Object.keys(json)).toEqual(['systemMessage']);
        expect(json['systemMessage']).toContain('sleep 307');
        expect(json['systemMessage']).toContain(`kill ${pid}`);
        expect(
          repo.asPlain(told.stdout).split(String(pid)).join('<pid>'),
        ).toMatchSnapshot();
        expect(asWords(next)).toEqual('');
      });
    });
  });

  given('[case2] a repo with a budget, whose roles have no hook', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-notices-hookless',
        skills: { 'tide.wait': SKILLS['tide.wait'] },
        mech: MECH.slice(0, MECH.indexOf('triggs:')),
      });
      await made.rhx(['init']);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] all is well', () => {
      then('a stop is told naught', async () => {
        expect(await stop(repo, 'first')).toEqual({
          exit: 0,
          stdout: '',
          stderr: '',
        });
      });
    });

    when('[t1] a skill strikes out', () => {
      then('the next stop is refused with it all the same', async () => {
        repo.put('tide.wait.hangs', []);
        for (const _ of [1, 2, 3]) await repo.rhx(['tide.wait']);
        const said = await stop(repo, 'first');
        expect(isRefused(said)).toEqual(true);
        expect(asWords(said)).toContain('quarantine del');
      });
    });
  });

  given('[case3] a disk that takes no write', () => {
    const repo = useBeforeAll(async () => {
      const made = genTestRepoOfMechs({
        slug: 'mech-notices-disk',
        skills: { 'tide.wait': SKILLS['tide.wait'] },
        mech: MECH.slice(0, MECH.indexOf('triggs:')),
      });
      await made.rhx(['init']);
      expect((await made.rhx(['tide.wait'])).exit).toEqual(0);
      return made;
    });
    afterAll(() => repo.teardown());

    when('[t0] a skill goes past its wall', () => {
      const said = useBeforeAll(async () => {
        repo.put('tide.wait.hangs', []);
        const shut = [
          join(repo.gitroot, MECH_CACHE_DIR),
          join(repo.home, '.rhachet', 'ledger'),
        ];
        for (const dir of shut) chmodSync(dir, 0o500);
        const files = readdirSync(shut[1] ?? '').flatMap((name) => [
          join(shut[1] ?? '', name),
        ]);
        for (const file of files) chmodSync(file, 0o400);
        const call = await repo.rhx(['tide.wait']);
        for (const file of files) chmodSync(file, 0o600);
        for (const dir of shut) chmodSync(dir, 0o700);
        return {
          call,
          first: await stop(repo, 'first'),
          next: await stop(repo, 'first'),
        };
      });

      then('it is ended all the same, and names what was lost', () => {
        expect(said.call.exit).toEqual(201);
        expect(said.call.stderr).toContain('strike could not be written');
        expect(repo.asPlain(said.call.stderr)).toMatchSnapshot();
      });
      then('the next stop tells of it, once', () => {
        expect(asWords(said.first)).toContain('could not be written');
        expect(asWords(said.next)).not.toContain('could not be written');
      });
    });
  });
});
