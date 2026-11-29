/**
 * .what = the whole epoch seconds of this instant
 * .why = each mech verb windows its reads by `now`, in the ledger's unit; one name for the clock read
 */
export const getEpochSecondsOfNow = (): number => Math.floor(Date.now() / 1000);
