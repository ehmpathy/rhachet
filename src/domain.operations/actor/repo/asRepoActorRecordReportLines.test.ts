import { given, then, when } from 'test-fns';

import { asRepoActorRecordReportLines } from './asRepoActorRecordReportLines';

describe('asRepoActorRecordReportLines', () => {
  given('[case1] a re-seed that drops two lenses', () => {
    when('[t0] the report is rendered', () => {
      const lines = asRepoActorRecordReportLines({
        roles: ['any', 'driver', 'mechanic'],
        effect: 'RESEEDED',
        dropped: [
          { slug: 'persona.carol', cause: 'lens' },
          { slug: 'persona.dave', cause: 'lens' },
        ],
      });
      then('it names each lens beside the command that restores it', () => {
        expect(lines).toEqual([
          '🎭 repo actor',
          '   ├─ upgraded — 3 roles',
          '   └─ these .this roles are no longer ambient',
          '      ├─ persona.carol',
          '      │  └─ rhx init +persona.carol',
          '      └─ persona.dave',
          '         └─ rhx init +persona.dave',
        ]);
      });
      then('it matches the snapshot', () => {
        expect(lines?.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case2] a found record that dropped a vanished role', () => {
    when('[t0] the report is rendered', () => {
      const lines = asRepoActorRecordReportLines({
        roles: ['any', 'mechanic'],
        effect: 'UPDATED',
        dropped: [{ slug: 'keyrack', cause: 'absent' }],
      });
      then('it names the drop with no restore command', () => {
        expect(lines).toEqual([
          '🎭 repo actor',
          '   ├─ updated — 2 roles',
          '   └─ these roles were dropped — no .this dir or installed package holds them',
          '      └─ keyrack',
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
        expect(
          asRepoActorRecordReportLines({
            roles: ['any'],
            effect: 'FOUND',
            dropped: [],
          }),
        ).toEqual(null);
      });
    });
  });
});
