import { asRulesWithoutRolesNotLinked } from './asRulesWithoutRolesNotLinked';

describe('asRulesWithoutRolesNotLinked', () => {
  const rolesLinked = ['bhrain/driver'];
  const ruleOf = (input: { author: string | null; command: string }) => input;

  describe('given: [case1] rules of a linked role, an unlinked role and no author', () => {
    const rules = [
      ruleOf({ author: 'repo=bhrain/role=driver', command: 'a' }),
      ruleOf({ author: 'repo=bhrain/role=achiever', command: 'b' }),
      ruleOf({ author: null, command: 'c' }),
      ruleOf({ author: 'repo=bhrain/role=achiever', command: 'd' }),
      ruleOf({ author: 'repo=bhrain/role=telepath', command: 'e' }),
    ];
    describe('when: [t0] the rules of roles not linked are cut', () => {
      const result = asRulesWithoutRolesNotLinked({ rules, rolesLinked });
      it('then: it counts each rule cut and names the roles, sorted and once', () => {
        expect(result.count).toEqual(3);
        expect(result.roles).toEqual(['bhrain/achiever', 'bhrain/telepath']);
      });
      it('then: the linked rule and the rule with no author stay, in order', () => {
        expect(result.rules.flatMap((rule) => [rule.command])).toEqual([
          'a',
          'c',
        ]);
      });
      it('then: the input is not changed', () => {
        expect(rules).toHaveLength(5);
      });
    });
  });

  describe('given: [case2] a checkout with no link at all, before `rhx init`', () => {
    const rules = [
      ruleOf({ author: 'repo=bhrain/role=driver', command: 'a' }),
      ruleOf({ author: null, command: 'b' }),
      ruleOf({ author: 'repo=bhrain/role=achiever', command: 'c' }),
    ];
    describe('when: [t0] the rules of roles not linked are cut', () => {
      const result = asRulesWithoutRolesNotLinked({ rules, rolesLinked: [] });
      it('then: each rule with an author is cut, and the rule with no author stays', () => {
        expect(result.count).toEqual(2);
        expect(result.roles).toEqual(['bhrain/achiever', 'bhrain/driver']);
        expect(result.rules.flatMap((rule) => [rule.command])).toEqual(['b']);
      });
    });
  });

  describe('given: [case3] no rule names a role that is not linked', () => {
    const rules = [ruleOf({ author: 'repo=bhrain/role=driver', command: 'a' })];
    describe('when: [t0] the rules of roles not linked are cut', () => {
      const result = asRulesWithoutRolesNotLinked({ rules, rolesLinked });
      it('then: the same list comes back, with no cut', () => {
        expect(result.rules).toBe(rules);
        expect(result.roles).toEqual([]);
        expect(result.count).toEqual(0);
      });
    });
  });
});
