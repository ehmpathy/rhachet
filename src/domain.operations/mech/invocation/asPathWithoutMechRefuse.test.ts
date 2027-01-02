import { asPathWithoutMechRefuse } from './asPathWithoutMechRefuse';

const CASES = [
  {
    description: 'none there: as it was',
    given: '/usr/bin:/bin',
    expect: '/usr/bin:/bin',
  },
  {
    description: 'first, as the gate puts it',
    given: '/r/bin/mech.refuse:/usr/bin:/bin',
    expect: '/usr/bin:/bin',
  },
  {
    description: 'two installs of rhachet, one inside the other',
    given: '/a/bin/mech.refuse:/b/bin/mech.refuse/:/usr/bin',
    expect: '/usr/bin',
  },
  {
    description: 'a dir of some other name stays, an empty one too',
    given: '/r/bin/mech.refuse.old::/r/sbin/mech.refuse/x:/r/xbin/mech.refuse',
    expect: '/r/bin/mech.refuse.old::/r/sbin/mech.refuse/x:/r/xbin/mech.refuse',
  },
  { description: 'naught but ours', given: '/r/bin/mech.refuse', expect: '' },
];

describe('asPathWithoutMechRefuse', () => {
  for (const thisCase of CASES)
    test(thisCase.description, () => {
      expect(asPathWithoutMechRefuse({ path: thisCase.given })).toEqual(
        thisCase.expect,
      );
    });
});
