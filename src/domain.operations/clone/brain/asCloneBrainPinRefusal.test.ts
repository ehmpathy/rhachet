import { ConstraintError } from 'helpful-errors';
import { given, then } from 'test-fns';

import {
  asSamplePinSinceMasked,
  genSampleCloneBrainPin,
  SAMPLE_PIN_SINCE,
} from '@src/.test/assets/genSampleCloneBrainPin';
import { genSampleCloneOndiskInmem } from '@src/.test/assets/genSampleCloneOndiskInmem';
import { CloneBrainPin } from '@src/domain.objects/CloneBrainPin';

import { asCloneBrainPinRefusal } from './asCloneBrainPinRefusal';

const pin = genSampleCloneBrainPin();

/**
 * .what = the refusal's message and metadata as text, with the pin instant masked
 * .why = a tracked snapshot carries no clock value, so the sample `since` reads `[time]`
 */
const asRefusalSnapshotSafe = (input: {
  error: ReturnType<typeof asCloneBrainPinRefusal>;
}): string =>
  asSamplePinSinceMasked({
    text: JSON.stringify(
      { message: input.error.message, metadata: input.error.metadata },
      null,
      2,
    ),
  });

describe('asCloneBrainPinRefusal', () => {
  given('[case1] a named clone, refused on a say', () => {
    const error = asCloneBrainPinRefusal({
      clone: genSampleCloneOndiskInmem({ slug: 'seat' }),
      pin,
      message: '/model haiku',
      via: { verb: 'say' },
    });
    then('it is a ConstraintError, so the caller exits 2', () => {
      expect(error).toBeInstanceOf(ConstraintError);
    });
    then('the header names the pin and the refused message', () => {
      expect(error.message).toContain(
        "@:seat has its brain pinned to 'opus'; '/model haiku' was refused",
      );
    });
    then('the metadata carries the pin and the lift hint', () => {
      expect(error.metadata).toEqual({
        pin: { choice: 'opus', since: `${SAMPLE_PIN_SINCE}`, by: 'human' },
        hint: "only the pin's owner (human) lifts it, never a route inside the seat: rhx clone brain unpin --clone @:seat",
      });
    });
    then(
      'the hint names the owner and warns a route inside the seat off',
      () => {
        expect(error.metadata?.hint).toContain("the pin's owner (human)");
        expect(error.metadata?.hint).toContain('never a route inside the seat');
      },
    );
    then('the whole refusal matches its snapshot', () => {
      expect(asRefusalSnapshotSafe({ error })).toMatchSnapshot();
    });
  });

  given('[case2] a slugless clone', () => {
    const error = asCloneBrainPinRefusal({
      clone: genSampleCloneOndiskInmem({ slug: null }),
      pin,
      message: '/model',
      via: { verb: 'say' },
    });
    then('the hint carries the full serial, never the short one', () => {
      expect(error.metadata?.hint).toContain(
        '--clone @:49b41f88-0000-4000-8000-000000000000',
      );
    });
    then('the header shows the short serial, and the refusal is locked', () => {
      expect(error.message).toContain('@:49b41f88 ');
      expect(asRefusalSnapshotSafe({ error })).toMatchSnapshot();
    });
  });

  given('[case3] a named clone, refused on a set without --pin', () => {
    const error = asCloneBrainPinRefusal({
      clone: genSampleCloneOndiskInmem({ slug: 'seat' }),
      pin,
      message: '/model haiku',
      via: { verb: 'set', choice: 'haiku' },
    });
    then(
      'the header names the command the caller typed, not the /model line',
      () => {
        expect(error.message).toContain(
          "@:seat has its brain pinned to 'opus'; rhx clone brain set 'haiku' was refused",
        );
        expect(error.message).not.toContain('/model');
      },
    );
    then('the hint names the one-step re-pin, not an unpin', () => {
      expect(error.metadata?.hint).toEqual(
        "only the pin's owner (human) moves it, never a route inside the seat: rhx clone brain set 'haiku' --pin --clone @:seat",
      );
    });
    then('the whole refusal matches its snapshot', () => {
      expect(asRefusalSnapshotSafe({ error })).toMatchSnapshot();
    });
  });

  given('[case4] a pin set by a slugless clone', () => {
    const ownerSerial = '7c3a91d0-0000-4000-8000-000000000000';
    const error = asCloneBrainPinRefusal({
      clone: genSampleCloneOndiskInmem({ slug: 'seat' }),
      pin: new CloneBrainPin({
        choice: 'opus',
        since: SAMPLE_PIN_SINCE,
        by: `@:${ownerSerial}`,
      }),
      message: '/model haiku',
      via: { verb: 'say' },
    });
    then(
      'the hint names the owner by its short serial, as a human reads it',
      () => {
        expect(error.metadata?.hint).toEqual(
          "only the pin's owner (@:7c3a91d0) lifts it, never a route inside the seat: rhx clone brain unpin --clone @:seat",
        );
      },
    );
    then('the pin record keeps the full serial, for a machine', () => {
      expect(error.metadata?.pin).toEqual({
        choice: 'opus',
        since: `${SAMPLE_PIN_SINCE}`,
        by: `@:${ownerSerial}`,
      });
    });
  });
});
