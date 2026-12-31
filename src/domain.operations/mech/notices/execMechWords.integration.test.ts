import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, when } from 'test-fns';

import { useSampleMechTrees } from '@src/.test/infra/useSampleMechTrees';
import { daoMechLedger } from '@src/access/daos/daoMechLedger';

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execMechWords } from './execMechWords';

const NOW = asIsoTimeStamp('2026-12-29T14:30:00.000Z');
const PERSON = 'a keeper is up\n';

describe('execMechWords', () => {
  const sample = useSampleMechTrees({ slug: 'words' });

  /** one stop: a file per sort of word, the call, and what was told. a word that is null has a path, and no file */
  const tell = async (input: {
    words: Partial<
      Record<'refused' | 'crashed' | 'person' | 'json', string | null>
    >;
    runtime: 'its-own' | 'none';
  }) => {
    const { dir: runtime, ...tree } = sample.genTree('stop');
    const files = genTempDir({ slug: 'words-files' });
    const put = (name: keyof typeof input.words): string | null => {
      const text = input.words[name];
      if (text === undefined) return null;
      const path = join(files, name);
      if (text !== null) writeFileSync(path, text);
      return path;
    };
    const said: string[] = [];
    await execMechWords(
      {
        refused: put('refused'),
        crashed: put('crashed'),
        jsons: [put('json')].flatMap((path) => (path === null ? [] : [path])),
        person: put('person'),
      },
      {
        places: { tree, runtime: input.runtime === 'none' ? null : runtime },
        tell: (one) => said.push(one),
        getNow: () => NOW,
      },
    );
    return { said, tree };
  };

  given('[case1] a stop with words of each sort', () => {
    when('[t0] they are joined', () => {
      then('one json is told, with each of them in it', async () => {
        const { said } = await tell({
          runtime: 'its-own',
          words: {
            refused: 'a budget broke\n',
            crashed: 'one hook crashed\n',
            person: PERSON,
            json: '{"systemMessage":"a peer says hello"}',
          },
        });
        expect(said).toHaveLength(1);
        const told: unknown = JSON.parse(said[0] ?? '');
        expect(told).toMatchObject({ decision: 'block' });
        expect(told).toMatchSnapshot();
      });
      then('what it cost is on the ledger, as words', async () => {
        const { tree } = await tell({
          ...{ runtime: 'its-own', words: { person: PERSON } },
        });
        const tasks: string[] = [];
        await daoMechLedger.get.all(
          {
            since: asIsoTimeStamp('2026-12-29T00:00:00.000Z'),
            until: asIsoTimeStamp('2026-12-29T23:00:00.000Z'),
            scope: { kind: 'tree', ...tree },
          },
          (record) => {
            if (record.kind === 'upkeep') tasks.push(record.task);
          },
        );
        expect(tasks).toEqual(['words']);
      });
    });
  });

  given('[case2] a stop where only the person is told', () => {
    when('[t0] they are joined', () => {
      then('no stop is refused', async () => {
        const { said } = await tell({
          ...{ runtime: 'its-own', words: { person: PERSON } },
        });
        expect(said.join('')).toContain('a keeper is up');
        expect(JSON.parse(said[0] ?? '')).not.toHaveProperty('decision');
      });
    });
  });

  given('[case3] a box that lacks what we ask of it', () => {
    when('[t0] files of the words are not there', () => {
      then('the other words are told all the same', async () => {
        const { said } = await tell({
          runtime: 'its-own',
          words: { refused: null, json: null, person: PERSON },
        });
        expect(said.join('')).toContain('a keeper is up');
      });
    });
    when('[t1] no ledger can be written, and there is no runtime dir', () => {
      then('the words are out, and no error is', async () => {
        rmSync(sample.ledger, { recursive: true, force: true });
        mkdirSync(dirname(sample.ledger), { recursive: true });
        writeFileSync(sample.ledger, '');
        const { said } = await tell({
          ...{ runtime: 'none', words: { person: PERSON } },
        });
        expect(said.join('')).toContain('a keeper is up');
      });
    });
  });
});
