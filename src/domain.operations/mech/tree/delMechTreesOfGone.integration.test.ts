import { MalfunctionError } from 'helpful-errors';
import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechGate } from '@src/.test/infra/genSampleMechGate';
import { genSampleSystemdUser } from '@src/.test/infra/genSampleSystemdUser';
import { getUntilSo } from '@src/.test/infra/getUntilSo';
import { genMechSlice } from '@src/domain.operations/mech/sum/genMechSlice';
import { asMechTreeHash } from '@src/domain.operations/mech/tree/asMechTreeHash';

import {
  existsSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { delMechTreesOfGone } from './delMechTreesOfGone';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(90_000);

type Sample = Awaited<ReturnType<typeof genSampleMechGate>>;

describe('delMechTreesOfGone', () => {
  const systemd = genSampleSystemdUser({ slug: 'gone' });
  const samples: Sample[] = [];
  const trees8: string[] = [];
  const context = { path: systemd.path };
  const tree8Of = (sample: Sample): string => basename(sample.runtimeOfTree);

  /** a repo whose one skill ran by the real gate, in a runtime dir of its own */
  const genSample = async (slug: string): Promise<Sample> => {
    const sample = await genSampleMechGate({ slug, files: {} });
    samples.push(sample);
    return sample;
  };

  /** where this process, as an init would, looks for what they left */
  const setRuntimeOf = (sample: Sample): void => {
    process.env['XDG_RUNTIME_DIR'] = dirname(dirname(sample.runtimeOfTree));
  };
  const delTree = (sample: Sample): void =>
    rmSync(sample.repo.gitroot, { recursive: true });

  /** what became of one worktree. a peer's own leftovers may be in there too, and are no concern here */
  const sweepFor = async (
    tree8: string,
    options?: Parameters<typeof delMechTreesOfGone>[2],
  ): Promise<string> => {
    const { gone, left } = await delMechTreesOfGone({}, context, options);
    if (gone.some((one) => one.tree8 === tree8)) return 'gone';
    return left.find((one) => one.tree8 === tree8)?.why ?? 'untold';
  };

  afterAll(() => {
    for (const sample of samples) sample.teardown();
    systemd.teardown(trees8);
  });

  given('[case1] a dozen worktrees on one box, all but one deleted', () => {
    when('[t0] an init elsewhere', () => {
      then(
        'no dir, no node, and no drop-in of theirs is left, and the one stays whole',
        async () => {
          systemd.setRuntime();
          const env = { XDG_RUNTIME_DIR: systemd.runtime };
          const plain = await Promise.all(
            Array.from({ length: 9 }, () => genSample('gone-c1')),
          );
          for (const sample of plain)
            expect((await sample.invoke({ does: 'exit 0', env })).exit).toEqual(
              0,
            );

          // three with a keeper, so their sums are on slices
          const sliced = Array.from({ length: 3 }, () => {
            const gitroot = realpathSync(
              genTempDir({ slug: 'gone-c1-sliced' }),
            );
            const tree8 = asMechTreeHash({ path: gitroot });
            trees8.push(tree8);
            return { gitroot, tree8 };
          });
          const nodes: string[] = [];
          for (const { gitroot, tree8 } of sliced) {
            const { node } = await genMechSlice(
              {
                gitroot,
                slice: `rhachet-${tree8}-0a1b2c3d.slice`,
                words: 'a sum of the test',
                limits: { 'iron.ram.size': 'MiB 64' },
              },
              context,
            );
            mkdirSync(join(node, 'run', 'own'), { recursive: true });
            nodes.push(node);
          }

          const [kept, ...others] = plain;
          if (!kept)
            throw new MalfunctionError('no sample was made', {
              made: plain.length,
            });
          for (const sample of others) delTree(sample);
          for (const { gitroot } of sliced)
            rmSync(gitroot, { recursive: true });
          systemd.takeCalls();

          const { gone, left, unread } = await delMechTreesOfGone({}, context);
          const all = [
            ...Array.from(others, tree8Of),
            ...Array.from(sliced, (one) => one.tree8),
          ];
          const goneOfOurs = gone
            .flatMap((one) => [one.tree8])
            .filter((tree8) => all.includes(tree8));
          expect(goneOfOurs.sort()).toEqual(all.sort());
          expect(left.filter((one) => all.includes(one.tree8))).toEqual([]);
          expect(unread).toEqual(null);
          expect(readdirSync(join(systemd.runtime, 'rhachet'))).toEqual([
            tree8Of(kept),
          ]);
          for (const node of [
            ...Array.from(others, (one) => one.nodes),
            ...nodes,
            ...Array.from(nodes, (one) => dirname(one)),
          ])
            expect([node, existsSync(node)]).toEqual([node, false]);
          expect(existsSync(kept.nodes)).toEqual(true);
          for (const { tree8 } of sliced)
            expect(systemd.getAllDropins(tree8)).toEqual([]);
          expect(
            systemd.takeCalls().filter((call) => call === 'daemon-reload'),
          ).toHaveLength(1);
        },
      );
    });
  });

  given('[case2] one whose runtime dir a reboot took', () => {
    when('[t0] it is deleted, and an init comes', () => {
      then('its drop-in is found, and goes', async () => {
        systemd.setRuntime();
        const gitroot = realpathSync(genTempDir({ slug: 'gone-c2' }));
        const tree8 = asMechTreeHash({ path: gitroot });
        trees8.push(tree8);
        const slice = `rhachet-${tree8}-0a1b2c3d.slice`;
        await genMechSlice(
          { gitroot, slice, words: 'a sum of the test', limits: {} },
          context,
        );
        rmSync(join(systemd.runtime, 'rhachet', tree8), { recursive: true });
        expect(await sweepFor(tree8)).toEqual('untold');
        expect(systemd.getAllDropins(tree8)).toEqual([`${slice}.d`]);
        rmSync(gitroot, { recursive: true });
        expect(await sweepFor(tree8)).toEqual('gone');
        expect(systemd.getAllDropins(tree8)).toEqual([]);
      });
    });
  });

  given('[case3] one that is gone with an invocation alive yet', () => {
    when('[t0] an init comes, and one more once that is over', () => {
      then('it is left whole, then taken away', async () => {
        const sample = await genSample('gone-c3');
        setRuntimeOf(sample);
        const run = sample.start({ does: 'read -r _ < <(sleep 60)' });
        await getUntilSo(() => sample.getAllPids().length > 0);
        delTree(sample);
        const files = sample.getAllFiles();
        expect(files).toHaveLength(1);
        expect(await sweepFor(tree8Of(sample))).toEqual('invocation');
        expect(sample.getAllFiles()).toEqual(files);
        for (const pid of sample.getAllPids()) process.kill(pid, 'SIGKILL');
        await run.said;
        expect(await sweepFor(tree8Of(sample))).toEqual('gone');
        expect(existsSync(sample.runtimeOfTree)).toEqual(false);
        expect(existsSync(sample.nodes)).toEqual(false);
      });
    });
  });

  given('[case4] one that is gone with a daemon that no budget reached', () => {
    when('[t0] an init comes, and one more once that is over', () => {
      then('it is left whole, then taken away', async () => {
        const sample = await genSample('gone-c4');
        setRuntimeOf(sample);
        await sample.invoke({
          does: 'setsid sleep 60 > /dev/null 2>&1 < /dev/null & exit 0',
        });
        expect(sample.getAllPids().length).toBeGreaterThan(0);
        delTree(sample);
        expect(await sweepFor(tree8Of(sample))).toEqual('process');
        expect(existsSync(join(sample.runtimeOfTree, 'tree'))).toEqual(true);
        for (const pid of sample.getAllPids()) process.kill(pid, 'SIGKILL');
        await getUntilSo(() => sample.getAllPids().length === 0);
        expect(await sweepFor(tree8Of(sample))).toEqual('gone');
        expect(existsSync(sample.nodes)).toEqual(false);
      });
    });
  });

  given('[case5] a worktree made again at its path as an init goes', () => {
    for (const [index, at] of (['found', 'aside'] as const).entries())
      when(`[t${index}] with an invocation in it, at the step '${at}'`, () => {
        then('that one keeps its file, and its record', async () => {
          const sample = await genSample(`gone-c5-${at}`);
          setRuntimeOf(sample);
          await sample.invoke({ does: 'exit 0' });
          const before = sample.getAllRecords().length;
          const elsewhere = `${sample.repo.gitroot}.elsewhere`;
          renameSync(sample.repo.gitroot, elsewhere);
          const go = join(genTempDir({ slug: 'gone-c5-go' }), 'go');
          const runs: ReturnType<Sample['start']>[] = [];
          const outcome = await sweepFor(tree8Of(sample), {
            atStep: async (step) => {
              if (step !== at) return;
              renameSync(elsewhere, sample.repo.gitroot);
              runs.push(
                sample.start({
                  does: `until [ -e '${go}' ]; do sleep 0.02; done; echo in`,
                }),
              );
              await getUntilSo(() => sample.getAllPids().length > 0);
            },
          });
          expect(outcome).toEqual('untold');
          expect(sample.getAllFiles()).toHaveLength(1);
          expect(readdirSync(dirname(sample.runtimeOfTree))).toEqual([
            tree8Of(sample),
          ]);
          mkdirSync(go);
          expect(await runs[0]?.said).toMatchObject({
            exit: 0,
            stdout: 'in\n',
            verdicts: ['began', 'ended'],
          });
          expect(sample.getAllFiles()).toEqual([]);
          expect(sample.getAllRecords()).toHaveLength(before + 1);
        });
      });
  });

  given('[case6] two inits at once', () => {
    when('[t0] both find the same one', () => {
      then('it is gone, and neither has a fault', async () => {
        const sample = await genSample('gone-c6');
        setRuntimeOf(sample);
        await sample.invoke({ does: 'exit 0' });
        delTree(sample);
        const both = await Promise.all([
          sweepFor(tree8Of(sample), { atStep: async () => {} }),
          sweepFor(tree8Of(sample), { atStep: async () => {} }),
        ]);
        expect(both).toEqual(['gone', 'gone']);
        expect(readdirSync(dirname(sample.runtimeOfTree))).toEqual([]);
      });
    });
  });

  given('[case7] an init that was cut short once it had set one aside', () => {
    const cut = {
      atStep: async (step: string): Promise<void> => {
        if (step === 'aside') throw new MalfunctionError('cut short', { step });
      },
    };

    when('[t0] the next one comes', () => {
      then('it takes away what was set aside', async () => {
        const sample = await genSample('gone-c7');
        setRuntimeOf(sample);
        await sample.invoke({ does: 'exit 0' });
        delTree(sample);
        expect(await sweepFor(tree8Of(sample), cut)).toEqual('fault');
        expect(existsSync(sample.runtimeOfTree)).toEqual(false);
        expect(await sweepFor(tree8Of(sample))).toEqual('gone');
        expect(readdirSync(dirname(sample.runtimeOfTree))).toEqual([]);
        expect(existsSync(sample.nodes)).toEqual(false);
      });
    });

    when('[t1] that worktree is there again, with a dir anew', () => {
      then('the old one goes, and the new one stays', async () => {
        const sample = await genSample('gone-c7t1');
        setRuntimeOf(sample);
        await sample.invoke({ does: 'exit 0' });
        const elsewhere = `${sample.repo.gitroot}.elsewhere`;
        renameSync(sample.repo.gitroot, elsewhere);
        expect(await sweepFor(tree8Of(sample), cut)).toEqual('fault');
        renameSync(elsewhere, sample.repo.gitroot);
        await sample.invoke({ does: 'exit 0' });
        expect(await sweepFor(tree8Of(sample))).toEqual('untold');
        expect(readdirSync(dirname(sample.runtimeOfTree))).toEqual([
          tree8Of(sample),
        ]);
      });
    });
  });

  given('[case8] one that is gone, whose keeper has a box yet', () => {
    when('[t0] an init comes', () => {
      then('all of it waits till that box is gone', async () => {
        const sample = await genSample('gone-c8');
        setRuntimeOf(sample);
        await sample.invoke({ does: 'exit 0' });
        const tree8 = tree8Of(sample);
        trees8.push(tree8);
        const slice = `rhachet-${tree8}-0a1b2c3d-4e5f6071.slice`;
        systemd.putDropin(slice, `[X-Rhachet]\nTree=${sample.repo.gitroot}\n`);
        delTree(sample);
        expect(await sweepFor(tree8)).toEqual('box');
        expect(systemd.getAllDropins(tree8)).toEqual([`${slice}.d`]);
        expect(existsSync(sample.runtimeOfTree)).toEqual(true);
      });
    });
  });

  given("[case9] a dir that doesn't say whose it is", () => {
    when('[t0] an init comes', () => {
      then('it is let be', async () => {
        const runtime = genTempDir({ slug: 'gone-c9-run' });
        process.env['XDG_RUNTIME_DIR'] = runtime;
        const dir = join(runtime, 'rhachet', '0a1b2c3d');
        mkdirSync(dir, { recursive: true });
        expect(await sweepFor('0a1b2c3d')).toEqual('untold');
        expect(existsSync(dir)).toEqual(true);
      });
    });
  });
});
