import { given, then, when } from 'test-fns';

import { genSampleMechNotice } from '@src/.test/assets/genSampleMechNotice';
import type { MechNoticeTold } from '@src/access/daos/daoMechNoticesTold';
import type {
  MechNoticeFound,
  MechNoticeMoment,
} from '@src/domain.objects/mech/MechNoticeFact';

import { getAllMechNoticesUntold } from './getAllMechNoticesUntold';
import { MECH_NOTICE_KINDS } from './MECH_NOTICE_KINDS';

const TYPO = genSampleMechNotice({ about: 'a typo' });
const STRUCK_OUT = genSampleMechNotice({
  kind: 'quarantine-by-strikes',
  about: 'director.waits',
});
const BY_HAND = genSampleMechNotice({
  kind: 'quarantine-by-hand',
  about: 'eco.burn',
});
const STRUCK = genSampleMechNotice({
  ...{ kind: 'struck', about: 'tide.guard', files: ['/a/lastAsk'] },
});
const KEEPER = genSampleMechNotice({
  ...{ kind: 'keeper-up', about: 'use.testdb', to: 'person' },
});
const failedOf = (lastAsk: string | null): MechNoticeFound =>
  genSampleMechNotice({ kind: 'events-failed', about: 'github', lastAsk });

/** a clone, from one boot or stop to the next, each with what is so by then */
const genTurns = () => {
  let lines: MechNoticeTold[] | null = null;
  return (
    moment: MechNoticeMoment,
    found: MechNoticeFound[],
    printed: 'whole' | 'brain' = 'whole',
  ): string[] => {
    const { untold, told } = getAllMechNoticesUntold(
      { found, told: lines, moment },
      { kinds: MECH_NOTICE_KINDS },
    );
    lines = told?.[printed] ?? lines;
    return untold.flatMap(({ about }) => [about]);
  };
};

describe('getAllMechNoticesUntold', () => {
  given('[case1] a turn that a route refuses at each stop', () => {
    when('[t0] what it was told lasts', () => {
      const tell = genTurns();
      then('its first stop tells all', () => {
        expect(tell('turn-first', [STRUCK_OUT])).toEqual(['director.waits']);
      });
      then('a later one tells what is new since alone', () => {
        expect(tell('turn-later', [STRUCK_OUT, TYPO])).toEqual(['a typo']);
        expect(tell('turn-later', [STRUCK_OUT, TYPO])).toEqual([]);
      });
      then('one that ended, and came back, is told again', () => {
        expect(tell('turn-later', [STRUCK_OUT])).toEqual([]);
        expect(tell('turn-later', [STRUCK_OUT, TYPO])).toEqual(['a typo']);
      });
      then('the next turn begins anew', () => {
        expect(tell('turn-first', [STRUCK_OUT, TYPO])).toEqual([
          'director.waits',
          'a typo',
        ]);
      });
    });
  });

  given('[case2] a quarantine that someone set by hand', () => {
    when('[t0] the clone was up before it was set', () => {
      const tell = genTurns();
      then('its next stop tells it, and no turn after that does', () => {
        expect(tell('turn-first', [BY_HAND])).toEqual(['eco.burn']);
        expect(tell('turn-later', [BY_HAND])).toEqual([]);
        expect(tell('turn-first', [BY_HAND])).toEqual([]);
        expect(tell('turn-first', [BY_HAND])).toEqual([]);
      });
      then('a boot tells it once more, and a stop after that does not', () => {
        expect(tell('boot', [BY_HAND, STRUCK_OUT])).toEqual([
          'eco.burn',
          'director.waits',
        ]);
        expect(tell('turn-first', [BY_HAND, STRUCK_OUT])).toEqual([
          'director.waits',
        ]);
      });
      then('one that was lifted, and set again as it was, is new', () => {
        expect(tell('turn-first', [])).toEqual([]);
        expect(tell('turn-first', [BY_HAND])).toEqual(['eco.burn']);
      });
    });
  });

  given('[case3] an event that failed, and an ask in between', () => {
    when('[t0] it is run again, and fails each time', () => {
      const tell = genTurns();
      then('a turn tells it twice, and no more', () => {
        expect(tell('turn-first', [failedOf(null)])).toEqual(['github']);
        expect(tell('turn-later', [failedOf('one')])).toEqual(['github']);
        expect(tell('turn-later', [failedOf('two')])).toEqual([]);
        expect(tell('turn-later', [failedOf('three')])).toEqual([]);
      });
      then('the next turn tells it', () => {
        expect(tell('turn-first', [failedOf('three')])).toEqual(['github']);
        expect(tell('turn-later', [failedOf('three')])).toEqual([]);
      });
    });
  });

  given('[case4] what is told once', () => {
    when('[t0] its lastAsk is there', () => {
      then('each stop tells it, whatever was told, and it has no line', () => {
        const all = getAllMechNoticesUntold(
          { found: [STRUCK], told: [], moment: 'turn-later' },
          { kinds: MECH_NOTICE_KINDS },
        );
        expect(all.untold).toEqual([STRUCK]);
        expect(all.told).toEqual({ whole: [], brain: [] });
      });
      then('one that a quarantine tells already is not told', () => {
        const tell = genTurns();
        const covered = { ...STRUCK, stand: 'covered' as const };
        expect(tell('turn-first', [covered])).toEqual([]);
      });
    });
  });

  given('[case5] a quarantine that someone snoozed', () => {
    when('[t0] the snooze lasts, and then is over', () => {
      then('it is told in that same turn, as a fact of its own', () => {
        const tell = genTurns();
        const quiet = { ...STRUCK_OUT, stand: 'quiet' as const };
        const lapsed = { ...STRUCK_OUT, about: 'director.waits 15:00' };
        expect(tell('turn-first', [quiet])).toEqual([]);
        expect(tell('turn-later', [lapsed])).toEqual(['director.waits 15:00']);
        expect(tell('turn-later', [lapsed])).toEqual([]);
      });
      then('what was told, and then is quiet for a while, stays told', () => {
        const tell = genTurns();
        const quiet = { ...STRUCK_OUT, stand: 'quiet' as const };
        expect(tell('turn-first', [STRUCK_OUT])).toEqual(['director.waits']);
        expect(tell('turn-later', [quiet])).toEqual([]);
        expect(tell('turn-later', [STRUCK_OUT])).toEqual([]);
      });
    });
  });

  given('[case6] a word for the person that could not be printed', () => {
    when('[t0] the brain’s part alone went out', () => {
      then(
        'the person’s waits for a later stop, and the brain’s does not',
        () => {
          const tell = genTurns();
          expect(tell('turn-first', [TYPO, KEEPER], 'brain')).toEqual([
            'a typo',
            'use.testdb',
          ]);
          expect(tell('turn-later', [TYPO, KEEPER])).toEqual(['use.testdb']);
          expect(tell('turn-later', [TYPO, KEEPER])).toEqual([]);
        },
      );
    });
  });

  given('[case7] no one can say what this turn was told', () => {
    when('[t0] a later stop asks', () => {
      then('what is told once is told, and no other', () => {
        expect(
          getAllMechNoticesUntold(
            { found: [TYPO, STRUCK], told: null, moment: 'turn-later' },
            { kinds: MECH_NOTICE_KINDS },
          ),
        ).toEqual({ untold: [STRUCK], told: null });
      });
      then('a first stop tells all', () => {
        const { untold } = getAllMechNoticesUntold(
          { found: [TYPO, STRUCK], told: null, moment: 'turn-first' },
          { kinds: MECH_NOTICE_KINDS },
        );
        expect(untold).toEqual([TYPO, STRUCK]);
      });
    });
  });
});
