import { genTempDir } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { getUntilSoWithin } from './getUntilSoWithin';

/** what each key sends */
const KEYS = {
  'ctrl-c': '\u0003',
  'ctrl-d': '\u0004',
  'ctrl-z': '\u001a',
} as const;

/**
 * .what = a person's own shell at a real terminal, in a repo
 * .why = ctrl-c and ctrl-z are keys of a terminal, sent to all of its foreground at once, and `fg` is a shell's
 *
 * .note = a line that is typed is shown too, so what a test waits for must not be in the words it types
 */
export const genTestTerminal = async (input: {
  cwd: string;
  env: NodeJS.ProcessEnv;
}) => {
  // lazy, as the native addon is in prod
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { spawn } = require('node-pty') as typeof import('node-pty');
  const profile = join(genTempDir({ slug: 'terminal' }), 'profile');
  writeFileSync(profile, "PS1='ready> '\n");
  const env = Object.fromEntries(
    Object.entries(input.env).flatMap(([name, value]) =>
      value === undefined ? [] : [[name, value]],
    ),
  );
  const pty = spawn('bash', ['--noprofile', '--rcfile', profile, '-i'], {
    cols: 200,
    cwd: input.cwd,
    env,
  });
  let shown = '';
  pty.onData((part) => {
    shown += part;
  });
  const untilShown = (words: string): Promise<void> =>
    getUntilSoWithin(() => shown.includes(words));
  await untilShown('ready>');
  return {
    type: (line: string): void => pty.write(`${line}\r`),
    press: (key: keyof typeof KEYS): void => pty.write(KEYS[key]),
    getShown: (): string => shown,
    untilShown,
    end: (): void => pty.kill(),
  };
};
