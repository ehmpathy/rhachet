import { given, then, when } from 'test-fns';

import { asMechSockRefusedError } from './asMechSockRefusedError';

type Asked = Parameters<typeof asMechSockRefusedError>[0];

const asWords = (
  cause: Asked['reply']['cause'],
  of: Partial<Asked> = {},
): string =>
  asMechSockRefusedError({
    recipient: { trigg: 'sock://github.events', clone: null },
    clone: null,
    line: '{"exid":"gh:1","body":null}',
    reply: { word: 'refused', cause, by: [] },
    ...{ tree: '/tree', takers: [], filters: [], reaches: [] },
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
          expect(words).toMatchSnapshot();
        });
      });
      when('[t1] no clone has one', () => {
        then('the fix is to install it', () => {
          const words = asWords('no-sock');
          expect(words).toContain('rhx init --mechs socks');
          expect(words).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] an event with no kind, on a sock with a filter', () => {
    when('[t0] it is turned away', () => {
      then('each filter there is named', () => {
        const words = asWords('no-kind', { filters: ['review|check'] });
        expect(words).toContain('review|check');
        expect(words).toMatchSnapshot();
      });
    });
  });

  given('[case3] an event whose one skill is quarantined', () => {
    const skill = 'skill://repo=.this/role=any/skill=say.hello';
    const reply: Asked['reply'] = {
      word: 'refused',
      cause: 'quarantined',
      by: [skill],
    };
    when('[t0] by one of the grove, on every trigg', () => {
      then('the command is the one that lifts it', () => {
        const words = asWords('quarantined', {
          reply,
          reaches: [{ skill, trigg: null, tree: null, clone: null }],
        });
        expect(words).toContain(
          `quarantine del --skill ${skill} --scope grove --mode apply`,
        );
        expect(words).toMatchSnapshot();
      });
    });
    when('[t1] someone lifted it since', () => {
      then('it is to be sent again', () => {
        const words = asWords('quarantined', { reply });
        expect(words).toContain('send it again');
        expect(words).not.toContain('quarantine del');
        expect(words).toMatchSnapshot();
      });
    });
  });
});
