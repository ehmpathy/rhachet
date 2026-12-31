import type { BrainRepl } from '@src/domain.objects';

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * .what = a brain that echoes the `ask` it was given, and writes it to `output` where one is named
 * .why = an act runs whole, in its own process, with no inference and no credential
 */
export const EXAMPLE_BRAIN = {
  repo: 'echo',
  slug: 'echo/parrot',
  description: 'repeats what it is told',
  ask: async (input: { prompt: string }) => ({ answer: input.prompt }),
  act: async (input: { prompt: string }) => {
    // the args are the json at the end of the prompt
    const args: { ask: string; output?: string } = JSON.parse(
      input.prompt.slice(input.prompt.indexOf('{')),
    );
    if (args.output) {
      mkdirSync(dirname(args.output), { recursive: true });
      writeFileSync(args.output, args.ask);
    }
    return { echoed: args.ask };
  },
} as unknown as BrainRepl;
