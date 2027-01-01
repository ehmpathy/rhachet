import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';
import { now } from 'iso-time';

import { BrainCliEnrollmentManifest } from '@src/domain.objects/BrainCliEnrollmentManifest';
import type { BrainCliEnrollmentSpec } from '@src/domain.objects/BrainCliEnrollmentSpec';
import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import { ContextCli } from '@src/domain.objects/ContextCli';
import type { ContextOfRepoRoles } from '@src/domain.objects/ContextOfRepoRoles';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';
import { asActorRolesDelta } from '@src/domain.operations/actor/enrolled/asActorRolesDelta';
import { asBrainDirAuthMigratedLine } from '@src/domain.operations/actor/enrolled/asBrainDirAuthMigratedLine';
import { asBrainGroveAbsentLine } from '@src/domain.operations/actor/enrolled/asBrainGroveAbsentLine';
import { asBrainKeybindingsUnreadableLine } from '@src/domain.operations/actor/enrolled/asBrainKeybindingsUnreadableLine';
import { REPO_ACTOR_EXID } from '@src/domain.operations/actor/enrolled/constants';
import { findsertBrainFirstRunState } from '@src/domain.operations/actor/enrolled/findsertBrainFirstRunState';
import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getActorsRootDir } from '@src/domain.operations/actor/enrolled/getActorsRootDir';
import { getBrainOndiskDir } from '@src/domain.operations/actor/enrolled/getBrainOndiskDir';
import { getOneActorOndiskExid } from '@src/domain.operations/actor/enrolled/getOneActorOndiskExid';
import { getOneRepoActorExid } from '@src/domain.operations/actor/enrolled/getOneRepoActorExid';
import { getOneRepoActorOndiskDir } from '@src/domain.operations/actor/enrolled/getOneRepoActorOndiskDir';
import { setBrainDirAuthMigrated } from '@src/domain.operations/actor/enrolled/setBrainDirAuthMigrated';
import { setBrainDirSettingsLayout } from '@src/domain.operations/actor/enrolled/setBrainDirSettingsLayout';
import { asRoleRefsOfActorExpanded } from '@src/domain.operations/actor/manifest/asRoleRefsOfActorExpanded';
import { getOneActorExpandedOfRepo } from '@src/domain.operations/actor/manifest/getOneActorExpandedOfRepo';
import { asBootDriftFaultLines } from '@src/domain.operations/boot/asBootDriftFaultLines';
import { asBrainDirSettingsReplacedLines } from '@src/domain.operations/boot/asBrainDirSettingsReplacedLines';
import { asRoleBootsSkippedLines } from '@src/domain.operations/boot/asRoleBootsSkippedLines';
import { asRoleContentDefectLabels } from '@src/domain.operations/boot/asRoleContentDefectLabels';
import { asRoleContentDefectReceiptLines } from '@src/domain.operations/boot/asRoleContentDefectReceiptLines';
import { asRoleSlugsOfSpecDefects } from '@src/domain.operations/boot/asRoleSlugsOfSpecDefects';
import { assertRoleFociDeclared } from '@src/domain.operations/boot/assertRoleFociDeclared';
import { getAllRolesAtFocusAlwaysShed } from '@src/domain.operations/boot/getAllRolesAtFocusAlwaysShed';
import { getOneCloneBootHash } from '@src/domain.operations/boot/getOneCloneBootHash';
import { isRoleContentDefectOfConsumer } from '@src/domain.operations/boot/isRoleContentDefectOfConsumer';
import { setBrainDirBoot } from '@src/domain.operations/boot/setBrainDirBoot';
import { asBrainAuthAbsentLine } from '@src/domain.operations/brain/auth/asBrainAuthAbsentLine';
import { asBrainAuthState } from '@src/domain.operations/brain/auth/asBrainAuthState';
import { assertBrainAuthNotDead } from '@src/domain.operations/brain/auth/assertBrainAuthNotDead';
import { getBrainAuthPath } from '@src/domain.operations/brain/auth/getBrainAuthPath';
import { getSupportedBrainCommand } from '@src/domain.operations/brain/getSupportedBrainCommand';
import { isCloneStopSweepArmed } from '@src/domain.operations/brains/isCloneStopSweepArmed';
import { asCloneAccrualWarnLine } from '@src/domain.operations/clone/asCloneAccrualWarnLine';
import { asCloneAddressFromHandoff } from '@src/domain.operations/clone/asCloneAddressFromHandoff';
import { asCloneBootEnrolledLine } from '@src/domain.operations/clone/asCloneBootEnrolledLine';
import { asCloneBootResumedLine } from '@src/domain.operations/clone/asCloneBootResumedLine';
import { asCloneDetachHostArgv } from '@src/domain.operations/clone/asCloneDetachHostArgv';
import { asCloneReachBreadcrumb } from '@src/domain.operations/clone/asCloneReachBreadcrumb';
import { asCloneRef } from '@src/domain.operations/clone/asCloneRef';
import { computeCloneAccrualWarn } from '@src/domain.operations/clone/computeCloneAccrualWarn';
import {
  CLONE_ENROLL_DETACH_TIMEOUT_MS,
  genCloneEnrollDetached,
} from '@src/domain.operations/clone/genCloneEnrollDetached';
import { genCloneOndisk } from '@src/domain.operations/clone/genCloneOndisk';
import { getOneCloneLiveCountForActor } from '@src/domain.operations/clone/getOneCloneLiveCountForActor';
import { isSafeCloneSlug } from '@src/domain.operations/clone/isSafeCloneSlug';
import { asCloneEnrollModeAsked } from '@src/domain.operations/clone/pty/asCloneEnrollModeAsked';
import { computeCloneEnrollMode } from '@src/domain.operations/clone/pty/computeCloneEnrollMode';
import { asActorFormEnrollment } from '@src/domain.operations/enroll/asActorFormEnrollment';
import {
  asBrainCliSpawnArgs,
  BRAIN_CLI_BOOT_FLAG,
} from '@src/domain.operations/enroll/asBrainCliSpawnArgs';
import { asEnrollBareRoleDeltas } from '@src/domain.operations/enroll/asEnrollBareRoleDeltas';
import { asEnrollRoleFocusChanges } from '@src/domain.operations/enroll/asEnrollRoleFocusChanges';
import { assertBrainCliPassthroughLeavesSystemPromptOwned } from '@src/domain.operations/enroll/assertBrainCliPassthroughLeavesSystemPromptOwned';
import { assertBrainCliVersionFloor } from '@src/domain.operations/enroll/assertBrainCliVersionFloor';
import { assertCloneSettingsLayersHoldOnlyEnrolledRoles } from '@src/domain.operations/enroll/assertCloneSettingsLayersHoldOnlyEnrolledRoles';
import { assertEnrollBareDeltasLinked } from '@src/domain.operations/enroll/assertEnrollBareDeltasLinked';
import { computeBrainCliEnrollment } from '@src/domain.operations/enroll/computeBrainCliEnrollment';
import { computeBrainCliInput } from '@src/domain.operations/enroll/computeBrainCliInput';
import { genBrainCliConfigArtifact } from '@src/domain.operations/enroll/genBrainCliConfigArtifact';
import { getBrainCliPassthroughArgs } from '@src/domain.operations/enroll/getBrainCliPassthroughArgs';
import { getRolesSpaceFormCollision } from '@src/domain.operations/enroll/getRolesSpaceFormCollision';
import { isBrainCliPrintMode } from '@src/domain.operations/enroll/isBrainCliPrintMode';
import { isBrainCliSpawnArgsResume } from '@src/domain.operations/enroll/isBrainCliSpawnArgsResume';
import { isEnrollBareRoleDelta } from '@src/domain.operations/enroll/isEnrollBareRoleDelta';
import { parseBrainCliEnrollmentSpec } from '@src/domain.operations/enroll/parseBrainCliEnrollmentSpec';
import { setRepoStopSweepArmForCloneBirth } from '@src/domain.operations/enroll/setRepoStopSweepArmForCloneBirth';
import { asRoleRefsForEnrolledSlugs } from '@src/domain.operations/init/boots/asRoleRefsForEnrolledSlugs';
import { asRoleSlugsOfRefs } from '@src/domain.operations/init/boots/asRoleSlugsOfRefs';
import { asSettingsReplacedOfLayout } from '@src/domain.operations/init/boots/asSettingsReplacedOfLayout';
import { setRepoActorDirFromLegacy } from '@src/domain.operations/init/boots/setRepoActorDirFromLegacy';
import { setRepoBrainDirSymlink } from '@src/domain.operations/init/boots/setRepoBrainDirSymlink';
import { asHookFaultFieldLines } from '@src/domain.operations/init/hooks/asHookFaultFieldLines';
import { delMechNamesOfEnv } from '@src/domain.operations/mech/invocation/delMechNamesOfEnv';
import { setProcOutOfMechInvocation } from '@src/domain.operations/mech/invocation/setProcOutOfMechInvocation';
import { asRoleModViewsChangedReadout } from '@src/domain.operations/mods/asRoleModViewsChangedReadout';
import { syncRoleModdedViews } from '@src/domain.operations/mods/syncRoleModdedViews';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getDecodedRoleDeltaToken } from '@src/domain.operations/roles/deltas/getDecodedRoleDeltaToken';
import { getRoleDeltaTokens } from '@src/domain.operations/roles/deltas/getRoleDeltaTokens';
import { asRoleSlugsAmbientAtFocus } from '@src/domain.operations/roles/focus/ambient/asRoleSlugsAmbientAtFocus';
import { getRepoAmbientRoleFoci } from '@src/domain.operations/roles/focus/ambient/getRepoAmbientRoleFoci';
import { asRoleFocusReceiptLines } from '@src/domain.operations/roles/focus/asRoleFocusReceiptLines';
import { getAllRoleFociOfDeltas } from '@src/domain.operations/roles/focus/getAllRoleFociOfDeltas';
import { asCloneSpawnDepth } from '@src/domain.operations/spawn/asCloneSpawnDepth';
import { assertCloneSpawnAllowed } from '@src/domain.operations/spawn/assertCloneSpawnAllowed';
import { isCloneSpawnCallerLeaf } from '@src/domain.operations/spawn/isCloneSpawnCallerLeaf';
import { isCloneSpawnChildLeaf } from '@src/domain.operations/spawn/isCloneSpawnChildLeaf';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getHomeDir } from '@src/infra/getHomeDir';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';
import { getAllOfStdin } from '@src/infra/stdin/getAllOfStdin';
import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';
import { CLONE_ACCRUAL_THRESHOLD } from '@src/utils/cloneAccrualThreshold';
import {
  CLONE_ENV_KEYS,
  CLONE_ENV_KEYS_HANDOFF,
} from '@src/utils/cloneEnvKeys';
import { MECH_ENV_KEYS } from '@src/utils/mechEnvKeys';

import { existsSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { asCliOutputMode } from './asCliOutputMode';
import { getCliInvocationArgs } from './getCliInvocationArgs';
import { withCliOutputErrors } from './withCliOutputErrors';

/**
 * .what = the brain enroll falls back to when none is named
 * .why = the bare `rhx enroll` common case just works; a flagged fulcrum value —
 *   the council may swap it for the allowlist-head lookup (see the vision)
 */
const DEFAULT_BRAIN: BrainSlug = 'claude';

/**
 * .what = every raw token that followed `enroll` (or its actor-form alias `clone`) on the
 *   command line
 * .why = the brain passthrough goes verbatim to the child cli, so we capture the
 *   full tail and let getBrainCliPassthroughArgs strip only enroll's own flags
 */
const getRawArgsAfterEnroll = (): string[] => {
  const argv = process.argv;
  const idx = argv.findIndex((arg) => arg === 'enroll' || arg === 'clone');
  if (idx === -1) return [];
  return argv.slice(idx + 1);
};

/**
 * .what = the invocation echo with the verb the human typed — `clone` where they wrote
 *   `rhx clone @<slug>`, which `invoke` maps onto enroll before the parse
 * .why = a refusal echoes what was typed (`rule.require.refusals-carry-context`); an echo of a
 *   verb the human never typed is a surprise, and they cannot paste it back to retry
 */
const asArgsWithVerbTyped = (input: { args: string[] }): string[] => {
  const verbTyped = process.argv.find(
    (arg) => arg === 'enroll' || arg === 'clone',
  );
  if (verbTyped !== 'clone') return input.args;
  const verbIndex = input.args.indexOf('enroll');
  return input.args.map((token, index) =>
    index === verbIndex ? 'clone' : token,
  );
};

/**
 * .what = the slug a positional `@<slug>` names — the actor form — or null for a brain
 * .why = `@<slug>` addresses a declared actor, `@:<slug>` a clone (`define.address-sigils`);
 *   only the actor grain is an enroll target
 */
const asActorFormSlugOrNull = (input: {
  token: string | null;
}): string | null => {
  if (input.token === null) return null;
  if (!input.token.startsWith('@') || input.token.startsWith('@:')) return null;
  return input.token.slice(1);
};

/**
 * .what = the enroll motive: read off stdin for `@stdin`, with no space at its edges; null when absent, else the text
 * .note = a one-word reason shaped like a remove delta (`--reason -hotfix`) arrives
 *   sentinel-encoded from the argv preprocess, so it is decoded back
 */
const getOneEnrollReasonOrNull = async (input: {
  raw: string | undefined;
}): Promise<string | null> => {
  if (input.raw === '@stdin') return (await getAllOfStdin()).trim();
  if (input.raw === undefined) return null;
  return getDecodedRoleDeltaToken({ token: input.raw });
};

/**
 * .what = the positional operand as a brain, or null when it is a bare role delta
 * .why = commander buckets the first operand into the brain's slot whatever its shape, so
 *   `rhx enroll -driver` puts a role there (`inventory.of=requirements.case=4`)
 */
const asPositionalBrainOrNull = (input: {
  token: string | null;
  rolesLinked: RoleSlug[];
}): string | null => {
  if (input.token === null) return null;
  const isRoleDelta = isEnrollBareRoleDelta({
    token: input.token,
    rolesLinked: input.rolesLinked,
  });
  return isRoleDelta ? null : input.token;
};

/**
 * .what = validate an `--as` value and pull out the clone slug it names
 * .why = `--as` names the CLONE (the `@:` grain, mandated in address form). we
 *   route it through asCloneRef so a dropped `@:` marker fails loud with a
 *   did-you-mean, then bound the slug to the safe on-disk charset
 *
 * .note = a uuid-shaped `@:` body parses as a serial, and every reach path reads a
 *   uuid as a serial — so a uuid-shaped handle would be unreachable. we reject it
 *   here, at mint time, rather than let it fail loud only when a caller tries to
 *   reach it (asCloneRef is the ONE predicate that tells the two shapes apart)
 */
const asValidatedSlug = (input: { as: string }): string => {
  const ref = asCloneRef({ raw: input.as });

  // a uuid-shaped `--as` body parses as a SERIAL, and say/get/list all read a uuid
  // as a serial — so a slug of that shape would never match this clone by its own
  // address (it never equals a real serial). reject at mint time, name the fix
  if (ref.by === 'serial')
    throw new ConstraintError(
      `--as '${input.as}' is uuid-shaped, which reads as a serial — a clone named this way would be unreachable`,
      {
        as: input.as,
        hint: 'pick a non-uuid handle, e.g. --as @:driver',
      },
    );

  const { slug } = ref;
  if (!isSafeCloneSlug({ slug }))
    throw new ConstraintError(`--as slug '${slug}' is not a safe handle`, {
      as: input.as,
      slug,
      hint: 'use lowercase letters, digits, and - . _ (e.g. --as @:driver)',
    });
  return slug;
};

/**
 * .what = turn the optional `--roles` value into a validated enrollment spec
 * .why = an absent `--roles` means "the default roleset" (an incremental spec with
 *   no deltas); a present one is tokenized through the one shared grammar, guarded
 *   against the unquoted space form that commander would mangle
 */
const asEnrollmentSpec = (input: {
  rolesSpec: string | undefined;
  bareDeltas: string[];
  rawArgs: string[];
  rolesLinked: RoleSlug[];
  brain: string;
}): BrainCliEnrollmentSpec => {
  // absent `--roles` and no bare delta → the ambient roleset, unchanged. the grammar
  //   refuses an empty token list, so this case never reaches it
  if (input.rolesSpec === undefined && input.bareDeltas.length === 0)
    return { mode: 'incremental', deltas: [] };

  // absent `--roles` → the bare deltas alone patch the ambient roleset
  if (input.rolesSpec === undefined)
    return parseBrainCliEnrollmentSpec({ tokens: input.bareDeltas });

  // fail loud on the unquoted multi-delta space form: enroll's `--roles` is
  // single-valued, so a second space-separated role is left raw and commander
  // mangles it — guide the user to the comma form instead of a cryptic miss
  const collision = getRolesSpaceFormCollision({
    rawArgs: input.rawArgs,
    rolesLinked: input.rolesLinked,
  });
  if (collision)
    throw new ConstraintError(
      `enroll's --roles takes a single spec; saw an extra role token '${collision}' as a separate argument. to enroll multiple roles, separate them with commas (e.g. --roles -driver,-reviewer) or quote the space form (--roles "-driver -reviewer")`,
      // decode the argv sentinel before it reaches the error metadata, so the
      // human sees `-driver`, never the raw `\u0000driver` artifact
      {
        brain: input.brain,
        rolesSpec: getDecodedRoleDeltaToken({ token: input.rolesSpec }),
        collision,
      },
    );

  // flatten via the shared tokenizer (accepts the comma + quoted-space forms,
  // decodes the argv sentinel so `-role` survives), then parse the grammar
  //   — the bare deltas join them, so `-driver --roles +architect` reads as one spec
  const tokens = [
    ...getRoleDeltaTokens({ raw: [input.rolesSpec] }),
    ...input.bareDeltas,
  ];
  return parseBrainCliEnrollmentSpec({ tokens });
};

/**
 * .what = read the spawn depth and the host marker, then consume a detached host's two
 *   handoff keys from this process's env
 * .why = a child that inherited the host marker would read itself as a host, and its
 *   own `--async` enroll would never detach (fulcrum F9). the brain child inherits
 *   this env by spread, so a key left here reaches it
 * .note = the reads and the consume share one body, so the order is structural: the
 *   depth read replays `depthMinted`, and a consume first would mint a human's
 *   `--async` clone one level too deep
 * .note = deliberate mutation — the env IS the handoff channel to the child
 */
const setCloneHostHandoffConsumedAfterDepthRead = (input: {
  isTty: boolean;
}): { depth: number; isDetachedHost: boolean } => {
  // read first: the depth replays the minted key, the host marker names our part
  const depth = asCloneSpawnDepth({
    env: process.env,
    isTty: input.isTty,
    door: 'enroll',
  });
  const isDetachedHost = process.env[CLONE_ENV_KEYS.hostDetached] !== undefined;

  // then consume both keys, so no child inherits them
  for (const key of CLONE_ENV_KEYS_HANDOFF) delete process.env[key];
  return { depth, isDetachedHost };
};

/**
 * .what = enroll a brain: ensure the anonymous actor, findsert a clone through the
 *   managed pty (socket + history), and forward the child's exit
 * .why = this IS the invisible hot path — the human sees the brain open exactly as
 *   before, while a durable, addressable clone is left behind for crons/comms
 */
/**
 * .what = the repo actor, expanded, and its roles at their recorded foci — the ambient set
 * .why = the inline form patches the ambient set, so a repo actor that cannot expand its roles
 *   refuses it. the actor form never reads that set, so the same refusal there would block
 *   `rhx clone @<slug>` on a role `@<slug>` never holds
 * .note = only a ConstraintError is tolerated, and only for the actor form; a code defect throws
 */
const getRepoAmbientForEnroll = async (
  input: {
    repoPath: string;
    refsLinked: ReturnType<typeof getAllLinkedRoleRefs>;
    isActorForm: boolean;
  },
  context: ContextCli,
): Promise<{
  repoActorExpanded: Awaited<ReturnType<typeof getOneActorExpandedOfRepo>>;
  rolesAmbient: RoleSlug[];
}> => {
  // the repo actor; under the actor form a refusal leaves it unread
  const repoActorExpanded = await getOneActorExpandedOfRepo(
    { actor: { ambient: true } },
    context,
  ).catch((error: unknown) => {
    if (input.isActorForm && error instanceof ConstraintError) return null;
    throw error;
  });

  // its roles at the foci `rhx init` recorded; the actor form tolerates an unlinked one
  try {
    const rolesAmbient = asRoleSlugsAmbientAtFocus({
      rolesLinked: asRoleSlugsOfRefs({
        refs: asRoleRefsOfActorExpanded({
          refsLinked: input.refsLinked,
          expanded: repoActorExpanded,
        }),
      }),
      foci: getRepoAmbientRoleFoci({ repoPath: input.repoPath }),
    });
    return { repoActorExpanded, rolesAmbient };
  } catch (error) {
    if (input.isActorForm && error instanceof ConstraintError)
      return { repoActorExpanded, rolesAmbient: [] };
    throw error;
  }
};

/**
 * .what = the role slug of each focus
 * .why = the focus check reads which roles the caller typed a focus for, never the subjects
 */
const getAllRoleSlugsOfFoci = (input: {
  foci: Array<{ role: string }>;
}): string[] => input.foci.map((one) => one.role);

/**
 * .what = derive one enrollment from argv — the actor form (`@<slug>`), the bare form, or the
 *         inline form — then render its actor dir and spawn the brain-cli clone
 * .why = one path for every enroll form, so each lands in the namespace its form decides (F7)
 *        and every form meets the same validation before any write
 */
const performEnroll = async (input: {
  positionalBrain: BrainSlug | null;
  flagBrain: BrainSlug | null;
  rolesSpec: string | undefined;
  as: string | undefined;
  reason: string | undefined;
  noSocket: boolean;
  /** hold the clone in the foreground, mirrored into this terminal */
  watch: boolean;
  /** hand back the clone's address and exit; the clone stays reachable */
  async: boolean;
  /** hold until the child answers its prompt and exits; forward its exit code */
  await: boolean;
  outputRaw: string | undefined;
  gitroot: string;
}): Promise<void> => {
  const mode = asCliOutputMode({ raw: input.outputRaw });
  const repoPath = getOneRepoPath({ from: input.gitroot });

  // fail loud if the repo was never initialized (a distinct, more-helpful message
  // than the roles-linked check below — "never ran link" vs "linked but empty")
  if (!existsSync(join(repoPath, '.agent')))
    throw new ConstraintError('no .agent/ found in this repo', {
      gitroot: repoPath,
      hint: 'run `rhachet roles link` first to initialize',
    });

  // a skill inside a disk fence can write in its own dir alone, and so could a clone of its
  if (process.env[MECH_ENV_KEYS.gate] !== undefined)
    throw new ConstraintError(
      'this skill may write in its own dir alone, by its iron.disk key, and a clone needs more',
      {
        dir: process.env[MECH_ENV_KEYS.dir] ?? null,
        hint: 'enroll it before, or from a skill with no disk key',
      },
    );

  // whatever skill or hook this is in, the clone is no part of it
  delMechNamesOfEnv({ env: process.env });

  // each modded view is put in step with its mod before the render reads it (F13); a mod
  //   fault never refuses the enroll: its role boots as published, and names the fault
  const contextRepo = new ContextCli({ cwd: repoPath, gitroot: repoPath });
  const {
    changed: modsChanged,
    reverted: modsReverted,
    skipped: modsSkipped,
    unplaced: modsUnplaced,
  } = await syncRoleModdedViews({}, contextRepo);

  // this clone reads the new view; every other live clone keeps its prior boot (usecase 8).
  //   each skipped mod is named with its fix, and so is a mod no linked role carries. on
  //   stderr, so a json stdout stays one document. a detached host replays this enroll and its
  //   caller forwards the host's stderr, so only the caller prints, or each line would show twice
  const isReplayedByHost =
    process.env[CLONE_ENV_KEYS.hostDetached] !== undefined;
  const linesMods = isReplayedByHost
    ? []
    : asRoleModViewsChangedReadout({
        roles: modsChanged,
        reverted: modsReverted,
        skipped: modsSkipped,
        unplaced: modsUnplaced,
      });
  // a blank line closes the block, so the next tree on stderr does not run into it
  if (linesMods.length > 0) console.error(`${linesMods.join('\n')}\n`);

  // fail loud if roles were never linked — the brain would open role-less
  const refsLinked = getAllLinkedRoleRefs({}, contextRepo);

  // a bare slug carries every repo's role of that slug (F11), so each slug is named once
  const rolesLinked: RoleSlug[] = asRoleSlugsOfRefs({ refs: refsLinked });
  if (rolesLinked.length === 0)
    throw new ConstraintError('no roles found in .agent/', {
      gitroot: repoPath,
      hint: 'run `rhachet roles link` first to link roles',
    });

  // the repo actor — every linked role with no manifest, or the `ambient:` actor under one.
  //   its roles, each at the focus `rhx init` recorded for it, are the ambient roles a bare
  //   enroll inherits: a memoized prefetch of repo facts each downstream operation would
  //   otherwise look up itself, so it is threaded through as context, never as an input
  const contextCli = new ContextCli({ cwd: repoPath, gitroot: repoPath });

  // the actor form: `@<slug>` names a declared actor, which supplies brain and roles (F10)
  const actorFormSlug = asActorFormSlugOrNull({ token: input.positionalBrain });

  // the ambient roles feed only the inline form; the actor form derives its exid and roles
  //   from its own actor, so a repo actor with an unlinked role never refuses `@<slug>`
  const { repoActorExpanded, rolesAmbient } = await getRepoAmbientForEnroll(
    { repoPath, refsLinked, isActorForm: actorFormSlug !== null },
    contextCli,
  );
  const context: ContextOfRepoRoles = {
    repo: {
      ambient: { exid: getOneRepoActorExid({ repoPath }), roles: rolesAmbient },
    },
  };

  const actorFormExpanded =
    actorFormSlug === null
      ? null
      : ((await getOneActorExpandedOfRepo(
          { actor: { slug: actorFormSlug } },
          contextCli,
        )) ??
        ConstraintError.throw(
          `@${actorFormSlug} is not reachable — this repo has no .agent/actors.yml to declare it`,
          {
            actor: `@${actorFormSlug}`,
            hint: `declare @${actorFormSlug} in .agent/actors.yml (see howto.author-actors-yml), or use the inline form: rhx enroll <brain> --roles <roles>`,
          },
        ));

  // a bare delta in the brain's slot (`rhx enroll -driver`) is a role, not a brain
  const positionalBrain =
    actorFormSlug === null
      ? asPositionalBrainOrNull({ token: input.positionalBrain, rolesLinked })
      : null;

  // one brain from the three forms (absent → the repo actor's brain, else the default)
  const brain = computeBrainCliInput({
    positional: positionalBrain,
    flag: input.flagBrain,
    default: repoActorExpanded?.brain ?? DEFAULT_BRAIN,
  });

  // the brain's own passthrough, less the bare role deltas it carries — `rhx enroll
  //   claude -driver` is an alias of `--roles -driver` (`inventory.of=requirements.case=4`).
  //   it is refused before any write if it would override the system prompt rhachet owns.
  //   the `@<slug>` token is enroll's own, so it never passes through
  const rawArgs = getRawArgsAfterEnroll();
  const bare = asEnrollBareRoleDeltas({
    passthrough: getBrainCliPassthroughArgs({
      args: rawArgs,
      positionalBrain:
        actorFormSlug === null ? positionalBrain : input.positionalBrain,
    }),
    rolesLinked,
  });
  const passthrough = bare.passthrough;
  assertEnrollBareDeltasLinked({ passthrough, rolesLinked });
  assertBrainCliPassthroughLeavesSystemPromptOwned({ passthrough });

  // the roleset: `--roles` and the bare deltas patch the default; none takes it whole
  const spec = asEnrollmentSpec({
    rolesSpec: input.rolesSpec,
    bareDeltas: bare.deltas,
    rawArgs,
    rolesLinked,
    brain,
  });

  // the actor form lands in its declared actor; the inline form derives its actor from the
  //   roleset
  const actorForm =
    actorFormExpanded === null
      ? null
      : asActorFormEnrollment({
          expanded: actorFormExpanded,
          brainFlag: input.flagBrain,
          spec,
          refsLinked,
        });
  const enrollment =
    actorForm === null
      ? computeBrainCliEnrollment({ brain, spec, rolesAmbient, rolesLinked })
      : new BrainCliEnrollmentManifest({
          brain: actorForm.brain,
          roles: actorForm.roles,
        });

  // the enrolled refs, each at its focus; a typed focus the role does not declare halts here,
  //   before any dir or manifest is written
  // .note = every role was checked as linked above, so the actor label is never shown
  const refsEnrolled = asRoleRefsForEnrolledSlugs({
    actorExid: '(this enroll)',
    slugs: enrollment.roles,
    refsLinked,
  });
  //   one it inherited from the ambient record stops no enroll: the boot below leaves the role out,
  //   and names it
  assertRoleFociDeclared({
    refs: refsEnrolled,
    rolesFocusTyped: getAllRoleSlugsOfFoci({
      foci: getAllRoleFociOfDeltas({ deltas: spec.deltas }),
    }),
    repoPath,
  });

  // a delta enrollment is keyed by its delta, so it stays one actor while the ambient
  //   set moves under it (`inventory.of=requirements.case=2`); the actor form lands in its
  //   declared actor, and a derived one records its delta over its base, so `rhx init`
  //   re-derives it as the base's declared roles move (`setDeclaredActorsOndisk`)
  const rolesDelta =
    actorForm === null ? asActorRolesDelta({ spec }) : actorForm.rolesDelta;
  const exidDeclared = actorForm?.exid ?? null;

  // the `--as` handle (optional) — validated to the safe clone-slug charset
  const slug =
    input.as === undefined ? null : asValidatedSlug({ as: input.as });

  // the motive for the audit log — `@stdin` pulls it off the pipe. an interactive
  // tty with `@stdin` gets a hint so a human is not left unsure why it waits
  // (parity with `say --what @stdin`, criteria usecase.11 addendum 6)
  if (input.reason === '@stdin' && process.stdin.isTTY)
    console.error(
      'ℹ reason expected on stdin — pipe it in, or pass --reason <text>',
    );
  const reason = await getOneEnrollReasonOrNull({ raw: input.reason });

  // a leaf may enroll no one (#577): its enroll is refused BEFORE any dir or child
  //   exists, so a chain never half-forms. a work clone at any depth may enroll one more
  assertCloneSpawnAllowed({
    isCallerLeaf: isCloneSpawnCallerLeaf({ env: process.env }),
    door: 'enroll',
  });

  // where in the spawn chain the clone this call mints would sit — 0 for a clone a
  //   human enrolls at a tty, the caller's depth + 1 for any other spawn
  //   (and are WE the detached host?) — read once, then the handoff keys are consumed
  const { depth, isDetachedHost } = setCloneHostHandoffConsumedAfterDepthRead({
    isTty: !!process.stdin.isTTY,
  });

  // a print-mode enroll mints a leaf: one prompt in, one answer out. a leaf
  //   it may enroll no one. a detached host re-derives this from the argv it replays
  const leaf = isCloneSpawnChildLeaf({
    door: 'enroll',
    isPrintMode: isBrainCliPrintMode({ passthrough }),
  });

  // refuse a brain cli below the floor before any write — it lacks the flags a clone needs
  const { command } = getSupportedBrainCommand({ brain: enrollment.brain });
  assertBrainCliVersionFloor({
    bin: command,
    env: process.env,
    onAbsent: 'refuse', // an enroll is about to SPAWN it, so an absent binary is fatal
  });

  // what this enroll DOES with the child — derived from nature, and narrowed by whichever
  // of the three modes the caller stated. a `watch` enroll mirrors the brain into this
  // terminal and holds it in the foreground; an `async` enroll hands back the address and
  // exits; an `await` enroll awaits the one answer a print-mode child owes, then forwards
  // its exit code.
  //
  // 🔴 .why the ask is read by a transformer = the cli carries the axis as three
  //   booleans, and a ternary chain over them resolves a clash by precedence — so
  //   `--watch --async` returned `watch` and dropped the other flag with no signal.
  //   `asCloneEnrollModeAsked` refuses the clash by name instead
  //
  // 🔴 .why this is derived BEFORE the spawn and forwarded rather than re-read = a
  //   second `process.stdout.isTTY` read at the exit branch could disagree with the
  //   one that picked the host, and the pair would then mirror to a terminal it did
  //   not await, or await a child it never mirrored
  //   (`define.invariant.clone-attendance-is-a-mode-never-a-reach`)
  const watchMode = computeCloneEnrollMode({
    tty: !!process.stdout.isTTY,
    asked: asCloneEnrollModeAsked({
      watch: input.watch,
      async: input.async,
      await: input.await,
    }),
    printMode: isBrainCliPrintMode({ passthrough }),
  });

  // a detached host's stderr is a pipe its caller drops once the handoff lands, so a later
  //   write meets EPIPE. that is the caller gone, never a fault — and an unhandled EPIPE
  //   would crash the host and the clone it serves. any other write error still throws
  if (isDetachedHost)
    process.stderr.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EPIPE') return;
      throw error;
    });

  // it outlives whoever enrolled it, so it leaves that skill's invocation while its caller still waits.
  //   where it can't, the clone boots all the same, and the caller is told when it will end
  if (isDetachedHost) {
    const left = setProcOutOfMechInvocation({ into: 'rhachet.clones' });
    if (left.place === 'stuck')
      console.error(
        `👉 this clone is still part of the skill that enrolled it, so it ends when that skill does\n   └─ why = ${left.cause instanceof Error ? left.cause.message : String(left.cause)}\n`,
      );
  }

  // 🔴 the caller's half of an `--async` enroll: stand up a host, report the address
  //   it gives back, and exit. a mere `return` here would NOT detach — the pty master
  //   and the reach socket are live handles, so node would hold this process open on
  //   a session nobody watches (`genCloneEnrollDetached` carries the full why)
  if (watchMode === 'async' && !isDetachedHost) {
    const detached = await genCloneEnrollDetached({
      execPath: process.argv[0]!,
      // 🔴 the argv is replayed with the motive RESOLVED, never as `@stdin`. this
      //   caller already drained the pipe above, and the host is spawned with
      //   `stdin: 'ignore'` — so a verbatim replay hands the host a flag it can only
      //   answer with an empty read, and the audit records no motive at all. the pipe
      //   is the one input the host cannot re-derive, so the caller must hand it over
      argv: asCloneDetachHostArgv({ argv: process.argv.slice(1), reason }),
      // the depth was decided here, where the tty is; the host has none to re-read
      depth,
      cwd: repoPath,
      timeoutMs: CLONE_ENROLL_DETACH_TIMEOUT_MS,
    });

    // 🔴 the host REFUSED, and its own report is already on this process's stderr —
    //   it inherited the stream, so a human read the tree frame and a machine read the
    //   json, in the exact shape an attended enroll prints. the caller's one duty left
    //   is to wear the host's exit code. to add a line here would double-report a
    //   failure that was rendered once, correctly
    if (detached.outcome === 'spoke') {
      process.exitCode = detached.code;
      return;
    }

    // the host's handoff is already the machine shape, so a json caller gets it
    // verbatim — one owner of that line's contents, never a re-render that could
    // disagree with what the host actually stood up
    if (mode === 'json') console.log(detached.handoff);
    if (mode === 'tree') {
      const address = asCloneAddressFromHandoff({ handoff: detached.handoff });

      // 🔴 a REUSE renders as a reuse, never as an enroll. this branch sits ABOVE the
      //   live-slug check (the host runs that), so the caller only learns what happened
      //   from the outcome the host reported — and a reuse spawned no billed brain, so
      //   a breadcrumb that read "clone enrolled" would misreport the one fact a human
      //   watches this command for. the line is the SAME one the attended path prints
      //   (below), so the two modes agree word for word
      if (address.outcome === 'reused') {
        console.error(
          `♻ reused the live clone that already answers to @:${address.slug ?? slug} (no new brain spawned)`,
        );
        return;
      }

      console.error('');
      console.error(
        asCloneReachBreadcrumb({
          slug: address.slug,
          serial: address.serial,
          reachable: address.socketEligible,
        }),
      );
      console.error('');

      // a resume holds its session's boot, so its drift is unknown: the host renders no human
      //   line, so the caller says it, as the attended path does below
      if (isBrainCliSpawnArgsResume({ args: passthrough }))
        console.error(asCloneBootResumedLine());
    }
    return;
  }

  // .note = the brain dir is prepared HERE, after the async caller has detached — the
  //   host re-enters this path and prepares it, so a caller that also did would render
  //   the boot twice and print each notice twice
  // carry a legacy repo actor dir over to its current name, before any actor dir is made.
  //   an everyday `claude` can run before the first `rhx init` on an upgraded repo; were the
  //   current dir made first, the move would skip forever and strand the tracked config
  //   a move dangles `<repo>/.claude`, which aimed at the legacy dir, so it is repointed at once
  const legacy = setRepoActorDirFromLegacy({ repoPath });
  if (legacy.effect === 'MOVED')
    await setRepoBrainDirSymlink({
      repoPath,
      repoActorBrainDir: getBrainOndiskDir({
        actorDir: getOneRepoActorOndiskDir({ repoPath }),
      }),
    });

  // the actor's brain dir — the one config dir every clone of this actor reads
  const exid =
    exidDeclared ??
    getOneActorOndiskExid(
      { brain: enrollment.brain, roles: enrollment.roles, rolesDelta },
      context,
    );
  const actorDir = getActorOndiskDir({ repoPath, exid });
  const brainDir = getBrainOndiskDir({ actorDir });
  mkdirSync(brainDir, { recursive: true });

  // render the enrolled roles into the brain dir's boot corpus
  //
  // .note = a success says NAUGHT. the corpus render is not enroll's declared job — it is a
  //   precondition of the spawn — and a census a human cannot act on is noise on the one
  //   stream a real fault must own. a render that FAILS still throws, loud, with its hint
  // .note = the spawn names `bootMdPath` as its system-prompt file, so a clone boots the
  //   exact file this render wrote and proved delivered
  const { bootMdPath, drift, skipped, defects } = await setBrainDirBoot(
    {
      brainDir,
      roles: refsEnrolled,
      repoPath,
      scope: { kind: 'actor', actorExid: exid },
    },
    contextRepo,
  );

  // a drift the render could not write is said aloud: that live clone keeps a stale drift. the
  //   spawn still proceeds, since this clone boots its own fresh clone boot
  for (const line of asBootDriftFaultLines({ faults: drift?.faults ?? [] }))
    console.error(line);

  // so is a role that would not render: the brain boots without it (F142)
  for (const line of asRoleBootsSkippedLines({
    renders: [{ scope: { kind: 'actor', actorExid: exid }, skipped }],
  }))
    console.error(line);

  // the birth names the repo's own defects only: a supplier's file is the supplier's to repair,
  //   so to name it here would hand this clone a debt it cannot pay. `rhx roles cost --all` still does
  //   (`rule.forbid.consumers-who-suffer-for-supplier-sins`)
  const defectsOfConsumer = defects.filter((defect) =>
    isRoleContentDefectOfConsumer({ defect }),
  );

  // a consumer's defect owes a stop that names it, so relay the clone arm's carrier before the settings
  //   copy below; the first clone of an unarmed repo would else boot with no stop hook. a write
  //   the brain refuses is named, and the clone is still born
  const relay =
    defectsOfConsumer.length > 0
      ? await setRepoStopSweepArmForCloneBirth({
          repoPath,
          brain: enrollment.brain,
        })
      : { isArmed: false, fault: null };
  if (relay.fault)
    console.error(
      `💥 MalfunctionError: the stop sweep could not be relayed to this clone: ${relay.fault.message}`,
    );

  // name each content defect the render set aside; the clone is still born, so it can repair
  //   them (`rule.forbid.content-checks-that-halt-enroll`). stderr, as every enroll receipt is.
  //   the arm is read for THIS clone: one whose roles drop the carrier's hook meets no such stop
  //   .note = the receipt ends on a blank line, as its peer receipts do, so the next block stands apart
  const linesDefects = asRoleContentDefectReceiptLines(
    { defects: defectsOfConsumer, for: 'clone' },
    {
      getIsSweepArmed: () =>
        isCloneStopSweepArmed({
          gitroot: repoPath,
          roles: enrollment.roles,
          isRepoActor: exid === getOneRepoActorExid({ repoPath }),
          isCarrierRelayed: relay.isArmed,
        }),
    },
  );
  if (linesDefects.length > 0) console.error([...linesDefects, ''].join('\n'));

  // the same defects, for a machine caller: the json handoff carries them, so a supervisor of an
  //   `--output json` or `--async` clone learns the clone boots degraded with no stderr parse
  const factsDefects =
    defectsOfConsumer.length > 0
      ? { defects: asRoleContentDefectLabels({ defects: defectsOfConsumer }) }
      : {};

  // observe the shared login every clone reads, to say plainly when there is none (D13)
  //
  // .note = no per-actor link is written: each clone spawns with
  //   CLAUDE_SECURESTORAGE_CONFIG_DIR='' (asBrainCliSpawnEnv), so it reads and refreshes
  //   ~/.claude/.credentials.json under ONE lock set with every peer on the box
  const brainAuthPath = getBrainAuthPath({ home: getHomeDir() });

  // retire the per-actor login a 1.48.0 enroll left here: kept while a clone of this
  //   actor lives (it may still read it), else removed — and adopted into the shared
  //   store first when the shared login is dead or absent. this runs BEFORE the
  //   dead-login check, because an adoption can revive a shared login that was cleared
  const actorsRoot = getActorsRootDir({ repoPath });
  const migrated = await setBrainDirAuthMigrated(
    { brainDir, brainAuthPath },
    {
      getLiveCount: () =>
        getOneCloneLiveCountForActor({
          actorDir,
          actorsRoot,
          repoPath,
          actorExid: exid,
        }),
    },
  );
  const migratedLine = asBrainDirAuthMigratedLine({
    ...migrated,
    brainAuthPath,
  });
  if (migratedLine) console.error(migratedLine);

  // name each focus a delta narrowed, moved, or widened, and each `always` a focus shed (F6)
  //   .note = stderr, as every enroll receipt is: stdout belongs to the brain-cli
  //   .note = a detached host prints it too: it lands before the spawn, so before the
  //     handoff, while the caller still forwards the host's stderr. an `--async` or
  //     unattended enroll — a seat stood up by a command — must see its focus as well
  if (mode === 'tree')
    asRoleFocusReceiptLines({
      changes: asEnrollRoleFocusChanges({
        spec,
        rolesAmbient,
        rolesAfter: enrollment.roles,
      }),
      alwaysShed: getAllRolesAtFocusAlwaysShed({
        refs: refsEnrolled,
        repoPath,
      }),
      rolesAwaitRepair: asRoleSlugsOfSpecDefects({ defects }),
    }).forEach((line) => console.error(line));

  // refuse a clone that would boot into a dead shared login, before any spawn (case 2)
  //   .note = this sits on the path a detached host re-enters, so an `--async` caller
  //   wears the same refusal and exit code the host reports
  //   .note = the login is read once, so the refusal and the absent line judge one state
  const brainAuthContent = getFileContentOrNull({ path: brainAuthPath });
  assertBrainAuthNotDead({ brainAuthPath, brainAuthContent, env: process.env });
  const isBrainAuthAbsent =
    asBrainAuthState({ content: brainAuthContent }) === 'absent';

  // settle first-run state before any spawn, so no clone meets a prompt (D11)
  await findsertBrainFirstRunState({ brainDir, repoPath, home: getHomeDir() });

  // findsert the brain dir's settings layout (grove arrows; a real file at an arrow name replaced)
  const layout = await setBrainDirSettingsLayout({
    repoPath,
    brainDir,
    home: getHomeDir(),
  });

  // name each real settings file the layout took back, at once: its content is gone, and an
  //   enroll can be the first command to lay this dir (the repo actor's, before any `rhx init`)
  //   .note = stderr, beside enroll's other notices; stdout stays the machine handoff
  asBrainDirSettingsReplacedLines({
    scope: { kind: 'actor', actorExid: exid },
    settingsReplaced: asSettingsReplacedOfLayout({ settings: layout }),
    dirRel: exid === REPO_ACTOR_EXID ? '.claude' : relative(repoPath, brainDir),
  }).forEach((line) => console.error(line));

  // write the actor's settings.of.repo.json, then derive the child passthrough
  const { configPath, faults } = await genBrainCliConfigArtifact({
    by: 'enroll',
    enrollment,
    exid,
    repoPath,
  });

  // a role whose hooks could not be read keeps those it had, and is named: the brain boots (F235)
  for (const { source, error } of faults)
    for (const line of [
      `✗ ${source}`,
      ...asTreeNodeLines({
        nodes: [
          asErrorClassText({ error }),
          ...asHookFaultFieldLines({ error }),
        ],
        indent: '   ',
      }),
    ])
      console.error(line);
  const args = asBrainCliSpawnArgs({
    configPath,
    bootMdPath,
    passthrough,
  });

  // refuse a spawn whose clone would load a hook from a role it is not enrolled in
  assertCloneSettingsLayersHoldOnlyEnrolledRoles({
    args,
    brainDir,
    cwd: repoPath,
    roles: enrollment.roles,
    home: getHomeDir(),
  });

  // findsert the clone: reuse a live slug, rebind a dead one, or bake fresh
  const result = await genCloneOndisk(
    {
      repoPath,
      brain: enrollment.brain,
      roles: enrollment.roles,
      rolesDelta,
      exidDeclared,
      delta: input.rolesSpec ?? null,
      reason,
      command,
      args,
      cwd: repoPath,
      slug,
      mode: watchMode,
      noSocket: input.noSocket,
      depth,
      leaf,
    },
    context,
  );

  // say there is no login to share only once a brain was actually spawned
  //
  // .note = a refused enroll (a slug collision) and a live-slug reuse spawn no brain, so
  //   a "run /login inside the clone" hint there names a clone that never started — and
  //   on a refusal it would land ahead of the json error a machine parses off stderr
  if (isBrainAuthAbsent && result.spawn !== null)
    console.error(asBrainAuthAbsentLine({ brainAuthPath }));

  // say the box has no grove, so its defaults did not reach the clone (vision case=4),
  //   under the same gate and for the same reason
  if (!layout.grove.isPresent && result.spawn !== null)
    console.error(asBrainGroveAbsentLine({ groveSource: layout.grove.source }));

  // say the box holds a keybindings file it cannot read, so the clone keeps the default keys,
  //   under the same gate and for the same reason
  if (layout.keybindings.state === 'unreadable' && result.spawn !== null)
    console.error(
      asBrainKeybindingsUnreadableLine({
        keybindingsSource: layout.keybindings.source,
      }),
    );

  // a live-slug reuse spawns no child — report it and return (no exit to forward).
  // a `--output json` caller (the idempotent-cron-retry path) still gets the
  // machine handoff: the SAME shape a fresh spawn emits, so a supervisor reads the
  // reused clone's serial + address with no second command, never a blank stdout
  if (result.spawn === null) {
    // machine caller: emit the same handoff shape a fresh spawn does, then return.
    // COMPACT single-line json BY DESIGN (unlike the one-shot list/say/get views,
    // which pretty-print): an enroll SPAWNS a child and keeps its stdout stream
    // open, so a supervisor reads this handoff off the live stream by a
    // single-line marker (`/{"outcome":…}/`). a pretty-printed multi-line object
    // would break that line-oriented read — so enroll's handoff stays one line
    // a detached HOST emits the handoff whatever the caller's output mode — that
    // line is how its caller learns the address, so it is the host's obligation
    // rather than a render preference
    if (mode === 'json' || isDetachedHost) {
      console.log(
        JSON.stringify({
          outcome: result.outcome,
          serial: result.clone.serial,
          slug,
          socketEligible: result.clone.socketEligible,
          ...factsDefects,
        }),
      );
      return;
    }

    // human caller: report the reuse and return (no child, so no exit to forward)
    console.error(
      `♻ reused the live clone that already answers to @:${slug} (no new brain spawned)`,
    );
    return;
  }

  // a bare create-always enroll can accrue billed brains — count the live clones
  // of this actor and, past the soft threshold, make the accrual visible
  const liveCount = await getOneCloneLiveCountForActor({
    actorDir,
    actorsRoot,
    repoPath,
    actorExid: exid,
  });
  const accrual = computeCloneAccrualWarn({
    liveCount,
    threshold: CLONE_ACCRUAL_THRESHOLD,
  });

  const serial = result.clone.serial;

  // machine handoff: emit the clone's address as parseable json to stdout, so a
  // supervisor/cron reads the serial it needs to say/get, with no second command.
  // COMPACT single-line BY DESIGN — see the reuse-branch note above: the child's
  // stdout stream stays open, so the supervisor greps this handoff off the live
  // stream by a single-line marker; a multi-line pretty-print would break it
  if (mode === 'json' || isDetachedHost)
    console.log(
      JSON.stringify({
        outcome: result.outcome,
        serial,
        slug,
        socketEligible: result.clone.socketEligible,
        ...(accrual.warn ? { accrualWarn: accrual } : {}),
        ...factsDefects,
      }),
    );

  // human breadcrumb (tree output only): an enroll is not a dead end — confirm the
  // clone enrolled and show the address that reaches it later, with no `clone list`
  //
  // .why the text lives in `asCloneReachBreadcrumb` = one owner for a human-faced
  //   line, one exact-text clamp against drift, and the invoker stays a narrative
  //   (rule.require.named-transformers). that file holds the full etymology: why a
  //   NAMED enroll gets it too, why a treestruct, and why `😶`
  //
  // .why BOTH slug and serial are handed over, rather than one resolved address =
  //   which of the two to show, and how to shorten the serial, are that value's own
  //   decisions — so they are clamped by its own rows. a `slug ?? shorten(serial)`
  //   here would be decode-friction in an orchestrator, and would move a real
  //   guarantee into a line no unit test reads
  //   (rule.forbid.decode-friction-in-orchestrators)
  //
  // .why the blank line each side = the brain's own mirror output follows at once,
  //   so with no pad the breadcrumb is swallowed by the wall of text under it. the
  //   pad is the EMIT's, never the value's — see that file's `.note`
  // a detached host renders no human line — nobody reads its stdout but its caller,
  // which renders the breadcrumb itself off the handoff
  if (mode === 'tree' && !isDetachedHost) {
    console.error('');
    console.error(
      asCloneReachBreadcrumb({
        slug,
        serial,
        // 🚨 the breadcrumb reads the SAME flag the json handoff reports above, so the two
        //   renders of one enroll cannot disagree about whether the clone can hear
        reachable: result.clone.socketEligible,
      }),
    );
    console.error('');
  }
  // every boot says which boot it loaded: a fresh boot names its hash; a resume keeps the boot
  //   of its first session, which rhachet has no copy of, so it says that instead
  const isBootReported =
    mode === 'tree' && !isDetachedHost && args.includes(BRAIN_CLI_BOOT_FLAG);
  const isResume = isBrainCliSpawnArgsResume({ args });
  if (isBootReported && isResume) console.error(asCloneBootResumedLine());
  const bootedHash =
    isBootReported && !isResume
      ? getOneCloneBootHash({ actorDir, serial })
      : null;
  if (bootedHash !== null)
    console.error(asCloneBootEnrolledLine({ booted: bootedHash }));
  if (mode === 'tree' && !isDetachedHost && accrual.warn)
    console.error(
      asCloneAccrualWarnLine({ liveCount: accrual.liveCount, actorExid: exid }),
    );

  // the crons and socks that only this clone's roles have: there from here on, and gone after its exit.
  //   its brain is up already and waits for neither. a detached host lives on till its exit's is done too
  const clone = { serial, roles: refsEnrolled };
  const linesOfUnits = new Set<string>();
  const syncUnits = async (by: 'enroll' | 'exit'): Promise<void> => {
    const ask = { by, clone, context: contextRepo };
    for (const line of await getAllLinesOfUnitsSynced(ask))
      linesOfUnits.add(line);
  };
  void syncUnits('enroll');
  const waitForExitSynced = result.spawn.waitForExit.then(async (code) => {
    await syncUnits('exit');

    // told only now, since the brain's own screen was in this terminal till its end
    for (const line of linesOfUnits) console.error(line);
    return code;
  });

  // 🔴 a detached HOST must not await the child either — a brain-cli does not exit,
  //   so `waitForExit` would never settle (the third failure of the 2026-09-16
  //   incident, `define.invariant.clone-attendance-is-a-mode-never-a-reach`). the
  //   host simply RETURNS and stays alive: the pty master and the reach socket are
  //   live handles, so node holds its loop open for exactly as long as the clone
  //   lives. that hold is the host's whole job
  if (watchMode === 'async') return;

  // a `watch` or `await` enroll holds the child and forwards its exit code — one
  // owner of process lifecycle.
  //
  // 🔴 .why an `await` lands here and not in the branch above = the comment above is
  //   true of a SESSION and false of a print-mode child. *"a brain-cli does not exit"*
  //   holds only while it has no prompt to finish; `-p` gives it one, so it answers and
  //   exits, and that exit is the whole point of the invocation. to detach from it
  //   returns a banner where the answer was owed — the measured defect that broke this
  //   route's own l3 review lanes (`isBrainCliPrintMode`)
  const code = await waitForExitSynced;
  process.exit(code);
};

/**
 * .what = put the crons and socks of one clone in step → the lines to say of it, none where all went well
 * .why = no fault of a role, of systemd, or of ours ever costs an enroll its brain or its exit code (`[i020]`),
 *   so this is the one catch here that takes any error, and it says each one whole
 */
const getAllLinesOfUnitsSynced = async (input: {
  by: 'enroll' | 'exit';
  clone: { serial: string; roles: RoleLinkRef[] };
  context: ContextCli;
}): Promise<string[]> => {
  const { by, clone, context } = input;
  try {
    const { syncMechUnitsOfClone } = await import(
      '@src/domain.operations/mech/triggs/units/syncMechUnitsOfClone'
    );
    const { lack } = await syncMechUnitsOfClone(
      { by, clone },
      { ...context, path: process.env['PATH'] ?? '', getNow: now },
    );
    return lack === null
      ? []
      : [
          `👉 the crons and socks of this clone's roles were not ${by === 'enroll' ? 'installed' : 'all taken away'}, since ${lack}\n   └─ fix = rhx init`,
        ];
  } catch (error) {
    return [
      "💥 MalfunctionError: the crons and socks of this clone's roles could not be put in step",
      ...asTreeNodeLines({
        nodes: [
          asErrorClassText({ error }),
          ...(error instanceof Error ? asHookFaultFieldLines({ error }) : []),
          'fix = rhx init, which does the same work, and says where it breaks',
        ],
        indent: '   ',
      }),
    ];
  }
};

/**
 * .what = register the `enroll` command
 * .why = spawn a brain cli as a managed, addressable clone with customized roles
 *
 * .note = `--roles` spec: mechanic (replace), +architect (append), -driver (subtract)
 * .note = all non-enroll args pass through to the brain cli
 */
export const invokeEnroll = ({ program }: { program: Command }): void => {
  program
    .command('enroll [brain]')
    .description('enroll a brain cli as a managed, addressable clone')
    .addHelpText(
      'after',
      [
        '',
        'actor form:',
        '  rhx enroll @<slug>   spawn a clone of an actor declared in .agent/actors.yml',
        '                       (≡ rhx clone make @<slug>)',
      ].join('\n'),
    )
    .option('--brain <brain>', 'the brain to enroll (alias of the positional)')
    .option(
      '-r, --roles <spec>',
      'roles to enroll — a single spec (e.g. mechanic, +architect, -driver). for multiple use the comma form (--roles -driver,-reviewer) or quote the space form (--roles "-driver -reviewer"). a bare delta is an alias (rhx enroll claude -driver ≡ --roles -driver). role::<subject> boots one subject of the role, with all its hooks (mechanic::flow, +mechanic::flow); list subjects via npx rhachet roles cost --all',
    )
    .option('--as <address>', 'name the clone with a stable handle (@:<slug>)')
    .option('--no-socket', 'enroll without a managed reach socket')
    .option('--reason <text>', 'why this enrollment happened (or @stdin)')
    // how the clone is WATCHED, never whether it can be REACHED — both modes take a
    // pty, a socket, and answer a `say`
    // (`define.invariant.clone-attendance-is-a-mode-never-a-reach`)
    .option(
      '--watch',
      'hold the clone in the foreground (default at a terminal)',
    )
    .option(
      '--async',
      'report the clone address and exit (default with no terminal)',
    )
    // the third value of the mode triple. it was DERIVABLE from a print flag and not
    // statable for a release, which taught the surface rather than the vocabulary —
    // a caller who wanted "hand it this prompt and wait" had to know that `-p` implies
    // the mode (`term=enroll.mode`, `computeCloneEnrollMode`)
    .option(
      '--await',
      'hold until the clone answers its prompt and exits, then forward its exit code (default with a prompt, e.g. -p "<prompt>"). a -p clone is a leaf: it may enroll no clone of its own',
    )
    .option('--output <mode>', 'output mode: tree (default) or json', 'tree')
    // built-in --help is off so `rhx enroll <brain> --help` forwards to the brain
    // (the wish's passthrough mandate). but a bare `rhx enroll --help` (no brain)
    // would then be a dead end — so we render enroll's OWN help in that one case
    // (handled in the action): the flags stay discoverable AND passthrough holds
    // (rule.require.help-on-demand)
    .helpOption(false)
    .allowUnknownOption(true)
    .allowExcessArguments(true)
    .action(
      async (
        brain: string | undefined,
        opts: {
          brain?: string;
          roles?: string;
          as?: string;
          socket?: boolean;
          reason?: string;
          watch?: boolean;
          async?: boolean;
          await?: boolean;
          output?: string;
        },
        command: Command,
      ) => {
        // a bare `rhx enroll --help`/`-h` (help as the FIRST token after `enroll`,
        // with no brain before it) is a request to LEARN enroll, not to
        // enroll-then-forward-help: render enroll's own usage (its registered
        // flags) and exit clean. once a brain comes first (`enroll <brain>
        // --help`), the --help belongs to the brain and passes through untouched.
        // .note = we read the raw tail (the same source the brain passthrough
        //   uses), NOT the `brain` param — commander buckets a first-token `--help`
        //   into the `[brain]` operand under passThroughOptions, so the param is
        //   `'--help'`, never undefined; the tail is the unambiguous signal
        const tailAfterEnroll = getRawArgsAfterEnroll();
        const helpFirst =
          tailAfterEnroll[0] === '--help' || tailAfterEnroll[0] === '-h';
        if (helpFirst && opts.brain === undefined) {
          // outputHelp, not helpInformation: only it emits the addHelpText footnote
          command.outputHelp();
          return;
        }

        await withCliOutputErrors({
          args: asArgsWithVerbTyped({
            args: getCliInvocationArgs({ command }),
          }),
          outputRaw: opts.output,
          run: async () => {
            const gitroot = process.cwd();

            await performEnroll({
              positionalBrain: brain ?? null,
              flagBrain: opts.brain ?? null,
              rolesSpec: opts.roles,
              as: opts.as,
              reason: opts.reason,
              // commander maps --no-socket to opts.socket === false
              noSocket: opts.socket === false,
              watch: opts.watch === true,
              async: opts.async === true,
              await: opts.await === true,
              outputRaw: opts.output,
              gitroot,
            });
          },
        });
      },
    );
};
