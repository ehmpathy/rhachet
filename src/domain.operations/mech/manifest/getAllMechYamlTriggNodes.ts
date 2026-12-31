import type { Node } from 'yaml';

import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';

import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import type { MechYaml } from './asMechYamlOfText';
import { getAllMechYamlItems } from './getAllMechYamlItems';
import { getAllMechYamlPairs } from './getAllMechYamlPairs';

const KINDS: RoleTriggKind[] = ['hook', 'cron', 'sock'];

/**
 * .what = each trigg under `triggs:`, with the kind of the list it is in
 * .why = a role's file and the repo's have the same three lists, so what is wrong with a list is told
 *   the same way in both
 *
 * .note = a list that can't be read is `skipped`, so that a guard in it stays as it last was
 */
export const getAllMechYamlTriggNodes = (input: {
  node: Node | null;
  yaml: MechYaml;
}): {
  triggs: { kind: RoleTriggKind; node: Node | null; line: number | null }[];
  faults: MechManifestFault[];
} => {
  const { yaml } = input;
  const asSkipped = (skipped: {
    line: number | null;
    place: string;
    what: string;
  }): MechManifestFault => ({
    answer: 'skipped',
    file: yaml.file,
    binds: 'what it last had, till it is fixed',
    owner: yaml.owner,
    ...skipped,
  });

  // the kinds
  const { pairs, lack } = getAllMechYamlPairs({ node: input.node, yaml });
  if (lack !== null)
    return {
      triggs: [],
      faults: [
        asSkipped({
          line: yaml.lines.linePos(input.node?.range?.[0] ?? 0).line || null,
          place: 'triggs',
          what: `${lack}: \`hook\`, \`cron\`, \`sock\`, each with a list`,
        }),
      ],
    };

  // the list of each
  const reads = Array.from(pairs, (pair) => {
    const kind = KINDS.find((one) => one === pair.key);
    if (!kind)
      return {
        triggs: [],
        faults: [
          asSkipped({
            line: pair.line,
            place: `triggs.${pair.key}`,
            what: asLackOfMechYamlKey({
              key: pair.key,
              of: '`triggs`',
              keys: KINDS,
              yaml,
            }),
          }),
        ],
      };
    const list = getAllMechYamlItems({ node: pair.node, yaml });
    if (list.lack !== null)
      return {
        triggs: [],
        faults: [
          asSkipped({
            line: pair.line,
            place: `triggs.${kind}`,
            what: list.lack,
          }),
        ],
      };
    return {
      triggs: Array.from(list.items, (item) => ({ kind, ...item })),
      faults: [],
    };
  });
  return {
    triggs: reads.flatMap((read) => read.triggs),
    faults: reads.flatMap((read) => read.faults),
  };
};
