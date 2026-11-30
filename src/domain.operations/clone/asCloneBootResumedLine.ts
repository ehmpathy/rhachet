/**
 * .what = the one line an enroll prints when it resumes a session
 * .why = a resume replays the system prompt its session first recorded, and rhachet has no copy
 *        of that boot; said at enroll, the human knows at once that only a reboot loads the
 *        current boot
 * .note = a 🟡 caution, never an error: the resume succeeds
 */
export const asCloneBootResumedLine = (): string =>
  '🟡 a resumed clone keeps the boot of its first session, and rhachet has no copy of that boot, so no boot change reaches it; reboot to load the current boot';
