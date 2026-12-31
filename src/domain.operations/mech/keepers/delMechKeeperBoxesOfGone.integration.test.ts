import { genTempDir, given, then, when } from 'test-fns';

import { genSampleMechKeeperBox } from '@src/.test/infra/genSampleMechKeeperBox';
import type { MechKeeperEngineKept } from '@src/domain.objects/mech/MechKeeperEngine';
import { asMechCachePath } from '@src/domain.operations/mech/budget/asMechCachePath';
import { setMechBudgetsFile } from '@src/domain.operations/mech/budget/setMechBudgetsFile';
import { genMechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { isSystemdUnitMasked } from '@src/infra/systemd/isSystemdUnitMasked';

import {
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { delMechKeeperBoxesOfGone } from './delMechKeeperBoxesOfGone';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(120_000);

type Sample = ReturnType<typeof genSampleMechKeeperBox>;

const genSample = (slug: string): Sample =>
  genSampleMechKeeperBox({ slug, budget: { ram: 'MiB 64', depth: 'TASK 16' } });

/** a server of that keeper, up in its box */
const setUp = async (sample: Sample): Promise<void> => {
  await sample.make();
  sample.note('call');
  await sample.start('kept', 'sleep 300');
};

/** what an init does, in that worktree or in another; and what became of the sample's own box */
const sweep = async (
  sample: Sample,
  input: {
    from: 'its-own' | 'elsewhere';
    among: 'trees' | 'trees-and-roles';
    path?: string;
    answer: 'none' | 'kept' | 'mute';
  },
) => {
  const { box, context } = sample.get();
  const tree =
    input.from === 'its-own'
      ? context.tree
      : genMechTreeDir({ gitroot: genTempDir({ slug: 'gone-elsewhere' }) });
  if (!tree) throw new Error('this box has a runtime dir');
  const kept: MechKeeperEngineKept = {
    box: { slice: box.slice, node: box.node },
    noun: 'container',
    name: 'testdb-postgres',
    cure: 'docker rm -f testdb-postgres',
  };
  const { gone, left, spared } = await delMechKeeperBoxesOfGone(
    { among: input.among },
    {
      tree,
      root: context.root,
      path: input.path ?? context.path,
      engines: [
        {
          getAllKeptOfBoxes: async ({ boxes }) =>
            input.answer === 'mute'
              ? null
              : boxes.some((one) => one.slice === box.slice) &&
                  input.answer === 'kept'
                ? [kept]
                : [],
        },
      ],
    },
  );
  return {
    gone: gone.filter((one) => one.slice === box.slice),
    left: left.filter((one) => one.slice === box.slice),
    spared: spared.filter((one) => one.slice === box.slice),
  };
};
const isUp = (sample: Sample): boolean =>
  isCgroupPopulated({ node: sample.nodeOf() });
const getFiles = (sample: Sample) => {
  const { box, context } = sample.get();
  return {
    masked: isSystemdUnitMasked({ unit: box.slice }),
    dropin: sample.systemd
      .getAllDropins(context.tree.tree8)
      .includes(`${box.slice}.d`),
  };
};

describe('delMechKeeperBoxesOfGone', () => {
  given('[case1] a keeper that is up, and is here yet', () => {
    const sample = genSample('gone-here');
    beforeAll(async () => {
      await sample.setup();
      await setUp(sample);
    });
    afterAll(() => sample.teardown());

    when('[t0] an init comes, here or in another worktree', () => {
      then('it is let be', async () => {
        for (const from of ['its-own', 'elsewhere'] as const)
          expect(
            await sweep(sample, {
              from,
              among: 'trees-and-roles',
              answer: 'none',
            }),
          ).toEqual({ gone: [], left: [], spared: [] });
        expect(isUp(sample)).toEqual(true);
      });
    });
    when('[t1] its flat file is not there, so no one knows', () => {
      then('it is let be', async () => {
        const path = asMechCachePath({
          gitroot: sample.repo.gitroot,
          of: 'budgets',
        });
        renameSync(path, `${path}.aside`);
        expect(
          await sweep(sample, {
            from: 'its-own',
            among: 'trees-and-roles',
            answer: 'none',
          }),
        ).toEqual({ gone: [], left: [], spared: [] });
        renameSync(`${path}.aside`, path);
        expect(isUp(sample)).toEqual(true);
      });
    });
    when('[t2] its role says no more that it is a keeper', () => {
      then('amid a rebase it is let be, and after that it goes', async () => {
        sample.repo.put('own', ['skills: { use.testdb: {} }']);
        await setMechBudgetsFile({}, sample.repo.context);
        expect(
          await sweep(sample, {
            from: 'its-own',
            among: 'trees',
            answer: 'none',
          }),
        ).toMatchObject({
          ...{ gone: [], left: [] },
          spared: [{ tree: sample.repo.gitroot }],
        });
        expect(isUp(sample)).toEqual(true);

        const done = await sweep(sample, {
          from: 'its-own',
          among: 'trees-and-roles',
          answer: 'none',
        });
        expect(done).toMatchObject({
          gone: [{ tree: sample.repo.gitroot }],
          left: [],
        });
        expect(existsSync(sample.nodeOf())).toEqual(false);
        expect(getFiles(sample)).toEqual({ masked: false, dropin: false });
      });
    });
  });

  given(
    '[case2] a worktree that is gone, whose engine would start it again',
    () => {
      const sample = genSample('gone-tree');
      beforeAll(async () => {
        await sample.setup();
        await setUp(sample);
        rmSync(sample.repo.gitroot, { recursive: true });
      });
      afterAll(() => sample.teardown());
      const from = { from: 'elsewhere', among: 'trees' } as const;

      when('[t0] systemd says no to all', () => {
        then('what is up ends all the same, and that is told', async () => {
          const dir = genTempDir({ slug: 'gone-systemctl' });
          mkdirSync(dir, { recursive: true });
          writeFileSync(join(dir, 'systemctl'), '#!/bin/sh\nexit 1\n', {
            mode: 0o755,
          });
          const { gone, left } = await sweep(sample, {
            ...from,
            path: `${dir}:${process.env.PATH}`,
            answer: 'none',
          });
          expect(gone).toEqual([]);
          expect(left).toMatchObject([{ why: 'fault' }]);
          expect(left[0]?.faults.join('\n')).toContain('mask');
          expect(isUp(sample)).toEqual(false);
          expect(getFiles(sample)).toEqual({ masked: false, dropin: true });
        });
      });
      when('[t1] the engine gives no answer, and then says it has it', () => {
        then('its mask and its caps stay, and its cure is told', async () => {
          expect(
            (await sweep(sample, { ...from, answer: 'mute' })).left,
          ).toMatchObject([{ why: 'mute', kept: [] }]);
          expect(getFiles(sample)).toEqual({ masked: true, dropin: true });
          expect(
            (await sweep(sample, { ...from, answer: 'kept' })).left,
          ).toMatchObject([
            { why: 'kept', kept: [{ cure: 'docker rm -f testdb-postgres' }] },
          ]);
          expect(getFiles(sample)).toEqual({ masked: true, dropin: true });
        });
      });
      when('[t2] that is done, and one more init comes', () => {
        then('no file of it is left', async () => {
          const { gone, left } = await sweep(sample, {
            ...from,
            answer: 'none',
          });
          expect(gone).toHaveLength(1);
          expect(left).toEqual([]);
          expect(getFiles(sample)).toEqual({ masked: false, dropin: false });
        });
      });
    },
  );
});
