import { ROLE_TRIGG_KINDS } from '@src/domain.objects/RoleTrigg';

import { spawnSync } from 'node:child_process';
import {
  asMechGateArgs,
  type MechGateAsk,
  type MechGateTrigg,
} from './asMechGateArgs';
import { asMechGatePieces } from './asMechGatePieces';
import { getOneMechGatePath } from './getOneMechGatePath';
import { MECH_GATE_FLAGS } from './MECH_GATE_FLAGS';

const CALL: MechGateAsk = {
  tree: '/tmp',
  skill: 'skill://repo=.this/role=any/skill=say.hello',
  trigg: { kind: 'call' },
  clone: null,
  words: 'stderr',
  how: { kind: 'start', command: ['bash', '-c', 'echo --words'] },
};
const OF_TRIGG = {
  invoke: 'rhx wax.board --coat 2',
  role: { repo: 'surfschool', role: 'surfer' },
};
const HOOK: MechGateTrigg = {
  ...OF_TRIGG,
  kind: 'hook',
  address: 'hook://brain.onTool',
  hook: 'plain',
  timeout: 'PT1M',
  within: 'PT0.25S',
  dir: null,
};

/** an invocation with each flag that its kind of trigg may have */
const TRIGGS: Record<keyof typeof MECH_GATE_FLAGS, MechGateTrigg[]> = {
  any: [],
  call: [{ kind: 'call' }],
  cron: [
    { ...OF_TRIGG, kind: 'cron', address: 'cron://PT1H', trigg8: '5c1f09aa' },
  ],
  sock: [
    {
      ...OF_TRIGG,
      kind: 'sock',
      address: 'sock://github.events',
      trigg8: '5c1f09aa',
      strikes: 'no',
    },
  ],
  hook: [
    { ...HOOK, dir: { shell: '/tmp/a b' } },
    { ...HOOK, dir: { under: '/tmp/a b' } },
  ],
};
const KINDS = ['call', ...ROLE_TRIGG_KINDS] as const;

/**
 * .what = the real gate's word on a line
 *
 * .note = it reads the line before all else, and with no runtime dir it can start naught. so a line it
 *   can read ends in `no-runtime-dir`, and any other in `flags`
 */
const getOneVerdict = (args: string[]): string[] => {
  const { stderr, output } = spawnSync(getOneMechGatePath().path ?? '', args, {
    env: { ...process.env, XDG_RUNTIME_DIR: '/proc/no-such-dir' },
    stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'],
    timeout: 5000,
  });

  // by its own pipe there is a word per line, and no head before it
  const byPipe = String(output[4] ?? '')
    .split('\n')
    .filter((word) => word.length > 0);
  return [...asMechGatePieces({ stderr }).verdicts, ...byPipe];
};
const READ = ['unable no-runtime-dir'];
const REFUSED = ['unable flags'];

const getAllFlagsIn = (args: string[]): string[] =>
  args
    .slice(0, args.includes('--') ? args.indexOf('--') : args.length)
    .filter((word) => word.startsWith('--'))
    .flatMap((word) => [word.slice(2)]);

describe('asMechGateArgs', () => {
  test('a direct call, as it is typed', () => {
    expect(asMechGateArgs(CALL)).toEqual([
      'start',
      '--tree',
      '/tmp',
      '--skill',
      'skill://repo=.this/role=any/skill=say.hello',
      '--words',
      '--trigg',
      'call',
      '--invoke',
      '-',
      '--',
      'bash',
      '-c',
      'echo --words',
    ]);
  });

  test('a hook that is joined: its spans are seconds, and its words go by two pipes', () => {
    const args = asMechGateArgs({
      ...CALL,
      trigg: { ...HOOK, dir: { shell: '/tmp/a b' } },
      clone: 'd0a1',
      words: { say: 3, verdict: 4 },
      how: { kind: 'join', pid: 4242, go: '/tmp/go' },
    });
    expect(args.join(' ')).toEqual(
      [
        'join --tree /tmp --skill skill://repo=.this/role=any/skill=say.hello',
        '--clone d0a1 --say 3 --verdict 4 --trigg hook://brain.onTool',
        '--invoke rhx wax.board --coat 2 --role surfschool/surfer',
        '--plain --timeout 60 --within 0.25 --shell /tmp/a b',
        '--pid 4242 --go /tmp/go',
      ].join(' '),
    );
  });

  test('a guard is said by no flag, and so is a try that may strike', () => {
    const guard = asMechGateArgs({
      ...CALL,
      trigg: { ...HOOK, hook: 'guard', timeout: null, within: null },
    });
    for (const flag of ['--plain', '--timeout', '--within', '--strikes'])
      expect(guard).not.toContain(flag);
    const [sock] = TRIGGS.sock;
    if (sock?.kind !== 'sock') throw new Error('the sample has a sock');
    expect(
      asMechGateArgs({ ...CALL, trigg: { ...sock, strikes: 'yes' } }),
    ).not.toContain('--strikes');
  });

  for (const kind of KINDS) {
    test(`${kind}: each flag of the table is written, and the gate reads the line`, () => {
      const written = new Set<string>();
      for (const trigg of TRIGGS[kind])
        for (const words of ['stderr', { say: 3, verdict: 4 }] as const) {
          const args = asMechGateArgs({ ...CALL, trigg, words, clone: 'd0a1' });
          for (const flag of getAllFlagsIn(args)) written.add(flag);
          expect(getOneVerdict(args)).toEqual(READ);
        }
      const fits: string[] = [
        ...MECH_GATE_FLAGS.any,
        ...MECH_GATE_FLAGS[kind],
      ].filter((flag) => kind !== 'call' || flag !== 'role');
      expect([...written].sort()).toEqual(fits.sort());
    });

    test(`${kind}: the gate refuses each flag of another kind, and one it doesn't know`, () => {
      const own: readonly string[] = MECH_GATE_FLAGS[kind];
      const [trigg = { kind: 'call' }] = TRIGGS[kind];
      const [mode = '', ...rest] = asMechGateArgs({ ...CALL, trigg });
      const others = Array.from(KINDS, (one) => MECH_GATE_FLAGS[one])
        .flat()
        .filter((flag) => !own.includes(flag));
      expect(others.length).toBeGreaterThan(0);
      for (const flag of [...others, 'colour']) {
        const words = flag === 'plain' ? ['--plain'] : [`--${flag}`, 'no'];
        expect([flag, getOneVerdict([mode, ...words, ...rest])]).toEqual([
          flag,
          REFUSED,
        ]);
      }
    });
  }

  test('one that is joined is read as well', () => {
    const args = asMechGateArgs({
      ...CALL,
      trigg: HOOK,
      how: { kind: 'join', pid: 4242, go: '/tmp/go' },
    });
    expect(getOneVerdict(args)).toEqual(READ);
  });
});
