import { asIsoTimeStamp } from 'iso-time';

import type { GStitcher } from '@src/domain.objects/Stitcher';
import type { StitchRoute } from '@src/domain.objects/StitchRoute';
import { StitchSetEvent } from '@src/domain.objects/StitchSetEvent';
import { withStitchTrail } from '@src/domain.operations/stitch/withStitchTrail';

import type { enweaveOneStitcher } from './enweaveOneStitcher';

/**
 * .what = mechanism to enweave a full stitch route
 * .how =
 *   - executes a .sequence of stitchers
 * .note = `enweave` is the dispatcher, injected so this module never imports enweaveOneStitcher at
 *         runtime (the dispatcher imports each composite; a runtime import back is a module cycle)
 */
export const enweaveOneRoute = withStitchTrail(
  async <TStitcher extends GStitcher>(
    input: {
      stitcher: StitchRoute<TStitcher>;
      threads: TStitcher['threads'];
      enweave: typeof enweaveOneStitcher;
    },
    context: TStitcher['context'],
  ): Promise<StitchSetEvent<TStitcher['threads'], TStitcher['output']>> => {
    // track the latest state of the threads
    let threadsNow: TStitcher['threads'] = input.threads;

    // track the last output
    let outputNow: any = null;

    // for each stitcher in the route.sequence, execute it one by one
    for (const stitcher of input.stitcher.sequence) {
      // execute the stitcher
      const { stitch, threads } = await input.enweave(
        { stitcher, threads: threadsNow },
        context,
      );

      // update the latest states
      threadsNow = threads; // enables subsequent stitchers to leverage prior results
      outputNow = stitch;
    }

    // return the results
    return StitchSetEvent.build({
      occurredAt: asIsoTimeStamp(new Date()),
      stitch: outputNow,
      threads: threadsNow,
    });
  },
);
