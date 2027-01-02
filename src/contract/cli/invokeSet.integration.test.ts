import { now as getNow } from 'iso-time';
import { given, then, useBeforeAll, useThen, when } from 'test-fns';

import { genSampleMechRecord } from '@src/.test/assets/genSampleMechRecord';
import { genSampleMechSockEvent } from '@src/.test/assets/genSampleMechSockEvent';
import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { execCliVerbWithin } from '@src/.test/infra/execCliVerbWithin';
import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { genSampleSockPeer } from '@src/.test/infra/genSampleSockPeer';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';
import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import { daoMechSockLink } from '@src/access/daos/daoMechSockLink';
import type { MechSockEventAtTrigg } from '@src/domain.objects/mech/MechSockEventRecord';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import { asMechUnitTexts } from '@src/domain.operations/mech/triggs/units/asMechUnitTexts';
import { CLONE_ENV_KEYS } from '@src/utils/cloneEnvKeys';

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { invokeDel } from './invokeDel';
import { invokeGet } from './invokeGet';
import { invokeRolesMechQuarantine } from './invokeRolesMechQuarantine';
import { invokeRolesTriggs } from './invokeRolesTriggs';
import { invokeSet } from './invokeSet';

jest.setTimeout(60_000);

const SOCK = 'sock://github.events' as const;
const TRIGG8 = 'aaaaaaaa';

/** the serial of a clone that was here once */
const GONE = '00000000-0000-4000-8000-000000000001';
const OWN = [
  'triggs:',
  '  sock:',
  `    - source: rhx get ${SOCK} --output echo`,
  '      filter: null',
  '      invoke: rhx say.hello',
];
const EVENT = '{"exid":"gh:9","kind":"review","body":null}';
const KINDS = {
  'gh:k1': 'review',
  'gh:k2': 'review_comment',
  'gh:k3': 'check',
};
const envWas = { ...process.env };

/** a repo whose sock is installed, with someone at it who answers as the test says */
const useRepo = (slug: string, own = OWN, filter: string | null = null) => {
  const made = useBeforeAll(async () => {
    const gate = await genSampleMechGate({ slug, files: { own } });
    const { gitroot } = gate.repo;
    mkdirSync(join(gitroot, '.git'));
    process.env = { ...envWas, ...gate.env };
    const { tree } = genMechTreePlaces({ gitroot });
    const units = join(gate.home, '.config', 'systemd', 'user');
    mkdirSync(units, { recursive: true });
    const trigg = genSampleMechTriggInstalled({
      trigg8: TRIGG8,
      of: genSampleMechTriggDeclared({ filter }),
    });
    for (const { name, text } of asMechUnitTexts({
      tree,
      unit: { kind: 'sock', trigg: SOCK, triggs: [trigg] },
      path: '/bin',
    }))
      writeFileSync(join(units, name), text);
    const says = { reply: 'heard' };
    const peer = await genSampleSockPeer({ onLine: () => says.reply });
    daoMechSockLink.set.upsert({
      tree: tree.tree,
      trigg: SOCK,
      target: peer.path,
    });
    return { gate, gitroot, peer, says };
  });
  afterAll(async () => {
    await made.peer.teardown();
    made.gate.teardown();
    process.env = envWas;
  });
  const put = (
    exid: string,
    status: MechSockEventAtTrigg['status'],
    of: Partial<MechSockEventAtTrigg> = {},
  ): void =>
    daoMechSockEvent.set.upsert({
      tree: made.gitroot,
      event: genSampleMechSockEvent({
        ...{ exid, trigg8: TRIGG8, status },
        of: {
          triggs: {
            [TRIGG8]: {
              ...{ status, tries: status === 'failed' ? 3 : 0 },
              cause: status === 'failed' ? 'exit 1' : null,
              ...{ invocation: null, ...of },
            },
          },
        },
      }),
    });
  return {
    made,
    put,
    statusOf: (exid: string): string => {
      const event = daoMechSockEvent.get.one({
        ...{ tree: made.gitroot, trigg: SOCK, clone: null, exid },
      });
      const at = event?.triggs[TRIGG8];
      return `${at?.status} ${at?.tries} ${event?.dropped ? 'dropped' : '-'}`;
    },
    exec: async (args: string[], cwd = made.gitroot) => {
      const said = await execCliVerbWithin({
        ...{ args, cwd },
        env: { [CLONE_ENV_KEYS.serial]: '' },
        register: (program) => {
          invokeGet({ program });
          invokeSet({ program });
          invokeDel({ program });
          const command = program.command('roles');
          invokeRolesTriggs({ command });
          invokeRolesMechQuarantine({ mechCommand: command.command('mech') });
        },
      });
      const asPlain = (text: string): string =>
        text
          .split(made.gitroot)
          .join('<tree>')
          .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>');
      return {
        ...said,
        ...{ stdout: asPlain(said.stdout) },
        ...{ stderr: asPlain(said.stderr) },
      };
    },
  };
};

const LONG = {
  get: ['roles', 'triggs', 'socks', 'event', 'get', '--from-sock', SOCK],
  set: ['roles', 'triggs', 'socks', 'event', 'set', '--into-sock', SOCK],
  del: ['roles', 'triggs', 'socks', 'event', 'del', '--from-sock', SOCK],
};

describe('rhx set | get | del sock://', () => {
  given('[case1] a publisher sends an event', () => {
    const at = useRepo('verb-set');

    when('[t0] it is kept', () => {
      then('stdout has the reply alone, in either form', async () => {
        at.made.says.reply = '{"kept":"gh:9"}';
        for (const words of [['set', SOCK], LONG.set])
          expect(await at.exec([...words, '--what', EVENT])).toEqual({
            ...{ stdout: '{"kept":"gh:9"}', stderr: '', status: 0 },
          });
        expect(at.made.peer.heard).toEqual([EVENT, EVENT]);
      });
      then('one it was skipped for is told apart, on stderr', async () => {
        at.made.says.reply =
          '{"kept":"gh:9","skipped":["skill://repo=.this/role=any/skill=say.hello"]}';
        const said = await at.exec(['set', SOCK, '--what', EVENT]);
        expect(said.status).toEqual(0);
        expect(said.stderr).toMatchSnapshot();
      });
    });

    when('[t1] it is turned away', () => {
      then('the reply says why, and a person is told the fix', async () => {
        at.made.says.reply =
          '{"refused":"quarantined","by":["skill://repo=.this/role=any/skill=say.hello"]}';
        const ofPair = ['--skill', 'say.hello', '--trigg', SOCK];
        const quarantine = (verb: string, more: string[] = []) =>
          at.exec([
            ...['roles', 'mech', 'quarantine', verb],
            ...ofPair,
            ...more,
            ...['--mode', 'apply'],
          ]);
        const made = await quarantine('set', ['--reason', 'it floods the log']);
        expect(made.status).toEqual(0);
        const said = await at.exec(['set', SOCK, '--what', EVENT]);
        expect(said.status).toEqual(2);
        expect(said.stdout).toContain('"refused":"quarantined"');
        expect(said.stderr).toContain('not kept');
        expect(said.stderr).toMatchSnapshot();

        // the reply was made before someone lifted it: there is naught to lift by now
        expect((await quarantine('del')).status).toEqual(0);
        const later = await at.exec(['set', SOCK, '--what', EVENT]);
        expect(later.stderr).toContain('it was lifted since: send it again');
      });
      then('one with no body is never sent', async () => {
        const count = at.made.peer.heard.length;
        const said = await at.exec(['set', SOCK, '--what', '{"exid":"gh:1"}']);
        expect(said.status).toEqual(2);
        expect(said.stdout).toEqual('{"refused":"no-body"}');
        expect(said.stderr).toMatchSnapshot();
        expect(at.made.peer.heard).toHaveLength(count);
      });
    });

    when('[t2] it is asked in a way that fits no event', () => {
      then('each is refused, with the way out', async () => {
        const asks = [
          ['set', 'cron://PT1H', '--what', EVENT],
          ['set', SOCK],
          ['set', SOCK, '--what', EVENT, '--again'],
          ['set', SOCK, '--what', EVENT, '--exid', 'gh:9'],
          ['set', SOCK, '--again'],
          ['del', SOCK],
          ['del', SOCK, '--status', 'kept'],
          ['get', 'cron://PT1H', '--exid', 'gh:9'],
          ['del', SOCK, '--exid', 'gh:9', '--status', 'failed'],
          ['get', SOCK, '--for-tree', '/nowhere'],
          ['get', SOCK, '--limit', '0'],
          ['set', SOCK, '--what', EVENT, '--for-clone', '@:nobody'],
        ];
        const said: string[] = [];
        for (const args of asks) {
          const { status, stdout, stderr } = await at.exec(args);
          expect({ args, status, stdout }).toEqual({
            ...{ args, status: 2, stdout: '' },
          });
          said.push(`$ rhx ${args.join(' ')}\n${stderr}`);
        }
        expect(said.join('\n\n')).toMatchSnapshot();
      });
    });

    when('[t3] its sock is full, or no one takes it in time', () => {
      then('past a rate or a size, it is told which', async () => {
        const words = { 'too-many': 'EVENT/min 120', 'sock-full': 'MiB 10' };
        for (const [cause, limit] of Object.entries(words)) {
          at.made.says.reply = `{"refused":"${cause}"}`;
          const said = await at.exec(['set', SOCK, '--what', EVENT]);
          expect(said).toMatchObject({
            ...{ status: 2, stdout: `{"refused":"${cause}"}` },
          });
          expect(said.stderr).toContain(limit);
          expect(said.stderr).toContain('keep it');
          expect(said.stderr).toContain('not kept');
          expect(said.stderr).toMatchSnapshot();
        }
      });
      then('with no clone to take it, it is told who could', async () => {
        at.made.says.reply = '{"refused":"no-recipient"}';
        const said = await at.exec(['set', SOCK, '--what', EVENT]);
        expect(said).toMatchObject({
          ...{ status: 2, stdout: '{"refused":"no-recipient"}' },
        });
        expect(said.stderr).toContain('not kept');
        expect(said.stderr).toMatchSnapshot();
      });
      then('with no reply, it is told to send it again', async () => {
        at.made.says.reply = 'close';
        const count = at.made.peer.heard.length;
        const said = await at.exec(['set', SOCK, '--what', EVENT]);
        expect(said).toMatchObject({ status: 1, stdout: '' });
        expect(said.stderr).toContain('not known to be kept');
        expect(said.stderr).toContain('send it again');
        expect(at.made.peer.heard.length).toBeGreaterThan(count + 10);
      });
    });
  });

  given('[case2] a skill that is quarantined as an event waits for it', () => {
    const at = useRepo('verb-lift');
    const verb = ['roles', 'mech', 'quarantine'];
    const lift = (trigg: string): string[] => [
      ...[...verb, 'del', '--skill', 'say.hello'],
      ...['--trigg', trigg, '--mode', 'apply'],
    ];
    beforeAll(async () => {
      for (const trigg of [SOCK, 'call'])
        await at.exec([
          ...[...verb, 'set', '--skill', 'say.hello', '--trigg', trigg],
          ...['--reason', 'it thrashes the disk', '--mode', 'apply'],
        ]);
      at.put('gh:1', 'kept');
    });

    when('[t0] it is lifted', () => {
      then('its sock is asked at once, and by no lift of another', async () => {
        expect(await at.exec(lift('call'))).toMatchObject({ status: 0 });
        expect(at.made.peer.heard).toEqual([]);
        expect(await at.exec(lift(SOCK))).toMatchObject({ status: 0 });
        expect(at.made.peer.heard).toEqual(['']);
      });
    });
  });

  given('[case3] a sock with events that failed, and others', () => {
    const at = useRepo('verb-again');
    beforeAll(() => {
      at.put('gh:ok', 'served');
      at.put('gh:owed', 'kept', { cause: 'unseen' });
      at.put('gh:bad1', 'failed', { invocation: 'a-1-1' });
      at.put('gh:bad2', 'failed');
      at.put('gh:bad3', 'failed');
    });

    when('[t0] it is looked at', () => {
      then('each event is there, by either form, and by field', async () => {
        const short = await at.exec(['get', SOCK]);
        expect(short.stderr).toEqual('');
        expect(short.stdout).toContain('gh:bad1');
        expect(short.stdout).toMatchSnapshot();
        expect(await at.exec(LONG.get)).toEqual(short);
        const { stdout } = await at.exec(['get', SOCK, '--output', 'json']);
        expect(stdout).toMatchSnapshot();
        const { events, recipients } = JSON.parse(stdout);
        expect(events).toHaveLength(5);
        expect(
          events.find(({ exid }: { exid: string }) => exid === 'gh:bad1'),
        ).toMatchObject({ status: 'failed', cause: 'exit 1', tries: 3 });

        // its room is counted by the line alone, as the limit is
        const owed = '{"exid":"gh:owed","body":null}';
        expect(recipients[0].bytes).toEqual(owed.length);
      });
      then('one that is not there is absent by field too', async () => {
        const { status, stdout } = await at.exec([
          ...['get', SOCK, '--output', 'json', '--exid', 'gh:none'],
        ]);
        expect(status).toEqual(0);
        expect(stdout).toMatchSnapshot();
        expect(JSON.parse(stdout).events).toEqual([
          { exid: 'gh:none', status: 'absent' },
        ]);
      });
      then('one, or those that failed, can be asked for alone', async () => {
        const failed = await at.exec(['get', SOCK, '--status', 'failed']);
        expect(failed.stdout).not.toContain('gh:ok');
        expect(failed.stdout).toMatchSnapshot();
        const one = await at.exec(['get', SOCK, '--exid', 'gh:none']);
        expect(one.stdout).toContain('gh:none · absent');
        expect(one.status).toEqual(0);
        expect(one.stdout).toMatchSnapshot();
      });
      then('a part says what was picked, and that it is a part', async () => {
        const few = await at.exec(['get', SOCK, '--limit', '2']);
        expect(few.status).toEqual(0);
        expect(few.stdout).toContain(
          'the latest 2 are listed · --limit 10 lists more',
        );
        expect(few.stdout).toMatchSnapshot();
        const none = await at.exec(['get', SOCK, '--kind', 'tide|swell']);
        expect(none.status).toEqual(0);
        expect(none.stdout).toContain(`get ${SOCK} --kind 'tide|swell'`);
        expect(none.stdout).toContain('none that fits');
        expect(none.stdout).toMatchSnapshot();
      });
      then('echo prints the lines, and changes none', async () => {
        const said = await at.exec([
          ...['get', SOCK, '--output', 'echo'],
          ...['--exid', 'gh:owed'],
        ]);
        expect(said.stdout).toEqual('{"exid":"gh:owed","body":null}');
        expect(at.statusOf('gh:owed')).toEqual('kept 0 -');
      });
      then('echo of one that is not there says so, exit 2', async () => {
        const said = await at.exec([
          ...['get', SOCK, '--output', 'echo'],
          ...['--exid', 'gh:none'],
        ]);
        expect(said).toMatchObject({ status: 2, stdout: '' });
        expect(said.stderr).toContain('gh:none');
        expect(said.stderr).toMatchSnapshot();
      });
      then('a kind is a regex over the whole of it', async () => {
        const ofKind = async (kind: string): Promise<string[]> => {
          const args = ['get', SOCK, '--output', 'json', '--kind', kind];
          const said = await at.exec(args);
          expect(said.stderr).toEqual('');
          const { events } = JSON.parse(said.stdout);
          return events.flatMap(({ exid }: { exid: string }) => [exid]).sort();
        };
        for (const [exid, kind] of Object.entries(KINDS))
          daoMechSockEvent.set.upsert({
            tree: at.made.gitroot,
            event: genSampleMechSockEvent({
              ...{ exid, trigg8: TRIGG8, status: 'served', of: { kind } },
            }),
          });
        expect(await ofKind('review')).toEqual(['gh:k1']);
        expect(await ofKind('review|check')).toEqual(['gh:k1', 'gh:k3']);
        expect(await ofKind('review.*')).toEqual(['gh:k1', 'gh:k2']);
        const said = await at.exec(['get', SOCK, '--kind', 'review(']);
        expect(said).toMatchObject({ status: 2, stdout: '' });
        expect(said.stderr).toMatchSnapshot();
        for (const exid of Object.keys(KINDS))
          daoMechSockEvent.del({
            ...{ tree: at.made.gitroot, trigg: SOCK, clone: null, exid },
          });
      });
      then('it reads the same from another worktree', async () => {
        const here = await at.exec(['get', SOCK]);
        const there = await at.exec(
          ['get', SOCK, '--for-tree', at.made.gitroot],
          process.cwd(),
        );
        expect(there.stderr).toEqual('');
        expect(here.stdout).toContain('gh:bad1');

        // the same report, but for the tree that its commands name
        const saidThere = there.stdout.split(' --for-tree <tree>').join('');
        expect(saidThere).toEqual(here.stdout);
      });
    });

    when('[t1] one that failed is asked for again', () => {
      then('it is owed with all its tries, and its sock is asked', async () => {
        at.made.says.reply = 'heard';
        const said = await at.exec([
          ...['set', SOCK, '--exid', 'gh:bad1', '--again'],
        ]);
        expect(said.stderr).toEqual('');
        expect(said.stdout).toMatchSnapshot();
        expect(at.statusOf('gh:bad1')).toEqual('kept 0 -');
        expect(at.made.peer.heard).toEqual(['']);
      });
      then(
        'one that is owed, that ran well, or is not there: why',
        async () => {
          const said: string[] = [];
          for (const exid of ['gh:owed', 'gh:ok', 'gh:none']) {
            const { status, stderr } = await at.exec([
              ...['set', SOCK, '--exid', exid, '--again'],
            ]);
            expect(status).toEqual(2);
            said.push(stderr);
          }
          expect(said.join('\n\n')).toMatchSnapshot();
          expect(at.made.peer.heard).toHaveLength(1);
        },
      );
    });

    when('[t2] one that failed is dropped', () => {
      then('it is told of no more, and twice is once', async () => {
        const args = ['del', SOCK, '--exid', 'gh:bad2'];
        const said = await at.exec(args);
        expect(said.stderr).toEqual('');
        expect(said.stdout).toMatchSnapshot();
        expect(await at.exec([...LONG.del, '--exid', 'gh:bad2'])).toEqual(said);
        expect(at.statusOf('gh:bad2')).toEqual('failed 3 dropped');
      });
      then('one that a skill has yet to run is not', async () => {
        const said = await at.exec(['del', SOCK, '--exid', 'gh:owed']);
        expect(said.status).toEqual(2);
        expect(said.stderr).toMatchSnapshot();
        expect(at.statusOf('gh:owed')).toEqual('kept 0 -');
      });
      then('one that ran well has naught to drop, and says so', async () => {
        const said = await at.exec(['del', SOCK, '--exid', 'gh:ok']);
        expect(said).toMatchObject({ status: 0, stderr: '' });
        expect(said.stdout).toContain('naught to drop, since it ran well');
        expect(said.stdout).toMatchSnapshot();
        expect(at.statusOf('gh:ok')).toEqual('served 0 -');
      });
      then('one that is not on the sock is refused, and named', async () => {
        const said = await at.exec(['del', SOCK, '--exid', 'gh:none']);
        expect(said.status).toEqual(2);
        expect(said.stdout).toEqual('');
        expect(said.stderr).toMatchSnapshot();
      });
    });

    when('[t3] each that failed is asked for again, with no one there', () => {
      then('the rest are owed, and it says the sock is silent', async () => {
        await at.made.peer.teardown();
        const said = await at.exec([
          'set',
          SOCK,
          '--status',
          'failed',
          '--again',
        ]);
        expect(said.status).toEqual(0);
        expect(said.stdout).toMatchSnapshot();
        expect(at.statusOf('gh:bad3')).toEqual('kept 0 -');
        expect(at.statusOf('gh:bad2')).toEqual('failed 3 dropped');
      });
    });
  });

  given('[case4] events that failed, and a trigg for some alone', () => {
    const at = useRepo(
      'verb-again-some',
      Array.from(OWN, (line) => line.replace('null', "{ what: 'review' }")),
      'review',
    );
    const again = ['set', SOCK, '--status', 'failed', '--again'];
    const putFailed = (exid: string, kind: string): void =>
      daoMechSockEvent.set.upsert({
        tree: at.made.gitroot,
        event: genSampleMechSockEvent({
          ...{ exid, trigg8: TRIGG8, status: 'failed', of: { kind } },
        }),
      });
    const delUnits = (): void => {
      const units = join(at.made.gate.home, '.config', 'systemd', 'user');
      rmSync(units, { recursive: true });
    };

    when('[t0] both kinds are asked for again', () => {
      // the second run is read once, with what the first run left behind
      const runs = useThen('it is asked for twice', async () => {
        putFailed('gh:fits', 'review');
        putFailed('gh:not', 'check');
        const first = await at.exec(again);
        const left = {
          fits: at.statusOf('gh:fits'),
          not: at.statusOf('gh:not'),
          heard: [...at.made.peer.heard],
        };
        const second = await at.exec(again);
        return { first, left, second, heard: [...at.made.peer.heard] };
      });
      then('the one that fits is owed, and the exit is 2', () => {
        expect(runs.first).toMatchObject({ status: 2, stdout: '' });
        expect(runs.first.stderr).toMatchSnapshot();
        expect(runs.left.fits).toEqual('kept 0 -');
        expect(runs.left.not).toEqual('failed 0 -');
        expect(runs.left.heard).toEqual(['']);
      });
      then('the same again runs naught, and says so', () => {
        expect(runs.second).toMatchObject({ status: 2, stdout: '' });
        expect(runs.second.stderr).toContain(`rhx del ${SOCK} --status failed`);
        expect(runs.second.stderr).toMatchSnapshot();
        expect(runs.heard).toHaveLength(1);
      });
      then('one that no skill wants names the one that had it', async () => {
        const said = await at.exec([
          ...['set', SOCK, '--exid', 'gh:not', '--again'],
        ]);
        expect(said).toMatchObject({ status: 2, stdout: '' });
        expect(said.stderr).toContain('no skill here wants gh:not any more');
        expect(said.stderr).toContain(
          'skill=say.hello · its filter wants other kinds',
        );
        expect(said.stderr).toMatchSnapshot();
      });
      then('those of a clone that is gone have no one left', async () => {
        const said = await at.exec([...again, '--for-clone', `@:${GONE}`]);
        expect(said).toMatchObject({ status: 2, stdout: '' });
        expect(said.stderr).toContain('no one is left who could have it');
        expect(said.stderr).toMatchSnapshot();
      });
    });

    when('[t1] no unit is there for a role that declares it', () => {
      then('the init that installs it is named, by either form', async () => {
        delUnits();
        putFailed('gh:fits', 'review');
        const said = await at.exec(again);
        expect(said).toMatchObject({ status: 2, stdout: '' });
        expect(said.stderr).toContain('rhx init --mechs socks');
        expect(said.stderr).toMatchSnapshot();
        const one = await at.exec([
          ...['set', SOCK, '--exid', 'gh:fits', '--again'],
        ]);
        expect(one.status).toEqual(2);
        expect(one.stderr).toContain('rhx init --mechs socks');
        expect(one.stderr).toMatchSnapshot();
      });
      then('one that no skill wants says which trigg is gone', async () => {
        const said = await at.exec([
          ...['set', SOCK, '--exid', 'gh:not', '--again'],
        ]);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('its trigg is gone');
        expect(said.stderr).toMatchSnapshot();
      });
      then('the sock says that it is bound nowhere here', async () => {
        const said = await at.exec(['get', SOCK]);
        expect(said.status).toEqual(0);
        expect(said.stdout).toContain('no socket of it is bound here');
        expect(said.stdout).toMatchSnapshot();
      });
      then('a trigg that is gone is named by what it ran last', async () => {
        const skill = 'skill://repo=surfschool/role=surfer/skill=tide.guard';
        const at0 = getNow();
        daoMechLedger.append({
          record: {
            ...genSampleMechRecord({
              ...{ at: '14:00', slug: 'a-1-1', tree: at.made.gitroot },
              invoked: {
                ...{ skill, trigg: SOCK, trigg8: TRIGG8 },
                invoke: 'rhx tide.guard',
              },
            }),
            ...{ occurredAt: at0, observedAt: at0 },
          },
          now: at0,
        });
        daoMechSockEvent.set.upsert({
          tree: at.made.gitroot,
          event: genSampleMechSockEvent({
            ...{ exid: 'gh:not', trigg8: TRIGG8, status: 'failed' },
            of: {
              ...{ kind: 'check', observedAt: at0 },
              triggs: {
                [TRIGG8]: {
                  ...{ status: 'failed', tries: 3, cause: 'trigg-gone' },
                  invocation: 'a-1-1',
                },
              },
            },
          }),
        });
        const said = await at.exec([
          ...['set', SOCK, '--exid', 'gh:not', '--again'],
        ]);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain(`${skill} · its trigg is gone`);
      });
    });

    when('[t2] the ones left are dropped', () => {
      then('there is naught to run once more, and the exit is 0', async () => {
        const del = ['del', SOCK, '--status', 'failed'];
        expect((await at.exec(del)).status).toEqual(0);

        // a second del finds none that failed, and says so on its own head
        const none = await at.exec(del);
        expect(none).toMatchObject({ status: 0, stderr: '' });
        expect(none.stdout).toContain('no event failed here');
        expect(none.stdout).toMatchSnapshot();
        const said = await at.exec(again);
        expect(said).toMatchObject({ status: 0, stderr: '' });
        expect(said.stdout).toContain('no event failed here');
        expect(said.stdout).toMatchSnapshot();
      });
    });
  });

  given('[case5] a sock whose one trigg has a filter', () => {
    const at = useRepo(
      'verb-kind',
      Array.from(OWN, (line) => line.replace('null', "{ what: 'review|qa' }")),
    );

    when('[t0] an event with no kind is turned away', () => {
      then('the filter is named to whoever sent it', async () => {
        at.made.says.reply = '{"refused":"no-kind"}';
        const what = '{"exid":"gh:9","body":null}';
        const said = await at.exec(['set', SOCK, '--what', what]);
        expect(said.status).toEqual(2);
        expect(said.stderr).toContain('review|qa');
      });
    });
  });
});
