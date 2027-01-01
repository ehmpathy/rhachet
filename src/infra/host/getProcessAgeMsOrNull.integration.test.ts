import { given, then, when } from 'test-fns';

import { spawn } from 'node:child_process';
import { getProcessAgeMsOrNull } from './getProcessAgeMsOrNull';

describe('getProcessAgeMsOrNull', () => {
  given('[case1] this process', () => {
    when('[t0] its age is asked', () => {
      then('it is about as old as node says', () => {
        const age = getProcessAgeMsOrNull({ pid: process.pid });
        expect(Math.abs((age ?? 0) - process.uptime() * 1000)).toBeLessThan(
          2_000,
        );
      });
    });
  });

  given('[case2] a child just begun', () => {
    when('[t0] its age is asked', () => {
      then('it is younger than this one', () => {
        const child = spawn('sleep', ['20'], { stdio: 'ignore' });
        try {
          expect(getProcessAgeMsOrNull({ pid: child.pid ?? 0 })).toBeLessThan(
            2_000,
          );
        } finally {
          child.kill();
        }
      });
    });
  });

  given('[case3] a pid that none has', () => {
    when('[t0] its age is asked', () => {
      then('it is null', () => {
        expect(getProcessAgeMsOrNull({ pid: 2_147_483_646 })).toEqual(null);
      });
    });
  });
});
