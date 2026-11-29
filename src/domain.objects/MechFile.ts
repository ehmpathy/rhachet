import { DomainLiteral } from 'domain-objects';

import { MechLine } from './MechLine';

/**
 * .what = one role's mech.yml, parsed
 * .why = the role prices its mechs in one file; every reader reads this shape
 *
 * .note = `path` is the file as the caller named it, so a refusal names it back
 * .note = `maxHooks` is the cap the role sets on its own hook lines; null where unset
 */
export interface MechFile {
  path: string;
  maxHooks: { count: number; why: string | null } | null;
  lines: MechLine[];
}

export class MechFile extends DomainLiteral<MechFile> implements MechFile {
  public static nested = { lines: MechLine };
}
