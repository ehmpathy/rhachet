import { isScalar, type Node } from 'yaml';

import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RoleMechManifestTrigg } from '@src/domain.objects/mech/RoleMechManifest';
import {
  ROLE_TRIGG_HOOK_SOURCES,
  type RoleTriggFilter,
  type RoleTriggKind,
} from '@src/domain.objects/RoleTrigg';
import { HOOK_DISPATCH_BOOT_WORDS } from '@src/domain.operations/brains/dispatch/constants';
import { getAllBootWordsOfHookFilter } from '@src/domain.operations/brains/dispatch/getAllBootWordsOfHookFilter';
import { isHookMatcherPortable } from '@src/domain.operations/brains/dispatch/isHookMatcherPortable';
import { asCallOfInvoke } from '@src/domain.operations/invoke/asCallOfInvoke';
import { asTriggOfSource } from '@src/domain.operations/mech/address/asTriggOfSource';

import { asBindsOfMechBudgetKey } from './asBindsOfMechBudgetKey';
import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import type { MechBudgetLayersValues } from './asMechManifestBudgetLayersOfYamlNode';
import { asMechManifestBudgetOfYamlNode } from './asMechManifestBudgetOfYamlNode';
import { asMechYamlNodeWords } from './asMechYamlNodeWords';
import type { MechYaml } from './asMechYamlOfText';
import { asPlaceOfMechTrigg } from './asPlaceOfMechTrigg';
import { getAllMechYamlPairs, type MechYamlPair } from './getAllMechYamlPairs';

/** how what is said of an `invoke` that is no single call of a skill begins */
export const TRIGG_INVOKE_LACK_LEAD =
  '`invoke` is one `rhx` call of a skill, as `rhx git.repo.bundle`, and ';

/** the five, and no other (`[i015]`) */
const KEYS = ['kind', 'source', 'filter', 'invoke', 'budget'];

/**
 * .what = a trigg that was read, with the list it goes in
 */
export type RoleMechManifestTriggRead = {
  [K in RoleTriggKind]: { kind: K; trigg: RoleMechManifestTrigg<K> };
}[RoleTriggKind];

/**
 * .what = one trigg of `triggs:` in a role's manifest → the trigg, or why it is skipped
 * .why = a trigg that is part read could run on events its author never meant, so one lack skips it
 *   whole. a value of its budget is the exception: the next layer binds, and the trigg stays
 */
export const asRoleMechManifestTriggOfYamlNode = (input: {
  node: Node | null;
  line: number | null;
  kind: RoleTriggKind;
  yaml: MechYaml;

  /**
   * .what = whose words these are. a mod finds a trigg by its `source` and `invoke`, so it writes no `filter`
   */
  by: 'role' | 'mod';
  layers: MechBudgetLayersValues;

  /**
   * .what = the values each skill of the same file has, by its name
   */
  skills: Record<string, MechBudgetValues>;
}): {
  read: RoleMechManifestTriggRead | null;
  place: string;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { kind, yaml } = input;
  const groups = getAllMechYamlPairs({ node: input.node, yaml });
  const pairs = groups.pairs ?? [];
  const source = asTextOfPair({ key: 'source', pairs });
  const invoke = asTextOfPair({ key: 'invoke', pairs });
  const trigg = source.text
    ? asTriggOfSource({ kind, source: source.text })
    : null;
  const call = invoke.text ? asCallOfInvoke({ invoke: invoke.text }) : null;
  const place = asPlaceOfMechTrigg({
    kind,
    source: source.text,
    invoke: invoke.text,
  });

  // each lack of it, the shape's own first
  const pairOfFilter = pairs.find((one) => one.key === 'filter') ?? null;
  const filterRead: ReturnType<typeof asFilterRead> =
    input.by === 'mod'
      ? { filter: null, lack: null }
      : asFilterRead({
          kind,
          address: trigg?.trigg?.address ?? null,
          pair: pairOfFilter,
          yaml,
        });
  const lacks: { what: string; line: number | null }[] = [
    ...(groups.lack !== null
      ? [
          {
            what: `${groups.lack}: \`source\`, \`invoke\``,
            line: input.line,
          },
        ]
      : []),
    ...pairs.flatMap((pair) =>
      KEYS.includes(pair.key)
        ? []
        : [
            {
              what: asLackOfMechYamlKey({
                key: pair.key,
                of: 'a trigg',
                keys: KEYS,
                yaml,
              }),
              line: pair.line,
            },
          ],
    ),
    ...asLackOfKind({ kind, pairs }),
    ...(groups.lack === null && source.lack !== null
      ? [{ what: source.lack, line: source.line ?? input.line }]
      : []),
    ...(trigg?.lack ? [{ what: trigg.lack, line: source.line }] : []),
    ...(groups.lack === null && invoke.lack !== null
      ? [{ what: invoke.lack, line: invoke.line ?? input.line }]
      : []),
    ...(call?.lack
      ? [
          {
            what: `${TRIGG_INVOKE_LACK_LEAD}${call.lack}. what is more than that goes in the skill`,
            line: invoke.line,
          },
        ]
      : []),
    ...(groups.lack === null && filterRead.lack !== null
      ? [{ what: filterRead.lack, line: filterRead.line ?? input.line }]
      : []),
  ];
  const [lackFirst] = lacks;
  if (lackFirst)
    return {
      read: null,
      place,
      places: {},
      faults: [
        {
          answer: 'skipped',
          file: yaml.file,
          line: lackFirst.line,
          place,
          what: Array.from(lacks, (lack) => lack.what).join('. and '),
          binds: 'what it last had, till it is fixed',
          owner: yaml.owner,
        },
      ],
    };

  // its budget, whose values may be at fault one by one
  const skill = call?.call?.skill ?? '';
  const budget = asMechManifestBudgetOfYamlNode({
    node: pairs.find((one) => one.key === 'budget')?.node ?? null,
    place: `${place}.budget`,
    yaml,
    refused: {
      'proc.width': `it is the skill's: how many run side by side on one trigg, whoever declared it. write it at \`skills.${skill}.budget\``,
    },
    asBindsOfKey: (key) =>
      asBindsOfMechBudgetKey({
        key,
        skill: { name: skill, values: input.skills[skill] ?? {} },
        layers: input.layers,
      }),
    keysBeside: [],
  });
  return {
    read: asTriggOfKind({
      kind,
      source: source.text ?? '',
      invoke: invoke.text ?? '',
      budget: Object.keys(budget.budget).length ? budget.budget : null,
      filter: filterRead.filter,
    }),
    place,
    places: {
      [place]: {
        file: yaml.file,
        line: input.line,
        place,
        owner: yaml.owner,
      },
      ...budget.places,
    },
    faults: [
      ...(input.by === 'mod' && pairOfFilter
        ? [
            {
              answer: 'ignored' as const,
              file: yaml.file,
              line: pairOfFilter.line,
              place: `${place}.filter`,
              what: "a mod changes a trigg's `budget` alone, so its `filter` says naught here. take it out",
              binds: 'the `filter` its role wrote',
              owner: yaml.owner,
            },
          ]
        : []),
      ...budget.faults,
    ],
  };
};

/**
 * .what = the trigg, in the shape of its kind
 */
const asTriggOfKind = (input: {
  kind: RoleTriggKind;
  source: string;
  invoke: string;
  budget: RoleMechManifestTrigg['budget'] | null;
  filter: FilterRead;
}): RoleMechManifestTriggRead | null => {
  const { invoke, filter } = input;
  const budget = input.budget ? { budget: input.budget } : {};
  if (input.kind === 'cron')
    return {
      kind: 'cron',
      trigg: { source: input.source, invoke, ...budget },
    };
  if (input.kind === 'sock')
    return {
      kind: 'sock',
      trigg: {
        source: input.source,
        filter: filter ? { what: filter.what } : null,
        invoke,
        ...budget,
      },
    };
  const source = ROLE_TRIGG_HOOK_SOURCES.find((one) => one === input.source);
  if (!source) return null;
  return { kind: 'hook', trigg: { source, filter, invoke, ...budget } };
};

/**
 * .what = the text of a key that every trigg has, or why there is none
 */
const asTextOfPair = (input: {
  key: 'source' | 'invoke';
  pairs: MechYamlPair[];
}):
  | { text: string; lack: null; line: number | null }
  | { text: null; lack: string; line: number | null } => {
  const pair = input.pairs.find((one) => one.key === input.key);
  const sample =
    input.key === 'source'
      ? '`source: rhx get cron://PT1H --output echo`'
      : '`invoke: rhx git.repo.bundle`';
  if (!pair)
    return {
      text: null,
      lack: `it has no \`${input.key}\`. write one, as ${sample}`,
      line: null,
    };
  if (isScalar(pair.node) && typeof pair.node.value === 'string')
    return { text: pair.node.value.trim(), lack: null, line: pair.line };
  return {
    text: null,
    lack: `its \`${input.key}\` is ${asMechYamlNodeWords({ node: pair.node })}, where text goes, as ${sample}`,
    line: pair.line,
  };
};

/**
 * .what = why a `kind` that is written does not fit the list its trigg is in; none where it does, or
 *   where none is written
 */
const asLackOfKind = (input: {
  kind: RoleTriggKind;
  pairs: MechYamlPair[];
}): { what: string; line: number | null }[] => {
  const pair = input.pairs.find((one) => one.key === 'kind');
  if (!pair) return [];
  if (isScalar(pair.node) && pair.node.value === input.kind) return [];
  return [
    {
      what: `its \`kind\` is ${asMechYamlNodeWords({ node: pair.node })}, and it is in the list of \`${input.kind}\`. take the key out: the list says it`,
      line: pair.line,
    },
  ];
};

type FilterRead = RoleTriggFilter['hook'];

/**
 * .what = which events a trigg is for, or why that can't be told
 */
const asFilterRead = (input: {
  kind: RoleTriggKind;
  address: string | null;
  pair: MechYamlPair | null;
  yaml: MechYaml;
}):
  | { filter: FilterRead; lack: null }
  | { filter: null; lack: string; line: number | null } => {
  const { kind, pair, address } = input;
  const asLack = (lack: string) =>
    ({ filter: null, lack, line: pair?.line ?? null }) as const;

  // a tick has no kinds
  if (kind === 'cron')
    return pair
      ? asLack('a cron has no `filter`, since each tick is alike. take it out')
      : { filter: null, lack: null };

  // which form it may have, by what it is on
  const sample =
    kind === 'sock'
      ? "`filter: { what: 'review' }`"
      : address === 'hook://brain.onBoot'
        ? "`filter: { what: 'PostCompact' }`"
        : "`filter: { what: 'Write|Edit', when: after }`";
  const kindless =
    address === 'hook://brain.onStop' || address === 'hook://brain.onTalk';
  if (!pair)
    return asLack(
      kindless
        ? 'it has no `filter`. write `filter: null`, for every event'
        : `it has no \`filter\`. write \`filter: null\` for every event, or pick some, as ${sample}`,
    );
  if (!pair.node) return { filter: null, lack: null };
  if (kindless)
    return asLack(
      `'${address}' has no kinds of event to pick from. write \`filter: null\``,
    );

  // its keys
  const { pairs, lack } = getAllMechYamlPairs({
    node: pair.node,
    yaml: input.yaml,
  });
  if (lack !== null) return asLack(`${lack}, as ${sample}`);
  const keys = address === 'hook://brain.onTool' ? ['what', 'when'] : ['what'];
  const stray = pairs.find((one) => !keys.includes(one.key));
  if (stray)
    return asLack(
      asLackOfMechYamlKey({
        key: stray.key,
        of: `the \`filter\` of ${address ? `'${address}'` : 'it'}`,
        keys,
        yaml: input.yaml,
      }),
    );

  // the pattern
  const nodeWhat = pairs.find((one) => one.key === 'what')?.node ?? null;
  const what = isScalar(nodeWhat) ? nodeWhat.value : null;
  if (typeof what !== 'string' || !what.trim())
    return asLack(
      `its \`filter\` has no \`what\`. write a pattern, as ${sample}, or \`filter: null\` for every event`,
    );
  const lackOfPattern = getOneLackOfPattern({ kind, what });
  if (lackOfPattern) return asLack(lackOfPattern);
  if (
    address === 'hook://brain.onBoot' &&
    getAllBootWordsOfHookFilter({ what }).length === 0
  )
    return asLack(
      `its pattern '${what}' names no boot, so it would never run. a boot is \`${HOOK_DISPATCH_BOOT_WORDS.join('`, `')}\`, as ${sample}, or \`filter: null\` for every one`,
    );

  // the side of a tool's call
  const nodeWhen = pairs.find((one) => one.key === 'when')?.node ?? null;
  const when = isScalar(nodeWhen) ? nodeWhen.value : nodeWhen;
  if (when !== null && when !== 'before' && when !== 'after')
    return asLack(
      `its \`when\` is ${asMechYamlNodeWords({ node: nodeWhen })}. it is \`before\`, \`after\`, or left out, which is each side of its call`,
    );
  return { filter: { what, when }, lack: null };
};

/**
 * .what = why a pattern would match no event, or other ones than it says; null where it is sound
 *
 * .note = a hook's is matched by bash, and by a brain's own settings; a sock's by node
 */
const getOneLackOfPattern = (input: {
  kind: 'hook' | 'sock';
  what: string;
}): string | null => {
  const { kind, what } = input;
  if (kind === 'hook' && what === '*') return null;
  try {
    new RegExp(what);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return `its pattern '${what}' won't compile as a regex. write it as 'Write|Edit', or \`filter: null\` for every event`;
  }
  if (kind === 'hook' && !isHookMatcherPortable({ matcher: what }))
    return `its pattern '${what}' has syntax that bash and a brain read apart. write a list, as 'Write|Edit', or a plain regex, as 'mcp__.*': no \\d \\w \\s \\b, no (?…), no lazy one`;
  return null;
};
