import { given, then, when } from 'test-fns';

import { genSampleCloneTranscriptLine } from '@src/.test/assets/genSampleCloneTranscriptLine';

import { getAllCloneExchangeIntakeRecordsOfTranscriptChunk } from './getAllCloneExchangeIntakeRecordsOfTranscriptChunk';

const human = (text: string) =>
  genSampleCloneTranscriptLine({ kind: 'human', text });
const assistant = genSampleCloneTranscriptLine({ kind: 'assistant' });
const toolResult = genSampleCloneTranscriptLine({ kind: 'tool-result' });

describe('getAllCloneExchangeIntakeRecordsOfTranscriptChunk', () => {
  given('a chunk of whole lines', () => {
    const lines = [human('first'), assistant, toolResult, human('second')];
    const chunk = Buffer.from(`${lines.join('\n')}\n`);

    when('it is read from byte 0', () => {
      const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
        chunk,
        byteStart: 0,
        transcript: 't1',
        isBounded: false,
        isSkip: false,
      });

      then('only the human turns are kept, in order', () => {
        expect(result.records.flatMap((record) => [record.text])).toEqual([
          'first',
          'second',
        ]);
      });

      then('the next read starts past the last whole line', () => {
        expect(result.byteEnd).toEqual(chunk.length);
        expect(result.isSkip).toEqual(false);
      });

      then('each record names the byte its line starts at', () => {
        const [first, second] = result.records;
        expect(first!.byte).toEqual(0);
        expect(second!.byte).toEqual(
          Buffer.byteLength(`${lines.slice(0, 3).join('\n')}\n`),
        );
      });
    });

    when('it is read from a later byte', () => {
      const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
        chunk,
        byteStart: 1000,
        transcript: 't1',
        isBounded: false,
        isSkip: false,
      });

      then('the byte of the first record is offset by the start', () => {
        expect(result.records[0]!.byte).toEqual(1000);
      });
    });
  });

  given('a chunk that ends mid-line', () => {
    const whole = `${human('whole')}\n`;
    const chunk = Buffer.from(whole + human('half').slice(0, 20));

    when('it is read', () => {
      const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
        chunk,
        byteStart: 0,
        transcript: 't1',
        isBounded: false,
        isSkip: false,
      });

      then('the whole line is kept and the half line waits', () => {
        expect(result.records.flatMap((record) => [record.text])).toEqual([
          'whole',
        ]);
        expect(result.byteEnd).toEqual(Buffer.byteLength(whole));
      });
    });
  });

  given('a bounded chunk that is one line, longer than the bound', () => {
    when('it is read', () => {
      const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
        chunk: Buffer.from('x'.repeat(100)),
        byteStart: 0,
        transcript: 't1',
        isBounded: true,
        isSkip: false,
      });

      then(
        'naught is kept, and the offset moves past the chunk in skip mode',
        () => {
          expect(result.records).toEqual([]);
          expect(result.byteEnd).toEqual(100);
          expect(result.isSkip).toEqual(true);
        },
      );
    });

    when(
      'the next chunk is read in skip mode, and it ends the long line',
      () => {
        const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
          chunk: Buffer.from(`tail of the long line\n${human('after')}\n`),
          byteStart: 100,
          transcript: 't1',
          isBounded: false,
          isSkip: true,
        });

        then('the tail is dropped and the next human turn is kept', () => {
          expect(result.records.flatMap((record) => [record.text])).toEqual([
            'after',
          ]);
          expect(result.isSkip).toEqual(false);
        });
      },
    );

    when(
      'the next chunk is read in skip mode, and no newline ends the line',
      () => {
        const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
          chunk: Buffer.from('y'.repeat(50)),
          byteStart: 100,
          transcript: 't1',
          isBounded: true,
          isSkip: true,
        });

        then('the offset moves on, still in skip mode', () => {
          expect(result.records).toEqual([]);
          expect(result.byteEnd).toEqual(150);
          expect(result.isSkip).toEqual(true);
        });
      },
    );
  });

  given('an empty chunk', () => {
    when('it is read', () => {
      const result = getAllCloneExchangeIntakeRecordsOfTranscriptChunk({
        chunk: Buffer.alloc(0),
        byteStart: 7,
        transcript: 't1',
        isBounded: true,
        isSkip: false,
      });

      then('naught is kept and the offset stays', () => {
        expect(result.records).toEqual([]);
        expect(result.byteEnd).toEqual(7);
        expect(result.isSkip).toEqual(false);
      });
    });
  });
});
