import { genTempDir, given, then, when } from 'test-fns';

import { genSampleHookDispatchRule } from '@src/.test/assets/genSampleHookDispatchRule';
import type { HookDispatchRule } from '@src/domain.objects/HookDispatchRule';
import { asHookDispatchManifestText } from '@src/domain.operations/brains/dispatch/asHookDispatchManifestText';
import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getOneHookOfInvoker } from './getOneHookOfInvoker';

const getUptime = (): number =>
  Number(readFileSync('/proc/uptime', 'utf8').split(' ')[0]);

/** what the dispatcher writes for a hook that began some seconds ago, whose shell is this process or no one */
const genHookText = (ask: {
  ago: number;
  shell?: string;
  rule?: Partial<HookDispatchRule>;
}): { text: string; dir: string } => {
  const dir = genTempDir({ slug: 'hook-of-invoker' });
  writeFileSync(join(dir, 'shell'), ask.shell ?? '');
  const [, ...lines] = asHookDispatchManifestText({
    rules: [
      genSampleHookDispatchRule({
        event: 'PreToolUse',
        author: 'repo=surfschool/role=surfer',
        kind: 'foreign',
        command: "cd . && npx rhx tide.guard 'a\tb' ö || true",
        timeoutSeconds: 10,
        ...ask.rule,
      }),
    ],
  }).split('\n');
  return {
    dir,
    text: [`${getUptime() - ask.ago} ${dir}`, ...lines].join('\n'),
  };
};

const read = (text: string | undefined) =>
  getOneHookOfInvoker({ env: { RHACHET_MECH_HOOK: text } });

const ownShell = (): string =>
  `${process.pid} ${getOneProcStartTicks({ pid: process.pid })}\n`;

describe('getOneHookOfInvoker', () => {
  given('[case1] an rhx inside a hook', () => {
    when('[t0] that hook is at work', () => {
      then('it is that hook, its call byte for byte', () => {
        const { text, dir } = genHookText({ ago: 1, shell: ownShell() });
        expect(read(text)).toEqual({
          hook: {
            kind: 'hook',
            address: 'hook://brain.onTool',
            invoke: "cd . && npx rhx tide.guard 'a\tb' ö || true",
            role: { repo: 'surfschool', role: 'surfer' },
            hook: 'guard',
            timeout: null,
            within: null,
            dir: { under: dir },
          },
          lack: null,
        });
      });
      then('one that can deny no tool call is plain', () => {
        const rule = { event: 'Stop' };
        const { text } = genHookText({ ago: 1, shell: ownShell(), rule });
        expect(read(text).hook).toMatchObject({
          address: 'hook://brain.onStop',
          hook: 'plain',
        });
      });
    });
    when('[t1] its shell is alive, and the box slept for a long while', () => {
      then('it is that hook still', () => {
        // a box in ci may be up for less than the eight hours of a night
        const ago = Math.min(28_800, getUptime() - 1);
        const { text } = genHookText({ ago, shell: ownShell() });
        expect(read(text).hook).not.toBeNull();
      });
    });
    when('[t2] its dispatcher is over, and its dir gone', () => {
      then('it is that hook for a minute, whatever less it declared', () => {
        const { text, dir } = genHookText({ ago: 40 });
        rmSync(dir, { recursive: true });
        expect(read(text).hook).not.toBeNull();
      });
      then('and for as long as it declared, where that is more', () => {
        const rule = { timeoutSeconds: 120 };
        expect(read(genHookText({ ago: 100, rule }).text).hook).not.toBeNull();
        expect(read(genHookText({ ago: 130, rule }).text).hook).toBeNull();
      });
      then('later than that it is a call', () => {
        const { text, dir } = genHookText({ ago: 70 });
        rmSync(dir, { recursive: true });
        expect(read(text)).toEqual({ hook: null, lack: null });
      });
    });
    when('[t3] its dir was left behind, and its pid is some other one', () => {
      then('it is a call', () => {
        const shell = `${process.pid} 1\n`;
        const { text } = genHookText({ ago: 70, shell });
        expect(read(text)).toEqual({ hook: null, lack: null });
      });
    });
  });

  given('[case2] an rhx inside no hook', () => {
    when('[t0] the name is not set', () => {
      then('it is a call', () => {
        expect(read(undefined)).toEqual({ hook: null, lack: null });
      });
    });
    when('[t1] what the name says can not be read', () => {
      then('it is a call, and says why', () => {
        const { text } = genHookText({ ago: 1, shell: ownShell() });
        const [head, label, ...rest] = text.split('\n');
        const broken = [
          'x',
          `${head}`,
          `${head}\n${label}\nno rule at all`,
          text.replace('PreToolUse\x1f', 'NoSuchEvent\x1f'),
          text.replace(/repo=surfschool/g, 'surfschool'),
          [head, label, ...rest, label, ...rest].join('\n'),
        ];
        for (const one of broken)
          expect(read(one)).toEqual({
            hook: null,
            lack: "RHACHET_MECH_HOOK can't be read",
          });
      });
    });
  });
});
