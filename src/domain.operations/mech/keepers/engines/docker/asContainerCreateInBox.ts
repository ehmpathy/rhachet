import { z } from 'zod';

import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

const schemaOfAsk = z
  .object({
    HostConfig: z
      .object({ CgroupParent: z.string().nullish() })
      .passthrough()
      .nullish(),
  })
  .passthrough();

/**
 * .what = the body of docker's `POST /containers/create`, with the box's slice as the container's parent
 *
 * .note = one that names a parent of its own keeps it: its author chose, and it is told of as outside the box
 * .note = what isn't such a body goes on as it came, and docker says what is wrong with it
 */
export const asContainerCreateInBox = (input: {
  body: string;
  slice: string;
}): string => {
  const { body, slice } = input;
  const ask = schemaOfAsk.safeParse(asJsonParsedOrNull({ content: body }));
  if (!ask.success || ask.data.HostConfig?.CgroupParent) return body;
  return JSON.stringify({
    ...ask.data,
    HostConfig: { ...ask.data.HostConfig, CgroupParent: slice },
  });
};
