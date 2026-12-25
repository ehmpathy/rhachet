import { MalfunctionError } from 'helpful-errors';
import {
  genTempDir,
  getError,
  given,
  then,
  useBeforeAll,
  when,
} from 'test-fns';
import { getUuid } from 'uuid-fns';

import { genSampleCloneBrainPin } from '@src/.test/assets/genSampleCloneBrainPin';
import { genSampleCloneOndisk } from '@src/.test/assets/genSampleCloneOndisk';

import { writeFileSync } from 'node:fs';
import { getOneCloneByRef } from '../getOneCloneByRef';
import { delCloneBrainPin } from './delCloneBrainPin';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';
import { getOneCloneBrainPin } from './getOneCloneBrainPin';
import { getOneCloneBrainPinBySlug } from './getOneCloneBrainPinBySlug';
import { getOneCloneBrainPinRecord } from './getOneCloneBrainPinRecord';
import { setCloneBrainPin } from './setCloneBrainPin';
import { setCloneBrainPinRestored } from './setCloneBrainPinRestored';

const pin = genSampleCloneBrainPin();

describe('clone brain pin (integration)', () => {
  given('[case1] a clone on disk', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'clone-brain-pin' });
      const fixture = await genSampleCloneOndisk({
        repoPath,
        serial: getUuid(),
        slug: 'seat',
      });
      const clone = getOneCloneByRef({
        repoPath,
        ref: { by: 'serial', serial: fixture.serial },
      });
      if (!clone)
        throw new MalfunctionError('fixture clone not found by serial', {
          serial: fixture.serial,
          hint: 'genSampleCloneOndisk wrote no clone for this serial; check its .serials/ index write',
        });
      return { repoPath, fixture, clone };
    });

    when('[t0] no pin was ever set', () => {
      then('the read returns null', () => {
        expect(getOneCloneBrainPin({ clone: scene.clone })).toBeNull();
      });
    });

    when('[t1] a pin is set, read, and lifted', () => {
      then('the read returns what was set', () => {
        setCloneBrainPin({ clone: scene.clone, pin });
        expect(getOneCloneBrainPin({ clone: scene.clone })).toEqual(pin);
      });
      then('the pin file sits in the clone dir', () => {
        expect(getCloneBrainPinPath({ clone: scene.clone })).toEqual(
          `${scene.fixture.cloneDir}/brain.pin.json`,
        );
      });
      then('the read by slug finds the same pin', () => {
        expect(
          getOneCloneBrainPinBySlug({ repoPath: scene.repoPath, slug: 'seat' }),
        ).toEqual(pin);
      });
      then('a lift clears it, and a second lift is a no-op', () => {
        delCloneBrainPin({ clone: scene.clone });
        delCloneBrainPin({ clone: scene.clone });
        expect(getOneCloneBrainPin({ clone: scene.clone })).toBeNull();
      });
    });

    when('[t2] the pin file has bad json', () => {
      then('the read fails loud, never reads as unpinned', async () => {
        writeFileSync(getCloneBrainPinPath({ clone: scene.clone }), '{oops');
        const error = await getError(async () =>
          getOneCloneBrainPin({ clone: scene.clone }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('is corrupt: bad json');
        expect(
          error instanceof MalfunctionError ? error.metadata?.hint : null,
        ).toEqual(
          'lift the pin to clear it: rhx clone brain unpin --clone @:seat',
        );
      });
      then('the record read names it corrupt, so unpin can clear it', () => {
        expect(getOneCloneBrainPinRecord({ clone: scene.clone })).toEqual({
          status: 'corrupt',
          why: 'bad json',
          parsed: null,
        });
        delCloneBrainPin({ clone: scene.clone });
      });
    });

    when('[t3] the pin file lacks a field', () => {
      then('the read fails loud', async () => {
        writeFileSync(
          getCloneBrainPinPath({ clone: scene.clone }),
          JSON.stringify({ choice: 'opus', by: 'human' }),
        );
        const error = await getError(async () =>
          getOneCloneBrainPin({ clone: scene.clone }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain(
          'clone brain.pin.json is corrupt: a required field is absent',
        );
        expect(
          error instanceof MalfunctionError ? error.metadata?.hint : null,
        ).toEqual(
          'lift the pin to clear it: rhx clone brain unpin --clone @:seat',
        );
        delCloneBrainPin({ clone: scene.clone });
      });
    });

    when('[t4] the pin file is literal json null', () => {
      then(
        'the read fails loud with the MalfunctionError, never a TypeError',
        async () => {
          writeFileSync(getCloneBrainPinPath({ clone: scene.clone }), 'null');
          const error = await getError(async () =>
            getOneCloneBrainPin({ clone: scene.clone }),
          );
          expect(error).toBeInstanceOf(MalfunctionError);
          expect(error.message).toContain('a required field is absent');
        },
      );
      then(
        'the read by slug skips it, so a courtesy notice never aborts a spawn',
        () => {
          expect(
            getOneCloneBrainPinBySlug({
              repoPath: scene.repoPath,
              slug: 'seat',
            }),
          ).toBeNull();
          delCloneBrainPin({ clone: scene.clone });
        },
      );
    });

    when('[t4b] the pin file has a since that is no iso timestamp', () => {
      then('the record read names it corrupt, never throws', () => {
        writeFileSync(
          getCloneBrainPinPath({ clone: scene.clone }),
          JSON.stringify({ choice: 'opus', since: 'yesterday', by: 'human' }),
        );
        expect(getOneCloneBrainPinRecord({ clone: scene.clone })).toEqual({
          status: 'corrupt',
          why: 'since is not an iso timestamp',
          parsed: { choice: 'opus', since: 'yesterday', by: 'human' },
        });
      });
      then('the read fails loud with the unpin hint', async () => {
        const error = await getError(async () =>
          getOneCloneBrainPin({ clone: scene.clone }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain(
          'clone brain.pin.json is corrupt: since is not an iso timestamp',
        );
        expect(
          error instanceof MalfunctionError ? error.metadata?.hint : null,
        ).toEqual(
          'lift the pin to clear it: rhx clone brain unpin --clone @:seat',
        );
      });
      then('the read by slug skips it, so a spawn never aborts', () => {
        expect(
          getOneCloneBrainPinBySlug({ repoPath: scene.repoPath, slug: 'seat' }),
        ).toBeNull();
        delCloneBrainPin({ clone: scene.clone });
      });
    });

    when('[t5] a failed set restores the prior pin', () => {
      const pinWritten = genSampleCloneBrainPin({ choice: 'haiku' });
      then(
        'with the record this set wrote still in place, the prior pin returns',
        () => {
          setCloneBrainPin({ clone: scene.clone, pin });
          setCloneBrainPin({ clone: scene.clone, pin: pinWritten });
          const result = setCloneBrainPinRestored({
            clone: scene.clone,
            pinPrior: pin,
            pinWritten,
          });
          expect(result).toEqual({ restored: true });
          expect(getOneCloneBrainPin({ clone: scene.clone })).toEqual(pin);
        },
      );
      then(
        'with an unpinned prior, the restore deletes the pin it wrote',
        () => {
          setCloneBrainPin({ clone: scene.clone, pin: pinWritten });
          const result = setCloneBrainPinRestored({
            clone: scene.clone,
            pinPrior: null,
            pinWritten,
          });
          expect(result).toEqual({ restored: true });
          expect(getOneCloneBrainPin({ clone: scene.clone })).toBeNull();
        },
      );
      then(
        'after a peer unpin, the restore leaves the lifted pin lifted',
        () => {
          setCloneBrainPin({ clone: scene.clone, pin: pinWritten });
          delCloneBrainPin({ clone: scene.clone });
          const result = setCloneBrainPinRestored({
            clone: scene.clone,
            pinPrior: pin,
            pinWritten,
          });
          expect(result).toEqual({ restored: false });
          expect(getOneCloneBrainPin({ clone: scene.clone })).toBeNull();
        },
      );
      then(
        'after a peer re-pin, the restore leaves the peer pin in place',
        () => {
          const pinPeer = genSampleCloneBrainPin({ choice: 'sonnet' });
          setCloneBrainPin({ clone: scene.clone, pin: pinPeer });
          const result = setCloneBrainPinRestored({
            clone: scene.clone,
            pinPrior: null,
            pinWritten,
          });
          expect(result).toEqual({ restored: false });
          expect(getOneCloneBrainPin({ clone: scene.clone })).toEqual(pinPeer);
          delCloneBrainPin({ clone: scene.clone });
        },
      );
    });
  });

  given('[case2] a slug no clone answers to', () => {
    then('the read by slug returns null', () => {
      const repoPath = genTempDir({ slug: 'clone-brain-pin-none' });
      expect(getOneCloneBrainPinBySlug({ repoPath, slug: 'ghost' })).toBeNull();
      expect(getOneCloneBrainPinBySlug({ repoPath, slug: null })).toBeNull();
    });
  });
});
