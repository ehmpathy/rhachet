import { given, then, when } from 'test-fns';

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../..');

/** each makes cgroups or units, by the user manager that ci's explicit shard alone has */
const NEEDS_USER_MANAGER =
  /^import \{[^}]*\} from '.*\/(genSampleMechGate|genSampleSystemdUser|genSampleCgroupNode|genSampleMechKeeperBox)';$/m;

/** by git, new ones among them, so what a test left on disk is none */
const getAllSuites = (): string[] =>
  execFileSync(
    'git',
    [
      ...['ls-files', '--cached', '--others', '--exclude-standard'],
      'src/**/*.integration.test.ts',
    ],
    { cwd: ROOT },
  )
    .toString('utf8')
    .split('\n')
    .filter((path) => path !== '' && existsSync(join(ROOT, path)));

describe('jest.integration.shards', () => {
  given('[case1] the integration suites of this repo', () => {
    when('[t0] one needs a user manager', () => {
      then('it is in the shard that has one', () => {
        const config = readFileSync(
          join(ROOT, 'jest.integration.shards.jsonc'),
          'utf8',
        );
        const shards = JSON.parse(config.replace(/^\s*\/\/.*$/gm, ''));
        const patterns: string[] = shards.explicit.flatMap(
          (shard: { patterns: string[] }) => shard.patterns,
        );
        const suites = getAllSuites().filter((path) =>
          NEEDS_USER_MANAGER.test(readFileSync(join(ROOT, path), 'utf8')),
        );
        expect(suites.length).toBeGreaterThan(20);
        expect(
          suites.filter(
            (path) => !patterns.some((one) => new RegExp(one).test(path)),
          ),
        ).toEqual([]);
      });
    });
  });
});
