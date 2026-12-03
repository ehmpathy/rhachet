import { getError, given, then, when } from 'test-fns';

import { genSampleClaudeUsageGrant } from '@src/.test/assets/genSampleClaudeUsageGrant';

import { asBrainAuthUsageReadFromClaudeReply } from './asBrainAuthUsageReadFromClaudeReply';

const genGrant = genSampleClaudeUsageGrant;

const TEST_CASES = [
  {
    description:
      'a week-only plan with one full reset and three partial ones of one expiry',
    given: {
      reply: {
        five_hour: null,
        seven_day: {
          utilization: 44,
          resets_at: '2026-11-24T17:00:00.252550+00:00',
        },
        cedar_ember: {
          eligible: true,
          ineligible_reason: null,
          grants: [
            genGrant({
              resetsLeft: 1,
              clears: ['seven_day', 'seven_day_overage_included'],
              usableNow: true,
              endsAt: '2026-12-10T22:00:00+00:00',
            }),
            genGrant({
              resetsLeft: 1,
              clears: ['seven_day_overage_included'],
              usableNow: true,
              endsAt: '2027-03-09T07:59:00+00:00',
            }),
            genGrant({
              resetsLeft: 1,
              clears: ['seven_day_overage_included'],
              usableNow: true,
              endsAt: '2027-03-09T07:59:00+00:00',
            }),
            genGrant({
              resetsLeft: 1,
              clears: ['seven_day_overage_included'],
              usableNow: true,
              endsAt: '2027-03-09T07:59:00+00:00',
            }),
          ],
        },
        juniper_tide: { eligible: false, available: false },
      },
    },
    expect: {
      windows: [
        {
          slug: 'week',
          usedShare: 0.44,
          resetsAt: '2026-11-24T17:00:00.252Z',
          capped: false,
        },
      ],
      gifts: [
        {
          kind: 'full',
          count: 1,
          usable: 'now',
          endsAt: '2026-12-10T22:00:00Z',
        },
        {
          kind: 'partial',
          count: 3,
          usable: 'now',
          endsAt: '2027-03-09T07:59:00Z',
        },
      ],
      sessionResetNow: false,
    },
  },
  {
    description:
      'both windows, a capped week, a reset usable only at the limit, and a session reset offered',
    given: {
      reply: {
        five_hour: { utilization: 18, resets_at: '2026-11-14T18:10:00Z' },
        seven_day: { utilization: 100, resets_at: '2026-11-18T12:00:00Z' },
        cedar_ember: {
          grants: [
            genGrant({
              resetsLeft: 2,
              clears: ['seven_day'],
              usableNow: false,
              useRequiresLimit: true,
              endsAt: '2026-12-01T00:00:00Z',
            }),
            genGrant({
              resetsLeft: 0,
              clears: ['seven_day'],
              usableNow: true,
              endsAt: '2026-12-01T00:00:00Z',
            }),
          ],
        },
        juniper_tide: { eligible: true, available: true },
      },
    },
    expect: {
      windows: [
        {
          slug: 'session',
          usedShare: 0.18,
          resetsAt: '2026-11-14T18:10:00Z',
          capped: false,
        },
        {
          slug: 'week',
          usedShare: 1,
          resetsAt: '2026-11-18T12:00:00Z',
          capped: true,
        },
      ],
      gifts: [
        {
          kind: 'full',
          count: 2,
          usable: 'at-limit',
          endsAt: '2026-12-01T00:00:00Z',
        },
      ],
      sessionResetNow: true,
    },
  },
  {
    description: 'no grant data, and a window not yet opened',
    given: {
      reply: {
        five_hour: null,
        seven_day: { utilization: 0, resets_at: null },
      },
    },
    expect: {
      windows: [{ slug: 'week', usedShare: 0, resetsAt: null, capped: false }],
      gifts: null, // unknown, never none
      sessionResetNow: false,
    },
  },
  {
    description: 'a grant list the provider holds empty',
    given: {
      reply: {
        five_hour: null,
        seven_day: { utilization: 0, resets_at: null },
        cedar_ember: { ineligible_reason: null, grants: [] },
      },
    },
    expect: {
      windows: [{ slug: 'week', usedShare: 0, resetsAt: null, capped: false }],
      gifts: [], // none held
      sessionResetNow: false,
    },
  },
  {
    description: 'a grant whose reset count is unreadable',
    given: {
      reply: {
        five_hour: null,
        seven_day: { utilization: 0, resets_at: null },
        cedar_ember: {
          ineligible_reason: null,
          grants: [{ resets_left: 'two', clears: ['seven_day'] }],
        },
      },
    },
    expect: {
      windows: [{ slug: 'week', usedShare: 0, resetsAt: null, capped: false }],
      gifts: null, // unknown, never a guess of zero
      sessionResetNow: false,
    },
  },
  {
    description: 'grants the endpoint marks ineligible for this surface',
    given: {
      reply: {
        five_hour: null,
        seven_day: { utilization: 10, resets_at: null },
        cedar_ember: {
          ineligible_reason: 'surface',
          grants: [
            genGrant({
              resetsLeft: 5,
              clears: ['seven_day'],
              usableNow: true,
              endsAt: '2026-12-01T00:00:00Z',
            }),
          ],
        },
      },
    },
    expect: {
      windows: [
        { slug: 'week', usedShare: 0.1, resetsAt: null, capped: false },
      ],
      gifts: null, // the endpoint did not see the cli: unknown
      sessionResetNow: false,
    },
  },
  {
    description: 'a grant whose expiry is not a time (r7 i003)',
    given: {
      reply: {
        five_hour: null,
        seven_day: { utilization: 10, resets_at: null },
        cedar_ember: {
          ineligible_reason: null,
          grants: [
            genGrant({
              resetsLeft: 1,
              clears: ['seven_day'],
              usableNow: true,
              endsAt: 'unknown',
            }),
          ],
        },
      },
    },
    expect: {
      windows: [
        { slug: 'week', usedShare: 0.1, resetsAt: null, capped: false },
      ],
      gifts: null, // unknown, never a throw that fails the whole read
      sessionResetNow: false,
    },
  },
];

describe('asBrainAuthUsageReadFromClaudeReply', () => {
  TEST_CASES.map((thisCase, index) =>
    given(`[case${index + 1}] ${thisCase.description}`, () => {
      when('[t0] the reply is cast', () => {
        then(
          'it yields the expected windows, gifts, and session reset offer',
          () => {
            const read = asBrainAuthUsageReadFromClaudeReply({
              reply: thisCase.given.reply,
            });
            expect(read.windows.map((window) => ({ ...window }))).toEqual(
              thisCase.expect.windows,
            );
            expect(read.gifts?.map((gift) => ({ ...gift })) ?? null).toEqual(
              thisCase.expect.gifts,
            );
            expect(read.sessionResetNow).toEqual(
              thisCase.expect.sessionResetNow,
            );
          },
        );
      });
    }),
  );

  const DRIFT_CASES = [
    {
      description: 'a reply whose window key is absent',
      reply: { seven_day: { utilization: 10, resets_at: null } },
      message: 'lacks a window key',
    },
    {
      description: 'a reply whose window has no numeric utilization',
      reply: { five_hour: { utilization: '18%' }, seven_day: null },
      message: 'lacks a numeric utilization',
    },
    {
      description: 'a reply whose window reset is not a time (r7 i003)',
      reply: {
        five_hour: null,
        seven_day: { utilization: 10, resets_at: 'unknown' },
      },
      message: 'holds a resets_at that is not a time',
    },
    {
      description: 'a reply that is not an object',
      reply: 'oops',
      message: 'is not an object',
    },
  ];

  DRIFT_CASES.map((thisCase, index) =>
    given(
      `[case${TEST_CASES.length + index + 1}] ${thisCase.description}`,
      () => {
        when('[t0] the reply is cast', () => {
          then('it fails loud, and names the drift', async () => {
            const error = await getError(() =>
              asBrainAuthUsageReadFromClaudeReply({ reply: thisCase.reply }),
            );
            expect(error.message).toContain(thisCase.message);
          });
        });
      },
    ),
  );
});
