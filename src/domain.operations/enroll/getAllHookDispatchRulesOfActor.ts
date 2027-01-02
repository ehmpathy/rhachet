import { ConstraintError } from 'helpful-errors';

import type { BrainHook } from '@src/domain.objects/BrainHook';
import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { asBrainHookOfHookDispatchRule } from '@src/domain.operations/brains/dispatch/asBrainHookOfHookDispatchRule';
import { getOneHookDispatchRuleOfBrainHook } from '@src/domain.operations/brains/dispatch/getOneHookDispatchRuleOfBrainHook';
import { isHookOfUnique } from '@src/domain.operations/brains/dispatch/isHookOfUnique';
import { getOneRoleHookChanges } from '@src/domain.operations/brains/getOneRoleHookChanges';
import type { HooksOfLinkedRole } from '@src/domain.operations/init/hooks/getAllHooksOfLinkedRolesForClaudeCode';

import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = the rules that an actor's manifest should have, by what each role declares, beside what the
 *   actor has now
 * .why = with an `actors.yml` no file has the union, so each actor's rules are read off its roles. a role
 *   that can't be read keeps its rules here, as it does in the repo's own sync (F235, F247)
 *
 * .note = `linked: null` is where no one can say what claude should have, so all stays
 * .note = a role with no rule here yet, and that can't be read whole, gets the ones the repo actor has
 * .note = a `repo=.this` role with no `mech.yml` keeps its rules at an enroll, and loses them at an init:
 *   only an init, which a person asks for, takes its absence as proof (F261)
 * .note = a hook that won't make a rule, as for a matcher bash can't read, is in `faults`. what its role
 *   had on that same event stays, since one of those may be that hook as it was before
 */
export const getAllHookDispatchRulesOfActor = (input: {
  by: 'init' | 'enroll';
  linked: HooksOfLinkedRole[] | null;
  rulesOwn: HookDispatchRule[];
  rulesOfRepoActor: HookDispatchRule[];
  repoPath: string;
}): {
  rules: HookDispatchRule[];
  faults: { author: string; error: Error }[];
} => {
  const { linked, rulesOwn, rulesOfRepoActor, repoPath } = input;
  if (linked === null) return { rules: rulesOwn, faults: [] };

  // each role's own part
  const isKeptForEnroll = (author: string): boolean =>
    input.by === 'enroll' && !isMechFileOfOwnRoleHere({ author, repoPath });
  const parts = linked.flatMap(({ author, read, hooks }) => {
    const ofOwn = rulesOwn.filter((rule) => rule.author === author);
    const isFromRepoActor = read !== 'whole' && ofOwn.length === 0;
    return [
      getAllRulesOfRole({
        read: read === 'whole' && isKeptForEnroll(author) ? 'part' : read,
        hooks,
        installed: isFromRepoActor
          ? rulesOfRepoActor.filter((rule) => rule.author === author)
          : ofOwn,
        repoPath,
      }),
    ];
  });

  // and those of our own roles that are out of view
  const ofOutOfView = rulesOwn.filter(
    (rule) =>
      !linked.some((one) => one.author === rule.author) &&
      isKeptForEnroll(rule.author),
  );
  return {
    rules: [...parts.flatMap((part) => part.rules), ...ofOutOfView],
    faults: parts.flatMap((part) => part.faults),
  };
};

/**
 * .what = whether a role's `mech.yml` is here; true too of any role that is no `repo=.this` one, since a
 *   package's own manifest says what such a role has
 */
const isMechFileOfOwnRoleHere = (input: {
  author: string;
  repoPath: string;
}): boolean => {
  const role = /^repo=\.this\/role=([^/\s]+)$/.exec(input.author)?.[1];
  if (!role) return true;
  return existsSync(
    join(input.repoPath, '.agent', 'repo=.this', `role=${role}`, 'mech.yml'),
  );
};

/**
 * .what = the rules of one role: those installed, each in its place, then the new ones
 */
const getAllRulesOfRole = (input: {
  read: HooksOfLinkedRole['read'];
  hooks: BrainHook[];
  installed: HookDispatchRule[];
  repoPath: string;
}): {
  rules: HookDispatchRule[];
  faults: { author: string; error: Error }[];
} => {
  const { installed, repoPath } = input;
  const changes = getOneRoleHookChanges({
    declared: input.hooks,
    installed: installed.flatMap((rule) => [
      asBrainHookOfHookDispatchRule({ rule }),
    ]),
    read: input.read,
  });

  // make each declared one's rule anew, since a file it names may have moved
  const made = [...changes.add, ...changes.update, ...changes.same].flatMap(
    (hook) => [{ hook, ...getOneRuleOrFault({ hook, repoPath }) }],
  );
  const eventsRefused = made.flatMap(({ hook, error }) =>
    error ? [hook.event] : [],
  );
  const isGone = (hook: BrainHook): boolean =>
    changes.remove.some((one) => isHookOfUnique({ hook: one, unique: hook })) &&
    !eventsRefused.includes(hook.event);

  // each one installed stays in its place, anew where it could be made, and the rest go last
  const ofInstalled = installed.flatMap((rule) => {
    const hook = asBrainHookOfHookDispatchRule({ rule });
    if (isGone(hook)) return [];
    const anew = made.find((one) =>
      isHookOfUnique({ hook: one.hook, unique: hook }),
    );
    return [anew?.rule ?? rule];
  });
  const ofNew = made.flatMap(({ hook, rule }) =>
    rule && changes.add.includes(hook) ? [rule] : [],
  );
  return {
    rules: [...ofInstalled, ...ofNew],
    faults: made.flatMap(({ hook, error }) =>
      error ? [{ author: hook.author, error }] : [],
    ),
  };
};

/**
 * .what = the rule of a hook, or why there can be none
 */
const getOneRuleOrFault = (input: {
  hook: BrainHook;
  repoPath: string;
}):
  | { rule: HookDispatchRule; error: null }
  | { rule: null; error: ConstraintError } => {
  try {
    return { rule: getOneHookDispatchRuleOfBrainHook(input), error: null };
  } catch (error) {
    if (!(error instanceof ConstraintError)) throw error;
    return { rule: null, error };
  }
};
