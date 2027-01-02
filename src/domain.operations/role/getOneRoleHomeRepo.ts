import { z } from 'zod';

import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { parseRepoFromRepositoryField } from '@src/domain.operations/keyrack/adapters/vaults/github.secrets/getGithubRepoFromContext';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

import { join } from 'node:path';
import { getOneRolePackage } from './getOneRolePackage';

/**
 * .what = where a role is fixed for good: in this repo, or in the one its package comes from
 */
export type RoleHomeRepo =
  | { kind: 'here' }
  | {
      kind: 'package';

      /** its `<owner>/<repo>`, or the package's own name where that names no repo */
      from: string;
    };

const schemaOfPackage = z.object({
  repository: z.union([z.string(), z.object({ url: z.string() })]),
});

/**
 * .what = the repo that a role is fixed in
 * .why = a message about a package's role says where its fix goes, or it would be made in `node_modules`
 */
export const getOneRoleHomeRepo = (input: {
  ref: Pick<RoleLinkRef, 'repo'>;
  gitroot: string;
}): RoleHomeRepo => {
  const found = getOneRolePackage(input);
  if (!found) return { kind: 'here' };
  if (!found.root) return { kind: 'package', from: found.name };
  const read = schemaOfPackage.safeParse(
    asJsonParsedOrNull({
      content:
        getFileContentOrNull({ path: join(found.root, 'package.json') }) ?? '',
    }),
  );
  const repo = read.success ? parseRepoFromRepositoryField(read.data) : null;
  return { kind: 'package', from: repo ?? found.name };
};
