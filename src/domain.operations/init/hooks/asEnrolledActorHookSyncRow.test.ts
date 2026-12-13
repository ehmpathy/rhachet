import { MalfunctionError } from 'helpful-errors';
import { given, then, when } from 'test-fns';

import { asEnrolledActorHookSyncRow } from './asEnrolledActorHookSyncRow';

describe('asEnrolledActorHookSyncRow', () => {
  given('[case1] a derivation that changed hooks', () => {
    when('[t0] the row is rendered', () => {
      then('the label names the actor, the detail carries the tally', () => {
        expect(
          asEnrolledActorHookSyncRow({
            actorExid: 'hash=051970ec',
            outcome: { changes: '+2, ~1' },
          }),
        ).toEqual({ label: 'hash=051970ec', detail: '+2, ~1' });
      });
    });
  });

  given('[case2] a derivation that changed naught', () => {
    when('[t0] the row is rendered', () => {
      then('the label names the actor alone, with no detail', () => {
        expect(
          asEnrolledActorHookSyncRow({
            actorExid: 'hash=051970ec',
            outcome: { changes: '' },
          }),
        ).toEqual({ label: 'hash=051970ec', detail: null });
      });
    });
  });

  given('[case3] a derivation that faulted', () => {
    when('[t0] the fault is a plain error', () => {
      then('the label leads with ✗, the detail carries the class token', () => {
        expect(
          asEnrolledActorHookSyncRow({
            actorExid: 'hash=051970ec',
            outcome: { error: new Error('EACCES: permission denied') },
          }),
        ).toEqual({
          label: '✗ hash=051970ec',
          detail: 'Error: EACCES: permission denied',
        });
      });
    });

    when('[t1] the fault is a helpful error', () => {
      then('the detail carries its own class prefix, once', () => {
        const { label, detail } = asEnrolledActorHookSyncRow({
          actorExid: 'repo=ambient',
          outcome: {
            error: new MalfunctionError('settings derivation rejected', {
              actorExid: 'repo=ambient',
            }),
          },
        });
        expect(label).toEqual('✗ repo=ambient');
        expect(detail).toContain('MalfunctionError');
        expect(detail).toContain('settings derivation rejected');
        expect(detail).not.toContain('"actorExid"');
      });
    });
  });
});
