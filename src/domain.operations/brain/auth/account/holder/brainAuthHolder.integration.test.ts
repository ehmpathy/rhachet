import { genTempDir, given, then, when } from 'test-fns';

import { BrainAuthHolder } from '@src/domain.objects/BrainAuthHolder';
import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { statSync } from 'node:fs';
import { dirname } from 'node:path';
import { delBrainAuthHolder } from './delBrainAuthHolder';
import { getAllBrainAuthHolders } from './getAllBrainAuthHolders';
import { getOneBrainAuthHolder } from './getOneBrainAuthHolder';
import { getOneBrainAuthHolderPath } from './getOneBrainAuthHolderPath';
import { setBrainAuthHolder } from './setBrainAuthHolder';

const grove = new BrainAuthScope({ kind: 'grove', ref: null });
const tree = new BrainAuthScope({ kind: 'tree', ref: '/work/repo-a' });
const clone = new BrainAuthScope({ kind: 'clone', ref: 'driver2' });

describe('brain auth holders', () => {
  given('[case1] a home with no holders', () => {
    const home = genTempDir({ slug: 'brains-auth-holders-empty' });

    when('[t0] a scope is read', () => {
      then('it holds no account', () => {
        expect(
          getOneBrainAuthHolder({ home, brain: 'claude', scope: grove }),
        ).toBeNull();
      });
      then('the list is empty', () => {
        expect(getAllBrainAuthHolders({ home, brain: 'claude' })).toEqual([]);
      });
    });
  });

  given('[case2] holders written at grove, tree, and clone', () => {
    const home = genTempDir({ slug: 'brains-auth-holders-three' });
    const write = (scope: BrainAuthScope, email: string) =>
      setBrainAuthHolder({
        home,
        brain: 'claude',
        holder: new BrainAuthHolder({ scope, email, token: `tok-${email}` }),
      });

    when('[t0] each is written, then read', () => {
      beforeAll(() => {
        write(grove, 'a@example.com');
        write(tree, 'b@example.com');
        write(clone, 'b@example.com');
      });

      then('each scope reads back its own account and token', () => {
        expect(
          getOneBrainAuthHolder({ home, brain: 'claude', scope: tree }),
        ).toEqual(
          new BrainAuthHolder({
            scope: tree,
            email: 'b@example.com',
            token: 'tok-b@example.com',
          }),
        );
      });

      then('one account may sit at several scopes', () => {
        const emails = getAllBrainAuthHolders({ home, brain: 'claude' }).map(
          (holder) => holder.email,
        );
        expect(emails.sort()).toEqual([
          'a@example.com',
          'b@example.com',
          'b@example.com',
        ]);
      });

      then('each holder file is 0600 and its dir 0700', () => {
        const path = getOneBrainAuthHolderPath({
          home,
          brain: 'claude',
          scope: clone,
        });
        expect(statSync(path).mode & 0o777).toEqual(0o600);
        expect(statSync(dirname(path)).mode & 0o777).toEqual(0o700);
      });
    });

    when('[t1] a scope is overwritten with another account', () => {
      beforeAll(() => write(grove, 'c@example.com'));
      then('the scope reads the new account', () => {
        expect(
          getOneBrainAuthHolder({ home, brain: 'claude', scope: grove })?.email,
        ).toEqual('c@example.com');
      });
    });

    when('[t2] a scope is removed, twice', () => {
      beforeAll(() => {
        delBrainAuthHolder({ home, brain: 'claude', scope: clone });
        delBrainAuthHolder({ home, brain: 'claude', scope: clone });
      });
      then('it holds no account, and the second removal was a no-op', () => {
        expect(
          getOneBrainAuthHolder({ home, brain: 'claude', scope: clone }),
        ).toBeNull();
      });
    });
  });
});
