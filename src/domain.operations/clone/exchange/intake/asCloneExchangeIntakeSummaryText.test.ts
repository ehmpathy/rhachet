import { given, then, when } from 'test-fns';

import { asCloneAddressHuman } from '@src/domain.operations/clone/asCloneAddressHuman';

import { asCloneExchangeIntakeSummaryText } from './asCloneExchangeIntakeSummaryText';

const SERIAL = '3f9c0b12-7a4e-4c1d-9e2f-0a1b2c3d4e5f';

// a tracked snapshot may carry no clock time (a repo guard refuses it), so mask the turn time
const asTextWithoutClock = (text: string): string =>
  text.replace(/\d{4}-\d{2}-\d{2}T\S+Z/g, '<at>');

const asText = (input: {
  consumers: {
    author: string;
    slug: string;
    cursor: { through: string | null };
    behind: number;
  }[];
}) =>
  asCloneExchangeIntakeSummaryText({
    // an unslugged clone is addressed to a human by its short serial, from the one owner of that form
    address: asCloneAddressHuman({ slug: null, serial: SERIAL }),
    serial: SERIAL,
    dir: '/repo/.intake',
    summary: {
      today: 3,
      total: 3,
      days: 1,
      last: { at: '2026-12-05T12:00:00.000Z', text: 'third turn' },
      consumers: input.consumers,
    } as never,
  });

describe('asCloneExchangeIntakeSummaryText', () => {
  given('an intake whose role declares no consumer', () => {
    when('the summary is rendered', () => {
      then('it says no consumer is declared', () => {
        const text = asText({ consumers: [] });
        expect(text).toContain('none declared');
        expect(asTextWithoutClock(text)).toMatchSnapshot();
      });
    });
  });

  given('consumers at each stage of a cursor', () => {
    when('the summary is rendered', () => {
      then(
        'it names no cursor yet, behind, and caught up, each on its branch',
        () => {
          const text = asText({
            consumers: [
              {
                author: 'repo=a/role=x',
                slug: 'fresh',
                cursor: { through: null },
                behind: 3,
              },
              {
                author: 'repo=a/role=x',
                slug: 'lagged',
                cursor: { through: 'aaaaaaaaaaaa' },
                behind: 2,
              },
              {
                author: 'repo=a/role=x',
                slug: 'current',
                cursor: { through: 'cccccccccccc' },
                behind: 0,
              },
            ],
          });
          expect(text).toContain('none yet · 3 to hand off at the next stop');
          expect(text).toContain('2 behind');
          expect(text).toContain('caught up');
          expect(asTextWithoutClock(text)).toMatchSnapshot();
        },
      );
    });
  });
});
