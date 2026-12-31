import type { RoleRegistry } from '@src/domain.objects';
import type { RoleContentDefect } from '@src/domain.objects/RoleContentDefect';
import { asBootSayResourcesDefanged } from '@src/domain.operations/boot/asBootSayResourcesDefanged';
import { genBootPayload } from '@src/domain.operations/boot/genBootPayload';
import type { BootSayResource } from '@src/domain.operations/boot/getAllBootSayResources';
import { getOneBootSource } from '@src/domain.operations/boot/getOneBootSource';
import { asRoleContentDefectsOfOrphans } from '@src/domain.operations/role/briefs/asRoleContentDefectsOfOrphans';
import { getRoleBriefRefs } from '@src/domain.operations/role/briefs/getRoleBriefRefs';
import { getOneRoleBootSpecOrFaultFromPath } from '@src/domain.operations/role/getOneRoleBootSpecOrFaultFromPath';
import { getAllFilesFromDir } from '@src/infra/filesystem/getAllFilesFromDir';

import { readFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';

type RoleOfRegistry = RoleRegistry['roles'][number];

/**
 * .what = a role's briefs dirs, as a list whether it declared one dir or many
 * .why = the walk reads one shape rather than decode the single-or-list union inline
 */
const getAllBriefsDirsOfRole = (input: {
  role: RoleOfRegistry;
}): Extract<RoleOfRegistry['briefs']['dirs'], unknown[]> =>
  Array.isArray(input.role.briefs.dirs)
    ? input.role.briefs.dirs
    : [input.role.briefs.dirs];

/**
 * .what = the brief refs of every briefs dir a role declares, with the orphans each dir holds
 * .why = an orphan and a said brief both come from the one brief walk a consumer boot runs
 */
const getAllBriefRefsOfRole = (input: {
  role: RoleOfRegistry;
}): ReturnType<typeof getRoleBriefRefs> => {
  const perDir = getAllBriefsDirsOfRole({ role: input.role }).map((dir) =>
    getRoleBriefRefs({
      briefFiles: getAllFilesFromDir({ dir: dir.uri }).sort(),
      briefsDir: dir.uri,
    }),
  );
  return {
    refs: perDir.flatMap((one) => one.refs),
    orphans: perDir.flatMap((one) => one.orphans),
  };
};

/**
 * .what = the said resources of a role that declares no spec: every brief, as a consumer says it
 * .why = with no spec, a boot says every brief, so each one can split the cache
 */
const getAllSaidOfSpeclessRole = (input: {
  refs: ReturnType<typeof getRoleBriefRefs>['refs'];
}): BootSayResource[] =>
  input.refs.map((ref) => {
    const pathToRead = ref.pathToMinified ?? ref.pathToOriginal;
    return {
      tag: 'brief.say' as const,
      pathToLabel: pathToRead,
      content: readFileSync(pathToRead, 'utf8'),
    };
  });

/**
 * .what = every role content defect a registry would ship: orphan `.md.min`, a said copy of the
 *         cache boundary literal, a `boot.yml` that will not parse
 * .why = a supplier's content defect is the supplier's sin, and only the supplier can repair it,
 *        so it is caught here, before publish, never left for a consumer to suffer
 *        (`rule.forbid.consumers-who-suffer-for-supplier-sins`)
 *
 * .note = the same detectors a clone birth runs, so publish refuses exactly what a birth would
 *   set aside
 * .note = each path is relative to the repo root, so a defect names a file the author can open
 */
export const getAllRegistryRoleContentDefects = async (input: {
  registry: RoleRegistry;
  dirRepo: string;
}): Promise<RoleContentDefect[]> => {
  const defectsPerRole = await Promise.all(
    input.registry.roles.map(async (role) => {
      const ref = { repo: input.registry.slug, role: role.slug };
      const { refs, orphans } = getAllBriefRefsOfRole({ role });

      // an orphan .md.min, by the brief walk
      const defectsOfOrphans = asRoleContentDefectsOfOrphans({
        orphans,
        ref,
        cwd: input.dirRepo,
      });

      // a spec that will not parse; its said set cannot be read, so the boundary check skips it
      const read = role.boot
        ? getOneRoleBootSpecOrFaultFromPath({ pathToSpec: role.boot.uri })
        : { spec: null, fault: null };
      if (read.fault && role.boot)
        return [
          ...defectsOfOrphans,
          {
            kind: 'spec-unparsed' as const,
            ref,
            pathToFile: relative(input.dirRepo, role.boot.uri),
            detail: read.fault.message,
          },
        ];

      // a said copy of the cache boundary literal, by the birth's own detector
      const said = await (async (): Promise<BootSayResource[]> => {
        if (!role.boot || !read.spec) return getAllSaidOfSpeclessRole({ refs });
        const dirRole = dirname(role.boot.uri);
        const source = getOneBootSource({
          from: {
            registryRole: {
              slugRepo: input.registry.slug,
              slugRole: role.slug,
              dirRole,
              dirRepo: input.dirRepo,
            },
          },
          ifPresent: false,
          cwd: dirRole,
        });
        if (!source) return [];
        const payload = await genBootPayload({ source, subjects: null });
        return payload?.said ?? [];
      })();
      const { defects: defectsOfBoundary } = asBootSayResourcesDefanged({
        said,
        ref,
        cwd: input.dirRepo,
      });
      return [...defectsOfOrphans, ...defectsOfBoundary];
    }),
  );
  return defectsPerRole.flat();
};
