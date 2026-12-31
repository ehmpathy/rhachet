import type { IsoDuration } from 'iso-time';
import type { Node } from 'yaml';

import type {
  MechBudgetKey,
  MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestBudgetLayers } from '@src/domain.objects/mech/MechManifestBudget';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import { asMechBudgetAmount } from '@src/domain.operations/mech/budget/asMechBudgetAmount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import { asMechManifestBudgetOfValues } from './asMechManifestBudgetOfValues';
import {
  asMechManifestBudgetOfYamlNode,
  type MechBudgetRead,
} from './asMechManifestBudgetOfYamlNode';
import type { MechYaml } from './asMechYamlOfText';
import { getAllMechYamlPairs, type MechYamlPair } from './getAllMechYamlPairs';

/**
 * .what = the values each layer gives, key by key
 */
export interface MechBudgetLayersValues {
  sum: MechBudgetValues;
  default: MechBudgetValues;
  maximum: MechBudgetValues;
}

const SUM_FIX = 'take it out, or write it with no `sum` in front, as a maximum';
const SUM_REFUSED = {
  'time.wall': `a sum is what runs at one moment, and time has none. ${SUM_FIX}`,
  'time.cpu': `a sum is what runs at one moment, and time has none. ${SUM_FIX}`,
  'proc.depth': `a depth is of one invocation, and \`proc.width\` is what sums. ${SUM_FIX}`,
};
const DISK_FIX =
  'it would fence each skill here that has none. write it on the skill that fills the disk';

/**
 * .what = a role's or a repo's `budget:`, or a cap of one trigg → its sum, its default, and its maximum
 * .why = a key with no layer in front is the maximum. it goes there as it is read, so no other part
 *   knows of the short form
 *
 * .note = a key said both ways takes the lower, and is named: to pick one with no word would let a
 *   limit someone wrote go unkept
 * .note = `refused` has what this one may not have, with why: a whole layer, or a key of its maximum
 */
export const asMechManifestBudgetLayersOfYamlNode = (input: {
  node: Node | null;
  place: string;
  yaml: MechYaml;
  refused: {
    layers: { sum?: string; default?: string };
    maximum: Partial<Record<MechBudgetKey, string>>;
  };
}): {
  budget: MechManifestBudgetLayers;
  values: MechBudgetLayersValues;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { node, place, yaml, refused } = input;
  const pairs = getAllMechYamlPairs({ node, yaml }).pairs ?? [];
  const pairSum = pairs.find((one) => one.key === 'sum') ?? null;
  const pairPer = pairs.find((one) => one.key === 'per') ?? null;
  const perRead = getAllMechYamlPairs({ node: pairPer?.node ?? null, yaml });
  const pairsPer = perRead.pairs ?? [];
  const pairDefault = pairsPer.find((one) => one.key === 'default') ?? null;
  const pairMaximum = pairsPer.find((one) => one.key === 'maximum') ?? null;

  // each layer, by the one reader of a budget
  const bare = asMechManifestBudgetOfYamlNode({
    node,
    place,
    yaml,
    refused: refused.maximum,
    asBindsOfKey: () => 'no maximum of it, from here',
    keysBeside: ['sum', 'per'],
  });
  const long = asMechManifestBudgetOfYamlNode({
    node: pairMaximum?.node ?? null,
    place: `${place}.per.maximum`,
    yaml,
    refused: refused.maximum,
    asBindsOfKey: () => 'no maximum of it, from here',
    keysBeside: [],
  });
  const sum = asMechManifestBudgetOfYamlNode({
    node: refused.layers.sum ? null : (pairSum?.node ?? null),
    place: `${place}.sum`,
    yaml,
    refused: SUM_REFUSED,
    asBindsOfKey: () => 'no sum of it, from here',
    keysBeside: [],
  });
  const byDefault = asMechManifestBudgetOfYamlNode({
    node: refused.layers.default ? null : (pairDefault?.node ?? null),
    place: `${place}.per.default`,
    yaml,
    refused: { 'iron.disk.size': DISK_FIX, 'iron.disk.rate': DISK_FIX },
    asBindsOfKey: () => 'no default of it, from here',
    keysBeside: [],
  });

  // the layers that are none, or that may not be here
  const asFaultOfLayer = (fault: {
    pair: MechYamlPair | null;
    place: string;
    what: string;
  }): MechManifestFault => ({
    answer: 'ignored',
    file: yaml.file,
    line: fault.pair?.line ?? null,
    place: `${place}.${fault.place}`,
    what: fault.what,
    binds: 'each other key of it, as written',
    owner: yaml.owner,
  });
  const faultsOfLayers = [
    ...(refused.layers.sum && pairSum
      ? [
          asFaultOfLayer({
            pair: pairSum,
            place: 'sum',
            what: refused.layers.sum,
          }),
        ]
      : []),
    ...(refused.layers.default && pairDefault
      ? [
          asFaultOfLayer({
            pair: pairDefault,
            place: 'per.default',
            what: refused.layers.default,
          }),
        ]
      : []),
    ...(perRead.lack !== null
      ? [
          asFaultOfLayer({
            pair: pairPer,
            place: 'per',
            what: `${perRead.lack}: \`default\`, \`maximum\``,
          }),
        ]
      : []),
    ...pairsPer.flatMap((pair) =>
      pair === pairDefault || pair === pairMaximum
        ? []
        : [
            asFaultOfLayer({
              pair,
              place: `per.${pair.key}`,
              what: asLackOfMechYamlKey({
                key: pair.key,
                of: '`per`',
                keys: ['default', 'maximum'],
                yaml,
              }),
            }),
          ],
    ),
  ];

  // the maximum, by both its forms
  const merged = asMaximumOfForms({ bare, long, place, yaml });
  const maximum = asMechManifestBudgetOfValues({
    values: merged.values,
    reason:
      [bare.reason, long.reason].filter((one) => one !== null).join('; ') ||
      null,
  });
  const per = {
    ...(hasKeys(byDefault.budget) && { default: byDefault.budget }),
    ...(hasKeys(maximum) && { maximum }),
  };
  return {
    budget: {
      ...(hasKeys(sum.budget) && { sum: sum.budget }),
      ...(hasKeys(per) && { per }),
    },
    values: {
      sum: sum.values,
      default: byDefault.values,
      maximum: merged.values,
    },
    places: { ...sum.places, ...byDefault.places, ...merged.places },
    faults: [
      ...bare.faults,
      ...sum.faults,
      ...faultsOfLayers,
      ...byDefault.faults,
      ...long.faults,
      ...merged.faults,
    ],
  };
};

/**
 * .what = the lower of each key that is said both with `per.maximum` in front and without
 */
const asMaximumOfForms = (input: {
  bare: Pick<MechBudgetRead, 'values' | 'lines'>;
  long: Pick<MechBudgetRead, 'values' | 'lines'>;
  place: string;
  yaml: MechYaml;
}): {
  values: MechBudgetValues;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { yaml } = input;
  const places: MechManifestPlaces = {};
  const faults: MechManifestFault[] = [];
  const setPlace = (
    key: MechBudgetKey,
    side: { place: string; line: number | null },
  ) => {
    places[`${input.place}.per.maximum.${key}`] = {
      file: yaml.file,
      line: side.line,
      place: side.place,
      owner: yaml.owner,
    };
  };
  const asLower = <TKey extends MechBudgetKey>(
    key: TKey,
  ): MechBudgetValues[TKey] => {
    const bare = input.bare.values[key];
    const long = input.long.values[key];
    if (bare === undefined && long === undefined) return undefined;
    if (bare === undefined || long === undefined) {
      const [side, place] =
        bare === undefined
          ? [input.long, `${input.place}.per.maximum.${key}`]
          : [input.bare, `${input.place}.${key}`];
      setPlace(key, { place, line: side.lines[key] ?? null });
      return bare ?? long;
    }
    const sideBare = {
      value: bare,
      place: `${input.place}.${key}`,
      line: input.bare.lines[key] ?? null,
    };
    const sideLong = {
      value: long,
      place: `${input.place}.per.maximum.${key}`,
      line: input.long.lines[key] ?? null,
    };
    const [kept, passed] =
      asMechBudgetAmount({ value: bare }) <= asMechBudgetAmount({ value: long })
        ? [sideBare, sideLong]
        : [sideLong, sideBare];
    setPlace(key, kept);
    faults.push({
      answer: 'lowered',
      file: yaml.file,
      line: passed.line,
      place: passed.place,
      what: `it is said twice: ${asQuoted(passed.value)} here, and ${asQuoted(kept.value)} at \`${kept.place}\`, which is the same key. the lower one counts. write it once`,
      binds: `${kept.place} = ${asQuoted(kept.value)}`,
      owner: yaml.owner,
    });
    return kept.value;
  };
  const values: MechBudgetValues = {
    'time.wall': asLower('time.wall'),
    'time.cpu': asLower('time.cpu'),
    'iron.cpu.rate': asLower('iron.cpu.rate'),
    'iron.ram.size': asLower('iron.ram.size'),
    'iron.disk.size': asLower('iron.disk.size'),
    'iron.disk.rate': asLower('iron.disk.rate'),
    'proc.width': asLower('proc.width'),
    'proc.depth': asLower('proc.depth'),
  };
  return { values, places, faults };
};

const asQuoted = (value: IsoDuration | IsoQuant): string =>
  `'${typeof value === 'string' ? value : JSON.stringify(value)}'`;

const hasKeys = (group: object): boolean => Object.keys(group).length > 0;
