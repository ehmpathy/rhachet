import { given, then, when } from 'test-fns';

import type { HasRepo } from '@src/domain.objects/HasRepo';
import { Role } from '@src/domain.objects/Role';

import { asHooksOffTheirMomentLines } from './asHooksOffTheirMomentLines';

const genSurfer = (
  onBrain: NonNullable<Role['hooks']>['onBrain'],
): HasRepo<Role> => ({
  ...new Role({
    slug: 'surfer',
    name: 'Surfer',
    purpose: 'surf',
    readme: { uri: 'readme.md' },
    traits: [],
    skills: { dirs: [], refs: [] },
    briefs: { dirs: [] },
    hooks: { onBrain },
  }),
  repo: 'surfschool',
});

describe('asHooksOffTheirMomentLines', () => {
  given('[case1] hooks of each kind', () => {
    when('[t0] the lines are made', () => {
      then('the two that claude has no moment for are named', () => {
        const lines = asHooksOffTheirMomentLines({
          roles: [
            genSurfer({
              onBoot: [
                {
                  command: 'rhx tide.pack',
                  timeout: 'PT5S',
                  filter: { what: 'PreCompact' },
                },
                {
                  command: 'rhx tide.look',
                  timeout: 'PT5S',
                  filter: { what: 'PreCompact|PostCompact' },
                },
                { command: 'rhx tide.hail', timeout: 'PT5S' },
              ],
              onTool: [
                {
                  command: 'rhx wax.check',
                  timeout: 'PT5S',
                  filter: { what: 'Write|Edit', when: 'after' },
                },
                {
                  command: 'rhx reef.guard',
                  timeout: 'PT5S',
                  filter: { what: 'Bash', when: 'before' },
                },
              ],
              onStop: [{ command: 'rhx tide.log', timeout: 'PT5S' }],
            }),
          ],
        });
        expect(lines.join('\n')).not.toContain('reef.guard');
        expect(lines.join('\n')).not.toContain('tide.look');
        expect(lines).toEqual([
          '🪝 hooks that do not run at the moment they ask for',
          '   ├─ surfschool/surfer · rhx tide.pack',
          '   │  └─ it asks for `PreCompact` alone, and never runs',
          '   ├─ surfschool/surfer · rhx wax.check',
          '   │  ├─ it asks for `when: after`, and runs before the tool',
          '   │  └─ so an exit 2 of it blocks the call',
          '   └─ naught to do here, since rhachet itself has no such moment for claude yet',
        ]);
        expect(lines.join('\n')).toMatchSnapshot();
      });
    });
  });

  given('[case2] hooks that each run at their moment', () => {
    when('[t0] the lines are made', () => {
      then('there are none', () => {
        expect(
          asHooksOffTheirMomentLines({
            roles: [genSurfer({ onStop: [{ command: 'x', timeout: 'PT5S' }] })],
          }),
        ).toEqual([]);
      });
    });
  });
});
