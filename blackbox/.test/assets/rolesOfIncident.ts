import { asShellLinesOfDetached } from './asShellLinesOfDetached';

/**
 * .what = six skills that once starved a box together, by their shapes, and the budgets of their three roles
 * .why = what each does to a box is all that a budget sees of it: how it forks, burns, detaches, or is called at
 *   once. so the shape is the proof, and the skill's own work is left out
 *
 * .note = none has a guard of its own at its top: the budget alone is to catch it
 * .note = each would go on for a minute at most, were no one to end it
 */
export const ROLES_OF_INCIDENT = {
  any: {
    skills: {
      // one reader, bounded by itself, and called by many at once. each stays till `go` is there
      'git.crew.poll':
        'echo up >> polled\nuntil [ -e go ]; do sleep 0.1; done\necho "9 crews"',
    },
    mech: [
      'skills:',
      "  git.crew.poll: { budget: { time: { wall: PT1M }, proc: { width: 'TASK 4' } } }",
    ],
  },
  director: {
    skills: {
      // a process per seat, all at once, and then a wait for them all
      'director.waits': 'for seat in {1..80}; do sleep 60 & done\nwait',

      // a few subshells at once, each of them heavy
      'director.shiptree': [
        'for tree in {1..8}; do',
        '  ( until [ "$SECONDS" -gt 60 ]; do :; done ) &',
        'done',
        'wait',
      ].join('\n'),

      // it answers at once, and leaves its refresh to go on without it
      'fleet.asks': [
        ...asShellLinesOfDetached({ name: 'asks-refresh', seconds: 60 }),
        'disown',
        'echo "3 asks"',
      ].join('\n'),

      // a leaf that a daemon calls: small, whoever calls it
      'git.pull.get': 'sleep 0.2\necho "pull 42 is open"',
    },
    mech: [
      'budget:',
      "  sum: { proc: { width: 'TASK 12' } }",
      "  per: { default: { time: { wall: PT1M }, proc: { width: 'TASK 4', depth: 'TASK 64' } } }",
      'skills:',
      "  director.shiptree: { budget: { time: { cpu: PT1S }, iron: { cpu: { rate: 'CORE 0.5' } } } }",
    ],
  },
  prioritizer: {
    skills: {
      // no loop and no fork that lasts: only a pile of callers could make it dear
      'eco.priority': 'printf "2 wax\\n1 tide\\n" | sort | head -n 1',
    },
    mech: [
      'skills:',
      "  eco.priority: { budget: { time: { wall: PT1M }, proc: { width: 'TASK 2' } } }",
    ],
  },
};
