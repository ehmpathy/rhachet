/**
 * .what = is a dispatched message a `/model` command — the brain-cli's switch of its model
 * .why = the pin guard refuses exactly this command class; every brain swap rhachet sees
 *   arrives as one (bhrain's per-stone swap sends `/model <brain>` via `clone say`)
 *
 * .note = 🟡 the message is TRIMMED before the test, unlike `isBrainCliClientCommand`. the
 *   two break the same tie in opposite directions because their wrong answers cost
 *   differently: here a false refusal is loud and cheap, while a false pass moves a pinned
 *   brain. whether the brain-cli reads `' /model x'` as a command is unmeasured; the trim
 *   makes the answer irrelevant
 * .note = a bare `/model` matches too: it opens the brain-cli's picker, which sets the model
 */
export const isBrainCliModelCommand = (input: { message: string }): boolean =>
  /^\/model(\s|$)/.test(input.message.trim());
