import { given, then, when } from 'test-fns';

import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { asMechKeeperDelNodes } from './asMechKeeperDelNodes';

type Asked = Parameters<typeof asMechKeeperDelNodes>[0];

const asText = (of: Omit<Asked, 'skill'>): string =>
  asTreeNodeLines({
    nodes: asMechKeeperDelNodes({
      skill: 'skill://repo=surfschool/role=surfer/skill=tide.feed',
      ...of,
    }),
    indent: '   ',
  }).join('\n');

describe('asMechKeeperDelNodes', () => {
  given('[case1] a keeper that is ended', () => {
    when('[t0] its box was up', () => {
      then('it says that all of it ended, and what starts it again', () => {
        const text = asText({
          before: { kind: 'up' },
          settled: { faults: [], breaches: [] },
        });
        expect(text).toContain('ended = all that it kept up');
        expect(text).toMatchSnapshot();
      });
    });
    when('[t1] it was ended before, so its box is shut', () => {
      then('it says that naught was up', () => {
        const text = asText({
          before: { kind: 'shut' },
          settled: { faults: [], breaches: [] },
        });
        expect(text).toContain('ended = none, since naught of it was up');
        expect(text).toMatchSnapshot();
      });
    });
    when('[t2] it broke a limit before, and systemd refused a part', () => {
      then('the strikes are told, and that it may come back', () => {
        const text = asText({
          before: { kind: 'up' },
          settled: {
            faults: ['systemd did not mask its slice'],
            breaches: [{ kind: 'strike' }, { kind: 'strike' }],
          },
        });
        expect(text).toContain('2 strikes first');
        expect(text).toContain('it may come back');
        expect(text).toMatchSnapshot();
      });
    });
  });
});
