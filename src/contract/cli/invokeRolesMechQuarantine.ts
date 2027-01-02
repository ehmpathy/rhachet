import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechScope } from '@src/domain.objects/mech/MechScope';
import { discoverSkillExecutables } from '@src/domain.operations/invoke/discoverSkillExecutables';
import { asMechOfAddress } from '@src/domain.operations/mech/address/asMechOfAddress';
import { asSkillAddress } from '@src/domain.operations/mech/address/asSkillAddress';
import { asMechKeepersEndedNodes } from '@src/domain.operations/mech/keepers/asMechKeepersEndedNodes';
import { asMechInvokerText } from '@src/domain.operations/mech/quarantine/asMechInvokerText';
import { asMechQuarantineReadout } from '@src/domain.operations/mech/quarantine/asMechQuarantineReadout';
import { asMechQuarantineReasonChecked } from '@src/domain.operations/mech/quarantine/asMechQuarantineReasonChecked';
import { asMechQuarantineReasonNode } from '@src/domain.operations/mech/quarantine/asMechQuarantineReasonNode';
import { asMechQuarantineSnoozeNodes } from '@src/domain.operations/mech/quarantine/asMechQuarantineSnoozeNodes';
import { asMechReachText } from '@src/domain.operations/mech/quarantine/asMechReachText';
import { delAllMechQuarantineOrders } from '@src/domain.operations/mech/quarantine/delAllMechQuarantineOrders';
import {
  getAllMechQuarantineOrdersPicked,
  type MechQuarantineFound,
} from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersPicked';
import { getAllMechQuarantinesSeen } from '@src/domain.operations/mech/quarantine/getAllMechQuarantinesSeen';
import { setMechQuarantineOrder } from '@src/domain.operations/mech/quarantine/setMechQuarantineOrder';
import { setMechQuarantineSnoozed } from '@src/domain.operations/mech/quarantine/setMechQuarantineSnoozed';
import { asMechQuarantineDelCall } from '@src/domain.operations/mech/text/asMechQuarantineDelCall';
import { asMechQuarantineLiftNode } from '@src/domain.operations/mech/text/asMechQuarantineLiftNode';
import {
  genMechTreeOnDisk,
  type MechTreeOnDisk,
} from '@src/domain.operations/mech/tree/genMechTreeOnDisk';
import { setMechSocksOfLiftedAsked } from '@src/domain.operations/mech/triggs/socks/setMechSocksOfLiftedAsked';
import type { TreeNode } from '@src/utils/asTreeNodeLines';
import { getAllNamesWithinEditDistance } from '@src/utils/getAllNamesWithinEditDistance';

import { asCliActMode } from './asCliActMode';
import { asIsoDurationOfFlag } from './asIsoDurationOfFlag';
import { asMechPickOfFlags } from './asMechPickOfFlags';
import type { ContextMechVerb } from './genContextMechVerb';
import { withMechVerb } from './withMechVerb';

/** what each of its verbs picks by, and how it answers */
interface QuarantineFlags {
  skill?: string;
  trigg?: string;
  clone?: string;
  scope?: string;
  output?: string;
}

/**
 * .what = adds `roles mech quarantine get | set | del | snooze`
 * .why = what strikes or a person set is seen, lifted, or quieted by whoever cured it, with no human in the
 *   loop
 *
 * .note = a clone may lift one too: each lift is on record, with who did it
 */
export const invokeRolesMechQuarantine = (input: {
  mechCommand: Command;
}): void => {
  const command = input.mechCommand
    .command('quarantine')
    .description('the skills that are refused: get, set, del, or snooze');
  const addVerb = (verb: {
    name: string;
    about: string;
    skill?: string;
    sample: string;
  }): Command =>
    command
      .command(verb.name)
      .description(verb.about)
      .option('--skill <skill>', 'its bare name, or its whole address')
      .option(
        '--trigg <trigg>',
        'call, hook://brain.<event>, cron://<period>, or sock://<stream>',
      )
      .option('--clone <@:clone>', 'one clone, by its slug or its serial')
      .option('--output <tree|json>', 'for a person, or for a machine', 'tree')
      .addHelpText('after', `\nexample\n  $ ${verb.sample}\n`);

  addVerb({
    name: 'get',
    about: 'which are quarantined, why, since when, and how to lift each',
    sample: 'rhx roles mech quarantine get --skill say.hello',
  })
    .option(
      '--scope <tree|grove>',
      'this worktree, or every one on the box (default: "tree")',
    )
    .action(async (flags: QuarantineFlags) =>
      withVerb({ command, flags }, async ({ context, tree }) => {
        const pick = asMechPickOfFlags(flags, context.cli);
        const { scope, now } = context;
        const all = getAllMechQuarantinesSeen(
          { pick, scope: scope.kind, now },
          { tree },
        );
        return {
          head: '⚡ roles mech quarantine get',
          nodes: [
            `scope = ${asScopeText({ scope })}`,
            `${all.length} quarantined`,
            ...all.flatMap((seen) => [asMechQuarantineReadout({ seen, now })]),
          ],
          data: { scope, quarantined: all },
        };
      }),
    );

  addVerb({
    name: 'set',
    about: 'refuse a skill, a trigg, or a skill on a trigg, till it is lifted',
    sample:
      "rhx roles mech quarantine set --skill say.hello --trigg cron://PT1H --reason 'it thrashes the disk' --mode apply",
  })
    .option('--reason <why>', 'required, since whoever it stops will read it')
    .option(
      '--scope <tree|grove>',
      'this worktree, or every one on the box (default: "tree")',
    )
    .option('--mode <plan|apply>', 'show what it would do, or do it', 'plan')
    .action(
      async (flags: QuarantineFlags & { reason?: string; mode?: string }) =>
        withVerb({ command, flags }, async ({ context, tree }) => {
          const mode = asCliActMode({ raw: flags.mode });
          const pick = asMechPickOfFlags(flags, context.cli);
          const { by, now } = context;
          const scope = context.scope.kind;
          if (scope === 'tree') assertSkillHere({ pick }, context);
          const reach = {
            ...pick,
            tree: scope === 'grove' ? null : context.tree.tree,
          };
          const reason = asMechQuarantineReasonChecked({
            reach: pick,
            reason: flags.reason ?? null,
          });
          const done =
            mode === 'apply'
              ? await setMechQuarantineOrder(
                  { reach: pick, scope, reason, by, now },
                  { tree },
                )
              : null;
          const [seen] = done
            ? getAllMechQuarantinesSeen({ pick, scope, now }, { tree }).filter(
                (one) => one.marker === done.marker.path,
              )
            : [];
          return {
            head: `⚡ roles mech quarantine set --mode ${mode}`,
            nodes: done
              ? [
                  ...(seen ? [asMechQuarantineReadout({ seen, now })] : []),
                  ...asMechKeepersEndedNodes({
                    changed: done.keepers.changed,
                    tree: context.tree.tree,
                  }),
                  ...asFaultNodes(done.keepers),
                  ...asLostNodes(done),
                ]
              : [
                  {
                    text: `would quarantine ${pick.skill ?? 'every skill'}`,
                    below: [asMechReachText({ reach }), `reason = ${reason}`],
                  },
                  'to set it, use --mode apply',
                ],
            data: {
              mode,
              reach,
              reason,
              order: done?.order ?? null,
              keepersEnded: done?.keepers.changed ?? [],
            },
          };
        }),
    );

  addVerb({
    name: 'del',
    about:
      'lift each that fits the flags, and clear its strikes; with no flag, every one',
    sample:
      'rhx roles mech quarantine del --skill say.hello --trigg call --mode apply',
  })
    .option(
      '--scope <tree|grove>',
      'this worktree, or every one on the box (default: "tree")',
    )
    .option('--mode <plan|apply>', 'show what it would do, or do it', 'plan')
    .action(async (flags: QuarantineFlags & { mode?: string }) =>
      withVerb({ command, flags }, async ({ context, tree }) => {
        const mode = asCliActMode({ raw: flags.mode });
        const pick = asMechPickOfFlags(flags, context.cli);
        const { scope, by, now } = context;
        const { picked, wider } = getAllMechQuarantineOrdersPicked(
          { pick, among: scope.kind },
          { tree },
        );
        const widerReaches = asReaches(wider);
        if (picked.length === 0)
          return throwNoneToLift({ pick, wider: widerReaches }, context);
        const done =
          mode === 'apply'
            ? await delAllMechQuarantineOrders({ found: picked, by, now })
            : null;
        const reaches = asReaches(done?.lifted ?? picked);
        const { unheard } = await setMechSocksOfLiftedAsked({
          lifted: done ? reaches : [],
        });
        return {
          head: `⚡ roles mech quarantine del --mode ${mode}`,
          nodes: [
            ...(done ? [`lifted by = ${asMechInvokerText({ by })}`] : []),
            {
              text: done
                ? `lifted ${reaches.length}, and cleared the strikes`
                : `would lift ${reaches.length}, and clear the strikes`,
              below: reaches.flatMap(asReachNodes),
            },
            ...(widerReaches.length > 0
              ? [
                  {
                    text: 'still refused, by a wider one',
                    below: wider.flatMap(asFoundNodesWithLift),
                  },
                ]
              : []),
            ...(done
              ? [
                  ...asFaultNodes(done),
                  ...unheard.flatMap(({ trigg, tree: where }) => [
                    `no one answered at ${trigg} of ${where}, so what waits there runs with its next event · rhx init binds it anew`,
                  ]),
                  ...asLostNodes(done),
                ]
              : ['to lift it, use --mode apply']),
          ],
          data: { mode, lifted: reaches, wider: widerReaches },
        };
      }),
    );

  addVerb({
    name: 'snooze',
    about:
      'quiet the reminder at each stop for a while, once someone is on it; it stays quarantined',
    sample:
      "rhx roles mech quarantine snooze --skill say.hello --for PT15M --reason 'a person is on it'",
  })
    .option('--for <span>', 'how long, PT30M at the most (default: "PT15M")')
    .option('--reason <why>', 'required, and says who is on it')
    .action(
      async (flags: QuarantineFlags & { for?: string; reason?: string }) =>
        withVerb({ command, flags }, async ({ context, tree }) => {
          const pick = asMechPickOfFlags(flags, context.cli);
          const span = asIsoDurationOfFlag({
            flag: '--for',
            raw: flags.for,
            sample: 'PT15M',
          });
          const { by, now } = context;
          const { snoozed, snooze } = setMechQuarantineSnoozed(
            { pick, span, reason: flags.reason ?? null, by, now },
            { tree },
          );
          const reaches = asReaches(snoozed);
          return {
            head: '⚡ roles mech quarantine snooze',
            nodes: [
              ...asMechQuarantineSnoozeNodes({ snooze }),
              {
                text: 'quiet at each stop in this worktree, and still refused',
                below: reaches.flatMap(asReachNodes),
              },
            ],
            data: { snooze, snoozed: reaches },
          };
        }),
    );
};

const asReaches = (found: MechQuarantineFound[]): MechQuarantineReach[] =>
  found.flatMap((one) => [one.reach]);

/** a quarantine, by its skill and whom else it reaches */
const asReachNodes = (reach: MechQuarantineReach): TreeNode[] => [
  { text: reach.skill ?? 'every skill', below: [asMechReachText({ reach })] },
];

/** one that still refuses: why it is there too, since its lift waits for that */
const asFoundNodesWithLift = (found: MechQuarantineFound): TreeNode[] => {
  const { reach } = found;
  const { order } = found.marker;
  return [
    {
      text: reach.skill ?? 'every skill',
      below: [
        asMechReachText({ reach }),
        ...(order
          ? [
              asMechQuarantineReasonNode({
                grounds: order.grounds,
                trigg: order.trigg ?? reach.trigg ?? 'call',
              }),
            ]
          : []),
        asMechQuarantineLiftNode({
          reach,
          reason: order ? 'known' : 'unread',
        }),
      ],
    },
  ];
};

/** a record that the ledger's disk would not take: the act is done, and that is told */
const asLostNodes = (input: { lost: string | null }): TreeNode[] =>
  input.lost ? [`not on record, since the disk said ${input.lost}`] : [];

/** a keeper's box that systemd did not shut, or open, for now */
const asFaultNodes = (input: { faults: string[] }): TreeNode[] =>
  input.faults.length > 0
    ? [
        {
          text: "👉 a keeper's box is not as it is to be yet, and its next call sees to it",
          below: input.faults,
        },
      ]
    : [];

const asScopeText = ({ scope }: { scope: MechScope }): string =>
  scope.kind === 'grove'
    ? 'grove, every worktree on this box'
    : `tree, ${scope.tree}`;

/**
 * .what = one of these verbs, with the worktree whose markers it reads
 *
 * .note = with no runtime dir too: a marker refuses there as well, so whoever it refuses can see it and lift it
 */
const withVerb = async (
  input: { command: Command; flags: QuarantineFlags },
  run: (where: {
    context: ContextMechVerb;
    tree: MechTreeOnDisk;
  }) => ReturnType<Parameters<typeof withMechVerb>[1]>,
): Promise<void> =>
  withMechVerb(input, async (context) =>
    run({
      context,
      tree: genMechTreeOnDisk({ gitroot: context.tree.tree }),
    }),
  );

/**
 * .what = refuse a set of a skill that no role here has
 * .why = a typo in a whole address would refuse naught, and look done
 */
const assertSkillHere = (
  input: { pick: { skill: string | null } },
  context: ContextMechVerb,
): void => {
  const { skill } = input.pick;
  if (skill === null) return;
  if (asMechOfAddress({ address: skill })?.kind !== 'skill') return;
  const all = discoverSkillExecutables({
    repoPath: context.cli.gitroot,
  }).flatMap((one) => [
    asSkillAddress({ repo: one.repo, role: one.role, skill: one.slug }),
  ]);
  if (all.includes(skill)) return;
  const near = getAllNamesWithinEditDistance({
    names: all,
    nameTyped: skill,
  }).slice(0, 3);
  throw new ConstraintError('no role here has that skill', {
    skill,
    near,
    hint: '`rhx list` shows each one, and --scope grove takes one of another worktree',
  });
};

/**
 * .what = say why a del lifted none: a wider one still refuses it, or there is none
 */
const throwNoneToLift = (
  input: {
    pick: Omit<MechQuarantineReach, 'tree'>;
    wider: MechQuarantineReach[];
  },
  context: ContextMechVerb,
): never => {
  const [first] = input.wider;
  if (first)
    throw new ConstraintError(
      'naught lifted here, since a wider quarantine refuses it',
      {
        asked: input.pick,
        wider: input.wider,
        hint: `lift the wider one with: ${asMechQuarantineDelCall({ reach: first })}`,
      },
    );
  throw new ConstraintError('no such quarantine is here to lift', {
    asked: input.pick,
    scope: context.scope.kind,
    hint: 'see which there are: rhx roles mech quarantine get',
  });
};
