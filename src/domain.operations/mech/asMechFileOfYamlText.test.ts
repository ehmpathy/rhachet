import { ConstraintError } from 'helpful-errors';
import { getError } from 'test-fns';

import {
  asMechFileOfYamlText,
  MechParseRefusal,
  MechParseRefusals,
} from './asMechFileOfYamlText';

const PATH = '.agent/repo=ehmpathy/role=mechanic/mech.yml';

describe('asMechFileOfYamlText', () => {
  describe('a well-formed file', () => {
    const text = [
      'breach: { runs: 5, window: 30m }',
      'max.hooks: 12',
      'max.hooks.why: the seat pays per call',
      'hook:',
      '  forbid-planmode:',
      '    on: onTool EnterPlanMode',
      '    run: bash .agent/repo=ehmpathy/role=mechanic/inits/forbid-planmode.sh',
      "    deny: 'EnterPlanMode is forbidden'",
      '    cost:',
      '      pute:',
      '        cpu: 4',
      '      time:',
      '        wall: 6',
      '  forbid-shouted-readme:',
      '    on: onTool Write|Edit',
      '    run: bash .agent/repo=ehmpathy/role=mechanic/inits/forbid-shouted-readme.sh',
      `    fits: '"file_path":"[^"]*/[A-Z]+\\.md"'`,
      '    timeout: 25',
      '    safety: true',
      '    replaces: a, b',
      '    cost.toke: 0',
      '  post-format:',
      '    on: onTool Write',
      '    when: after',
      '    run: bash x.sh',
      '    breach: { runs: 2 }',
      '  part-of-format:',
      '    in: post-format',
      '    cost:',
      '      pute:',
      '        cpu: 1',
      '  learner-walk:',
      '    drop: true',
      '    why: superseded by learner.reflect',
      'cron:',
      '  nightly:',
      '    timer: nightly.timer',
      'daemon:',
      '  reminder:',
      '    unit: reminder.service',
      '    cost: { pute: { cpu.per.min: 500 } }',
      'skill:',
      "  'director.hook.*':",
      '    cost:',
      '      time:',
      '        wall: 900',
      '',
    ].join('\n');
    const file = asMechFileOfYamlText({ path: PATH, text });
    const lineNamed = (name: string) =>
      file.lines.find((line) => line.name === name)!;

    test('reads each line, in file order, with its section as kind', () => {
      expect(file.lines.map((line) => [line.name, line.kind])).toEqual([
        ['forbid-planmode', 'hook'],
        ['forbid-shouted-readme', 'hook'],
        ['post-format', 'hook'],
        ['part-of-format', 'hook'],
        ['learner-walk', 'hook'],
        ['nightly', 'cron'],
        ['reminder', 'daemon'],
        ['director.hook.*', 'skill'],
      ]);
    });

    test('reads the root cap', () => {
      expect(file.maxHooks).toEqual({
        count: 12,
        why: 'the seat pays per call',
      });
    });

    test('reads `on:` in rhachet words, with its matcher and a before default', () => {
      expect(lineNamed('forbid-planmode').on).toEqual({
        event: 'onTool',
        when: 'before',
        matcher: 'EnterPlanMode',
      });
      expect(lineNamed('post-format').on).toEqual({
        event: 'onTool',
        when: 'after',
        matcher: 'Write',
      });
    });

    test('reads the nested cost, the fixed deny, the raw fits regex', () => {
      expect(lineNamed('forbid-planmode').cost.pute.cpu).toEqual(4);
      expect(lineNamed('forbid-planmode').cost.time.wall).toEqual(6);
      expect(lineNamed('forbid-planmode').deny).toEqual(
        'EnterPlanMode is forbidden',
      );
      expect(lineNamed('forbid-shouted-readme').fits).toEqual(
        '"file_path":"[^"]*/[A-Z]+\\.md"',
      );
    });

    test('reads timeout, safety, replaces and the flat token key', () => {
      const line = lineNamed('forbid-shouted-readme');
      expect(line.timeout).toEqual({ seconds: 25 });
      expect(line.safety).toEqual(true);
      expect(line.replaces).toEqual(['a', 'b']);
      expect(line.cost.toke).toEqual(0);
    });

    test('a line breach takes the root default for each key it omits', () => {
      expect(lineNamed('forbid-planmode').breach).toEqual({
        runs: 5,
        window: { seconds: 1800 },
      });
      expect(lineNamed('post-format').breach).toEqual({
        runs: 2,
        window: { seconds: 1800 },
      });
    });

    test('reads a part, a drop, a cron timer, a daemon unit and its per-minute bound', () => {
      expect(lineNamed('part-of-format').parent).toEqual('post-format');
      expect(lineNamed('learner-walk').drop).toEqual(true);
      expect(lineNamed('learner-walk').why).toEqual(
        'superseded by learner.reflect',
      );
      expect(lineNamed('nightly').timer).toEqual('nightly.timer');
      expect(lineNamed('reminder').unit).toEqual('reminder.service');
      expect(lineNamed('reminder').cost.pute.cpuPerMinute).toEqual(500);
    });

    test('names the source line of each line', () => {
      expect(lineNamed('forbid-planmode').sourceLine).toEqual(5);
      expect(lineNamed('nightly').sourceLine).toEqual(36);
    });
  });

  test('an empty file has no lines', () => {
    expect(asMechFileOfYamlText({ path: PATH, text: '' }).lines).toEqual([]);
  });

  describe('a refusal names file:line, what was found, and the fix', () => {
    const CASES: Array<{
      description: string;
      text: string;
      expect: { line: number; what: string; fix: string };
    }> = [
      {
        description: 'a flat cost key',
        text: ['hook:', '  x:', '    on: onTool', '    cost.pute: 32'].join(
          '\n',
        ),
        expect: {
          line: 4,
          what: 'a flat cost key is not a line key',
          fix: 'nest it — cost: / pute: / cpu: N',
        },
      },
      {
        description: "claude's event name in `on:` (F16)",
        text: ['hook:', '  x:', '    on: PreToolUse Write'].join('\n'),
        expect: {
          line: 3,
          what: "`on:` names claude's event PreToolUse",
          fix: 'on: onTool Write',
        },
      },
      {
        description: "claude's after event in `on:` names `when: after`",
        text: ['hook:', '  x:', '    on: StopFailure'].join('\n'),
        expect: {
          line: 3,
          what: "`on:` names claude's event StopFailure",
          fix: 'on: onStop, with `when: after`',
        },
      },
      {
        description: 'a claude event no rhachet event places, in `on:`',
        text: ['hook:', '  x:', '    on: SubagentStop'].join('\n'),
        expect: {
          line: 3,
          what: "`on:` names claude's event SubagentStop, which no rhachet event places",
          fix: 'on: <onBoot | onTool | onPermission | onTalk | onStop> <matcher>',
        },
      },
      {
        description: 'the `onTool:` key (F17)',
        text: [
          'hook:',
          '  x:',
          '    on: onTool Write',
          "    onTool: '[A-Z]+\\.md'",
        ].join('\n'),
        expect: {
          line: 4,
          what: '`onTool:` is no line key',
          fix: "fits: '[A-Z]+\\.md'",
        },
      },
      {
        description: 'a tab indent',
        text: ['hook:', '\tx:'].join('\n'),
        expect: {
          line: 2,
          what: 'a tab indent',
          fix: 'indent by two spaces per level',
        },
      },
      {
        description: 'an unknown key',
        text: ['hook:', '  x:', '    on: onTool', '    colour: red'].join('\n'),
        expect: {
          line: 4,
          what: 'unknown key `colour` of a line',
          fix: 'the keys are on, when, run, timeout, cost, delegate, breach, status, why, replaces, safety, drop, fits, deny, front, in, unit, timer',
        },
      },
      {
        description: 'an unknown root key',
        text: ['hooks:', '  x: {}'].join('\n'),
        expect: {
          line: 1,
          what: 'unknown root key `hooks`',
          fix: 'the root has breach, max.hooks, max.hooks.why, and the sections hook: cron: daemon: skill:',
        },
      },
      {
        description: 'a typo of a max key, never skipped as a future max.* key',
        text: ['max.hookz: 12', 'hook:', '  x:', '    on: onTool'].join('\n'),
        expect: {
          line: 1,
          what: 'unknown root key `max.hookz`',
          fix: 'the root has breach, max.hooks, max.hooks.why, and the sections hook: cron: daemon: skill:',
        },
      },
      {
        description: 'the old tool.yml root',
        text: ['per.tool:', '  x: {}'].join('\n'),
        expect: {
          line: 1,
          what: '`per.tool:` is the old tool.yml shape',
          fix: 'move each line under the section of its kind: hook:, cron:, daemon:, or skill:',
        },
      },
      {
        description: 'a drop line with no why',
        text: ['hook:', '  x:', '    drop: true'].join('\n'),
        expect: {
          line: 2,
          what: 'line `x` is a drop line and names no `why:`',
          fix: 'why: <the reason this stock hook is dropped>',
        },
      },
      {
        description: 'a deny whose `on:` names no matcher',
        text: ['hook:', '  x:', '    on: onTool', "    deny: 'no'"].join('\n'),
        expect: {
          line: 2,
          what: 'line `x` has `deny:` and its `on:` names no matcher',
          fix: 'on: onTool <the tool it denies, e.g. EnterPlanMode>',
        },
      },
      {
        description: 'both fits and deny on one line',
        text: [
          'hook:',
          '  x:',
          '    on: onTool Write',
          "    fits: 'a'",
          "    deny: 'no'",
        ].join('\n'),
        expect: {
          line: 2,
          what: 'line `x` has both `fits:` and `deny:`, yet a deny never runs its hook',
          fix: 'keep one',
        },
      },
      {
        description: 'an empty fits regex',
        text: ['hook:', '  x:', '    on: onTool Write', "    fits: ''"].join(
          '\n',
        ),
        expect: {
          line: 4,
          what: '`fits:` is an empty regex, which fits every payload',
          fix: 'name the literal the hook tests, or drop the key',
        },
      },
      {
        description: 'a fits regex that does not compile',
        text: [
          'hook:',
          '  x:',
          '    on: onTool Write',
          "    fits: '[^\"*\\.md'",
        ].join('\n'),
        expect: {
          line: 2,
          what: 'line `x` has a `fits:` regex that does not compile',
          fix: 'fix the regex',
        },
      },
      {
        description: 'fits outside a hook line',
        text: ['cron:', '  x:', '    timer: t', "    fits: 'a'"].join('\n'),
        expect: {
          line: 4,
          what: '`fits:` belongs to a hook: line (this line is under cron:)',
          fix: 'move the line under hook:, or drop `fits:`',
        },
      },
      {
        description: '`on:` outside a hook line',
        text: ['cron:', '  x:', '    on: onBoot'].join('\n'),
        expect: {
          line: 3,
          what: '`on:` belongs to a hook: line (this line is under cron:)',
          fix: 'a cron names when it runs by `timer:`',
        },
      },
      {
        description: 'an after moment on an event that has none',
        text: ['hook:', '  x:', '    on: onTalk', '    when: after'].join('\n'),
        expect: {
          line: 4,
          what: 'a onTalk line has no after moment',
          fix: 'drop `when: after`',
        },
      },
      {
        description: 'a cron line with no timer',
        text: ['cron:', '  x:', '    run: bash x.sh'].join('\n'),
        expect: {
          line: 2,
          what: 'cron line `x` names no `timer:`',
          fix: 'timer: <the timer that runs it>',
        },
      },
      {
        description: 'a daemon line with no unit and no run',
        text: ['daemon:', '  x:', '    why: loops'].join('\n'),
        expect: {
          line: 2,
          what: 'daemon line `x` names no `unit:` and no `run:`',
          fix: 'unit: <its systemd user unit>, or run: <the file of its loop>',
        },
      },
      {
        description: 'a part whose parent is absent',
        text: ['hook:', '  x:', '    in: y'].join('\n'),
        expect: {
          line: 2,
          what: 'line `x` names `in: y`, and no line of this file has that name',
          fix: 'in: <a line of this file>',
        },
      },
      {
        description: 'a line named twice across sections',
        text: [
          'hook:',
          '  x:',
          '    on: onBoot',
          'cron:',
          '  x:',
          '    timer: t',
        ].join('\n'),
        expect: {
          line: 5,
          what: 'line `x` is named twice (also at line 2)',
          fix: 'name each line once',
        },
      },
      {
        description: 'a bound that is no whole number',
        text: ['hook:', '  x:', '    on: onBoot', '    timeout: soon'].join(
          '\n',
        ),
        expect: {
          line: 4,
          what: '`timeout` must be a whole number',
          fix: 'timeout: <a whole number, e.g. 20>',
        },
      },
    ];

    CASES.forEach((thisCase) =>
      test(thisCase.description, async () => {
        const error = await getError(async () =>
          asMechFileOfYamlText({ path: PATH, text: thisCase.text }),
        );
        expect(error).toBeInstanceOf(ConstraintError);
        expect(error.message).toContain(
          `${PATH}:${thisCase.expect.line}: ${thisCase.expect.what}`,
        );
        expect((error as ConstraintError).metadata?.fix).toContain(
          thisCase.expect.fix,
        );
      }),
    );
  });

  describe('a file with many lines to move', () => {
    test('one refusal lists every line, each at its file:line with its fix', async () => {
      const error = await getError(async () =>
        asMechFileOfYamlText({
          path: PATH,
          text: [
            'hook:',
            '  a:',
            '    on: PreToolUse Write',
            '  b:',
            '    on: onTool Write',
            "    onTool: '[A-Z]+\\.md'",
            '  c:',
            '    on: Stop',
          ].join('\n'),
        }),
      );
      expect(error).toBeInstanceOf(MechParseRefusals);
      const refusals = (error as MechParseRefusals).refusals;
      expect(refusals.map((refusal) => refusal.at.split(': ')[0])).toEqual([
        `${PATH}:3`,
        `${PATH}:6`,
        `${PATH}:8`,
      ]);
      expect(error.message).toContain(`${PATH}: 3 lines to change`);
    });

    test('a file with one line to move is refused as that line alone', async () => {
      const error = await getError(async () =>
        asMechFileOfYamlText({
          path: PATH,
          text: ['hook:', '  c:', '    on: Stop'].join('\n'),
        }),
      );
      expect(error).toBeInstanceOf(MechParseRefusal);
      expect(error.message).toContain(`${PATH}:3: `);
    });
  });
});
