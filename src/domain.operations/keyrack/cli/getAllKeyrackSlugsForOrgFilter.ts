import { getAllKeyrackSlugsForOrg } from '../getAllKeyrackSlugsForOrg';

/**
 * .what = the slugs a sweep's org filter keeps: those of the org, and the `@all` answers to its demands
 * .why = a repo sweep yields only the repo's own demands, so an `@all` slug among its attempts is a
 *        machine-wide key that answered one (`getAllKeyrackProbeSlugs`, shots 3 and 4)
 *
 * .note = a filter on `@all` keeps `@all` alone, as it names it
 */
export const getAllKeyrackSlugsForOrgFilter = (input: {
  slugs: string[];
  org: string;
}): string[] => {
  const slugsOfOrg = getAllKeyrackSlugsForOrg({
    slugs: input.slugs,
    org: input.org,
  });
  if (input.org === '@all') return slugsOfOrg;

  const slugsOfMachineWide = getAllKeyrackSlugsForOrg({
    slugs: input.slugs,
    org: '@all',
  });
  return [...slugsOfOrg, ...slugsOfMachineWide];
};
