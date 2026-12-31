import { getAllMechManifestsOfRepo } from './getAllMechManifestsOfRepo';

/**
 * .what = whether the repo, or any role in it, says aught of a mech
 * .why = such a repo has news for a clone at its stop, though no role there has a hook. so its dispatchers are
 *   owed to it all the same
 *
 * .note = a file that can't be read counts, and so does a mod that is over no role: its fault is news too
 */
export const isMechDeclaredInRepo = (input: { gitroot: string }): boolean => {
  const { roles, repo, faults } = getAllMechManifestsOfRepo(input);
  return (
    repo !== null ||
    faults.length > 0 ||
    roles.some(({ status: { word } }) => word === 'read' || word === 'unread')
  );
};
