import { asIsoTimeStamp } from 'iso-time';

import { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';

/**
 * .what = a field of a parsed object as a record, or null
 */
const asRecordOf = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

/**
 * .what = a number field, or null where absent or not a finite number
 */
const asNumberOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * .what = the line name of a key `<repo>.<role>.<line>`; a line name may itself contain dots
 * .note = a mod's repo is `.mods`, so its key leads with a dot: `.mods.mechanic.guard`
 */
const asLineNameOfKey = (input: { key: string }): string => {
  const segments = input.key.split('.');
  const lead = input.key.startsWith('.') ? 3 : 2;
  return segments.length > lead ? segments.slice(lead).join('.') : input.key;
};

/**
 * .what = one marker file as a MechQuarantineMarker
 * .why = a marker is present or not; its body only adds the receipt. so a body that is no json
 *   still reads as a marker of its key, with an empty receipt, never as a free line
 *
 * .note = the body is the one a trip writes: `{tool, role, kind, key, safety, line, breach: {runs,
 *   window_s, over[], share_pct, window_runs}, trips, trial?, at}`
 */
export const asMechQuarantineMarkerOfJson = (input: {
  key: string;
  text: string;
}): MechQuarantineMarker => {
  // parse the body; a body that is no json object reads as an empty receipt
  const body = ((): Record<string, unknown> => {
    try {
      return asRecordOf(JSON.parse(input.text)) ?? {};
    } catch (error) {
      if (error instanceof SyntaxError) return {};
      throw error;
    }
  })();
  const breach = asRecordOf(body.breach) ?? {};
  const at = asNumberOf(body.at);

  return new MechQuarantineMarker({
    key: input.key,
    lineName:
      typeof body.tool === 'string' && body.tool
        ? body.tool
        : asLineNameOfKey({ key: input.key }),
    kind: typeof body.kind === 'string' && body.kind ? body.kind : 'hook',
    safety: body.safety === true,
    strikes: Array.isArray(breach.over) ? breach.over.length : 0,
    breachRuns: asNumberOf(breach.runs),
    breachWindowS: asNumberOf(breach.window_s),
    windowRuns: asNumberOf(breach.window_runs),
    sharePct: asNumberOf(breach.share_pct),
    trips: asNumberOf(body.trips) ?? 1,
    trialRefused: body.trial === 'refused',
    at: at === null ? null : asIsoTimeStamp(new Date(at * 1000)),
  });
};
