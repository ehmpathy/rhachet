import { given, then } from 'test-fns';

import { asMechQuarantineMarkerOfJson } from './asMechQuarantineMarkerOfJson';

const BODY_OF_TRIP = JSON.stringify({
  tool: 'guard.fast',
  role: 'mechanic',
  kind: 'hook',
  key: 'ehmpathy.mechanic.guard.fast',
  safety: false,
  line: { 'cost.pute': 44, 'cost.time': 85, 'cost.pute.reads': null },
  breach: {
    runs: 3,
    window_s: 3600,
    over: [{ at: 1 }, { at: 2 }, { at: 3 }],
    share_pct: 5,
    window_runs: 951,
  },
  trips: 2,
  at: 1764374400,
});

describe('asMechQuarantineMarkerOfJson', () => {
  given('[case1] the body a trip writes', () => {
    then('each receipt field reads from it', () => {
      expect(
        asMechQuarantineMarkerOfJson({
          key: 'ehmpathy.mechanic.guard.fast',
          text: BODY_OF_TRIP,
        }),
      ).toEqual({
        key: 'ehmpathy.mechanic.guard.fast',
        lineName: 'guard.fast',
        kind: 'hook',
        safety: false,
        strikes: 3,
        breachRuns: 3,
        breachWindow: { seconds: 3600 },
        windowRuns: 951,
        sharePct: 5,
        trips: 2,
        trialRefused: false,
        at: '2025-11-29T00:00:00Z',
      });
    });
  });

  given('[case2] a body that is no json', () => {
    then('it still reads as a marker of its key, with an empty receipt', () => {
      const marker = asMechQuarantineMarkerOfJson({
        key: 'ehmpathy.mechanic.guard.fast',
        text: '{}\n',
      });
      expect(marker.key).toEqual('ehmpathy.mechanic.guard.fast');
      expect(marker.lineName).toEqual('guard.fast');
      expect(marker).toMatchObject({ strikes: 0, trips: 1, at: null });
    });

    then('a mod key keeps its dot repo out of the line name', () => {
      expect(
        asMechQuarantineMarkerOfJson({
          key: '.mods.mechanic.guard',
          text: 'torn',
        }).lineName,
      ).toEqual('guard');
    });
  });

  given('[case3] a re-trip inside one window of a release by trial', () => {
    then('the marker reads as trial refused', () => {
      expect(
        asMechQuarantineMarkerOfJson({
          key: 'ehmpathy.mechanic.guard.fast',
          text: JSON.stringify({
            tool: 'guard.fast',
            trial: 'refused',
            safety: true,
          }),
        }),
      ).toMatchObject({ trialRefused: true, safety: true });
    });
  });
});
