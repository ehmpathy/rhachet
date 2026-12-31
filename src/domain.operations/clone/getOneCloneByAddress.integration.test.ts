import { ConstraintError, MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';

import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';

import { getOneCloneByAddress } from './getOneCloneByAddress';

const HINT_OUTSIDE = 'name a clone with `@:<slug>`, or list clones';

describe('getOneCloneByAddress.integration', () => {
  given('[case1] a named clone on disk', () => {
    const scene = useBeforeAll(async () => {
      return await genSampleCloneOndisk({
        repoPath: genTempDir({ slug: 'cloneByAddress-named' }),
        serial: 'ser-self',
        slug: 'driver',
      });
    });

    when('[t0] `@self` is read inside that clone', () => {
      then('it casts to the clone the env serial names', () => {
        const clone = getOneCloneByAddress({
          repoPath: scene.repoPath,
          ref: { by: 'self' },
          self: { serial: 'ser-self', hintOutside: HINT_OUTSIDE },
        });
        expect(clone?.serial).toEqual('ser-self');
        expect(clone?.slug).toEqual('driver');
      });
    });

    when('[t1] `@self` is read outside any clone', () => {
      then(
        'it fails loud as a ConstraintError with the caller hint',
        async () => {
          const error = await getError(() =>
            getOneCloneByAddress({
              repoPath: scene.repoPath,
              ref: { by: 'self' },
              self: { serial: null, hintOutside: HINT_OUTSIDE },
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain(
            '@self names the clone this process runs in, and this process runs in none',
          );
          expect(error).toMatchObject({ metadata: { hint: HINT_OUTSIDE } });
        },
      );
    });

    when('[t2] `@self` is read under a serial that names no clone', () => {
      then(
        'it fails loud as a MalfunctionError, never a lookup of another clone',
        async () => {
          const error = await getError(() =>
            getOneCloneByAddress({
              repoPath: scene.repoPath,
              ref: { by: 'self' },
              self: { serial: 'ser-pruned', hintOutside: HINT_OUTSIDE },
            }),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error).toMatchObject({ metadata: { serial: 'ser-pruned' } });
        },
      );
    });

    when('[t3] a slug is read, whatever the env serial', () => {
      then('it reads the slug, never the self clone', () => {
        const clone = getOneCloneByAddress({
          repoPath: scene.repoPath,
          ref: { by: 'slug', slug: 'driver' },
          self: { serial: null, hintOutside: HINT_OUTSIDE },
        });
        expect(clone?.serial).toEqual('ser-self');
      });

      then('an unknown slug returns null for the caller to refuse', () => {
        const clone = getOneCloneByAddress({
          repoPath: scene.repoPath,
          ref: { by: 'slug', slug: 'ghost' },
          self: { serial: 'ser-self', hintOutside: HINT_OUTSIDE },
        });
        expect(clone).toBeNull();
      });
    });
  });

  given('[case2] a clone already on disk with the slug `self`', () => {
    const scene = useBeforeAll(async () => {
      return await genSampleCloneOndisk({
        repoPath: genTempDir({ slug: 'cloneByAddress-slugself' }),
        serial: 'ser-slugself',
        slug: 'self',
      });
    });

    when('[t0] it is read by its serial', () => {
      then('the serial still reaches it', () => {
        const clone = getOneCloneByAddress({
          repoPath: scene.repoPath,
          ref: { by: 'serial', serial: 'ser-slugself' },
          self: { serial: null, hintOutside: HINT_OUTSIDE },
        });
        expect(clone?.serial).toEqual('ser-slugself');
      });
    });

    when('[t1] `@:self` is read outside any clone', () => {
      then('it names the caller, never the clone with that slug', async () => {
        const error = await getError(() =>
          getOneCloneByAddress({
            repoPath: scene.repoPath,
            ref: { by: 'self' },
            self: { serial: null, hintOutside: HINT_OUTSIDE },
          }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
      });
    });
  });
});
