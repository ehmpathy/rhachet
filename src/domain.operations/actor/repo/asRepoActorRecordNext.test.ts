import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { asRepoActorRecordNext } from './asRepoActorRecordNext';

const refsLinked = [
  { repo: '.this', role: 'any' },
  { repo: '.this', role: 'persona.carol' },
  { repo: '.this', role: 'keyrack' },
  { repo: 'ehmpathy', role: 'mechanic' },
  { repo: 'bhrain', role: 'driver' },
];
const slugsThis = ['any', 'keyrack', 'persona.carol'];
const slugsKnown = [...slugsThis, 'mechanic', 'driver', 'reviewer'];
const deltasNone = { additions: [], subtractions: [], absolute: null };

const TEST_CASES = [
  {
    description: 'an absent record is created from the seed',
    given: { record: null, deltas: deltasNone },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'CREATED',
      dropped: [],
    },
  },
  {
    description:
      'an uncurated record is re-seeded, and each lens it held is named',
    given: {
      record: {
        roles: ['any', 'driver', 'keyrack', 'mechanic', 'persona.carol'],
        rolesCurated: false,
      },
      deltas: deltasNone,
    },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'RESEEDED',
      dropped: [
        { slug: 'keyrack', cause: 'lens' },
        { slug: 'persona.carol', cause: 'lens' },
      ],
    },
  },
  {
    description: 'a current record is found unchanged, lenses it records kept',
    given: {
      record: {
        roles: ['any', 'driver', 'keyrack', 'mechanic'],
        rolesCurated: true,
      },
      deltas: deltasNone,
    },
    expect: {
      roles: ['any', 'driver', 'keyrack', 'mechanic'],
      effect: 'FOUND',
      dropped: [],
    },
  },
  {
    description:
      'a current record drops a slug that no longer resolves, and names it',
    given: {
      record: {
        roles: ['any', 'driver', 'gone', 'mechanic'],
        rolesCurated: true,
      },
      deltas: deltasNone,
    },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'UPDATED',
      dropped: [{ slug: 'gone', cause: 'absent' }],
    },
  },
  {
    description: '+lens records a .this role',
    given: {
      record: { roles: ['any', 'driver', 'mechanic'], rolesCurated: true },
      deltas: { additions: ['keyrack'], subtractions: [], absolute: null },
    },
    expect: {
      roles: ['any', 'driver', 'keyrack', 'mechanic'],
      effect: 'UPDATED',
      dropped: [],
    },
  },
  {
    description: '-lens drops a .this role',
    given: {
      record: {
        roles: ['any', 'driver', 'keyrack', 'mechanic'],
        rolesCurated: true,
      },
      deltas: { additions: [], subtractions: ['keyrack'], absolute: null },
    },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'UPDATED',
      dropped: [],
    },
  },
  {
    description:
      'an absolute list sets the package slugs and keeps recorded .this slugs',
    given: {
      record: {
        roles: ['any', 'driver', 'keyrack', 'mechanic'],
        rolesCurated: true,
      },
      deltas: { additions: [], subtractions: [], absolute: ['reviewer'] },
    },
    expect: {
      roles: ['any', 'keyrack', 'reviewer'],
      effect: 'UPDATED',
      dropped: [],
    },
  },
  {
    description:
      'an absolute list on a current record records a .this slug it names',
    given: {
      record: { roles: ['any', 'mechanic'], rolesCurated: true },
      deltas: {
        additions: [],
        subtractions: [],
        absolute: ['reviewer', 'persona.carol'],
      },
    },
    expect: {
      roles: ['any', 'persona.carol', 'reviewer'],
      effect: 'UPDATED',
      dropped: [],
    },
  },
  {
    description:
      'an absolute list on an uncurated record drops a hand-named lens (F12)',
    given: {
      record: {
        roles: ['any', 'mechanic', 'persona.carol'],
        rolesCurated: false,
      },
      deltas: {
        additions: [],
        subtractions: [],
        absolute: ['mechanic', 'persona.carol'],
      },
    },
    expect: {
      roles: ['any', 'mechanic'],
      effect: 'RESEEDED',
      dropped: [{ slug: 'persona.carol', cause: 'lens' }],
    },
  },
  {
    description:
      'an absolute list on an absent record drops a hand-named lens, and names it (F12)',
    given: {
      record: null,
      deltas: {
        additions: [],
        subtractions: [],
        absolute: ['mechanic', 'persona.carol'],
      },
    },
    expect: {
      roles: ['any', 'mechanic'],
      effect: 'CREATED',
      dropped: [{ slug: 'persona.carol', cause: 'lens' }],
    },
  },
  {
    description:
      'an absolute list on an uncurated record names a hand-named lens the record lacked (F12)',
    given: {
      record: { roles: ['any', 'mechanic'], rolesCurated: false },
      deltas: {
        additions: [],
        subtractions: [],
        absolute: ['mechanic', 'keyrack', 'persona.carol'],
      },
    },
    expect: {
      roles: ['any', 'mechanic'],
      effect: 'RESEEDED',
      dropped: [
        { slug: 'keyrack', cause: 'lens' },
        { slug: 'persona.carol', cause: 'lens' },
      ],
    },
  },
  {
    description:
      'a hand-named lens that a +x of the same init restores is not named as dropped',
    given: {
      record: null,
      deltas: {
        additions: ['persona.carol'],
        subtractions: [],
        absolute: ['mechanic', 'persona.carol'],
      },
    },
    expect: {
      roles: ['any', 'mechanic', 'persona.carol'],
      effect: 'CREATED',
      dropped: [],
    },
  },
  {
    description: '+lens on an absent record creates the seed with the lens',
    given: {
      record: null,
      deltas: { additions: ['keyrack'], subtractions: [], absolute: null },
    },
    expect: {
      roles: ['any', 'driver', 'keyrack', 'mechanic'],
      effect: 'CREATED',
      dropped: [],
    },
  },
  {
    description:
      'a current record that lacks any gains it while role=any exists',
    given: {
      record: { roles: ['driver', 'mechanic'], rolesCurated: true },
      deltas: deltasNone,
    },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'UPDATED',
      dropped: [],
    },
  },
  {
    description:
      'a package role linked outside init is recorded by the next init (F19)',
    given: {
      record: { roles: ['any', 'mechanic'], rolesCurated: true },
      deltas: deltasNone,
    },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'UPDATED',
      dropped: [],
    },
  },
  {
    description:
      'a .this role linked but unrecorded stays out of the record — it is a lens',
    given: {
      record: { roles: ['any', 'driver', 'mechanic'], rolesCurated: true },
      deltas: deltasNone,
    },
    expect: {
      roles: ['any', 'driver', 'mechanic'],
      effect: 'FOUND',
      dropped: [],
    },
  },
  {
    description: '-pkg drops a linked package role, never re-adopted',
    given: {
      record: { roles: ['any', 'driver', 'mechanic'], rolesCurated: true },
      deltas: { additions: [], subtractions: ['driver'], absolute: null },
    },
    expect: { roles: ['any', 'mechanic'], effect: 'UPDATED', dropped: [] },
  },
  {
    description: 'an absolute list that omits any still keeps any',
    given: {
      record: { roles: ['any', 'mechanic'], rolesCurated: true },
      deltas: { additions: [], subtractions: [], absolute: ['reviewer'] },
    },
    expect: { roles: ['any', 'reviewer'], effect: 'UPDATED', dropped: [] },
  },
  {
    description:
      'a re-seed never names any as dropped, even where any is not linked',
    given: {
      record: { roles: ['any', 'mechanic', 'keyrack'], rolesCurated: false },
      deltas: deltasNone,
      refsLinked: [{ repo: 'ehmpathy', role: 'mechanic' }],
    },
    expect: {
      roles: ['any', 'mechanic'],
      effect: 'RESEEDED',
      dropped: [{ slug: 'keyrack', cause: 'lens' }],
    },
  },
  {
    description:
      'a re-seed with +lens restores it, and never names it as dropped',
    given: {
      record: { roles: ['any', 'mechanic', 'keyrack'], rolesCurated: false },
      deltas: { additions: ['keyrack'], subtractions: [], absolute: null },
    },
    expect: {
      roles: ['any', 'driver', 'keyrack', 'mechanic'],
      effect: 'RESEEDED',
      dropped: [],
    },
  },
];

describe('asRepoActorRecordNext', () => {
  TEST_CASES.map((thisCase) =>
    test(thisCase.description, () => {
      expect(
        asRepoActorRecordNext({
          record: thisCase.given.record,
          refsLinked:
            'refsLinked' in thisCase.given && thisCase.given.refsLinked
              ? thisCase.given.refsLinked
              : refsLinked,
          slugsThis,
          slugsKnown,
          deltas: thisCase.given.deltas,
        }),
      ).toEqual(thisCase.expect);
    }),
  );

  given('[case1] a removal of any', () => {
    when('[t0] the next record is computed', () => {
      then(
        'throws a ConstraintError that names any as always ambient',
        async () => {
          const error = await getError(() =>
            asRepoActorRecordNext({
              record: { roles: ['any', 'mechanic'], rolesCurated: true },
              refsLinked,
              slugsThis,
              slugsKnown,
              deltas: { additions: [], subtractions: ['any'], absolute: null },
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('any cannot be removed');
        },
      );
    });
  });

  given('[case2] an addition no dir or package holds', () => {
    when('[t0] the next record is computed', () => {
      then('throws a ConstraintError that names the role', async () => {
        const error = await getError(() =>
          asRepoActorRecordNext({
            record: { roles: ['any'], rolesCurated: true },
            refsLinked,
            slugsThis,
            slugsKnown,
            deltas: { additions: ['ghost'], subtractions: [], absolute: null },
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('role not found');
      });
    });
  });
});
