import { BrainHook } from '@src/domain.objects/BrainHook';
import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHookDispatchRule } from '@src/domain.objects/BrainHookDispatchRule';
import { BrainHookFilter } from '@src/domain.objects/BrainHookFilter';
import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';
import { isBrainHookAuthorOfRole } from '@src/domain.operations/brains/isBrainHookAuthorOfRole';

import { asBrainHookDispatchEventsOfAdapter } from './asBrainHookDispatchEventsOfAdapter';
import { asBrainHookDispatchersOfRules } from './asBrainHookDispatchersOfRules';
import { asBrainHookMomentOfBrainHookDispatchEvent } from './asBrainHookMomentOfBrainHookDispatchEvent';
import { asTimeoutSecondsOfBrainHook } from './asTimeoutSecondsOfBrainHook';
import { BRAIN_HOOK_DISPATCH } from './constants';
import { getAllBrainHookDispatchEventsOfAdapter } from './getAllBrainHookDispatchEventsOfAdapter';
import { isBrainHookOfUnique } from './isBrainHookOfUnique';
import { isBrainHookReplacedByDispatch } from './isBrainHookReplacedByDispatch';

/**
 * .what = hand the brain's own adapter one dispatcher hook per event, and take back every role
 *   hook it still holds
 * .why = the rules live in the manifest; a role hook left in the settings would run twice, once
 *   by itself and once inside the dispatcher
 *
 * .note = call it after the manifest is written, so a session that reads the settings mid-sync
 *   never meets a dispatcher whose manifest lacks its rules
 * .note = a hook with no role author (a hand-added one) is never touched
 * .note = a dispatcher hook already in place, the same in command, timeout and matcher, is
 *   left as is, so a re-sync writes naught
 * .note = `rules: null` means no manifest: every dispatcher is taken back, since one named at an
 *   absent manifest would refuse every call
 */
export const setBrainHookDispatchersViaAdapter = async (input: {
  adapter: BrainHooksAdapter;
  rules: BrainHookDispatchRule[] | null;
  manifestPathRel: string;
}): Promise<{
  dispatchers: number;
  dispatchersSet: number;
  dispatchersTakenBack: number;
  roleHooksTakenBack: number;
}> => {
  const { adapter } = input;

  // the dispatcher hooks these rules need, on each event this brain's adapter can place
  const events = getAllBrainHookDispatchEventsOfAdapter({ adapter });
  const desired = asBrainHookDispatchersOfRules({
    rules: input.rules,
    events: asBrainHookDispatchEventsOfAdapter({ adapter }),
    manifestPathRel: input.manifestPathRel,
  }).flatMap((dispatcher) => [
    asBrainHookOfBrainHookDispatcher({ dispatcher, events }),
  ]);

  // what the brain's settings hold now
  const found = await adapter.dao.get.all();

  // set each dispatcher whose body differs or is absent, first: a seat that spawns mid-swap then
  //   meets a rule twice (once as a role hook, once in the dispatcher), never a guard gap
  const toSet = desired.filter(
    (want) => !found.some((hook) => isSameBody(hook, want)),
  );
  for (const want of toSet) await adapter.dao.set.upsert({ hook: want });

  // then take back each role hook (it runs as a manifest rule now) and each dispatcher no longer
  //   desired. the settings hold no role hook after any sync, so a rule never runs twice, even
  //   where an older rhachet wrote per-rule hooks back
  const toDel = found.filter((hook) =>
    isBrainHookToTakeBack({ hook, desired }),
  );
  for (const hook of toDel)
    await adapter.dao.del({
      by: {
        unique: {
          author: hook.author,
          event: hook.event,
          command: hook.command,
        },
      },
    });

  // what changed, so the sync can report the shape it wrote
  return {
    dispatchers: desired.length,
    dispatchersSet: toSet.length,
    dispatchersTakenBack: toDel.filter(
      (hook) => hook.author === BRAIN_HOOK_DISPATCH.author,
    ).length,
    roleHooksTakenBack: toDel.filter((hook) =>
      isBrainHookAuthorOfRole({ author: hook.author }),
    ).length,
  };
};

/**
 * .what = one dispatcher, as the brain hook the brain's adapter writes
 * .why = the adapter speaks BrainHook; every dispatcher is `*`, a hook with no filter, save a
 *   dispatcher on an after event, which carries `{ what: '*', when: 'after' }` so the adapter
 *   writes it under that after event
 */
const asBrainHookOfBrainHookDispatcher = (input: {
  dispatcher: ReturnType<typeof asBrainHookDispatchersOfRules>[number];
  events: BrainHookDispatchEvent[];
}): BrainHook => {
  // the moment this dispatcher's brain event stands for
  const moment = asBrainHookMomentOfBrainHookDispatchEvent({
    slug: input.dispatcher.event,
    events: input.events,
  });
  return new BrainHook({
    author: BRAIN_HOOK_DISPATCH.author,
    event: moment.event,
    command: input.dispatcher.command,
    timeout: { seconds: input.dispatcher.timeoutSeconds },
    ...(moment.when === 'after' && {
      filter: new BrainHookFilter({ what: '*', when: 'after' }),
    }),
  });
};

/**
 * .what = whether a settings hook leaves: a role hook, or a dispatcher no longer desired
 * .why = a role hook runs as a manifest rule; a stale dispatcher would run a stale event
 */
const isBrainHookToTakeBack = (input: {
  hook: BrainHook;
  desired: BrainHook[];
}): boolean => {
  if (!isBrainHookReplacedByDispatch({ hook: input.hook })) return false;
  if (input.hook.author !== BRAIN_HOOK_DISPATCH.author) return true;
  return !input.desired.some((want) => isSameBrainHook(want, input.hook));
};

/**
 * .what = whether two hooks share their unique key: author, event and command
 */
const isSameBrainHook = (left: BrainHook, right: BrainHook): boolean =>
  isBrainHookOfUnique({ hook: left, unique: right });

/**
 * .what = whether two hooks match in key, timeout, matcher and moment, so a rewrite would change
 *   naught
 * .note = the matcher counts: a found dispatcher with a filter (a union wire a prior sync wrote)
 *   differs from the desired `*`, so the sync rewrites it in place
 * .note = the moment counts: a dispatcher a prior sync wrote with no `when` sits under the
 *   before event; the desired one carries `when: 'after'`, so the sync moves it to its after event
 */
const isSameBody = (left: BrainHook, right: BrainHook): boolean =>
  isSameBrainHook(left, right) &&
  asTimeoutSecondsOfBrainHook({ timeout: left.timeout }) ===
    asTimeoutSecondsOfBrainHook({ timeout: right.timeout }) &&
  (left.filter?.what ?? '*') === (right.filter?.what ?? '*') &&
  (left.filter?.when ?? 'before') === (right.filter?.when ?? 'before');
