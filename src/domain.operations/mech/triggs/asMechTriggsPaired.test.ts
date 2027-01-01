import { given, then, when } from 'test-fns';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
} from '@src/.test/assets/genSampleMechTriggs';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';

import { asMechTriggsPaired } from './asMechTriggsPaired';

/** a sock of one skill, by its call and what it takes */
const sock = (kind: string, filter: string | null): MechTriggDeclared =>
  genSampleMechTriggDeclared({
    invoke: `rhx say.hello --kind ${kind}`,
    filter,
  });
const review = sock('review', 'review');
const check = sock('check', 'check');

/** a cron of one skill, by its call */
const cron = (call: string): MechTriggDeclared =>
  genSampleMechTriggDeclared({
    kind: 'cron',
    trigg: 'cron://PT1H',
    source: 'rhx get cron://PT1H --output echo',
    invoke: `rhx say.hello ${call}`,
    eventsMost: null,
  });

const CASES: {
  description: string;

  /** as they were as they were installed, by name, and as they are now */
  was: [string, MechTriggDeclared][];
  now: MechTriggDeclared[];

  /** which name is which of the declared, by where it is now */
  pairs: [string, number][];
}[] = [
  {
    description: 'naught edited: each has its own',
    was: [
      ['a', review],
      ['b', check],
    ],
    now: [review, check],
    pairs: [
      ['a', 0],
      ['b', 1],
    ],
  },
  {
    description: 'one added above it: it is the one it was',
    was: [['a', review]],
    now: [check, review],
    pairs: [['a', 1]],
  },
  {
    description: 'the two swapped: each its own',
    was: [
      ['a', review],
      ['b', check],
    ],
    now: [check, review],
    pairs: [
      ['a', 1],
      ['b', 0],
    ],
  },
  {
    description: 'the first of two taken out: it is left',
    was: [
      ['a', review],
      ['b', check],
    ],
    now: [check],
    pairs: [['b', 0]],
  },
  {
    description: 'one call edited: known by its filter',
    was: [
      ['a', review],
      ['b', check],
    ],
    now: [sock('review.v2', 'review'), check],
    pairs: [
      ['a', 0],
      ['b', 1],
    ],
  },
  {
    description: 'both calls edited, with a filter each: known by those',
    was: [
      ['a', review],
      ['b', check],
    ],
    now: [sock('check.v2', 'check'), sock('review.v2', 'review')],
    pairs: [
      ['a', 1],
      ['b', 0],
    ],
  },
  {
    description: 'both calls edited, with one filter: none',
    was: [
      ['a', sock('x', null)],
      ['b', sock('y', null)],
    ],
    now: [sock('x.v2', null), sock('y.v2', null)],
    pairs: [],
  },
  {
    description: 'one edited, and one added with its filter: none (F279)',
    was: [['a', review]],
    now: [sock('review.v2', 'review'), sock('review.v3', 'review')],
    pairs: [],
  },
  {
    description: 'its filter alone edited: known by its call',
    was: [['a', review]],
    now: [{ ...review, filter: 'check' }],
    pairs: [['a', 0]],
  },
  {
    description: 'its call and its filter edited: another one',
    was: [['a', review]],
    now: [check],
    pairs: [],
  },
  {
    description: 'its `--limit` alone edited: the same one',
    was: [['a', review]],
    now: [
      {
        ...review,
        source: 'rhx get sock://github.events --output echo --limit 9',
        eventsMost: 9,
      },
    ],
    pairs: [['a', 0]],
  },
  {
    description: 'changed to another skill: another one',
    was: [['a', review]],
    now: [{ ...review, skill: 'skill://repo=.this/role=any/skill=use.testdb' }],
    pairs: [],
  },
  {
    description: 'two roles with one call: each its own role’s',
    was: [
      ['a', review],
      ['b', { ...review, role: { repo: 'surfschool', role: 'surfer' } }],
    ],
    now: [{ ...review, role: { repo: 'surfschool', role: 'surfer' } }, review],
    pairs: [
      ['a', 1],
      ['b', 0],
    ],
  },
  {
    description: 'crons, both calls edited: one by one, by name and by line',
    was: [
      ['b', cron('two')],
      ['a', cron('one')],
    ],
    now: [cron('one.v2'), cron('two.v2')],
    pairs: [
      ['a', 0],
      ['b', 1],
    ],
  },
  {
    description: 'crons, one edited and one added: one, and one to install',
    was: [['a', cron('one')]],
    now: [cron('one.v2'), cron('two')],
    pairs: [['a', 0]],
  },
  {
    description: 'crons, one of two left, and edited: one, and one left (F280)',
    was: [
      ['a', cron('one')],
      ['b', cron('two')],
    ],
    now: [cron('one.v2')],
    pairs: [['a', 0]],
  },
  {
    description:
      'crons, the first line added: the one that is the same goes first',
    was: [['a', cron('one')]],
    now: [cron('two'), cron('one')],
    pairs: [['a', 1]],
  },
];

describe('asMechTriggsPaired', () => {
  given('[case1] what is installed, and what is declared', () => {
    CASES.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        then('each pair is the one, and all else is left', () => {
          const installed = thisCase.was.flatMap(
            ([name, of]): MechTriggInstalled[] => [
              genSampleMechTriggInstalled({ of, trigg8: name }),
            ],
          );
          const found = asMechTriggsPaired({
            installed,
            declared: thisCase.now,
          });
          const pairs = found.pairs
            .flatMap(({ installed: one, declared }): [string, number][] => [
              [one.trigg8, thisCase.now.indexOf(declared)],
            ])
            .sort(([a], [b]) => (a < b ? -1 : 1));
          expect(pairs).toEqual(thisCase.pairs);
          expect(found.installedLeft).toEqual(
            installed.filter(
              (one) => !pairs.some(([name]) => name === one.trigg8),
            ),
          );
          expect(found.declaredLeft).toEqual(
            thisCase.now.filter((_, at) => !pairs.some(([, to]) => to === at)),
          );
        });
      }),
    );
  });
});
