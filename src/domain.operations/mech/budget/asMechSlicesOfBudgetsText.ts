import {
  MECH_BUDGET_FROMS,
  MECH_BUDGET_KEYS_LISTED,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechLimit } from '@src/domain.objects/mech/MechLimit';
import type { MechSliceLimits } from '@src/domain.operations/mech/sum/asMechSliceText';
import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import { asFieldsOfTsvLine } from '@src/infra/tsv/asFieldsOfTsvLine';

import { join } from 'node:path';
import { MECH_BUDGETS_FORM } from './asMechBudgetsText';

/**
 * .what = the box of one keeper, as the flat file has it
 *
 * .note = each `node` here is a path below the person's own root in the kernel's tree
 */
export interface MechBoxCompiled {
  skill: string;
  slice: string;
  node: string;

  /** the nodes of its two sums, above it */
  sums: { role: string; repo: string };

  /** only the keys that have one */
  limits: { [K in keyof MechSliceLimits]?: MechLimit<K> };
}

/**
 * .what = the node of one sum, where that is a slice: a role's with a keeper, or the repo's of such a role
 */
export interface MechSumCompiled {
  /** the role's address, or `*` for the repo's */
  owner: string;
  slice: string;
  node: string;
  limits: Omit<MechSliceLimits, 'proc.depth'>;
}

/**
 * .what = the flat file → each slice it has: the boxes of keepers, and the sums above them
 * .why = whoever makes one, limits one, or strikes for one goes by what binds, which is that file, and reads
 *   no yaml for it
 *
 * .note = a file of another form has none: a compile is due, and the gate asks for it
 */
export const asMechSlicesOfBudgetsText = (input: {
  text: string;
}): { boxes: MechBoxCompiled[]; sums: MechSumCompiled[] } => {
  const lines = Array.from(input.text.split('\n'), (line) =>
    asFieldsOfTsvLine({ line }),
  );
  const of = (word: string): string[][] =>
    lines.flatMap(([first, ...fields]) => (first === word ? [fields] : []));
  const slices = of('node').flatMap(([owner, node = '']) => {
    const slice = node.split('/').at(-1) ?? '';
    return owner && slice.endsWith('.slice') ? [{ owner, node, slice }] : [];
  });
  const repo = slices.find(({ owner }) => owner === '*');
  if (of('v')[0]?.[0] !== String(MECH_BUDGETS_FORM) || !repo)
    return { boxes: [], sums: [] };
  return {
    sums: slices.flatMap(({ owner, slice, node }): MechSumCompiled[] => {
      const [, ...fields] = of('sum').find(([first]) => first === owner) ?? [];
      const ram = asCountOrNull({ fields, key: 'iron.ram.size' });
      const rate = asCountOrNull({ fields, key: 'iron.cpu.rate' });
      return [
        {
          owner,
          slice,
          node,
          limits: {
            ...(ram && { 'iron.ram.size': asRam(ram) }),
            ...(rate && { 'iron.cpu.rate': asRate(rate) }),
          },
        },
      ];
    }),
    boxes: of('box').flatMap(
      ([skill = '', slice = '', ...fields]): MechBoxCompiled[] => {
        // systemd nests a slice by its name, so its role's is the one that its own begins with
        const role = slices.find(
          (one) =>
            one !== repo &&
            slice.startsWith(`${one.slice.replace(/\.slice$/, '')}-`),
        );
        if (!role) return [];
        const ram = asCountOrNull({ fields, key: 'iron.ram.size' });
        const rate = asCountOrNull({ fields, key: 'iron.cpu.rate' });
        const depth = asCountOrNull({ fields, key: 'proc.depth' });
        return [
          {
            skill,
            slice,
            node: join(role.node, slice),
            sums: { role: role.node, repo: repo.node },
            limits: {
              ...(ram?.from && {
                'iron.ram.size': { value: asRam(ram), from: ram.from },
              }),
              ...(rate?.from && {
                'iron.cpu.rate': { value: asRate(rate), from: rate.from },
              }),
              ...(depth?.from && {
                'proc.depth': {
                  value: `TASK ${depth.count}`,
                  from: depth.from,
                },
              }),
            },
          },
        ];
      },
    ),
  };
};

/** as the kernel counts one key, and the layer it came from; a sum's is from no layer of an invocation's */
interface Count {
  count: number;
  from: (typeof MECH_BUDGET_FROMS)[number] | null;
}

/** each key has its own column, `<count>:<from>`, in the one order that keys have */
const asCountOrNull = (input: {
  fields: string[];
  key: keyof MechSliceLimits;
}): Count | null => {
  const field = input.fields[MECH_BUDGET_KEYS_LISTED.indexOf(input.key)] ?? '';
  const [, count, word] = /^(\d+):(.+)$/.exec(field) ?? [];
  if (count === undefined) return null;
  return {
    count: Number(count),
    from: MECH_BUDGET_FROMS.find((one) => one === word) ?? null,
  };
};

const asRam = ({ count }: Count): MechLimit<'iron.ram.size'>['value'] =>
  asIsoQuantOfCount({ count, family: 'B' });

/** cores go by the thousandth in that file */
const asRate = ({ count }: Count): MechLimit<'iron.cpu.rate'>['value'] =>
  `CORE ${count / 1000}`;
