/**
 * .what = lightweight actor/clone entry point for rhachet
 * .why = enables consumers to import the actor (recipe) + clone (engageable)
 *        without the full SDK (brains, templates, etc.)
 *
 * .note = these are the IN-MEM grain; the SDK speaks the bare `Actor`/`Clone`
 *   (the `Inmem` partition suffix stays internal — define.actor-clone-partitions.md)
 *
 * usage:
 *   import { genActor, genClone, Actor, Clone, Role } from 'rhachet/actors';
 */

// the in-mem actor (recipe) — a list of roles + a brain allowlist
export {
  type ActorBrain,
  ActorInmem as Actor,
  type SkillInput,
  type SkillOutput,
} from '@src/domain.objects/ActorInmem';
export { ActorRoleSkill } from '@src/domain.objects/ActorRoleSkill';
// the in-mem clone (engageable) — baked from an actor, carries .act/.run/.ask
export {
  type CloneActOp,
  type CloneAskOp,
  CloneInmem as Clone,
  type CloneRunOp,
} from '@src/domain.objects/CloneInmem';
// the budget that a trigg and a skill have
export { MechBudget } from '@src/domain.objects/mech/MechBudget';
// what a role's build writes of its mechs, under `Role.mech`
export type {
  MechManifestBudget,
  MechManifestBudgetLayers,
} from '@src/domain.objects/mech/MechManifestBudget';
export type {
  RoleMechManifest,
  RoleMechManifestSkill,
  RoleMechManifestTrigg,
} from '@src/domain.objects/mech/RoleMechManifest';
// role domain objects (needed for actor creation)
export { Role, type RoleSkillSchema } from '@src/domain.objects/Role';
export type { RoleHooks } from '@src/domain.objects/RoleHooks';
export { RoleRegistry } from '@src/domain.objects/RoleRegistry';
// a role's mechs as they stand: the work, and what sets it to work
export { RoleSkill, type RoleSkillFound } from '@src/domain.objects/RoleSkill';
export type { RoleTrait } from '@src/domain.objects/RoleTrait';
export {
  RoleTrigg,
  type RoleTriggFilter,
  type RoleTriggKind,
  type RoleTriggSource,
} from '@src/domain.objects/RoleTrigg';
export { ACTOR_ASK_DEFAULT_SCHEMA } from '@src/domain.operations/actor/actorAsk';
// actor (recipe) + clone (engageable) operations
export { genActor } from '@src/domain.operations/actor/genActor';
export { genCloneInmem as genClone } from '@src/domain.operations/clone.inmem/genCloneInmem';
// role operations (commonly used with actors)
export { getRoleBriefs } from '@src/domain.operations/role/getRoleBriefs';
