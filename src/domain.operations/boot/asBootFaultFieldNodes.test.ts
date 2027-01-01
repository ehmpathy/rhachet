import { ConstraintError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asBootFaultFieldNodes } from './asBootFaultFieldNodes';

describe('asBootFaultFieldNodes', () => {
  given('[case1] an error that is no helpful error', () => {
    when('[t0] the nodes are made', () => {
      then('there are none, for it has no fields', () => {
        expect(asBootFaultFieldNodes({ error: new Error('a slip') })).toEqual(
          [],
        );
      });
    });
  });

  given('[case2] a fault with a string, a list, an error, and a hint', () => {
    when('[t0] the nodes are made', () => {
      const nodes = asBootFaultFieldNodes({
        error: new ConstraintError('no such subject', {
          hint: 'focus one of them',
          role: 'surfer',
          declared: ['paddle', 'wax'],
          cause: new TypeError('a slip of ours'),
        }),
      });

      then('a string is one `key = value` line', () => {
        expect(nodes).toContain('role = surfer');
      });

      then('a list is its key over one leaf per item', () => {
        expect(nodes).toContainEqual({
          text: 'declared',
          below: ['paddle', 'wax'],
        });
      });

      then('an error is its class and its message', () => {
        expect(nodes).toContain('cause = TypeError: a slip of ours');
      });

      then('the hint comes last, whatever its place in the metadata', () => {
        expect(nodes[nodes.length - 1]).toEqual('hint = focus one of them');
      });
    });
  });

  given('[case3] a list with no item, and a string of two lines', () => {
    when('[t0] the nodes are made', () => {
      const nodes = asBootFaultFieldNodes({
        error: new ConstraintError('odd fields', {
          declared: [],
          text: 'one\ntwo',
        }),
      });

      then('an empty list is one line, as json', () => {
        expect(nodes).toContain('declared = []');
      });

      then(
        'a string with a break is told as json, so it stays one line',
        () => {
          expect(nodes).toContain('text = "one\\ntwo"');
        },
      );
    });
  });
});
