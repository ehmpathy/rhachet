import { asMechFaultsBound } from './asMechFaultsBound';
import { asMechFileLost } from './asMechFileLost';
import { asRepoMechFileKept } from './asRepoMechFileKept';
import { asRepoMechManifestOfYaml } from './asRepoMechManifestOfYaml';
import { asRoleMechFileKept } from './asRoleMechFileKept';
import { asRoleMechManifestOfYaml } from './asRoleMechManifestOfYaml';

const FILE = 'mech.yml';
const LAST = 'what it last had, till it is fixed';

/** what binds by each fault of a text, where its last version was `last`, or there was none */
const asBindsOf = (input: {
  of: 'role' | 'mod' | 'repo';
  now: string[];
  last: string[] | null;
}): (string | null)[] => {
  const { of, last } = input;
  const text = input.now.join('\n');
  const faults = (() => {
    if (of === 'repo') {
      const asRead = (lines: string[]) =>
        asRepoMechManifestOfYaml({ text: lines.join('\n'), file: FILE });
      const read = asRead(input.now);
      const now = { file: FILE, text, ...read, lost: asMechFileLost(read) };
      const kept = asRepoMechFileKept({
        now,
        last: last && asRead(last).manifest,
      });
      return asMechFaultsBound({
        faults: read.faults,
        of,
        now: read.manifest,
        kept: kept.manifest,
      });
    }
    const asRead = (lines: string[]) =>
      asRoleMechManifestOfYaml({
        text: lines.join('\n'),
        file: FILE,
        owner: 'here',
        by: of,
      });
    const read = asRead(input.now);
    const now = { file: FILE, text, ...read, lost: asMechFileLost(read) };
    const kept = asRoleMechFileKept({
      now,
      last: last && asRead(last).manifest,
    });
    return asMechFaultsBound({
      faults: read.faults,
      of,
      now: read.manifest,
      kept: kept.manifest,
    });
  })();
  return faults.flatMap((fault) => [fault.binds]);
};

const CRON = ['    - source: rhx get cron://PT1H --output echo'];
const CRON_SOUND = ['triggs:', '  cron:', ...CRON, '      invoke: rhx wax'];
const CRON_SLIP = [...CRON_SOUND.slice(0, 3), '      invoke: rhx wax | cat'];
const SOCK_SLIP = [
  'triggs:',
  '  sock:',
  '    - source: rhx get sock://tide.events --output echo',
  '      filter: null',
  '      invoke: rhx wax | cat',
];
const HOOK_SOUND = [
  'triggs:',
  '  hook:',
  '    - source: hook://brain.onTool',
  '      filter: { what: Bash, when: before }',
  '      invoke: rhx guard',
];
const HOOK_SLIP = [
  ...HOOK_SOUND.slice(0, 3),
  "      filter: { what: '(', when: before }",
  '      invoke: rhx guard',
];
const BAN_SOUND = [
  'triggs:',
  '  cron:',
  '    - source: cron://PT1H',
  '      forbid: { reason: it naps }',
];
const BAN_SLIP = [...BAN_SOUND.slice(0, 3), '      forbid: { why: it naps }'];

const TEST_CASES: {
  description: string;
  given: Parameters<typeof asBindsOf>[0];
  expect: string;
}[] = [
  // a trigg, by its kind
  {
    description: 'a cron that was installed: what it last had',
    given: { of: 'role', now: CRON_SLIP, last: CRON_SOUND },
    expect: LAST,
  },
  {
    description: 'a cron that never was: not installed',
    given: { of: 'role', now: CRON_SLIP, last: null },
    expect: 'it is not installed',
  },
  {
    description: 'a cron new to a file that was sound: not installed',
    given: { of: 'role', now: CRON_SLIP, last: HOOK_SOUND },
    expect: 'it is not installed',
  },
  {
    description: 'a sock that never was: not installed',
    given: { of: 'role', now: SOCK_SLIP, last: CRON_SOUND },
    expect: 'it is not installed',
  },
  {
    description: 'a guard that was installed: what it last had',
    given: { of: 'role', now: HOOK_SLIP, last: HOOK_SOUND },
    expect: LAST,
  },
  {
    description: 'a guard that never was: not installed',
    given: { of: 'role', now: HOOK_SLIP, last: null },
    expect: 'it is not installed',
  },

  // a list of them, and a word at the top
  {
    description: 'a mistyped kind over a guard that was installed',
    given: { of: 'role', now: ['triggs: { hooks: [] }'], last: HOOK_SOUND },
    expect: LAST,
  },
  {
    description: 'a mistyped kind in a file with no last version',
    given: { of: 'role', now: ['triggs: { hooks: [] }'], last: null },
    expect: 'no trigg under it is installed',
  },
  {
    description: 'a mistyped header over a guard that was installed',
    given: { of: 'role', now: ['trigs: {}'], last: HOOK_SOUND },
    expect: LAST,
  },
  {
    description: 'a mistyped header in a file with no last version',
    given: { of: 'role', now: ['trigs: {}'], last: null },
    expect: 'naught under it binds',
  },

  // a skill, and its keeper
  {
    description: 'a keeper that was one: what it last had',
    given: {
      of: 'role',
      now: ['skills: { dock.up: { keeper: {} } }'],
      last: ['skills: { dock.up: { keeper: { reason: tests share it } } }'],
    },
    expect: LAST,
  },
  {
    description: 'a keeper of a skill that was known, and was none',
    given: {
      of: 'role',
      now: ['skills: { dock.up: { keeper: {} } }'],
      last: ['skills: { dock.up: { budget: { time: { wall: PT1S } } } }'],
    },
    expect: 'it is no keeper, so what it leaves alive is ended',
  },
  {
    description: 'a skill that was never read here',
    given: { of: 'role', now: ['skills: { wax: soon }'], last: null },
    expect: 'naught that it says of that skill binds',
  },

  // a whole file
  {
    description: 'a role file that was sound',
    given: { of: 'role', now: ['triggs: ['], last: CRON_SOUND },
    expect: LAST,
  },
  {
    description: 'a role file that never was',
    given: { of: 'role', now: ['triggs: ['], last: null },
    expect:
      'its skills have the budget of this repo alone, and no trigg of it is installed',
  },
  {
    description: 'a mod that never was sound: its package has the word',
    given: { of: 'mod', now: ['skills: ['], last: null },
    expect: 'the role is as its package has it',
  },
  {
    description: "the repo's file that was sound",
    given: {
      of: 'repo',
      now: ['budget: ['],
      last: ['budget: { time: { wall: PT1M } }'],
    },
    expect: LAST,
  },
  {
    description: "the repo's file that never was",
    given: { of: 'repo', now: ['budget: ['], last: null },
    expect: 'this repo has no budget of its own, and forbids no trigg',
  },
  {
    description: "a ban of the repo's file that was in force",
    given: { of: 'repo', now: BAN_SLIP, last: BAN_SOUND },
    expect: LAST,
  },
  {
    description: "a ban of the repo's file that never was",
    given: { of: 'repo', now: BAN_SLIP, last: null },
    expect: 'it is neither limited nor forbidden here',
  },

  // one whose parser knew
  {
    description: 'a value at fault: as its parser said',
    given: {
      of: 'role',
      now: ['skills: { wax: { budget: { time: { wall: soon } } } }'],
      last: null,
    },
    expect: "the repo's own, where .agent/budget.mech.yml has one",
  },
];

describe('asMechFaultsBound', () => {
  TEST_CASES.forEach((thisCase) =>
    test(thisCase.description, () => {
      expect(asBindsOf(thisCase.given)).toEqual([thisCase.expect]);
    }),
  );
});
