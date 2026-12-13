import { ConstraintError } from 'helpful-errors';
import { getError, given, then, when } from 'test-fns';

import { getAllRemovalTargets } from './getAllRemovalTargets';

describe('getAllRemovalTargets', () => {
  given('[case1] an unqualified slug linked under a single repo', () => {
    when('[t0] the slug is removed', () => {
      then('returns the one { repo, role } target', () => {
        const targets = getAllRemovalTargets({
          removes: ['reviewer'],
          linkedRoles: [{ repo: 'ehmpathy', role: 'reviewer' }],
        });
        expect(targets).toEqual([{ repo: 'ehmpathy', role: 'reviewer' }]);
      });
    });
  });

  given('[case2] an unqualified slug linked under two repos (e8)', () => {
    when('[t0] the slug is removed without qualification', () => {
      then(
        'throws ConstraintError about ambiguity with a qualify hint',
        async () => {
          const error = await getError(() =>
            getAllRemovalTargets({
              removes: ['reviewer'],
              linkedRoles: [
                { repo: 'ehmpathy', role: 'reviewer' },
                { repo: 'bhuild', role: 'reviewer' },
              ],
            }),
          );
          expect(error).toBeInstanceOf(ConstraintError);
          expect(error.message).toContain('ambiguous');
        },
      );
    });

    when('[t1] the same slug is removed with a repo qualifier', () => {
      then('returns only the qualified target', () => {
        const targets = getAllRemovalTargets({
          removes: ['bhuild/reviewer'],
          linkedRoles: [
            { repo: 'ehmpathy', role: 'reviewer' },
            { repo: 'bhuild', role: 'reviewer' },
          ],
        });
        expect(targets).toEqual([{ repo: 'bhuild', role: 'reviewer' }]);
      });
    });
  });

  given('[case3] a slug that is not linked (e2 idempotent)', () => {
    when('[t0] the absent slug is removed', () => {
      then('returns no targets (silent no-op)', () => {
        const targets = getAllRemovalTargets({
          removes: ['nonesuch'],
          linkedRoles: [{ repo: 'ehmpathy', role: 'reviewer' }],
        });
        expect(targets).toEqual([]);
      });
    });
  });

  given('[case4] a .this role name (F8)', () => {
    when('[t0] an unqualified .this slug is removed', () => {
      then('yields no unlink target — the record drops it instead', () => {
        const targets = getAllRemovalTargets({
          removes: ['persona.carol'],
          linkedRoles: [{ repo: 'ehmpathy', role: 'reviewer' }],
        });
        expect(targets).toEqual([]);
      });
    });

    when('[t1] an explicitly .this-qualified slug is removed', () => {
      then('yields no unlink target — the record drops it instead', () => {
        const targets = getAllRemovalTargets({
          removes: ['.this/persona.carol'],
          linkedRoles: [{ repo: 'ehmpathy', role: 'reviewer' }],
        });
        expect(targets).toEqual([]);
      });
    });

    when('[t2] a package slug a .this role shadows is removed', () => {
      then('unlinks the package role', () => {
        const targets = getAllRemovalTargets({
          removes: ['mechanic'],
          linkedRoles: [{ repo: 'ehmpathy', role: 'mechanic' }],
        });
        expect(targets).toEqual([{ repo: 'ehmpathy', role: 'mechanic' }]);
      });
    });
  });

  given('[case5] multiple removes at once', () => {
    when('[t0] two distinct linked slugs are removed', () => {
      then('returns both targets in order', () => {
        const targets = getAllRemovalTargets({
          removes: ['reviewer', 'ehmpathy/mechanic'],
          linkedRoles: [
            { repo: 'ehmpathy', role: 'reviewer' },
            { repo: 'ehmpathy', role: 'mechanic' },
          ],
        });
        expect(targets).toEqual([
          { repo: 'ehmpathy', role: 'reviewer' },
          { repo: 'ehmpathy', role: 'mechanic' },
        ]);
      });
    });
  });
});
