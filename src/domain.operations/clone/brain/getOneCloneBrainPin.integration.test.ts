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
import { setCloneBrainPin } from './setCloneBrainPin';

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

    when('[t2] the pin file holds bad json', () => {
      then('the read fails loud, never reads as unpinned', async () => {
        writeFileSync(getCloneBrainPinPath({ clone: scene.clone }), '{oops');
        const error = await getError(async () =>
          getOneCloneBrainPin({ clone: scene.clone }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
        expect(error.message).toContain('bad json');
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
        expect(error.message).toContain('lacks a required field');
        delCloneBrainPin({ clone: scene.clone });
      });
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
