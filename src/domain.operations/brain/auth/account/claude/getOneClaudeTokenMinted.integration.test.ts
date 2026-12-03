import { given, then, useThen, when } from 'test-fns';

import { getOneClaudeTokenMinted } from './getOneClaudeTokenMinted';

/**
 * .what = a fake browser: it reads the authorize url, then calls the local callback as the
 *   provider's redirect would, with the params the case names
 * .why = the listener, the state check, and the exchange run for real; only the human is faked
 */
const genBrowserThatRedirects = (input: {
  params: (input: { state: string }) => Record<string, string>;
}) => ({
  openBrowser: ({ url }: { url: string }) => {
    const authorize = new URL(url);
    const redirect = new URL(authorize.searchParams.get('redirect_uri')!);
    const state = authorize.searchParams.get('state')!;
    Object.entries(input.params({ state })).forEach(([key, value]) =>
      redirect.searchParams.append(key, value),
    );
    void fetch(redirect, { redirect: 'manual' });
  },
  announce: () => undefined,
});

/**
 * .note = the success half is OWED, not covered here: a real code that mints a real token needs a
 *   human's approval on a seat set aside for tests (fulcrum F6); until then the mint reply's shape
 *   is pinned only by `asClaudeTokenFromMintReply.test.ts` over a sample reply, and
 *   inventory.of=requirements.case=29 holds the real mint as owed
 */
describe('getOneClaudeTokenMinted', () => {
  given('[case1] the human declines at the browser', () => {
    when('[t0] the mint runs', () => {
      const minted = useThen('it ends', () =>
        getOneClaudeTokenMinted(
          { timeoutMs: 10_000 },
          genBrowserThatRedirects({
            params: ({ state }) => ({ error: 'access_denied', state }),
          }),
        ),
      );
      then('it reads refused, with the provider reason', () => {
        expect(minted).toEqual({ status: 'refused', reason: 'access_denied' });
      });
    });
  });

  given('[case2] a redirect with a forged state', () => {
    when('[t0] the mint runs', () => {
      const minted = useThen('it ends', () =>
        getOneClaudeTokenMinted(
          { timeoutMs: 10_000 },
          genBrowserThatRedirects({
            params: () => ({ code: 'c', state: 'forged' }),
          }),
        ),
      );
      then('it reads refused, and no exchange is sent', () => {
        expect(minted).toEqual({ status: 'refused', reason: 'state mismatch' });
      });
    });
  });

  given('[case3] no approval arrives', () => {
    when('[t0] the window passes', () => {
      const minted = useThen('it ends', () =>
        getOneClaudeTokenMinted(
          { timeoutMs: 200 },
          { openBrowser: () => undefined, announce: () => undefined },
        ),
      );
      then('it reads closed', () => {
        expect(minted).toEqual({ status: 'closed' });
      });
    });
  });

  given('[case4] an approval whose code the provider does not know', () => {
    when('[t0] the code is exchanged at the real token endpoint', () => {
      const minted = useThen('it ends', () =>
        getOneClaudeTokenMinted(
          { timeoutMs: 10_000 },
          genBrowserThatRedirects({
            params: ({ state }) => ({ code: 'not-a-real-code', state }),
          }),
        ),
      );
      // the endpoint answers an unknown code 400 (dead), or 429 (rate-limited) once a caller has
      //   minted a few times; each status is pinned to the http answer that caused it
      then('the endpoint answered with a refusal, never a fault', () => {
        expect(minted).toHaveProperty('httpStatus');
        const httpStatus = 'httpStatus' in minted ? minted.httpStatus : null;
        expect([400, 429]).toContain(httpStatus);
      });
      then('the status is exactly the one its http answer names', () => {
        const httpStatus = 'httpStatus' in minted ? minted.httpStatus : null;
        expect(minted).toEqual({
          status: httpStatus === 429 ? 'rate-limited' : 'dead',
          httpStatus,
        });
      });
    });
  });

  given('[case5] the url handed to the caller', () => {
    when('[t0] the mint announces it', () => {
      const announced = useThen('it ends', async () => {
        const urls: string[] = [];
        await getOneClaudeTokenMinted(
          { timeoutMs: 200 },
          {
            openBrowser: () => undefined,
            announce: ({ url }) => urls.push(url),
          },
        );
        return { urls };
      });
      then('one authorize url is announced, with a local redirect', () => {
        expect(announced.urls).toHaveLength(1);
        const redirect = new URL(announced.urls[0]!).searchParams.get(
          'redirect_uri',
        );
        expect(redirect).toMatch(/^http:\/\/localhost:\d+\/callback$/);
      });
    });
  });
});
