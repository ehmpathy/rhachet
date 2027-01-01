import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GATES = join(__dirname, '../../../../bin/hooks.dispatch/gates.sh');

/** one rule with no gate, that is over by now, at a clock of our own */
const DRIVER = `
__rhx_dispatch_functions=()
source "$1"
__rhx_dispatch_now() { __rhx_dispatch_at="$AT"; }
__rhx_dispatch_aid=x
__rhx_dispatch_base="$BASE"
__rhx_dispatch_wd=''
__rhx_dispatch_owed=''
__rhx_dispatch_cause=absent
__rhx_dispatch_trigg="$TRIGG"
__rhx_dispatch_address[0]='skill://repo=.this/role=any/skill=tide.guard'
__rhx_dispatch_role[0]='.this/any'
__rhx_dispatch_command[0]="$COMMAND"
__rhx_dispatch_lacks[0]="$LACKS"
__rhx_dispatch_bare[0]=1
__rhx_dispatch_began[0]=1000000
( exit 2 ) &
__rhx_dispatch_pid[0]=$!
__rhx_dispatch_rules_over
printf '%s' "$__rhx_dispatch_owed"
`;

/** the facts behind each of the dispatcher's lines on the list, by its name there */
const FACTS = {
  'ended, in no clone': {
    AT: '2500000',
    TRIGG: 'brain.onTool',
    COMMAND: 'npx rhx tide.guard',
    LACKS: 'no-node',
  },
  'timedout, a tab and a percent in its call': {
    AT: '6000000',
    TRIGG: 'brain.onStop',
    COMMAND: 'npx rhx tide.guard --at 5% --by\tkai',
    LACKS: 'arch',
    RHACHET_CLONE_SERIAL: '1a2b3c4d-0000-4000-8000-000000000001',
  },
};

describe('hooks.dispatch/gates.sh, its lines for a settler', () => {
  const scene = useBeforeAll(async () => ({
    dir: genTempDir({ slug: 'dispatch-jobs' }),
  }));

  given('[case1] the list that the settler’s own reader is judged by', () => {
    const listed = readFileSync(
      join(__dirname, '../../../.test/assets/mech/settleJobs.tsv'),
      'utf8',
    )
      .split('\n')
      .filter((line) => line.startsWith('dispatcher\t'))
      .flatMap((line) => {
        const [, name = '', said = ''] = line.split('\t');
        return [{ name, line: said.replace(/<tab>/g, '\t') }];
      });

    when('[t0] each such rule is over', () => {
      then('the list has each of them, and no other', () => {
        expect(listed.flatMap((one) => [one.name])).toEqual(Object.keys(FACTS));
      });
      Object.entries(FACTS).forEach(([name, facts], index) =>
        then(`its line is the one on the list: ${name}`, () => {
          const base = join(scene.dir, `${index}.`);
          if (name.startsWith('timedout'))
            writeFileSync(`${base}0.timeout`, '');
          const said = spawnSync('bash', ['-c', DRIVER, 'driver', GATES], {
            env: { PATH: process.env.PATH, BASE: base, ...facts },
          });
          expect(said.stderr.toString('utf8')).toEqual('');
          expect(said.stdout.toString('utf8')).toEqual(
            `${listed.find((one) => one.name === name)?.line}\n`,
          );
        }),
      );
    });
  });
});
