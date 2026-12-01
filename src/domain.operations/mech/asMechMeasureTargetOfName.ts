import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asMechLedgerKey } from './asMechLedgerKey';
import { asMechLineOfHookDispatchRule } from './asMechLineOfHookDispatchRule';
import { asMechNearestKeys } from './asMechNearestKeys';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

/**
 * .what = the priced hook a `--hook` name names: its key, its line, its mech.yml, and every
 *   manifest rule that wires it
 *
 * .note = a line wired on two events has two rules; the measure runs a payload through the one
 *   of its own event
 */
export interface MechMeasureTarget {
  key: string;
  lineName: string;
  mechFile: MechFileOfRole;
  rules: HookDispatchRule[];
}

/**
 * .what = the priced hook a name names, a full key or a line name, among the rules a manifest wires
 * .why = an operator types the short name they see in mech.yml; a measure needs the rules the
 *   dispatcher runs for it, so a line no manifest wires is no target
 *
 * .note = the keys nearest the name where none fits, so the caller refuses with a next move
 * .note = a line name two roles share casts to the first rule's line, in manifest order
 */
export const asMechMeasureTargetOfName = (input: {
  name: string;
  rules: HookDispatchRule[];
  mechFiles: MechFileOfRole[];
}): { target: MechMeasureTarget } | { target: null; nearest: string[] } => {
  // every wired priced line, with its key and its source file
  const wired = input.rules.flatMap((rule) => {
    const found = asMechLineOfHookDispatchRule({
      rule,
      mechFiles: input.mechFiles,
    });
    const mechFile = input.mechFiles.find((one) => one.path === found?.path);
    if (!found || !mechFile) return [];
    const key = asMechLedgerKey({
      author: rule.author,
      lineName: found.line.name,
    });
    return [{ rule, key, lineName: found.line.name, mechFile }];
  });

  // the key the name names, by full key first, then by line name
  const hit =
    wired.find((one) => one.key === input.name) ??
    wired.find((one) => one.lineName === input.name);
  if (!hit)
    return {
      target: null,
      nearest: asMechNearestKeys({
        name: input.name,
        candidates: [...new Set(wired.map((one) => one.key))],
      }),
    };
  return {
    target: {
      key: hit.key,
      lineName: hit.lineName,
      mechFile: hit.mechFile,
      rules: wired.filter((one) => one.key === hit.key).map((one) => one.rule),
    },
  };
};
