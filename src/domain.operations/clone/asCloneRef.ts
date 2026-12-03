import { ConstraintError } from 'helpful-errors';

import { isCloneSelfAddress } from './isCloneSelfAddress';
import { isCloneSelfGuess } from './isCloneSelfGuess';
import { isSafeCloneSlug } from './isSafeCloneSlug';

/**
 * .what = a parsed reference to ONE clone — by its serial (primary), its slug (unique),
 *   or `self`, the clone the process runs in
 * .why = a clone answers to two bodies under the `@:` grain-marker; a uuid-shaped
 *   body is the serial, any other is the slug, so the ref carries which it is. `self`
 *   is relative: the parse cannot know which clone it names, so the lookup casts it
 */
export type CloneRef =
  | { by: 'serial'; serial: string }
  | { by: 'slug'; slug: string }
  | { by: 'self' };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * .what = the hint for an address with no body: it names the form, with examples
 * .why = it quotes only addresses that parse; the bare sigil it names unquoted
 */
const CLONE_ADDRESS_EXAMPLE_HINT =
  "name a clone after the @: sigil, e.g. '@:driver' or '@:reviewer'";

/**
 * .what = the hint for a body no safe slug may carry: it names the charset and a form that parses
 * .why = a refusal never quotes a dead address, so an unsafe body meets the charset instead
 */
const CLONE_SAFE_HANDLE_HINT =
  "use lowercase letters, digits, and - . _ after the @: sigil, e.g. '@:driver'";

/**
 * .what = parse a clone address (`@:<slug|serial>`, `clone://<slug|serial>`, or `@self`)
 *   into a typed CloneRef
 * .why =
 *   - the talk verbs (`say`/`get`) and the boot inspector take a clone address; this
 *     is the ONE parse that turns the surface glyph into a typed ref, so the grain
 *     rules live in one place
 *   - a uuid-shaped body is the serial (the primary ref), any other body is the
 *     slug (the `--as` unique ref) — the `@:` marker never needs a second glyph
 *     to tell the two apart (see define.address-sigils.md)
 *
 * .note = fails loud with a did-you-mean fix, never a silent misparse; every address
 *   a refusal suggests itself parses here:
 *   - `@me` or a bare `self` is no address → name `@self`
 *   - a bare `@<actor>` (or `actor://`) is the WRONG grain → name the `@:` form
 *   - a dropped sigil (`driver`) → name the `@:` form
 *   - an empty body (`@:`, `@`, `actor://`) is malformed → say so, and name the form
 */
export const asCloneRef = (input: { raw: string }): CloneRef => {
  const { raw } = input;

  // the clone this process runs in
  if (isCloneSelfAddress({ raw })) return { by: 'self' };

  // a self word that is no address — name the one that is
  if (isCloneSelfGuess({ raw }))
    return ConstraintError.throw(
      `'${raw}' is not an address; the clone this process runs in is '@self'`,
      { raw, hint: `use '@self'` },
    );

  // an actor address is the wrong grain — point at the clone form
  if (
    raw.startsWith('actor://') ||
    (raw.startsWith('@') && !raw.startsWith('@:'))
  ) {
    // an actor sigil with no body names no actor, so no `@:` form to suggest either
    const actorBody = raw.replace(/^(actor:\/\/|@)/, '');
    if (actorBody.length === 0)
      return ConstraintError.throw(
        `'${raw}' names no clone — a clone is addressed with '@:' and a body.`,
        { raw, hint: CLONE_ADDRESS_EXAMPLE_HINT },
      );

    // a body no safe slug may carry has no `@:` form to suggest: the parse would refuse it next
    if (!isSafeCloneSlug({ slug: actorBody }))
      return ConstraintError.throw(
        `'${raw}' is an ACTOR address; a clone is addressed with '@:' and a safe handle, which is lowercase letters, digits, and - . _`,
        { raw, hint: CLONE_SAFE_HANDLE_HINT },
      );
    const suggestion = `@:${actorBody}`;
    return ConstraintError.throw(
      `'${raw}' is an ACTOR address; a clone is addressed with '@:'. did you mean '${suggestion}'?`,
      // .note = `hint` names the fix as a machine-readable field, so a `--output
      //   json` consumer reads the same "did you mean" cue a human sees in the
      //   message (asCliErrorJson projects metadata.hint) — never a null hint
      { raw, hint: `use '${suggestion}'` },
    );
  }

  // extract the body from either the `@:` sigil or the `clone://` uri
  const body = raw.startsWith('@:')
    ? raw.slice(2)
    : raw.startsWith('clone://')
      ? raw.slice('clone://'.length)
      : null;

  // no recognized clone sigil at all — a dropped `@:`; an unsafe body has no `@:` form to suggest
  if (body === null && !isSafeCloneSlug({ slug: raw }))
    return ConstraintError.throw(
      `'${raw}' is not a clone address; clone addresses start with '@:' and carry a safe handle, which is lowercase letters, digits, and - . _`,
      { raw, hint: CLONE_SAFE_HANDLE_HINT },
    );
  if (body === null)
    return ConstraintError.throw(
      `'${raw}' is not a clone address; clone addresses start with '@:'. did you mean '@:${raw}'?`,
      { raw, hint: `use '@:${raw}'` },
    );

  // an empty body is malformed
  if (body.length === 0)
    return ConstraintError.throw(
      `'${raw}' names no clone — the address body after '@:' is empty.`,
      { raw, hint: CLONE_ADDRESS_EXAMPLE_HINT },
    );

  // a uuid-shaped body is the serial (primary)
  if (UUID_RE.test(body)) return { by: 'serial', serial: body };

  // any other body is the slug (unique), and a slug is a safe handle: the lookup joins it
  // onto the slug index dir, so an unsafe body (a path hop) is refused at the parse
  if (!isSafeCloneSlug({ slug: body }))
    return ConstraintError.throw(
      `'${raw}' is not a safe handle; a slug is lowercase letters, digits, and - . _`,
      { raw, hint: CLONE_SAFE_HANDLE_HINT },
    );
  return { by: 'slug', slug: body };
};
