import { asFnv64Hex } from '@src/infra/hash/asFnv64Hex';

/**
 * .what = a worktree's path → the eight letters that name it, wherever a path won't fit
 * .why = a unit, a socket, and a dir in the runtime dir are each named by it, by the gate and by our
 *   typescript alike
 *
 * .note = of the real path, with no link in it: that is what the gate has too
 */
export const asMechTreeHash = (input: { path: string }): string =>
  asFnv64Hex({ text: input.path }).slice(0, 8);
