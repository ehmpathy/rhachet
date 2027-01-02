import { now } from 'iso-time';

import type { ContextCli } from '@src/domain.objects/ContextCli';
import { execInitStep } from '@src/domain.operations/init/execInitStep';
import type { InitStepFault } from '@src/domain.operations/init/InitStepFault';
import { sayInitStepBroke } from '@src/domain.operations/init/sayInitStepBroke';
import { genMechTreePlaces } from '@src/domain.operations/mech/tree/genMechTreePlaces';

import type { MechKindsAsked } from './asMechKindsOfFlag';
import { asRoleMechsReadout } from './asRoleMechsReadout';
import { setMechInitNotice } from './setMechInitNotice';
import { syncRoleMechs } from './syncRoleMechs';

/**
 * .what = have the mechs here be as declared, and print what came of it: a readout to stdout, and each flaw of
 *   ours whole to stderr, and at each stop till an init has none
 * .why = no fault of a role may stop an init (`[i020]`), so this never throws, and says all it knows
 *
 * .note = `faultsPrior`: the steps that broke ahead of this one, told already. the next stop is told of them too
 */
export const syncAndReportRoleMechs = async (
  input: {
    kinds: MechKindsAsked;
    faultsPrior: InitStepFault[];
    args: string[];
  },
  context: ContextCli,
): Promise<void> => {
  // .note = deliberate mutation: a step may break in part, and in whole after that
  const faults: InitStepFault[] = [];
  const faultsOfWhole = await execInitStep({
    step: 'the mechs',
    args: input.args,
    run: async () => {
      const synced = await syncRoleMechs(
        { kinds: input.kinds },
        {
          ...context,
          path: process.env['PATH'] ?? '',
          getNow: now,
        },
      );
      faults.push(...synced.broke);
      for (const line of asRoleMechsReadout({ synced })) console.log(line);
    },
  });
  for (const fault of faults) sayInitStepBroke({ fault, args: input.args });

  await execInitStep({
    step: 'the word for the next stop',
    args: input.args,
    run: async () => {
      const { tree, runtime } = genMechTreePlaces(context);
      setMechInitNotice({
        place: { tree: tree.tree, runtime },
        broke: [...input.faultsPrior, ...faults, ...faultsOfWhole],
        occurredAt: now(),
      });
    },
  });
};
