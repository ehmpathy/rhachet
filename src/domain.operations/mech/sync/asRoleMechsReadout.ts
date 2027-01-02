import type { MechUnitKind } from '@src/domain.objects/mech/MechTriggInstalled';
import { asCallOfInvoke } from '@src/domain.operations/invoke/asCallOfInvoke';
import { asMechName } from '@src/domain.operations/mech/address/asMechName';
import { asMechFaultNodes } from '@src/domain.operations/mech/manifest/asMechFaultNodes';
import { asMechFigureText } from '@src/domain.operations/mech/text/asMechFigureText';
import { asMechLackText } from '@src/domain.operations/mech/text/asMechLackText';
import type { MechTriggStep } from '@src/domain.operations/mech/triggs/units/asMechTriggsPlan';
import type { MechUnitsSynced } from '@src/domain.operations/mech/triggs/units/syncMechUnits';
import { asTreeNodeLines, type TreeNode } from '@src/utils/asTreeNodeLines';

import type { MechChoicesOfRepo } from './asMechChoicesOfRepo';
import type { RoleMechsSynced } from './syncRoleMechs';

const KINDS: MechUnitKind[] = ['cron', 'sock'];

/**
 * .what = what an init did for the mechs here → its lines; none where there is naught to tell
 * .why = a fault, a kind left out, and a box that can't wake a cron each go on in silence otherwise, and an
 *   init is the one time that someone looks
 *
 * .note = what was changed is named one by one; what is as it was is a count alone
 * .note = a skill is named one way in each place: by its address where it is listed beside its trigg, as an id that
 *   a person finds in a file, and by its name where a sentence is about it
 */
export const asRoleMechsReadout = (input: {
  synced: RoleMechsSynced;
}): string[] => {
  const { synced } = input;
  const { kinds, units, faults, git } = synced;
  const nodes: TreeNode[] = [
    ...asUnitNodes({
      units,
      leftOut: kinds.leftOut,
      git,
      bans: synced.choices?.bans ?? [],
    }),
    ...asMidwayNodes(synced),
    ...asLeftOutNodes({ units, leftOut: kinds.leftOut }),
    ...asLackNodes({ units }),
    ...(kinds.hooks === 'kept-though-asked-out'
      ? [
          'hooks stay, since a guard goes only with its role, or as its lines are taken out of a mech.yml',
        ]
      : []),
    ...asWalledNodes(synced),
    ...asKeeperNodes({ synced }),
    ...synced.lifted.flatMap(({ reach }) => [
      `quarantine lifted · ${reach.skill === null ? 'every skill' : asMechName({ address: reach.skill })} · it was for ${reach.clone} alone, and that clone is gone`,
    ]),
    ...asGoneTreeNodes(synced),
    ...asChoiceNodes(synced),
    ...asMechFaultNodes({ faults }),
  ];
  if (nodes.length === 0 && kinds.named === null) return [];
  const kindsHere = KINDS.filter(
    (kind) =>
      !kinds.leftOut.includes(kind) &&
      (kinds.named === null || kinds.named.includes(kind)),
  ).flatMap((kind) => [`${kind}s`]);
  const isOfHooks = kinds.named === null || kinds.named.length === 0;
  return [
    '🔧 init',
    ...asTreeNodeLines({
      nodes: [
        `mechs = ${[...(isOfHooks ? ['hooks'] : []), ...kindsHere].join(', ') || 'none'}`,
        ...nodes,
      ],
      indent: '   ',
    }),
    '',
  ];
};

/** each trigg that was changed, by its address; and how many are as they were */
const asUnitNodes = (input: {
  units: MechUnitsSynced | null;
  leftOut: MechUnitKind[];
  git: RoleMechsSynced['git'];
  bans: MechChoicesOfRepo['bans'];
}): TreeNode[] => {
  const { units, leftOut, git, bans } = input;
  if (!units || units.lack !== null) return [];
  const told = units.steps
    .filter((step) => !leftOut.includes(asTriggOfStep(step).kind))
    .flatMap((step) => {
      const ban = asBanOfStepOrNull({ step, bans });
      const text = ban
        ? 'taken away, since .agent/budget.mech.yml forbids it here'
        : asStepTextOrNull({ step, git });
      return text === null ? [] : [{ of: asTriggOfStep(step), text, ban }];
    });
  const addresses = [...new Set(told.flatMap(({ of }) => [of.trigg]))];
  const stayed = units.steps.filter(
    (step) => step.word === 'stay' && !(git && isOutOfView(step)),
  ).length;
  return [
    ...addresses.flatMap((address) => [
      {
        text: address,
        below: told
          .filter(({ of }) => of.trigg === address)
          .flatMap(({ of, text, ban }) => [
            {
              text: `${of.skill} · ${text}`,
              below: ban ? [`reason = ${ban.reason}`] : [],
            },
          ]),
      },
    ]),
    ...(stayed > 0
      ? [`${stayed} ${stayed === 1 ? 'trigg is' : 'triggs are'} as before`]
      : []),
    ...units.unheard.flatMap((trigg) => [
      `${trigg} gave no answer · what it owes is kept, and runs by its next event, or its next init`,
    ]),
    ...(units.reach === 'login' && isAnyWoken(units.steps)
      ? [
          {
            text: 'crons and socks stop as your last session here ends, since linger is off',
            below: ['loginctl enable-linger'],
          },
        ]
      : []),
  ];
};

/**
 * .what = the ban that took a trigg away; null where it is not a ban that did
 * .why = a role may still declare what the repo forbids, so the ban is the reason and the role is not
 */
const asBanOfStepOrNull = (input: {
  step: MechTriggStep;
  bans: MechChoicesOfRepo['bans'];
}): MechChoicesOfRepo['bans'][number] | null => {
  const { step, bans } = input;
  if (step.word !== 'go' || step.sight.word === 'uncarried') return null;
  const { trigg, skill } = step.installed;
  return (
    bans.find(
      (ban) =>
        ban.trigg === trigg &&
        ban.invokes.some((invoke) => isInvokeOfSkill({ invoke, skill })),
    ) ?? null
  );
};

const isInvokeOfSkill = (input: { invoke: string; skill: string }): boolean =>
  asCallOfInvoke({ invoke: input.invoke }).call?.skill ===
  asMechName({ address: input.skill });

const asStepTextOrNull = (input: {
  step: MechTriggStep;
  git: RoleMechsSynced['git'];
}): string | null => {
  const { step, git } = input;
  if (step.word === 'add') return 'installed';
  if (step.word === 'rewrite')
    return `written anew, since ${step.anew.flatMap((hash) => [ANEW_TEXTS[hash]]).join(' and ')}`;
  if (step.word === 'go')
    return step.sight.word === 'uncarried'
      ? 'taken away, since no one here has its role'
      : 'taken away, since its role declares it no more';
  if (step.word === 'wait')
    return git
      ? `not installed yet, since git is amid a ${git}`
      : 'not installed yet, since .agent/actors.yml cannot be read';
  return null;
};

const ANEW_TEXTS = {
  filter: 'its filter changed',
  call: 'its call changed',
  carrier: 'who has its role changed',
};

/** a trigg that is installed, and that this commit hasn't */
const isOutOfView = (step: MechTriggStep): boolean =>
  step.word === 'stay' &&
  step.sight.word === 'unseen' &&
  step.sight.cause === 'absent';

/** what git, midway, only has out of view: naught of it was taken away or added, and an init later settles it */
const asMidwayNodes = (
  input: Pick<RoleMechsSynced, 'git' | 'units' | 'boxesOfGone'>,
): TreeNode[] => {
  const steps = input.units?.steps ?? [];
  const left =
    steps.filter(isOutOfView).length + input.boxesOfGone.spared.length;
  const waits = steps.filter(({ word }) => word === 'wait').length;
  if (!input.git || left + waits === 0) return [];
  return [
    {
      text: `git is amid a ${input.git}`,
      below: [
        ...(left > 0
          ? [
              `${left} that this commit has not ${left === 1 ? 'is left as it is' : 'are left as they are'}`,
            ]
          : []),
        ...(waits > 0 ? [`${waits} not installed yet`] : []),
        'once it is over, rhx init takes away what was meant to go, and installs the rest',
      ],
    },
  ];
};

/** each kind that no init installs, till one names it */
const asLeftOutNodes = (input: {
  units: MechUnitsSynced | null;
  leftOut: MechUnitKind[];
}): TreeNode[] =>
  input.leftOut.flatMap((kind) => {
    const gone = (input.units?.steps ?? []).filter(
      (step) => step.word === 'go' && step.installed.kind === kind,
    );
    return [
      {
        text: [
          `${kind}s left out, on purpose`,
          ...(gone.length > 0 && input.units?.lack === null
            ? [`${gone.length} taken away`]
            : []),
        ].join(' · '),
        below: [
          ...gone.flatMap((step) => {
            const { trigg, skill } = asTriggOfStep(step);
            return [`${trigg} · ${skill}`];
          }),
          `to have them back, run rhx init --mechs ${kind}s`,
        ],
      },
    ];
  });

/** why the crons and socks aren't as declared, and what helps */
const asLackNodes = (input: { units: MechUnitsSynced | null }): TreeNode[] => {
  const { units } = input;
  if (!units || units.lack === null) return [];
  const isMute = units.reach === 'none';
  const undone = units.steps.filter(({ word }) => word !== 'stay');
  return [
    {
      text: isMute
        ? 'crons and socks are not installed, since this box has no systemd of yours to wake them'
        : 'crons and socks are not all as declared, since systemd or the disk refused',
      below: [
        `found = ${units.lack}`,
        ...undone.flatMap((step) => {
          const { trigg, skill } = asTriggOfStep(step);
          return [`${trigg} · ${skill}`];
        }),
        isMute
          ? 'to have them, run rhx init in a session of yours that systemd knows; till then, call each skill by hand'
          : 'to go on from here, run rhx init again',
      ],
    },
  ];
};

/** how many of one role's are named one by one */
const NAMED_MOST = 3;

/** what the repo's own files do to roles that said naught of it; a ban that was told above, by what it took, is not told twice */
const asChoiceNodes = (
  input: Pick<RoleMechsSynced, 'choices' | 'units' | 'kinds'>,
): TreeNode[] => {
  if (!input.choices) return [];
  const { bans, packages, unbudgeted, cpuPastReach } = input.choices;
  const { units, kinds } = input;
  const taken = (units?.lack === null ? units.steps : []).flatMap((step) => {
    const ban = asBanOfStepOrNull({ step, bans });
    const { kind, skill } = asTriggOfStep(step);
    return ban && !kinds.leftOut.includes(kind) ? [{ ban, skill }] : [];
  });
  return [
    ...bans.flatMap((ban): TreeNode[] => {
      const left = ban.invokes.filter(
        (invoke) =>
          !taken.some(
            (one) =>
              one.ban === ban && isInvokeOfSkill({ invoke, skill: one.skill }),
          ),
      );
      return left.length === 0
        ? []
        : [
            {
              text: `${ban.trigg} is forbidden here · ${left.length} left out`,
              below: [`reason = ${ban.reason}`, ...left],
            },
          ];
    }),
    ...(packages === 'reached'
      ? [
          'the budget in .agent/budget.mech.yml reaches every skill here · rhx roles mech cost says what each one uses beside it',
        ]
      : []),
    ...unbudgeted.flatMap(({ role, skills }): TreeNode[] => [
      {
        text: `${skills.length} ${skills.length === 1 ? 'skill' : 'skills'} of ${role.repo}/${role.role} with no budget`,
        below: [
          ...(skills.length > NAMED_MOST ? [] : skills),
          `rhx roles mech cost --role ${role.repo}/${role.role} says what each one uses`,
        ],
      },
    ]),
    ...cpuPastReach.flatMap(({ skill, trigg, cpu, most }) => [
      `${asMechName({ address: skill })}${trigg === '*' ? '' : ` on ${trigg}`} can never use its time.cpu of ${cpu}, since its time.wall and iron.cpu.rate allow ${most} at most`,
    ]),
  ];
};

/** each invocation that hung with no wall, and has one now: it is over, or this says when */
const asWalledNodes = (input: Pick<RoleMechsSynced, 'walled'>): TreeNode[] =>
  (['now', 'later'] as const).flatMap((over): TreeNode[] => {
    const all = input.walled.filter((one) => one.over === over);
    if (all.length === 0) return [];
    const isOne = all.length === 1;
    const count = `${all.length} ${isOne ? 'invocation' : 'invocations'}`;
    return [
      {
        text:
          over === 'now'
            ? `${count} ended, past the time.wall ${isOne ? 'its skill has' : 'their skills have'} now`
            : `${count} ${isOne ? 'ends by itself, at the time.wall its skill has' : 'end by themselves, at the time.wall their skills have'} now`,
        below: all.flatMap(({ trigg, skill, time, wall }): TreeNode[] => [
          {
            text: `${trigg} · ${skill}`,
            below: [
              [
                ...(time
                  ? [
                      `alive since ${time.since}, ${asMechFigureText({ figure: time.age })}`,
                    ]
                  : []),
                `time.wall = ${wall}`,
              ].join(' · '),
              ...(time && over === 'later' ? [`ends = ${time.ends}`] : []),
              'no strike, since it began with no wall',
            ],
          },
        ]),
      },
    ];
  });

/** what was up on a keeper's behalf, and is no more, or can't be ended here */
const asKeeperNodes = (input: { synced: RoleMechsSynced }): TreeNode[] => {
  const { boxes, boxesOfGone } = input.synced;
  const { gone, left } = boxesOfGone;
  return [
    ...boxes.changed.flatMap(({ skill }) => [
      `${asMechName({ address: skill })} was ended, since a quarantine or its proc.depth says so`,
    ]),
    ...boxes.faults,
    ...(gone.length > 0
      ? [
          `${gone.length} ${gone.length === 1 ? "keeper's box" : "keepers' boxes"} taken away, since the keeper or the worktree of ${gone.length === 1 ? 'it' : 'each'} is gone`,
        ]
      : []),
    ...left.flatMap(({ slice, why, kept, faults }): TreeNode[] => [
      {
        text: `${slice} stays shut, since ${WHY_LEFT_TEXTS[why]}`,
        below: [...kept.flatMap(({ cure }) => [cure]), ...faults],
      },
    ]),
  ];
};

const WHY_LEFT_TEXTS = {
  kept: 'an engine still has what names it',
  mute: 'an engine there gave no answer',
  fault: 'systemd did not take it away',
};

/**
 * .what = what of a worktree that is gone is there yet, since systemd or the disk refused
 *
 * .note = one that was let be, as an invocation of it is alive, is no fault: a later init has it, with no word
 */
const asGoneTreeNodes = (
  input: Pick<RoleMechsSynced, 'unitsOfGone' | 'treesOfGone'>,
): TreeNode[] => {
  const { lack } = input.unitsOfGone;
  const { left, unread } = input.treesOfGone;
  const again = 'to try again, run rhx init';
  return [
    ...(lack === null
      ? []
      : [
          {
            text: 'crons and socks of worktrees that are gone still wake, since systemd did not take them away',
            below: [`found = ${lack}`, again],
          },
        ]),
    ...left
      .filter(({ why }) => why === 'fault')
      .flatMap(({ tree, cause }) => [
        {
          text: `${tree} is gone, and what it left on this box is not`,
          below: [
            ...(cause ? [`found = ${asMechLackText({ error: cause })}`] : []),
            again,
          ],
        },
      ]),
    ...(unread === null
      ? []
      : [
          {
            text: 'what worktrees that are gone left was taken away, and systemd did not read that yet',
            below: [
              `found = ${asMechLackText({ error: unread })}`,
              'no harm comes of it, since each of their slices was stopped',
            ],
          },
        ]),
  ];
};

const asTriggOfStep = (
  step: MechTriggStep,
): { kind: MechUnitKind; trigg: string; skill: string } =>
  'declared' in step ? step.declared : step.installed;

/** whether a unit is there once the sync is done */
const isAnyWoken = (steps: MechTriggStep[]): boolean =>
  steps.some(({ word }) => word !== 'go' && word !== 'wait');
