import { given, then, when } from 'test-fns';

import { asRepoHooksGitattributesReportLines } from './asRepoHooksGitattributesReportLines';

describe('asRepoHooksGitattributesReportLines', () => {
  given('[case1] every line was found', () => {
    when('[t0] the report is made', () => {
      then('it is empty', () => {
        expect(
          asRepoHooksGitattributesReportLines({
            result: { effect: 'FOUND', linesAdded: 0 },
          }),
        ).toEqual([]);
      });
    });
  });

  given('[case2] a findsert that added lines', () => {
    const variants = [
      { effect: 'CREATED' as const, linesAdded: 3, phrase: '3 lines' },
      { effect: 'APPENDED' as const, linesAdded: 2, phrase: '2 lines' },
      { effect: 'APPENDED' as const, linesAdded: 1, phrase: '1 line' },
    ];
    variants.forEach(({ phrase, ...result }) => {
      when(`[t0] ${result.effect} with ${result.linesAdded} added`, () => {
        then('it names the count, with the noun that fits it', () => {
          const lines = asRepoHooksGitattributesReportLines({ result });
          expect(lines.join('\n')).toContain(`${phrase}`);
          expect(lines.join('\n')).not.toContain('1 lines');
          expect(lines.join('\n')).toMatchSnapshot();
        });
      });
    });
  });
});
