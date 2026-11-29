import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';

import { asMechLineOfHookDispatchRule } from './asMechLineOfHookDispatchRule';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const SEP = '\x1f';

/**
 * .what = the head line of the compiled record
 */
export const MECH_RECORD_HEAD =
  '# rhachet hooks.dispatch.mech · compiled from mech.yml at init --hooks; the dispatcher reads this file, never the yaml';

/**
 * .what = is this mech.yml a source of a rule by this author? (a mod prices the role of its slug)
 */
const isSourceOfAuthor = (input: {
  mechFile: MechFileOfRole;
  author: string;
}): boolean =>
  input.author.endsWith(`/role=${input.mechFile.roleSlug}`) &&
  (input.mechFile.repoSlug === '.mods' ||
    input.author ===
      `repo=${input.mechFile.repoSlug}/role=${input.mechFile.roleSlug}`);

/**
 * .what = the compiled per-hook record the dispatcher reads on each call
 * .why = the hot path is bash and never parses yaml (F8); init parses each mech.yml once and
 *   writes what each rule needs here
 *
 * .note = one `#@source` line per mech.yml whose role has a rule in this manifest: a source
 *   newer than this file is stale, and the dispatcher runs that role's rules at the stock price
 * .note = one entry line per rule that binds a line, fields split by \x1f:
 *   author · command · line name · fits · deny · safety (1|0) · cpu · wall · source ·
 *   breach runs · breach window seconds
 * .note = the breach fields close the line, so a dispatcher that reads nine fields and one rest
 *   keeps its source path whole; only the stop sweep reads them
 * .note = an absent value is an empty field
 * .note = null where no rule's role has a mech.yml: no record is written, and a prior one goes
 */
export const asMechRecordText = (input: {
  rules: HookDispatchRule[];
  mechFiles: MechFileOfRole[];
}): string | null => {
  const authors = [...new Set(input.rules.map((rule) => rule.author))];
  const sources = input.mechFiles
    .filter((mechFile) =>
      authors.some((author) => isSourceOfAuthor({ mechFile, author })),
    )
    .map((mechFile) => mechFile.path);
  if (!sources.length) return null;

  const entries = input.rules.flatMap((rule) => {
    const found = asMechLineOfHookDispatchRule({
      rule,
      mechFiles: input.mechFiles,
    });
    if (!found) return [];
    const { line } = found;
    return [
      [
        rule.author,
        rule.command,
        line.name,
        line.fits ?? '',
        line.deny ?? '',
        line.safety ? '1' : '0',
        line.cost.pute.cpu ?? '',
        line.cost.time.wall ?? '',
        found.path,
        line.breach.runs,
        line.breach.window.seconds,
      ].join(SEP),
    ];
  });

  return [
    MECH_RECORD_HEAD,
    ...sources.map((path) => `#@source${SEP}${path}`),
    ...entries,
    '',
  ].join('\n');
};
