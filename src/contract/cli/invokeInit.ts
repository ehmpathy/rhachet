import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { type ContextCli, genContextCli } from '@src/domain.objects/ContextCli';
import type { RoleDelta } from '@src/domain.objects/RoleDelta';
import type { RoleSpecifier } from '@src/domain.objects/RoleSpecifier';
import { isRoleAlwaysAmbient } from '@src/domain.operations/actor/repo/isRoleAlwaysAmbient';
import { REPO_ACTOR_ANY_KEPT_HINT } from '@src/domain.operations/actor/repo/REPO_ACTOR_ANY_KEPT_HINT';
import { asRoleSlugsOfRefs } from '@src/domain.operations/init/boots/asRoleSlugsOfRefs';
import { setRepoActorBrainDirLayoutBeforeInits } from '@src/domain.operations/init/boots/setRepoActorBrainDirLayout';
import { generateRhachetUseTs } from '@src/domain.operations/init/config/generateRhachetUseTs';
import { syncHooksForLinkedRoles } from '@src/domain.operations/init/hooks/syncHooksForLinkedRoles';
import { persistPrepareEntries } from '@src/domain.operations/init/prep/persistPrepareEntries';
import { setPrepareRhachetBare } from '@src/domain.operations/init/prep/setPrepareRhachetBare';
import { setRepoActorRecordForInit } from '@src/domain.operations/init/record/setRepoActorRecordForInit';
import { assertInitAdditionsNotLensTypos } from '@src/domain.operations/init/roles/assertInitAdditionsNotLensTypos';
import { assertInitRoleFociDeclared } from '@src/domain.operations/init/roles/assertInitRoleFociDeclared';
import { setIncrementalRoles } from '@src/domain.operations/init/roles/incremental/setIncrementalRoles';
import { initRolesFromPackages } from '@src/domain.operations/init/roles/link/initRolesFromPackages';
import { setInitRoleFoci } from '@src/domain.operations/init/roles/setInitRoleFoci';
import { showInitUsageInstructions } from '@src/domain.operations/init/usage/showInitUsageInstructions';
import { discoverRoleKeyracks } from '@src/domain.operations/keyrack/discoverRoleKeyracks';
import { getOrgFromPackageJson } from '@src/domain.operations/keyrack/getOrgFromPackageJson';
import { initKeyrackRepoManifest } from '@src/domain.operations/keyrack/initKeyrackRepoManifest';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getAllRepoThisRoleSlugs } from '@src/domain.operations/role/getAllRepoThisRoleSlugs';
import { getRoleDeltaMode } from '@src/domain.operations/roles/deltas/getRoleDeltaMode';
import { getRoleDeltas } from '@src/domain.operations/roles/deltas/getRoleDeltas';
import { getRoleDeltasOfKind } from '@src/domain.operations/roles/deltas/getRoleDeltasOfKind';
import { getRoleDeltaTokens } from '@src/domain.operations/roles/deltas/getRoleDeltaTokens';
import { getRepoAmbientRoleFoci } from '@src/domain.operations/roles/focus/ambient/getRepoAmbientRoleFoci';
import { asRoleDeltasUnfocused } from '@src/domain.operations/roles/focus/asRoleDeltasUnfocused';
import { parseRoleSpecifier } from '@src/domain.operations/roles/parseRoleSpecifier';

/**
 * .what = the specifiers that name a package role, apart from those that name a `.this` role
 * .why = a `.this` role is no package link: the repo actor record holds it, so a link call
 *        would fail to find it. a `.this` specifier is `.this/<slug>`, or an unqualified slug
 *        that a `.this` dir holds
 * .note = a slug that both a `.this` dir and a package hold goes to the record alone; the
 *         record then links the package role of that slug, since it names an installed role
 */
const asPackageSpecifiers = (input: {
  specifiers: RoleSpecifier[];
  slugsThis: string[];
}): RoleSpecifier[] =>
  input.specifiers.filter((specifier) => {
    const { repo, role } = parseRoleSpecifier({ specifier });
    if (repo === '.this') return false;
    return repo !== null || !input.slugsThis.includes(role);
  });

/**
 * .what = refuse a `-any` before any link moves
 * .why = `any` is the one `.this` role every actor boots; the record converge refuses its
 *        removal too, but only after the package links of the same init already moved
 */
const assertAnyIsKept = (input: { deltas: RoleDelta[] | null }): void => {
  if (input.deltas === null) return;
  const isAnyRemoved = getRoleDeltasOfKind({
    deltas: input.deltas,
    kind: 'subtraction',
  }).some((specifier) =>
    isRoleAlwaysAmbient({ slug: parseRoleSpecifier({ specifier }).role }),
  );
  if (isAnyRemoved)
    throw new ConstraintError(
      'role any cannot be removed from the ambient set',
      {
        hint: REPO_ACTOR_ANY_KEPT_HINT,
      },
    );
};

/**
 * .what = link the package roles this init's `--roles` names, before the record converges
 * .why = the extant link paths validate each package role (unknown → fail fast, ambiguous →
 *        refuse) and print the link trees; the record then makes the full link set match it
 * .note = takes the deltas unfocused: a link is a whole role dir
 * .note = returns whether an absolute link accumulated errors (a broken package)
 */
const setPackageRolesForDeltas = async (
  input: { deltas: RoleDelta[] | null; slugsThis: string[] },
  context: ContextCli,
): Promise<{ hasErrors: boolean }> => {
  if (input.deltas === null) return { hasErrors: false };
  const deltas = input.deltas;
  const mode = getRoleDeltaMode({ deltas });

  // absolute: link each package role named; the record unlinks the rest
  if (mode === 'absolute') {
    const specifiers = asPackageSpecifiers({
      specifiers: getRoleDeltasOfKind({ deltas, kind: 'absolute' }),
      slugsThis: input.slugsThis,
    });
    if (specifiers.length === 0) return { hasErrors: false };
    const result = await initRolesFromPackages({ specifiers }, context);
    return { hasErrors: result.errors.length > 0 };
  }

  // incremental: adjust the package links relative to the current set (fail-fast)
  await setIncrementalRoles(
    {
      additions: asPackageSpecifiers({
        specifiers: getRoleDeltasOfKind({ deltas, kind: 'addition' }),
        slugsThis: input.slugsThis,
      }),
      subtractions: getRoleDeltasOfKind({ deltas, kind: 'subtraction' }),
    },
    context,
  );
  return { hasErrors: false };
};

/**
 * .what = print the keyrack manifest tree an init wrote or found
 */
const printKeyrackInitTree = (
  input: Awaited<ReturnType<typeof initKeyrackRepoManifest>>,
  context: ContextCli,
): void => {
  // output tree (use relative path for display)
  const manifestRelative = input.manifestPath.startsWith(context.gitroot)
    ? input.manifestPath.slice(context.gitroot.length + 1)
    : input.manifestPath;
  console.log('🔑 keyrack init');
  console.log(`   ├─ org = ${input.org}`);
  if (input.extends.length > 0) {
    console.log('   ├─ extends');
    input.extends.forEach((path, i) => {
      const prefix = i === input.extends.length - 1 ? '   │  └─' : '   │  ├─';
      console.log(`${prefix} ${path}`);
    });
  }
  const effectMessage =
    input.effect === 'created'
      ? `created ${manifestRelative}`
      : input.effect === 'updated'
        ? `updated ${manifestRelative}`
        : `found ${manifestRelative} (no changes)`;
  console.log(`   └─ ${effectMessage}`);
  console.log('');
};

/**
 * .what = extend the keyrack manifest from the roles the record names
 * .why = a bare init syncs keys (F10), so a role that declares keys never boots without them
 * .note = a record whose roles declare no keyrack writes naught, so a repo with no keyed role
 *         never needs an org to init; `--keys` asks for the write regardless
 */
const setKeyrackForRecord = async (
  input: { roles: string[]; isAsked: boolean },
  context: ContextCli,
): Promise<void> => {
  const keyracks = await discoverRoleKeyracks({ roles: input.roles }, context);
  if (keyracks.length === 0 && !input.isAsked) return;

  // an unasked sync with no detectable org names the fix; `--keys` still refuses loud
  const orgDetected = await getOrgFromPackageJson({}, context);
  if (!orgDetected && !input.isAsked) {
    console.log('🔑 keyrack init');
    console.log('   ├─ skipped, no org detectable from package.json');
    console.log('   └─ to declare one, run');
    console.log('      └─ npx rhachet keyrack init --for repo --org <org>');
    console.log('');
    return;
  }

  const result = await initKeyrackRepoManifest({ roles: input.roles }, context);
  printKeyrackInitTree(result, context);
};

/**
 * .what = the role deltas `--roles` names, or null when it names none
 */
const getRoleDeltasOrNull = (input: {
  tokens: string[] | undefined;
}): RoleDelta[] | null => {
  if (!input.tokens || input.tokens.length === 0) return null;
  return getRoleDeltas({ tokens: input.tokens });
};

/**
 * .what = whether the record names `.this` roles alone, so no package role is linked
 */
const isRecordBareOfPackages = (input: {
  roles: string[];
  slugsThis: string[];
}): boolean => input.roles.every((slug) => input.slugsThis.includes(slug));

/**
 * .what = whether the caller asked for a step by flag: `--hooks`, `--keys`, `--prep` or `--config`
 * .why = an asked step was the work, so its caller is never shown the how-to-add-a-role hint
 */
const isStepAskedByFlag = (input: {
  options: {
    hooks?: boolean | string[];
    keys?: boolean;
    prep?: boolean;
    config?: boolean;
  };
}): boolean =>
  input.options.hooks !== undefined ||
  input.options.keys === true ||
  input.options.prep === true ||
  input.options.config === true;

/**
 * .what = adds the "init" command to the CLI
 * .why = converges the repo on its declared roles: the roles it names are linked and boot, and
 *        their hooks and keys are synced. a bare `rhx init` is the install-time converge
 *        (`prepare:rhachet` runs it); `--roles` / `±role` edit the repo actor record first
 *
 * .note = a repo that declares `.agent/actors.yml` takes its roles from the manifest; every
 *         other repo takes them from the repo actor record (`actor.json`), which only init writes
 */
export const invokeInit = ({ program }: { program: Command }): void => {
  program
    .command('init')
    .description(
      'converge the repo on its actor record: link, boot, hook and key its roles',
    )
    .option(
      '--roles <roles...>',
      'role specifiers: bare names replace the set (mechanic behaver), or +role to add / -role to remove incrementally (shorthand: rhx init +role); +role is how a .this role other than any becomes ambient; role::<subject> boots one subject of the role, with all its hooks (mechanic::flow); list subjects via npx rhachet roles cost --all. refused beside .agent/actors.yml, which declares the roles instead',
    )
    .option(
      '--hooks [brains...]',
      'which brains to sync hooks for (hooks always sync; auto-detect brains if no args)',
    )
    .option(
      '--config',
      'generate rhachet.use.ts config; the init still converges the record, links, boots and hooks',
    )
    .option(
      '--prep',
      'write `rhachet init` into the package.json prepare entries',
    )
    .option(
      '--mode <mode>',
      'findsert preserves prior, upsert overwrites',
      'findsert',
    )
    .option(
      '--keys',
      'write the keyrack manifest even when no role declares keys',
    )
    .action(
      async (options: {
        roles?: string[];
        hooks?: boolean | string[];
        config?: boolean;
        prep?: boolean;
        mode: 'findsert' | 'upsert';
        keys?: boolean;
      }) => {
        // build context for operations
        const context = await genContextCli({ cwd: process.cwd() });

        // flatten via the shared `--roles` tokenizer: decodes the argv sentinel
        // and accepts both the space form (`+a -b`) and comma form (`+a,-b`)
        const rolesDecoded = options.roles
          ? getRoleDeltaTokens({ raw: options.roles })
          : undefined;

        // read `.agent/actors.yml`, if the repo declares one; absent → the repo actor record
        const { getActorsManifest } = await import(
          '@src/domain.operations/actor/manifest/getActorsManifest'
        );
        const actorsManifest = getActorsManifest({ repoPath: context.gitroot });

        // refuse: `--roles` beside a manifest is two sources of truth
        if (actorsManifest && rolesDecoded && rolesDecoded.length > 0)
          throw new ConstraintError(
            '--roles is refused beside .agent/actors.yml',
            {
              roles: rolesDecoded,
              hint: 'drop `--roles …` from `prepare:rhachet` in package.json (keep `--hooks`), and declare the roles in .agent/actors.yml. to keep a --roles list instead, remove .agent/actors.yml',
            },
          );

        // refuse: `--prep` writes the replay, and a manifest is already the replay
        if (actorsManifest && options.prep)
          throw new ConstraintError(
            '--prep is refused beside .agent/actors.yml',
            {
              prep: options.prep,
              hint: 'the manifest is the replay: set `prepare:rhachet` to `rhachet init --hooks` (no --roles, no --prep), and declare the roles in .agent/actors.yml',
            },
          );

        // parse the deltas once (absolute vs incremental) when roles are present
        const deltas = getRoleDeltasOrNull({ tokens: rolesDecoded });
        assertAnyIsKept({ deltas });

        // a link, a keyrack and the record read the role alone; a focus rides only in the
        //   foci record beside the repo actor
        const deltasUnfocused =
          deltas === null ? null : asRoleDeltasUnfocused({ deltas });

        // the roles linked before this init, so its receipt names a focus change only on a
        //   role the repo already held
        const rolesLinkedBefore =
          deltas === null
            ? []
            : asRoleSlugsOfRefs({ refs: getAllLinkedRoleRefs({}, context) });

        // an unreadable foci record halts here, before the first link this init writes
        if (deltas !== null)
          getRepoAmbientRoleFoci({ repoPath: context.gitroot });

        // a focus its role does not declare halts here, before the first write of this init
        if (deltas !== null)
          await assertInitRoleFociDeclared({ deltas }, context);

        // manifest => plan the link of every declared actor's roles. the plan only reads, and
        //   runs before the first write, so a manifest that cannot expand halts on a clean tree
        const manifestLinkPlan = actorsManifest
          ? await (
              await import(
                '@src/domain.operations/actor/manifest/getActorsManifestLinkPlan'
              )
            ).getActorsManifestLinkPlan({ manifest: actorsManifest }, context)
          : null;

        // put the repo actor's brain dir in the split layout BEFORE the role inits, so an
        //   init that writes through `<repo>/.claude` meets the layout it lives in
        //   (inventory.of=requirements.case=8). a bare init links roles too, so every form
        const layoutBeforeInits = await setRepoActorBrainDirLayoutBeforeInits({
          repoPath: context.gitroot,
        });

        // link the roles, converge them to their source, and sync the keys they declare
        const slugsThis = getAllRepoThisRoleSlugs({}, context);
        const converged = await (async (): Promise<{
          hasErrors: boolean;
          recordRoles: string[] | null;
        }> => {
          // manifest: link the declared union, then converge the links to the declaration
          if (actorsManifest && manifestLinkPlan) {
            const linked = await initRolesFromPackages(
              { specifiers: manifestLinkPlan.roleSpecifiers },
              context,
            );
            const { reportLines } = await (
              await import(
                '@src/domain.operations/actor/manifest/setActorsManifestConverged'
              )
            ).setActorsManifestConverged(
              {
                manifest: actorsManifest,
                declared: manifestLinkPlan.declared,
                warnings: manifestLinkPlan.warnings,
              },
              context,
            );
            // the tree closes on its own blank line, as every block of init does
            reportLines.forEach((line) => console.log(line));
            console.log('');

            // flag: --keys => the declared union's keys
            if (options.keys) {
              const { asRoleSlugsOfSpecifiers } = await import(
                '@src/domain.operations/actor/manifest/asRoleSlugsOfSpecifiers'
              );
              const roles = asRoleSlugsOfSpecifiers({
                specifiers: manifestLinkPlan.roleSpecifiers,
              });
              if (roles.length > 0)
                printKeyrackInitTree(
                  await initKeyrackRepoManifest({ roles }, context),
                  context,
                );
            }
            return { hasErrors: linked.errors.length > 0, recordRoles: null };
          }

          // record: a lens typo halts with its did-you-mean, before any link moves
          if (deltasUnfocused !== null)
            await assertInitAdditionsNotLensTypos(
              {
                additions: getRoleDeltasOfKind({
                  deltas: deltasUnfocused,
                  kind: 'addition',
                }),
                slugsThis,
              },
              context,
            );

          // record: link the package roles `--roles` names (validated, with their link trees)
          const linksForDeltas = await setPackageRolesForDeltas(
            { deltas: deltasUnfocused, slugsThis },
            context,
          );

          // converge the record, then make the package links match it
          const record = await setRepoActorRecordForInit(
            { deltas: deltasUnfocused },
            context,
          );
          if (record.lines) console.log([...record.lines, ''].join('\n'));

          // the record is the one list of roles, so `prepare:rhachet` carries none (S7)
          if (options.prep) await persistPrepareEntries({}, context);
          if (!options.prep) await setPrepareRhachetBare({}, context);

          // sync keys, always (F10), from the roles the record names
          await setKeyrackForRecord(
            { roles: record.roles, isAsked: options.keys === true },
            context,
          );
          return {
            hasErrors: linksForDeltas.hasErrors || record.hasPackageErrors,
            recordRoles: record.roles,
          };
        })();

        // record the foci beside the repo actor, and name each focus change
        //   .note = stdout, as every init receipt is; enroll writes its receipts to stderr,
        //   since its stdout belongs to the brain-cli it hands the terminal to
        if (deltas !== null) {
          const { lines } = await setInitRoleFoci(
            { deltas, rolesLinkedBefore },
            context,
          );
          lines.forEach((line) => console.log(line));
        }

        // re-render every brain dir boot, after the links land. it precedes the hook sync,
        //   so a repo never drops its boot hooks before boot.md exists
        const { syncAndReportBrainDirBoots } = await import(
          '../../domain.operations/init/boots/syncAndReportBrainDirBoots'
        );
        const boots = await syncAndReportBrainDirBoots(
          {
            repoPath: context.gitroot,
            env: process.env,
            symlinkPrior: layoutBeforeInits?.symlink ?? null,
          },
          context,
        );

        // sync hooks, always (F10), once the default boot.md rendered;
        //   `--hooks <brains...>` narrows the brains
        const hooksHaveErrors = await (async (): Promise<boolean> => {
          if (!boots.repoActorRendered) return false;
          const brains =
            Array.isArray(options.hooks) && options.hooks.length > 0
              ? options.hooks
              : undefined;
          const hookResult = await syncHooksForLinkedRoles({ brains }, context);
          return hookResult.errors.length > 0;
        })();

        // flag: --config => generate rhachet.use.ts
        if (options.config) {
          await generateRhachetUseTs({ mode: options.mode }, context);
        }

        // a bare init, no flag asked, in a repo with no package role → show how to add one;
        //   an asked `--hooks`, `--keys`, `--prep` or `--config` was the work, never a lost caller
        const isRecordBare =
          converged.recordRoles !== null &&
          isRecordBareOfPackages({ roles: converged.recordRoles, slugsThis });
        const isFlagAsked = isStepAskedByFlag({ options });
        if (deltas === null && isRecordBare && !isFlagAsked)
          await showInitUsageInstructions(context);

        // exit with failure if any init step accumulated errors
        const hasErrors = [converged.hasErrors, hooksHaveErrors].includes(true);
        if (hasErrors) process.exit(1);

        // exit by the brain dir sync's own rule: 2 for a human fix, 1 for a malfunction
        if (boots.exitCode !== 0) process.exit(boots.exitCode);

        // no manifest + --roles => one hint that names the manifest, LAST, once every block of
        //   the init has reported and only on a run that succeeded (case=5)
        //   .note = last, so the advisory never splits the report of what the init did
        //   .note = plain text, no ansi: the same bytes reach a pipe, a pty, and every snapshot
        //   .note = the `💡 tip` emoji-header treestruct, the repo's standard for an advisory
        //     (asCloneListView); the link is a url, since a consumer repo holds no rhachet briefs
        if (!actorsManifest && deltas !== null)
          console.log(
            [
              '💡 tip',
              '   ├─ declare these roles in .agent/actors.yml, and `rhx init` reads them',
              '   └─ see https://github.com/ehmpathy/rhachet/blob/main/.agent/repo=.this/role=user/briefs/actors/howto.author-actors-yml.md',
              '',
            ].join('\n'),
          );
      },
    );
};
