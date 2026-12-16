import { ConstraintError } from 'helpful-errors';

import {
  BrainHookDispatchRule,
  type BrainHookDispatchRuleKind,
} from '@src/domain.objects/BrainHookDispatchRule';

import {
  BRAIN_HOOK_DISPATCH_MANIFEST_FIELDS,
  BRAIN_HOOK_DISPATCH_MANIFEST_SEP,
} from './asBrainHookDispatchManifestText';

const KINDS: BrainHookDispatchRuleKind[] = [
  'rhx-skill',
  'rhx-init',
  'shell',
  'exec',
  'foreign',
];

/**
 * .what = the rules a manifest text holds, in row order
 * .why = the sync diffs declared hooks against the manifest, as it once diffed against settings
 *
 * .note = a line that opens with `#`, or an empty line, is no row
 */
export const asBrainHookDispatchRulesFromManifestText = (input: {
  text: string;
  path: string;
}): BrainHookDispatchRule[] =>
  input.text
    .split('\n')
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => {
      // each field read by its name in the one declared order
      const fields = line.split(BRAIN_HOOK_DISPATCH_MANIFEST_SEP.field);
      const fieldOf = (
        name: (typeof BRAIN_HOOK_DISPATCH_MANIFEST_FIELDS)[number],
      ): string | undefined =>
        fields[BRAIN_HOOK_DISPATCH_MANIFEST_FIELDS.indexOf(name)];
      const event = fieldOf('event');
      const matcher = fieldOf('matcher');
      const timeout = fieldOf('timeout');
      const author = fieldOf('author');
      const kind = fieldOf('kind');
      const path = fieldOf('path');
      const frame = fieldOf('frame');
      const args = fieldOf('args');
      const command = fieldOf('command');
      const when = fieldOf('when');

      // a row with the wrong shape is a corrupt file; name it and its fix. a timeout is whole
      //   seconds, at least 1, as the writer emits it: a 0 would read as no timeout to the watchdog
      const whenRead = asWhenOfField({ field: when });
      if (
        fields.length !== BRAIN_HOOK_DISPATCH_MANIFEST_FIELDS.length ||
        !isBrainHookDispatchRuleKind(kind) ||
        whenRead === undefined ||
        !/^[1-9]\d*$/.test(timeout ?? '')
      )
        throw new ConstraintError('hook dispatch manifest row is malformed', {
          path: input.path,
          line,
          hint: 'run `npx rhx init --hooks` to rewrite the manifest',
        });

      return new BrainHookDispatchRule({
        event: event!,
        matcher: matcher!,
        timeoutSeconds: Number(timeout),
        author: author!,
        kind,
        path: path!,
        frame: frame!,
        args: args ? args.split(BRAIN_HOOK_DISPATCH_MANIFEST_SEP.arg) : [],
        command: command!,
        when: whenRead,
      });
    });

/**
 * .what = whether a manifest field names a rule kind
 */
const isBrainHookDispatchRuleKind = (
  value: string | undefined,
): value is BrainHookDispatchRuleKind => KINDS.some((kind) => kind === value);

/**
 * .what = a manifest `when` field as a rule reads it; undefined when the field holds no valid value
 */
const asWhenOfField = (input: {
  field: string | undefined;
}): BrainHookDispatchRule['when'] | undefined => {
  if (!input.field) return null;
  if (input.field === 'before' || input.field === 'after') return input.field;
  return undefined;
};
