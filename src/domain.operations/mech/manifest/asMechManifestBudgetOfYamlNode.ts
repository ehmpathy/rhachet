import { type IsoDuration, toMilliseconds } from 'iso-time';
import { isScalar, type Node } from 'yaml';

import {
  MECH_BUDGET_KEYS,
  type MechBudgetKey,
  type MechBudgetQuantKey,
  type MechBudgetValues,
} from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestBudget } from '@src/domain.objects/mech/MechManifestBudget';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import { asIsoQuantRead } from '@src/infra/quant/asIsoQuantRead';
import { ISO_QUANT_FAMILIES, type IsoQuant } from '@src/infra/quant/IsoQuant';
import { asIsoDurationOrNull } from '@src/infra/time/asIsoDurationOrNull';

import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import { asMechManifestBudgetOfValues } from './asMechManifestBudgetOfValues';
import { asMechYamlNodeWords } from './asMechYamlNodeWords';
import type { MechYaml } from './asMechYamlOfText';
import { getAllMechYamlPairs, type MechYamlPair } from './getAllMechYamlPairs';

/** each key as it is told apart in the table */
const KEYS = Object.entries(MECH_BUDGET_KEYS).flatMap(([key]) => [key]);

/** a value to show where a duration is asked for */
const DURATION_SAMPLE = 'PT15S';

/**
 * .what = one budget, read: the groups as they were written, and the same side by side
 *
 * .note = `lines` is where each key stands, for a fault that only its caller can find
 */
export interface MechBudgetRead {
  budget: MechManifestBudget;
  values: MechBudgetValues;
  lines: Partial<Record<MechBudgetKey, number | null>>;
  places: MechManifestPlaces;
  reason: string | null;
  faults: MechManifestFault[];
}

/**
 * .what = one budget as someone wrote it → its values, and a fault for each that can't be read
 * .why = a skill's, a trigg's, a role's, and a repo's budget have the same keys and units, so one
 *   reader has them all. a value at fault is ignored alone, and its peers are read
 *
 * .note = `refused` has each key that this budget may not have, with why; it is ignored, and named
 * .note = `keysBeside` are keys of the same group that its caller reads: a role's `sum` and `per`
 */
export const asMechManifestBudgetOfYamlNode = (input: {
  node: Node | null;
  place: string;
  yaml: MechYaml;
  refused: Partial<Record<MechBudgetKey, string>>;
  asBindsOfKey: (key: MechBudgetKey) => string;
  keysBeside: string[];
}): MechBudgetRead => {
  const { yaml, place } = input;

  // each value by its key, and each word that is no key
  const { leaves, faults } = getAllBudgetLeaves({
    node: input.node,
    place,
    prefix: '',
    keysBeside: ['reason', ...input.keysBeside],
    yaml,
  });
  const asFaultOfKey = (fault: {
    key: MechBudgetKey;
    line: number | null;
    what: string;
  }): MechManifestFault => ({
    answer: 'ignored',
    file: yaml.file,
    line: fault.line,
    place: `${place}.${fault.key}`,
    what: fault.what,
    binds: input.asBindsOfKey(fault.key),
    owner: yaml.owner,
  });

  // the value of a key, where it may be here
  const asValueWritten = (key: MechBudgetKey) => {
    const leaf = leaves.find((one) => one.key === key);
    if (!leaf) return null;
    const why = input.refused[key];
    if (why === undefined) return leaf;
    faults.push(asFaultOfKey({ key, line: leaf.line, what: why }));
    return null;
  };
  const asDuration = (
    key: Exclude<MechBudgetKey, MechBudgetQuantKey>,
  ): IsoDuration | undefined => {
    const leaf = asValueWritten(key);
    if (!leaf) return undefined;
    const { duration, lack } = asDurationRead(leaf);
    if (duration !== null) return duration;
    faults.push(asFaultOfKey({ key, line: leaf.line, what: lack }));
    return undefined;
  };
  const asQuant = <TKey extends MechBudgetQuantKey>(
    key: TKey,
  ): IsoQuant<(typeof MECH_BUDGET_KEYS)[TKey]['unit']> | undefined => {
    const leaf = asValueWritten(key);
    if (!leaf) return undefined;
    const { unit, least } = MECH_BUDGET_KEYS[key];
    const { quant, lack, fit } = asIsoQuantRead<
      (typeof MECH_BUDGET_KEYS)[TKey]['unit']
    >({ value: asValueOfNode(leaf.node), family: unit });
    const zero = quant !== null && /^\S+ 0+(\.0+)?$/.test(quant);
    if (quant !== null && !(zero && least === 'above-zero')) return quant;
    faults.push(
      asFaultOfKey({
        key,
        line: leaf.line,
        what:
          quant === null
            ? `${lack}. write '${fit}'`
            : `'${String(quant)}' is naught at all, and a skill needs some. write it as '${ISO_QUANT_FAMILIES[unit].sample}'`,
      }),
    );
    return undefined;
  };
  const values: MechBudgetValues = {
    'time.wall': asDuration('time.wall'),
    'time.cpu': asDuration('time.cpu'),
    'iron.cpu.rate': asQuant('iron.cpu.rate'),
    'iron.ram.size': asQuant('iron.ram.size'),
    'iron.disk.size': asQuant('iron.disk.size'),
    'iron.disk.rate': asQuant('iron.disk.rate'),
    'proc.width': asQuant('proc.width'),
    'proc.depth': asQuant('proc.depth'),
  };

  // why its values are as they are
  const reasonRead = asReasonRead({ node: input.node, yaml });
  if (reasonRead.lack !== null)
    faults.push({
      answer: 'ignored',
      file: yaml.file,
      line: reasonRead.line,
      place: `${place}.reason`,
      what: reasonRead.lack,
      binds: 'each value beside it, with no reason shown',
      owner: yaml.owner,
    });
  return {
    budget: asMechManifestBudgetOfValues({ values, reason: reasonRead.reason }),
    values,
    lines: Object.fromEntries(
      Array.from(leaves, (leaf) => [leaf.key, leaf.line]),
    ),
    places: Object.fromEntries(
      Array.from(leaves, (leaf) => [
        `${place}.${leaf.key}`,
        {
          file: yaml.file,
          line: leaf.line,
          place: `${place}.${leaf.key}`,
          owner: yaml.owner,
        },
      ]),
    ),
    reason: reasonRead.reason,
    faults,
  };
};

/**
 * .what = each value of a budget by its whole key, and a fault for each word that leads to none
 */
const getAllBudgetLeaves = (input: {
  node: Node | null;
  place: string;
  prefix: string;
  keysBeside: string[];
  yaml: MechYaml;
}): {
  leaves: (MechYamlPair & { key: MechBudgetKey })[];
  faults: MechManifestFault[];
} => {
  const { yaml, prefix } = input;
  const placeHere = [input.place, prefix].filter(Boolean).join('.');
  const asFault = (fault: {
    line: number | null;
    place: string;
    what: string;
  }): MechManifestFault => ({
    answer: 'ignored',
    file: yaml.file,
    binds: 'each other key of it, as written',
    owner: yaml.owner,
    ...fault,
  });

  // the words that may come next, by the table
  const depth = prefix ? prefix.split('.').length : 0;
  const keysHere = [
    ...new Set(
      KEYS.filter((key) => !prefix || key.startsWith(`${prefix}.`)).flatMap(
        (key) => key.split('.').slice(depth, depth + 1),
      ),
    ),
  ];

  // the words that did
  const { pairs, lack } = getAllMechYamlPairs({ node: input.node, yaml });
  if (lack !== null)
    return {
      leaves: [],
      faults: [
        asFault({
          line: getOneLineOfNodeStart({ node: input.node, yaml }),
          place: placeHere,
          what: `${lack}: ${Array.from(keysHere, (key) => `\`${key}\``).join(', ')}`,
        }),
      ],
    };
  const reads = Array.from(pairs, (pair) => {
    const path = prefix ? `${prefix}.${pair.key}` : pair.key;
    if (input.keysBeside.includes(pair.key)) return { leaves: [], faults: [] };
    if (!keysHere.includes(pair.key))
      return {
        leaves: [],
        faults: [
          asFault({
            line: pair.line,
            place: `${input.place}.${path}`,
            what: asLackOfMechYamlKey({
              key: pair.key,
              of: prefix ? `\`${prefix}\`` : 'a budget',
              keys: [...keysHere, ...input.keysBeside],
              yaml,
            }),
          }),
        ],
      };
    if (isMechBudgetKey(path))
      return { leaves: [{ ...pair, key: path }], faults: [] };
    return getAllBudgetLeaves({
      ...input,
      node: pair.node,
      prefix: path,
      keysBeside: [],
    });
  });
  return {
    leaves: reads.flatMap((read) => read.leaves),
    faults: reads.flatMap((read) => read.faults),
  };
};

const isMechBudgetKey = (path: string): path is MechBudgetKey =>
  KEYS.includes(path);

/**
 * .what = the bare value of a node; a group or a list by its words, so a cast names it
 */
const asValueOfNode = (node: Node | null): unknown => {
  if (!node) return null;
  return isScalar(node) ? node.value : asMechYamlNodeWords({ node });
};

/**
 * .what = a duration that an invocation may have, or why it is none
 */
const asDurationRead = (
  leaf: MechYamlPair,
): { duration: IsoDuration; lack: null } | { duration: null; lack: string } => {
  const words = asMechYamlNodeWords({ node: leaf.node });
  const duration = asIsoDurationOrNull({ value: asValueOfNode(leaf.node) });
  if (!duration)
    return {
      duration: null,
      lack: `${words} is no duration. write one as '${DURATION_SAMPLE}'`,
    };
  if (toMilliseconds(duration) <= 0)
    return {
      duration: null,
      lack: `${words} is no time at all. write one above zero, as '${DURATION_SAMPLE}'`,
    };
  return { duration, lack: null };
};

/**
 * .what = the `reason` of a budget; null where it has none, and why where it is no text
 */
const asReasonRead = (input: {
  node: Node | null;
  yaml: MechYaml;
}):
  | { reason: string | null; lack: null }
  | { reason: null; lack: string; line: number | null } => {
  const { pairs } = getAllMechYamlPairs(input);
  const pair = pairs?.find((one) => one.key === 'reason');
  if (!pair) return { reason: null, lack: null };
  const reason = asValueOfNode(pair.node);
  if (isScalar(pair.node) && typeof reason === 'string' && reason.trim())
    return { reason, lack: null };
  return {
    reason: null,
    lack: `it is ${asMechYamlNodeWords({ node: pair.node })}, where a sentence goes: why a value is as it is, with the measured figure`,
    line: pair.line,
  };
};

const getOneLineOfNodeStart = (input: {
  node: Node | null;
  yaml: MechYaml;
}): number | null =>
  input.yaml.lines.linePos(input.node?.range?.[0] ?? 0).line || null;
