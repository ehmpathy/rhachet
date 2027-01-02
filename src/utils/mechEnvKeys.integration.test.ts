import { given, then, when } from 'test-fns';

import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MECH_ENV_KEYS } from './mechEnvKeys';

const ROOT = join(__dirname, '../..');

/** where the names are text: no import can reach these */
const PLACES = [
  'src/domain.operations/mech/invocation/gate/native/src/*.rs',
  'bin/hooks.dispatch.sh',
  'bin/hooks.dispatch/*.sh',
  'bin/mech.refuse.sh',
];

describe('MECH_ENV_KEYS', () => {
  given('[case1] the files that write a name as text', () => {
    when('[t0] each name they write is read', () => {
      then(
        'the gate and the dispatcher write no name that is not one of these',
        () => {
          const files = PLACES.flatMap((place) =>
            globSync(place, { cwd: ROOT }).flatMap((path) => [
              readFileSync(join(ROOT, path), 'utf8'),
            ]),
          );
          const written = files.flatMap(
            (text) =>
              text.match(
                /RHACHET_(MECH_(DIR|GATE|HOOK)|MECH_[A-Z_]+|SOCK_\w+)/g,
              ) ?? [],
          );
          expect(files.length).toBeGreaterThan(10);
          expect(new Set(written)).toContain(MECH_ENV_KEYS.dir);
          expect(new Set(written)).toContain(MECH_ENV_KEYS.gate);
          const known: string[] = Object.values(MECH_ENV_KEYS);
          expect(written.filter((name) => !known.includes(name))).toEqual([]);
        },
      );
    });
  });
});
