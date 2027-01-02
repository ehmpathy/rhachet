import type { MechBudget } from '@src/domain.objects/mech/MechBudget';
import {
  MECH_BUDGET_KEYS_LISTED,
  type MechBudgetFrom,
  type MechBudgetKey,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { asMechDir } from '@src/domain.operations/mech/address/asMechDir';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asRoleAddress } from '@src/domain.operations/mech/address/asRoleAddress';
import { asTsvLine } from '@src/infra/tsv/asTsvLine';

import { asMechBudgetAmount } from './asMechBudgetAmount';
import { asMechBudgetValues } from './asMechBudgetValues';
import type { MechNodes } from './asMechNodesOfTree';
import type { MechBudgetChosen } from './getAllMechBudgetsChosen';
import type { MechBudgetLimits } from './getOneMechBudgetForInvocation';

/**
 * .what = the version of the flat file's form
 * .why = a gate that meets another asks for a compile, and never guesses at a column
 */
export const MECH_BUDGETS_FORM = 1;

/**
 * .what = a file or a dir the budgets were made from, as it was when it was read
 *
 * .note = null for a file that was looked for and is not there: one put there later is seen too
 */
export interface MechSource {
  path: string;
  kind: 'file' | 'dir';
  stat: { mtimeNs: bigint; size: bigint } | null;
}

/**
 * .what = every limit there is here → the flat file that a gate reads
 * .why = a gate may cost a start one millisecond. so it reads no yaml and chooses naught: it takes the
 *   first line that fits
 *
 * .note = its lines are in contract 7 of the blueprint, in the order they are written here
 */
export const asMechBudgetsText = (input: {
  rhachet: string;
  tree: string;
  sources: MechSource[];
  chosen: MechBudgetChosen[];
  bans: { trigg: string; reason: string }[];
  sums: { ref: RoleLinkRef | null; budget: MechBudget }[];
  nodes: MechNodes;
  boxes: { address: string; limits: MechBudgetLimits }[];
  faults: MechManifestFault[];
}): string => {
  const { sources, chosen, nodes } = input;
  const lines: string[][] = [
    ['v', String(MECH_BUDGETS_FORM), input.rhachet],
    ['key', ...MECH_BUDGET_KEYS_LISTED],
    ['tree', input.tree],

    // what it was made from
    ...sources.flatMap(({ path, kind, stat }) =>
      kind === 'file'
        ? [
            [
              'src',
              stat ? String(stat.mtimeNs) : '-',
              stat ? String(stat.size) : '-',
              path,
            ],
          ]
        : stat
          ? [['dir', String(stat.mtimeNs), path]]
          : [],
    ),

    // the limits of each invocation, and the triggs that run none
    ...Array.from(chosen, (one) => [
      'per',
      one.mech,
      one.trigg,
      one.invoke,
      one.role,
      ...asLimitFields({ limits: one.limits }),
    ]),
    ...Array.from(input.bans, (ban) => ['forbid', ban.trigg, ban.reason]),

    // what they may use together, and where in the kernel's tree
    ...input.sums.flatMap(({ ref, budget }) => {
      const fields = asSumFields({
        budget,
        from: ref ? 'role.sum' : 'repo.sum',
      });
      return fields.some((field) => field !== '-')
        ? [['sum', ref ? asRoleAddress(ref) : '*', ...fields]]
        : [];
    }),
    ['node', '*', nodes.tree],
    ...Array.from(nodes.roles, ({ ref, node }) => [
      'node',
      asRoleAddress(ref),
      node,
    ]),
    ...input.boxes.flatMap(({ address, limits }) => {
      const box = nodes.boxes.find((one) => one.address === address);
      return box
        ? [['box', address, box.slice, ...asLimitFields({ limits })]]
        : [];
    }),
    ...getAllDiskDirs({ chosen }),

    // what is wrong, for whoever tells it
    ...Array.from(input.faults, (fault) => [
      'fault',
      fault.answer,
      fault.owner,
      fault.file,
      fault.line === null ? '-' : String(fault.line),
      fault.place || '-',
      fault.what,
      fault.binds ?? '-',
    ]),
  ];
  return `${Array.from(lines, (fields) => asTsvLine({ fields })).join('\n')}\n`;
};

/**
 * .what = each dir that a disk sum totals, once: that of each skill with a disk key, on any trigg
 */
const getAllDiskDirs = (input: { chosen: MechBudgetChosen[] }): string[][] => {
  const addresses = input.chosen.flatMap((one) =>
    one.limits['iron.disk.size'] || one.limits['iron.disk.rate']
      ? [one.mech]
      : [],
  );
  return [...new Set(addresses)].flatMap((address) => {
    const mech = asMechOfAddress({ address });
    return mech ? [['disk', asRoleAddress(mech), asMechDir({ mech })]] : [];
  });
};

const asLimitFields = (input: { limits: MechBudgetLimits }): string[] =>
  Array.from(MECH_BUDGET_KEYS_LISTED, (key) => {
    const limit = input.limits[key];
    return limit ? asField({ key, ...limit }) : '-';
  });

const asSumFields = (input: {
  budget: MechBudget;
  from: 'role.sum' | 'repo.sum';
}): string[] => {
  const values = asMechBudgetValues({ budget: input.budget });
  return Array.from(MECH_BUDGET_KEYS_LISTED, (key) => {
    const value = values[key];
    return value === undefined
      ? '-'
      : asField({ key, value, from: input.from });
  });
};

/**
 * .what = one value as the kernel counts it, with the layer it came from: `268435456:role.per.default`
 *
 * .note = cores go by the thousandth, so the gate has whole numbers alone
 */
const asField = (input: {
  key: MechBudgetKey;
  value: Parameters<typeof asMechBudgetAmount>[0]['value'];
  from: MechBudgetFrom | 'role.sum' | 'repo.sum';
}): string => {
  const amount = asMechBudgetAmount({ value: input.value });
  const whole =
    input.key === 'iron.cpu.rate'
      ? Math.max(1, Math.round(amount * 1000))
      : Math.round(amount);
  return `${whole}:${input.from}`;
};
