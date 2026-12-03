import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { asClaudeTokenFromMintReply } from './asClaudeTokenFromMintReply';

const now = asIsoTimeStamp('2026-11-23T00:00:00.000Z');

describe('asClaudeTokenFromMintReply', () => {
  given(
    '[case1] a mint reply with a token, a one-year lifetime, scopes, and a refresh token',
    () => {
      when('[t0] it is cast', () => {
        const minted = asClaudeTokenFromMintReply({
          json: {
            access_token: 'access-1',
            refresh_token: 'refresh-2',
            expires_in: 31_536_000,
            scope: 'user:inference user:profile',
          },
          now,
        });

        then(
          'it carries the token, its lapse date a year out, and its scopes',
          () => {
            expect(minted).toEqual({
              token: 'access-1',
              lapsesAt: '2027-11-23T00:00:00Z',
              scopes: ['user:inference', 'user:profile'],
            });
          },
        );

        then('the refresh token is dropped', () => {
          expect(JSON.stringify(minted)).not.toContain('refresh-2');
        });
      });
    },
  );

  given('[case2] a reply that lacks its lifetime', () => {
    when('[t0] it is cast', () => {
      then('it reads as drift: null, never a guessed lapse date', () => {
        expect(
          asClaudeTokenFromMintReply({ json: { access_token: 'a' }, now }),
        ).toBeNull();
      });
    });
  });

  given('[case3] a reply that lacks the token', () => {
    when('[t0] it is cast', () => {
      then('it reads as drift: null', () => {
        expect(
          asClaudeTokenFromMintReply({ json: { expires_in: 60 }, now }),
        ).toBeNull();
      });
    });
  });
});
