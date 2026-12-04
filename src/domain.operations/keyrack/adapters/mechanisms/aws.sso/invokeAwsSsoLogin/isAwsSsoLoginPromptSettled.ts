import type { AwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';

/**
 * .what = decide whether a scraped prompt is whole enough to render
 * .why = a current cli prints its autofill url a beat after the plain url and code (#500); a
 *        render too soon shows a prompt with no autofill link, so the watch waits a short
 *        settle window — unless naught more can come
 *
 * .note = settled when: a browser flow (no autofill exists) · the autofill url is in · the cli
 *         ended · or the settle window since the prompt first appeared has passed
 */
export const isAwsSsoLoginPromptSettled = (input: {
  prompt: AwsSsoLoginPrompt | null;
  isEnded: boolean;
  promptSeenAtMs: number | null;
  nowMs: number;
  settleMs: number;
}): boolean => {
  if (!input.prompt) return false;
  if (input.prompt.flow === 'browser') return true;
  if (input.prompt.viaAutofill) return true;
  if (input.isEnded) return true;
  return input.nowMs - (input.promptSeenAtMs ?? input.nowMs) >= input.settleMs;
};
