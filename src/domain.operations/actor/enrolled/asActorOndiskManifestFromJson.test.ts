import { MalfunctionError } from 'helpful-errors';
import { getError, given, then, useThen, when } from 'test-fns';

import {
  ACTOR_MANIFEST_CORRUPT_PREFIX,
  asActorOndiskManifestFromJson,
} from './asActorOndiskManifestFromJson';

const asManifest = (raw: string) =>
  asActorOndiskManifestFromJson({
    raw,
    manifestPath: '/repo/.agent/.actors/actor.via.hash=cafe/actor.json',
    exid: 'hash=cafe',
  });

const base = { schemaVersion: 1, brain: 'claude', roles: ['mechanic'] };

describe('asActorOndiskManifestFromJson', () => {
  const valid: Array<{
    description: string;
    given: Record<string, unknown>;
    expected: ReturnType<typeof asActorOndiskManifestFromJson>;
  }> = [
    {
      description: 'a plain record: no delta, not curated',
      given: base,
      expected: {
        brain: 'claude',
        roles: ['mechanic'],
        rolesDelta: null,
        rolesCurated: false,
      },
    },
    {
      description: 'a delta record keeps its delta',
      given: { ...base, rolesDelta: ['-driver'] },
      expected: {
        brain: 'claude',
        roles: ['mechanic'],
        rolesDelta: ['-driver'],
        rolesCurated: false,
      },
    },
    {
      description: 'the repo actor record keeps its rolesCurated flag',
      given: { ...base, rolesDelta: null, rolesCurated: true },
      expected: {
        brain: 'claude',
        roles: ['mechanic'],
        rolesDelta: null,
        rolesCurated: true,
      },
    },
    {
      description: 'an older record with no schema version is accepted',
      given: { brain: 'claude', roles: [] },
      expected: {
        brain: 'claude',
        roles: [],
        rolesDelta: null,
        rolesCurated: false,
      },
    },
  ];
  valid.forEach((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      then('it reads as declared', () => {
        expect(asManifest(JSON.stringify(thisCase.given))).toEqual(
          thisCase.expected,
        );
      });
    }),
  );

  const corrupt: Array<{
    description: string;
    raw: string;
    expected: string;
  }> = [
    {
      description: 'text that is not json',
      raw: '{ not json',
      expected: 'not valid JSON',
    },
    {
      description: 'the json literal null',
      raw: 'null',
      expected: 'not an object',
    },
    { description: 'a json array', raw: '[]', expected: 'not an object' },
    {
      description: 'a schema version that is a string',
      raw: JSON.stringify({ ...base, schemaVersion: '2' }),
      expected: 'schemaVersion is not a number',
    },
    {
      description: 'a schema version from the future',
      raw: JSON.stringify({ ...base, schemaVersion: 9999 }),
      expected: 'newer schema',
    },
    {
      description: 'an absent brain',
      raw: JSON.stringify({ schemaVersion: 1, roles: [] }),
      expected: 'brain or roles is absent',
    },
    {
      description: 'roles that hold a number',
      raw: JSON.stringify({ ...base, roles: ['mechanic', 7] }),
      expected: 'roles holds a value that is not a slug',
    },
    {
      description: 'a delta that is not a list of tokens',
      raw: JSON.stringify({ ...base, rolesDelta: ['-driver', null] }),
      expected: 'rolesDelta is not a list of role tokens',
    },
    {
      description: 'a rolesCurated flag that is not a boolean',
      raw: JSON.stringify({ ...base, rolesCurated: 'true' }),
      expected: 'rolesCurated is not a boolean',
    },
  ];
  corrupt.forEach((thisCase, index) =>
    given(`[case${valid.length + index + 1}] ${thisCase.description}`, () => {
      when('[t0] the record is read', () => {
        // one read, shared by each then; wrapped, since a proxied Error hides its message
        const result = useThen('it fails', async () => ({
          error: await getError(async () => asManifest(thisCase.raw)),
        }));

        then('it fails loud, and names the fault', () => {
          expect(result.error).toBeInstanceOf(MalfunctionError);
          expect(result.error.message).toContain(thisCase.expected);
        });

        then(
          'a corrupt verdict carries the shared prefix, and a future schema does not',
          () => {
            // the repo actor record read parts corrupt (exit 2) from newer (exit 1) by this prefix
            expect(
              result.error.message.includes(ACTOR_MANIFEST_CORRUPT_PREFIX),
            ).toEqual(thisCase.expected !== 'newer schema');
          },
        );

        then('the error names a hint', () => {
          expect(result.error.message).toContain('"hint"');
        });
      });
    }),
  );

  given(
    `[case${valid.length + corrupt.length + 1}] text that is not json`,
    () => {
      then(
        'the parse error rides as the cause, so a reader sees where it broke',
        async () => {
          const error = await getError(async () => asManifest('{ not json'));
          expect(error).toBeInstanceOf(MalfunctionError);
          const cause = 'cause' in error ? error.cause : null;
          expect(cause).toBeInstanceOf(SyntaxError);
        },
      );
    },
  );
});
