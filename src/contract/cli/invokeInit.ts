import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { ContextCli, genContextCli } from '@src/domain.objects/ContextCli';
import type { RoleDelta } from '@src/domain.objects/RoleDelta';
import { asRoleSlugsOfRefs } from '@src/domain.operations/init/boots/asRoleSlugsOfRefs';
import { setRepoActorBrainDirLayoutBeforeInits } from '@src/domain.operations/init/boots/setRepoActorBrainDirLayout';
import { generateRhachetUseTs } from '@src/domain.operations/init/config/generateRhachetUseTs';
import { execInitStep } from '@src/domain.operations/init/execInitStep';
import type { InitStepFault } from '@src/domain.operations/init/InitStepFault';
import { persistPrepareEntries } from '@src/domain.operations/init/prep/persistPrepareEntries';
import { setPrepareRhachetRolesDelta } from '@src/domain.operations/init/prep/setPrepareRhachetRolesDelta';
import { assertInitRoleFociDeclared } from '@src/domain.operations/init/roles/assertInitRoleFociDeclared';
import { getRoleSlugsForFlags } from '@src/domain.operations/init/roles/getRoleSlugsForFlags';
import { setIncrementalRoles } from '@src/domain.operations/init/roles/incremental/setIncrementalRoles';
import { initRolesFromPackages } from '@src/domain.operations/init/roles/link/initRolesFromPackages';
import { setInitRoleFoci } from '@src/domain.operations/init/roles/setInitRoleFoci';
import { showInitUsageInstructions } from '@src/domain.operations/init/usage/showInitUsageInstructions';
import { getAllLinkedRoleRefs } from '@src/domain.operations/role/getAllLinkedRoleRefs';
import { getRoleDeltaMode } from '@src/domain.operations/roles/deltas/getRoleDeltaMode';
import { getRoleDeltas } from '@src/domain.operations/roles/deltas/getRoleDeltas';
import { getRoleDeltasOfKind } from '@src/domain.operations/roles/deltas/getRoleDeltasOfKind';
import { getRoleDeltaTokens } from '@src/domain.operations/roles/deltas/getRoleDeltaTokens';
import { getRepoAmbientRoleFoci } from '@src/domain.operations/roles/focus/ambient/getRepoAmbientRoleFoci';
import { asRoleDeltasUnfocused } from '@src/domain.operations/roles/focus/asRoleDeltasUnfocused';

import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = apply an incremental role delta to the `prepare:rhachet` replay; null when the
 *   roles are absent or absolute (an absolute set is persisted by `--prep` itself)
 * .why = removals apply always, so the next install never re-links a removed role
 *   (critical: inventory.of=requirements.case=1); additions only under `--prep`, which
 *   asks to persist them
 */
const setPrepareRhachetOfIncrementalOrNull = async (
  input: { deltas: RoleDelta[] | null; prep: boolean },
  context: ContextCli,
): Promise<Awaited<ReturnType<typeof setPrepareRhachetRolesDelta>> | null> => {
  if (input.deltas === null) return null;
  const mode = getRoleDeltaMode({ deltas: input.deltas });
  if (mode !== 'incremental') return null;
  const additions = input.prep
    ? getRoleDeltasOfKind({ deltas: input.deltas, kind: 'addition' })
    : [];
  const removals = getRoleDeltasOfKind({
    deltas: input.deltas,
    kind: 'subtraction',
  });
  return await setPrepareRhachetRolesDelta({ additions, removals }, context);
};

/**
 * .what = extend the repo's keyrack manifest with those of its roles, and say what came of it
 */
const initAndReportKeyrackOfRepo = async (
  input: { roles: string[] },
  context: ContextCli,
): Promise<void> => {
  const { initKeyrackRepoManifest } = await import(
    '@src/domain.operations/keyrack/initKeyrackRepoManifest'
  );
  const result = await initKeyrackRepoManifest(input, context);

  // output tree (use relative path for display)
  const manifestRelative = result.manifestPath.startsWith(context.gitroot)
    ? result.manifestPath.slice(context.gitroot.length + 1)
    : result.manifestPath;

  console.log('🔑 keyrack init');
  console.log(`   ├─ org = ${result.org}`);
  if (result.extends.length > 0) {
    console.log('   ├─ extends');
    result.extends.forEach((path, i) => {
      const prefix = i === result.extends.length - 1 ? '   │  └─' : '   │  ├─';
      console.log(`${prefix} ${path}`);
    });
  }
  const effectMessage =
    result.effect === 'created'
      ? `created ${manifestRelative}`
      : result.effect === 'updated'
        ? `updated ${manifestRelative}`
        : `found ${manifestRelative} (no changes)`;
  console.log(`   └─ ${effectMessage}`);
  console.log('');
};

/**
 * .what = adds the "init" command to the CLI
 * .why = enables initialization of roles from packages or config generation
 */
export const invokeInit = ({ program }: { program: Command }): void => {
  program
    .command('init')
    .description('initialize roles from packages or generate rhachet.use.ts')
    .option(
      '--roles <roles...>',
      'role specifiers: bare names replace the set (mechanic behaver), or +role to add / -role to remove incrementally; role::<subject> boots one subject of the role, with all its hooks (mechanic::flow); list subjects via npx rhachet roles cost --all. refused beside .agent/actors.yml, which declares the roles instead',
    )
    .option(
      '--hooks [brains...]',
      'which brains to install hooks for; no longer needed without a name, since every init installs them',
    )
    .option('--config', 'generate rhachet.use.ts config (legacy behavior)')
    .option('--prep', 'persist init command to package.json prepare entries')
    .option(
      '--mode <mode>',
      'findsert preserves prior, upsert overwrites',
      'findsert',
    )
    .option('--keys', 'initialize keyrack manifest (requires --roles)')
    .option(
      '--mechs <kinds>',
      'which kinds of mech this init is for: hooks, crons, socks. -crons leaves crons out till an init names them again',
    )
    .action(
      async (options: {
        roles?: string[];
        hooks?: boolean | string[];
        config?: boolean;
        prep?: boolean;
        mode: 'findsert' | 'upsert';
        keys?: boolean;
        mechs?: string;
      }) => {
        // the words of this run, for the echo that ends each step that broke
        const args = process.argv.slice(2);

        // from the root of the repo, whichever dir of it this was run in: `.agent` is there
        const { gitroot } = await genContextCli({ cwd: process.cwd() });
        const context = new ContextCli({ cwd: gitroot, gitroot });

        // a kind that `--mechs` misspells halts here, before the first write
        const { asMechKindsOfFlag } = await import(
          '@src/domain.operations/mech/sync/asMechKindsOfFlag'
        );
        const { daoMechKindsLeftOut } = await import(
          '@src/access/daos/daoMechKindsLeftOut'
        );
        const mechKinds = asMechKindsOfFlag({
          flag: options.mechs ?? null,
          leftOut: daoMechKindsLeftOut.get({ tree: context.gitroot }),
        });

        // flatten via the shared `--roles` tokenizer: decodes the argv sentinel
        // and accepts both the space form (`+a -b`) and comma form (`+a,-b`)
        const rolesDecoded = options.roles
          ? getRoleDeltaTokens({ raw: options.roles })
          : undefined;

        // read `.agent/actors.yml`, if the repo declares one; absent → today's behavior (case=5)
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
              hint: 'drop `--roles …` from `prepare:rhachet` in package.json, and declare the roles in .agent/actors.yml. to keep a --roles list instead, remove .agent/actors.yml',
            },
          );

        // refuse: `--prep` writes a `--roles` replay, and a manifest is already the replay
        if (actorsManifest && options.prep)
          throw new ConstraintError(
            '--prep is refused beside .agent/actors.yml',
            {
              prep: options.prep,
              hint: 'the manifest is the replay: set `prepare:rhachet` to `rhachet init` (no --roles, no --prep), and declare the roles in .agent/actors.yml',
            },
          );

        // validate: --prep requires --roles
        if (options.prep && (!rolesDecoded || rolesDecoded.length === 0)) {
          throw new ConstraintError('--prep requires --roles', {
            prep: options.prep,
            roles: rolesDecoded,
          });
        }

        // validate: --keys requires --roles, or a manifest to name them
        if (
          options.keys &&
          !actorsManifest &&
          (!rolesDecoded || rolesDecoded.length === 0)
        ) {
          throw new ConstraintError(
            '--keys requires --roles to specify which role keyracks to extend',
            {
              example: 'npx rhachet init --keys --roles mechanic dispatcher',
            },
          );
        }

        // parse the deltas once (absolute vs incremental) when roles are present.
        // the slugs below carry no sigil (`+architect` / `-reviewer`), and they DO carry the
        //   focus: `--prep` writes them into the replay, so a fresh install keeps it.
        //   🔴 never swap them for the unfocused slugs — the replay would boot the whole role
        const deltas =
          rolesDecoded && rolesDecoded.length > 0
            ? getRoleDeltas({ tokens: rolesDecoded })
            : null;
        const roleSlugsForFlags = getRoleSlugsForFlags({ deltas });

        // a link and a keyrack read the role alone (`--keys` takes these); a focus rides only
        //   in the ambient record and the `prepare:rhachet` replay
        const deltasUnfocused =
          deltas === null ? null : asRoleDeltasUnfocused({ deltas });
        const roleSlugsUnfocused = getRoleSlugsForFlags({
          deltas: deltasUnfocused,
        });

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

        // every init => the links of the roles here, in step with the packages installed now, ahead of all
        //   that reads them (F252)
        //   .note = `--config` alone is for one file, and links naught
        const isForConfigAlone =
          options.config === true &&
          deltas === null &&
          options.hooks === undefined &&
          !options.keys &&
          !options.mechs;
        const faultsOfLinks = isForConfigAlone
          ? []
          : await execInitStep({
              step: 'the links of the roles here',
              args,
              run: async () =>
                (
                  await import(
                    '@src/domain.operations/init/roles/link/syncAndReportLinkedRolesAnew'
                  )
                ).syncAndReportLinkedRolesAnew({}, context),
            });

        // flag: --roles => put the repo actor's brain dir in the split layout BEFORE the role
        //   inits, so an init that writes through `<repo>/.claude` meets the layout it lives in
        //   (inventory.of=requirements.case=8). bare `rhx init` and `--hooks` run no inits
        //   .note = the step names what it changed at once, so an abort later never hides a loss
        if (deltas !== null || actorsManifest)
          await setRepoActorBrainDirLayoutBeforeInits({
            repoPath: context.gitroot,
          });

        // flag: --roles => init roles from packages (absolute or incremental).
        //   .note = a package that won't load is named there, and the roles of the rest go on. it fails no init:
        //     the clone that could mend it is enrolled by one (`rule.forbid.blocks-on-enrollment`)
        await (async (): Promise<void> => {
          // manifest: link the declared union; extant links stay (F4)
          if (manifestLinkPlan) {
            await initRolesFromPackages(
              { specifiers: manifestLinkPlan.roleSpecifiers },
              context,
            );
            return;
          }
          if (!deltasUnfocused) return;

          const mode = getRoleDeltaMode({ deltas: deltasUnfocused });

          // absolute: replace the whole set (legacy behavior)
          if (mode === 'absolute')
            await initRolesFromPackages(
              {
                specifiers: getRoleDeltasOfKind({
                  deltas: deltasUnfocused,
                  kind: 'absolute',
                }),
              },
              context,
            );

          // incremental: adjust the set relative to the current set
          // (fail-fast: setIncrementalRoles throws on error, caught by invoke.ts)
          if (mode === 'incremental')
            await setIncrementalRoles(
              {
                additions: getRoleDeltasOfKind({
                  deltas: deltasUnfocused,
                  kind: 'addition',
                }),
                subtractions: getRoleDeltasOfKind({
                  deltas: deltasUnfocused,
                  kind: 'subtraction',
                }),
              },
              context,
            );
        })();

        // manifest => converge the links to the declaration, after the link pass, and name
        //   each change made, so a clean init prints `in sync` (F6)
        if (actorsManifest && manifestLinkPlan) {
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
        }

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

        // an incremental delta reaches the `prepare:rhachet` replay, so the next install
        // never re-links a removed role (critical: inventory.of=requirements.case=1)
        const prepareDelta = await setPrepareRhachetOfIncrementalOrNull(
          { deltas, prep: options.prep === true },
          context,
        );

        // flag: --keys => init keyrack manifest (after roles); plain slugs only.
        //   under a manifest, the slugs are the declared union's
        const roleSlugsForKeys = manifestLinkPlan
          ? (
              await import(
                '@src/domain.operations/actor/manifest/asRoleSlugsOfSpecifiers'
              )
            ).asRoleSlugsOfSpecifiers({
              specifiers: manifestLinkPlan.roleSpecifiers,
            })
          : roleSlugsUnfocused;
        //   .note = a repo with no org, say, has no keyrack yet, and gets its boots and hooks all the same
        const faultsOfKeys =
          options.keys && roleSlugsForKeys.length > 0
            ? await execInitStep({
                step: 'the keyrack manifest',
                args,
                run: async () =>
                  initAndReportKeyrackOfRepo(
                    { roles: roleSlugsForKeys },
                    context,
                  ),
              })
            : [];

        // every init of a repo with a role => re-render every brain dir boot, after the links land.
        // it precedes the hook sync, so a repo never drops its boot hooks before boot.md exists.
        //   the render graph loads here, at call time: `init --help` never reaches it
        //   (rule.require.thinnest-import-path)
        //   .note = a `repo=.this` role counts with no `boot.yml` too: it may have skills and a `mech.yml`
        const { getAllRoleRefsWithDir } = await import(
          '@src/domain.operations/mech/manifest/getAllRoleRefsWithDir'
        );
        const isRoleHere =
          !isForConfigAlone &&
          getAllRoleRefsWithDir({ gitroot: context.gitroot }).length > 0;
        const isBootOwed =
          isRoleHere ||
          deltas !== null ||
          actorsManifest !== null ||
          options.hooks !== undefined;
        //   .note = deliberate mutation: a step may break in part, told by itself already, and the stop tells of it too
        const faultsInPart: InitStepFault[] = [];
        //   .note = a brain-cli below the floor is told as one more fault, exit 0: no boot is written for it, the
        //     next stop says so too, and an enroll refuses to start it. an init that failed would fail the install
        const faultsOfBoots = isBootOwed
          ? await execInitStep({
              step: 'the boots',
              args,
              run: async () => {
                const { broke } = await (
                  await import(
                    '@src/domain.operations/init/boots/syncAndReportBrainDirBoots'
                  )
                ).syncAndReportBrainDirBoots(
                  {
                    repoPath: context.gitroot,
                    env: process.env,
                  },
                  context,
                );
                faultsInPart.push(...broke);
              },
            })
          : [];

        // and the same => apply hooks, for the brains `--hooks` names, or for each one found
        const brains =
          Array.isArray(options.hooks) && options.hooks.length > 0
            ? options.hooks
            : undefined;
        const faultsOfHooks =
          isRoleHere || options.hooks !== undefined
            ? await execInitStep({
                step: 'the hooks',
                args,
                run: async () => {
                  const { errors, broke } = await (
                    await import(
                      '@src/domain.operations/init/hooks/syncHooksForLinkedRoles'
                    )
                  ).syncHooksForLinkedRoles({ brains }, context);
                  faultsInPart.push(...broke);

                  // its last line is the header of its faults, where it has any; part it from what comes next
                  if (errors.length > 0) console.log('');
                },
              })
            : [];
        if (options.hooks !== undefined && !brains) {
          console.log(
            '🪝 `--hooks` is no longer needed, since every init installs them',
          );
          console.log('');
        }

        // flag: --prep => persist to package.json; unsigiled slugs, focus kept.
        // an incremental delta already applied itself to an extant entry above; a full
        // write here would replace the extant roles with the additions alone
        const isPrepareDeltaApplied =
          prepareDelta !== null && prepareDelta.effect !== 'ABSENT';
        if (
          options.prep &&
          roleSlugsForFlags.length > 0 &&
          !isPrepareDeltaApplied
        ) {
          await persistPrepareEntries({ roles: roleSlugsForFlags }, context);
        }

        // flag: --config => generate rhachet.use.ts
        if (options.config) {
          await generateRhachetUseTs({ mode: options.mode }, context);
        }

        // every init => the budgets, crons, socks, and keepers of the roles here, as they are declared
        //   .note = a dir with no `.agent` has no role
        if (!isForConfigAlone && existsSync(join(context.gitroot, '.agent'))) {
          const { syncAndReportRoleMechs } = await import(
            '@src/domain.operations/mech/sync/syncAndReportRoleMechs'
          );
          await syncAndReportRoleMechs(
            {
              kinds: mechKinds,
              faultsPrior: [
                ...faultsOfLinks,
                ...faultsOfKeys,
                ...faultsOfBoots,
                ...faultsOfHooks,
                ...faultsInPart,
              ],
              args,
            },
            context,
          );
        }

        // no manifest + --roles => one hint that names the manifest, LAST, once every block of
        //   the init has reported (case=5)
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

        // no flags, and no role to install aught of => show usage instructions
        const hasAnyFlag =
          rolesDecoded ||
          actorsManifest ||
          options.keys ||
          options.hooks !== undefined ||
          options.prep ||
          options.config ||
          options.mechs;
        if (!hasAnyFlag && !isRoleHere) {
          await showInitUsageInstructions(context);
        }
      },
    );
};
