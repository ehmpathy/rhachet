import { getDuration, type IsoTimeStamp } from 'iso-time';

import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { asMechOutcomeWords } from '@src/domain.operations/mech/report/asMechOutcomeWords';
import { isMechRecordWordsKept } from '@src/domain.operations/mech/report/isMechRecordWordsKept';
import { asMechCallLines } from '@src/domain.operations/mech/text/asMechCallLines';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asRoleTriggTexts } from './asRoleTriggTexts';
import type { MechTriggSeen } from './getAllMechTriggsSeen';
import { asMechSockCauseText } from './socks/asMechSockCauseText';

/**
 * .what = what runs at one address → a line each: how it went last, when, and whether it is refused
 *
 * .note = the address that was asked for is in the first line already, so each names the other half
 */
export const asMechTriggsReadout = (input: {
  address: string;
  seen: MechTriggSeen[];

  /** the worktree it is read in */
  tree: string;
  now: IsoTimeStamp;
}): TreeNode[] => {
  const { address, seen, tree, now } = input;
  const nameOf = ({ run }: MechTriggSeen): string =>
    run.skill === address ? run.trigg : (run.skill ?? run.invoke ?? run.trigg);
  return seen.flatMap((one): TreeNode[] => {
    const { last, alive, quarantines } = one;
    const { invoke } = one.run;
    const name = nameOf(one);
    const isTwin = seen.filter((peer) => nameOf(peer) === name).length > 1;
    const callLines =
      isTwin && invoke
        ? [`its call = ${invoke}`]
        : asMechCallLines({ skill: one.run.skill, call: invoke });
    return [
      {
        text: [
          name,
          ...(one.kind === 'declared'
            ? asRoleTriggTexts({ found: one.run })
            : []),
          ...(one.kind === 'gone' ? ['no role here declares it now'] : []),
          ...(quarantines.length > 0 ? ['quarantined'] : []),
          ...asAliveTexts({ alive, now }),
          ...(last ? [asLastText({ last, now, quarantines })] : []),
          ...(last || alive.length > 0
            ? []
            : ['none on record in the last 7 days']),
        ].join(' · '),
        below: [
          ...callLines,
          ...(one.kind === 'declared' && one.run.lack ? [one.run.lack] : []),
          ...(last && isMechRecordWordsKept({ record: last })
            ? [
                `what it wrote = rhx roles mech ledger --invocation ${last.slug}`,
              ]
            : []),
          ...quarantines.flatMap((quarantine): TreeNode[] => {
            const node = asMechQuarantineReadout({
              seen: quarantine,
              tree,
              now,
            });
            return typeof node === 'object' && 'below' in node
              ? [
                  {
                    text: 'its quarantine',
                    below: node.below.filter(
                      (line) => !callLines.some((told) => told === line),
                    ),
                  },
                ]
              : [];
          }),
        ],
      },
    ];
  });
};

/** `alive since <when>, 3h 12m`, of the oldest where there are more */
const asAliveTexts = (input: {
  alive: MechTriggSeen['alive'];
  now: IsoTimeStamp;
}): string[] => {
  const { alive, now } = input;
  const [first] = alive;
  if (!first) return [];
  const { since } = first;
  const age = since && getDuration({ of: { range: { since, until: now } } });
  return [
    [
      alive.length > 1 ? `${alive.length} alive, the oldest` : 'alive',
      ...(since && age
        ? [`since ${since}, ${asMechFigureText({ figure: age })}`]
        : ['now']),
    ].join(' '),
  ];
};

const asLastText = (input: {
  last: MechInvocationRecordSeen;
  now: IsoTimeStamp;
  quarantines: unknown[];
}): string => {
  const { last, now, quarantines } = input;
  const { outcome } = last;

  // the head says it is quarantined, so its cause says that once more to no end
  const isSaid = 'cause' in outcome && outcome.cause === 'quarantined';
  const [went = 'ended', ...more] =
    'cause' in outcome
      ? [
          outcome.how,
          ...(isSaid && quarantines.length > 0
            ? []
            : [`since ${asMechSockCauseText({ cause: outcome.cause })}`]),
        ]
      : asMechOutcomeWords({ outcome });
  const age = getDuration({
    of: { range: { since: last.occurredAt, until: now } },
  });
  const wall = last.report?.used.time.wall ?? null;
  return [
    [`last ${went}`, ...more, `${asMechFigureText({ figure: age })} ago`].join(
      ', ',
    ),
    ...(wall ? [`wall ${asMechFigureText({ figure: wall })}`] : []),
  ].join(' · ');
};

type MechInvocationRecordSeen = NonNullable<MechTriggSeen['last']>;
