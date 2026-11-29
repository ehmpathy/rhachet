import { UnexpectedCodePathError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';

import type { StitchChoice } from '@src/domain.objects/StitchChoice';
import type { GStitcher } from '@src/domain.objects/Stitcher';
import { StitchSetEvent } from '@src/domain.objects/StitchSetEvent';
import { withStitchTrail } from '@src/domain.operations/stitch/withStitchTrail';

import type { enweaveOneStitcher } from './enweaveOneStitcher';

/**
 * .what = executes a StitchChoice: the decider picks an option, then the chosen option runs
 * .why =
 *   - enables runtime branches based on input, context, or prior stitches
 *   - helps model decision trees, dynamic workflows, and rule-based logic
 *   - separates decision logic (decider) from action logic (options)
 * .note = `enweave` is the dispatcher, injected so this module never imports enweaveOneStitcher at
 *         runtime (the dispatcher imports each composite; a runtime import back is a module cycle)
 */
export const enweaveOneChoice = withStitchTrail(
  async <TStitcher extends GStitcher>(
    input: {
      stitcher: StitchChoice<TStitcher>;
      threads: TStitcher['threads'];
      enweave: typeof enweaveOneStitcher;
    },
    context: TStitcher['context'],
  ): Promise<StitchSetEvent<TStitcher['threads'], TStitcher['output']>> => {
    const { decider, options } = input.stitcher;

    // run the decider
    const { stitch: decisionStitch, threads: threadsAfterDecide } =
      await input.enweave(
        {
          stitcher: decider,
          threads: input.threads,
        },
        context,
      );

    // grab the chosen stitcher slug
    const slugChosen = decisionStitch.output?.choice?.slug;
    if (typeof slugChosen !== 'string')
      UnexpectedCodePathError.throw('no slug chosen from decider', {
        decisionStitch,
      });

    // find the chosen stitcher
    const chosenStitcher =
      options.find((s) => s.slug === slugChosen) ??
      UnexpectedCodePathError.throw('could not find chosen option', {
        decisionStitch,
        slugChosen,
        options: options.map((option) => option.slug),
      });

    // run the chosen stitcher
    const { stitch: resultStitch, threads: threadsAfterChoice } =
      await input.enweave(
        {
          stitcher: chosenStitcher,
          threads: threadsAfterDecide,
        },
        context,
      );

    // declare the result
    return StitchSetEvent.build({
      occurredAt: asIsoTimeStamp(new Date()),
      stitch: resultStitch,
      threads: threadsAfterChoice,
    });
  },
);
