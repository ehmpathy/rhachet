/**
 * .what = a tarball 404 line of a package manager, as pnpm and npm print it
 * .why = npm names a release as `latest` minutes before it serves its file. the fetch of that
 *   file then 404s on a url of the tarball shape `/<name>/-/<name>-<version>.tgz`. a typo 404s
 *   on the packument instead (`/<name>`), which has no `/-/` tail, so the two never match alike
 *
 * .note = both lines are anchored to their own banner, so a tarball url a nested tool quotes
 *   cannot satisfy them (`asNpmInstallFailureKind`, `PACKAGE_ABSENT_MARKERS`)
 */
const TARBALL_404_LINES: RegExp[] = [
  // pnpm: `ERR_PNPM_FETCH_404  GET https://registry.npmjs.org/rhachet/-/rhachet-1.55.3.tgz: Not Found - 404`
  /ERR_PNPM_FETCH_404[^\n]*?\/((?:@[^/\s]+\/)?[^/\s]+)\/-\/[^/\s]+?-(\d[^\s/]*?)\.tgz/,
  // npm: `npm error 404 Not Found - GET https://registry.npmjs.org/rhachet/-/rhachet-1.55.3.tgz`
  /npm (?:ERR!|error)\s+404\b[^\n]*?\/((?:@[^/\s]+\/)?[^/\s]+)\/-\/[^/\s]+?-(\d[^\s/]*?)\.tgz/,
];

/**
 * .what = the release a tarball 404 names, as `<name>@<version>`, or null when the output has none
 * .why = one owner for what counts as a release in flight, so the classifier that decides it and
 *   the error that names it cannot disagree
 */
export const asReleaseFromTarball404 = (input: {
  output: string;
}): string | null => {
  for (const line of TARBALL_404_LINES) {
    const found = input.output.match(line);
    if (found) return `${found[1]}@${found[2]}`;
  }
  return null;
};
