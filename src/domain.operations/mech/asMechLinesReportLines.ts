import { BRAIN_HOOK_EVENTS } from '@src/domain.objects/BrainHookEvent';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';
import type { Role } from '@src/domain.objects/Role';

import { asMechLinesOfRole } from './asMechLinesOfRole';
import { asRunPathOfCommand } from './asRunPathOfCommand';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';
import { isMechLineOfHookCommand } from './isMechLineOfHookCommand';

/**
 * .what = the key a human names a mech by: `<repo>.<role>.<name>` (a lead `.` of the repo cut)
 */
const asMechKey = (input: {
  repoSlug: string;
  roleSlug: string;
  name: string;
}): string =>
  `${input.repoSlug.replace(/^\./, '')}.${input.roleSlug}.${input.name}`;

/**
 * .what = the name of a hook no line binds: its file name, `.sh` cut, else its command
 */
const asNameOfCommand = (command: string): string => {
  const path = asRunPathOfCommand({ command });
  return path ? (path.split('/').pop() ?? path).replace(/\.sh$/, '') : command;
};

/**
 * .what = one labeled group of keys, as tree lines under a parent branch
 */
const asGroupLines = (input: {
  label: string;
  keys: string[];
  isLast: boolean;
}): string[] => {
  const trunk = input.isLast ? '   ' : '│  ';
  return [
    `   ${input.isLast ? '└─' : '├─'} ${input.label}`,
    ...input.keys.map(
      (key, index) =>
        `   ${trunk}${index === input.keys.length - 1 ? '└─' : '├─'} ${key}`,
    ),
  ];
};

/**
 * .what = the `🧮 hook lines` report of an init: how many lines, and each hook that runs at the
 *   stock price or was dropped
 * .why = a role author sees, at the moment they run init, which hooks their mech.yml prices and
 *   which it does not; never a silent outcome
 *
 * .note = empty where the repo has no mech.yml: a repo that prices naught sees no new output
 * .note = `unpriced` names each hook of a linked role that no line with a cost binds; it runs
 *   at the stock price
 * .note = `dropped` names each drop line, with its why
 * .note = `quarantined` names each benched line; a safety line over its line has a marker too, yet
 *   runs live, so it has its own group with the cure
 * .note = `unsupported` names each cron or daemon line where this host has no user systemd
 */
export const asMechLinesReportLines = (input: {
  mechFiles: MechFileOfRole[];
  roles: HasRepo<Role>[];
  markers: MechQuarantineMarker[];
  isSystemdReachable: boolean;
}): string[] => {
  if (!input.mechFiles.length) return [];
  const countLines = input.mechFiles.reduce(
    (sum, one) => sum + one.file.lines.length,
    0,
  );

  // each hook of each role that no priced line binds
  const unpriced = input.roles.flatMap((role) => {
    const lines = asMechLinesOfRole({
      mechFiles: input.mechFiles,
      repoSlug: role.repo,
      roleSlug: role.slug,
    });
    const onBrain = role.hooks?.onBrain ?? {};
    return BRAIN_HOOK_EVENTS.flatMap((event) => onBrain[event] ?? [])
      .filter(
        (hook) =>
          !lines.some(
            ({ line }) =>
              (line.cost.pute.cpu !== null || line.cost.time.wall !== null) &&
              isMechLineOfHookCommand({
                line,
                command: hook.command,
                roleSlug: role.slug,
              }),
          ),
      )
      .map((hook) =>
        asMechKey({
          repoSlug: role.repo,
          roleSlug: role.slug,
          name: asNameOfCommand(hook.command),
        }),
      );
  });

  // each drop line, with its why
  const dropped = input.mechFiles.flatMap((one) =>
    one.file.lines
      .filter((line) => line.drop)
      .map(
        (line) =>
          `${asMechKey({ repoSlug: one.repoSlug, roleSlug: one.roleSlug, name: line.name })} (drop true · why = ${line.why})`,
      ),
  );

  // each benched line, and each safety line over its line that the dispatcher keeps live
  const quarantined = input.markers
    .filter((marker) => !marker.safety)
    .flatMap((marker) => [marker.key.replace(/^\./, '')]);
  const safetyOver = input.markers
    .filter((marker) => marker.safety)
    .flatMap((marker) => [marker.key.replace(/^\./, '')]);

  // each timed or resident line this host cannot run
  const unsupported = input.isSystemdReachable
    ? []
    : input.mechFiles.flatMap((one) =>
        one.file.lines
          .filter((line) => line.kind === 'cron' || line.kind === 'daemon')
          .flatMap((line) => [
            `${asMechKey({ repoSlug: one.repoSlug, roleSlug: one.roleSlug, name: line.name })} (${line.kind}, no systemd user on this host)`,
          ]),
      );

  const groups = [
    { label: 'unpriced', keys: [...new Set(unpriced)] },
    { label: 'quarantined', keys: quarantined },
    { label: 'dropped', keys: dropped },
    { label: 'unsupported', keys: unsupported },
    {
      label: '✋ over its line, a safety hook kept live',
      keys: safetyOver.length
        ? [
            ...safetyOver,
            `cure its cost, then rhx roles mech quarantine del --mech ${safetyOver.length === 1 ? safetyOver[0] : '<key>'}`,
          ]
        : [],
    },
  ].filter((group) => group.keys.length);
  const countFiles = input.mechFiles.length;
  return [
    '🧮 hook lines',
    `   ${groups.length ? '├─' : '└─'} ${countLines} ${countLines === 1 ? 'line' : 'lines'} in ${countFiles} mech.yml`,
    ...groups.flatMap((group, index) =>
      asGroupLines({ ...group, isLast: index === groups.length - 1 }),
    ),
  ];
};
