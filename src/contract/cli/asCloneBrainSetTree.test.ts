import { given, then, when } from 'test-fns';

import {
  asSamplePinSinceMasked,
  genSampleCloneBrainPin,
  SAMPLE_PIN_SINCE,
} from '@src/.test/assets/genSampleCloneBrainPin';
import type { CloneSayRecord } from '@src/domain.operations/clone/socket/asCloneSayRecord';

import { asCloneBrainSetTree } from './asCloneBrainSetTree';

const said: CloneSayRecord = {
  delivered: true,
  verdict: 'enqueued',
  reason: null,
  probe: 'capable',
  serial: '49b41f88-0000-4000-8000-000000000000',
  slug: 'seat',
};

const prior = genSampleCloneBrainPin();

describe('asCloneBrainSetTree', () => {
  given('[case1] a set with --pin on an unpinned, slugless clone', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asCloneBrainSetTree({
        addressShown: '@:49b41f88',
        choice: 'opus',
        said,
        pin: { outcome: 'held' },
      });
      then('it reports the pin, with the lift tip nested under it', () => {
        expect(tree).toContain('   └─ pin = held\n      └─ 💡 tip');
      });
      then(
        'the lift command carries the human address, never the full serial',
        () => {
          expect(tree).toContain('rhx clone brain unpin --clone @:49b41f88`');
          expect(tree).not.toContain('49b41f88-0000');
        },
      );
      then('the header carries the human address', () => {
        expect(tree).toContain('😶🧠 brain set on @:49b41f88\n');
      });
      then('the enqueued verdict reads as a client command', () => {
        expect(tree).toContain(
          'said = enqueued, the client takes it at submit',
        );
      });
      then('the tree is locked', () => {
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case2] a set with --pin to the same choice', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asCloneBrainSetTree({
        addressShown: '@:seat',
        choice: 'opus',
        said: { ...said, verdict: 'released' },
        pin: { outcome: 'unchanged', prior },
      });
      then('it reports the pin unchanged since its prior time', () => {
        expect(tree).toContain(
          `└─ pin = held, unchanged since ${SAMPLE_PIN_SINCE}`,
        );
      });
      then('a verdict other than enqueued renders bare', () => {
        expect(tree).toContain('said = released');
      });
      then('the tree is locked', () => {
        expect(asSamplePinSinceMasked({ text: tree })).toMatchSnapshot();
      });
    });
  });

  given('[case3] a set with --pin to another choice', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asCloneBrainSetTree({
        addressShown: '@:seat',
        choice: 'haiku',
        said,
        pin: { outcome: 'moved', prior },
      });
      then('it names the prior choice the pin moved from', () => {
        expect(tree).toContain('└─ pin = moved, from opus');
      });
      then('the tree is locked', () => {
        expect(tree).toMatchSnapshot();
      });
    });
  });

  given('[case4] a set without --pin on an unpinned clone', () => {
    when('[t0] the tree is rendered', () => {
      const tree = asCloneBrainSetTree({
        addressShown: '@:seat',
        choice: 'haiku',
        said,
        pin: { outcome: 'none' },
      });
      then('it reports no pin', () => {
        expect(tree).toContain('└─ pin = none');
      });
      then('the tree is locked', () => {
        expect(tree).toMatchSnapshot();
      });
    });
  });
});
