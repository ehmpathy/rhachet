import { given, then, when } from 'test-fns';

import { BrainAuthScope } from '@src/domain.objects/BrainAuthScope';

import { asBrainAuthHolderKey } from './asBrainAuthHolderKey';

describe('asBrainAuthHolderKey', () => {
  given('[case1] one scope of each kind', () => {
    const grove = new BrainAuthScope({ kind: 'grove', ref: null });
    const repo = new BrainAuthScope({ kind: 'repo', ref: '/home/x/git/r' });
    const tree = new BrainAuthScope({ kind: 'tree', ref: '/home/x/git/r' });
    const clone = new BrainAuthScope({ kind: 'clone', ref: 'driver2' });

    when('[t0] each is keyed', () => {
      then('the grove keys as itself', () => {
        expect(asBrainAuthHolderKey({ scope: grove })).toEqual('grove');
      });

      then('every other key names its kind, then a 16-hex digest', () => {
        [repo, tree, clone].forEach((scope) =>
          expect(asBrainAuthHolderKey({ scope })).toMatch(
            new RegExp(`^${scope.kind}=[0-9a-f]{16}$`),
          ),
        );
      });

      then('a repo and a tree at one path never share a key', () => {
        expect(asBrainAuthHolderKey({ scope: repo })).not.toEqual(
          asBrainAuthHolderKey({ scope: tree }),
        );
      });
    });

    when('[t1] a scope is keyed twice', () => {
      then('the key holds still, so a holder is found where it was put', () => {
        expect(asBrainAuthHolderKey({ scope: clone })).toEqual(
          asBrainAuthHolderKey({
            scope: new BrainAuthScope({ kind: 'clone', ref: 'driver2' }),
          }),
        );
      });
    });
  });

  given('[case2] a ref with characters no file name may hold', () => {
    const scope = new BrainAuthScope({ kind: 'clone', ref: '../../etc/x' });

    when('[t0] it is keyed', () => {
      then('the key holds no path separator', () => {
        expect(asBrainAuthHolderKey({ scope })).not.toContain('/');
      });
    });
  });
});
