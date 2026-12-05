/**
 * .what = decide whether a browser can open on this box, from the facts that decide it
 * .why = the answer picks the sso login FLOW, not merely a browser launch:
 *        a box that can open a browser keeps the cli's default flow (pkce), which binds the
 *        login to this box's own browser; a box that cannot gets device code, the only flow
 *        it can finish
 *
 * .note = 🔴 a mistake costs asymmetrically. a headless box misjudged as browser-capable gets
 *         pkce, whose localhost callback no other device can complete — the very defect this
 *         flow exists to cure. so every doubt resolves to `false`: device code works anywhere
 * .note = a capability check, never a platform check: an ssh session into a mac has `open` on
 *         PATH and would open a tab on a screen no one in the session can see
 */
export const computeIsBrowserOpenable = (input: {
  platform: NodeJS.Platform;
  env: Record<string, string | undefined>;
  commandsOnPath: { has: (command: string) => boolean };
}): boolean => {
  // a remote shell may not reach the screen of the box it runs on
  const isRemoteShell = !!(input.env['SSH_CONNECTION'] || input.env['SSH_TTY']);
  if (isRemoteShell) return false;

  // macos draws a desktop for every local login session, and `open` launches its browser
  if (input.platform === 'darwin') return input.commandsOnPath.has('open');

  // windows names an interactive desktop logon in SESSIONNAME (`Console`, `RDP-Tcp#N`); a
  // service or an openssh session leaves it unset, so that doubt resolves to device code
  if (input.platform === 'win32') return !!input.env['SESSIONNAME'];

  // elsewhere, a browser needs both a display and a launcher
  const hasDisplay = !!(input.env['DISPLAY'] || input.env['WAYLAND_DISPLAY']);
  if (!hasDisplay) return false;
  const hasLauncher =
    !!input.env['BROWSER'] || input.commandsOnPath.has('xdg-open');
  return hasLauncher;
};
