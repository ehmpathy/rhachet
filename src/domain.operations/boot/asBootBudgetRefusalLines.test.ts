import { given, then } from 'test-fns';

import { asBootBudgetRefusalLines } from './asBootBudgetRefusalLines';

const SPEC = '.agent/repo=.this/role=any/boot.yml';

describe('asBootBudgetRefusalLines', () => {
  given('[case1] a write that lifts the boot past its budget', () => {
    const lines = asBootBudgetRefusalLines({
      refusal: {
        reason: 'budget',
        role: 'any',
        specRel: SPEC,
        fileRel: '.agent/repo=.this/role=any/briefs/rule.x.md',
        isNewFile: false,
        tokensBefore: 11806,
        tokensAfter: 12214,
        budget: 12000,
      },
    });

    then('the first line is pinned', () => {
      expect(lines[0]).toEqual(
        '✋ ConstraintError: boot budget at write: this edit lifts the any boot to 12,214 tokens, over its budget of 12,000',
      );
    });

    then('the count names before, after, and the delta', () => {
      expect(lines).toContain('   ├─ count = 11,806 → 12,214 (+408)');
    });

    then('a file on disk gets no new-file line', () => {
      expect(lines.some((line) => line.includes('new file'))).toBe(false);
    });

    then('the refusal reads as before', () => {
      expect(lines.join('\n')).toMatchSnapshot();
    });
  });

  given('[case2] a new file that lifts the boot past its budget', () => {
    then('the refusal names how to add the path for free', () => {
      expect(
        asBootBudgetRefusalLines({
          refusal: {
            reason: 'budget',
            role: 'any',
            specRel: SPEC,
            fileRel: '.agent/repo=.this/role=any/briefs/new.md',
            isNewFile: true,
            tokensBefore: 100,
            tokensAfter: 200,
            budget: 150,
          },
        }),
      ).toContain(
        '   ├─ new file = this write adds a path the boot reaches; list it under not in boot.yml and it adds naught',
      );
    });
  });

  given('[case3] an orphan .md.min', () => {
    const lines = asBootBudgetRefusalLines({
      refusal: {
        reason: 'orphan',
        specRel: SPEC,
        fileRel: '.agent/repo=.this/role=any/briefs/x.md.min',
        sourceRel: '.agent/repo=.this/role=any/briefs/x.md',
      },
    });

    then('the first line is pinned', () => {
      expect(lines[0]).toEqual(
        `✋ ConstraintError: orphan .md.min: ${SPEC} boots a brief whose .md source is absent`,
      );
    });

    then('the refusal reads as before', () => {
      expect(lines.join('\n')).toMatchSnapshot();
    });
  });

  given('[case4] a spec write that adds two entries the boot drops', () => {
    const lines = asBootBudgetRefusalLines({
      refusal: {
        reason: 'dropped',
        specRel: SPEC,
        fileRel: SPEC,
        entries: [
          { kind: 'min', section: 'say', entry: 'briefs/a.md.min' },
          { kind: 'not', entry: 'briefs/b.md' },
        ],
      },
    });

    then('each entry is named, with why it boots naught', () => {
      expect(lines).toContain(
        '   ├─ entry = say briefs/a.md.min (names a .md.min)',
      );
      expect(lines).toContain(
        '   ├─ entry = say briefs/b.md (the not list names it too, and not wins)',
      );
    });

    then('the refusal reads as before', () => {
      expect(lines.join('\n')).toMatchSnapshot();
    });
  });

  given('[case5] a write that would break a boot which renders today', () => {
    const lines = asBootBudgetRefusalLines({
      refusal: {
        reason: 'breaks-boot',
        specRel: SPEC,
        fileRel: SPEC,
        bootRefusal: 'boot.yml is no valid yaml',
      },
    });

    then('the first line is pinned, and the boot own refusal is named', () => {
      expect(lines[0]).toEqual(
        `✋ ConstraintError: this edit breaks the boot of ${SPEC}, which renders today`,
      );
      expect(lines).toContain('   ├─ boot = boot.yml is no valid yaml');
    });

    then('the refusal renders as snapshotted', () => {
      expect(lines.join('\n')).toMatchSnapshot();
    });
  });
});
