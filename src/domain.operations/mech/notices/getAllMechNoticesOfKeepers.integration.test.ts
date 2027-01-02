import { MalfunctionError } from 'helpful-errors';
import { now } from 'iso-time';
import { given, then, when } from 'test-fns';

import {
  genSampleMechKeeperBox,
  TESTDB,
} from '@src/.test/infra/genSampleMechKeeperBox';
import type { MechNoticeFact } from '@src/domain.objects/mech/MechNoticeFact';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { setMechBudgetsFile } from '@src/domain.operations/mech/budget/setMechBudgetsFile';
import { setCgroupEnded } from '@src/infra/cgroup/setCgroupEnded';
import type { GitOperationMidway } from '@src/infra/git/getOneGitOperationMidway';
import { asTreeNodeLines } from '@src/utils/asTreeNodeLines';

import { getAllMechNoticesOfKeepers } from './getAllMechNoticesOfKeepers';

// systemd reads all of this person's units at each reload, a second or more where there are many
jest.setTimeout(120_000);

describe('getAllMechNoticesOfKeepers', () => {
  const sample = genSampleMechKeeperBox({
    slug: 'notices-keepers',
    budget: { ram: 'MiB 64', depth: 'TASK 16' },
  });
  beforeAll(() => sample.setup());
  afterAll(() => sample.teardown());

  /** what one look tells, by the manifests as they are now */
  const find = async (
    git: GitOperationMidway | null = null,
  ): Promise<MechNoticeFact[]> => {
    const { tree, tree8, dir } = sample.get().context.tree;
    return getAllMechNoticesOfKeepers({
      mechs: await getAllMechsOfRepo({}, sample.repo.context),
      places: { tree: { tree, tree8 }, runtime: dir },
      view: { git },
      now: now(),
    });
  };
  const asText = ({ said }: MechNoticeFact): string =>
    said.kind === 'node'
      ? asTreeNodeLines({ nodes: [said.node], indent: '' }).join('\n')
      : said.text;

  given('[case1] a keeper that a role here has', () => {
    when('[t0] naught of it is up', () => {
      then('no word is said', async () => {
        expect(await find()).toEqual([]);
      });
    });
    when('[t1] it is up', () => {
      then('the person is told, with what ends it', async () => {
        await sample.make();
        sample.note('call');
        await sample.start('kept', 'sleep 300');
        const [fact, ...others] = await find();
        if (!fact)
          throw new MalfunctionError('no one is told of it, and it is up', {
            about: TESTDB,
          });
        expect(others).toEqual([]);
        expect(fact).toMatchObject({
          about: TESTDB,
          to: 'person',
          whose: { kind: 'roles', roles: [{ repo: '.this', role: 'any' }] },
        });
        expect(asText(fact)).toContain(
          'reason = tests in later turns share one postgres',
        );
        expect(asText(fact)).toContain('keepers del --skill use.testdb');
        expect(
          asText(fact)
            .split(sample.get().box.slice)
            .join('<slice>')
            .replace(/up [\d.]+m?s/g, 'up <span>')
            .replace(
              /against its limits = .*/,
              'against its limits = <figures>',
            ),
        ).toMatchSnapshot();
      });
    });
  });

  given('[case2] its role says no more that it is a keeper', () => {
    beforeAll(() => sample.repo.put('own', ['skills: { use.testdb: {} }']));

    when('[t0] the flat file has it yet, and once it has it no more', () => {
      then('its box is told, with an init as what ends it', async () => {
        const { slice } = sample.get().box;
        for (const compile of ['not yet', 'done'] as const) {
          if (compile === 'done')
            await setMechBudgetsFile({}, sample.repo.context);
          const [fact, ...others] = await find();
          if (!fact)
            throw new MalfunctionError('no one is told of its box', {
              ...{ slice, compile },
            });
          expect(others).toEqual([]);
          expect(fact).toMatchObject({
            about: slice,
            to: 'person',
            whose: { kind: 'everyone' },
          });
          expect(asText(fact).split(slice).join('<slice>')).toMatchSnapshot();
        }
      });
    });
    when('[t1] git is midway through a rebase', () => {
      then('no word is said, since it may be back', async () => {
        expect(await find('rebase')).toEqual([]);
      });
    });
    when('[t2] all in it has ended', () => {
      then('no word is said', async () => {
        setCgroupEnded({ node: sample.nodeOf() });
        expect(await find()).toEqual([]);
      });
    });
  });
});
