import type { ContextCli } from '@src/domain.objects/ContextCli';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import type { RoleManifest } from '@src/domain.objects/RoleManifest';
import type { RoleModdedViewRecord } from '@src/domain.objects/RoleModdedViewRecord';
import type { RoleRegistryManifest } from '@src/domain.objects/RoleRegistryManifest';
import {
  getAgentRepoThisReadmeTemplate,
  getAgentRootReadmeTemplate,
} from '@src/domain.operations/invoke/getAgentReadmeTemplates';
import { getOneRoleModdedViewRecord } from '@src/domain.operations/mods/getOneRoleModdedViewRecord';
import { isRoleKindDirOfView } from '@src/domain.operations/mods/isRoleKindDirOfView';
import { setRoleViewSources } from '@src/domain.operations/mods/setRoleViewSources';
import { asRoleDir } from '@src/domain.operations/role/asRoleDir';

import { existsSync, lstatSync, mkdirSync, unlinkSync } from 'node:fs';
import { basename, isAbsolute, join, relative } from 'node:path';
import { findsertAgentEphemeralGitignore } from './findsertAgentEphemeralGitignore';
import { findsertFile, type LinkResult } from './findsertFile';
import { findsertRepoGitignore } from './findsertRepoGitignore';
import { getFileCountOfDir } from './getFileCountOfDir';
import { symlinkFile } from './symlinkFile';
import {
  type SymlinkResourceResult,
  symlinkResourceDirectories,
} from './symlinkResourceDirectories';

/**
 * .what = what the link of one role did: each path, and how many files the role brings
 */
export interface RoleLinked {
  ref: RoleLinkRef;
  results: LinkResult[];
  briefsCount: number;
  skillsCount: number;
  initsCount: number;
}

/**
 * .what = links a role into the .agent directory structure
 * .why = shared link logic for each way a role is linked, all by `setRolesLinked`
 *
 * .note = creates .agent/repo=$repo/role=$role structure with symlinks
 * .note = a link that leads where it should is left as it is; one that differs is renamed over
 * .note = prints naught; `asRoleLinkReportLines` makes its tree
 */
export const execRoleLink = (
  input: { role: RoleManifest; repo: RoleRegistryManifest },
  context: ContextCli,
): RoleLinked => {
  const { role, repo } = input;
  const ref = { repo: repo.slug, role: role.slug };
  const agentDir = join(context.cwd, '.agent');
  const repoDir = join(agentDir, `repo=${repo.slug}`);
  const roleDir = asRoleDir({ cwd: context.cwd, ref });
  mkdirSync(join(agentDir, 'repo=.this'), { recursive: true });
  mkdirSync(roleDir, { recursive: true });

  // the readmes of .agent and of repo=.this
  const readmes = [
    {
      path: join(agentDir, 'readme.md'),
      template: getAgentRootReadmeTemplate(),
    },
    {
      path: join(agentDir, 'repo=.this', 'readme.md'),
      template: getAgentRepoThisReadmeTemplate(),
    },
  ].flatMap(({ path, template }) => [
    {
      path: relative(context.cwd, path),
      status: findsertFile({ path, template }).status,
    },
  ]);

  // the .gitignore of each .agent dir that git must never see; in no result, since no role's link is in it
  findsertAgentEphemeralGitignore({
    dir: join(agentDir, '.actors'),
    kind: 'actors',
    repoPath: context.cwd,
  });
  findsertAgentEphemeralGitignore({
    dir: join(agentDir, '.cache'),
    kind: 'cache',
  });

  // the repo's own readme, and its .gitignore where a package gave it
  const filesOfRepo = [
    ...setFileLink(
      { path: join(repoDir, 'readme.md'), uri: repo.readme?.uri ?? null },
      context,
    ),
    ...(repo.slug === '.this'
      ? []
      : [
          {
            path: relative(context.cwd, join(repoDir, '.gitignore')),
            status: findsertRepoGitignore({ repoDir }).status,
          },
        ]),
  ];

  // the role's own files
  const filesOfRole = [
    { name: 'readme.md', uri: role.readme?.uri ?? null },
    { name: 'boot.yml', uri: role.boot?.uri ?? null },
    { name: 'keyrack.yml', uri: role.keyrack?.uri ?? null },
    { name: 'mech.yml', uri: role.mechFile?.uri ?? null },
  ].flatMap(({ name, uri }) =>
    setFileLink({ path: join(roleDir, name), uri }, context),
  );

  // its briefs and skills, by a link, or by the record of its modded view; then its inits
  const record = getOneRoleModdedViewRecord({ roleDir });
  const briefs = setKindLinks(
    { roleDir, kind: 'briefs', dirs: role.briefs.dirs, record },
    context,
  );
  const skills = setKindLinks(
    {
      roleDir,
      kind: 'skills',
      dirs: role.skills.dirs,
      record: briefs.record,
    },
    context,
  );
  const inits = role.inits?.dirs
    ? symlinkResourceDirectories(
        { sourceDirs: role.inits.dirs, targetDir: join(roleDir, 'inits') },
        context,
      )
    : { fileCount: 0, results: [] };

  return {
    ref,
    results: [
      ...readmes,
      ...filesOfRepo,
      ...filesOfRole,
      ...briefs.results,
      ...skills.results,
      ...inits.results,
    ],
    briefsCount: briefs.fileCount,
    skillsCount: skills.fileCount,
    initsCount: inits.fileCount,
  };
};

/**
 * .what = a uri of a manifest as an absolute path; a relative one reads from the root of the repo
 */
const asPathOfUri = (input: { uri: string }, context: ContextCli): string =>
  isAbsolute(input.uri) ? input.uri : join(context.cwd, input.uri);

/**
 * .what = the link to one file of a role or its repo; where its package has none, no link stays
 * .why = a version that drops its `mech.yml` would else leave a link that leads nowhere, and each reader
 *   of it would take a sound role for a broken one
 * .note = a file a human placed there is left alone where the package has none
 */
const setFileLink = (
  input: { path: string; uri: string | null },
  context: ContextCli,
): LinkResult[] => {
  const path = relative(context.cwd, input.path);
  if (input.uri !== null) {
    const { status } = symlinkFile({
      sourcePath: asPathOfUri({ uri: input.uri }, context),
      targetPath: input.path,
    });
    return [{ path, status }];
  }
  if (!lstatSync(input.path, { throwIfNoEntry: false })?.isSymbolicLink())
    return [];
  unlinkSync(input.path);
  return [{ path, status: 'removed' }];
};

/**
 * .what = a role's briefs or skills, linked; or, where a mod's view is there, the view's sources told
 * .why = a link over a view would switch the mod off till the next render. so the record takes what the
 *   package has now, and the sync that follows swaps the view for one built from it (F256)
 */
const setKindLinks = (
  input: {
    roleDir: string;
    kind: 'briefs' | 'skills';
    dirs: RoleManifest['briefs']['dirs'];
    record: RoleModdedViewRecord | null;
  },
  context: ContextCli,
): SymlinkResourceResult & { record: RoleModdedViewRecord | null } => {
  const { roleDir, kind, dirs, record } = input;
  const kindDir = join(roleDir, kind);

  // no view here → links, as for any role
  if (record === null || !isRoleKindDirOfView({ kindDir }))
    return {
      ...symlinkResourceDirectories(
        { sourceDirs: dirs, targetDir: kindDir },
        context,
      ),
      record,
    };

  // a view → its record says where its files come from
  const sources = (Array.isArray(dirs) ? dirs : [dirs])
    .flatMap(({ uri }) => [asPathOfUri({ uri }, context)])
    .filter((path) => existsSync(path));
  const { status, record: recordNext } = setRoleViewSources({
    roleDir,
    kind,
    record,
    sources: sources.flatMap((path) => [
      {
        at: Array.isArray(dirs) ? basename(path) : '',
        target: relative(roleDir, path),
      },
    ]),
  });
  return {
    fileCount: sources.reduce(
      (count, dir) => count + getFileCountOfDir({ dir }),
      0,
    ),
    results: [{ path: relative(context.cwd, kindDir), status }],
    record: recordNext,
  };
};
