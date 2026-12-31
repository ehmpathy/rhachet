import { MECH_SOCKS_DIR } from '@src/access/daos/daoMechSockEvent';
import { asErrnoCode } from '@src/infra/filesystem/asErrnoCode';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getAllDirEntriesOrNone } from '@src/infra/filesystem/getAllDirEntriesOrNone';

import { mkdirSync, readlinkSync, renameSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

const LINK = '.sock';

/**
 * .what = beside the events of each sock, a link to the socket that takes them: `.agent/.socks/<source>.sock`
 * .why = a feeder of any language finds a worktree's sock by its source alone, with no name of ours to work out
 *
 * .note = a link, since the path of a unix socket may have 107 bytes, and a worktree's own may have more. so whoever
 *   sends follows it first, and connects to what it names
 */
export const daoMechSockLink = {
  get: {
    /** the socket's own path; null where there is no link */
    one: (input: { tree: string; trigg: string }): string | null =>
      getOneTargetOrNull({ path: asLinkPath(input) }),
  },
  set: {
    upsert: (input: { tree: string; trigg: string; target: string }): void => {
      const path = asLinkPath(input);
      if (getOneTargetOrNull({ path }) === input.target) return;
      mkdirSync(join(input.tree, MECH_SOCKS_DIR), { recursive: true });

      // made under another name first: no sender finds none between an old one and a new one
      const draft = `${path}.${process.pid}.draft`;
      delFileSync({ path: draft });
      symlinkSync(input.target, draft);
      renameSync(draft, path);
    },
  },
  del: {
    /** each link of a sock that isn't among these */
    allBut: (input: { tree: string; triggs: string[] }): void => {
      const dir = join(input.tree, MECH_SOCKS_DIR);
      const kept = input.triggs.flatMap((trigg) => [asLinkName({ trigg })]);
      for (const name of getAllDirEntriesOrNone({ dir }))
        if (name.endsWith(LINK) && !kept.includes(name))
          delFileSync({ path: join(dir, name) });
    },
  },
};

const asLinkName = (input: { trigg: string }): string =>
  `${asPathSegmentOfUri({ uri: input.trigg.replace(/^sock:\/\//, '') })}${LINK}`;

/** where a sock's link is, from its worktree on: what a report prints, and what a feeder connects by */
export const asMechSockLinkPlace = (input: { trigg: string }): string =>
  join(MECH_SOCKS_DIR, asLinkName(input));
const asLinkPath = (input: { tree: string; trigg: string }): string =>
  join(input.tree, MECH_SOCKS_DIR, asLinkName(input));

const getOneTargetOrNull = (input: { path: string }): string | null => {
  try {
    return readlinkSync(input.path);
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EINVAL'].includes(asErrnoCode({ error }) ?? ''))
      return null;
    throw error;
  }
};
