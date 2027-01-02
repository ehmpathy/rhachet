import { asHooksDroppedLine } from './asHooksDroppedLine';

describe('asHooksDroppedLine', () => {
  const fileRel =
    '.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json';

  describe('given: [case1] two hooks of two roles were dropped', () => {
    describe('when: [t0] the receipt is rendered', () => {
      const line = asHooksDroppedLine({
        kind: 'hooks',
        roles: ['bhrain/achiever', 'bhrain/telepath'],
        count: 2,
        fileRel,
      });
      it('then: it is a tree that names the count, the roles and the file', () => {
        expect(line).toContain('dropped 2 hooks of roles not linked');
        expect(line).toContain('├─ roles = bhrain/achiever, bhrain/telepath');
        expect(line).toContain(`└─ from = ${fileRel}`);
        expect(line).toMatchSnapshot();
      });
    });
  });

  describe('given: [case2] one hook was dropped', () => {
    describe('when: [t0] the receipt is rendered', () => {
      const line = asHooksDroppedLine({
        kind: 'hooks',
        roles: ['bhrain/achiever'],
        count: 1,
        fileRel,
      });
      it('then: the noun is singular', () => {
        expect(line).toContain('dropped 1 hook of roles not linked');
        expect(line).not.toContain('1 hooks');
        expect(line).toMatchSnapshot();
      });
    });
  });

  describe('given: [case3] one rule of the dispatch file was dropped', () => {
    describe('when: [t0] the receipt is rendered', () => {
      const line = asHooksDroppedLine({
        kind: 'rules',
        roles: ['bhrain/telepath'],
        count: 1,
        fileRel:
          '.agent/.actors/actor.via.repo=ambient/brain/.claude/hooks.dispatch.manifest',
      });
      it('then: the noun is singular', () => {
        expect(line).toContain('dropped 1 rule of roles not linked');
        expect(line).toMatchSnapshot();
      });
    });
  });

  describe('given: [case4] naught was dropped', () => {
    describe('when: [t0] the receipt is rendered', () => {
      it('then: there is no receipt', () => {
        expect(
          asHooksDroppedLine({ kind: 'hooks', roles: [], count: 0, fileRel }),
        ).toBeNull();
      });
    });
  });
});
