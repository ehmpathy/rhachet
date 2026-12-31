import { given, then, when } from 'test-fns';

import { asMechSockRefusedError } from './asMechSockRefusedError';

type Asked = Parameters<typeof asMechSockRefusedError>[0];

const asWords = (
  cause: Exclude<Asked['reply']['cause'], 'quarantined'>,
  of: Partial<Asked> = {},
): string =>
  asMechSockRefusedError({
    recipient: { trigg: 'sock://github.events', clone: null },
    line: '{"exid":"gh:1","body":null}',
    reply: { word: 'refused', cause, by: [] },
    ...{ tree: '/tree', takers: [], filters: [] },
    ...of,
  }).message;

describe('asMechSockRefusedError', () => {
  given(
    '[case1] an event for the tree, that no trigg of the tree takes',
    () => {
      when('[t0] a clone has a role that reads its sock', () => {
        then('that clone is named, and no init of socks is told', () => {
          const words = asWords('no-sock', { takers: ['@:5c1f09aa'] });
          expect(words).toContain('--for-clone @:5c1f09aa');
          expect(words).toContain('no role of the tree itself reads');
          expect(words).not.toContain('--mechs socks');
        });
      });
      when('[t1] no clone has one', () => {
        then('the fix is to install it', () => {
          expect(asWords('no-sock')).toContain('rhx init --mechs socks');
        });
      });
    },
  );

  given('[case2] an event with no kind, on a sock with a filter', () => {
    when('[t0] it is turned away', () => {
      then('each filter there is named', () => {
        const words = asWords('no-kind', { filters: ['review|check'] });
        expect(words).toContain('review|check');
      });
    });
  });
});
