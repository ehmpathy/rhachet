import { isScalar, type Node } from 'yaml';

import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RoleMechManifestSkill } from '@src/domain.objects/mech/RoleMechManifest';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';

import { asBindsOfMechBudgetKey } from './asBindsOfMechBudgetKey';
import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import type { MechBudgetLayersValues } from './asMechManifestBudgetLayersOfYamlNode';
import { asMechManifestBudgetOfYamlNode } from './asMechManifestBudgetOfYamlNode';
import type { MechYaml } from './asMechYamlOfText';
import { getAllMechYamlPairs, type MechYamlPair } from './getAllMechYamlPairs';

const KEYS = ['keeper', 'budget'];

/**
 * .what = one key of `skills:` in a role's manifest → what is said of that skill, and each fault in it
 * .why = each word of a skill stands alone: a `keeper` at fault costs it no budget, nor the other way
 *
 * .note = null where the key names no skill, so that naught could be said of one
 */
export const asRoleMechManifestSkillOfYamlNode = (input: {
  pair: MechYamlPair;
  yaml: MechYaml;
  layers: MechBudgetLayersValues;
}): {
  skill: RoleMechManifestSkill | null;
  values: MechBudgetValues;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { pair, yaml } = input;
  const place = `skills.${pair.key}`;
  const asFault = (
    fault: Pick<
      MechManifestFault,
      'answer' | 'line' | 'place' | 'what' | 'binds'
    >,
  ): MechManifestFault => ({ file: yaml.file, owner: yaml.owner, ...fault });
  const asPlace = (at: { line: number | null; place: string }) => ({
    file: yaml.file,
    owner: yaml.owner,
    ...at,
  });
  const asSkipped = (what: string) => ({
    skill: null,
    values: {},
    places: {},
    faults: [
      asFault({
        answer: 'skipped',
        line: pair.line,
        place,
        what,
        binds: 'what it last had, till it is fixed',
      }),
    ],
  });

  // the skill it is of
  const lackOfName = getOneLackOfSkillName({ name: pair.key });
  if (lackOfName) return asSkipped(lackOfName);
  const { pairs, lack } = getAllMechYamlPairs({ node: pair.node, yaml });
  if (lack !== null) return asSkipped(`${lack}: \`keeper\`, \`budget\``);

  // whether it leaves a process on purpose
  const pairKeeper = pairs.find((one) => one.key === 'keeper');
  const keeper = asKeeperRead({ node: pairKeeper?.node ?? null, yaml });
  const lackOfKeeper = pairKeeper ? keeper.lack : null;

  // its limits
  const budget = asMechManifestBudgetOfYamlNode({
    node: pairs.find((one) => one.key === 'budget')?.node ?? null,
    place: `${place}.budget`,
    yaml,
    refused: {},
    asBindsOfKey: (key) =>
      asBindsOfMechBudgetKey({ key, skill: null, layers: input.layers }),
    keysBeside: [],
  });
  return {
    skill: {
      ...(keeper.reason !== null && { keeper: { reason: keeper.reason } }),
      ...(Object.keys(budget.budget).length && { budget: budget.budget }),
    },
    values: budget.values,
    places: {
      [place]: asPlace({ line: pair.line, place }),
      ...(pairKeeper && {
        [`${place}.keeper`]: asPlace({
          line: pairKeeper.line,
          place: `${place}.keeper`,
        }),
      }),
      ...budget.places,
    },
    faults: [
      ...pairs.flatMap((one) =>
        KEYS.includes(one.key)
          ? []
          : [
              asFault({
                answer: 'ignored',
                line: one.line,
                place: `${place}.${one.key}`,
                what: asLackOfMechYamlKey({
                  key: one.key,
                  of: 'a skill',
                  keys: KEYS,
                  yaml,
                }),
                binds: 'each other key of it, as written',
              }),
            ],
      ),
      ...(lackOfKeeper !== null
        ? [
            asFault({
              answer: 'ignored',
              line: pairKeeper?.line ?? null,
              place: `${place}.keeper`,
              what: lackOfKeeper,
              binds: 'what it last had, till it is fixed',
            }),
          ]
        : []),
      ...budget.faults,
    ],
  };
};

/**
 * .what = why a key of `skills:` names no skill of a role; null where it may
 *
 * .note = whether the skill has a file is asked by who has the files at hand
 */
const getOneLackOfSkillName = (input: { name: string }): string | null => {
  const { name } = input;
  if (!name.includes('://')) return null;
  const mech = asMechOfAddress({ address: name });
  if (mech?.kind === 'shell') return null;
  if (mech)
    return `the file is of one role, so a skill goes by its name there. write \`${mech.skill}:\``;
  return `'${name}' is no address. a hook that is a plain command goes by the one \`rhx roles mech cost\` prints, as 'shell://repo=<repo>/role=<role>/file=<path>'`;
};

/**
 * .what = the reason of a `keeper`, or why that word can't be taken
 */
const asKeeperRead = (input: {
  node: Node | null;
  yaml: MechYaml;
}): { reason: string; lack: null } | { reason: null; lack: string } => {
  const sample =
    "write why its process has to live on, as `keeper: { reason: 'tests in later turns share one postgres' }`";
  const { pairs } = getAllMechYamlPairs(input);
  if (!pairs) return { reason: null, lack: `it has no reason. ${sample}` };
  const stray = pairs.find((one) => one.key !== 'reason');
  if (stray)
    return {
      reason: null,
      lack: `${asLackOfMechYamlKey({ key: stray.key, of: '`keeper`', keys: ['reason'], yaml: input.yaml })}. ${sample}`,
    };
  const node = pairs.find((one) => one.key === 'reason')?.node ?? null;
  const reason = isScalar(node) ? node.value : null;
  if (typeof reason !== 'string' || !reason.trim())
    return { reason: null, lack: `it has no reason. ${sample}` };
  return { reason, lack: null };
};
