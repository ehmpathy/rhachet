import { serialize } from 'domain-objects';
import { ConstraintError } from 'helpful-errors';

import type { BrainHook } from '@src/domain.objects/BrainHook';
import type { RoleHooksRead } from '@src/domain.objects/RoleHooksRead';

import { asTimeoutMillisecondsOfBrainHook } from './dispatch/asTimeoutMillisecondsOfBrainHook';
import { isHookOfUnique } from './dispatch/isHookOfUnique';

/**
 * .what = what one role's declared hooks do to its installed ones
 *
 * .note = `same` are declared, and installed as declared
 * .note = `kept` are installed, and stay as they are, since the declaration can't be trusted over them
 */
export interface RoleHookChanges {
  add: BrainHook[];
  update: BrainHook[];
  remove: BrainHook[];
  same: BrainHook[];
  kept: BrainHook[];
}

/**
 * .what = which of a role's hooks to add, change, take away, and leave
 * .why = a fault that hides a guard's declaration must never take the guard away, nor write it over with
 *   an older one (F230, F247). one operation says so, for the repo's hooks and for each actor's
 *
 * | the role was read | its rules                                                                      |
 * |-------------------|--------------------------------------------------------------------------------|
 * | `whole`           | as declared, a move back to `hooks.onBrain` too                                |
 * | `part`            | none is taken away, and one of `triggs` is changed by a `triggs` entry alone   |
 * | `none`            | naught changes                                                                 |
 */
export const getOneRoleHookChanges = (input: {
  declared: BrainHook[];
  installed: BrainHook[];
  read: RoleHooksRead;
}): RoleHookChanges => {
  const { declared, installed, read } = input;
  if (read === 'none')
    return { add: [], update: [], remove: [], same: [], kept: installed };

  // each declared hook, beside the one installed for it, if any
  const pairs = declared.flatMap((hook) => [
    {
      hook,
      found: installed.find((one) =>
        isHookOfUnique({ hook: one, unique: hook }),
      ),
    },
  ]);
  const isOutranked = (pair: (typeof pairs)[number]): boolean =>
    read === 'part' &&
    pair.found?.form === 'triggs' &&
    pair.hook.form !== 'triggs';
  const isSame = (pair: (typeof pairs)[number]): boolean =>
    !!pair.found &&
    isHookBodyEqual({ left: pair.found, right: pair.hook }) &&
    !isHookFormOther({ declared: pair.hook, found: pair.found });
  const undeclared = installed.filter(
    (one) => !declared.some((hook) => isHookOfUnique({ hook, unique: one })),
  );

  return {
    add: pairs.flatMap(({ hook, found }) => (found ? [] : [hook])),
    update: pairs.flatMap((pair) =>
      pair.found && !isOutranked(pair) && !isSame(pair) ? [pair.hook] : [],
    ),
    same: pairs.flatMap((pair) =>
      !isOutranked(pair) && isSame(pair) ? [pair.hook] : [],
    ),
    remove: read === 'whole' ? undeclared : [],
    kept: [
      ...pairs.flatMap((pair) =>
        pair.found && isOutranked(pair) ? [pair.found] : [],
      ),
      ...(read === 'part' ? undeclared : []),
    ],
  };
};

/**
 * .what = whether two hooks have the same body, with each timeout compared as a duration
 * .why = a brain keeps a timeout in its own unit (claude: milliseconds) and reads it back
 *   so (`{ milliseconds: 30000 }`), while a role declares it as an iso duration (`PT30S`).
 *   the same duration in two shapes must compare equal, or every re-sync rewrites the hook
 */
const isHookBodyEqual = (input: {
  left: BrainHook;
  right: BrainHook;
}): boolean => asHookComparable(input.left) === asHookComparable(input.right);

/**
 * .what = whether a hook is installed as of the other of the two places a role may declare one in
 * .why = what a guard's exit code says differs by that place, so a hook that moved from one to the
 *   other is a change, though all else of it is the same (F245)
 *
 * .note = a brain that keeps no form says none, and is asked for no change by it, or each sync would
 *   write that hook anew
 */
const isHookFormOther = (input: {
  declared: BrainHook;
  found: BrainHook;
}): boolean =>
  input.found.form !== undefined &&
  input.found.form !== (input.declared.form ?? 'onBrain');

/**
 * .what = a hook serialized with its timeout as milliseconds, and its default filter.when
 *   dropped
 * .why = `when: 'before'` is the default an onTool hook fires at, so a brain that keeps no
 *   `when` (claude: PreToolUse) reads the hook back without it. a declared default and an
 *   absent one are the same hook
 */
const asHookComparable = (hook: BrainHook): string => {
  const { when, ...filterRest } = hook.filter ?? {};
  const filter =
    when === 'before' ? filterRest : { ...filterRest, ...(when && { when }) };
  const hasFilter = Object.keys(filter).length > 0;
  return serialize({
    ...hook,
    form: undefined,
    timeout: asTimeoutComparable({ timeout: hook.timeout }),
    filter: hasFilter ? filter : undefined,
  });
};

/**
 * .what = a timeout as milliseconds when it reads as a duration (iso or `10s`), else as declared
 * .why = the diff only decides whether a hook is rewritten; whether a timeout is valid is
 *   the brain adapter's call. a short form may be read back in another unit (the dispatch
 *   manifest has seconds), so both read as milliseconds; a string that is no duration keeps
 *   the raw compare, rather than a throw from the diff for every hook of its role
 */
const asTimeoutComparable = (input: {
  timeout: BrainHook['timeout'];
}): unknown => {
  try {
    return asTimeoutMillisecondsOfBrainHook({ timeout: input.timeout });
  } catch (error) {
    if (!(error instanceof ConstraintError)) throw error;
    return input.timeout;
  }
};
