/**
 * .what = this person's own runtime dir: `$XDG_RUNTIME_DIR`, else `/run/user/<uid>`; null on a host with no uid
 * .why = it is private to that person and goes at a reboot, so each socket and each lock is in it. one
 *   place says where it is, so no two programs of ours look for one socket in two places
 *
 * .note = an empty `XDG_RUNTIME_DIR` reads as unset: a path made with it would be at the root of the disk
 */
export const getOneUserRuntimeDir = (): string | null => {
  if (typeof process.getuid !== 'function') return null;
  return process.env['XDG_RUNTIME_DIR'] || `/run/user/${process.getuid()}`;
};
