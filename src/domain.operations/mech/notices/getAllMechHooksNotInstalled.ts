import { BrainHook } from '@src/domain.objects/BrainHook';
import { BrainHookFilter } from '@src/domain.objects/BrainHookFilter';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { ROLE_TRIGG_HOOK_SOURCES } from '@src/domain.objects/RoleTrigg';
import { asHookAuthorOfRole } from '@src/domain.operations/brains/asHookAuthorOfRole';
import { asBrainHookOfHookDispatchRule } from '@src/domain.operations/brains/dispatch/asBrainHookOfHookDispatchRule';
import { BRAIN_HOOK_EVENTS } from '@src/domain.operations/brains/dispatch/constants';
import { getOneHookDispatchManifest } from '@src/domain.operations/brains/dispatch/getOneHookDispatchManifest';
import { isHookOfUnique } from '@src/domain.operations/brains/dispatch/isHookOfUnique';
import { getOneRoleHookChanges } from '@src/domain.operations/brains/getOneRoleHookChanges';

import type { MechNoticeLook } from './genMechNoticeLook';

/**
 * .what = one trigg that isn't here as it is declared, and what an init here would do with it
 */
export interface MechTriggNotInstalled {
  trigg: string;
  role: RoleLinkRef;

  /** its call as its role wrote it, or the skill where a unit alone knows it */
  runs: string;
  word: 'add' | 'edited' | 'banned' | 'goes' | 'no-node';
}

/**
 * .what = each hook under `triggs`, of a role this clone carries, that its own dispatcher doesn't run as declared
 * .why = a guard that no one installed denies naught, and says naught of that
 *
 * .note = one under `hooks.onBrain` stands in its package's code, which no stop loads, so none of those is asked for
 * .note = its timeout is no reason for a word: a budget that was edited binds the next invocation by itself
 */
export const getAllMechHooksNotInstalled = async (
  look: MechNoticeLook,
): Promise<MechTriggNotInstalled[]> => {
  const { manifest, roles, mechs } = look;
  const read =
    manifest === null
      ? null
      : await getOneHookDispatchManifest({ path: manifest });
  if (!read || !roles) return [];
  const all = Array.from(read.rules, (rule) =>
    asBrainHookOfHookDispatchRule({ rule }),
  );
  return mechs.roles.flatMap(({ ref, status, mechs: own }) => {
    const isCarried = roles.some(
      (one) => one.repo === ref.repo && one.role === ref.role,
    );
    if (!isCarried) return [];
    const author = asHookAuthorOfRole(ref);
    const installed = all.filter(
      (hook) => hook.author === author && hook.form === 'triggs',
    );
    const declared = own.triggs.flatMap((trigg): BrainHook[] => {
      const { kind, source, invoke, filter } = trigg;
      const event = BRAIN_HOOK_EVENTS.find(
        (one) => source === `hook://brain.${one}`,
      );
      if (kind !== 'hook' || !event) return [];
      const unique = { author, event, command: invoke };
      return [
        new BrainHook({
          ...unique,
          timeout:
            installed.find((hook) => isHookOfUnique({ hook, unique }))
              ?.timeout ?? 'PT60S',
          ...(filter &&
            'when' in filter && {
              filter: new BrainHookFilter({
                what: filter.what,
                ...(filter.when && { when: filter.when }),
              }),
            }),
          form: 'triggs',
        }),
      ];
    });
    const changes = getOneRoleHookChanges({
      declared,
      installed,
      read: status === 'read' ? 'whole' : 'part',
    });
    const asFound = (
      hook: BrainHook,
      word: MechTriggNotInstalled['word'],
    ): MechTriggNotInstalled => ({
      trigg: asSource(hook),
      role: ref,
      runs: hook.command,
      word,
    });
    return [
      ...changes.add.flatMap((hook) => [asFound(hook, 'add')]),
      ...changes.update.flatMap((hook) => [asFound(hook, 'edited')]),
      ...changes.remove.flatMap((hook) => [
        asFound(
          hook,
          mechs.bans.some(({ source }) => source === asSource(hook))
            ? 'banned'
            : 'goes',
        ),
      ]),
    ];
  });
};

const asSource = (hook: BrainHook): string =>
  ROLE_TRIGG_HOOK_SOURCES.find(
    (source) => source === `hook://brain.${hook.event}`,
  ) ?? hook.event;
