import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';

import { join } from 'node:path';

const MOUNT = '/sys/fs/cgroup';

/**
 * .what = the part of the kernel's tree that systemd handed over to this person whole, and what can be
 *   counted and limited in it
 */
export type CgroupDelegated =
  | {
      root: string;

      /** the node that the process is in, somewhere below it */
      node: string;
      controllers: string[];
    }
  | {
      root: null;

      /**
       * `no-tree`: this kernel has no such tree, or that process is gone.
       * `no-user-manager`: the process is below no `user@<uid>.service`, as in most containers
       */
      why: 'no-tree' | 'no-user-manager';
    };

/**
 * .what = a process → the root of the tree that this person may make nodes in, or why there is none
 * .why = all that rhachet makes there is made below it, by a plain `mkdir`, with no root
 */
export const getOneCgroupDelegated = (input: {
  pid: number;
}): CgroupDelegated => {
  const text = getFileContentOrNull({ path: `/proc/${input.pid}/cgroup` });
  const path = text === null ? undefined : /^0::(.*)$/m.exec(text)?.[1];
  if (path === undefined) return { root: null, why: 'no-tree' };
  const [below] =
    new RegExp(`^.*/user@${process.getuid?.()}\\.service(?=/|$)`).exec(path) ??
    [];
  if (below === undefined) return { root: null, why: 'no-user-manager' };
  const root = join(MOUNT, below);
  const controllers = getFileContentOrNull({
    path: join(root, 'cgroup.controllers'),
  });
  if (controllers === null) return { root: null, why: 'no-tree' };
  return {
    root,
    node: join(MOUNT, path),
    controllers: controllers.split(/\s+/).filter((name) => name.length > 0),
  };
};
