import { z } from 'zod';

import { getOneDockerAnswer } from './getOneDockerAnswer';

/**
 * .what = one container, as docker tells of it
 */
export interface DockerContainer {
  /** the identifier that docker gave it */
  exid: string;
  name: string;
  status: 'up' | 'down';

  /** the slice that it names as its parent; null where it names none */
  parent: string | null;
}

const schemaOfContainer = z.object({
  Id: z.string(),
  Name: z.string(),
  State: z.object({ Pid: z.number() }),
  HostConfig: z.object({ CgroupParent: z.string().nullish() }),
});

/**
 * .what = one container by its exid or its name; `gone` where docker has none of that name
 */
export const getOneDockerContainer = async (input: {
  socket: string;
  ref: string;
  signal: AbortSignal;
}): Promise<
  { kind: 'found'; container: DockerContainer } | { kind: 'gone' | 'mute' }
> => {
  const answer = await getOneDockerAnswer({
    socket: input.socket,
    path: `/containers/${encodeURIComponent(input.ref)}/json`,
    signal: input.signal,
  });
  if (answer.kind === 'said' && answer.status === 404) return { kind: 'gone' };
  const read = schemaOfContainer.safeParse(
    answer.kind === 'said' ? answer.body : null,
  );
  if (!read.success) return { kind: 'mute' };
  const { Id, Name, State, HostConfig } = read.data;
  return {
    kind: 'found',
    container: {
      exid: Id,

      // docker has a slash in front of each name, from when containers were linked
      name: Name.replace(/^\//, ''),

      // it has a pid for as long as it is up
      status: State.Pid > 0 ? 'up' : 'down',
      parent: HostConfig.CgroupParent || null,
    },
  };
};
