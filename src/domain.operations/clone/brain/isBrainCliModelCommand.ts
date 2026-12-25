/**
 * .what = is a dispatched message a `/model` command — the brain-cli's switch of its model
 * .why = the pin guard refuses exactly this command class, the one brain swap that goes
 *   through rhachet: `/model <brain>` via `clone say` or `clone brain set`
 *
 * .note = 🟡 an ASSUMPTION, with its bound named: the pin governs the swaps rhachet sends,
 *   and only those. a human who types `/model` into the pane, a process that writes the
 *   clone's socket or pty without `clone say`, a brain-cli alias for the swap spelled other
 *   than `/model`, and an edit of the actor's shared settings each move the brain past it.
 *   rhachet cannot read the live brain choice, so it cannot detect such a drift either
 *
 * .note = 🟡 the message is TRIMMED before the test, unlike `isBrainCliClientCommand`. the
 *   two break the same tie in opposite directions because their wrong answers cost
 *   differently: here a false refusal is loud and cheap, while a false pass moves a pinned
 *   brain. whether the brain-cli reads `' /model x'` as a command is unmeasured; the trim
 *   makes the answer irrelevant
 * .note = a bare `/model` matches too: it opens the brain-cli's picker, which sets the model
 * .note = the match ignores case, by the same tie-break as the trim: whether the brain-cli
 *   reads `/Model` as the swap is unmeasured, and a false pass is the defect
 * .note = any LINE of the message matches, not only the first, by the same tie-break:
 *   whether the brain-cli runs a `/model` on a later line of a pasted message is unmeasured
 */
export const isBrainCliModelCommand = (input: { message: string }): boolean =>
  /^[ \t]*\/model([ \t]|$)/im.test(input.message.trim());
