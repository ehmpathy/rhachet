import { spawn } from 'node:child_process';
import { getProcessAgeMsOrNull } from './getProcessAgeMsOrNull';

describe('getProcessAgeMsOrNull', () => {
  test('this process: about as old as node says', () => {
    const age = getProcessAgeMsOrNull({ pid: process.pid });
    expect(Math.abs((age ?? 0) - process.uptime() * 1000)).toBeLessThan(2_000);
  });
  test('a child just begun: younger than this one', () => {
    const child = spawn('sleep', ['20'], { stdio: 'ignore' });
    try {
      expect(getProcessAgeMsOrNull({ pid: child.pid ?? 0 })).toBeLessThan(
        2_000,
      );
    } finally {
      child.kill();
    }
  });
  test('none by that pid: null', () => {
    expect(getProcessAgeMsOrNull({ pid: 2_147_483_646 })).toEqual(null);
  });
});
