import { getDuration } from 'iso-time';

import { daoMechBudgetStrikes } from '@src/access/daos/daoMechBudgetStrikes';
import type { MechBudgetStrike } from '@src/domain.objects/mech/MechBudgetStrike';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechFigureText } from '@src/domain.operations/mech/invocation/asMechFigureText';
import { asMechFixAboutOfStrike } from '@src/domain.operations/mech/invocation/asMechFixAboutOfStrike';
import { asMechFixLines } from '@src/domain.operations/mech/invocation/asMechFixLines';
import { asMechStrikeText } from '@src/domain.operations/mech/strike/asMechStrikeText';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { asCountText } from '@src/utils/asCountText';

import { asMechNoticeWhoseOfSkill } from './asMechNoticeWhoseOfSkill';
import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = the strikes that no invoker was there to hear: of a hook, a cron, a sock, and of a keeper's box
 * .why = claude shows a clone a hook's stderr only where that hook denies, and a cron's words are in the journal. so
 *   with no word here the first anyone hears of it is the quarantine (F238)
 *
 * .note = its mark says which, and the strikes themselves say what (F240). `covered` where a quarantine says it
 *   already, or where each of them is gone: then there is naught to say, and its mark goes
 */
export const getAllMechNoticesOfStrikes = (
  look: MechNoticeLook,
): MechNoticeFact[] =>
  look.marks.flatMap(({ path, notice }): MechNoticeFact[] => {
    if (notice.kind !== 'struck') return [];
    const { skill, trigg, invocations } = notice;
    const { tree } = look.places.tree;

    // a strike of an event for one clone alone is counted for that clone
    const clones = [
      null,
      ...look.view.clones.flatMap(({ serial }) => [serial]),
    ];
    const strikes = clones
      .flatMap((clone) =>
        daoMechBudgetStrikes.get({ tree, reach: { skill, trigg, clone } }),
      )
      .filter(({ record }) => invocations.includes(record))
      .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
    const last = strikes.at(-1);
    const isQuarantined = look.quarantines.some(
      (seen) =>
        seen.kind === 'named' &&
        seen.reach.skill === skill &&
        seen.reach.trigg === trigg &&
        seen.order !== null &&
        'strikes' in seen.order.grounds,
    );
    const mech = asMechOfAddress({ address: skill });
    return [
      {
        about: `${skill} ${trigg}`,
        ...{ mark: null, to: 'brain', files: [path] },
        whose: asMechNoticeWhoseOfSkill({ skill, ifNone: 'no-one' }),
        stand: isQuarantined || !last ? 'covered' : 'tell',
        said: {
          kind: 'node',
          node: {
            text: `${asMechName({ address: skill })} on ${trigg} · ${asCountText({ count: strikes.length, of: 'strike' })}`,
            below: [
              ...strikes.flatMap((strike) => [asLine({ strike }, look)]),
              ...(last ? asPrintedNodes({ trigg, strike: last }) : []),
              ...(last
                ? asMechFixLines({
                    ...{ skill, trigg, reach: null },
                    about: asMechFixAboutOfStrike({ strike: last }),
                    home: getOneRoleHomeRepo({
                      ref: { repo: mech?.repo ?? '.this' },
                      gitroot: tree,
                    }),
                  })
                : []),
            ],
          },
        },
      },
    ];
  });

const asLine = (
  input: { strike: MechBudgetStrike },
  look: Pick<MechNoticeLook, 'now'>,
): string => {
  const { strike } = input;
  const age = getDuration({
    of: { range: { since: strike.occurredAt, until: look.now } },
  });
  return `${strike.occurredAt} · ${asMechFigureText({ figure: age })} ago · ${asMechStrikeText({ strike })}`;
};

/** a hook's words were the brain's. of any other, no one here saw them */
const asPrintedNodes = (input: {
  trigg: string;
  strike: MechBudgetStrike;
}): string[] =>
  input.trigg.startsWith('hook://') && input.strike.kind !== 'box'
    ? []
    : [
        `what it printed = rhx roles mech ledger --invocation ${input.strike.record}`,
      ];
