import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { daoAwsSsoTokenCache } from '@src/access/daos/daoAwsSsoTokenCache';

import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

describe('daoAwsSsoTokenCache', () => {
  given('[case1] a home with no sso cache dir yet', () => {
    const home = genTempDir({ slug: 'dao-sso-token-cache-c1' });
    const path = join(home, '.aws', 'sso', 'cache', 'abc.json');

    when('[t0] a token is set', () => {
      then(
        'the file has the body, at 0600, in a 0700 dir, no temp left',
        () => {
          daoAwsSsoTokenCache.set({ path, content: '{"accessToken":"t1"}' });
          expect(readFileSync(path, 'utf8')).toEqual('{"accessToken":"t1"}');
          expect(statSync(path).mode & 0o777).toEqual(0o600);
          expect(
            statSync(join(home, '.aws', 'sso', 'cache')).mode & 0o777,
          ).toEqual(0o700);
          expect(readdirSync(join(home, '.aws', 'sso', 'cache'))).toEqual([
            'abc.json',
          ]);
        },
      );
    });

    when('[t1] a second token is set at the same path', () => {
      then('it replaces the first whole', () => {
        daoAwsSsoTokenCache.set({ path, content: '{"accessToken":"t2"}' });
        expect(readFileSync(path, 'utf8')).toEqual('{"accessToken":"t2"}');
        expect(readdirSync(join(home, '.aws', 'sso', 'cache'))).toEqual([
          'abc.json',
        ]);
      });
    });
  });

  given('[case2] a cache dir its owner already made, with peers in it', () => {
    const home = genTempDir({ slug: 'dao-sso-token-cache-c2' });
    const dir = join(home, '.aws', 'sso', 'cache');

    when('[t0] a token is set', () => {
      then(
        'the peers stay, and the dir mode is left as its owner set it',
        () => {
          mkdirSync(dir, { recursive: true, mode: 0o755 });
          writeFileSync(join(dir, 'peer.json'), '{}');
          daoAwsSsoTokenCache.set({
            path: join(dir, 'abc.json'),
            content: '{}',
          });
          expect(readdirSync(dir).sort()).toEqual(['abc.json', 'peer.json']);
          expect(statSync(dir).mode & 0o777).toEqual(0o755);
        },
      );
    });
  });

  given('[case3] the write time of a token file', () => {
    const home = genTempDir({ slug: 'dao-sso-token-cache-c3' });
    const path = join(home, '.aws', 'sso', 'cache', 'abc.json');

    when('[t0] no token file is there', () => {
      then('it is null', () => {
        expect(daoAwsSsoTokenCache.getOneWrittenAt({ path })).toEqual(null);
      });
    });

    when('[t1] a token file is there, with a known write time', () => {
      then('it is that time, as an iso stamp', () => {
        daoAwsSsoTokenCache.set({ path, content: '{}' });
        const at = new Date('2027-01-01T10:00:00.000Z');
        utimesSync(path, at, at);
        expect(daoAwsSsoTokenCache.getOneWrittenAt({ path })).toEqual(
          asIsoTimeStamp(at),
        );
      });
    });
  });
});
