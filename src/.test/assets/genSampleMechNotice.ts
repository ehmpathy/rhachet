import type { MechNoticeFound } from '@src/domain.objects/mech/MechNoticeFact';

/**
 * .what = one fact for a clone, for a test: a fault, as a branch, unless it says else
 * .why = each test names only what it is about
 */
export const genSampleMechNotice = (
  input: Partial<MechNoticeFound>,
): MechNoticeFound => ({
  kind: 'fault',
  about: 'a typo',
  lastAsk: null,
  whose: { kind: 'everyone' },
  to: 'brain',
  stand: 'tell',
  files: [],
  said: { kind: 'node', node: input.about ?? 'a typo' },
  ...input,
});
