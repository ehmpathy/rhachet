import { asIsoTimeStamp } from 'iso-time';
import { given, then, useBeforeAll, when } from 'test-fns';

import { genSampleBrainAuthSceneParked } from '@src/.test/assets/genSampleBrainAuthSceneParked';
import { genSampleBrainAuthUsage } from '@src/.test/assets/genSampleBrainAuthUsage';
import { genSampleBrainAuthUsageWindow } from '@src/.test/assets/genSampleBrainAuthUsageWindow';
import { BrainAuthAccountRecord } from '@src/domain.objects/BrainAuthAccountRecord';

import { getOneBrainAuthAccountRecord } from './getOneBrainAuthAccountRecord';
import { setBrainAuthAccountRecordMutated } from './setBrainAuthAccountRecordMutated';
import { setBrainAuthAccountsWeekLast } from './setBrainAuthAccountsWeekLast';

const readAt = '2026-11-23T00:00:00.000Z';
const week = genSampleBrainAuthUsageWindow({
  slug: 'week',
  usedShare: 0.55,
  resetsAt: '2026-11-26T12:00:00.000Z',
});

const getRecord = (input: { home: string; email: string }) =>
  getOneBrainAuthAccountRecord({
    home: input.home,
    brain: 'claude',
    email: input.email,
  });

describe('setBrainAuthAccountsWeekLast', () => {
  given('[case1] a read row, an unread row, and a row with no record', () => {
    const scene = useBeforeAll(async () => {
      const parked = await genSampleBrainAuthSceneParked({
        slug: 'week-last-rows',
        emails: ['a@example.com', 'b@example.com'],
      });
      await setBrainAuthAccountsWeekLast({
        home: parked.home,
        brain: 'claude',
        usages: [
          genSampleBrainAuthUsage({
            email: 'a@example.com',
            status: 'read',
            windows: [week],
          }),
          genSampleBrainAuthUsage({
            email: 'b@example.com',
            status: 'revoked',
            windows: [week],
          }),
          genSampleBrainAuthUsage({
            email: 'z@example.com',
            status: 'read',
            windows: [week],
          }),
        ],
        now: asIsoTimeStamp(readAt),
      });
      return parked;
    });

    when('[t0] the weeks are kept', () => {
      then('the read row keeps its week, stamped with the read time', () => {
        const record = getRecord({ home: scene.home, email: 'a@example.com' });
        expect(record?.weekLast?.window.usedShare).toEqual(0.55);
        expect(record?.weekLast?.readAt).toEqual(asIsoTimeStamp(readAt));
      });

      then('an unread row keeps no week', () => {
        const record = getRecord({ home: scene.home, email: 'b@example.com' });
        expect(record?.weekLast).toEqual(null);
      });

      then('a row with no record writes no record', () => {
        expect(getRecord({ home: scene.home, email: 'z@example.com' })).toEqual(
          null,
        );
      });
    });
  });

  given('[case2] a week kept while a set rewrites the same record (r7)', () => {
    const scene = useBeforeAll(async () => {
      const parked = await genSampleBrainAuthSceneParked({
        slug: 'week-last-race',
        emails: ['a@example.com'],
      });
      await Promise.all([
        setBrainAuthAccountsWeekLast({
          home: parked.home,
          brain: 'claude',
          usages: [
            genSampleBrainAuthUsage({
              email: 'a@example.com',
              status: 'read',
              windows: [week],
            }),
          ],
          now: asIsoTimeStamp(readAt),
        }),
        setBrainAuthAccountRecordMutated({
          home: parked.home,
          brain: 'claude',
          email: 'a@example.com',
          mutate: ({ prior }) =>
            prior
              ? new BrainAuthAccountRecord({ ...prior, plan: 'claude_pro' })
              : null,
        }),
      ]);
      return parked;
    });

    when('[t0] both writes settle', () => {
      then('the record holds both the new plan and the kept week', () => {
        const record = getRecord({ home: scene.home, email: 'a@example.com' });
        expect(record?.plan).toEqual('claude_pro');
        expect(record?.weekLast?.window.usedShare).toEqual(0.55);
      });
    });
  });
});
