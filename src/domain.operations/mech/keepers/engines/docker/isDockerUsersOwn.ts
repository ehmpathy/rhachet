import { z } from 'zod';

const schemaOfInfo = z.object({
  SecurityOptions: z.array(z.string()),
  CgroupDriver: z.literal('systemd'),
  CgroupVersion: z.literal('2'),
});

/**
 * .what = is this docker the person's own, by what it says of itself?
 * .why = only one that is rootless, and that has systemd place its containers, can put one in a slice of that
 *   person's (`[a011]`)
 */
export const isDockerUsersOwn = (input: { info: unknown }): boolean => {
  const info = schemaOfInfo.safeParse(input.info);
  return (
    info.success &&
    info.data.SecurityOptions.some((one) => /^name=rootless\b/.test(one))
  );
};
