import { computeIsBrowserOpenable } from './computeIsBrowserOpenable';

/**
 * .what = the capability check that picks the sso login flow
 * .why = a headless box misjudged as browser-capable gets pkce, which cannot finish there;
 *        these cases pin that every doubt resolves to device code
 */
const TEST_CASES: Array<{
  description: string;
  given: {
    platform: NodeJS.Platform;
    env: Record<string, string>;
    commands: string[];
  };
  expect: boolean;
}> = [
  {
    description: 'linux with no display (ec2 grove) → no browser',
    given: { platform: 'linux', env: {}, commands: ['xdg-open'] },
    expect: false,
  },
  {
    description: 'linux with a display and xdg-open → a browser',
    given: {
      platform: 'linux',
      env: { DISPLAY: ':0' },
      commands: ['xdg-open'],
    },
    expect: true,
  },
  {
    description: 'linux with wayland and $BROWSER → a browser',
    given: {
      platform: 'linux',
      env: { WAYLAND_DISPLAY: 'wayland-0', BROWSER: 'firefox' },
      commands: [],
    },
    expect: true,
  },
  {
    description: 'linux with a display but no launcher → no browser',
    given: { platform: 'linux', env: { DISPLAY: ':0' }, commands: [] },
    expect: false,
  },
  {
    description:
      'linux with $BROWSER but no display (a console browser) → no browser',
    given: { platform: 'linux', env: { BROWSER: 'w3m' }, commands: [] },
    expect: false,
  },
  {
    description: 'windows at its console → a browser',
    given: { platform: 'win32', env: { SESSIONNAME: 'Console' }, commands: [] },
    expect: true,
  },
  {
    description: 'windows over remote desktop → a browser on the remote screen',
    given: {
      platform: 'win32',
      env: { SESSIONNAME: 'RDP-Tcp#3' },
      commands: [],
    },
    expect: true,
  },
  {
    description: 'windows as a service, no desktop logon → no browser',
    given: { platform: 'win32', env: {}, commands: [] },
    expect: false,
  },
  {
    description: 'windows over openssh → no browser',
    given: {
      platform: 'win32',
      env: { SESSIONNAME: 'Console', SSH_CONNECTION: '10.0.0.1 5 10.0.0.2 22' },
      commands: [],
    },
    expect: false,
  },
  {
    description: 'an ssh session into a desktop box → no browser',
    given: {
      platform: 'linux',
      env: { DISPLAY: ':0', SSH_CONNECTION: '10.0.0.1 5 10.0.0.2 22' },
      commands: ['xdg-open'],
    },
    expect: false,
  },
  {
    description: 'a local macos session with open → a browser',
    given: { platform: 'darwin', env: {}, commands: ['open'] },
    expect: true,
  },
  {
    description: 'an ssh session into a mac → no browser',
    given: {
      platform: 'darwin',
      env: { SSH_TTY: '/dev/ttys001' },
      commands: ['open'],
    },
    expect: false,
  },
];

describe('computeIsBrowserOpenable', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      const commands = new Set(thisCase.given.commands);
      const isOpenable = computeIsBrowserOpenable({
        platform: thisCase.given.platform,
        env: thisCase.given.env,
        commandsOnPath: { has: (command) => commands.has(command) },
      });
      expect(isOpenable).toEqual(thisCase.expect);
    }),
  );
});
