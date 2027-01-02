import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import { genSampleMechStrike } from '@src/.test/assets/genSampleMechStrike';
import { asClockTimesMasked } from '@src/.test/infra/asClockTimesMasked';
import { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';

import { asMechSockRefusedError } from './asMechSockRefusedError';

type Asked = Parameters<typeof asMechSockRefusedError>[0];

const asWords = (
  cause: Asked['reply']['cause'],
  of: Partial<Asked> = {},
): string =>
  asMechSockRefusedError({
    recipient: { trigg: 'sock://github.events', clone: null },
    clone: null,
    line: '{"exid":"gh:1","body":null}',
    reply: { word: 'refused', cause, by: [] },
    ...{ tree: '/tree', takers: [], filters: [], quarantines: [] },
    ...of,
  }).message;

describe('asMechSockRefusedError', () => {
  given(
    '[case1] an event for the tree, that no trigg of the tree takes',
    () => {
      when('[t0] a clone has a role that reads its sock', () => {
        then('that clone is named, and no init of socks is told', () => {
          const words = asWords('no-sock', { takers: ['@:5c1f09aa'] });
          expect(words).toContain('--for-clone @:5c1f09aa');
          expect(words).toContain('no role of the tree itself reads');
          expect(words).not.toContain('--mechs socks');
          expect(words).toMatchSnapshot();
        });
      });
      when('[t1] no clone has one', () => {
        then('the fix is to install it', () => {
          const words = asWords('no-sock');
          expect(words).toContain('rhx init --mechs socks');
          expect(words).toMatchSnapshot();
        });
      });
    },
  );

  given('[case2] an event with no kind, on a sock with a filter', () => {
    when('[t0] it is turned away', () => {
      then('each filter there is named', () => {
        const words = asWords('no-kind', { filters: ['review|check'] });
        expect(words).toContain('review|check');
        expect(words).toMatchSnapshot();
      });
    });
  });

  given('[case3] an event whose one skill is quarantined', () => {
    const skill = 'skill://repo=.this/role=any/skill=say.hello';
    const reply: Asked['reply'] = {
      word: 'refused',
      cause: 'quarantined',
      by: [skill],
    };
    const genOne = (of: {
      trigg: string | null;
      tree: string | null;
      grounds: MechQuarantineOrder['grounds'];
    }): Asked['quarantines'][number] => {
      const reach = { skill, trigg: of.trigg, tree: of.tree, clone: null };
      return {
        reach,
        order: new MechQuarantineOrder({
          ...reach,
          set: {
            occurredAt: asIsoTimeStamp('2026-12-29T14:00:00.000Z'),
            by: { actor: null, clone: null },
          },
          grounds: of.grounds,
          liftedBefore: null,
        }),
      };
    };
    const byHand = genOne({
      ...{ trigg: null, tree: null },
      grounds: { reason: 'the queue is drained by hand today' },
    });
    const byStrikes = genOne({
      ...{ trigg: 'sock://github.events', tree: '/tree' },
      grounds: {
        strikes: [
          genSampleMechStrike({ at: '13:58' }),
          genSampleMechStrike({ at: '13:59' }),
          genSampleMechStrike({ at: '14:00' }),
        ],
      },
    });
    when('[t0] by a person, in the grove, on every trigg', () => {
      then('it says who and why, and the command lifts that one', () => {
        const words = asWords('quarantined', { reply, quarantines: [byHand] });
        expect(words).toContain('a person, by hand, since 2026-12-29T14');
        expect(words).toContain('the queue is drained by hand today');
        expect(words).toContain(
          `quarantine del --skill ${skill} --scope grove --mode apply`,
        );
        expect(words).not.toContain('cut the cost');
        expect(asClockTimesMasked(words)).toMatchSnapshot();
      });
    });
    when('[t2] by its strikes, and by a person too', () => {
      then('each has its own reason, and its own command', () => {
        const words = asWords('quarantined', {
          ...{ reply, quarantines: [byStrikes, byHand] },
        });
        expect(words).toContain('the roles mech quarantine, since');
        expect(words).toContain('3 strikes in');
        expect(words).toContain('the queue is drained by hand today');
        expect(asClockTimesMasked(words)).toMatchSnapshot();
      });
    });
    when('[t3] by one whose marker cannot be read', () => {
      then('it says so, and how to lift it', () => {
        const words = asWords('quarantined', {
          ...{ reply, quarantines: [{ reach: byHand.reach, order: null }] },
        });
        expect(words).toContain('its marker cannot be read');
        expect(words).toMatchSnapshot();
      });
    });
    when('[t1] someone lifted it since', () => {
      then('it is to be sent again', () => {
        const words = asWords('quarantined', { reply });
        expect(words).toContain('send it again');
        expect(words).not.toContain('quarantine del');
        expect(words).toMatchSnapshot();
      });
    });
  });
});
