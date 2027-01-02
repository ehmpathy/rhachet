import { given, then, when } from 'test-fns';

import { asRepoActorSettingsRepairedReportLines } from './asRepoActorSettingsRepairedReportLines';

describe('asRepoActorSettingsRepairedReportLines', () => {
  given('[case1] a file found as it was', () => {
    when('[t0] the report is made', () => {
      then('it is empty', () => {
        expect(
          asRepoActorSettingsRepairedReportLines({
            repaired: { effect: 'FOUND' },
          }),
        ).toEqual([]);
      });
    });
  });

  given('[case2] a repaired file, in each variant a human can meet', () => {
    const path =
      '.agent/.actors/actor.via.repo=ambient/brain/.claude/settings.of.repo.json';
    const variants = [
      {
        name: 'stage 2 with no key lost',
        source: 'STAGE_2' as const,
        keysLost: [],
      },
      {
        name: 'stage 2 with one key lost',
        source: 'STAGE_2' as const,
        keysLost: ['keyA'],
      },
      {
        name: 'stage 2 with many keys lost',
        source: 'STAGE_2' as const,
        keysLost: ['keyA', 'keyB', 'keyC'],
      },
      {
        name: 'an empty object, with no side that parsed',
        source: 'EMPTY' as const,
        keysLost: [],
      },
    ];
    variants.forEach((variant) => {
      when(`[t0] ${variant.name}`, () => {
        then(
          'the report names the file, the side taken, and the keys lost',
          () => {
            const lines = asRepoActorSettingsRepairedReportLines({
              repaired: {
                effect: 'REPAIRED',
                path,
                pathKept: `${path}.unparsed`,
                source: variant.source,
                keysLost: variant.keysLost,
              },
            });
            expect(lines.join('\n')).toContain(path);
            expect(lines.join('\n')).toContain(`${path}.unparsed`);
            variant.keysLost.forEach((key) =>
              expect(lines.join('\n')).toContain(key),
            );
            expect(lines.join('\n')).toMatchSnapshot();
          },
        );
      });
    });
  });
});
