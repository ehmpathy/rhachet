import { given, then } from 'test-fns';

import { createHash } from 'node:crypto';
import { asMechUnitDropinFiles } from './asMechUnitDropinFiles';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';

const genUnitLine = (patch: Partial<MechUnitLine>): MechUnitLine => ({
  key: 'ehmpathy.mechanic.nightly',
  author: 'repo=ehmpathy/role=mechanic',
  command: 'bash nightly.sh',
  lineName: 'nightly',
  safety: false,
  cpu: null,
  wall: null,
  breach: null,
  kind: 'cron',
  unit: 'nightly.service',
  timer: null,
  cpuPerMinute: null,
  ...patch,
});

const REPO = '/home/user/repo-a';
const UNIT_DIR = '/home/user/.config/systemd/user';
const INVOCATION = '/usr/bin/node /opt/rhachet/bin/cli.js';
const asPollName = (repoPath: string): string =>
  `rhachet-mech-poll-${createHash('sha256').update(repoPath).digest('hex').slice(0, 8)}`;
const asPaths = (files: Array<{ path: string }>): string[] =>
  Array.from(files, (file) => file.path);

describe('asMechUnitDropinFiles', () => {
  given('[case1] two priced services, listed out of order', () => {
    const result = asMechUnitDropinFiles({
      repoPath: REPO,
      unitDir: UNIT_DIR,
      invocation: INVOCATION,
      lines: [
        genUnitLine({ unit: 'zeta.service' }),
        genUnitLine({ unit: 'alpha.service' }),
      ],
    });

    then('a drop-in per service comes first, sorted by unit', () => {
      expect(asPaths(result.files)).toEqual([
        `${UNIT_DIR}/alpha.service.d/50-rhachet-mech.conf`,
        `${UNIT_DIR}/zeta.service.d/50-rhachet-mech.conf`,
        `${UNIT_DIR}/${asPollName(REPO)}.service`,
        `${UNIT_DIR}/${asPollName(REPO)}.timer`,
      ]);
    });

    then('a drop-in turns cpu accounts on and strikes at stop', () => {
      const body = result.files[0]!.body;
      expect(body).toContain('[Service]');
      expect(body).toContain('CPUAccounting=yes');
      expect(body).toContain(`Environment=CLAUDE_PROJECT_DIR=${REPO}`);
      expect(body).toContain(
        `ExecStopPost=-${INVOCATION} roles mech units strike --unit %n`,
      );
      expect(body.endsWith('\n')).toBe(true);
    });

    then('the poll service runs the poll once', () => {
      const body = result.files[2]!.body;
      expect(body).toContain('Type=oneshot');
      expect(body).toContain(`ExecStart=${INVOCATION} roles mech units poll`);
      expect(body).toContain(`Environment=CLAUDE_PROJECT_DIR=${REPO}`);
    });

    then('the poll timer fires a minute in, then every 5 minutes', () => {
      const body = result.files[3]!.body;
      expect(body).toContain('OnActiveSec=1min');
      expect(body).toContain('OnUnitActiveSec=5min');
      expect(body).toContain('WantedBy=timers.target');
    });

    then('the poll timer name is returned', () => {
      expect(result.pollTimer).toEqual(`${asPollName(REPO)}.timer`);
    });

    then('the files match the snapshot', () => {
      expect(result).toMatchSnapshot();
    });
  });

  given('[case2] two lines of one service', () => {
    then('one drop-in comes back for it', () => {
      const result = asMechUnitDropinFiles({
        repoPath: REPO,
        unitDir: UNIT_DIR,
        invocation: INVOCATION,
        lines: [
          genUnitLine({ lineName: 'a', unit: 'same.service' }),
          genUnitLine({ lineName: 'b', unit: 'same.service' }),
        ],
      });
      expect(result.files).toHaveLength(3);
    });
  });

  given('[case3] no lines', () => {
    then('only the poll pair comes back', () => {
      const result = asMechUnitDropinFiles({
        repoPath: REPO,
        unitDir: UNIT_DIR,
        invocation: INVOCATION,
        lines: [],
      });
      expect(asPaths(result.files)).toEqual([
        `${UNIT_DIR}/${asPollName(REPO)}.service`,
        `${UNIT_DIR}/${asPollName(REPO)}.timer`,
      ]);
    });
  });

  given('[case4] two repos', () => {
    then('each gets its own poll timer name', () => {
      const one = asMechUnitDropinFiles({
        repoPath: '/repo/one',
        unitDir: UNIT_DIR,
        invocation: INVOCATION,
        lines: [],
      });
      const two = asMechUnitDropinFiles({
        repoPath: '/repo/two',
        unitDir: UNIT_DIR,
        invocation: INVOCATION,
        lines: [],
      });
      expect(one.pollTimer).not.toEqual(two.pollTimer);
      expect(one.pollTimer).toMatch(/^rhachet-mech-poll-[0-9a-f]{8}\.timer$/);
    });
  });
});
