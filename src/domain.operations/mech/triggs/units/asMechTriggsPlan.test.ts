import { MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import {
  genSampleMechTriggDeclared,
  genSampleMechTriggInstalled,
  genSampleMechTriggsView,
} from '@src/.test/assets/genSampleMechTriggs';
import type { MechTriggInstalled } from '@src/domain.objects/mech/MechTriggInstalled';
import type { MechTriggsView } from '@src/domain.objects/mech/MechTriggsView';
import { asMechTriggsPaired } from '@src/domain.operations/mech/triggs/asMechTriggsPaired';

import { asMechTriggsPlan, type MechTriggStep } from './asMechTriggsPlan';
import { getOneMechTriggSight } from './getOneMechTriggSight';

const OWN = { repo: '.this', role: 'any' };
const SURFER = { repo: 'surfschool', role: 'surfer' };
const review = genSampleMechTriggDeclared({ filter: 'review' });
const reviewEdited = { ...review, invoke: 'rhx say.hello --loud' };
const reviewRefiltered = { ...review, filter: 'check' };
const ofSurfer = { ...review, role: SURFER };
const FOREMAN = { serial: 'c1', roles: [SURFER] };
const read = (...refs: (typeof OWN)[]): MechTriggsView['roles'] =>
  refs.flatMap((ref) => [{ ref, status: 'read' }]);

/** a step in one line, so a case can be read at a glance */
const asLine = (step: MechTriggStep): string => {
  if (step.word === 'rewrite') return `rewrite ${step.anew.join('+')}`;
  if (step.word === 'add') return `add by ${step.carrier}`;
  return step.word;
};

/** how one installed trigg looks, in one word */
const asSightLine = (
  installed: MechTriggInstalled,
  view: MechTriggsView,
): string => {
  const [pair] = asMechTriggsPaired({
    installed: [installed],
    declared: view.declared,
  }).pairs;
  const declared = pair?.declared ?? null;
  const sight = getOneMechTriggSight({ installed, declared, view });
  return sight.word === 'unseen' ? `unseen by ${sight.cause}` : sight.word;
};

/** one installed trigg, a look at the worktree, how it looks, and what each sync does with it */
const CASES: {
  description: string;
  installed: MechTriggInstalled;
  view: Partial<MechTriggsView>;
  sight: string;
  init: string[];
  clone: string[];
}[] = [
  {
    description: 'as it was installed',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [review] },
    sight: 'seen',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description: 'its call edited',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [reviewEdited] },
    sight: 'seen',
    init: ['rewrite call'],
    clone: ['stay'],
  },
  {
    description: 'its filter edited',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [reviewRefiltered] },
    sight: 'unseen by filter',
    init: ['rewrite filter'],
    clone: ['stay'],
  },
  {
    description: 'taken out of its file',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: {},
    sight: 'unseen by absent',
    init: ['go'],
    clone: ['stay'],
  },
  {
    description: 'its role’s file can’t be read, and has no last words of it',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { roles: [{ ref: OWN, status: 'unread' }] },
    sight: 'unseen by role',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description:
      'its role’s file can’t be read, and has last words of it (F365)',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [review], roles: [{ ref: OWN, status: 'unread' }] },
    sight: 'seen',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description: 'its role has no `mech.yml` any more',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { roles: [{ ref: OWN, status: 'none' }] },
    sight: 'unseen by absent',
    init: ['go'],
    clone: ['stay'],
  },
  {
    description: 'its role is one of this repo’s, and its dir is gone (F261)',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { roles: [], tree: [] },
    sight: 'unseen by absent',
    init: ['go'],
    clone: ['stay'],
  },
  {
    description: 'its role is a package’s, and is gone',
    installed: genSampleMechTriggInstalled({ of: ofSurfer }),
    view: {},
    sight: 'uncarried',
    init: ['go'],
    clone: ['go'],
  },
  {
    description: 'a package’s role gone, amid a rebase (F269)',
    installed: genSampleMechTriggInstalled({ of: ofSurfer }),
    view: { git: 'rebase' },
    sight: 'unseen by absent',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description: 'its filter edited, amid a rebase',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [reviewRefiltered], git: 'rebase' },
    sight: 'unseen by filter',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description: 'its kind was left out',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [review], leftOut: ['sock'] },
    sight: 'uncarried',
    init: ['go'],
    clone: ['go'],
  },
  {
    description: 'a clone alone brought it, and is alive',
    installed: genSampleMechTriggInstalled({ of: ofSurfer, carrier: 'clone' }),
    view: { declared: [ofSurfer], roles: read(SURFER), clones: [FOREMAN] },
    sight: 'seen',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description: 'a clone alone brought it, and has exited',
    installed: genSampleMechTriggInstalled({ of: ofSurfer, carrier: 'clone' }),
    view: { declared: [ofSurfer], roles: read(SURFER) },
    sight: 'uncarried',
    init: ['go'],
    clone: ['go'],
  },
  {
    description: 'a clone brought it, and the tree’s list has its role since',
    installed: genSampleMechTriggInstalled({ of: ofSurfer, carrier: 'clone' }),
    view: { declared: [ofSurfer], roles: read(SURFER), tree: [SURFER] },
    sight: 'seen',
    init: ['rewrite carrier'],
    clone: ['stay'],
  },
  {
    description: 'the tree’s list can’t be read (F270)',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [review], tree: null },
    sight: 'unseen by role',
    init: ['stay'],
    clone: ['stay'],
  },
  {
    description: 'the tree’s list can’t be read, and a clone has its role',
    installed: genSampleMechTriggInstalled({ of: ofSurfer }),
    view: {
      declared: [{ ...reviewEdited, role: SURFER }],
      roles: read(SURFER),
      tree: null,
      clones: [FOREMAN],
    },
    sight: 'seen',
    init: ['rewrite call'],
    clone: ['stay'],
  },
  {
    description:
      'the tree’s list has its role no more, and its filter was edited',
    installed: genSampleMechTriggInstalled({ of: ofSurfer }),
    view: {
      declared: [{ ...reviewRefiltered, role: SURFER }],
      roles: read(SURFER),
    },
    sight: 'unseen by absent',
    init: ['go'],
    clone: ['stay'],
  },
  {
    description: 'its call and its filter edited: another one',
    installed: genSampleMechTriggInstalled({ of: review }),
    view: { declared: [{ ...reviewEdited, filter: 'check' }] },
    sight: 'unseen by absent',
    init: ['go', 'add by tree'],
    clone: ['stay', 'wait'],
  },
];

describe('asMechTriggsPlan', () => {
  given('[case1] one that is installed', () => {
    CASES.forEach(({ description, installed, ...thisCase }, index) =>
      when(`[t${index}] ${description}`, () => {
        const view = genSampleMechTriggsView(thisCase.view);
        const linesOf = (by: 'init' | 'clone'): string[] =>
          asMechTriggsPlan({ installed: [installed], view, by }).flatMap(
            (step) => [asLine(step)],
          );

        then(`it is ${thisCase.sight}`, () => {
          expect(asSightLine(installed, view)).toEqual(thisCase.sight);
        });

        then(`an init has it ${thisCase.init.join(', ')}`, () => {
          expect(linesOf('init')).toEqual(thisCase.init);
        });

        then(`an enroll or an exit has it ${thisCase.clone.join(', ')}`, () => {
          expect(linesOf('clone')).toEqual(thisCase.clone);
        });
      }),
    );
  });

  given('[case2] one that is declared, and that no unit names', () => {
    const NEW: {
      description: string;
      view: Partial<MechTriggsView>;
      peers: MechTriggInstalled[];
      init: string[];
      clone: string[];
    }[] = [
      {
        description: 'of a role the tree carries',
        view: { declared: [review] },
        peers: [],
        init: ['add by tree'],
        clone: ['wait'],
      },
      {
        description: 'of a role the tree carries, amid a rebase (F277)',
        view: { declared: [review], git: 'rebase' },
        peers: [],
        init: ['wait'],
        clone: ['wait'],
      },
      {
        description: 'of a role only a clone here carries',
        view: { declared: [ofSurfer], clones: [FOREMAN] },
        peers: [],
        init: ['add by clone'],
        clone: ['add by clone'],
      },
      {
        description: 'the same, amid a rebase',
        view: { declared: [ofSurfer], clones: [FOREMAN], git: 'rebase' },
        peers: [],
        init: ['add by clone'],
        clone: ['add by clone'],
      },
      {
        description: 'the same, where a unit names a peer of that role',
        view: {
          declared: [ofSurfer],
          roles: read(SURFER),
          clones: [FOREMAN],
        },
        peers: [
          genSampleMechTriggInstalled({
            of: { ...ofSurfer, trigg: 'sock://tides' },
          }),
        ],
        init: ['go', 'add by clone'],
        clone: ['stay', 'wait'],
      },
      {
        description: 'of a role a clone has, with the tree’s list unread',
        view: { declared: [ofSurfer], clones: [FOREMAN], tree: null },
        peers: [],
        init: ['wait'],
        clone: ['wait'],
      },
      {
        description: 'of a role no one here carries',
        view: { declared: [ofSurfer] },
        peers: [],
        init: [],
        clone: [],
      },
      {
        description: 'of a kind that was left out',
        view: { declared: [review], leftOut: ['sock'] },
        peers: [],
        init: [],
        clone: [],
      },
    ];
    NEW.forEach((thisCase, index) =>
      when(`[t${index}] ${thisCase.description}`, () => {
        then(
          `an init: ${thisCase.init.join(', ') || 'naught'}; an enroll: ${thisCase.clone.join(', ') || 'naught'}`,
          () => {
            const view = genSampleMechTriggsView(thisCase.view);
            for (const by of ['init', 'clone'] as const)
              expect(
                asMechTriggsPlan({
                  installed: thisCase.peers,
                  view,
                  by,
                }).flatMap((step) => [asLine(step)]),
              ).toEqual(thisCase[by]);
          },
        );
      }),
    );
  });

  given('[case3] an init has rewritten one', () => {
    when('[t0] it is asked again', () => {
      then('each stays, by every hash it now has', () => {
        const view = genSampleMechTriggsView({
          declared: [{ ...reviewEdited, role: SURFER }],
          roles: read(SURFER),
          tree: [SURFER],
        });
        const [step] = asMechTriggsPlan({
          installed: [
            genSampleMechTriggInstalled({ of: ofSurfer, carrier: 'clone' }),
          ],
          view,
          by: 'init',
        });
        if (step?.word !== 'rewrite')
          throw new MalfunctionError('it is no rewrite', { step });
        expect(step.anew).toEqual(['call', 'carrier']);
        expect(
          asMechTriggsPlan({ installed: [step.next], view, by: 'init' }),
        ).toEqual([
          { word: 'stay', installed: step.next, sight: { word: 'seen' } },
        ]);
      });
    });
  });
});
