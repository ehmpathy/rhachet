import { given, then, when } from 'test-fns';

import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechKeepersEndedNodes } from './asMechKeepersEndedNodes';

const TIDE = 'skill://repo=surfschool/role=surfer/skill=tide.feed';

describe('asMechKeepersEndedNodes', () => {
  given('[case1] a quarantine that was just set', () => {
    when('[t0] it ended a keeper here, and one of a peer worktree', () => {
      then('each is named, and the peer one with its worktree', () => {
        const text = asTreeNodeLines({
          nodes: asMechKeepersEndedNodes({
            changed: [
              { tree: '/a/tree', skill: TIDE },
              { tree: '/a/peer', skill: TIDE },
            ],
            tree: '/a/tree',
          }),
          indent: '   ',
        }).join('\n');
        expect(text).toContain('all that these keepers kept up');
        expect(text).toContain(`${TIDE}, in /a/peer`);
        expect(text).not.toContain(', in /a/tree');
        expect(text).toMatchSnapshot();
      });
    });
    when('[t1] it reached no keeper', () => {
      then('no word of any', () => {
        expect(
          asMechKeepersEndedNodes({ changed: [], tree: '/a/tree' }),
        ).toEqual([]);
      });
    });
  });
});
