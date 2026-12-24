import { ConstraintError } from 'helpful-errors';
import { given, then } from 'test-fns';

import {
  genSampleCloneBrainPin,
  SAMPLE_PIN_SINCE,
} from '@src/.test/assets/genSampleCloneBrainPin';
import { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneBrainPinRefusal } from './asCloneBrainPinRefusal';

const genSampleClone = (input: { slug: string | null }): CloneOndisk =>
  new CloneOndisk({
    serial: '49b41f88-0000-4000-8000-000000000000',
    slug: input.slug,
    actor: { repoPath: '/repo', exid: 'repo=ambient' },
    socketEligible: true,
    spawnedAt: SAMPLE_PIN_SINCE,
    hostHash: 'host',
    hostPid: 1,
    hostPidStartedAt: SAMPLE_PIN_SINCE,
    historyDir: '/repo/history',
  });

const pin = genSampleCloneBrainPin();

describe('asCloneBrainPinRefusal', () => {
  given('[case1] a named clone', () => {
    const error = asCloneBrainPinRefusal({
      clone: genSampleClone({ slug: 'seat' }),
      pin,
      message: '/model haiku',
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
        hint: 'lift the pin first: rhx clone brain unpin --clone @:seat',
      });
    });
  });

  given('[case2] a slugless clone', () => {
    const error = asCloneBrainPinRefusal({
      clone: genSampleClone({ slug: null }),
      pin,
      message: '/model',
    });
    then('the hint carries the full serial, never the short one', () => {
      expect(error.metadata?.hint).toContain(
        '--clone @:49b41f88-0000-4000-8000-000000000000',
      );
    });
  });
});
