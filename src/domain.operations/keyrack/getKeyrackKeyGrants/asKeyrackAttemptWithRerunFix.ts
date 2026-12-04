import type { KeyrackGrantAttempt } from '@src/domain.objects/keyrack/KeyrackGrantAttempt';

/**
 * .what = give a key that stays locked after an unlock the caller's own command as its fix
 * .why = a `get --unlock` whose unlock halts for a human leaves the key locked; a plain
 *        `keyrack unlock` fix would unlock the key and never print the value the caller asked
 *        for, so the fix repeats the caller's `get`
 */
export const asKeyrackAttemptWithRerunFix = (input: {
  attempt: KeyrackGrantAttempt;
  rerun: string | null;
}): KeyrackGrantAttempt =>
  input.attempt.status === 'locked' && input.rerun
    ? { ...input.attempt, fix: input.rerun }
    : input.attempt;
