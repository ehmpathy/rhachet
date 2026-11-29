import { genSampleRoleWithHooks } from '@src/.test/assets/genSampleRoleWithHooks';
import type { Role } from '@src/domain.objects/Role';
import type { RoleHooksOnBrain } from '@src/domain.objects/RoleHooksOnBrain';

import { asMechFileOfYamlText } from './asMechFileOfYamlText';
import { asRoleWithMechLines } from './asRoleWithMechLines';

const DIR = '.agent/repo=ehmpathy/role=mechanic/inits/claude.hooks';
const linesOf = (text: string) =>
  asMechFileOfYamlText({ path: 'mech.yml', text }).lines;
const genRole = (onBrain: RoleHooksOnBrain): Role =>
  genSampleRoleWithHooks({ repo: 'ehmpathy', slug: 'mechanic', onBrain });

describe('asRoleWithMechLines', () => {
  test('no lines leaves the role as declared', () => {
    const role = genRole({
      onTool: [{ command: `bash ${DIR}/x.sh`, timeout: 'PT5S' }],
    });
    expect(asRoleWithMechLines({ role, lines: [] })).toBe(role);
  });

  test('a priced line leaves its hook as declared', () => {
    const role = genRole({
      onTool: [{ command: `bash ${DIR}/x.sh`, timeout: 'PT5S' }],
    });
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        ['hook:', '  x:', '    cost:', '      pute:', '        cpu: 4'].join(
          '\n',
        ),
      ),
    });
    expect(shaped.hooks?.onBrain?.onTool).toEqual(role.hooks?.onBrain?.onTool);
  });

  test('a drop line takes out the stock hook it names, on every event', () => {
    const role = genRole({
      onTool: [
        { command: `bash ${DIR}/learner-walk.sh`, timeout: 'PT5S' },
        { command: `bash ${DIR}/kept.sh`, timeout: 'PT5S' },
      ],
      onStop: [{ command: `bash ${DIR}/learner-walk.sh`, timeout: 'PT5S' }],
    });
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        [
          'hook:',
          '  learner-walk:',
          '    drop: true',
          '    why: superseded',
        ].join('\n'),
      ),
    });
    expect(shaped.hooks?.onBrain?.onTool).toEqual([
      { command: `bash ${DIR}/kept.sh`, timeout: 'PT5S' },
    ]);
    expect(shaped.hooks?.onBrain?.onStop).toEqual([]);
  });

  test('an own hook line adds its hook, with its matcher, moment and timeout', () => {
    const role = genRole({});
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        [
          'hook:',
          '  post-format:',
          '    on: onTool Write|Edit',
          '    when: after',
          `    run: bash ${DIR}/post-format.sh`,
          '    timeout: 25',
        ].join('\n'),
      ),
    });
    expect(shaped.hooks?.onBrain?.onTool).toEqual([
      {
        command: `bash ${DIR}/post-format.sh`,
        timeout: { seconds: 25 },
        filter: { what: 'Write|Edit', when: 'after' },
      },
    ]);
  });

  test('an own hook line whose file a declared hook already runs adds naught', () => {
    const role = genRole({
      onBoot: [{ command: `bash ${DIR}/boot.sh`, timeout: 'PT5S' }],
    });
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        [
          'hook:',
          '  boot:',
          '    on: onBoot',
          `    run: bash ${DIR}/boot.sh`,
        ].join('\n'),
      ),
    });
    expect(shaped.hooks?.onBrain?.onBoot).toEqual(role.hooks?.onBrain?.onBoot);
  });

  test('a fast own hook stands in place of the stock hook it is the fast form of', () => {
    const role = genRole({
      onTool: [
        {
          command: `bash ${DIR}/pretooluse.forbid-planmode.sh`,
          timeout: 'PT5S',
        },
      ],
    });
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        [
          'hook:',
          '  forbid-planmode.fast:',
          '    on: onTool EnterPlanMode',
          `    run: bash .agent/repo=.mods/role=mechanic/inits/pretooluse.forbid-planmode.fast.sh`,
        ].join('\n'),
      ),
    });
    expect(shaped.hooks?.onBrain?.onTool?.map((hook) => hook.command)).toEqual([
      'bash .agent/repo=.mods/role=mechanic/inits/pretooluse.forbid-planmode.fast.sh',
    ]);
  });

  test('an own hook stands in place of each stock hook its replaces names', () => {
    const role = genRole({
      onStop: [
        { command: `bash ${DIR}/onstop.route-drive.sh`, timeout: 'PT5S' },
      ],
    });
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        [
          'hook:',
          '  nudge:',
          '    on: onStop',
          '    run: bash x/route.drive.nudge.sh',
          '    replaces: route-drive',
        ].join('\n'),
      ),
    });
    expect(shaped.hooks?.onBrain?.onStop?.map((hook) => hook.command)).toEqual([
      'bash x/route.drive.nudge.sh',
    ]);
  });

  test('a part, a retired line, and a line with no run add no hook', () => {
    const role = genRole({});
    const shaped = asRoleWithMechLines({
      role,
      lines: linesOf(
        [
          'hook:',
          '  parent:',
          '    on: onBoot',
          '    run: bash p.sh',
          '  part:',
          '    in: parent',
          '  old:',
          '    on: onBoot',
          '    run: bash old.sh',
          '    status: retire',
          '  priced-only:',
          '    on: onBoot',
        ].join('\n'),
      ),
    });
    expect(shaped.hooks?.onBrain?.onBoot?.map((hook) => hook.command)).toEqual([
      'bash p.sh',
    ]);
  });
});
