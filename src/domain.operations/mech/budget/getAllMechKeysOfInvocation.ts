import {
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';

import { asMechCachePath } from './asMechCachePath';

/**
 * .what = the keys that would bind one invocation, by the flat file: its own, and those of its two sums
 * .why = where no gate can bind it, its caller is told which limits are off, and only where there is one
 *   (F175)
 *
 * .note = the gate reads the same lines in `budgets.rs`, and one test judges the two
 * .note = the file is read as it stands, with no compile: on such a box it binds naught
 */
export const getAllMechKeysOfInvocation = (
  input: {
    skill: string;
    trigg: string;
    invoke: string;

    /** the role that wrote its entry; null for a direct call */
    role: RoleLinkRef | null;
  },
  context: { gitroot: string },
): { own: MechBudgetKey[]; sums: MechBudgetKey[] } => {
  const text = getFileContentOrNull({
    path: asMechCachePath({ gitroot: context.gitroot, of: 'budgets' }),
  });
  const lines = Array.from(text?.split('\n') ?? [], (line) =>
    asFieldsOfTsvLine({ line }),
  );
  const keys = lines.find((line) => line[0] === 'key')?.slice(1) ?? [];
  const asKeysOf = (values: string[]): MechBudgetKey[] =>
    MECH_BUDGET_KEYS_LISTED.filter((key) =>
      /^\d/.test(values[keys.indexOf(key)] ?? ''),
    );

  // the first line that fits it
  const mech = asMechOfAddress({ address: input.skill });
  const ofRole = mech ? asRoleAddress(mech) : null;
  const wanted = [
    [input.skill, `${ofRole}/*`],
    [input.trigg],
    [input.invoke],
    [input.role ? asRoleAddress(input.role) : '*'],
  ];
  const own = lines.find(
    ([word, ...fields]) =>
      word === 'per' &&
      wanted.every((any, at) => {
        const field = fields[at] ?? '';
        return field === '*' || any.includes(field);
      }),
  );
  const sums = lines.flatMap(([word, whose, ...values]) =>
    word === 'sum' && (whose === '*' || whose === ofRole)
      ? asKeysOf(values)
      : [],
  );
  return { own: own ? asKeysOf(own.slice(5)) : [], sums: [...new Set(sums)] };
};
