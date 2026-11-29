import { asJsonObjectOrNull } from '@src/infra/asJsonObjectOrNull';

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = one payload of a measure corpus: its path inside the corpus, its stdin, and the event
 *   it names
 *
 * .note = `event` is the payload's `hook_event_name`; null where it names none, or is no json
 */
export interface MechMeasurePayload {
  name: string;
  text: string;
  event: string | null;
}

/**
 * .what = the `hook_event_name` a payload names, or null
 */
const asEventOfPayloadText = (input: { text: string }): string | null => {
  // a payload that is no json object names no event
  const parsed = asJsonObjectOrNull({ content: input.text });
  return typeof parsed?.hook_event_name === 'string'
    ? parsed.hook_event_name
    : null;
};

/**
 * .what = every payload of a corpus dir: `<dir>/*.json`, and `<dir>/<tool>/*.json`
 * .why = a corpus is a dir of claude hook payloads, one stdin per file, grouped by tool or flat
 *
 * .note = sorted by name, so two measures of one corpus read it in one order
 * .note = an absent dir reads as no payload; the caller names the dir and how to fill it
 */
export const getAllMechMeasurePayloads = (input: {
  corpusDir: string;
}): MechMeasurePayload[] => {
  if (!existsSync(input.corpusDir)) return [];
  const names = readdirSync(input.corpusDir).flatMap((entry) => {
    const path = join(input.corpusDir, entry);
    if (!statSync(path).isDirectory())
      return entry.endsWith('.json') ? [entry] : [];
    return readdirSync(path)
      .filter((inner) => inner.endsWith('.json'))
      .map((inner) => `${entry}/${inner}`);
  });
  return names.sort().map((name) => {
    const text = readFileSync(join(input.corpusDir, name), 'utf-8');
    return { name, text, event: asEventOfPayloadText({ text }) };
  });
};
