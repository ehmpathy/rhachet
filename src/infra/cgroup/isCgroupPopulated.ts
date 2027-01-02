import { getOneCgroupText } from './getOneCgroupText';

/**
 * .what = is a process in this node, or in any below it? a node that isn't there has none
 */
export const isCgroupPopulated = (input: { node: string }): boolean =>
  /^populated 1$/m.test(
    getOneCgroupText({ node: input.node, file: 'cgroup.events' }),
  );
