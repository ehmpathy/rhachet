import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { asHookDispatchManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchManifestText';

import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  genSampleMechGate,
  type SAMPLE_MECH_FILES_ASK,
} from './genSampleMechGate';
import { genTempDirPhysical } from './genTempDirPhysical';
import { setRhachetLinkedInto } from './setRhachetLinkedInto';

const SKILLS = '.agent/repo=.this/role=any/skills';

/** the address of a plain command, as an init would have worked it out */
export const PLAIN = 'shell://repo=.this/role=any/call=0a1b2c3d';

/** how one event went, as claude sees it */
export interface HookEventSaid {
  code: number | null;
  stdout: string;
  stderr: string;
  wallMs: number;
}

/**
 * .what = a repo whose hooks run by the real dispatcher, each under its real gate, with a home, a ledger, and a
 *   runtime dir of its own
 * .why = a verdict is what claude reads of the dispatcher, and how it came about is in the kernel, the ledger, and the
 *   files beside it. a test needs all of them, and none of this person's own
 */
export const genSampleHookDispatch = async (input: {
  slug: string;
  files: SAMPLE_MECH_FILES_ASK;

  /** what a program in `bin/` does in place of our own, as bash has it; null, and it isn't there */
  instead?: Record<string, string | null>;
}) => {
  const gate = await genSampleMechGate(input);
  const { gitroot } = gate.repo;
  mkdirSync(join(gitroot, '.git'));
  const programs = genTempDirPhysical({ slug: 'hook-dispatch-bin' });
  setRhachetLinkedInto({
    cwd: gitroot,
    instead: Object.fromEntries(
      Object.entries(input.instead ?? {}).flatMap(([name, does]) => {
        const path = join(programs, name);
        if (does !== null)
          writeFileSync(path, `#!/usr/bin/env bash\n${does}\n`, { mode: 0o755 });
        return [[name, does === null ? null : path]];
      }),
    ),
  });
  const temp = genTempDirPhysical({ slug: 'hook-dispatch-temp' });

  /** write a skill of the repo's own role, and get the rule of a hook that calls it */
  const ruleOfSkill = (
    of: { name: string; does: string } & Partial<HookDispatchRule>,
  ): HookDispatchRule => {
    const { name, does, ...rest } = of;
    const path = join(SKILLS, `${name}.sh`);
    writeFileSync(join(gitroot, path), `#!/usr/bin/env bash\n${does}\n`);
    chmodSync(join(gitroot, path), 0o755);
    return genSampleHookDispatchRule({
      author: 'repo=.this/role=any',
      kind: 'rhx-skill',
      path,
      frame: `🪨 run solid skill repo=.this/role=any/skill=${name}`,
      command: `npx rhx ${name}`,
      ...rest,
    });
  };

  /** the rule of a hook that is a plain command */
  const ruleOfLine = (
    of: { does: string } & Partial<HookDispatchRule>,
  ): HookDispatchRule => {
    const { does, ...rest } = of;
    return genSampleHookDispatchRule({
      author: 'repo=.this/role=any',
      command: does,
      shell: PLAIN,
      ...rest,
    });
  };

  /** fire one event, as claude would */
  const fire = (of: {
    rules: HookDispatchRule[];
    event?: string;
    payload?: Record<string, unknown>;
    env?: Record<string, string>;

    /** the pid of the dispatcher, so a test knows which processes are its own */
    onSpawn?: (pid: number) => void;
  }): Promise<HookEventSaid> => {
    const event = of.event ?? 'PreToolUse';
    const manifest = `.agent/${event}.manifest`;
    writeFileSync(
      join(gitroot, manifest),
      asHookDispatchManifestText({ rules: of.rules }),
    );
    const began = Date.now();
    const env: NodeJS.ProcessEnv = { ...gate.env, NO_COLOR: '1', TMPDIR: temp };
    // this test may itself run in a clone's own shell
    delete env.RHACHET_CLONE_SERIAL;
    delete env.RHACHET_MECH_HOOK;
    const child = spawn(
      'bash',
      ['./node_modules/rhachet/bin/hooks.dispatch.sh', manifest, event],
      { cwd: gitroot, env: { ...env, ...of.env } },
    );
    if (child.pid !== undefined) of.onSpawn?.(child.pid);
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (part: Buffer) => stdout.push(part));
    child.stderr.on('data', (part: Buffer) => stderr.push(part));
    child.stdin.end(
      JSON.stringify({
        hook_event_name: event,
        tool_name: 'Bash',
        tool_input: { command: 'pwd' },
        cwd: gitroot,
        ...of.payload,
      }),
    );
    return new Promise((done, fail) => {
      child.on('error', fail);
      child.on('close', (code) =>
        done({
          code,
          stdout: Buffer.concat(stdout).toString('utf8'),
          stderr: Buffer.concat(stderr).toString('utf8'),
          wallMs: Date.now() - began,
        }),
      );
    });
  };

  return {
    ...gate,
    gitroot,
    ruleOfSkill,
    ruleOfLine,
    fire,

    /** what a dispatcher left in its temp dir: naught, once it is over */
    getAllLeft: (): string[] => readdirSync(temp),
  };
};
