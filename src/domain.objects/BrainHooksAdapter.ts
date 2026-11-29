import type { BrainHookEvent } from './BrainHookEvent';
import type { BrainHooksAdapterDao } from './BrainHooksAdapterDao';

/**
 * .what = adapter contract that wraps DAO with slug identifier
 * .why = brain suppliers implement this interface to support hook sync
 *
 * .note = slug identifies the brain (e.g., "claudecode", "opencode")
 * .note = `hookMoments` names each event × moment the adapter can place. an adapter that names
 *   none can place the four every adapter has always placed (onBoot, onTool, onTalk, onStop, each
 *   before), so a supplier published before the field still syncs right
 */
export interface BrainHooksAdapter {
  slug: string;
  dao: BrainHooksAdapterDao;
  hookMoments?: Array<{ event: BrainHookEvent; when: 'before' | 'after' }>;
}
