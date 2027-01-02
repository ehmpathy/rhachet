import { DomainEntity } from 'domain-objects';
import type { IsoDuration } from 'iso-time';

import type { BrainHookEvent } from './BrainHookEvent';
import { BrainHookFilter } from './BrainHookFilter';

/**
 * .what = brain hook with author namespace for ownership track
 * .why = enables declarative sync with namespace isolation
 *
 * .note = author format: "repo={registry.slug}/role={role.slug}"
 * .note = timeout format: ISO 8601 duration (e.g., "PT60S", "PT5M")
 * .note = `form` is the place its role declared it in. absent = `onBrain`: a brain's own package
 *   makes these too, and one published before there was a second place doesn't say
 */
export interface BrainHook {
  author: string;
  event: BrainHookEvent;
  command: string;
  timeout: IsoDuration;
  filter?: BrainHookFilter;
  form?: 'triggs' | 'onBrain';
}

export class BrainHook extends DomainEntity<BrainHook> implements BrainHook {
  public static unique = ['author', 'event', 'command'] as const;
  public static updatable = ['filter', 'timeout', 'form'] as const;
  public static nested = {
    filter: BrainHookFilter,
  };
}
