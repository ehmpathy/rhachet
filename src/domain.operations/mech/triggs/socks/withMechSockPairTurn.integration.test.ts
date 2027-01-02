import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, when } from 'test-fns';

import type { MechSockWord } from '@src/domain.objects/mech/MechSockWakeSent';

import { withMechSockPairTurn } from './withMechSockPairTurn';

const pair = { trigg8: 'aaaaaaaa', clone: null };

describe('withMechSockPairTurn', () => {
  given('[case1] a wake that is at work on a pair', () => {
    const runtime = genTempDir({ slug: 'sock-pair' });

    when('[t0] two more come meanwhile', () => {
      then(
        'neither works, and the first goes again by the widest word',
        async () => {
          const words: MechSockWord[] = [];
          const peers: string[] = [];
          const come = async (word: MechSockWord) => {
            const { turn } = await withMechSockPairTurn(
              { pair, word, runtime },
              async () => words.push(word),
            );
            peers.push(turn);
          };
          const done = await withMechSockPairTurn(
            { pair, word: 'room', runtime },
            async (word) => {
              words.push(word);
              if (words.length > 1) return 'second';
              await come('event');
              await come('ask');
              return 'first';
            },
          );
          expect(peers).toEqual(['peer', 'peer']);
          expect(words).toEqual(['room', 'ask']);
          expect(done).toEqual({ turn: 'ours', output: 'second', word: 'ask' });
        },
      );
    });

    when('[t1] one of a different clone comes meanwhile', () => {
      then('each has its own turn', async () => {
        const done = await withMechSockPairTurn(
          { pair, word: 'event', runtime },
          () =>
            withMechSockPairTurn(
              {
                pair: {
                  ...pair,
                  clone: '0b5e55ed-0000-4000-8000-000000000000',
                },
                word: 'event',
                runtime,
              },
              async () => 'theirs',
            ),
        );
        expect(done).toEqual({
          turn: 'ours',
          word: 'event',
          output: { turn: 'ours', word: 'event', output: 'theirs' },
        });
      });
    });

    when('[t2] its work fails', () => {
      then('the next one has its turn', async () => {
        const error = await withMechSockPairTurn(
          { pair, word: 'event', runtime },
          async () => {
            throw new MalfunctionError('wipeout', { pair });
          },
        ).catch((cause: unknown) => cause);
        expect(error).toBeInstanceOf(MalfunctionError);
        const { turn } = await withMechSockPairTurn(
          { pair, word: 'event', runtime },
          async () => 'ok',
        );
        expect(turn).toEqual('ours');
      });
    });
  });
});
