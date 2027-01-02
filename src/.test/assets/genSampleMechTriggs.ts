import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import { asMechTriggHashes } from '@src/domain.operations/mech/triggs/asMechTriggHashes';

const ROLE = { repo: '.this', role: 'any' };

/**
 * .what = a sock as a role declares it, for a test
 * .why = each test names only what it is about
 */
export const genSampleMechTriggDeclared = (
  input: Partial<MechTriggDeclared>,
): MechTriggDeclared => ({
  trigg: 'sock://github.events',
  kind: 'sock',
  role: ROLE,
  skill: 'skill://repo=.this/role=any/skill=say.hello',
  source: 'rhx get sock://github.events --output echo',
  invoke: 'rhx say.hello',
  filter: null,
  eventsMost: 1,
  ...input,
});

/**
 * .what = that one as a unit names it once it is installed
 */
export const genSampleMechTriggInstalled = (
  input: Partial<MechTriggInstalled> & { of?: MechTriggDeclared },
): MechTriggInstalled => {
  const { of: declared = genSampleMechTriggDeclared({}), ...rest } = input;
  const { trigg, kind, role, skill } = declared;
  return {
    trigg8: '5c1f09aa',
    trigg,
    kind,
    role,
    skill,
    ...asMechTriggHashes({ declared }),
    carrier: 'tree',
    ...rest,
  };
};

/**
 * .what = a look at a worktree that carries one role of its own, with no clone alive
 */
export const genSampleMechTriggsView = (
  input: Partial<MechTriggsView>,
): MechTriggsView => ({
  declared: [],
  roles: [{ ref: ROLE, status: 'read' }],
  tree: [ROLE],
  clones: [],
  git: null,
  leftOut: [],
  ...input,
});
