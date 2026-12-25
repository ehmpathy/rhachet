import { ConstraintError, MalfunctionError } from 'helpful-errors';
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

import { existsSync, writeFileSync } from 'node:fs';
import { getOneCloneByRef } from '../getOneCloneByRef';
import { delCloneBrainPinUnderLock } from './delCloneBrainPinUnderLock';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';
import { setCloneBrainPin } from './setCloneBrainPin';
import { withCloneBrainPinGate } from './withCloneBrainPinGate';

describe('delCloneBrainPinUnderLock (integration)', () => {
  given('[case1] a clone on disk', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'clone-brain-unpin' });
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
      return { clone };
    });

    // a swap through the gate, the same path `clone say` takes
    const sayToSeat = (input: { message: string }): Promise<'sent'> =>
      withCloneBrainPinGate(
        { clone: scene.clone, message: input.message, pinGate: 'refuse-swap' },
        async () => 'sent' as const,
      );

    when(
      '[t0] the full cycle: pin set, swap refused, unpin, swap allowed',
      () => {
        then('each step answers as the pin dictates', async () => {
          // pin set
          setCloneBrainPin({
            clone: scene.clone,
            pin: genSampleCloneBrainPin(),
          });

          // swap refused
          const refused = await getError(
            sayToSeat({ message: '/model haiku' }),
          );
          expect(refused).toBeInstanceOf(ConstraintError);

          // unpin: names the pin it lifted, and the file is gone
          const { pinPrior } = await delCloneBrainPinUnderLock({
            clone: scene.clone,
          });
          expect(pinPrior.status).toEqual('pinned');
          expect(
            existsSync(getCloneBrainPinPath({ clone: scene.clone })),
          ).toEqual(false);

          // swap allowed
          expect(await sayToSeat({ message: '/model haiku' })).toEqual('sent');
        });
      },
    );

    when('[t1] an unpin on an unpinned seat', () => {
      then('it is a no-op that reads absent', async () => {
        const { pinPrior } = await delCloneBrainPinUnderLock({
          clone: scene.clone,
        });
        expect(pinPrior.status).toEqual('absent');
      });
    });

    when('[t2] an unpin over a corrupt pin record', () => {
      then('it reads corrupt and clears the record', async () => {
        setCloneBrainPin({ clone: scene.clone, pin: genSampleCloneBrainPin() });
        writeFileSync(
          getCloneBrainPinPath({ clone: scene.clone }),
          '{ not json',
        );
        const { pinPrior } = await delCloneBrainPinUnderLock({
          clone: scene.clone,
        });
        expect(pinPrior.status).toEqual('corrupt');
        expect(
          existsSync(getCloneBrainPinPath({ clone: scene.clone })),
        ).toEqual(false);
      });
    });
  });
});
