import { MechQuarantineMarker } from '@src/domain.objects/MechQuarantineMarker';
import { asJsonObjectOrNull } from '@src/infra/asJsonObjectOrNull';
import { asRecordOrNull } from '@src/infra/asRecordOrNull';

import { asIsoTimeStampOfEpochSeconds } from './asIsoTimeStampOfEpochSeconds';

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
  const body = asJsonObjectOrNull({ content: input.text }) ?? {};
  const breach = asRecordOrNull({ value: body.breach }) ?? {};
  const at = asNumberOf(body.at);
  const breachWindowSeconds = asNumberOf(breach.window_s);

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
    breachWindow:
      breachWindowSeconds === null ? null : { seconds: breachWindowSeconds },
    windowRuns: asNumberOf(breach.window_runs),
    sharePct: asNumberOf(breach.share_pct),
    trips: asNumberOf(body.trips) ?? 1,
    trialRefused: body.trial === 'refused',
    at: asIsoTimeStampOfEpochSeconds({ seconds: at }),
  });
};
