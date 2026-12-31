import type { MechBudgetValues } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechManifestFault } from '@src/domain.objects/mech/MechManifestFault';
import type { MechManifestPlaces } from '@src/domain.objects/mech/MechManifestPlaces';
import type {
  RoleMechManifest,
  RoleMechManifestSkill,
} from '@src/domain.objects/mech/RoleMechManifest';

import { asMechManifestBudgetLayersOfYamlNode } from './asMechManifestBudgetLayersOfYamlNode';
import { asMechYamlOfText } from './asMechYamlOfText';
import { asRoleMechManifestSkillOfYamlNode } from './asRoleMechManifestSkillOfYamlNode';
import {
  asRoleMechManifestTriggOfYamlNode,
  type RoleMechManifestTriggRead,
} from './asRoleMechManifestTriggOfYamlNode';
import { getAllMechYamlHeaders } from './getAllMechYamlHeaders';
import { getAllMechYamlPairs } from './getAllMechYamlPairs';
import { getAllMechYamlTriggNodes } from './getAllMechYamlTriggNodes';

/**
 * .what = the text of a role's `mech.yml`, of a mod of it, or of a build's → what it says, and each fault
 * .why = one grammar for all three. it gives back what is sound beside what is not, and never throws:
 *   an init names a fault and goes on (`[i020]`), a package's build fails on any (`[g008]`)
 */
export const asRoleMechManifestOfYaml = (input: {
  text: string;
  file: string;
  owner: MechManifestFault['owner'];

  /** whose words these are: the role's own, or those of a repo that uses it */
  by: 'role' | 'mod';
}): {
  manifest: RoleMechManifest;
  places: MechManifestPlaces;
  faults: MechManifestFault[];
} => {
  const { yaml, fault } = asMechYamlOfText(input);
  if (fault) return { manifest: {}, places: {}, faults: [fault] };

  // the role's own layers
  const headers = getAllMechYamlHeaders({
    yaml,
    headers: ['budget', 'skills', 'triggs'],
  });
  const budget = asMechManifestBudgetLayersOfYamlNode({
    node: headers.nodes.budget ?? null,
    place: 'budget',
    yaml,
    refused: { layers: {}, maximum: {} },
  });

  // each skill it names
  const nodeSkills = headers.nodes.skills ?? null;
  const named = getAllMechYamlPairs({ node: nodeSkills, yaml });
  const skillsRead = Array.from(named.pairs ?? [], (pair) => ({
    name: pair.key,
    ...asRoleMechManifestSkillOfYamlNode({ pair, yaml, layers: budget.values }),
  }));
  const skills: Record<string, RoleMechManifestSkill> = Object.fromEntries(
    skillsRead.flatMap((one) => (one.skill ? [[one.name, one.skill]] : [])),
  );
  const values: Record<string, MechBudgetValues> = Object.fromEntries(
    Array.from(skillsRead, (one) => [one.name, one.values]),
  );

  // each trigg, and none twice
  const listed = getAllMechYamlTriggNodes({
    node: headers.nodes.triggs ?? null,
    yaml,
  });
  const reads = Array.from(listed.triggs, (trigg) => ({
    ...asRoleMechManifestTriggOfYamlNode({
      ...trigg,
      yaml,
      by: input.by,
      layers: budget.values,
      skills: values,
    }),
    line: trigg.line,
  }));
  const twins = reads.filter(
    ({ read }, at) =>
      read &&
      reads.findIndex(
        (one) =>
          one.read?.trigg.source === read.trigg.source &&
          one.read?.trigg.invoke === read.trigg.invoke,
      ) !== at,
  );
  const triggs = asTriggsByKind({
    reads: reads.flatMap((one) =>
      one.read && !twins.includes(one) ? [one.read] : [],
    ),
  });
  return {
    manifest: {
      ...(Object.keys(budget.budget).length && { budget: budget.budget }),
      ...(Object.keys(skills).length && { skills }),
      ...(Object.keys(triggs).length && { triggs }),
    },
    places: Object.fromEntries([
      ...Object.entries(budget.places),
      ...skillsRead.flatMap((one) => Object.entries(one.places)),
      ...reads.flatMap((one) =>
        twins.includes(one) ? [] : Object.entries(one.places),
      ),
    ]),
    faults: [
      ...headers.faults,
      ...budget.faults,
      ...(named.lack !== null
        ? [
            {
              answer: 'skipped' as const,
              file: yaml.file,
              line:
                yaml.lines.linePos(nodeSkills?.range?.[0] ?? 0).line || null,
              place: 'skills',
              what: `${named.lack}: each skill by its name, as \`git.repo.test:\``,
              binds: 'what it last had, till it is fixed',
              owner: yaml.owner,
            },
          ]
        : []),
      ...skillsRead.flatMap((one) => one.faults),
      ...listed.faults,
      ...reads.flatMap((one) => (twins.includes(one) ? [] : one.faults)),
      ...twins.flatMap((one) => [
        {
          answer: 'skipped' as const,
          file: yaml.file,
          line: one.line,
          place: one.place,
          what: 'a trigg above it has the same `source` and `invoke`, so both would run for one event. widen the `filter` of the one above, and take this one out',
          binds: 'the trigg above it',
          owner: yaml.owner,
        },
      ]),
    ].sort((a, b) => (a.line ?? 0) - (b.line ?? 0)),
  };
};

/**
 * .what = the triggs, each in the list of its kind, with no list that is empty
 */
const asTriggsByKind = (input: {
  reads: RoleMechManifestTriggRead[];
}): NonNullable<RoleMechManifest['triggs']> => {
  const hook = input.reads.flatMap((one) =>
    one.kind === 'hook' ? [one.trigg] : [],
  );
  const cron = input.reads.flatMap((one) =>
    one.kind === 'cron' ? [one.trigg] : [],
  );
  const sock = input.reads.flatMap((one) =>
    one.kind === 'sock' ? [one.trigg] : [],
  );
  return {
    ...(hook.length && { hook }),
    ...(cron.length && { cron }),
    ...(sock.length && { sock }),
  };
};
