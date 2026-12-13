/**
 * .what = the extends a keyrack sync leaves: every role keyrack it was asked for, every entry it
 *         does not own, and no entry it owns for a role it was not asked for
 * .why = the sync gets the whole role set (the record, or actors.yml), so a role the set dropped
 *        must leave extends too; else `rhx init -driver` leaves a path to a dir that is gone
 *
 * .note = an entry is the sync's own when it names a role keyrack of an installed role package:
 *   `.agent/repo=<x>/role=<y>/keyrack.yml` where `rhachet-roles-<x>` is a dependency. a hand-added
 *   entry, a `.this` role's keyrack, and a path of any other shape are kept as found
 * .note = sorted, so the written file is the same for the same inputs
 */
export const asKeyrackExtendsConverged = (input: {
  extendsCurrent: string[];
  roleKeyracks: string[];
  reposInstalled: string[];
}): string[] => {
  const extendsKept = input.extendsCurrent.filter(
    (path) =>
      input.roleKeyracks.includes(path) ||
      !isKeyrackExtendsOfInstalledRepo({
        path,
        reposInstalled: input.reposInstalled,
      }),
  );
  return [...new Set([...extendsKept, ...input.roleKeyracks])].sort();
};

/**
 * .what = whether an extends path is a role keyrack of an installed role package
 */
const isKeyrackExtendsOfInstalledRepo = (input: {
  path: string;
  reposInstalled: string[];
}): boolean => {
  const repo = /^\.agent\/repo=([^/]+)\/role=[^/]+\/keyrack\.yml$/.exec(
    input.path,
  )?.[1];
  if (!repo) return false;
  return input.reposInstalled.includes(repo);
};
