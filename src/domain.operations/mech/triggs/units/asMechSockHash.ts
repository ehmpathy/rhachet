import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

/**
 * .what = the eight letters that name a sock, wherever its address won't fit
 * .why = a name in systemd may have few letters, and a path of a unix socket 107 bytes in all
 */
export const asMechSockHash = (input: { trigg: string }): string =>
  asFnv64Hex({ text: input.trigg }).slice(0, 8);
