/**
 * .what = how much of the box is asked for: one worktree, or every one
 */
export type MechScope =
  | { kind: 'grove' }
  | {
      kind: 'tree';

      /** its path, and the hash of it that stands for it where a path is too long */
      tree: string;
      tree8: string;
    };
