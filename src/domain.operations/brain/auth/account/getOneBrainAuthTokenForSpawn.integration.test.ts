import { ConstraintError } from 'helpful-errors';
import { getError, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleBrainAuthSceneParked } from '@src/.test/assets/genSampleBrainAuthSceneParked';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { getOneBrainAuthTokenForSpawn } from './getOneBrainAuthTokenForSpawn';
import { getOneBrainAuthHolder } from './holder/getOneBrainAuthHolder';

/**
 * .mock = the oauth provider and the keyrack, via the op's context
 * .why = a real token needs a human at a browser and a seat set aside for tests (F6); the holders
 *   and records are real files in a temp home, written through the real `set` and `use`
 * .real = the seat proof of a spawn on a holder's token, owed with F6
 */

const grove = new BrainAuthScope({ kind: 'grove', ref: null });
const driver2 = new BrainAuthScope({ kind: 'clone', ref: 'driver2' });

describe('getOneBrainAuthTokenForSpawn', () => {
  given('[case1] a at the grove, c at @:driver2 (case=4)', () => {
    const scene = useBeforeAll(async () => {
      const parked = await genSampleBrainAuthSceneParked({
        slug: 'brains-auth-spawn-nearest',
        emails: ['a@example.com', 'c@example.com'],
      });
      await parked.use({ email: 'a@example.com', scope: grove });
      await parked.use({ email: 'c@example.com', scope: driver2 });
      const lookup = (cloneRefs: string[]) =>
        getOneBrainAuthTokenForSpawn(
          {
            owner: null,
            home: parked.home,
            brain: 'claude',
            cwd: parked.home,
            cloneRefs,
            authEmail: null,
            env: {},
            now: parked.now,
          },
          parked.mocked.context,
        );
      return {
        ...parked,
        driver2: await lookup(['driver2']),
        other: await lookup(['reviewer']),
      };
    });

    when('[t0] a spawn of @:driver2 looks up its token', () => {
      then("it takes c's token, from the clone's own holder", () => {
        expect(scene.driver2?.email).toEqual('c@example.com');
        expect(scene.driver2?.token).toEqual(
          scene.mocked.keyrack.get('c@example.com'),
        );
      });
    });

    when('[t1] a spawn of any other clone looks up its token', () => {
      then("it takes a's token, from the grove", () => {
        expect(scene.other?.email).toEqual('a@example.com');
      });
    });
  });

  given('[case2] no holder anywhere', () => {
    when('[t0] a spawn looks up its token', () => {
      then('it finds none, so the clone reads the box login', async () => {
        const parked = await genSampleBrainAuthSceneParked({
          slug: 'brains-auth-spawn-none',
          emails: ['a@example.com'],
        });
        const found = await getOneBrainAuthTokenForSpawn(
          {
            owner: null,
            home: parked.home,
            brain: 'claude',
            cwd: parked.home,
            cloneRefs: [],
            authEmail: null,
            env: {},
            now: parked.now,
          },
          parked.mocked.context,
        );
        expect(found).toBeNull();
      });
    });
  });

  given('[case3] a at the grove, c parked and live (case=14 [t0])', () => {
    when('[t0] a spawn on --auth c@example.com looks up its token', () => {
      const scene = useBeforeAll(async () => {
        const parked = await genSampleBrainAuthSceneParked({
          slug: 'brains-auth-spawn-override',
          emails: ['a@example.com', 'c@example.com'],
        });
        await parked.use({ email: 'a@example.com', scope: grove });
        const found = await getOneBrainAuthTokenForSpawn(
          {
            owner: null,
            home: parked.home,
            brain: 'claude',
            cwd: parked.home,
            cloneRefs: [],
            authEmail: 'c@example.com',
            env: {},
            now: parked.now,
          },
          parked.mocked.context,
        );
        return { ...parked, found };
      });

      then("it takes c's parked token", () => {
        expect(scene.found?.email).toEqual('c@example.com');
        expect(scene.found?.token).toEqual(
          scene.mocked.keyrack.get('c@example.com'),
        );
      });

      then('no holder is written; the grove still holds a', () => {
        expect(
          getOneBrainAuthHolder({
            home: scene.home,
            brain: 'claude',
            scope: grove,
          })?.email,
        ).toEqual('a@example.com');
      });
    });
  });

  given('[case4] an override that cannot be spawned on (case=14 [t2])', () => {
    const getErrorOfOverride = async (args: {
      slug: string;
      emails: string[];
      lapsesAt?: string;
      locked?: string[];
      revoke?: boolean;
      env?: NodeJS.ProcessEnv;
    }) => {
      const parked = await genSampleBrainAuthSceneParked({
        slug: args.slug,
        emails: args.emails,
        lapsesAt: args.lapsesAt,
        keyrack: { locked: args.locked },
      });
      const tokenC = parked.mocked.keyrack.get('c@example.com');
      if (args.revoke && tokenC)
        parked.mocked.provider.revoke({ token: tokenC });
      return getError(
        getOneBrainAuthTokenForSpawn(
          {
            owner: null,
            home: parked.home,
            brain: 'claude',
            cwd: parked.home,
            cloneRefs: [],
            authEmail: 'c@example.com',
            env: args.env ?? {},
            now: parked.now,
          },
          parked.mocked.context,
        ),
      );
    };

    when('[t0] c is not parked', () => {
      then(
        'it refuses, names the state, and never falls back to a holder',
        async () => {
          const error = await getErrorOfOverride({
            slug: 'brains-auth-spawn-absent',
            emails: ['a@example.com'],
          });
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain(
            'c@example.com cannot be spawned on (not parked)',
          );
          expect(error.message).toContain(
            'rhx brains auth set --account c@example.com',
          );
        },
      );
    });

    when('[t1] c has lapsed', () => {
      then('it refuses as lapsed', async () => {
        const error = await getErrorOfOverride({
          slug: 'brains-auth-spawn-lapsed',
          emails: ['c@example.com'],
          lapsesAt: '2026-01-01T00:00:00.000Z',
        });
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'c@example.com cannot be spawned on (lapsed)',
        );
      });
    });

    when('[t2] c was revoked', () => {
      then('it refuses as revoked', async () => {
        const error = await getErrorOfOverride({
          slug: 'brains-auth-spawn-revoked',
          emails: ['c@example.com'],
          revoke: true,
        });
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'c@example.com cannot be spawned on (revoked)',
        );
      });
    });

    when('[t3] the caller env holds a credential that outranks it', () => {
      then('it refuses as outranked, and names the key', async () => {
        const error = await getErrorOfOverride({
          slug: 'brains-auth-spawn-outranked',
          emails: ['c@example.com'],
          env: { ANTHROPIC_API_KEY: 'sample-not-a-key' },
        });
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          'c@example.com cannot be spawned on (outranked)',
        );
        expect(error.message).toContain('ANTHROPIC_API_KEY');
      });
    });

    when('[t4] c is parked, but the keyrack will not open it', () => {
      then(
        'it refuses as locked, and names the unlock, never the set',
        async () => {
          const error = await getErrorOfOverride({
            slug: 'brains-auth-spawn-locked',
            emails: ['c@example.com'],
            locked: ['c@example.com'],
          });
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain(
            'c@example.com cannot be spawned on (locked)',
          );
          expect(error.message).toContain('rhx keyrack unlock');
          expect(error.message).not.toContain('rhx brains auth set');
        },
      );
    });
  });
});
