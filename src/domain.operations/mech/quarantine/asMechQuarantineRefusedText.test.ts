import { asIsoTimeStamp } from 'iso-time';
import { given, then, useThen, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import type { MechQuarantineMarker } from '@src/access/daos/daoMechQuarantineOrder';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import type { RoleHomeRepo } from '@src/domain.operations/role/getOneRoleHomeRepo';

import { asMechQuarantineRefusedText } from './asMechQuarantineRefusedText';

const HELLO = 'skill://repo=.this/role=any/skill=say.hello';
const CLONE = '1a2b3c4d-0000-4000-8000-000000000001';
const REACH = { skill: HELLO, trigg: 'call', clone: null };
const strikes = [
  genSampleMechStrike({ at: '14:00' }),
  {
    ...genSampleMechStrike({ at: '14:01' }),
    kind: 'orphan' as const,
    left: ['sleep 30'],
  },
  genSampleMechStrike({ at: '14:02', used: 'PT2S' }),
];
const strikesOfBox = [
  {
    ...genSampleMechStrike({ at: '14:01' }),
    kind: 'box' as const,
    key: 'proc.depth' as const,
    used: 'TASK 41' as const,
    limit: { value: 'TASK 40' as const, from: 'skill' as const },
  },
];

const getText = (input: {
  skill?: string;
  of: 'tree' | 'grove';
  trigg?: string;
  reach?: Partial<NonNullable<MechQuarantineMarker['reach']>>;
  grounds: MechQuarantineOrder['grounds'] | null;
  by?: string;
  home?: RoleHomeRepo;
}): string => {
  const trigg = input.trigg ?? 'call';
  const reach = { ...REACH, trigg, ...input.reach };
  const tree = input.of === 'tree' ? '/a/tree' : null;
  return asMechQuarantineRefusedText({
    skill: input.skill ?? HELLO,
    trigg,
    call: 'rhx say.hello --loud',
    tree: '/a/tree',
    home: input.home ?? { kind: 'here' },
    marker: {
      path: '/a/tree/.agent/.cache/mech/quarantine/x.json',
      place: tree === null ? { kind: 'grove' } : { kind: 'tree', tree },
      reach: input.grounds ? reach : null,
      order:
        input.grounds &&
        new MechQuarantineOrder({
          ...reach,
          tree,
          set: {
            occurredAt: asIsoTimeStamp('2026-12-29T14:02:00.000Z'),
            by: { actor: null, clone: input.by ?? null },
          },
          grounds: input.grounds,
          liftedBefore: null,
        }),
    },
  });
};

describe('asMechQuarantineRefusedText', () => {
  given('[case1] a call that a quarantine turned away', () => {
    const SETS = [
      ['three strikes', { of: 'tree', grounds: { strikes } }],
      [
        'strikes of a keeper’s box',
        { of: 'tree', grounds: { strikes: strikesOfBox } },
      ],
      [
        'a clone, by hand, for each skill on this trigg',
        {
          of: 'tree',
          reach: { skill: null },
          grounds: { reason: 'the net is down' },
          by: CLONE,
        },
      ],
      [
        'a person, for the whole box, on every trigg',
        {
          of: 'grove',
          reach: { trigg: null },
          grounds: { reason: 'it eats the disk' },
        },
      ],
      [
        'hand, for one clone alone',
        {
          of: 'tree',
          reach: { clone: CLONE },
          grounds: { reason: 'it loops' },
        },
      ],
      ['a marker that no one can read', { of: 'tree', grounds: null }],
    ] as const;
    for (const [index, [title, input]] of SETS.entries())
      when(`[t${index}] it was set by ${title}`, () => {
        then('it says who, since when, why, and how to lift it', () => {
          expect(
            getText({
              ...input,
              grounds:
                input.grounds && 'strikes' in input.grounds
                  ? { strikes: [...input.grounds.strikes] }
                  : input.grounds,
            })

              // which minute it was is told by the strikes' own order; no clock is kept in a file (husky)
              .replace(/T\d\d:(\d\d):\d\dZ/g, 'T[time, minute $1]'),
          ).toMatchSnapshot();
        });
      });
  });

  given('[case2] a quarantine that strikes set, of a package’s skill', () => {
    when('[t0] the call is refused', () => {
      const said = useThen('it is put in words', async () => ({
        text: getText({
          of: 'tree',
          home: { kind: 'package', from: 'surfschool/roles' },
          grounds: {
            strikes: strikesOfBox.flatMap((one) => [
              {
                ...one,
                limit: { ...one.limit, from: 'role.per.maximum' as const },
              },
            ]),
          },
        }),
      }));

      then('[g003] it leads with the cost, then the repo, then the del', () => {
        const [cost, repo, del] = [
          'see rhx roles mech cost --skill say.hello',
          'surfschool/roles',
          'rhx roles mech quarantine del --skill',
        ].flatMap((words) => [said.text.indexOf(words)]);
        expect(repo).toBeGreaterThan(0);
        expect(cost).toBeGreaterThan(repo ?? 0);
        expect(del).toBeGreaterThan(cost ?? 0);
      });

      then('[g003] at its role’s maximum, it names no raise here', () => {
        expect(said.text).toContain(
          "at its role's maximum already, and that is set in surfschool/roles",
        );
        expect(said.text).not.toContain('raise');
      });
    });
  });

  given('[case3] a hook that a quarantine turned away', () => {
    when('[t0] its marker can be read, and when it cannot', () => {
      then('the dispatcher is who refused it, and not rhx', () => {
        for (const grounds of [{ reason: 'it loops' }, null])
          expect(
            getText({ of: 'tree', trigg: 'hook://brain.onTool', grounds }),
          ).toContain(
            'refused by = brain.hooks.dispatch · this invocation never started',
          );
      });
    });

    when('[t1] its address names it by a hash alone', () => {
      then('its command is beside it', () => {
        expect(
          getText({
            skill: 'shell://repo=.this/role=any/call=0a1b2c3d',
            of: 'tree',
            trigg: 'hook://brain.onTool',
            grounds: { reason: 'it loops' },
          }),
        ).toContain('its call = rhx say.hello --loud');
      });
    });
  });
});
