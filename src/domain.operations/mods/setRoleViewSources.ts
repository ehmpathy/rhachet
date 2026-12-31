import {
  RoleModdedViewRecord,
  type RoleModdedViewSource,
} from '@src/domain.objects/RoleModdedViewRecord';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { asRoleModdedViewRecordPath } from './asRoleModdedViewRecordPath';

/**
 * .what = the sources in a modded view's record, put in step with what the role's package has now
 * .why = a modded kind dir is a dir of links to single files, so to link over it would put the role back
 *   to its published form for a while. the record says what the view is built from: the sync builds it
 *   anew from there, and swaps it in (F256)
 *
 * .note = the same sources, in whichever order: naught is written
 */
export const setRoleViewSources = (input: {
  roleDir: string;
  kind: 'briefs' | 'skills';
  record: RoleModdedViewRecord;
  sources: RoleModdedViewSource[];
}): { status: 'updated' | 'unchanged'; record: RoleModdedViewRecord } => {
  const { roleDir, kind, record, sources } = input;
  if (
    asSourcesText({ sources }) ===
    asSourcesText({ sources: record.sources[kind] })
  )
    return { status: 'unchanged', record };

  // atomic, since every boot reads it and must never see half of it
  const recordNext = new RoleModdedViewRecord({
    ...record,
    sources: { ...record.sources, [kind]: sources },
  });
  setFileAtomic({
    path: asRoleModdedViewRecordPath({ roleDir }),
    content: `${JSON.stringify(recordNext, null, 2)}\n`,
  });
  return { status: 'updated', record: recordNext };
};

/**
 * .what = sources as one text, in an order of their own, so two sets compare by content
 */
const asSourcesText = (input: { sources: RoleModdedViewSource[] }): string =>
  input.sources
    .flatMap(({ at, target }) => [JSON.stringify([at, target])])
    .sort()
    .join('\n');
