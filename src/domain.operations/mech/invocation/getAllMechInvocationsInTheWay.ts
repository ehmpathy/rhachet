import type { IsoTimeStamp } from 'iso-time';

import type { MechInvocationOutcome } from '@src/domain.objects/mech/MechInvocationOutcome';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';

import type { MechInvocationOfFile } from './asMechInvocationOfFile';
import { getAllMechInvocationsAlive } from './getAllMechInvocationsAlive';
import {
  getAllMechInvocationsAliveSince,
  type MechInvocationAliveSince,
} from './getAllMechInvocationsAliveSince';

/** who found no room: what it runs, on what, and the sums it is in by its file */
type Asker = Pick<MechInvocationOfFile, 'skill' | 'trigg' | 'places'>;

/**
 * .what = where an invocation found no room, whoever has that room now, the oldest first; none for any other outcome
 * .why = one that hangs is on no ledger, so without this whoever was refused can't tell it from a burst
 *
 * .note = it is a look at the moment after: one that ended meanwhile is not in it
 * .note = who counts at a width is the gate's to say (`width.rs`), and `gate.width` [case7] judges that the
 *   two agree. a sum that is spent has each one of its role or repo in it, whoever called that one
 */
export const getAllMechInvocationsInTheWay = (
  input: {
    of: Asker;

    /** the one that found no room, which is in no way of its own; null where it has no file */
    slug: string | null;
    outcome: MechInvocationOutcome;
    now: IsoTimeStamp;
  },
  context: { runtime: string | null },
): MechInvocationAliveSince[] => {
  const { of, slug, outcome, now } = input;
  const { cause } = { cause: null, ...outcome };
  const isInTheWay = IN_THE_WAY_BY_CAUSE.find(([word]) => word === cause)?.[1];
  if (!isInTheWay) return [];
  const slugs = new Set(
    getAllMechInvocationsAlive(context)
      .filter((one) => one.slug !== slug && isInTheWay({ one, of }))
      .flatMap((one) => [one.slug]),
  );
  return getAllMechInvocationsAliveSince({ now }, context).filter((one) =>
    slugs.has(one.slug),
  );
};

/** one past its verdict has no place any more */
const isAtWork = (one: MechInvocationOfFile): boolean =>
  one.stage === 'unbegun' || one.stage === 'at-work';

/** one that an invocation called is part of its invoker's task, and has no place in a sum */
const isRootTask = (one: MechInvocationOfFile): boolean =>
  one.places.every(({ n }) => n !== null);

/** whose sum it is in: by the place its file names, and by its own address where that names none */
const asRoleOfSum = (one: Asker): string | null => {
  const place = one.places.find(
    ({ whose }) => whose !== 'repo' && !whose.includes('/trigg='),
  );
  if (place) return place.whose;
  const mech = asMechOfAddress({ address: one.skill });
  return mech && asRoleAddress(mech);
};

/** by the word of each outcome that is for want of room */
const IN_THE_WAY_BY_CAUSE: [
  string,
  (input: { one: MechInvocationOfFile; of: Asker }) => boolean,
][] = [
  [
    'skill-full',
    ({ one, of }) =>
      isAtWork(one) && one.skill === of.skill && one.trigg === of.trigg,
  ],
  [
    'role-full',
    ({ one, of }) =>
      isAtWork(one) && isRootTask(one) && asRoleOfSum(one) === asRoleOfSum(of),
  ],
  ['repo-full', ({ one }) => isAtWork(one) && isRootTask(one)],
  ['role-spent', ({ one, of }) => asRoleOfSum(one) === asRoleOfSum(of)],
  ['repo-spent', () => true],
];
