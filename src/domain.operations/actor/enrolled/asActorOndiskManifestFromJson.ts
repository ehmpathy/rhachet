import { MalfunctionError } from 'helpful-errors';

import type { BrainSlug } from '@src/domain.objects/BrainSlug';
import type { RoleSlug } from '@src/domain.objects/RoleSlug';

import { ACTOR_MANIFEST_SCHEMA_VERSION } from './constants';

/**
 * .what = the phrase every corrupt-manifest message carries
 * .why = a reader that must part a corrupt manifest from a newer schema (`getOneRepoActorRecord`)
 *        keys on this one constant, never on a copy of the text; a unit test pins each throw to it
 */
export const ACTOR_MANIFEST_CORRUPT_PREFIX =
  'enrolled actor manifest is corrupt';

/**
 * .what = parse and validate the text of ONE enrolled actor's `actor.json`
 * .why = the tolerant-read policy — corrupt → loud, a future schema → loud with an upgrade
 *        hint, an older or absent schema → accepted — must hold for every caller and every
 *        field, so a corrupt value never flows downstream typed as a valid one
 *
 * .note = every field is checked by its value, never asserted by a cast: a manifest whose
 *   roles hold a number, whose schema version is a string, or whose rolesCurated flag is not a
 *   boolean is corrupt, and says which field is at fault
 * .note = pure transformer — no i/o; `getOneActorOndiskManifest` owns the read
 */
export const asActorOndiskManifestFromJson = (input: {
  raw: string;
  manifestPath: string;
  exid: string;
}): {
  brain: BrainSlug;
  roles: RoleSlug[];
  rolesDelta: string[] | null;
  rolesCurated: boolean;
} => {
  const context = {
    manifestPath: input.manifestPath,
    exid: input.exid,
    hint: 'repair actor.json at manifestPath by hand, then retry; for a hash actor, delete its dir instead, and the next enroll remints it',
  };

  // the text must parse; the parse error rides as the cause, so a reader sees where it broke
  const parsed: unknown = (() => {
    try {
      return JSON.parse(input.raw);
    } catch (error) {
      return MalfunctionError.throw(
        'enrolled actor manifest is corrupt — actor.json is not valid JSON',
        { ...context, cause: error instanceof Error ? error : undefined },
      );
    }
  })();

  // the parsed value must be an object; `null`, an array or a scalar is no manifest
  if (!isPlainObject(parsed))
    return MalfunctionError.throw(
      'enrolled actor manifest is corrupt — actor.json is not an object',
      context,
    );

  // the schema version, when present, is a number; one from the FUTURE fails loud with a fix
  const schemaVersion = parsed.schemaVersion;
  if (schemaVersion !== undefined && typeof schemaVersion !== 'number')
    return MalfunctionError.throw(
      'enrolled actor manifest is corrupt — schemaVersion is not a number',
      { ...context, found: schemaVersion },
    );
  if (
    typeof schemaVersion === 'number' &&
    schemaVersion > ACTOR_MANIFEST_SCHEMA_VERSION
  )
    return MalfunctionError.throw(
      'enrolled actor manifest is a newer schema than this rhachet understands — upgrade rhachet to read it',
      {
        manifestPath: input.manifestPath,
        found: schemaVersion,
        known: ACTOR_MANIFEST_SCHEMA_VERSION,
        hint: 'run `rhx upgrade`, then retry',
      },
    );

  // the load-critical fields must be present, and of their type, else the manifest is corrupt
  const { brain, roles } = parsed;
  if (typeof brain !== 'string' || !Array.isArray(roles))
    return MalfunctionError.throw(
      'enrolled actor manifest is corrupt — brain or roles is absent',
      context,
    );
  if (!isStringList(roles))
    return MalfunctionError.throw(
      'enrolled actor manifest is corrupt — roles holds a value that is not a slug',
      { ...context, found: roles },
    );

  // a delta is optional: a manifest written before deltas were recorded, or by an absolute
  //   or bare enroll, holds none. one that is present must be a list of tokens
  const rolesDelta = parsed.rolesDelta ?? null;
  if (rolesDelta !== null && !isStringList(rolesDelta))
    return MalfunctionError.throw(
      'enrolled actor manifest is corrupt — rolesDelta is not a list of role tokens',
      { ...context, found: rolesDelta },
    );

  // the rolesCurated flag is the repo actor record's alone: absent on every other record, and a
  //   value other than a boolean is corrupt, never read as false
  const rolesCurated = parsed.rolesCurated ?? false;
  if (typeof rolesCurated !== 'boolean')
    return MalfunctionError.throw(
      'enrolled actor manifest is corrupt — rolesCurated is not a boolean',
      { ...context, found: rolesCurated },
    );

  return { brain, roles, rolesDelta, rolesCurated };
};

/**
 * .what = whether a parsed json value is an object with keys (not null, not an array)
 */
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * .what = whether a value is a list whose every element is a string
 */
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'string');
