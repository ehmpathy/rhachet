import { asRecordOrNull } from '@src/infra/asRecordOrNull';

/**
 * .what = the repo slug of each `rhachet-roles-<x>` package a `package.json` depends on
 * .why = a role package links its roles under `.agent/repo=<x>/`, so these are the repos whose
 *        role keyracks a keyrack sync owns
 *
 * .note = dependencies and devDependencies both count; a pkg with neither names none
 */
export const asRoleReposOfPackageJson = (input: {
  pkg: Record<string, unknown> | null;
}): string[] => {
  if (!input.pkg) return [];
  const names = [
    ...Object.keys(asRecordOrNull({ value: input.pkg.dependencies }) ?? {}),
    ...Object.keys(asRecordOrNull({ value: input.pkg.devDependencies }) ?? {}),
  ];
  return [
    ...new Set(
      names
        .filter((name) => name.startsWith('rhachet-roles-'))
        .map((name) => name.slice('rhachet-roles-'.length)),
    ),
  ];
};
