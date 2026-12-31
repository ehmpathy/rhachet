import { getDuration, type IsoTimeStamp } from 'iso-time';

import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { isWordsKept } from '@src/domain.operations/mech/report/asMechLedgerLine';
import { asMechOutcomeWords } from '@src/domain.operations/mech/report/asMechOutcomeWords';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asRoleTriggTexts } from './asRoleTriggNodes';
import type { MechTriggSeen } from './getAllMechTriggsSeen';

/**
 * .what = what runs at one address → a line each: how it went last, when, and whether it is refused
 *
 * .note = the address that was asked for is in the first line already, so each names the other half
 */
export const asMechTriggsReadout = (input: {
  address: string;
  seen: MechTriggSeen[];
  now: IsoTimeStamp;
}): TreeNode[] => {
  const { address, seen, now } = input;
  const nameOf = ({ run }: MechTriggSeen): string =>
    run.skill === address ? run.trigg : (run.skill ?? run.invoke ?? run.trigg);
  return seen.flatMap((one): TreeNode[] => {
    const { last, quarantines } = one;
    const { invoke } = one.run;
    const name = nameOf(one);
    const isTwin = seen.filter((peer) => nameOf(peer) === name).length > 1;
    return [
      {
        text: [
          name,
          ...(one.kind === 'declared'
            ? asRoleTriggTexts({ found: one.run })
            : []),
          ...(one.kind === 'gone' ? ['no role here declares it now'] : []),
          ...(quarantines.length > 0 ? ['quarantined'] : []),
          last ? asLastText({ last, now }) : 'no invocation in the last 7 days',
        ].join(' · '),
        below: [
          ...(isTwin && invoke ? [`its call = ${invoke}`] : []),
          ...(one.kind === 'declared' && one.run.lack ? [one.run.lack] : []),
          ...(last && isWordsKept({ record: last })
            ? [
                `what it wrote = rhx roles mech ledger --invocation ${last.slug}`,
              ]
            : []),
          ...quarantines.flatMap((quarantine): TreeNode[] => {
            const node = asMechQuarantineReadout({ seen: quarantine, now });
            return typeof node === 'object' && 'below' in node
              ? [{ text: 'quarantined', below: node.below }]
              : [];
          }),
        ],
      },
    ];
  });
};

const asLastText = (input: {
  last: MechInvocationRecordSeen;
  now: IsoTimeStamp;
}): string => {
  const { last, now } = input;
  const [went = 'ended', ...more] = asMechOutcomeWords(last);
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
