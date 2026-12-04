import type { AwsSsoLoginPrompt } from './asAwsSsoLoginPrompt';

/**
 * .what = render the tree lines that hand a login prompt to a human
 * .why = one render for every keyrack path that logs in, so set and unlock speak alike
 *
 * .note = the device-code lines name the box that asked (F10). a device-code link is the
 *         shape a phish takes — an attacker starts their own login and sends theirs — so the
 *         human is told which box asked, and to approve only a code that box just printed
 * .note = `indent` is the prefix of the children of the caller's `which sso login?` line
 */
export const asAwsSsoLoginPromptLines = (input: {
  indent: string;
  prompt: AwsSsoLoginPrompt;
  hostname: string;
  age: string;
  bound: string;
}): string[] => {
  const { indent, prompt, hostname } = input;

  // the browser flow: the tab opened on this box; the url prints in case it did not
  if (prompt.flow === 'browser')
    return [
      `${indent}├─ mode: browser, opened on this box`,
      `${indent}├─ authorize in the browser tab that opened`,
      `${indent}│  └─ 🔗 ${prompt.url}`,
    ];

  // the device-code flow: any device may finish it, so say which box asked
  return [
    `${indent}├─ mode: device-code, no browser on this box`,
    `${indent}├─ authorize on any device, within ${input.bound}`,
    `${indent}│  ├─ asked by: ${hostname} (this box), ${input.age}`,
    `${indent}│  ├─ approve only if you expected this code from ${hostname}`,
    `${indent}│  ├─ 🔗 ${prompt.url}`,
    `${indent}│  └─ 🔑 ${prompt.code}`,
  ];
};
