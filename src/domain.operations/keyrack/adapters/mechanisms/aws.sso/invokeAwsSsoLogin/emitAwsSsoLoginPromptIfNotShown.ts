import type { IsoTimeStamp } from 'iso-time';

import { emitAwsSsoLoginPrompt } from './emitAwsSsoLoginPrompt';

/**
 * .what = print the prompt the cli's output holds, unless the watch already showed one
 * .why = a poller that ends before a watch tick caught its prompt must still show its code;
 *        one the watch already rendered must not show it twice
 *
 * .returns whether a prompt reached the human, now or earlier
 */
export const emitAwsSsoLoginPromptIfNotShown = (input: {
  isShownAlready: boolean;
  output: string;
  startedAt: IsoTimeStamp;
  timeoutMs: number;
  indent: string;
}): boolean => {
  if (input.isShownAlready) return true;
  return emitAwsSsoLoginPrompt({
    output: input.output,
    startedAt: input.startedAt,
    timeoutMs: input.timeoutMs,
    indent: input.indent,
  });
};
