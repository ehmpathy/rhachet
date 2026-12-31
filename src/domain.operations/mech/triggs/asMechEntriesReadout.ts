import { getDuration, type IsoTimeStamp } from 'iso-time';

import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { isWordsKept } from '@src/domain.operations/mech/report/asMechLedgerLine';
import { asMechOutcomeWords } from '@src/domain.operations/mech/report/asMechOutcomeWords';
import type { TreeNode } from '@src/utils/asTreeNodeLines';

import { asRoleTriggTexts } from './asRoleTriggNodes';
import type { MechEntrySeen } from './getAllMechEntriesSeen';

/**
 * .what = what runs at one address → a line each: how it went last, when, and whether it is refused
 *
 * .note = the address that was asked for is in the first line already, so each names the other half
 */
export const asMechEntriesReadout = (input: {
  address: string;
  seen: MechEntrySeen[];
  now: IsoTimeStamp;
}): TreeNode[] => {
  const { address, seen, now } = input;
  const nameOf = (one: MechEntrySeen): string =>
    one.skill === address
      ? one.trigg
      : (one.skill ?? one.entry?.invoke ?? one.trigg);
  return seen.flatMap((one): TreeNode[] => {
    const { entry, last, quarantines } = one;
    const name = nameOf(one);
    const isTwin = seen.filter((peer) => nameOf(peer) === name).length > 1;
    const invoke =
      entry?.invoke ??
      (last && 'invoke' in last.invoked ? last.invoked.invoke : null);
    return [
      {
        text: [
          name,
          ...(entry ? asRoleTriggTexts({ entry }) : []),
          ...(!entry && one.trigg !== 'call'
            ? ['no entry here has it now']
            : []),
          ...(quarantines.length > 0 ? ['quarantined'] : []),
          last ? asLastText({ last, now }) : 'no invocation in the last 7 days',
        ].join(' · '),
        below: [
          ...(isTwin && invoke ? [`its call = ${invoke}`] : []),
          ...(entry?.lack ? [entry.lack] : []),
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
  last: NonNullable<MechEntrySeen['last']>;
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
