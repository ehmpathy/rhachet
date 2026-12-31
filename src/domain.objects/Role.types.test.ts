/**
 * .what = type-level tests for a role's skills
 * .why = proves that a role package that writes `refs: []` still compiles, and that no skill fits in it
 *
 * .note = the type cases run at compile time, by `npm run test:types`
 */
import { Role } from './Role';

const roleBase = {
  slug: 'surfer',
  name: 'Surfer',
  purpose: 'ride waves',
  readme: { uri: 'readme.md' },
  traits: [],
  briefs: { dirs: [] },
};

/**
 * test: a skill in `refs` does not compile
 */
() => {
  const _role: Role = {
    ...roleBase,
    // @ts-expect-error - no skill is a ref; a skill is a file, found by `dirs`
    skills: { dirs: [], refs: [{ slug: 'paddle' }] },
  };
  void _role;
};

describe('Role types', () => {
  it('should build a role that writes `refs: []`', () => {
    const role = new Role({ ...roleBase, skills: { dirs: [], refs: [] } });
    expect(role.skills.refs).toEqual([]);
  });

  it('should build a role that leaves `refs` out', () => {
    const role = new Role({ ...roleBase, skills: { dirs: [] } });
    expect(role.skills.refs).toBeUndefined();
  });
});
