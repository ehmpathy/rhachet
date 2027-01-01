/**
 * .what = the iana time zone of this box, as its runtime resolves it (e.g. `America/New_York`)
 * .why = a moment a human must act by prints in the zone of the box that printed it; `TZ` in the
 *        env is honored, since the runtime resolves its zone from it
 */
export const getLocalTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;
