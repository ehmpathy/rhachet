import { getAllBrainAuthHoldersOfClone } from './getAllBrainAuthHoldersOfClone';

type CloneRef = { serial: string; slug: string | null };

/**
 * .what = the serials of the clones, among those given, that hold an account copy of their own
 * .why = case=13 — a `clone prune` plan names each dead clone whose copy it would sweep
 * .note = a slug a kept clone still carries is not the dead clone's own copy
 *   (`getAllBrainAuthHoldersOfClone`)
 */
export const getAllSerialsOfClonesWithAccountCopy = (input: {
  home: string;
  clones: CloneRef[];
  slugsOfClonesKept: string[];
}): string[] => {
  // the clones that hold a copy of their own
  const clonesWithCopy = input.clones.filter((clone) =>
    isCloneWithAccountCopy({ ...input, clone }),
  );

  // named by serial
  return clonesWithCopy.map((clone) => clone.serial);
};

/**
 * .what = whether a clone holds an account copy at a ref it alone owns
 * .why = the plan names only the dead clones whose copy the apply would sweep
 */
const isCloneWithAccountCopy = (input: {
  home: string;
  clone: CloneRef;
  slugsOfClonesKept: string[];
}): boolean => getAllBrainAuthHoldersOfClone(input).length > 0;
