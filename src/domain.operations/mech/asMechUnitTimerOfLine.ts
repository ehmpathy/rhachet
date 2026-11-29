import type { MechUnitLine } from './asMechUnitLinesOfFiles';

/**
 * .what = the timer that starts a unit line: its `timer:`, else the timer of the unit's base name
 * .why = a bench masks the timer and a release starts it; both must name the same one
 */
export const asMechUnitTimerOfLine = (input: { line: MechUnitLine }): string =>
  input.line.timer ?? `${input.line.unit.replace(/\.service$/, '')}.timer`;
