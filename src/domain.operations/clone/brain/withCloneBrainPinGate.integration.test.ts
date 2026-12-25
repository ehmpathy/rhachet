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

import { writeFileSync } from 'node:fs';
import { getOneCloneByRef } from '../getOneCloneByRef';
import { delCloneBrainPin } from './delCloneBrainPin';
import { getCloneBrainPinPath } from './getCloneBrainPinPath';
import { setCloneBrainPin } from './setCloneBrainPin';
import { withCloneBrainPinGate } from './withCloneBrainPinGate';

/**
 * .what = a dispatch that counts its calls
 * .why = the gate's whole job is whether the dispatch runs, so the count is the proof
 */
const genDispatchCounter = (): {
  calls: number[];
  dispatch: () => Promise<'sent'>;
} => {
  const calls: number[] = [];
  return {
    calls,
    dispatch: async () => {
      calls.push(calls.length + 1);
      return 'sent';
    },
  };
};

describe('withCloneBrainPinGate (integration)', () => {
  given('[case1] a clone on disk', () => {
    const scene = useBeforeAll(async () => {
      const repoPath = genTempDir({ slug: 'clone-brain-gate' });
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

    /**
     * .what = write an unparseable pin file at the clone's pin path
     * .why = proves which branches never read the pin: a read there would throw
     */
    const setPinCorrupt = (): void => {
      setCloneBrainPin({ clone: scene.clone, pin: genSampleCloneBrainPin() });
      writeFileSync(getCloneBrainPinPath({ clone: scene.clone }), '{ not json');
    };

    when('[t0] the owner moves the pin, over a corrupt pin', () => {
      then('the dispatch runs, and the pin is never read', async () => {
        setPinCorrupt();
        const counter = genDispatchCounter();
        const sent = await withCloneBrainPinGate(
          {
            clone: scene.clone,
            message: '/model opus',
            pinGate: 'owner-moves-pin',
          },
          counter.dispatch,
        );
        expect(sent).toEqual('sent');
        expect(counter.calls).toEqual([1]);
      });
    });

    when('[t1] a plain message, over a corrupt pin', () => {
      then('the dispatch runs, and the pin is never read', async () => {
        setPinCorrupt();
        const counter = genDispatchCounter();
        await withCloneBrainPinGate(
          {
            clone: scene.clone,
            message: 'please summarize the diff',
            pinGate: 'refuse-swap',
          },
          counter.dispatch,
        );
        expect(counter.calls).toEqual([1]);
      });
    });

    when('[t2] a brain swap, over a corrupt pin', () => {
      then('it fails loud, and the dispatch never runs', async () => {
        setPinCorrupt();
        const counter = genDispatchCounter();
        const error = await getError(
          withCloneBrainPinGate(
            {
              clone: scene.clone,
              message: '/model opus',
              pinGate: 'refuse-swap',
            },
            counter.dispatch,
          ),
        );
        expect(error).toBeInstanceOf(Error);
        expect(counter.calls).toEqual([]);
      });
    });

    when('[t3] a brain swap on a pinned seat', () => {
      then('it is refused, and the dispatch never runs', async () => {
        setCloneBrainPin({ clone: scene.clone, pin: genSampleCloneBrainPin() });
        const counter = genDispatchCounter();
        const error = await getError(
          withCloneBrainPinGate(
            {
              clone: scene.clone,
              message: '/model haiku',
              pinGate: 'refuse-swap',
            },
            counter.dispatch,
          ),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('pin');
        expect(counter.calls).toEqual([]);
      });
    });

    when('[t4] a brain swap on an unpinned seat', () => {
      then('the dispatch runs', async () => {
        delCloneBrainPin({ clone: scene.clone });
        const counter = genDispatchCounter();
        const sent = await withCloneBrainPinGate(
          {
            clone: scene.clone,
            message: '/model haiku',
            pinGate: 'refuse-swap',
          },
          counter.dispatch,
        );
        expect(sent).toEqual('sent');
        expect(counter.calls).toEqual([1]);
      });
    });
  });
});
