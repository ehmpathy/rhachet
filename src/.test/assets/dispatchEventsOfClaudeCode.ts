import { CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS } from '@src/_topublish/rhachet-brains-anthropic/src/hooks/dispatchEvents';

/**
 * .what = the claude code brain's dispatch events, as its supplier declares them
 * .why = the dispatch ops are brain-agnostic and take the events as input; the tests feed them the
 *   one real brain's table, read from its supplier, never a copy declared in core
 */
export const DISPATCH_EVENTS_OF_CLAUDE_CODE = CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS;

/**
 * .what = the claude code brain's dispatch event slugs, in its declared order
 */
export const DISPATCH_SLUGS_OF_CLAUDE_CODE =
  CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS.flatMap((event) => [event.slug]);
