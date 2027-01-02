import { MECH_SOCKS_DIR } from '@src/domain.objects/mech/MECH_SOCKS_DIR';
import { asPathSegmentOfUri } from '@src/infra/filesystem/asPathSegmentOfUri';

import { join } from 'node:path';

/** what the name of each such link ends in */
export const MECH_SOCK_LINK_SUFFIX = '.sock';

/**
 * .what = where a sock's link is, from its worktree on
 * .why = it is what a report prints, and what a feeder connects by
 */
export const asMechSockLinkPlace = (input: { trigg: string }): string =>
  join(
    MECH_SOCKS_DIR,
    `${asPathSegmentOfUri({ uri: input.trigg.replace(/^sock:\/\//, '') })}${MECH_SOCK_LINK_SUFFIX}`,
  );
