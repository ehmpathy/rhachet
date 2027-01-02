/**
 * .what = the names of rhachet's own in the env of an invocation, and of whoever waits on one
 * .why = one place for them, so that a new name can't leave a reader behind. the gate and the dispatcher have
 *   them as text, and a test compares the three
 *
 * .note = each is told of in contract 11 of the blueprint
 */
export const MECH_ENV_KEYS = {
  /** the one dir that a skill writes in, made before it starts */
  dir: 'RHACHET_MECH_DIR',

  /** whom a sock's event is for: `tree`, or a clone's address */
  sockFor: 'RHACHET_SOCK_FOR',

  /** how a skill inside a disk fence asks for a gate: a socket's path. whoever finds it set is in there */
  gate: 'RHACHET_MECH_GATE',

  /** the hook that an `rhx` is inside: where its private dir is, when it began, and its lines of the manifest */
  hook: 'RHACHET_MECH_HOOK',
} as const;
