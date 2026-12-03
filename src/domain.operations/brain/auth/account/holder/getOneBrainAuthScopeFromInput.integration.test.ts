import { ConstraintError } from 'helpful-errors';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { getOneBrainAuthScopeFromInput } from './getOneBrainAuthScopeFromInput';

describe('getOneBrainAuthScopeFromInput', () => {
  given('[case1] a temp git checkout', () => {
    const cwd = genTempDir({ slug: 'brains-auth-scope-parse', git: true });

    when('[t0] each scope form is parsed', () => {
      then('grove carries no ref', () => {
        expect(getOneBrainAuthScopeFromInput({ scope: 'grove', cwd })).toEqual({
          kind: 'grove',
          ref: null,
        });
      });
      then('@:driver2 is the clone driver2', () => {
        expect(
          getOneBrainAuthScopeFromInput({ scope: '@:driver2', cwd }),
        ).toEqual({
          kind: 'clone',
          ref: 'driver2',
        });
      });
      then('tree and repo are each keyed, and differ from grove', () => {
        const tree = getOneBrainAuthScopeFromInput({ scope: 'tree', cwd });
        const repo = getOneBrainAuthScopeFromInput({ scope: 'repo', cwd });
        expect(tree.kind).toEqual('tree');
        expect(tree.ref).toBeTruthy();
        expect(repo.kind).toEqual('repo');
        expect(repo.ref).toBeTruthy();
      });
    });

    when(
      '[t1] a bare clone, an empty sigil, and an unknown value are parsed',
      () => {
        then('the bare clone names the sigil form', () => {
          const error = getError(() =>
            getOneBrainAuthScopeFromInput({ scope: 'clone', cwd }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('--scope @:<slug>');
        });
        then('the empty sigil names no clone', () => {
          const error = getError(() =>
            getOneBrainAuthScopeFromInput({ scope: '@:', cwd }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('a clone scope names no clone');
        });
        then('an unknown value lists every choice', () => {
          const error = getError(() =>
            getOneBrainAuthScopeFromInput({ scope: 'box', cwd }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('unknown scope');
          expect(error.message).toContain('@:<slug> (one clone)');
        });
      },
    );
  });

  given('[case2] a cwd outside any git checkout', () => {
    when('[t0] tree is parsed', () => {
      then('it refuses, and names grove as the way out', () => {
        const error = getError(() =>
          getOneBrainAuthScopeFromInput({ scope: 'tree', cwd: '/' }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain('--scope tree needs a git checkout');
      });
    });
  });
});
