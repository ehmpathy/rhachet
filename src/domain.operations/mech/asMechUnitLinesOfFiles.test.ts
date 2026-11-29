import { given, then, when } from 'test-fns';

import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asMechUnitDropinFiles } from './asMechUnitDropinFiles';
import { asMechUnitLineOfName } from './asMechUnitLineOfName';
import { asMechUnitLinesOfFiles } from './asMechUnitLinesOfFiles';
import { asMechUnitRunOfShow } from './asMechUnitRunOfShow';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const OPS: MechFileOfRole = ((): MechFileOfRole => {
  const path = '.agent/repo=.this/role=ops/mech.yml';
  return {
    repoSlug: '.this',
    roleSlug: 'ops',
    path,
    file: asMechFileOfYamlText({
      path,
      text: [
        'cron:',
        '  nightly:',
        '    timer: nightly.timer',
        '    run: bash nightly.sh',
        '    cost:',
        '      pute:',
        '        cpu: 5000',
        '  sweep:',
        "    timer: '*-*-* 03:00'",
        '    run: bash sweep.sh',
        '  backup:',
        '    unit: backup.service',
        "    timer: '*-*-* 04:00'",
        '    cost:',
        '      pute:',
        '        cpu: 9000',
        'daemon:',
        '  watcher:',
        '    unit: watcher.service',
        '    cost:',
        '      pute:',
        '        cpu.per.min: 600',
      ].join('\n'),
    }),
  };
})();

describe('asMechUnitLinesOfFiles', () => {
  given('[case1] a mech.yml with crons and a daemon', () => {
    const lines = asMechUnitLinesOfFiles({ files: [OPS] });

    then('a cron that names a systemd timer runs its base-name service', () => {
      const nightly = lines.find((line) => line.lineName === 'nightly');
      expect(nightly?.unit).toEqual('nightly.service');
      expect(nightly?.timer).toEqual('nightly.timer');
      expect(nightly?.kind).toEqual('cron');
    });

    then('a cron that names only a calendar runs as no unit', () => {
      expect(lines.find((line) => line.lineName === 'sweep')).toBeUndefined();
    });

    then('a cron with a unit and a calendar has no timer of its own', () => {
      const backup = lines.find((line) => line.lineName === 'backup');
      expect(backup?.unit).toEqual('backup.service');
      expect(backup?.timer).toBeNull();
    });

    then('a daemon carries its per-minute bound', () => {
      const watcher = lines.find((line) => line.lineName === 'watcher');
      expect(watcher?.cpuPerMinute).toEqual(600);
      expect(watcher?.kind).toEqual('daemon');
    });

    then('each line is keyed as a hook line is keyed', () => {
      expect(lines.map((line) => line.key).sort()).toMatchSnapshot();
    });
  });
});

describe('asMechUnitLineOfName', () => {
  const lines = asMechUnitLinesOfFiles({ files: [OPS] });
  const TEST_CASES = [
    { unit: 'nightly.service', expect: 'nightly' },
    { unit: 'nightly.timer', expect: 'nightly' },
    { unit: 'backup.timer', expect: 'backup' },
    { unit: 'watcher.service', expect: 'watcher' },
    { unit: 'other.service', expect: null },
  ];
  TEST_CASES.forEach((thisCase) =>
    then(`${thisCase.unit} names ${thisCase.expect ?? 'no line'}`, () => {
      expect(
        asMechUnitLineOfName({ lines, unit: thisCase.unit })?.lineName ?? null,
      ).toEqual(thisCase.expect);
    }),
  );
});

describe('asMechUnitRunOfShow', () => {
  const TEST_CASES = [
    {
      description: 'a run that exited reads its cpu, wall, and exit',
      text: [
        'CPUUsageNSec=2500000000',
        'ExecMainStartTimestampMonotonic=1000000',
        'ExecMainExitTimestampMonotonic=4000000',
        'ExecMainCode=1',
        'ExecMainStatus=3',
        'Result=exit-code',
      ].join('\n'),
      expect: { cpu: 2500, wall: 3000, exit: 3, isTimeout: false },
    },
    {
      description: 'a run killed by a signal reads 128 plus the signal',
      text: ['ExecMainCode=2', 'ExecMainStatus=9', 'Result=signal'].join('\n'),
      expect: { cpu: -1, wall: -1, exit: 137, isTimeout: false },
    },
    {
      description: 'a run systemd cut reads as a timeout',
      text: [
        'CPUUsageNSec=[not set]',
        'ExecMainStartTimestampMonotonic=0',
        'ExecMainExitTimestampMonotonic=0',
        'Result=timeout',
      ].join('\n'),
      expect: { cpu: -1, wall: -1, exit: -1, isTimeout: true },
    },
  ];
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(asMechUnitRunOfShow({ text: thisCase.text })).toEqual(
        thisCase.expect,
      );
    }),
  );
});

describe('asMechUnitDropinFiles', () => {
  given('[case1] the unit lines of a repo', () => {
    when('[t0] the files are cast', () => {
      const lines = asMechUnitLinesOfFiles({ files: [OPS] });
      const result = asMechUnitDropinFiles({
        repoPath: '/repo',
        unitDir: '/home/human/.config/systemd/user',
        lines,
        invocation: '/usr/bin/node /pkg/bin/run.jit',
      });

      then('each priced service gets one drop-in, plus a poll pair', () => {
        expect(result.files.map((file) => file.path)).toEqual([
          '/home/human/.config/systemd/user/backup.service.d/50-rhachet-mech.conf',
          '/home/human/.config/systemd/user/nightly.service.d/50-rhachet-mech.conf',
          '/home/human/.config/systemd/user/watcher.service.d/50-rhachet-mech.conf',
          expect.stringMatching(/rhachet-mech-poll-[0-9a-f]{8}\.service$/),
          expect.stringMatching(/rhachet-mech-poll-[0-9a-f]{8}\.timer$/),
        ]);
        expect(result.pollTimer).toMatch(
          /^rhachet-mech-poll-[0-9a-f]{8}\.timer$/,
        );
      });

      then('a drop-in calls the strike by its absolute invocation', () => {
        expect(result.files[0]?.body).toContain(
          'ExecStopPost=-/usr/bin/node /pkg/bin/run.jit roles mech units strike --unit %n',
        );
        expect(result.files.map((file) => file.body)).toMatchSnapshot();
      });
    });
  });
});
