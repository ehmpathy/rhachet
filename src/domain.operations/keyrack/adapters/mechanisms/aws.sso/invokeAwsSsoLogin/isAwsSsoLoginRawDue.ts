import type { AwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';

/**
 * .what = decide whether the cli's raw words should pass through to the human
 * .why = a cli that rewords its prompt past what the scrape knows must still reach the human:
 *        noisy beats invisible. a short grace after the cli first speaks lets a known prompt
 *        land first
 */
export const isAwsSsoLoginRawDue = (input: {
  prompt: AwsSsoLoginPrompt | null;
  firstOutputAtMs: number | null;
  nowMs: number;
  graceMs: number;
}): boolean => {
  if (input.prompt) return false;
  if (input.firstOutputAtMs === null) return false;
  return input.nowMs - input.firstOutputAtMs >= input.graceMs;
};
