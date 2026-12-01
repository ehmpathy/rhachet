import { asMechRecordPathOfManifest } from './asMechRecordPathOfManifest';
import { getOneMechManifestPathOfRepo } from './getOneMechManifestPathOfRepo';

/**
 * .what = the compiled record this clone's dispatcher reads
 * .why = the `roles mech` verbs grade the lines of the seat they run in; the record sits beside
 *   the manifest that seat's dispatcher is handed
 */
export const getOneMechRecordPathOfRepo = (input: {
  repoPath: string;
  configDir: string | null;
}): string =>
  asMechRecordPathOfManifest({
    manifestPath: getOneMechManifestPathOfRepo(input),
  });
