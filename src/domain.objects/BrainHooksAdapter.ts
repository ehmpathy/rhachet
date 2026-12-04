import type { BrainHookMoment } from './BrainHookMoment';
import type { BrainHooksAdapterDao } from './BrainHooksAdapterDao';

/**
 * .what = adapter contract that wraps DAO with slug identifier
 * .why = brain suppliers implement this interface to support hook sync
 *
 * .note = slug identifies the brain (e.g., "claudecode", "opencode")
 * .note = `moments` names each moment the adapter can place. an adapter that names none can
 *   place the four every adapter has always placed (onBoot, onTool, onTalk, onStop, each before),
 *   so a supplier published before the field still syncs right
 */
export interface BrainHooksAdapter {
  slug: string;
  dao: BrainHooksAdapterDao;
  moments?: BrainHookMoment[];
}
