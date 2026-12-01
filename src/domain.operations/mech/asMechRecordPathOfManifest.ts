/**
 * .what = the path of a manifest's compiled record: `<name>.manifest` → `<name>.mech`, beside it
 * .why = the dispatcher derives the same path from the manifest it is handed
 *   (`bin/hooks.dispatch.sh`), so each manifest reads its own record and never a neighbour's
 */
export const asMechRecordPathOfManifest = (input: {
  manifestPath: string;
}): string => `${input.manifestPath.replace(/\.manifest$/, '')}.mech`;
