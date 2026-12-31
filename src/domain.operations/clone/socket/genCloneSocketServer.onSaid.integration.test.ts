import { MalfunctionError } from 'helpful-errors';
import { given, then, useBeforeAll, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { getCloneSocketPath } from '../getCloneSocketPath';
import { genCloneSocketServer } from './genCloneSocketServer';
import { sayClone } from './sayClone';

/**
 * .what = stand up a real clone socket server whose onSaid callback is the one under test
 */
const genServerWithOnSaid = async (input: {
  onSaid: (text: string) => void;
}) => {
  const socketPath = getCloneSocketPath({ serial: getUuid() })!;
  // .note = deliberate mutation: a local capture of the trace lines the server emits
  const traced: string[] = [];
  const { ready, close } = genCloneSocketServer(
    {
      socketPath,
      write: () => {},
      isBrainCliAlive: () => true,
      read: () => ({ live: false, reason: 'feed-not-live' }),
      settle: async () => {},
    },
    { trace: (line) => traced.push(line), onSaid: input.onSaid },
  );
  await ready;
  return { socketPath, traced, close };
};

describe('genCloneSocketServer onSaid', () => {
  given('[case1] a server whose onSaid records each delivered text', () => {
    // .note = deliberate mutation: the texts the callback was told, in order
    const told: string[] = [];
    const scene = useBeforeAll(async () =>
      genServerWithOnSaid({ onSaid: (text) => told.push(text) }),
    );
    afterAll(async () => scene.close());

    when('[t0] a say is delivered', () => {
      then(
        'onSaid was told the whole text, and the sender heard delivered',
        async () => {
          const said = await sayClone({
            socketPath: scene.socketPath,
            message: 'poke abc',
            force: true,
          });
          expect(said).toEqual({ delivered: true });
          expect(told).toEqual(['poke abc']);
        },
      );
    });
  });

  given('[case2] a server whose onSaid faults', () => {
    const scene = useBeforeAll(async () =>
      genServerWithOnSaid({
        onSaid: () => {
          throw new MalfunctionError('ledger disk is full');
        },
      }),
    );
    afterAll(async () => scene.close());

    when('[t0] a say is delivered', () => {
      then('the say still lands, and the fault is traced', async () => {
        const said = await sayClone({
          socketPath: scene.socketPath,
          message: 'poke abc',
          force: true,
        });
        expect(said).toEqual({ delivered: true });
        expect(scene.traced.join('')).toContain('ledger disk is full');
      });
    });
  });
});
