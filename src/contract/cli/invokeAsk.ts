import type { Command } from 'commander';
import { ConstraintError } from 'helpful-errors';

import { ACTOR_ASK_DEFAULT_SCHEMA } from '@src/domain.operations/actor/actorAsk';
import { genActor } from '@src/domain.operations/actor/genActor';
import { genCloneInmem } from '@src/domain.operations/clone.inmem/genCloneInmem';
import type { ContextConfigOfUsage } from '@src/domain.operations/config/ContextConfigOfUsage';
import { assureFindRole } from '@src/domain.operations/invoke/assureFindRole';
import { onInvokeAskInput } from '@src/domain.operations/invoke/hooks/onInvokeAskInput';
import { inferRepoByRole } from '@src/domain.operations/invoke/inferRepoByRole';

/**
 * .what = adds the "ask" command to the CLI
 * .why = lets users start a fluid conversation with an actor of any role in the given registries
 *
 * .note = requires explicit config (rhachet.use.ts)
 */
export const invokeAsk = (
  { program }: { program: Command },
  context: ContextConfigOfUsage,
): void => {
  const askCommand = program
    .command('ask')
    .description('start a fluid conversation with an actor')
    .requiredOption('-r, --role <slug>', 'role to invoke')
    .option('-a, --ask <ask>', 'your ask or prompt')
    // the program's own, which commander reads ahead of the command alone. here it is taken after it too;
    // the context has read its value by then
    .option('-c, --config <path>', 'where to find the rhachet.use.ts config')
    .allowExcessArguments(true);

  askCommand.action(async (opts: { role: string; ask?: string }) => {
    // load resources just-in-time
    const registries = (await context.config.usage.get.registries.explicit())
      .registries;
    const brains = await context.config.usage.get.brains.explicit();
    const hooks = await context.config.usage.get.hooks.explicit();
    const configPath = context.config.usage.getExplicitPath();

    // find the role
    const role = assureFindRole({ registries, slug: opts.role });
    if (!role)
      throw new ConstraintError(`role "${opts.role}" not found`, {
        role: opts.role,
      });

    // validate brains are available
    if (brains.length === 0)
      throw new ConstraintError(
        'no brains available. add getBrainRepls() to your rhachet.use.ts',
      );

    // validate prompt is provided
    if (!opts.ask)
      throw new ConstraintError(
        '--ask is required (e.g., --ask "review my code")',
      );

    // apply the onInvokeAskInput hooks
    const askInput = { ask: opts.ask, config: configPath };
    const askInputHooked = hooks
      ? onInvokeAskInput({ opts: askInput, hooks })
      : askInput;

    // bake a clone from the actor (recipe) — the clone carries the engage methods
    const clone = genCloneInmem({
      actor: genActor({ roles: [role], brains }),
    });

    // log which role will be asked
    const repo = inferRepoByRole({ registries, slugRole: opts.role });
    console.log(``);
    console.log(`💧 ask fluid skill repo=${repo.slug}/role=${opts.role}`);
    console.log(``);

    // invoke clone.ask
    const result = await clone.ask({
      prompt: askInputHooked.ask,
      schema: ACTOR_ASK_DEFAULT_SCHEMA,
    });

    // output response
    console.log(result.output.answer);
  });
};
