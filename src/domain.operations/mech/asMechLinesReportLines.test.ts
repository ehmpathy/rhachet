import { genSampleRoleWithHooks } from '@src/.test/assets/genSampleRoleWithHooks';
import type { HasRepo } from '@src/domain.objects/HasRepo';
import type { Role } from '@src/domain.objects/Role';

import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asMechLinesReportLines } from './asMechLinesReportLines';
import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';
import type { MechFileOfRole } from './getAllMechFilesOfRepo';

const DIR = '.agent/repo=ehmpathy/role=mechanic/inits/claude.hooks';

const genMechFile = (input: {
  repoSlug: string;
  roleSlug: string;
  text: string;
}): MechFileOfRole => {
  const path = `.agent/repo=${input.repoSlug}/role=${input.roleSlug}/mech.yml`;
  return {
    repoSlug: input.repoSlug,
    roleSlug: input.roleSlug,
    path,
    file: asMechFileOfYamlText({ path, text: input.text }),
  };
};

const genRole = (input: {
  repo: string;
  slug: string;
  commands: string[];
}): HasRepo<Role> =>
  genSampleRoleWithHooks({
    repo: input.repo,
    slug: input.slug,
    onBrain: {
      onTool: input.commands.map((command) => ({
        command,
        timeout: 'PT5S',
      })),
    },
  });

describe('asMechLinesReportLines', () => {
  test('a repo with no mech.yml prints naught', () => {
    expect(
      asMechLinesReportLines({
        mechFiles: [],
        roles: [
          genRole({
            repo: 'ehmpathy',
            slug: 'mechanic',
            commands: ['bash a/x.sh'],
          }),
        ],
        markers: [],
        isSystemdReachable: true,
      }),
    ).toEqual([]);
  });

  test('names each hook no priced line binds, and each drop, with its why', () => {
    const lines = asMechLinesReportLines({
      mechFiles: [
        genMechFile({
          repoSlug: 'ehmpathy',
          roleSlug: 'mechanic',
          text: [
            'hook:',
            '  forbid-planmode:',
            '    cost:',
            '      pute:',
            '        cpu: 32',
            '  learner-walk:',
            '    drop: true',
            '    why: superseded by learner.reflect',
          ].join('\n'),
        }),
      ],
      roles: [
        genRole({
          repo: 'ehmpathy',
          slug: 'mechanic',
          commands: [
            `bash ${DIR}/forbid-planmode.sh`,
            `bash ${DIR}/forbid-shouted-readme.sh`,
          ],
        }),
        genRole({
          repo: 'bhrain',
          slug: 'driver',
          commands: [
            'bash .agent/repo=bhrain/role=driver/route-drive-onstop.sh',
          ],
        }),
      ],
      markers: [],
      isSystemdReachable: true,
    });
    expect(lines.join('\n')).toContain(
      'ehmpathy.mechanic.forbid-shouted-readme',
    );
    expect(lines.join('\n')).toContain('bhrain.driver.route-drive-onstop');
    expect(lines.join('\n')).not.toContain(
      'ehmpathy.mechanic.forbid-planmode\n',
    );
    expect(lines.join('\n')).toMatchSnapshot();
  });

  test('a fully priced repo names only its count', () => {
    const lines = asMechLinesReportLines({
      mechFiles: [
        genMechFile({
          repoSlug: 'ehmpathy',
          roleSlug: 'mechanic',
          text: [
            'hook:',
            '  x:',
            '    cost:',
            '      time:',
            '        wall: 9',
          ].join('\n'),
        }),
      ],
      roles: [
        genRole({
          repo: 'ehmpathy',
          slug: 'mechanic',
          commands: ['bash a/x.sh'],
        }),
      ],
      markers: [],
      isSystemdReachable: true,
    });
    expect(lines).toEqual(['🧮 hook lines', '   └─ 1 line in 1 mech.yml']);
  });

  test('names each benched line, each unsupported unit line, and each safety line kept live', () => {
    const lines = asMechLinesReportLines({
      mechFiles: [
        genMechFile({
          repoSlug: 'bhrain',
          roleSlug: 'driver',
          text: [
            'daemon:',
            '  route-reminder-daemon:',
            '    unit: reminder.service',
            '    cost:',
            '      pute:',
            '        cpu.per.min: 600',
          ].join('\n'),
        }),
      ],
      roles: [],
      markers: [
        asMechQuarantineMarkerOfJson({
          key: 'ehmpathy.mechanic.forbid-shouted-readme',
          text: '{"safety":false}',
        }),
        asMechQuarantineMarkerOfJson({
          key: 'ehmpathy.mechanic.check-permissions',
          text: '{"safety":true}',
        }),
      ],
      isSystemdReachable: false,
    });
    expect(lines.join('\n')).toContain(
      'bhrain.driver.route-reminder-daemon (daemon, no systemd user on this host)',
    );
    expect(lines.join('\n')).toContain(
      'cure its cost, then rhx roles mech quarantine del --mech ehmpathy.mechanic.check-permissions',
    );
    expect(lines.join('\n')).toMatchSnapshot();
  });

  test('a host with a user systemd names no unit line unsupported', () => {
    const lines = asMechLinesReportLines({
      mechFiles: [
        genMechFile({
          repoSlug: 'bhrain',
          roleSlug: 'driver',
          text: [
            'daemon:',
            '  route-reminder-daemon:',
            '    unit: reminder.service',
          ].join('\n'),
        }),
      ],
      roles: [],
      markers: [],
      isSystemdReachable: true,
    });
    expect(lines.join('\n')).not.toContain('unsupported');
  });
});
