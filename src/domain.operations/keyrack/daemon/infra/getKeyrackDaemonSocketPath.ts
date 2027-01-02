import { MalfunctionError } from 'helpful-errors';

import { getHomeHash } from '@src/infra/host/getHomeHash';
import { getOneUserRuntimeDir } from '@src/infra/host/getOneUserRuntimeDir';

import { getLoginSessionId } from './getLoginSessionId';

/**
 * .what = compute the unix domain socket path for the keyrack daemon
 * .why = socket path includes session id and home hash for isolation
 *
 * .note = uses XDG_RUNTIME_DIR which is:
 *   - per-user
 *   - tmpfs (dies on reboot)
 *   - proper permissions (0700)
 *
 * .note = socket path format: $XDG_RUNTIME_DIR/keyrack.$SESSIONID.$HOMEHASH.sock (default)
 * .note = socket path format: $XDG_RUNTIME_DIR/keyrack.$SESSIONID.$HOMEHASH.$owner.sock (per-owner)
 * .note = falls back to /run/user/$UID if XDG_RUNTIME_DIR is unset
 */
export const getKeyrackDaemonSocketPath = (input?: {
  owner?: string | null;
}): string => {
  // guard: a runtime dir is by uid, which only POSIX (linux) has
  const runtimeDir = getOneUserRuntimeDir();
  if (runtimeDir === null) {
    throw new MalfunctionError(
      'keyrack daemon requires POSIX (linux) — process.getuid is unavailable',
      { platform: process.platform },
    );
  }

  // get login session id for current process
  const sessionId = getLoginSessionId({ pid: process.pid });

  // get home hash for per-HOME isolation
  const homeHash = getHomeHash();

  // construct socket path with optional owner suffix
  // .note = 'default' is treated same as null (both mean "the default owner")
  const ownerRaw = input?.owner ?? null;
  const owner = ownerRaw === 'default' ? null : ownerRaw;
  const filename =
    owner === null
      ? `keyrack.${sessionId}.${homeHash}.sock`
      : `keyrack.${sessionId}.${homeHash}.${owner}.sock`;
  return `${runtimeDir}/${filename}`;
};
