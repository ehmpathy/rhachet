/**
 * .what = one fault of a hook sync, and where it was
 * .why = each step of the sync hands its faults on, and the init tells them all at its end
 */
export interface HookSyncFault {
  source: string;
  error: Error;
}
