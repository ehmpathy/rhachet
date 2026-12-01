import { then } from 'test-fns';

import { genSampleMechLine } from '@src/.test/assets/genSampleMechLine';
import type { MechLine } from '@src/domain.objects/MechLine';

import { isMechLineInPlaceOfHookCommand } from './isMechLineInPlaceOfHookCommand';

const TEST_CASES: Array<{
  description: string;
  line: Partial<MechLine>;
  command: string;
  expect: boolean;
}> = [
  {
    description: 'a .fast file stands in place of its stock file',
    line: { run: 'bash hooks/pretooluse.x.fast.sh' },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'a .fast file in another dir still stands in place',
    line: { run: 'bash mods/pretooluse.x.fast.sh' },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'the very same file stands in place of naught',
    line: { run: 'bash hooks/a.sh', replaces: ['a'] },
    command: 'bash hooks/a.sh',
    expect: false,
  },
  {
    description: 'a replaces that names the stock file with its suffix',
    line: { run: 'bash mods/mine.sh', replaces: ['pretooluse.x.sh'] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'a replaces that drops the event prefix',
    line: { run: 'bash mods/mine.sh', replaces: ['x'] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'a replaces reads - and _ as a dot',
    line: { run: 'bash mods/mine.sh', replaces: ['pretooluse_x'] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'a replaces reads the dash form of a dotted stock name',
    line: { run: 'bash mods/mine.sh', replaces: ['check-permissions'] },
    command: 'bash hooks/pretooluse.check.permissions.sh',
    expect: true,
  },
  {
    description: 'a replaces reads case alike',
    line: { run: 'bash mods/mine.sh', replaces: ['PreToolUse.X'] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'a replaces that only ends with the stock tail is no match',
    line: { run: 'bash mods/mine.sh', replaces: ['x'] },
    command: 'bash hooks/pretooluse.xy.sh',
    expect: false,
  },
  {
    description: 'a replaces of another hook is no match',
    line: { run: 'bash mods/mine.sh', replaces: ['other'] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: false,
  },
  {
    description:
      'a line with no replaces and no .fast stands in place of naught',
    line: { run: 'bash mods/mine.sh', replaces: [] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: false,
  },
  {
    description: 'a line with no run still replaces by name',
    line: { run: null, replaces: ['pretooluse.x'] },
    command: 'bash hooks/pretooluse.x.sh',
    expect: true,
  },
  {
    description: 'a command with no path matches a replaces that ends it',
    line: { run: 'bash mods/mine.sh', replaces: ['foo'] },
    command: 'rhx foo',
    expect: true,
  },
  {
    description: 'a command that is the replaces word matches',
    line: { run: 'bash mods/mine.sh', replaces: ['foo'] },
    command: 'foo',
    expect: true,
  },
  {
    description: 'a command with no path and no replaces match is false',
    line: { run: 'bash mods/mine.sh', replaces: ['foo'] },
    command: 'rhx bar',
    expect: false,
  },
  {
    description: 'a replaces with a dir matches the tail of the command',
    line: { run: 'bash mods/mine.sh', replaces: ['hooks/guard.sh'] },
    command: 'bash hooks/guard.sh',
    expect: true,
  },
  {
    description: 'a .fast word that is not a suffix is no match',
    line: { run: 'bash hooks/x.fast.extra.sh' },
    command: 'bash hooks/x.sh',
    expect: false,
  },
];

describe('isMechLineInPlaceOfHookCommand', () => {
  TEST_CASES.forEach((thisCase) =>
    then(thisCase.description, () => {
      expect(
        isMechLineInPlaceOfHookCommand({
          line: genSampleMechLine(thisCase.line),
          command: thisCase.command,
        }),
      ).toEqual(thisCase.expect);
    }),
  );
});
