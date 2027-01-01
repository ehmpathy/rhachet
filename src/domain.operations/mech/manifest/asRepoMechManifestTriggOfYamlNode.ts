import { isScalar, type Node } from 'yaml';

import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RepoMechManifestTrigg } from '@src/domain.objects/mech/RepoMechManifest';
import type { RoleTriggKind } from '@src/domain.objects/RoleTrigg';
import { asTriggOfAddress } from '@src/domain.operations/mech/address/asTriggOfAddress';

import { asLackOfMechYamlKey } from './asLackOfMechYamlKey';
import { asMechManifestBudgetLayersOfYamlNode } from './asMechManifestBudgetLayersOfYamlNode';
import { asMechYamlNodeWords } from './asMechYamlNodeWords';
import type { MechYaml } from './asMechYamlOfText';
import { getAllMechYamlPairs } from './getAllMechYamlPairs';

const KEYS = ['source', 'budget', 'forbid'];

/** how an address of each kind is written, to show where one is not */
const SAMPLES: Record<RoleTriggKind, string> = {
  hook: 'hook://brain.onTool',
  cron: 'cron://PT1H',
  sock: 'sock://github.events',
};

/**
 * .what = one trigg of `triggs:` in the repo's file → a limit or a ban at one address, or why it is skipped
 * .why = a ban takes triggs of every role away, so one that is part read must take none
 */
export const asRepoMechManifestTriggOfYamlNode = (input: {
  node: Node | null;
  line: number | null;
  kind: RoleTriggKind;
  yaml: MechYaml;
}): {
  trigg: RepoMechManifestTrigg | null;
  place: string;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { kind, yaml } = input;
  const { pairs, lack } = getAllMechYamlPairs({ node: input.node, yaml });
  const pairOf = (key: string) => pairs?.find((one) => one.key === key);
  const pairSource = pairOf('source');
  const nodeSource = pairSource?.node ?? null;
  const source =
    isScalar(nodeSource) && typeof nodeSource.value === 'string'
      ? nodeSource.value
      : null;
  const place = `triggs.${kind}[${source ?? 'no source'}]`;
  const asSkipped = (skipped: { what: string; line?: number | null }) => ({
    trigg: null,
    place,
    places: {},
    faults: [
      {
        answer: 'skipped' as const,
        file: yaml.file,
        line: skipped.line ?? input.line,
        place,
        what: skipped.what,
        binds: 'what it last had, till it is fixed',
        owner: yaml.owner,
      },
    ],
  });

  // its keys
  if (lack !== null)
    return asSkipped({
      what: `${lack}: \`source\`, and \`budget\` or \`forbid\``,
    });
  const stray = pairs.find((one) => !KEYS.includes(one.key));
  if (stray)
    return asSkipped({
      what: asLackOfMechYamlKey({
        key: stray.key,
        of: "a trigg of the repo's file",
        keys: KEYS,
        yaml,
      }),
      line: stray.line,
    });

  // the trigg it is on, by its address alone
  if (source === null)
    return asSkipped({
      what: `it has no \`source\`. write the trigg's address, as '${SAMPLES[kind]}'`,
      line: pairSource?.line ?? null,
    });
  const addressed = asTriggOfAddress({ address: source });
  if (addressed.lack !== null)
    return asSkipped({ what: addressed.lack, line: pairSource?.line ?? null });
  if (addressed.trigg.kind !== kind)
    return asSkipped({
      what: `'${source}' is no ${kind}, though it is under \`${kind}\`. one there is '${SAMPLES[kind]}'`,
      line: pairSource?.line ?? null,
    });

  // one of the two words
  const pairBudget = pairOf('budget');
  const pairForbid = pairOf('forbid');
  if (pairBudget && pairForbid)
    return asSkipped({
      what: 'it has both `budget` and `forbid`, and a trigg that is forbidden runs naught to limit. keep one',
      line: pairForbid.line,
    });
  if (!pairBudget && !pairForbid)
    return asSkipped({
      what: 'it says naught of that trigg. give it a `budget`, to limit each invocation there, or a `forbid: { reason }`, to have none',
    });

  // a ban, with why
  if (pairForbid) {
    const forbid = getAllMechYamlPairs({ node: pairForbid.node, yaml });
    const strayed = forbid.pairs?.find((one) => one.key !== 'reason');
    if (strayed)
      return asSkipped({
        what: asLackOfMechYamlKey({
          key: strayed.key,
          of: '`forbid`',
          keys: ['reason'],
          yaml,
        }),
        line: strayed.line,
      });
    const pairReason = forbid.pairs?.find((one) => one.key === 'reason');
    const nodeReason = pairReason?.node ?? null;
    const reason = isScalar(nodeReason) ? nodeReason.value : null;
    if (typeof reason !== 'string' || !reason.trim())
      return asSkipped({
        what: `its \`forbid\` has no reason. write one, as \`forbid: { reason: 'the lifecycle events do this' }\``,
        line: pairForbid.line,
      });
    return {
      trigg: { source, forbid: { reason } },
      place,
      places: {},
      faults: [],
    };
  }

  // a limit, whose values may be at fault one by one
  const budgetPairs = getAllMechYamlPairs({
    node: pairBudget?.node ?? null,
    yaml,
  });
  if (budgetPairs.lack !== null)
    return asSkipped({
      what: `its \`budget\` is ${asMechYamlNodeWords({ node: pairBudget?.node ?? null })}, where a group of keys goes, as \`time: { wall: 'PT2S' }\``,
      line: pairBudget?.line ?? null,
    });
  const limit = asMechManifestBudgetLayersOfYamlNode({
    node: pairBudget?.node ?? null,
    place: `${place}.budget`,
    yaml,
    refused: {
      layers: {
        sum: 'a limit is over each invocation on a trigg, never all of them together. take `sum` out, or write it under the `budget:` of the whole file',
        default:
          'a limit fills in naught, it is one more maximum. take `per.default` out, or write its keys with no layer in front',
      },
      maximum: {
        'proc.width':
          "it counts a skill's invocations on one trigg, so it is the skill's to set. take it out",
      },
    },
  });
  return {
    trigg: { source, budget: limit.budget.per?.maximum ?? {} },
    place,
    places: limit.places,
    faults: limit.faults,
  };
};
