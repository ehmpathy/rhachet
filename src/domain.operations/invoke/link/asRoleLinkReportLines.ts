import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import type { RoleLinked } from './execRoleLink';
import type { LinkResult } from './findsertFile';

/**
 * .what = the glyph ahead of a path by its status, and the word after it
 */
const SIGNS: Record<LinkResult['status'], { glyph: string; word: string }> = {
  created: { glyph: '+', word: '' },
  unchanged: { glyph: '✓', word: ' (unchanged)' },
  removed: { glyph: '-', word: ' (removed)' },
  updated: { glyph: '↻', word: ' (updated)' },
};

/**
 * .what = what the link of one role did → its tree: each path, then how many files the role brings
 * .why = each command that links a role tells it the same way
 *
 * .note = it ends in a blank line, so the block after it opens clean
 */
export const asRoleLinkReportLines = (input: {
  linked: RoleLinked;
}): string[] => {
  const { ref, results, briefsCount, skillsCount, initsCount } = input.linked;
  const stats = [
    { count: briefsCount, noun: 'brief(s)' },
    { count: skillsCount, noun: 'skill(s)' },
    { count: initsCount, noun: 'init(s)' },
  ].flatMap(({ count, noun }) => (count > 0 ? [`${count} ${noun}`] : []));
  return [
    `📚 link role repo=${ref.repo}/role=${ref.role}`,
    ...asTreeNodeLines({
      nodes: [
        {
          text: 'links',
          below: results.flatMap(({ path, status }) => [
            `${SIGNS[status].glyph} ${path}${SIGNS[status].word}`,
          ]),
        },
        ...(stats.length > 0 ? [{ text: 'stats', below: stats }] : []),
      ],
      indent: '   ',
    }),
    '',
  ];
};
