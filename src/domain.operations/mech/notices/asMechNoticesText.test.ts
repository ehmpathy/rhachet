import { given, then, when } from 'test-fns';

import { genSampleMechNotice } from '@src/.test/assets/genSampleMechNotice';
import { MECH_NOTICE_KIND_NAMES } from '@src/domain.objects/mech/MechNoticeFact';

import { asMechNoticesText } from './asMechNoticesText';
import { MECH_NOTICE_KINDS } from './MECH_NOTICE_KINDS';

const kinds = MECH_NOTICE_KINDS;

describe('asMechNoticesText', () => {
  given('[case1] facts of more than one kind', () => {
    when('[t0] each is a branch, or a text of its own', () => {
      then('kinds with one head are one section, and texts come last', () => {
        const text = asMechNoticesText(
          {
            facts: [
              genSampleMechNotice({
                kind: 'keeper-ended',
                said: { kind: 'text', text: '✋ a sum was full\n   └─ why\n' },
              }),
              genSampleMechNotice({ about: 'a typo' }),
              genSampleMechNotice({
                ...{ kind: 'quarantine-by-hand', about: 'eco.burn' },
              }),
              genSampleMechNotice({
                kind: 'quarantine-by-strikes',
                said: {
                  kind: 'node',
                  node: { text: 'director.waits', below: ['why', 'cure'] },
                },
              }),
            ],
          },
          { kinds },
        );
        expect(text).toContain('⚡ 2 quarantined by the roles mech quarantine');
        expect(text.indexOf('director')).toBeLessThan(text.indexOf('eco'));
        expect(text.trimEnd().endsWith('└─ why')).toEqual(true);
        expect(text).toMatchSnapshot();
      });
      then('none is no word at all', () => {
        expect(asMechNoticesText({ facts: [] }, { kinds })).toEqual('');
      });
    });
    when('[t1] each kind is asked for its head', () => {
      then('each has one that counts, or brings its own text', () => {
        const heads = MECH_NOTICE_KIND_NAMES.flatMap((kind) => {
          const { head, often } = kinds[kind];
          const said = head
            ? `${head({ count: 1 })} | ${head({ count: 2 })}`
            : 'its own';
          return [`${kind} · ${often} · ${said}`];
        });
        expect(heads).toHaveLength(17);
        expect(heads.join('\n')).toMatchSnapshot();
      });
    });
  });
});
