import type { BrainHookEvent } from '@src/domain.objects/BrainHookEvent';
import { BrainHookFilter } from '@src/domain.objects/BrainHookFilter';
import type { Role } from '@src/domain.objects/Role';
import { RoleHookOnBrain } from '@src/domain.objects/RoleHookOnBrain';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import {
  ROLE_TRIGG_HOOK_SOURCES,
  type RoleTrigg,
} from '@src/domain.objects/RoleTrigg';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import type { MechBudgetChosen } from '@src/domain.operations/mech/budget/getAllMechBudgetsChosen';

import { BRAIN_HOOK_EVENTS } from './dispatch/constants';

/**
 * .what = how long a hook under `triggs` may take, where no budget says
 */
const TIMEOUT_OF_NO_BUDGET = 'PT60S';

/**
 * .what = a role, with the hooks of its `mech.yml` among the ones of `hooks.onBrain`, less each that the
 *   repo forbids
 * .why = there are two places to declare a hook, and one way to install it. so the two are read into one
 *   here, and all that comes after sees one list
 *
 * .note = one in both places is one, and is of `triggs` (F138, F245)
 * .note = `triggs` is each entry of the role that the repo allows; `bans` are the triggs it forbids (F297)
 */
export const asRoleWithTriggHooks = <TRole extends Role>(input: {
  role: TRole;
  ref: RoleLinkRef;
  triggs: RoleTrigg[];
  chosen: MechBudgetChosen[];
  bans: { source: string }[];
}): TRole => {
  const { role, bans } = input;
  const entries = input.triggs.filter(isTriggOfHook);
  const sourcesForbidden = ROLE_TRIGG_HOOK_SOURCES.filter((source) =>
    bans.some((ban) => ban.source === source),
  );
  const onBrain = role.hooks?.onBrain;
  if (entries.length === 0 && (!onBrain || sourcesForbidden.length === 0))
    return role;

  // each event's hooks, from the two places
  const hooksOf = (event: BrainHookEvent): RoleHookOnBrain[] => {
    const source = asSourceOfEvent({ event });
    if (sourcesForbidden.includes(source)) return [];
    const ofTriggs = entries.flatMap((entry) =>
      entry.source === source
        ? [asHookOfTrigg({ entry, ref: input.ref, chosen: input.chosen })]
        : [],
    );
    const ofOnBrain = onBrain?.[event] ?? [];
    return [
      ...ofOnBrain.filter(
        (hook) => !ofTriggs.some((one) => one.command === hook.command),
      ),
      ...ofTriggs,
    ];
  };
  return {
    ...role,
    hooks: {
      ...role.hooks,
      onBrain: Object.fromEntries(
        Array.from(BRAIN_HOOK_EVENTS, (event) => [event, hooksOf(event)]),
      ),
    },
  };
};

const isTriggOfHook = (entry: RoleTrigg): entry is RoleTrigg<'hook'> =>
  entry.kind === 'hook';

/**
 * .what = the address of an event of the brain
 */
const asSourceOfEvent = (input: {
  event: BrainHookEvent;
}): RoleTrigg<'hook'>['source'] => `hook://brain.${input.event}`;

/**
 * .what = an entry under `triggs`, as a hook of the brain
 * .why = its timeout is the wall that binds it, since what ends a hook that is past its timeout and what
 *   ends one past its budget have to agree on when
 */
const asHookOfTrigg = (input: {
  entry: RoleTrigg<'hook'>;
  ref: RoleLinkRef;
  chosen: MechBudgetChosen[];
}): RoleHookOnBrain => {
  const { entry } = input;
  const role = asRoleAddress(input.ref);
  const limits = input.chosen.find(
    (one) =>
      one.trigg === entry.source &&
      one.invoke === entry.invoke &&
      one.role === role,
  )?.limits;
  return new RoleHookOnBrain({
    command: entry.invoke,
    timeout: limits?.['time.wall']?.value ?? TIMEOUT_OF_NO_BUDGET,
    ...(entry.filter && {
      filter: new BrainHookFilter({
        what: entry.filter.what,
        ...(entry.filter.when && { when: entry.filter.when }),
      }),
    }),
    form: 'triggs',
  });
};
