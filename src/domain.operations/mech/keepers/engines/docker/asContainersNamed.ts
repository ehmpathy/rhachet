import { z } from 'zod';

import { asJsonParsedOrNull } from '@src/infra/json/asJsonParsedOrNull';

/**
 * .what = which containers a call to docker's api is about: one that it names, those of a list that it
 *   narrowed down to its own, or none
 */
export type ContainersNamed =
  | { by: 'path'; ref: string }
  | { by: 'answer' }
  | { by: 'none' };

/** docker takes a filter's values as a list, or as an object with each as a key */
const schemaOfFilters = z.record(
  z.string(),
  z.union([
    z.array(z.string()),
    z.record(z.string(), z.boolean()).transform((of) => Object.keys(of)),
  ]),
);

/**
 * .what = the path of a call → which containers it is about
 * .why = a host may have many of other projects up, and only what a keeper uses is to be told of (F398)
 *
 * .note = a list by a label's key alone, or by a status, has strangers in it, so it names none. compose asks
 *   by the name of its project
 */
export const asContainersNamed = (input: { url: string }): ContainersNamed => {
  const { pathname, searchParams } = new URL(input.url, 'http://docker');
  const [, word, deed] =
    /^(?:\/v[\d.]+)?\/containers\/([^/]+)(?:\/([^/]+))?/.exec(pathname) ?? [];
  if (word === undefined) return { by: 'none' };
  if (deed !== undefined) return { by: 'path', ref: decodeURIComponent(word) };

  // `DELETE /containers/<one>` names one that is about to be gone, and `create` and `prune` name none
  if (word !== 'json') return { by: 'none' };
  const filters = schemaOfFilters.safeParse(
    asJsonParsedOrNull({ content: searchParams.get('filters') ?? '' }),
  );
  if (!filters.success) return { by: 'none' };
  const { id = [], name = [], label = [] } = filters.data;
  const isOwn =
    id.length > 0 ||
    name.length > 0 ||
    label.some((one) => /=./.test(one) && !/=(true|false)$/i.test(one));
  return { by: isOwn ? 'answer' : 'none' };
};
