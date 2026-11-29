import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';

/**
 * .what = the systemd files that wire the unit quarantine of one repo, each with its body
 * .why = `roles mech units install` writes these and naught else; a plan prints the same list, so
 *   what a human approves is what lands
 *
 * .note = one drop-in per priced service, `<unit dir>/<unit>.d/50-rhachet-mech.conf`: cgroup cpu
 *   accounts on, the repo root in the env, and the strike as `ExecStopPost=-` (the `-` keeps a
 *   failed measure from a change to the unit's own result)
 * .note = one poll service and timer per repo, named by a hash of the repo path, so two repos on
 *   one box never share a poll: every 5 minutes, the first a minute after it starts
 * .note = `invocation` is the absolute command that runs this cli (node, then its entry), since a
 *   user unit runs with none of the human's PATH
 */
export const asMechUnitDropinFiles = (input: {
  repoPath: string;
  unitDir: string;
  lines: MechUnitLine[];
  invocation: string;
}): { files: Array<{ path: string; body: string }>; pollTimer: string } => {
  const env = `Environment=CLAUDE_PROJECT_DIR=${input.repoPath}`;
  const pollName = `rhachet-mech-poll-${createHash('sha256').update(input.repoPath).digest('hex').slice(0, 8)}`;

  // a drop-in per priced service, once per service
  const units = [...new Set(input.lines.map((line) => line.unit))].sort();
  const dropins = units.map((unit) => ({
    path: join(input.unitDir, `${unit}.d`, '50-rhachet-mech.conf'),
    body: [
      '# the strike of a priced unit (rhachet roles mech units): one ledger entry per run, at its stop',
      '[Service]',
      'CPUAccounting=yes',
      env,
      `ExecStopPost=-${input.invocation} roles mech units strike --unit %n`,
      '',
    ].join('\n'),
  }));

  // the one poll of this repo's daemons
  const poll = [
    {
      path: join(input.unitDir, `${pollName}.service`),
      body: [
        '[Unit]',
        `Description=rhachet mech units poll of ${input.repoPath}`,
        '[Service]',
        'Type=oneshot',
        env,
        `ExecStart=${input.invocation} roles mech units poll`,
        '',
      ].join('\n'),
    },
    {
      path: join(input.unitDir, `${pollName}.timer`),
      body: [
        '[Unit]',
        `Description=rhachet mech units poll timer of ${input.repoPath}`,
        '[Timer]',
        'OnActiveSec=1min',
        'OnUnitActiveSec=5min',
        '[Install]',
        'WantedBy=timers.target',
        '',
      ].join('\n'),
    },
  ];
  return { files: [...dropins, ...poll], pollTimer: `${pollName}.timer` };
};
