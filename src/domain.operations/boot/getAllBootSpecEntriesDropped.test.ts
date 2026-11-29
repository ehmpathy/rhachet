import { given, then } from 'test-fns';

import { getAllBootSpecEntriesDropped } from './getAllBootSpecEntriesDropped';

const TEST_CASES = [
  {
    description: 'a spec whose every entry boots',
    text: ['always:', '  briefs:', '    say:', '      - briefs/a.md'].join(
      '\n',
    ),
    expect: [],
  },
  {
    description: 'a say entry that names a .md.min',
    text: ['always:', '  briefs:', '    say:', '      - briefs/a.md.min'].join(
      '\n',
    ),
    expect: [{ kind: 'min', section: 'say', entry: 'briefs/a.md.min' }],
  },
  {
    description: 'a quoted ref entry that names a .md.min',
    text: ['briefs:', '  ref:', "    - 'briefs/a.md.min' # why"].join('\n'),
    expect: [{ kind: 'min', section: 'ref', entry: 'briefs/a.md.min' }],
  },
  {
    description: 'a not entry that names a .md.min boots naught by intent',
    text: ['briefs:', '  not:', '    - briefs/a.md.min'].join('\n'),
    expect: [],
  },
  {
    description: 'a say entry the not list names as a literal',
    text: [
      'briefs:',
      '  say:',
      '    - briefs/a.md',
      '  not:',
      '    - briefs/a.md',
    ].join('\n'),
    expect: [{ kind: 'not', entry: 'briefs/a.md' }],
  },
  {
    description: 'a say entry the not list names as a glob',
    text: [
      'briefs:',
      '  say:',
      '    - briefs/rule.x.md',
      '    - briefs/define.y.md',
      '  not:',
      '    - briefs/rule.*',
    ].join('\n'),
    expect: [{ kind: 'not', entry: 'briefs/rule.x.md' }],
  },
  {
    description: 'a class in a not glob',
    text: [
      'briefs:',
      '  say:',
      '    - briefs/a1.md',
      '    - briefs/b1.md',
      '  not:',
      '    - briefs/[!b]1.md',
    ].join('\n'),
    expect: [{ kind: 'not', entry: 'briefs/a1.md' }],
  },
  {
    description: 'an entry past the end of its section is no entry of it',
    text: ['say:', '  - briefs/a.md', 'other:', '  - briefs/b.md.min'].join(
      '\n',
    ),
    expect: [],
  },
];

describe('getAllBootSpecEntriesDropped', () => {
  TEST_CASES.forEach((thisCase) =>
    given(thisCase.description, () => {
      then('it yields each dropped entry', () => {
        expect(getAllBootSpecEntriesDropped({ text: thisCase.text })).toEqual(
          thisCase.expect,
        );
      });
    }),
  );
});
