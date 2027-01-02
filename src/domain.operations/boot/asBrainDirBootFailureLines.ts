import { asErrorClassText } from '@src/utils/asErrorClassText';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asBootFaultFieldNodes } from './asBootFaultFieldNodes';
import { asBrainDirBootScopeLabel } from './asBrainDirBootScopeLabel';
import type { BrainDirBootFailure } from './BrainDirBootRender';

/**
 * .what = the stderr lines for one brain dir that failed to sync: the scope as the headline,
 *         the error class and message as the first branch, then every metadata field the throw
 *         site supplied, the hint last
 * .note = the headline says `not synced`, never `boot.md not written`: the repo actor renders its
 *   boot before its layout, so a layout fault leaves a boot.md already written
 * .why = a sweep continues past a failure, so each failure must be named where a human reads it,
 *        with all its context and its fix, and never as a raw stack
 *
 * .note = one glyph per line: the headline carries the `✗` alone, and the class line carries its
 *         own `✋`/`💥`. a list value renders one item per leaf, never as compact json
 * .note = a HelpfulError's message appends its serialized metadata; the message is redacted of that
 *         blob so each field rides on a line of its own instead — no field is dropped
 */
export const asBrainDirBootFailureLines = (input: {
  failure: BrainDirBootFailure;
}): string[] => {
  const { cause, scope } = input.failure;
  return [
    `✗ ${asBrainDirBootScopeLabel({ scope })} not synced`,
    ...asTreeNodeLines({
      nodes: [
        // the class name is the one token a reader greps: a HelpfulError's message already opens with
        // its `<glyph> <ClassName>:`, and an unclassified cause gets its bare class so it stays findable
        asErrorClassText({ error: cause }),
        ...asBootFaultFieldNodes({ error: cause }),
      ],
      indent: '   ',
    }),
  ];
};
