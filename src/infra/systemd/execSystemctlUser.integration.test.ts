import { MalfunctionError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSystemctlUser } from './execSystemctlUser';

/** a PATH whose systemctl does as it is told here */
const genPathWith = (does: string): string => {
  const dir = genTempDir({ slug: 'systemctl' });
  writeFileSync(join(dir, 'systemctl'), `#!/bin/bash\n${does}\n`, {
    mode: 0o755,
  });
  return `${dir}:/usr/bin:/bin`;
};

describe('execSystemctlUser', () => {
  given("[case1] this person's own systemd", () => {
    when('[t0] it is asked of a slice', () => {
      then('what it printed comes back', async () => {
        const { stdout } = await execSystemctlUser({
          args: ['show', '-p', 'Id', '--value', 'app.slice'],
          path: process.env['PATH'] ?? '',
          wait: 'PT10S',
        });
        expect(stdout).toEqual('app.slice\n');
      });
    });

    when('[t1] it says no', () => {
      then('its own words are in the error', async () => {
        const error = await getError(
          execSystemctlUser({
            args: ['start', 'rhachet-absent.service'],
            path: process.env['PATH'] ?? '',
            wait: 'PT10S',
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('rhachet-absent.service');
        expect(error.message).toContain('not found');
      });
    });
  });

  given('[case2] one that hangs, and a child of it that does too', () => {
    when('[t0] the wait for it is over', () => {
      then('it is ended there, a MalfunctionError', async () => {
        const began = Date.now();
        const error = await getError(
          execSystemctlUser({
            args: ['daemon-reload'],
            path: genPathWith('sleep 3 & wait'),
            wait: 'PT0.3S',
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('daemon-reload');
        expect(Date.now() - began).toBeLessThan(2000);
      });
    });
  });

  given('[case3] a PATH with no systemctl on it', () => {
    when('[t0] it is asked', () => {
      then('it says that none started', async () => {
        const error = await getError(
          execSystemctlUser({
            args: ['daemon-reload'],
            path: genTempDir({ slug: 'systemctl-none' }),
            wait: 'PT10S',
          }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('did not start');
      });
    });
  });

  given('[case4] the PATH that is given', () => {
    when('[t0] it has another systemctl', () => {
      then('that one is run, by that PATH', async () => {
        const path = genPathWith('echo "$* by $PATH"');
        const { stdout } = await execSystemctlUser({
          args: ['stop', 'a b'],
          path,
          wait: 'PT10S',
        });
        expect(stdout).toEqual(`--user stop a b by ${path}\n`);
      });
    });
  });
});
