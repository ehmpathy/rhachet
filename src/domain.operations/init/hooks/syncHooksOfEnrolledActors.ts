import { HelpfulError, MalfunctionError } from 'helpful-errors';

import type { ActorOndisk } from '@src/domain.objects/ActorOndisk';
import { setActorSettingsDerived } from '@src/domain.operations/enroll/setActorSettingsDerived';
import type { InitStepFault } from '@src/domain.operations/init/InitStepFault';
import { isCodeDefectError } from '@src/utils/isCodeDefectError';

import { asEnrolledActorsHookSyncLines } from './asEnrolledActorsHookSyncLines';
import { asHookChangeSummary } from './asHookChangeSummary';
import { asHookChangeTally } from './asHookChangeTally';

/**
 * .what = one fault of a hook sync, and where it was
 */
type HookSyncFault = { source: string; error: Error };

/**
 * .what = derive every given actor's settings.of.repo.json from the repo actor's, narrowed to THAT
 *   actor's own roles, and print one line per actor
 * .why = the same derivation enroll runs at spawn, so an actor's settings never drift from the repo
 *   actor's, and never carry a hook of a role the actor was not enrolled in (usecase.9)
 *
 * 🔴 never a second sync into each actor's brain dir: there `settings.json` is the grove
 *   arrow into the human's home settings, so a write by that name would land the roles'
 *   hooks in `~/.claude/settings.json` (inventory.of=requirements.case=9)
 *
 * 🟡 .note = the repo actor is included: this pass is init's one writer of its `claudeMdExcludes`
 *   (enroll writes them only at spawn). with no manifest its hooks come back unchanged; under
 *   `.agent/actors.yml` it narrows from the linked roles' union like every other actor, and only its
 *   authorless hooks merge back
 * .note = a fault is collected, so one broken actor never skips the rest. `sourcesTold` are the roles
 *   whose fault was printed already, so no actor tells it again
 * .note = `broke`: each actor whose settings could not be written at all. a fault of one role is not in it
 */
export const syncHooksOfEnrolledActors = async (input: {
  actors: ActorOndisk[];
  sourcesTold: string[];
  repoPath: string;
}): Promise<{ errors: HookSyncFault[]; broke: InitStepFault[] }> => {
  // .note = deliberate mutation — the actors derive one at a time, in order, so each line prints in the
  //   order the actors were read; each list is local
  const errors: HookSyncFault[] = [];
  const broke: InitStepFault[] = [];
  const actorLines: Parameters<
    typeof asEnrolledActorsHookSyncLines
  >[0]['actors'] = [];
  for (const actor of input.actors) {
    const { outcome, upgrades, fault, faultsOfRoles } =
      await getOneEnrolledActorSettingsOutcome({
        actor,
        repoPath: input.repoPath,
      });
    const faultsNew = faultsOfRoles.filter(
      (one) => !input.sourcesTold.includes(one.source),
    );
    const source = `sync:actor=${actor.exid}`;
    if (fault) {
      errors.push({ source, error: fault });
      broke.push({ step: `the hooks of ${actor.exid}`, error: fault });
    }
    for (const { error } of faultsNew) errors.push({ source, error });
    actorLines.push({
      actorExid: actor.exid,
      outcome,
      upgrades,
      faults: faultsNew,
      hint: asErrorHintOrNull({ error: fault }),
    });
  }
  if (actorLines.length === 0) return { errors, broke };
  for (const line of asEnrolledActorsHookSyncLines({ actors: actorLines }))
    console.log(line);
  console.log('');
  return { errors, broke };
};

/**
 * .what = derive one enrolled actor's settings, and settle it into the shape its report reads: the
 *   change summary or the fault, the fault itself (always an Error), and each fault of its roles
 */
const getOneEnrolledActorSettingsOutcome = async (input: {
  actor: ActorOndisk;
  repoPath: string;
}): Promise<{
  outcome: { changes: string } | { error: Error };
  upgrades: { excludes: { dropped: string[] } };
  fault: Error | null;
  faultsOfRoles: HookSyncFault[];
}> => {
  try {
    const derived = await setActorSettingsDerived(input);
    const tally = asHookChangeTally(derived.hooks);
    const changes = asHookChangeSummary({
      created: tally.created.length,
      updated: tally.updated.length,
      deleted: tally.deleted.length,
    });
    // what the derivation upgraded in the prior settings, by noun, then by status
    const upgrades = {
      excludes: {
        dropped: derived.excludes.before.filter(
          (pattern) => !derived.excludes.after.includes(pattern),
        ),
      },
    };
    return {
      outcome: { changes },
      upgrades,
      fault: null,
      faultsOfRoles: derived.faults,
    };
  } catch (error) {
    // an allowlist: a classed or fs fault is this actor's own; a code defect surfaces loud
    if (isCodeDefectError({ error })) throw error;
    const fault =
      error instanceof Error
        ? error
        : new MalfunctionError('actor settings derivation rejected', {
            actorExid: input.actor.exid,
            reason: error,
            hint: 'rerun `rhx init`; if it fails again, report this output as a rhachet bug',
          });
    return {
      outcome: { error: fault },
      upgrades: { excludes: { dropped: [] } },
      fault,
      faultsOfRoles: [],
    };
  }
};

/**
 * .what = the `hint` a HelpfulError carries, or null
 * .why = an actor's line names the fault's class; the hint beneath it names the fix
 */
const asErrorHintOrNull = (input: { error: Error | null }): string | null => {
  if (!(input.error instanceof HelpfulError)) return null;
  const hint: unknown = input.error.metadata?.hint;
  return typeof hint === 'string' ? hint : null;
};
