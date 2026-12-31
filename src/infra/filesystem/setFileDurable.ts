import { genFileDurableDraft } from './genFileDurableDraft';

/**
 * .what = write a file whole, so that it is there after a power cut as this returns
 * .why = `kept` is said of an event, and a try is counted as spent, only once neither can be lost.
 *   `setFileAtomic` is its peer where a reader must never see half a file, and a power cut may cost it
 *
 * .note = two syncs, some ms each. whoever lands a file under a lock takes `genFileDurableDraft` instead
 */
export const setFileDurable = (
  input: { path: string; content: string; atPeer: 'replace' | 'refuse' },
  options?: { mode?: number },
): 'landed' | 'taken' => {
  const draft = genFileDurableDraft(input, options);
  try {
    return draft.land({ atPeer: input.atPeer });
  } catch (error) {
    draft.drop();
    throw error;
  }
};
