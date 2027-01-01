/**
 * .what = the time bounds every aws sso login op on this box agrees on
 * .why = the login op and the record cleanup must judge a record stale by one window, or one
 *        trusts a pid the other has already written off
 */

/** the live-path bound: how long a human at a terminal gets to approve (F4) */
export const AWS_SSO_LOGIN_TIMEOUT_MS = 10 * 60_000;

/**
 * how old a record may be before its pid is no longer trusted. sized on the bound this box owns,
 * never on the code's life: the oidc service sets that per request and documents no value (F4).
 * our own live wait ends at AWS_SSO_LOGIN_TIMEOUT_MS, so past it plus a margin no caller here still
 * waits on the poller a record names, and a pid that still answers is treated as recycled.
 * .note = assumes no portal issues a code that outlives this window; were one to, a re-run past
 *         it would start a second login for the session rather than re-render the first
 */
export const AWS_SSO_LOGIN_RECORD_STALE_MS =
  AWS_SSO_LOGIN_TIMEOUT_MS + 5 * 60_000;

/** how often a login op re-reads the record or the poller log */
export const AWS_SSO_LOGIN_POLL_MS = 100;

/** how long a claim may sit with no pid before it is judged abandoned */
export const AWS_SSO_LOGIN_CLAIM_STALE_MS = 10_000;

/** how long a caller waits for a held slot to come free before it refuses */
export const AWS_SSO_LOGIN_SLOT_WAIT_MS = 20_000;

/**
 * how long before a device code dies the output tells the caller to re-run. a re-run costs a cold
 * `rhx` start, one `CreateToken`, and one token write; two minutes covers that with room, so a
 * caller who re-runs at the named minute redeems any approval made before it
 */
export const AWS_SSO_DEVICE_LAST_GOOD_MARGIN = { minutes: 2 } as const;

/** how long one sso-oidc ask may take to connect, and then to answer */
export const AWS_SSO_OIDC_CONNECT_TIMEOUT_MS = 5_000;
export const AWS_SSO_OIDC_REQUEST_TIMEOUT_MS = 15_000;

/**
 * how long a device claim, of a start or of a redeem, may sit before a peer judges its owner dead
 * and removes it, with any secret in it. the sdk makes one attempt per ask (the re-run is the
 * retry); a start makes two asks (register, then start) and a redeem one, so the longest claim is
 * two connects and two answers; the rest covers the record or token write and a loaded box. it
 * must stay above the longest claim, or a peer removes a claim whose owner still works
 */
export const AWS_SSO_DEVICE_CLAIM_STALE_MS =
  2 * (AWS_SSO_OIDC_CONNECT_TIMEOUT_MS + AWS_SSO_OIDC_REQUEST_TIMEOUT_MS) +
  20_000;

/**
 * how long a device-code run waits on a slot a peer claimed: the claim stale bound, so a dead
 * owner's claim is cleared within the wait, plus the slot wait a live peer gets to finish
 */
export const AWS_SSO_DEVICE_SLOT_WAIT_MS =
  AWS_SSO_DEVICE_CLAIM_STALE_MS + AWS_SSO_LOGIN_SLOT_WAIT_MS;
