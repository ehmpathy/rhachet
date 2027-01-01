import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type { RepoMechManifest } from '@src/domain.objects/mech/RepoMechManifest';

import { asMechManifestBudgetLayersOfYamlNode } from './asMechManifestBudgetLayersOfYamlNode';
import { asMechYamlOfText } from './asMechYamlOfText';
import { asRepoMechManifestTriggOfYamlNode } from './asRepoMechManifestTriggOfYamlNode';
import { getAllMechYamlHeaders } from './getAllMechYamlHeaders';
import { getAllMechYamlTriggNodes } from './getAllMechYamlTriggNodes';

/**
 * .what = the text of the repo's `.agent/budget.mech.yml` → what it says, and each fault in it
 * .why = it is read before each invocation in the repo, so a slip in it is a word in a list, and
 *   never a throw. what is sound in it goes on to bind
 */
export const asRepoMechManifestOfYaml = (input: {
  text: string;
  file: string;
}): {
  manifest: RepoMechManifest;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { yaml, fault } = asMechYamlOfText({ ...input, owner: 'here' });
  if (fault) return { manifest: {}, places: {}, faults: [fault] };

  // its two parts
  const headers = getAllMechYamlHeaders({
    yaml,
    headers: ['budget', 'triggs'],
  });
  const budget = asMechManifestBudgetLayersOfYamlNode({
    node: headers.nodes.budget ?? null,
    place: 'budget',
    yaml,
    refused: { layers: {}, maximum: {} },
  });

  // each trigg it limits or forbids, and one word of each alone
  const listed = getAllMechYamlTriggNodes({
    node: headers.nodes.triggs ?? null,
    yaml,
  });
  const reads = Array.from(listed.triggs, (trigg) => ({
    ...asRepoMechManifestTriggOfYamlNode({ ...trigg, yaml }),
    kind: trigg.kind,
    line: trigg.line,
  }));
  const twins = reads.filter(
    (read, at) =>
      read.trigg &&
      reads.findIndex((one) => one.trigg?.source === read.trigg?.source) !== at,
  );
  const asListOfKind = (kind: (typeof reads)[number]['kind']) =>
    reads.flatMap((read) =>
      read.kind === kind && read.trigg && !twins.includes(read)
        ? [read.trigg]
        : [],
    );
  const [hook, cron, sock] = [
    asListOfKind('hook'),
    asListOfKind('cron'),
    asListOfKind('sock'),
  ];
  const triggs = {
    ...(hook.length && { hook }),
    ...(cron.length && { cron }),
    ...(sock.length && { sock }),
  };
  return {
    manifest: {
      ...(Object.keys(budget.budget).length && { budget: budget.budget }),
      ...(Object.keys(triggs).length && { triggs }),
    },
    places: Object.fromEntries([
      ...Object.entries(budget.places),
      ...reads.flatMap((read) =>
        twins.includes(read) ? [] : Object.entries(read.places),
      ),
    ]),
    faults: [
      ...headers.faults,
      ...budget.faults,
      ...listed.faults,
      ...reads.flatMap((read) => (twins.includes(read) ? [] : read.faults)),
      ...twins.flatMap((read) => [
        {
          answer: 'skipped' as const,
          file: yaml.file,
          line: read.line,
          place: read.place,
          what: `'${read.trigg?.source}' has a trigg above this one. keep one of the two`,
          binds: 'the trigg above it',
          owner: yaml.owner,
        },
      ]),
    ].sort((a, b) => (a.line ?? 0) - (b.line ?? 0)),
  };
};
