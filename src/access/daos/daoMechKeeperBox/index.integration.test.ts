import { MalfunctionError } from 'helpful-errors';
import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, getError, given, then, when } from 'test-fns';

import { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';

import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { daoMechKeeperBox } from '.';
import { asMechKeeperBoxPath } from './asMechKeeperBoxPath';

const SKILL = 'skill://repo=.this/role=any/skill=use.testdb';
const BOX = new MechKeeperBox({
  skill: SKILL,
  boot: 'b0',
  node: 42,
  since: asIsoTimeStamp('2026-12-31T14:00:00Z'),
  trigg: 'hook://brain.onStop',
  clone: null,
  readAt: asIsoTimeStamp('2026-12-31T14:05:00.123Z'),
  killed: 3,
  breachAt: null,
  met: { own: 3, role: 2, repo: 1, below: 4 },
  cpuBefore: { milliseconds: 9000 },
});

describe('daoMechKeeperBox', () => {
  given('[case1] a worktree with no box', () => {
    const tree = genTempDir({ slug: 'dao-box' });
    when('[t0] one is written, read, and taken away', () => {
      then('it is the same, whole, and then it is gone', () => {
        expect(daoMechKeeperBox.get({ tree, skill: SKILL })).toEqual(null);
        for (const box of [
          BOX,
          { ...BOX, clone: 'c1', breachAt: BOX.since, trigg: 'odd\t%09\n one' },
          { ...BOX, cpuBefore: null },
        ]) {
          daoMechKeeperBox.set({ tree, box });
          expect(daoMechKeeperBox.get({ tree, skill: SKILL })).toEqual(box);
        }
        const path = asMechKeeperBoxPath({ tree, skill: SKILL });
        expect(path).toEqual(
          join(
            tree,
            '.agent/.cache/repo=rhachet/skill=mech/boxes/.this.any.use.testdb',
          ),
        );
        expect(readFileSync(path, 'utf8').split('\n')).toHaveLength(2);
        expect(statSync(path).mode & 0o777).toEqual(0o600);
        daoMechKeeperBox.del({ tree, skill: SKILL });
        daoMechKeeperBox.del({ tree, skill: SKILL });
        expect(daoMechKeeperBox.get({ tree, skill: SKILL })).toEqual(null);
      });
    });
    when('[t1] a mech that is no skill is asked for', () => {
      then('that is a fault of ours, and is said', async () => {
        const error = await getError(async () =>
          daoMechKeeperBox.get({ tree, skill: 'shell://repo=a/role=b/file=c' }),
        );
        expect(error).toBeInstanceOf(MalfunctionError);
      });
    });
  });

  given('[case2] each line of the list that the gate is judged by too', () => {
    const tree = genTempDir({ slug: 'dao-box-lines' });
    const path = asMechKeeperBoxPath({ tree, skill: SKILL });
    mkdirSync(dirname(path), { recursive: true });
    const cases = readFileSync(
      join(process.cwd(), 'src/.test/assets/mech/keeperBoxLines.tsv'),
      'utf8',
    )
      .split('\n')
      .filter((line) => line.length > 0 && !line.startsWith('#'))
      .flatMap((line) => {
        const [name = '', text = '', wanted = ''] = line.split('\t');
        return [
          {
            name,
            text: text
              .split('<tab>')
              .join('\t')
              .split('<time>')
              .join(BOX.readAt),
            wanted,
          },
        ];
      });
    when('[t0] the list is read', () => {
      then('it has lines to judge by', () => {
        expect(cases.length).toBeGreaterThan(5);
      });
    });
    for (const [index, one] of cases.entries())
      when(`[t${index + 1}] ${one.name}`, () => {
        then(`it reads as ${one.wanted}`, () => {
          writeFileSync(path, `${one.text}\n`);
          const box = daoMechKeeperBox.get({ tree, skill: SKILL });
          expect(
            box ? `${box.boot} ${box.node} ${box.trigg} ${box.killed}` : 'none',
          ).toEqual(one.wanted);
        });
      });
  });
});
