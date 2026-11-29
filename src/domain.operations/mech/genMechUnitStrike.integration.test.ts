import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, useBeforeAll } from 'test-fns';

import { MechLedgerEntry } from '@src/domain.objects/MechLedgerEntry';

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asMechUnitLinesOfFiles } from './asMechUnitLinesOfFiles';
import { genMechUnitPoll } from './genMechUnitPoll';
import { genMechUnitStrike } from './genMechUnitStrike';
import { getAllMechUnitCensus } from './getAllMechUnitCensus';
import type { MechSystemctl } from './getOneMechSystemctl';
import { setMechLedgerEntry } from './setMechLedgerEntry';
import { setMechUnitReleased } from './setMechUnitReleased';

/**
 * .what = a stand-in user manager: each call is kept, and each answer is looked up by its args
 * .note = an args string with no answer reads as exit 0 with empty stdout
 */
const genFakeSystemctl = (input: {
  answers: Record<string, string>;
}): { systemctl: MechSystemctl; calls: string[] } => {
  const calls: string[] = [];
  const systemctl: MechSystemctl = ({ args }) => {
    calls.push(args.join(' '));
    return { status: 0, stdout: input.answers[args.join(' ')] ?? '' };
  };
  return { systemctl, calls };
};

/**
 * .what = the one ledger entry a scene wrote
 */
const getOneEntryOfLedger = (input: {
  ledgerDir: string;
}): Record<string, unknown> => {
  const days = readdirSync(input.ledgerDir).filter((name) =>
    name.endsWith('.jsonl'),
  );
  expect(days).toHaveLength(1);
  return JSON.parse(
    readFileSync(join(input.ledgerDir, days[0] ?? ''), 'utf-8').trim(),
  );
};

const LINES = asMechUnitLinesOfFiles({
  files: [
    {
      repoSlug: '.this',
      roleSlug: 'ops',
      path: '.agent/repo=.this/role=ops/mech.yml',
      file: asMechFileOfYamlText({
        path: '.agent/repo=.this/role=ops/mech.yml',
        text: [
          'cron:',
          '  nightly:',
          '    timer: nightly.timer',
          '    run: bash nightly.sh',
          '    breach: { runs: 1, window: 1h }',
          '    cost:',
          '      pute:',
          '        cpu: 5000',
          'daemon:',
          '  watcher:',
          '    unit: watcher.service',
          '    breach: { runs: 1, window: 1h }',
          '    cost:',
          '      pute:',
          '        cpu.per.min: 600',
        ].join('\n'),
      }),
    },
  ],
});

const LINES_SAFETY = asMechUnitLinesOfFiles({
  files: [
    {
      repoSlug: '.this',
      roleSlug: 'ops',
      path: '.agent/repo=.this/role=ops/mech.yml',
      file: asMechFileOfYamlText({
        path: '.agent/repo=.this/role=ops/mech.yml',
        text: [
          'cron:',
          '  nightly:',
          '    timer: nightly.timer',
          '    run: bash nightly.sh',
          '    safety: true',
          '    breach: { runs: 1, window: 1h }',
          '    cost:',
          '      pute:',
          '        cpu: 5000',
          'daemon:',
          '  watcher:',
          '    unit: watcher.service',
          '    safety: true',
          '    breach: { runs: 1, window: 1h }',
          '    cost:',
          '      pute:',
          '        cpu.per.min: 600',
        ].join('\n'),
      }),
    },
  ],
});

const SHOW_KEYS =
  'show -p CPUUsageNSec,ExecMainStartTimestampMonotonic,ExecMainExitTimestampMonotonic,ExecMainCode,ExecMainStatus,Result';
const SHOW_POLL = 'show -p ActiveState,CPUUsageNSec watcher.service';

describe('genMechUnitStrike', () => {
  given('[case1] a priced cron that stops within its line', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'mech-unit-strike-under' });
      const fake = genFakeSystemctl({
        answers: {
          [`${SHOW_KEYS} nightly.service`]: [
            'CPUUsageNSec=1000000000',
            'ExecMainStartTimestampMonotonic=1000000',
            'ExecMainExitTimestampMonotonic=3000000',
            'ExecMainCode=1',
            'ExecMainStatus=0',
            'Result=success',
          ].join('\n'),
        },
      });
      const outcome = genMechUnitStrike(
        {
          unit: 'nightly.service',
          lines: LINES,
          ledgerDir: join(dir, 'ledger'),
          quarantineDir: join(dir, 'quarantine'),
          nowS: 1_800_000_000,
        },
        { systemctl: fake.systemctl },
      );
      return { dir, fake, outcome };
    });

    then('it is measured, with one ledger entry', () => {
      expect(scene.outcome).toEqual({
        outcome: 'measured',
        key: '.this.ops.nightly',
      });
      const entry = getOneEntryOfLedger({
        ledgerDir: join(scene.dir, 'ledger'),
      });
      expect(entry.mech).toEqual('.this.ops.nightly');
      expect(entry.event).toEqual('unit.stop');
      expect(entry.cpu).toEqual(1000);
      expect(entry.wall).toEqual(2000);
    });

    then('no marker is written and naught is masked', () => {
      expect(
        existsSync(
          join(scene.dir, 'quarantine', 'tools', '.this.ops.nightly.json'),
        ),
      ).toBe(false);
      expect(scene.fake.calls.some((call) => call.startsWith('mask'))).toBe(
        false,
      );
    });
  });

  given('[case2] a priced cron that systemd cut at its timeout', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'mech-unit-strike-cut' });
      const fake = genFakeSystemctl({
        answers: {
          [`${SHOW_KEYS} nightly.service`]: 'Result=timeout',
          'show -p LoadState nightly.timer': 'LoadState=loaded',
        },
      });
      const strike = () =>
        genMechUnitStrike(
          {
            unit: 'nightly.service',
            lines: LINES,
            ledgerDir: join(dir, 'ledger'),
            quarantineDir: join(dir, 'quarantine'),
            nowS: 1_800_000_000,
          },
          { systemctl: fake.systemctl },
        );
      const first = strike();
      const second = strike();
      return { dir, fake, first, second };
    });

    then('it trips, a cron marker stands, and its timer is masked', () => {
      expect(scene.first.outcome).toEqual('tripped');
      const marker = JSON.parse(
        readFileSync(
          join(scene.dir, 'quarantine', 'tools', '.this.ops.nightly.json'),
          'utf-8',
        ),
      );
      expect(marker.kind).toEqual('cron');
      expect(scene.fake.calls).toContain('mask nightly.timer');
      expect(scene.fake.calls).toContain('stop --no-block nightly.service');
    });

    then('the stop the bench sent is no second run', () => {
      expect(scene.second.outcome).toEqual('benched');
    });
  });

  given('[case4] a safety cron that systemd cut at its timeout, twice', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'mech-unit-strike-safety' });
      const fake = genFakeSystemctl({
        answers: { [`${SHOW_KEYS} nightly.service`]: 'Result=timeout' },
      });
      const strike = () =>
        genMechUnitStrike(
          {
            unit: 'nightly.service',
            lines: LINES_SAFETY,
            ledgerDir: join(dir, 'ledger'),
            quarantineDir: join(dir, 'quarantine'),
            nowS: 1_800_000_000,
          },
          { systemctl: fake.systemctl },
        );
      const first = strike();
      const second = strike();
      return { dir, fake, first, second };
    });

    then(
      'a marker stands as its receipt, yet naught is masked or stopped',
      () => {
        expect(
          existsSync(
            join(scene.dir, 'quarantine', 'tools', '.this.ops.nightly.json'),
          ),
        ).toBe(true);
        expect(
          scene.fake.calls.some(
            (call) => call.startsWith('mask') || call.startsWith('stop'),
          ),
        ).toBe(false);
      },
    );

    then('each run is measured, never read as a stop the bench sent', () => {
      expect(scene.first.outcome).toEqual('measured');
      expect(scene.second.outcome).toEqual('measured');
    });
  });

  given(
    '[case5] a cron whose marker stands, yet whose timer an unmask freed',
    () => {
      const scene = useBeforeAll(async () => {
        const dir = genTempDir({ slug: 'mech-unit-strike-converge' });
        const answers = {
          [`${SHOW_KEYS} nightly.service`]: 'Result=timeout',
          'show -p LoadState nightly.timer': 'LoadState=loaded',
        };
        const strikeWith = (fake: { systemctl: MechSystemctl }) =>
          genMechUnitStrike(
            {
              unit: 'nightly.service',
              lines: LINES,
              ledgerDir: join(dir, 'ledger'),
              quarantineDir: join(dir, 'quarantine'),
              nowS: 1_800_000_000,
            },
            { systemctl: fake.systemctl },
          );

        // the trip writes the marker; then the timer is unmasked while the marker stays
        strikeWith(genFakeSystemctl({ answers }));
        const fakeAfter = genFakeSystemctl({ answers });
        const outcome = strikeWith(fakeAfter);
        return { outcome, calls: fakeAfter.calls };
      });

      then('the next run is no measure, and the bench is set again', () => {
        expect(scene.outcome.outcome).toEqual('benched');
        expect(scene.calls).toContain('mask nightly.timer');
        expect(scene.calls).toContain('stop --no-block nightly.service');
        expect(scene.calls.some((call) => call.startsWith(SHOW_KEYS))).toBe(
          false,
        );
      });
    },
  );

  given('[case3] a unit no line prices', () => {
    then('it is unpriced, and systemd is never asked', () => {
      const dir = genTempDir({ slug: 'mech-unit-strike-unpriced' });
      const fake = genFakeSystemctl({ answers: {} });
      const outcome = genMechUnitStrike(
        {
          unit: 'other.service',
          lines: LINES,
          ledgerDir: join(dir, 'ledger'),
          quarantineDir: join(dir, 'quarantine'),
          nowS: 1_800_000_000,
        },
        { systemctl: fake.systemctl },
      );
      expect(outcome).toEqual({ outcome: 'unpriced', key: null });
      expect(fake.calls).toEqual([]);
    });
  });
});

describe('genMechUnitPoll', () => {
  given('[case1] a live daemon read twice, a minute apart', () => {
    const scene = useBeforeAll(async () => {
      const dir = genTempDir({ slug: 'mech-unit-poll' });
      const poll = (input: { nsec: number; nowS: number }) =>
        genMechUnitPoll(
          {
            lines: LINES,
            ledgerDir: join(dir, 'ledger'),
            quarantineDir: join(dir, 'quarantine'),
            pollIntervalS: 300,
            nowS: input.nowS,
          },
          {
            systemctl: genFakeSystemctl({
              answers: {
                [SHOW_POLL]: `ActiveState=active\nCPUUsageNSec=${input.nsec}`,
              },
            }).systemctl,
          },
        );
      const first = poll({ nsec: 1_000_000_000, nowS: 1_800_000_000 });
      const second = poll({ nsec: 1_300_000_000, nowS: 1_800_000_060 });
      return { dir, first, second };
    });

    then('the first read is a baseline, the second is measured', () => {
      expect(scene.first).toEqual([
        { key: '.this.ops.watcher', outcome: 'baseline' },
      ]);
      expect(scene.second).toEqual([
        { key: '.this.ops.watcher', outcome: 'measured' },
      ]);
    });

    then('the entry reads as cpu ms per wall minute, with no wall', () => {
      const entry = getOneEntryOfLedger({
        ledgerDir: join(scene.dir, 'ledger'),
      });
      expect(entry.event).toEqual('unit.poll');
      expect(entry.cpu).toEqual(300);
      expect(entry.wall).toEqual(-1);
    });
  });

  given('[case2] a daemon not active', () => {
    then('it is idle', () => {
      const dir = genTempDir({ slug: 'mech-unit-poll-idle' });
      const outcomes = genMechUnitPoll(
        {
          lines: LINES,
          ledgerDir: join(dir, 'ledger'),
          quarantineDir: join(dir, 'quarantine'),
          pollIntervalS: 300,
          nowS: 1_800_000_000,
        },
        {
          systemctl: genFakeSystemctl({
            answers: {
              [SHOW_POLL]: 'ActiveState=inactive\nCPUUsageNSec=[not set]',
            },
          }).systemctl,
        },
      );
      expect(outcomes).toEqual([{ key: '.this.ops.watcher', outcome: 'idle' }]);
    });
  });

  given(
    '[case4] a daemon whose restart left a stop entry far past its per-minute bound',
    () => {
      then(
        'the poll judges its rate alone, and the stop total never strikes it',
        () => {
          const dir = genTempDir({ slug: 'mech-unit-poll-after-restart' });
          // the stop of a restart: 90 s of cpu, the whole run, as a strike of the unit writes it
          setMechLedgerEntry({
            ledgerDir: join(dir, 'ledger'),
            entry: new MechLedgerEntry({
              mech: '.this.ops.watcher',
              at: asIsoTimeStamp(new Date(1_800_000_000 * 1000)),
              event: 'unit.stop',
              exit: 0,
              cpu: 90_000,
              wall: 3_600_000,
              delegated: false,
              struck: false,
              load1: 0,
              cut: null,
            }),
          });
          const poll = (input: { nsec: number; nowS: number }) =>
            genMechUnitPoll(
              {
                lines: LINES,
                ledgerDir: join(dir, 'ledger'),
                quarantineDir: join(dir, 'quarantine'),
                pollIntervalS: 300,
                nowS: input.nowS,
              },
              {
                systemctl: genFakeSystemctl({
                  answers: {
                    [SHOW_POLL]: `ActiveState=active\nCPUUsageNSec=${input.nsec}`,
                  },
                }).systemctl,
              },
            );
          poll({ nsec: 1_000_000_000, nowS: 1_800_000_010 });
          const second = poll({ nsec: 1_300_000_000, nowS: 1_800_000_070 });
          expect(second).toEqual([
            { key: '.this.ops.watcher', outcome: 'measured' },
          ]);
          expect(
            existsSync(
              join(dir, 'quarantine', 'tools', '.this.ops.watcher.json'),
            ),
          ).toBe(false);
        },
      );
    },
  );

  /**
   * .what = two polls of the watcher a minute apart, on a host of a given load
   */
  const genPollOverBound = (input: {
    slug: string;
    host: { load1: number; cores: number };
  }) => {
    const dir = genTempDir({ slug: input.slug });
    const poll = (step: { nsec: number; nowS: number }) =>
      genMechUnitPoll(
        {
          lines: LINES,
          ledgerDir: join(dir, 'ledger'),
          quarantineDir: join(dir, 'quarantine'),
          pollIntervalS: 300,
          nowS: step.nowS,
        },
        {
          systemctl: genFakeSystemctl({
            answers: {
              [SHOW_POLL]: `ActiveState=active\nCPUUsageNSec=${step.nsec}`,
            },
          }).systemctl,
          getHostLoad: () => input.host,
        },
      );
    poll({ nsec: 1_000_000_000, nowS: 1_800_000_000 });
    const second = poll({ nsec: 2_000_000_000, nowS: 1_800_000_060 });
    return { dir, second };
  };

  given(
    '[case6] a daemon over its per-minute bound on a host past its cores',
    () => {
      then(
        'the strike is excused by the host load, on any box the test runs on',
        () => {
          const { dir, second } = genPollOverBound({
            slug: 'mech-unit-poll-loaded',
            host: { load1: 8, cores: 4 },
          });
          expect(second).toEqual([
            { key: '.this.ops.watcher', outcome: 'measured' },
          ]);
          expect(
            existsSync(
              join(dir, 'quarantine', 'tools', '.this.ops.watcher.json'),
            ),
          ).toBe(false);
        },
      );
    },
  );

  given('[case5] a daemon whose rate passes its per-minute bound', () => {
    then('it trips, and the receipt records the line as declared', () => {
      const { dir, second } = genPollOverBound({
        slug: 'mech-unit-poll-receipt',
        host: { load1: 0, cores: 4 },
      });
      expect(second).toEqual([
        { key: '.this.ops.watcher', outcome: 'tripped' },
      ]);
      const receipt = JSON.parse(
        readFileSync(
          join(dir, 'quarantine', 'tools', '.this.ops.watcher.json'),
          'utf-8',
        ),
      );
      expect(receipt.line).toEqual({
        'cost.pute': LINES.find((line) => line.key === '.this.ops.watcher')
          ?.cpu,
        'cost.time': null,
        'cost.pute.per.min': 600,
      });
      expect(receipt.breach.over[0].cpu).toEqual(1000);
    });
  });

  given('[case3] a safety daemon whose marker stands', () => {
    then('it is read, never stopped or masked', () => {
      const dir = genTempDir({ slug: 'mech-unit-poll-safety' });
      mkdirSync(join(dir, 'quarantine', 'tools'), { recursive: true });
      writeFileSync(
        join(dir, 'quarantine', 'tools', '.this.ops.watcher.json'),
        '{"safety":true}\n',
      );
      const fake = genFakeSystemctl({
        answers: { [SHOW_POLL]: 'ActiveState=active\nCPUUsageNSec=1000000000' },
      });
      const outcomes = genMechUnitPoll(
        {
          lines: LINES_SAFETY,
          ledgerDir: join(dir, 'ledger'),
          quarantineDir: join(dir, 'quarantine'),
          pollIntervalS: 300,
          nowS: 1_800_000_000,
        },
        { systemctl: fake.systemctl },
      );
      expect(outcomes).toEqual([
        { key: '.this.ops.watcher', outcome: 'baseline' },
      ]);
      expect(
        fake.calls.some(
          (call) => call.startsWith('mask') || call.startsWith('stop'),
        ),
      ).toBe(false);
    });
  });
});

describe('getAllMechUnitCensus', () => {
  given('[case1] a box with priced, unpriced, and masked units', () => {
    then('each unit is named, and a mask with no marker is an orphan', () => {
      const dir = genTempDir({ slug: 'mech-unit-census' });
      const fake = genFakeSystemctl({
        answers: {
          'list-units --all --plain --no-legend --no-pager --type=service,timer':
            'nightly.timer loaded active\nother.service loaded active',
          'list-unit-files --plain --no-legend --no-pager --type=service,timer':
            'nightly.service static\nwatcher.service masked',
          'is-enabled watcher.service': 'masked',
        },
      });
      const census = getAllMechUnitCensus(
        { lines: LINES, quarantineDir: join(dir, 'quarantine'), unit: null },
        { systemctl: fake.systemctl },
      );
      expect(census.units).toEqual([
        { unit: 'nightly.service', key: '.this.ops.nightly' },
        { unit: 'nightly.timer', key: '.this.ops.nightly' },
        { unit: 'other.service', key: null },
        { unit: 'watcher.service', key: '.this.ops.watcher' },
      ]);
      expect(census.orphanMasks).toEqual([
        { unit: 'watcher.service', key: '.this.ops.watcher' },
      ]);
    });
  });
});

describe('setMechUnitReleased', () => {
  given('[case1] a benched cron and a benched daemon', () => {
    then('the cron is unmasked and its timer started', () => {
      const fake = genFakeSystemctl({
        answers: { 'is-enabled nightly.service': 'static' },
      });
      const nightly = LINES.find((line) => line.lineName === 'nightly');
      if (!nightly)
        throw new MalfunctionError('nightly line absent from the fixture', {
          lineNames: LINES.map((line) => line.lineName),
          hint: 'the fixture mech.yml of this suite must declare a cron line named nightly',
        });
      const result = setMechUnitReleased(
        { line: nightly },
        { systemctl: fake.systemctl },
      );
      expect(fake.calls).toEqual([
        'unmask nightly.service nightly.timer',
        'start nightly.timer',
        'is-enabled nightly.service',
      ]);
      expect(result).toEqual({ enabled: 'static', isMasked: false });
    });

    then('the daemon is restarted, and a mask that stays is said', () => {
      const fake = genFakeSystemctl({
        answers: { 'is-enabled watcher.service': 'masked' },
      });
      const watcher = LINES.find((line) => line.lineName === 'watcher');
      if (!watcher)
        throw new MalfunctionError('watcher line absent from the fixture', {
          lineNames: LINES.map((line) => line.lineName),
          hint: 'the fixture mech.yml of this suite must declare a daemon line named watcher',
        });
      const result = setMechUnitReleased(
        { line: watcher },
        { systemctl: fake.systemctl },
      );
      expect(fake.calls).toContain('restart watcher.service');
      expect(result.isMasked).toBe(true);
    });
  });
});
