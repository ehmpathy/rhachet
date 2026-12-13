/**
 * .what = the prepare:rhachet command for this repo
 * .why = the repo actor record names the roles (S7), and a bare init syncs hooks and keys (F10),
 *        so the command carries no role list and no flag — only a build step where one is owed
 */
export const getPrepareCommand = (input: {
  pkgName: string | null;
  devDependencies: Record<string, string> | null;
}): string => {
  // prepend build step for rhachet-roles-* and rhachet-brains-* repos
  const isRolesRepo = input.pkgName?.startsWith('rhachet-roles-') ?? false;
  const isBrainsRepo = input.pkgName?.startsWith('rhachet-brains-') ?? false;

  // detect local self-ref (e.g., rhachet with rhachet: 'link:.' or 'file:.')
  const selfRef = input.pkgName ? input.devDependencies?.[input.pkgName] : null;
  const hasSelfRef =
    selfRef?.startsWith('link:.') || selfRef?.startsWith('file:.');

  // build first for supplier repos or local self-ref repos
  const isBuildOwed = isRolesRepo || isBrainsRepo || hasSelfRef;
  return isBuildOwed ? 'npm run build && rhachet init' : 'rhachet init';
};
