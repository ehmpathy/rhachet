import { given, then, when } from 'test-fns';

import { asRepoActorRecordReportLines } from './asRepoActorRecordReportLines';

const RECORD_PATH = '.agent/.actors/actor.via.repo=ambient/actor.json';

/**
 * .what = a report input with naught moved; each case overrides what it exercises
 */
const genReportInput = (
  overrides: Partial<Parameters<typeof asRepoActorRecordReportLines>[0]>,
): Parameters<typeof asRepoActorRecordReportLines>[0] => ({
  roles: ['any'],
  effect: 'FOUND',
  dropped: [],
  added: [],
  removed: [],
  unmoved: [],
  recordPath: RECORD_PATH,
  ignoredBy: null,
  ...overrides,
});

describe('asRepoActorRecordReportLines', () => {
  given('[case1] a re-seed that drops two lenses', () => {
    when('[t0] the report is rendered', () => {
      const lines = asRepoActorRecordReportLines(
        genReportInput({
          roles: ['any', 'driver', 'mechanic'],
          effect: 'RESEEDED',
          dropped: [
            { slug: 'persona.carol', cause: 'lens' },
            { slug: 'persona.dave', cause: 'lens' },
          ],
        }),
      );
      then(
        'it names each lens beside the command that restores it, then the file to commit',
        () => {
          expect(lines).toEqual([
            '🎭 repo actor',
            '   ├─ upgraded — 3 roles',
            '   ├─ these .this roles are no longer ambient',
            '   │  ├─ persona.carol',
            '   │  │  └─ rhx init +persona.carol',
            '   │  └─ persona.dave',
            '   │     └─ rhx init +persona.dave',
            `   └─ commit ${RECORD_PATH}`,
          ]);
        },
      );
      then('it matches the snapshot', () => {
        expect(lines?.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case2] a found record that dropped a vanished role', () => {
    when('[t0] the report is rendered', () => {
      const lines = asRepoActorRecordReportLines(
        genReportInput({
          roles: ['any', 'mechanic'],
          effect: 'UPDATED',
          dropped: [{ slug: 'keyrack', cause: 'absent' }],
        }),
      );
      then('it names the drop with no restore command', () => {
        expect(lines).toEqual([
          '🎭 repo actor',
          '   ├─ updated — 2 roles',
          '   ├─ these roles were dropped — no .this dir or installed package holds them',
          '   │  └─ keyrack',
          `   └─ commit ${RECORD_PATH}`,
        ]);
      });
      then('it matches the snapshot', () => {
        expect(lines?.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case3] a found record, unchanged', () => {
    when('[t0] the report is rendered', () => {
      then('it renders naught', () => {
        expect(asRepoActorRecordReportLines(genReportInput({}))).toEqual(null);
      });
    });
  });

  given('[case4] a delta that added one role and removed another', () => {
    when('[t0] the report is rendered', () => {
      const lines = asRepoActorRecordReportLines(
        genReportInput({
          roles: ['any', 'persona.carol'],
          effect: 'UPDATED',
          added: ['persona.carol'],
          removed: ['reviewer'],
        }),
      );
      then('it names each role by slug, not only the count', () => {
        expect(lines).toEqual([
          '🎭 repo actor',
          '   ├─ updated — 2 roles',
          '   ├─ added',
          '   │  └─ persona.carol',
          '   ├─ removed',
          '   │  └─ reviewer',
          `   └─ commit ${RECORD_PATH}`,
        ]);
      });
      then('it matches the snapshot', () => {
        expect(lines?.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case5] a +x already ambient and a -y never ambient', () => {
    when('[t0] the report is rendered', () => {
      const lines = asRepoActorRecordReportLines(
        genReportInput({
          roles: ['any', 'mechanic'],
          unmoved: [
            { slug: 'mechanic', cause: 'ambient' },
            { slug: 'driver', cause: 'not-ambient' },
          ],
        }),
      );
      then('it names each no-op, and no file to commit', () => {
        expect(lines).toEqual([
          '🎭 repo actor',
          '   ├─ found — 2 roles',
          '   ├─ already ambient, so naught changed',
          '   │  └─ mechanic',
          '   └─ not ambient, so naught changed',
          '      └─ driver',
        ]);
      });
      then('it matches the snapshot', () => {
        expect(lines?.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case6] a record git ignores', () => {
    when('[t0] the report of an unchanged record is rendered', () => {
      const lines = asRepoActorRecordReportLines(
        genReportInput({ ignoredBy: '.gitignore:3:.agent/.actors' }),
      );
      then('it names the rule and the fix, in place of the commit line', () => {
        expect(lines).toEqual([
          '🎭 repo actor',
          '   ├─ found — 1 role',
          '   └─ git ignores this record, so a fresh clone never gets it',
          '      ├─ rule = .gitignore:3:.agent/.actors',
          '      └─ fix = drop or narrow that rule; .agent/.actors/.gitignore already ignores all of .agent/.actors but the record',
        ]);
      });
      then('it matches the snapshot', () => {
        expect(lines?.join('\n')).toMatchSnapshot();
      });
    });
  });
});
