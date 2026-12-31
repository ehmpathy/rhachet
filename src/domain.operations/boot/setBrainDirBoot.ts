import { MalfunctionError } from 'helpful-errors';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRefAtFocus } from '@src/domain.objects/RoleLinkRefAtFocus';
import { getActorOndiskDirOfBrainDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDirOfBrainDir';
import { asRoleModsSkippedBlockLines } from '@src/domain.operations/mods/asRoleModsSkippedBlockLines';
import { getAllRoleModFaultsUncarried } from '@src/domain.operations/mods/getAllRoleModFaultsUncarried';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { asTextOfLines } from '@src/utils/asTextOfLines';

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asBootCorpusWithCacheBoundary } from './asBootCorpusWithCacheBoundary';
import { asRoleRefsInCacheOrder } from './asRoleRefsInCacheOrder';
import { asRolesSkippedBlockLines } from './asRolesSkippedBlockLines';
import { assertBootMdDelivered } from './assertBootMdDelivered';
import { assertRoleBootsFreeOfCacheBoundary } from './assertRoleBootsFreeOfCacheBoundary';
import type {
  BrainDirBootRender,
  BrainDirBootScope,
  RoleBootSkipped,
} from './BrainDirBootRender';
import { BRAIN_DIR_BOOT_FILENAMES } from './constants';
import { getOneRoleBootContent } from './getOneRoleBootContent';
import { setBrainDirPointerFiles } from './setBrainDirPointerFiles';

/**
 * .what = render roles into one brain dir's `boot.md`, then its pointer files, then re-write the
 *         drift of every clone of its actor that holds a clone boot
 * .why = a clone boots from its brain dir; the corpus is written at render time, never
 *        per session, so every clone of one brain dir reads the same bytes
 *
 * .note = the drift write reaches past the brain dir, into each clone's `clones/serial=<serial>/boot/` dir
 *         (`setActorBootDrifts`): a live clone of the actor takes the new boot at its next
 *         compaction. the outcome rides back as `drift`, null for a brain dir with no actor
 *
 * .note = roles render from `repoPath`'s `.agent/` after the one rhachet intro brief
 *         (`getOneRhachetBootIntro`): the published roles first, then the boundary line,
 *         then the `repo=.this` roles (`asRoleRefsInCacheOrder`), each group in enrollment
 *         order — so a local edit re-writes only the cached tail
 * .note = a focused role renders its subjects alone; a whole one (`subjects: null`) renders
 *         every subject, as it always has
 * .note = a mod fault no role carries closes the corpus as one `<mods.skipped>` block, after
 *         the local tail, so it rewrites only the part a local edit already rewrites
 * .note = a role whose render throws is left out, and named: in `skipped` for whoever asked, and in a
 *         `<roles.skipped>` block for the clone. where each one throws, the boot is the intro and that block
 * .note = every caller injects the context of the repo it renders, so a forgotten one fails at
 *         compile time rather than reads a repo it was never handed
 */
export const setBrainDirBoot = async (
  input: {
    brainDir: string;
    roles: RoleLinkRefAtFocus[];
    repoPath: string;
    scope: BrainDirBootScope;
  },
  context: ContextCli,
): Promise<BrainDirBootRender> => {
  // render each role: the published roles, then the repo=.this roles, each in the one
  //   enrollment order; Promise.all keeps that order
  const { published, local } = asRoleRefsInCacheOrder({ refs: input.roles });
  const renderEach = (refs: RoleLinkRefAtFocus[]) =>
    Promise.all(
      Array.from(refs, (ref) =>
        getOneRoleBootOrSkipped({ ref, repoPath: input.repoPath }),
      ),
    );
  const [rendersPublished, rendersLocal] = await Promise.all([
    renderEach(published),
    renderEach(local),
  ]);
  const skipped = [...rendersPublished, ...rendersLocal].flatMap((one) =>
    'error' in one ? [one] : [],
  );

  // join the corpus around the boundary line, before any write
  const corpusOfRoles = asBootCorpusWithCacheBoundary({
    published: rendersPublished.flatMap((one) => ('error' in one ? [] : [one])),
    local: rendersLocal.flatMap((one) => ('error' in one ? [] : [one])),
  });

  // a mod fault no role carries is named once, after the last role, so the cached prefix holds
  //   whether a fault appears or is cured
  const linesModsSkipped = asRoleModsSkippedBlockLines({
    faults: getAllRoleModFaultsUncarried({}, context),
  });
  const linesOfTail = [
    ...linesModsSkipped,
    ...asRolesSkippedBlockLines({ skipped }),
  ];
  const corpus = {
    ...corpusOfRoles,
    body: `${corpusOfRoles.body}${asTextOfLines({ lines: linesOfTail })}`,
  };

  // write boot.md whole, then the pointer files; an fs fault names the brain dir
  const bootMdPath = join(input.brainDir, BRAIN_DIR_BOOT_FILENAMES.bootMd);
  // read BEFORE the write, so the report can say `created` rather than `upgraded`.
  //   after `setFileAtomic` the two cases are indistinguishable
  const bootMdCreated = !existsSync(bootMdPath);
  // read BEFORE the write, so the report can tell a changed corpus from an identical re-render
  const bootMdBefore = bootMdCreated ? null : readFileSync(bootMdPath, 'utf8');
  const bootMdChanged = bootMdBefore !== corpus.body;
  try {
    mkdirSync(input.brainDir, { recursive: true });
    setFileAtomic({ path: bootMdPath, content: corpus.body });
  } catch (error) {
    throw new MalfunctionError('brain dir boot.md could not be written', {
      brainDir: input.brainDir,
      cause: error instanceof Error ? error : new Error(String(error)),
    });
  }
  // read the corpus back and prove it is the one rendered — rendered == delivered
  assertBootMdDelivered({
    bootMdPath,
    rendered: corpus.body,
    delivered: readFileSync(bootMdPath, 'utf8'),
  });

  const { agentsMdReset } = setBrainDirPointerFiles({
    brainDir: input.brainDir,
  });

  // carry the new boot to every live clone of the actor, as the drift beside its clone boot.
  //   the sweep and its delta load here, on demand: a `--help` or a render-free call never
  //   reaches them (`rule.require.thinnest-import-path`)
  const actorDir = getActorOndiskDirOfBrainDir({ brainDir: input.brainDir });
  const drift =
    actorDir === null
      ? null
      : {
          actorDir,
          ...(await import('./setActorBootDrifts')).setActorBootDrifts({
            actorDir,
            bootMdPathCurrent: bootMdPath,
          }),
        };

  return {
    scope: input.scope,
    bootMdPath,
    stats: corpus.stats,
    skipped,
    agentsMdReset,
    bootMdCreated,
    bootMdChanged,
    drift,
    defects: [...contentsPublished, ...contentsLocal].flatMap(
      (one) => one.defects,
    ),
  };
};

/**
 * .what = one role's boot, or what its render threw
 * .why = a brain that won't boot can't mend the role that broke it, so one role costs no other (F142)
 *
 * .note = each error is taken, a defect of ours too: it is told with its class, and the brain still boots
 */
const getOneRoleBootOrSkipped = async (input: {
  ref: RoleLinkRefAtFocus;
  repoPath: string;
}): Promise<
  | ({ ref: RoleLinkRefAtFocus } & Awaited<
      ReturnType<typeof getOneRoleBootContent>
    >)
  | RoleBootSkipped
> => {
  const { ref } = input;
  try {
    const content = await getOneRoleBootContent({
      slugRepo: ref.repo,
      slugRole: ref.role,
      subjects: ref.subjects,
      cwd: input.repoPath,
    });
    assertRoleBootsFreeOfCacheBoundary({
      roles: [{ ref, body: content.body }],
    });
    return { ref, ...content };
  } catch (error) {
    return {
      ref: { repo: ref.repo, role: ref.role },
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
};
