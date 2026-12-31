/**
 * .what = a `PATH`, less rhachet's stand-ins for the schedulers
 * .why = they refuse a skill, never rhachet. so whatever of ours needs systemd, and whatever outlives the
 *   invocation it was started from, has the real ones (F212)
 *
 * .note = by the end of their dir's path, whichever install of rhachet put them there
 */
export const asPathWithoutMechRefuse = (input: { path: string }): string =>
  input.path
    .split(':')
    .filter((dir) => !/(^|\/)bin\/mech\.refuse\/?$/.test(dir))
    .join(':');
