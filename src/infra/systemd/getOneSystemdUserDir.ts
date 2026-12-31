import { getHomeDir } from '@src/infra/getHomeDir';

import { join } from 'node:path';

/**
 * .what = the dir where a person's own systemd looks for units and drop-ins
 * .why = whoever writes a slice's drop-in, and whoever takes it away, mean the same one
 */
export const getOneSystemdUserDir = (): string =>
  join(getHomeDir(), '.config', 'systemd', 'user');
