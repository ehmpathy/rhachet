import {
  getDuration,
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { daoMechSockPairBatch } from '@src/access/daos/daoMechSockPairBatch';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asMechFileOfHome } from '@src/domain.operations/mech/text/asMechFileOfHome';
import { asMechCronTicksAround } from '@src/domain.operations/mech/triggs/crons/asMechCronTicksAround';
import { getOneRoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';
import { asCountText } from '@src/utils/asCountText';

import { asMechNoticeWhoseOfSkill } from './asMechNoticeWhoseOfSkill';
import type {
  MechInvocationAliveSeen,
  MechNoticeLook,
} from './genMechNoticeLook';
import { getAllMechSockPairsOpen } from './getAllMechSockPairsOpen';

const WAIT_TOLD_MS = toMilliseconds(MECH_BUILTIN_LIMITS.socks.sockWaitTold);

/**
 * .what = each invocation of a cron or a sock that has no `time.wall`, and that blocks its trigg
 * .why = it is on no ledger yet, and naught ends it. so its cron meets no tick, or its events wait, with no word
 *   from anyone (F218)
 *
 * .note = one that no unit names any more is told whatever waits: it has a place in its skill's width (F282)
 * .note = where its skill is gone, no budget can be put on it, so its cure is to end it. its gate's pid is the last
 *   part of its slug
 */
export const getAllMechNoticesOfHangs = (
  look: MechNoticeLook,
): MechNoticeFact[] => {
  const installed = look.units.flatMap(({ triggs }) => triggs);
  const pairs = getAllMechSockPairsOpen(look);

  /** what it is in the way of; null where naught */
  const asBlocked = (
    one: MechInvocationAliveSeen & { since: IsoTimeStamp },
  ): string | null => {
    if (!installed.some(({ trigg8 }) => trigg8 === one.trigg8))
      return 'no unit names its trigg any more, and it has a place in the width of its skill';
    if (one.trigg.startsWith('cron://')) {
      const ticks = asMechCronTicksAround({
        address: one.trigg,
        now: one.since,
      });
      if (ticks === null) return null;
      const [last, next, now] = [
        toMillisecondsSinceEpoch(ticks.last),
        toMillisecondsSinceEpoch(ticks.next),
        toMillisecondsSinceEpoch(look.now),
      ];
      if (next > now) return null;
      const missed = 1 + Math.floor((now - next) / (next - last));
      return `${asCountText({ count: missed, of: 'tick' })} went by with no invocation, the first at ${ticks.next}`;
    }

    // the event that it is at is `kept` too, till it is over. that one doesn't wait
    const { runtime } = look.places;
    const pair = { trigg8: one.trigg8 ?? '', clone: one.clone };
    const has =
      runtime === null
        ? []
        : daoMechSockPairBatch.get.one({ runtime, ...pair });
    const behind =
      pairs
        .find(
          ({ trigg8, recipient }) =>
            trigg8 === pair.trigg8 && recipient.clone === pair.clone,
        )
        ?.events.filter(
          ({ at, event }) => at.status === 'kept' && !has.includes(event.exid),
        ).length ?? 0;
    return behind > 0
      ? `${asCountText({ count: behind, of: 'event' })} behind it`
      : null;
  };

  return look.alive.flatMap((one): MechNoticeFact[] => {
    const { since, skill, trigg, slug } = one;
    if (one.limits['time.wall'] || since === null) return [];
    if (!/^(cron|sock):\/\//.test(trigg)) return [];
    const ageMs =
      toMillisecondsSinceEpoch(look.now) - toMillisecondsSinceEpoch(since);
    const blocked = ageMs > WAIT_TOLD_MS ? asBlocked({ ...one, since }) : null;
    if (blocked === null) return [];
    const role = installed.find(({ trigg8 }) => trigg8 === one.trigg8)?.role;
    const age = getDuration({ of: { range: { since, until: look.now } } });
    const mech = asMechOfAddress({ address: skill });
    const name = asMechName({ address: skill });
    const gitroot = look.places.tree.tree;
    const home = getOneRoleHomeRepo({
      ref: { repo: mech?.repo ?? '.this' },
      gitroot,
    });

    // while git is midway, a skill that isn't here may be back a commit later
    const isGone =
      mech?.kind === 'skill' &&
      look.view.git === null &&
      discoverSkillExecutables({
        slugRepo: mech.repo,
        slugRole: mech.role,
        slugSkill: mech.skill,
        repoPath: gitroot,
      }).length === 0;
    return [
      {
        about: slug,
        lastAsk: null,
        to: 'brain',
        stand: 'tell',
        files: [],
        whose: role
          ? { kind: 'roles', roles: [role], ifNone: 'no-one' }
          : asMechNoticeWhoseOfSkill({ skill, ifNone: 'everyone' }),
        said: {
          kind: 'node',
          node: {
            text: `${name} on ${trigg} · ${slug}`,
            below: [
              `it runs since ${since} · ${asMechFigureText({ figure: age })} so far, with no time.wall to end it`,
              blocked,
              isGone
                ? `solve = kill ${slug.split('-').at(-1)}, since ${name} is here no more, and no budget can be put on it`
                : `solve = give it a time.wall in ${asMechFileOfHome({ skill, home })}, then run rhx init, which puts this one under it too`,
            ],
          },
        },
      },
    ];
  });
};
