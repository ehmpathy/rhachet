import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { daoMechNotice } from '@src/access/daos/daoMechNotice';

import { setMechInitNotice } from './setMechInitNotice';

describe('setMechInitNotice', () => {
  given('[case1] an init that broke, and then one that did not', () => {
    const occurredAt = asIsoTimeStamp('2026-05-04T07:00:00Z');
    const place = { tree: genTempDir({ slug: 'init-notice' }), runtime: null };
    const of = { place, occurredAt };
    const tell = () => daoMechNotice.get.all({ place });

    when('[t0] each is over', () => {
      then('the stops say so till one is whole', () => {
        const error = new Error('no such dir\nand its trace');
        setMechInitNotice({ ...of, broke: [{ step: 'the budgets', error }] });
        setMechInitNotice({ ...of, broke: [{ step: 'the keepers', error }] });
        const [found, ...others] = tell();
        expect(others).toEqual([]);
        expect(
          asClockTimesMasked(JSON.stringify(found?.notice, null, 2)),
        ).toMatchSnapshot();

        setMechInitNotice({ ...of, broke: [] });
        expect(tell()).toEqual([]);
      });
    });
  });
});
