import { MalfunctionError } from 'helpful-errors';
import { toMilliseconds } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechUnit } from '@src/domain.objects/mech/MechUnit';
import { asMechTreeLine } from '@src/domain.operations/mech/tree/asMechTreeLine';
import { asMechUnitField } from '@src/domain.operations/mech/tree/asMechUnitField';
import { asMechCronCalendar } from '@src/domain.operations/mech/triggs/crons/asMechCronCalendar';
import { asMechCronPeriod } from '@src/domain.operations/mech/triggs/crons/asMechCronPeriod';
import { asSystemdText } from '@src/infra/systemd/asSystemdText';
import { asSystemdWord } from '@src/infra/systemd/asSystemdWord';

import { join } from 'node:path';
import { asMechTriggLine } from './asMechTriggLine';
import { asMechUnitName } from './asMechUnitName';

/**
 * .what = a cron's or a sock's unit → its two files, by name: what wakes it, and what a wake runs
 * .why = all that systemd is ever told of a trigg is here, so what a wake is started with has one place
 *
 * .note = `path` is the `PATH` a wake has, since systemd's own leads to no node
 * .note = what wakes it says its `PATH`, its address, and each trigg in a section that systemd reads over. each
 *   file says its worktree there, so one that a crash left alone is found too
 * .note = the socket's file goes as it stops, so a sender finds none in place of one no one listens at
 */
export const asMechUnitTexts = (input: {
  tree: { tree: string; tree8: string };
  unit: MechUnit;
  path: string;
}): { name: string; text: string }[] => {
  const { unit, path } = input;
  const { tree, tree8 } = input.tree;
  const name = asMechUnitName({ tree8, unit });
  const asText = (lines: string[]): string => `${lines.join('\n')}\n`;
  const ofTree = ['', '[X-Rhachet]', asMechTreeLine({ tree })];
  const own = [
    ...ofTree,
    asMechUnitField({ field: 'Path', value: path }),
    `Address=${unit.trigg}`,
    ...unit.triggs.flatMap((installed) => [asMechTriggLine({ installed })]),
  ];
  const asExec = (words: string[]): string[] => [
    `WorkingDirectory=${asSystemdText({ text: tree })}`,
    `Environment=${asSystemdWord({ text: `PATH=${path}` })}`,
    `ExecStart=${[
      asSystemdWord({ text: join(tree, 'node_modules/rhachet/bin/run.bun') }),
      'mech wake --trigg',
      ...[unit.trigg, ...words, '--tree'],
      asSystemdWord({ text: tree }).replace(/\$/g, '$$$$'),
    ].join(' ')}`,
    ...ofTree,
  ];

  // a cron: what it runs is named, since it is of that one alone
  if (unit.kind === 'cron') {
    const skill = unit.triggs[0]?.skill.split('/skill=')[1] ?? '';
    const about = `Description=${asSystemdText({ text: `rhachet ${unit.trigg} → ${skill} in ${tree}` })}`;
    const { period, lack } = asMechCronPeriod({
      duration: unit.trigg.replace(/^cron:\/\//, ''),
    });
    if (lack !== null)
      throw new MalfunctionError(`no timer for ${unit.trigg}, since ${lack}`, {
        unit,
        hint: 'a manifest with such a period is told of as a fault, and never installed. so this is a defect of rhachet: tell whoever keeps it',
      });
    const { calendar, step } = asMechCronCalendar({ period });
    const spread = Math.min(
      toMilliseconds(MECH_BUILTIN_LIMITS.crons.cronSpread),
      toMilliseconds(step) / 2,
    );
    return [
      {
        name: `${name}.timer`,
        text: asText([
          '[Unit]',
          about,
          '',
          '[Timer]',
          `OnCalendar=${calendar}`,
          'Persistent=true',
          'AccuracySec=1s',
          `RandomizedDelaySec=${spread / 1000}s`,
          'FixedRandomDelay=true',
          '',
          '[Install]',
          'WantedBy=timers.target',
          ...own,
        ]),
      },
      {
        name: `${name}.service`,
        text: asText([
          '[Unit]',
          about,
          `ConditionPathIsDirectory=${asSystemdText({ text: tree })}`,
          '',
          '[Service]',
          'Type=oneshot',
          ...asExec(['--trigg8', unit.triggs[0]?.trigg8 ?? '']),
        ]),
      },
    ];
  }

  // a sock: one wake for each sender, whose connection is its fd 0. what is printed never reaches them
  const about = `Description=${asSystemdText({ text: `rhachet ${unit.trigg} in ${tree}` })}`;
  return [
    {
      name: `${name}.socket`,
      text: asText([
        '[Unit]',
        about,
        '',
        '[Socket]',
        `ListenStream=%t/${name}.sock`,
        'SocketMode=0600',
        'RemoveOnStop=true',
        'Accept=yes',
        `MaxConnections=${MECH_BUILTIN_LIMITS.socks.sockConnections}`,
        'TriggerLimitIntervalSec=0',
        '',
        '[Install]',
        'WantedBy=sockets.target',
        ...own,
      ]),
    },
    {
      name: `${name}@.service`,
      text: asText([
        '[Unit]',
        about,
        `ConditionPathIsDirectory=${asSystemdText({ text: tree })}`,
        'CollectMode=inactive-or-failed',
        '',
        '[Service]',
        'Type=exec',
        'StandardInput=socket',
        'StandardOutput=journal',
        'StandardError=journal',
        ...asExec([]),
      ]),
    },
  ];
};
