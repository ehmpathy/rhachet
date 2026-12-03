import { given, then, when } from 'test-fns';

import { asClaudeAuthorizeUrl } from './asClaudeAuthorizeUrl';

describe('asClaudeAuthorizeUrl', () => {
  given('[case1] a redirect, a challenge, and a state', () => {
    when('[t0] the url is built', () => {
      const url = new URL(
        asClaudeAuthorizeUrl({
          redirectUri: 'http://localhost:4242/callback',
          challenge: 'chal',
          state: 'st',
        }),
      );

      then('it targets the claude authorize page', () => {
        expect(`${url.origin}${url.pathname}`).toEqual(
          'https://claude.ai/oauth/authorize',
        );
      });

      then('it asks for inference and profile scopes', () => {
        expect(url.searchParams.get('scope')).toEqual(
          'user:inference user:profile',
        );
      });

      then('it carries the pkce challenge, state, and redirect', () => {
        expect(url.searchParams.get('code_challenge')).toEqual('chal');
        expect(url.searchParams.get('code_challenge_method')).toEqual('S256');
        expect(url.searchParams.get('state')).toEqual('st');
        expect(url.searchParams.get('redirect_uri')).toEqual(
          'http://localhost:4242/callback',
        );
      });

      then('it names claude code as the client', () => {
        expect(url.searchParams.get('client_id')).toEqual(
          '9d1c250a-e61b-44d9-88ed-5944d1962f5e',
        );
      });
    });
  });
});
