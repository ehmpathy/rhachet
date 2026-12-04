import { type IsoTimeStamp, now } from 'iso-time';

import { hostname } from 'node:os';
import { asAwsSsoLoginAgeMs } from './asAwsSsoLoginAgeMs';
import { asAwsSsoLoginAgeWords } from './asAwsSsoLoginAgeWords';
import { asAwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';
import { asAwsSsoLoginPromptLines } from './asAwsSsoLoginPromptLines';
import { asDurationWords } from './asDurationWords';

/**
 * .what = print the structured prompt the cli's output holds, if it holds one
 * .why = the human sees one shape of prompt — url, code, host, age, bound — whatever words
 *        the cli used, and however long ago the login it re-renders began
 *
 * .returns whether a prompt was printed
 */
export const emitAwsSsoLoginPrompt = (input: {
  output: string;
  startedAt: IsoTimeStamp;
  timeoutMs: number;
  indent: string;
}): boolean => {
  const prompt = asAwsSsoLoginPrompt({ output: input.output });
  if (!prompt) return false;
  const ageMs = asAwsSsoLoginAgeMs({
    startedAt: input.startedAt,
    until: now(),
  });
  asAwsSsoLoginPromptLines({
    indent: input.indent,
    prompt,
    hostname: hostname(),
    age: asAwsSsoLoginAgeWords({ ageMs }),
    bound: asDurationWords({ ms: input.timeoutMs }),
  }).forEach((line) => console.log(line));
  return true;
};
