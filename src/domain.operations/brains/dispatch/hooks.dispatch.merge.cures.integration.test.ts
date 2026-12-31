import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MERGE = join(__dirname, '../../../../bin/hooks.dispatch/merge.sh');

/**
 * .what = one guard whose denial is ours, put to `mech cures` by `merge.sh` alone
 *
 * .note = `timeout` is a function here: it records what the aid would be asked, then lifts
 */
const DRIVER = `
__rhx_dispatch_functions=()
source "$1"
timeout() { shift 4; printf '%s\\n' "$@" > "\${BASE}asked"; return 0; }
__rhx_dispatch_base="$BASE"
__rhx_dispatch_n=1
__rhx_dispatch_aid=aid
__rhx_dispatch_aid_wait=5
__rhx_dispatch_trigg='brain.onTool/filter=Bash/when=before'
__rhx_dispatch_ours[0]="$OURS"
__rhx_dispatch_address[0]="$ADDRESS"
__rhx_dispatch_role[0]="$ROLE"
__rhx_dispatch_cures_asked
printf '%s' "$__rhx_dispatch_lifted"
`;

const CASES = [
  {
    description: 'one with an address is asked of by it',
    given: {
      ours: 'broke',
      address: 'skill://repo=surfschool/role=surfer/skill=guard',
      role: 'surfschool/surfer',
    },
    expect: {
      guard: 'skill://repo=surfschool/role=surfer/skill=guard=broke',
      lifted: '1',
    },
  },
  {
    description:
      'a plain command from before the upgrade, with no address yet, is asked of by its role',
    given: { ours: 'broke', address: '', role: 'surfschool/surfer' },
    expect: {
      guard: 'shell://repo=surfschool/role=surfer/call=00000000=broke',
      lifted: '1',
    },
  },
  {
    description: 'one of no role has naught to ask of, so its denial stands',
    given: { ours: 'broke', address: '', role: '' },
    expect: { guard: null, lifted: '0' },
  },
  {
    description: 'its own no is never asked of',
    given: { ours: '', address: '', role: 'surfschool/surfer' },
    expect: { guard: null, lifted: '0' },
  },
];

describe('hooks.dispatch/merge.sh, the cures', () => {
  given('[case1] a guard that denied a call', () => {
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        const scene = useBeforeAll(async () => {
          const base = join(genTempDir({ slug: 'dispatch-cures' }), 'x.');
          writeFileSync(`${base}in`, '{}');
          writeFileSync(`${base}asked`, '');
          const ran = spawnSync('bash', ['-c', DRIVER, 'driver', MERGE], {
            env: {
              PATH: process.env.PATH,
              BASE: base,
              OURS: thisCase.given.ours,
              ADDRESS: thisCase.given.address,
              ROLE: thisCase.given.role,
            },
          });
          const asked = readFileSync(`${base}asked`, 'utf8').split('\n');
          const at = asked.indexOf('--guard');
          return {
            lifted: String(ran.stdout),
            stderr: String(ran.stderr),
            guard: at === -1 ? null : (asked[at + 1] ?? null),
          };
        });

        then('the cures are asked for it, or are not', () => {
          expect(scene.stderr).toEqual('');
          expect(scene.guard).toEqual(thisCase.expect.guard);
          expect(scene.lifted).toEqual(thisCase.expect.lifted);
        });
      }),
    );
  });

  given('[case2] the address that stands in', () => {
    when('[t0] `mech cures` reads it', () => {
      then('it names the role, which is what the cures go by', () => {
        const address = 'shell://repo=surfschool/role=surfer/call=00000000';
        expect(asMechOfAddress({ address })).toMatchObject({
          repo: 'surfschool',
          role: 'surfer',
        });
      });
    });
  });
});
