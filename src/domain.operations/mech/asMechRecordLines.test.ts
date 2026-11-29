import { given, then } from 'test-fns';

import { asMechRecordLines } from './asMechRecordLines';
import { MECH_RECORD_HEAD } from './asMechRecordText';

const SEP = '\x1f';

describe('asMechRecordLines', () => {
  given('[case1] a compiled record with two priced rules', () => {
    const recordText = [
      MECH_RECORD_HEAD,
      `#@source${SEP}.agent/repo=ehmpathy/role=mechanic/mech.yml`,
      [
        'repo=ehmpathy/role=mechanic',
        'bash a.sh',
        'guard',
        '^Bash',
        '',
        '1',
        '44',
        '85',
        'mech.yml',
      ].join(SEP),
      [
        'repo=ehmpathy/role=mechanic',
        'bash b.sh',
        'notice',
        '',
        '',
        '0',
        '',
        '',
        'mech.yml',
      ].join(SEP),
      '',
    ].join('\n');

    then('each rule reads as a line with its ledger key and bounds', () => {
      expect(asMechRecordLines({ recordText })).toEqual([
        {
          key: 'repo=ehmpathy.role=mechanic.guard',
          author: 'repo=ehmpathy/role=mechanic',
          command: 'bash a.sh',
          lineName: 'guard',
          cpu: 44,
          wall: 85,
        },
        {
          key: 'repo=ehmpathy.role=mechanic.notice',
          author: 'repo=ehmpathy/role=mechanic',
          command: 'bash b.sh',
          lineName: 'notice',
          cpu: null,
          wall: null,
        },
      ]);
    });
  });

  given('[case2] no record, or one of another head', () => {
    then('an absent record reads as no lines', () => {
      expect(asMechRecordLines({ recordText: null })).toEqual([]);
    });
    then('a record of another head reads as no lines', () => {
      expect(
        asMechRecordLines({ recordText: '# some other file\na\x1fb\x1fc' }),
      ).toEqual([]);
    });
  });
});
