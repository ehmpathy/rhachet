import type { MechLineKind } from '@src/domain.objects/MechLine';
import { getOneTreeElbow } from '@src/utils/getOneTreeElbow';

import type { MechCostEvent } from './asMechCostEventsOfRules';
import type { MechCostRole } from './asMechCostRolesOfScene';
import { MECH_COST_STATUSES } from './asMechCostStatusOfLine';

/**
 * .what = the kinds of one role with a count, as `run = 17 · idle = 1`
 * .note = a zero kind is left out of a role's line; the summary names every kind
 */
const asRoleCountsWords = (input: { role: MechCostRole }): string =>
  MECH_COST_STATUSES.filter((status) => input.role.counts[status] > 0)
    .map((status) => `${status} = ${input.role.counts[status]}`)
    .join(' · ');

/**
 * .what = the `roles mech cost` readout: a branch per role, the events, then the summary
 * .why = answers "what does each role run, which of it spends past its line, and what does each
 *   tool call pay?" in one read (case=5 [t0])
 *
 * .note = the summary sums every role: its kinds sum to the lines shown, with `over` and
 *   `measured` apart
 * .note = the events branch renders only for hooks; a cron, a daemon, or a skill meets no event
 */
export const asMechCostReportLines = (input: {
  kind: MechLineKind;
  hours: number;
  roles: MechCostRole[];
  events: MechCostEvent[];
  dayFiles: number;
}): string[] => {
  // each role, its kinds then its measure
  const linesRoles = input.roles.flatMap((role) => [
    `   ├─ ${role.label}`,
    `   │  ├─ ${asRoleCountsWords({ role })}`,
    `   │  └─ over = ${role.over} · measured = ${role.measured}`,
  ]);

  // each event and tool
  const linesEvents = input.events.length
    ? [
        '   ├─ events',
        ...input.events.map(
          (event, index) =>
            `   │  ${getOneTreeElbow({ index, length: input.events.length })} ${event.event} ${event.matcher} = ${event.rules} ${event.rules === 1 ? 'rule' : 'rules'} (live ${event.live}, quarantined ${event.quarantined}) · starts ${event.starts}`,
        ),
      ]
    : [];

  // the sum over every role
  const total = (pick: (role: MechCostRole) => number): number =>
    input.roles.reduce((sum, role) => sum + pick(role), 0);
  const summary = [
    ...MECH_COST_STATUSES.map(
      (status) => `${status}=${total((role) => role.counts[status])}`,
    ),
    `over=${total((role) => role.over)}`,
    `measured=${total((role) => role.measured)}`,
  ].join(' · ');
  const noun = input.dayFiles === 1 ? 'day file' : 'day files';

  return [
    `🧮 roles mech cost --kind ${input.kind} --hours ${input.hours}`,
    ...(input.roles.length
      ? []
      : [`   ├─ no role prices a ${input.kind} line`]),
    ...linesRoles,
    ...linesEvents,
    '   └─ summary',
    `      └─ ${summary} (run ledger, ${input.dayFiles} ${noun}, ${input.hours}h)`,
  ];
};
