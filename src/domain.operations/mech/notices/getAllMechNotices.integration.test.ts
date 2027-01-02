import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp, toMilliseconds } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import { genSampleRepoWithMechs } from '@src/.test/assets/genSampleRepoWithMechs';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type {
  MechNoticeFound,
  MechNoticeKind,
} from '@src/domain.objects/mech/MechNoticeFact';
import { asHookDispatchManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchManifestText';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';
import type { MechUnitInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  genMechNoticeLook,
  type MechInvocationAliveSeen,
  type MechNoticeLook,
} from './genMechNoticeLook';
import { getAllMechNotices } from './getAllMechNotices';

jest.setTimeout(60_000);

const NOW = asIsoTimeStamp('2026-12-29T14:30:00.000Z');
const ROLE = { repo: '.this', role: 'any' };
const GUARD = [
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onTool',
  '      filter:',
  '        what: Bash',
  '        when: before',
  '      invoke: rhx say.hello',
];
const CRON = genSampleMechTriggDeclared({
  ...{ trigg: 'cron://PT1H', kind: 'cron', source: 'cron://PT1H' },
});

/** a cron's invocation that is alive since then, with no wall on it */
const genAlive = (
  input: Partial<MechInvocationAliveSeen>,
): MechInvocationAliveSeen => ({
  slug: 'a1b2c3d4-1-1',
  skill: CRON.skill,
  trigg: CRON.trigg,
  invoke: CRON.invoke,
  trigg8: '5c1f09aa',
  clone: null,
  actor: null,
  born: 'PT0S',
  strikes: 'yes',
  reach: 'reached',
  stage: 'at-work',
  limits: {},
  wallAtStart: 'lacked',
  places: [],
  verdict: null,
  unkept: [],
  figures: {},
  left: [],
  procs: [],
  outside: [],
  box: 'as-it-was',
  record: null,
  settles: 0,
  since: asIsoTimeStamp('2026-12-29T13:10:00.000Z'),
  ...input,
});

describe('getAllMechNotices', () => {
  useSampleMechTrees({ slug: 'all-notices' });
  const repo = useBeforeAll(async () =>
    genSampleRepoWithMechs({ slug: 'all-notices', files: { own: GUARD } }),
  );
  const places = useBeforeAll(async () =>
    genMechTreePlaces({ gitroot: repo.gitroot }),
  );
  afterAll(() => {
    if (places.runtime)
      rmSync(places.runtime, { recursive: true, force: true });
  });

  /** what one look tells, where the test says what of it is else than here */
  const find = async (
    of: Partial<MechNoticeLook>,
    rules: HookDispatchRule[] | null = null,
  ): Promise<{
    of: (kind: MechNoticeKind) => MechNoticeFound[];
    text: (kind: MechNoticeKind) => string;
  }> => {
    const manifest = rules ? join(repo.gitroot, '.agent', 'manifest') : null;
    if (manifest && rules)
      writeFileSync(manifest, asHookDispatchManifestText({ rules }));
    const look = await genMechNoticeLook(
      { now: NOW, moment: of.moment ?? 'turn-first', clone: null },
      {
        ...{ cli: repo.context, places, manifest },
        ...{ path: '/nowhere', platform: 'linux' },
      },
    );
    const found = await getAllMechNotices({ ...look, ...of });
    const ofKind = (kind: MechNoticeKind) =>
      found.filter((one) => one.kind === kind);
    return {
      of: ofKind,
      text: (kind) =>
        ofKind(kind)
          .flatMap(({ said }) =>
            said.kind === 'node'
              ? asTreeNodeLines({ nodes: [said.node], indent: '' })
              : [said.text],
          )
          .join('\n'),
    };
  };
  const ruleOf = (of: Partial<HookDispatchRule>): HookDispatchRule =>
    genSampleHookDispatchRule({
      author: 'repo=.this/role=any',
      matcher: 'Bash',
      command: 'rhx say.hello',
      form: 'triggs',
      ...of,
    });

  given('[case1] a guard under triggs', () => {
    when('[t0] its dispatcher runs it as it is declared', () => {
      then('no word is said', async () => {
        const found = await find({}, [ruleOf({})]);
        expect(found.text('trigg-not-installed')).toEqual('');
        expect(found.text('fault')).toEqual('');
      });
    });
    when('[t1] no init has installed it', () => {
      then('the stop says so', async () => {
        const found = await find({}, []);
        expect(found.text('trigg-not-installed')).toMatchSnapshot();
      });
    });
    when('[t2] one is installed that this checkout has no more', () => {
      then('both ways out are told, since either may be right', async () => {
        const found = await find({}, [ruleOf({ command: 'rhx use.testdb' })]);
        expect(found.of('trigg-not-installed')).toHaveLength(1);
        expect(found.text('trigg-not-installed')).toMatchSnapshot();
      });
    });
    when('[t3] the repo forbids it, and it is still installed', () => {
      then('the ban is the reason, and an init its cure', async () => {
        repo.put('repo', [
          'triggs:',
          '  hook:',
          '    - source: hook://brain.onTool',
          '      forbid: { reason: it slows each call }',
        ]);
        const found = await find({}, [ruleOf({})]);
        repo.put('repo', null);
        expect(found.of('trigg-not-installed')).toHaveLength(1);
        expect(found.text('trigg-not-installed')).toMatchSnapshot();
      });
    });
    when('[t4] the clone has not that role', () => {
      then('it is not told', async () => {
        const found = await find({ roles: [] }, []);
        expect(found.of('trigg-not-installed')).toEqual([]);
      });
    });
  });

  given('[case2] an invocation of a cron, with no wall', () => {
    const units: MechUnitInstalled[] = [
      {
        ...{ kind: 'cron', trigg: CRON.trigg, path: '/bin', links: 'linked' },
        triggs: [genSampleMechTriggInstalled({ of: CRON })],
        file: 'rhachet-x.timer',
      },
    ];
    when('[t0] its next tick has come', () => {
      then('since when, what it blocks, and its cure are told', async () => {
        const found = await find({ units, alive: [genAlive({})] });
        expect(
          asClockTimesMasked(found.text('invocation-hangs')),
        ).toMatchSnapshot();
      });
    });
    when('[t1] it is young, or it has a wall', () => {
      then('no word is said', async () => {
        const young = asIsoTimeStamp('2026-12-29T14:25:00.000Z');
        const wall = { count: 9e6, from: 'skill' as const };
        for (const one of [
          genAlive({ since: young }),
          genAlive({ limits: { 'time.wall': wall } }),
          genAlive({ since: asIsoTimeStamp('2026-12-29T14:05:00.000Z') }),
        ]) {
          const found = await find({ units, alive: [one] });
          expect(found.of('invocation-hangs')).toEqual([]);
        }
      });
    });
    when('[t2] no unit names its trigg any more', () => {
      then('it is told, whatever waits', async () => {
        const since = asIsoTimeStamp('2026-12-29T14:05:00.000Z');
        const found = await find({ units: [], alive: [genAlive({ since })] });
        expect(found.text('invocation-hangs')).toContain('no unit names');
      });
      then('where no one here has its role, everyone is told', async () => {
        const skill = 'skill://repo=surfschool/role=diver/skill=free.dive';
        const alive = [genAlive({ skill })];
        const found = await find({ units: [], alive, roles: [ROLE] });
        expect(found.of('invocation-hangs')).toHaveLength(1);
      });
    });
    when('[t3] its skill is here no more', () => {
      const skill = 'skill://repo=.this/role=any/skill=free.dive';
      const alive = [genAlive({ skill })];
      then('its cure is to end it, by the pid of its gate', async () => {
        const found = await find({ units, alive });
        const text = found.text('invocation-hangs');
        expect(text).toContain('solve = kill 1, since free.dive');
        expect(text).not.toContain('mech.yml');
        expect(asClockTimesMasked(text)).toMatchSnapshot();
      });
      then('while git is midway, no one is told to end it', async () => {
        const { view } = await genMechNoticeLook(
          { now: NOW, moment: 'turn-first', clone: null },
          {
            ...{ cli: repo.context, places, manifest: null },
            ...{ path: '/nowhere', platform: 'linux' },
          },
        );
        const found = await find({
          ...{ units, alive },
          view: { ...view, git: 'rebase' },
        });
        expect(found.text('invocation-hangs')).toContain('time.wall in');
      });
    });
  });

  given('[case3] a box whose systemd does not answer', () => {
    when('[t0] a cron needs it', () => {
      then('the person is told, and no init is asked for', async () => {
        const { view } = await genMechNoticeLook(
          { now: NOW, moment: 'turn-first', clone: null },
          {
            ...{ cli: repo.context, places, manifest: null },
            ...{ path: '/nowhere', platform: 'linux' },
          },
        );
        const found = await find({ view: { ...view, declared: [CRON] } });
        const [fact] = found.of('box-cannot-wake');
        expect(fact?.to).toEqual('person');
        expect(found.text('box-cannot-wake')).toContain('cannot be woken');
        expect(found.text('box-cannot-wake')).toMatchSnapshot();
        expect(found.of('trigg-not-installed')).toEqual([]);
      });
    });
    when('[t1] it is asked, and is silent', () => {
      then('that is told beside the rest, in the time there is', async () => {
        const path = genTempDir({ slug: 'notices-mute' });
        writeFileSync(
          join(path, 'systemctl'),
          '#!/bin/sh\nexec /bin/sleep 20\n',
          { mode: 0o755 },
        );
        const { view } = await genMechNoticeLook(
          { now: NOW, moment: 'turn-first', clone: null },
          {
            ...{ cli: repo.context, places, manifest: null },
            ...{ path, platform: 'linux' },
          },
        );
        const began = performance.now();
        const found = await find(
          { path, view: { ...view, declared: [CRON] } },
          [],
        );
        expect(performance.now() - began).toBeLessThan(
          toMilliseconds(MECH_BUILTIN_LIMITS.hooks.hookAidWait),
        );
        expect(found.text('box-cannot-wake')).toMatchSnapshot();
        expect(found.text('trigg-not-installed')).toContain('cron://PT1H');
      });
    });
    when('[t2] no trigg here needs it', () => {
      then('no word is said', async () => {
        expect((await find({})).of('box-cannot-wake')).toEqual([]);
      });
    });
  });

  given('[case4] a note for one clone alone', () => {
    const notes = [
      {
        path: '/a/note',
        notice: {
          kind: 'invocation-unwatched' as const,
          occurredAt: NOW,
          skill: CRON.skill,
          clone: 'c1a0de00',
          text: 'no budget was on it',
        },
      },
    ];
    when('[t0] each of two clones stops', () => {
      then('it is told to the one that it is for', async () => {
        const own = await find({ notes, clone: 'c1a0de00' });
        const peer = await find({ notes, clone: 'c0ffee00' });
        expect(own.of('invocation-unwatched')).toHaveLength(1);
        expect(peer.of('invocation-unwatched')).toEqual([]);
      });
    });
  });

  given('[case5] a quarantine that its disk would not take', () => {
    const reach = {
      skill: 'skill://repo=.this/role=any/skill=say.hello',
      trigg: 'call',
      tree: '/a/tree',
      clone: null,
    };
    const strikes = [
      genSampleMechStrike({ at: '14:02' }),
      genSampleMechStrike({ at: '14:09' }),
      genSampleMechStrike({ at: '14:15' }),
    ];
    const seen = {
      kind: 'named' as const,
      reach,
      call: null,
      marker: '/run/a/marker.json',
      order: {
        ...reach,
        set: { occurredAt: NOW, by: { actor: null, clone: null } },
        grounds: { strikes },
        liftedBefore: null,
      },
      refused: { count: 2, past: null },
      liftedBefore: null,
      snooze: null,
      home: { kind: 'here' as const },
    };
    when('[t0] it waits in ram', () => {
      then('everyone is told, under that kind alone', async () => {
        const quarantines = [{ ...seen, place: 'unwritten' as const }];
        const found = await find({ quarantines, roles: [] });
        expect(found.of('quarantine-by-strikes')).toEqual([]);
        expect(found.of('quarantine-unwritten')).toHaveLength(1);
        expect(
          asClockTimesMasked(found.text('quarantine-unwritten')),
        ).toMatchSnapshot();
      });
    });
    when('[t1] the disk has it', () => {
      then('it is one that strikes set', async () => {
        const quarantines = [{ ...seen, place: 'tree' as const }];
        const found = await find({ quarantines });
        expect(found.of('quarantine-by-strikes')).toHaveLength(1);
        expect(found.of('quarantine-unwritten')).toEqual([]);
      });
    });
  });

  given('[case6] one kind whose reader fails', () => {
    when('[t0] all are asked', () => {
      then('that is told, and no peer is lost', async () => {
        const look: Partial<MechNoticeLook> = {
          get alive(): MechInvocationAliveSeen[] {
            throw new MalfunctionError('the file is not what it was');
          },
        };
        const whole = await genMechNoticeLook(
          { now: NOW, moment: 'turn-first', clone: null },
          {
            ...{ cli: repo.context, places, manifest: null },
            ...{ path: '/nowhere', platform: 'linux' },
          },
        );
        const { alive: _, ...rest } = whole;
        const found = await getAllMechNotices(
          Object.defineProperties(
            { ...rest, alive: [] },
            Object.getOwnPropertyDescriptors(look),
          ),
        );
        const [fact] = found.filter(({ kind }) => kind === 'invocation-hangs');
        expect(fact?.to).toEqual('person');
        expect(fact?.said).toMatchSnapshot();
      });
    });
  });
});
