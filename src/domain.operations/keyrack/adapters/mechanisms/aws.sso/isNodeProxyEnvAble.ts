/**
 * .what = whether a node version honors the `proxyEnv` agent option
 * .why = node added `proxyEnv` in v22.21.0; an older node ignores the option without a word, so a
 *        proxy the box names would be skipped and aws would look unreachable
 */
export const isNodeProxyEnvAble = (input: { version: string }): boolean => {
  const [majorPart = '0', minorPart = '0'] = input.version
    .replace(/^v/, '')
    .split('.');
  const major = Number.parseInt(majorPart, 10);
  const minor = Number.parseInt(minorPart, 10);
  if (major > 22) return true;
  return major === 22 && minor >= 21;
};
