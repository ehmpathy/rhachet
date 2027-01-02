import { z } from 'zod';

import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

const schemaOfJson = z.record(z.string(), z.unknown());

/**
 * .what = all that was said at one stop → the one json that claude reads: who refuses it and why, and what the
 *   person at the terminal is shown
 * .why = one process has one stdout and one exit code. so a refusal, a hook's own json, a crash, and our word for
 *   the person each hid the others (F233, F239)
 *
 * .note = with this json the exit code is 0. claude heeds `decision` and `systemMessage` of one json alike, by probe
 * .note = any field but those three is of the strongest json alone, as ever. one that is no json says naught here
 */
export const asStopWordsJoined = (input: {
  /** the stderr of each that refused by its exit code, joined; empty where none did */
  refused: string;

  /** a line of each hook that crashed or ran out of time; empty where none did */
  crashed: string;

  /** the stdout of each hook that answered in json, in the order of the manifest */
  jsons: string[];

  /** ours, for the person; empty where there is none */
  person: string;
}): string => {
  const { refused, crashed, person } = input;
  const jsons = input.jsons.flatMap((content) => {
    const read = schemaOfJson.safeParse(asJsonParsedOrNull({ content }));
    return read.success ? [read.data] : [];
  });
  const refusals = jsons.filter((json) => json['decision'] === 'block');
  const strongest = refusals[0] ?? jsons[0] ?? {};
  const reasons = asTextsSaid([
    refused,
    ...refusals.flatMap((json) => [asText(json['reason'])]),
  ]);
  const shown = asTextsSaid([
    ...jsons.flatMap((json) => [asText(json['systemMessage'])]),
    crashed,
    person,
  ]);
  const { decision: _d, reason: _r, systemMessage: _s, ...rest } = strongest;
  return JSON.stringify({
    ...rest,
    ...((refused || refusals.length > 0) && {
      decision: 'block',
      reason: reasons || 'a hook refused this stop, and gave no reason',
    }),
    ...(shown && { systemMessage: shown }),
  });
};

const asText = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** each that says a word, a blank line between two */
const asTextsSaid = (texts: string[]): string =>
  texts
    .flatMap((text) => (text.trim() === '' ? [] : [text.trimEnd()]))
    .join('\n\n');
