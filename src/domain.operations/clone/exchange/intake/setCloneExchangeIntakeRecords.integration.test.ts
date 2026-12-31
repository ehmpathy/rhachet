import { asIsoTimeStamp } from 'iso-time';
import { genTempDir, given, then, useBeforeAll, when } from 'test-fns';

import { genSampleCloneExchangeIntakeRecord } from '@src/.test/assets/genSampleCloneExchangeIntakeRecord';

import { appendFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getAllCloneExchangeIntakeRecords } from './getAllCloneExchangeIntakeRecords';
import { getAllCloneExchangeIntakeSayTexts } from './getAllCloneExchangeIntakeSayTexts';
import { setCloneExchangeIntakeRecords } from './setCloneExchangeIntakeRecords';
import { setCloneExchangeIntakeSayText } from './setCloneExchangeIntakeSayText';
import { setCloneExchangeIntakeSayTextsUsed } from './setCloneExchangeIntakeSayTextsUsed';

const genRecord = genSampleCloneExchangeIntakeRecord;

describe('the intake records and say ledger', () => {
  given('[case1] records that span two UTC days of turn', () => {
    const scene = useBeforeAll(async () => {
      const intakeDir = join(genTempDir({ slug: 'intake-records' }), '.intake');
      mkdirSync(intakeDir, { recursive: true });
      return { intakeDir };
    });

    when('[t0] the same records are appended twice', () => {
      then('each id lands once, in the day file of its arrival', () => {
        const records = [
          genRecord({ id: 'a1', at: '2026-12-04T23:59:59.000Z', text: 'late' }),
          genRecord({
            id: 'b2',
            at: '2026-12-05T00:00:01.000Z',
            text: 'early',
          }),
        ];
        const arrivedAt = asIsoTimeStamp('2026-12-05T00:00:05.000Z');
        expect(
          setCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
            records,
            arrivedAt,
          }),
        ).toEqual({ appended: 2 });
        expect(
          setCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
            records,
            arrivedAt,
          }),
        ).toEqual({ appended: 0 });
        expect(
          getAllCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
          }).flatMap((record) => [record.text]),
        ).toEqual(['late', 'early']);
        expect(readdirSync(scene.intakeDir)).toEqual(['2026-12-05.jsonl']);
      });
    });

    when('[t0b] a turn typed before midnight arrives after it', () => {
      then(
        'it lands in a file that sorts after the one a cursor passed',
        () => {
          const turn = genRecord({
            id: 'z9',
            at: '2026-12-04T23:59:58.000Z',
            text: 'typed before midnight',
          });
          setCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
            records: [turn],
            arrivedAt: asIsoTimeStamp('2026-12-06T00:00:03.000Z'),
          });
          const records = getAllCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
          });
          expect(records[records.length - 1]!.id).toEqual('z9');
          expect(readdirSync(scene.intakeDir).sort()).toEqual([
            '2026-12-05.jsonl',
            '2026-12-06.jsonl',
          ]);
        },
      );
    });

    when('[t1] a killed writer left a torn line in a day file', () => {
      then('the torn line is skipped, and the records around it read', () => {
        appendFileSync(
          join(scene.intakeDir, '2026-12-06.jsonl'),
          '{"id":"c3","at":',
        );
        setCloneExchangeIntakeRecords({
          intakeDir: scene.intakeDir,
          records: [
            genRecord({
              id: 'c3',
              at: '2026-12-05T01:00:00.000Z',
              text: 'after the tear',
            }),
          ],
          arrivedAt: asIsoTimeStamp('2026-12-06T01:00:00.000Z'),
        });
        expect(
          getAllCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
          }).flatMap((record) => [record.text]),
        ).toEqual(['late', 'early', 'typed before midnight', 'after the tear']);
      });
    });

    when('[t2] the clock steps back across midnight', () => {
      then(
        'the record lands in the newest day file, never an older one',
        () => {
          setCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
            records: [
              genRecord({
                id: 'f6',
                at: '2026-12-05T12:00:00.000Z',
                text: 'after a clock step back',
              }),
            ],
            arrivedAt: asIsoTimeStamp('2026-12-05T12:00:00.000Z'),
          });
          const records = getAllCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
          });
          expect(records[records.length - 1]!.id).toEqual('f6');
          expect(readdirSync(scene.intakeDir).sort()).toEqual([
            '2026-12-05.jsonl',
            '2026-12-06.jsonl',
          ]);
        },
      );
    });
  });

  given(
    '[case1b] a record appended, then retried after a crash on a later UTC day',
    () => {
      const scene = useBeforeAll(async () => {
        const intakeDir = join(genTempDir({ slug: 'intake-retry' }), '.intake');
        mkdirSync(intakeDir, { recursive: true });
        return { intakeDir };
      });

      when('[t0] the same id lands in two day files', () => {
        then('the intake reads it once, in its first place', () => {
          const turn = genRecord({
            id: 'd4',
            at: '2026-12-05T23:59:00.000Z',
            text: 'a turn read twice',
          });
          const next = genRecord({
            id: 'e5',
            at: '2026-12-05T23:59:30.000Z',
            text: 'the turn after it',
          });
          setCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
            records: [turn],
            arrivedAt: asIsoTimeStamp('2026-12-05T23:59:40.000Z'),
          });
          setCloneExchangeIntakeRecords({
            intakeDir: scene.intakeDir,
            records: [turn, next],
            arrivedAt: asIsoTimeStamp('2026-12-06T00:00:10.000Z'),
          });
          expect(readdirSync(scene.intakeDir).sort()).toEqual([
            '2026-12-05.jsonl',
            '2026-12-06.jsonl',
          ]);
          expect(
            getAllCloneExchangeIntakeRecords({
              intakeDir: scene.intakeDir,
            }).flatMap((record) => [record.id]),
          ).toEqual(['d4', 'e5']);
        });
      });
    },
  );

  given('[case2] a say ledger of more than 200 texts', () => {
    const scene = useBeforeAll(async () => {
      const intakeDir = join(genTempDir({ slug: 'intake-ledger' }), '.intake');
      mkdirSync(intakeDir, { recursive: true });
      return { intakeDir };
    });

    when('[t0] 250 texts are appended to the ledger', () => {
      then('only the newest 200 are in view', () => {
        Array.from({ length: 250 }, (_, index) => `say ${index}`).forEach(
          (text) =>
            setCloneExchangeIntakeSayText({ intakeDir: scene.intakeDir, text }),
        );
        const texts = getAllCloneExchangeIntakeSayTexts({
          intakeDir: scene.intakeDir,
        });
        expect(texts).toHaveLength(200);
        expect(texts[0]).toEqual('say 50');
        expect(texts[199]).toEqual('say 249');
      });
    });

    when('[t1] a text is marked used, and a say lands after', () => {
      then('the used text leaves the view, and the later say stays', () => {
        setCloneExchangeIntakeSayTextsUsed({
          intakeDir: scene.intakeDir,
          texts: ['say 249'],
        });
        setCloneExchangeIntakeSayText({
          intakeDir: scene.intakeDir,
          text: 'say 250',
        });
        const texts = getAllCloneExchangeIntakeSayTexts({
          intakeDir: scene.intakeDir,
        });
        expect(texts).not.toContain('say 249');
        expect(texts[texts.length - 1]).toEqual('say 250');
      });
    });
  });
});
