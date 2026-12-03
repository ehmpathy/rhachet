import { getError, given, then, when } from 'test-fns';

import { genSampleBrainAuthUsage as genUsage } from '@src/.test/assets/genSampleBrainAuthUsage';

import { assertBrainAuthUsageReadable } from './assertBrainAuthUsageReadable';

describe('assertBrainAuthUsageReadable', () => {
  given('[case1] one account read, one timed out (case=11 [t0])', () => {
    when('[t0] the table is judged', () => {
      then('it passes, so get exits 0', () => {
        expect(() =>
          assertBrainAuthUsageReadable({
            usages: [
              genUsage({ email: 'a@example.com', status: 'read' }),
              genUsage({ email: 'b@example.com', status: 'unreadable' }),
            ],
            owner: 'ehmpath',
          }),
        ).not.toThrow();
      });
    });
  });

  given('[case2] every account rate-limited (case=11 [t1])', () => {
    when('[t0] the table is judged', () => {
      then(
        'it fails as a malfunction, so get exits 1 and the hint says wait',
        async () => {
          const error = await getError(() =>
            assertBrainAuthUsageReadable({
              usages: [
                genUsage({ email: 'a@example.com', status: 'rate-limited' }),
                genUsage({ email: 'b@example.com', status: 'rate-limited' }),
              ],
              owner: 'ehmpath',
            }),
          );
          expect(error.constructor.name).toEqual('MalfunctionError');
          expect(error.message).toContain('wait a few minutes');
          expect(error.message).not.toContain('rhx brains auth set');
          expect(error).toMatchSnapshot();
        },
      );
    });
  });

  given(
    '[case2b] the usage endpoint fails for every account (case=9 [t4])',
    () => {
      when('[t0] the table is judged', () => {
        then(
          'it fails as a malfunction, with the status the provider returned',
          async () => {
            const error = await getError(() =>
              assertBrainAuthUsageReadable({
                usages: [
                  genUsage({
                    email: 'a@example.com',
                    status: 'unreadable',
                    readHttpStatus: 503,
                  }),
                  genUsage({
                    email: 'b@example.com',
                    status: 'unreadable',
                    readHttpStatus: null,
                  }),
                ],
                owner: 'ehmpath',
              }),
            );
            expect(error.constructor.name).toEqual('MalfunctionError');
            expect(error.message).toContain('the usage read failed');
            expect(error.message).toContain(
              'a@example.com = unreadable (http 503)',
            );
            expect(error.message).toContain('b@example.com = unreadable');
            expect(error.message).not.toContain(
              'b@example.com = unreadable (http',
            );
          },
        );
      });
    },
  );

  given(
    '[case2c] every read is unreadable, one by a drift and one by the network (r2)',
    () => {
      when('[t0] the table is judged', () => {
        then('the malfunction names each fault, by its kind', async () => {
          const error = await getError(() =>
            assertBrainAuthUsageReadable({
              usages: [
                genUsage({
                  email: 'a@example.com',
                  status: 'unreadable',
                  readHttpStatus: 200,
                  readFault: {
                    kind: 'drift',
                    detail:
                      'claude usage reply lacks a window key (seven_day); keys = five_hour',
                  },
                }),
                genUsage({
                  email: 'b@example.com',
                  status: 'unreadable',
                  readHttpStatus: null,
                  readFault: {
                    kind: 'network',
                    detail: 'TypeError: fetch failed (getaddrinfo ENOTFOUND)',
                  },
                }),
              ],
              owner: 'ehmpath',
            }),
          );
          expect(error.constructor.name).toEqual('MalfunctionError');
          expect(error.message).toContain(
            'a@example.com = unreadable (http 200) · drift: claude usage reply lacks a window key (seven_day); keys = five_hour',
          );
          expect(error.message).toContain(
            'b@example.com = unreadable · network: TypeError: fetch failed (getaddrinfo ENOTFOUND)',
          );
        });
      });
    },
  );

  given('[case3] every token revoked, lapsed, or unscoped', () => {
    when('[t0] the table is judged', () => {
      then(
        'it fails as a constraint, so get exits 2 and names the re-mint',
        async () => {
          const error = await getError(() =>
            assertBrainAuthUsageReadable({
              usages: [
                genUsage({ email: 'a@example.com', status: 'revoked' }),
                genUsage({ email: 'b@example.com', status: 'lapsed' }),
                genUsage({ email: 'c@example.com', status: 'lacks-scope' }),
              ],
              owner: 'ehmpath',
            }),
          );
          expect(error.constructor.name).toEqual('ConstraintError');
          expect(error.message).toContain('rhx brains auth set --account');
          expect(error).toMatchSnapshot();
        },
      );
    });
  });

  given('[case4] no account parked', () => {
    when('[t0] the table is judged', () => {
      then('it passes: the empty table names set', () => {
        expect(() =>
          assertBrainAuthUsageReadable({ usages: [], owner: 'ehmpath' }),
        ).not.toThrow();
      });
    });
  });

  given('[case5] no row read, and the keyrack would not open one', () => {
    when('[t0] the table is judged', () => {
      then(
        'it fails as a constraint, so get exits 2 and names the unlock',
        async () => {
          const error = await getError(() =>
            assertBrainAuthUsageReadable({
              usages: [
                genUsage({ email: 'a@example.com', status: 'locked' }),
                genUsage({ email: 'b@example.com', status: 'revoked' }),
              ],
              owner: 'ehmpath',
            }),
          );
          expect(error.constructor.name).toEqual('ConstraintError');
          expect(error.message).toContain('rhx keyrack unlock --owner ehmpath');
          expect(error).toMatchSnapshot();
        },
      );
    });
  });
});
