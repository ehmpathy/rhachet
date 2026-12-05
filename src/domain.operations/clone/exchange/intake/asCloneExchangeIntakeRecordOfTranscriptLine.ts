import { asIsoTimeStamp, isIsoTimeStamp } from 'iso-time';

import { CloneExchangeIntakeRecord } from '@src/domain.objects/CloneExchangeIntakeRecord';

import { getOneCloneExchangeIntakeRecordId } from './getOneCloneExchangeIntakeRecordId';

/**
 * .what = the human turn one transcript line records, or null when the line is no human turn
 * .why = the intake keeps only the words a human typed; every other line a brain-cli writes
 *   (its own replies, tool results, hook context, reminders, local command output) stays out
 *
 * .note = a human turn is a `type: "user"` record that is not `isMeta` (a record claude writes
 *   itself: hook context, mode and permission notes) and not a compact summary
 * .note = a user record that carries a `tool_result` block is a tool's reply, never a human's
 * .note = reminder blocks are cut from the text; what remains must still be words
 * .note = a partial or foreign line (the brain-cli mid-write, or a timestamp that is no iso stamp) yields
 *   null, never a fault: the next capture reads a partial line whole from the same offset
 */
export const asCloneExchangeIntakeRecordOfTranscriptLine = (input: {
  line: string;
  transcript: string;
  byte: number;
}): CloneExchangeIntakeRecord | null => {
  // a whole json object, else no turn
  const record = asTranscriptRecord({ line: input.line });
  if (!record) return null;

  // a human turn only
  if (record.type !== 'user') return null;
  if (record.isMeta === true || record.isCompactSummary === true) return null;
  const text = asHumanTextOfContent({ content: record.message?.content });
  if (!text) return null;

  // the turn's own clock, else no turn: a record with no time cannot name its day
  if (typeof record.timestamp !== 'string') return null;
  if (!isIsoTimeStamp(record.timestamp)) return null;

  return new CloneExchangeIntakeRecord({
    id: getOneCloneExchangeIntakeRecordId({
      transcript: input.transcript,
      byte: input.byte,
      at: record.timestamp,
    }),
    at: asIsoTimeStamp(record.timestamp),
    text,
    transcript: input.transcript,
    byte: input.byte,
    session:
      typeof record.sessionId === 'string'
        ? record.sessionId
        : input.transcript,
  });
};

/**
 * .what = the fields of a transcript record the human-turn test reads, or null for a line that
 *   is no whole json object
 */
const asTranscriptRecord = (input: {
  line: string;
}): {
  type?: unknown;
  isMeta?: unknown;
  isCompactSummary?: unknown;
  timestamp?: unknown;
  sessionId?: unknown;
  message?: { content?: unknown };
} | null => {
  try {
    const record: unknown = JSON.parse(input.line);
    if (typeof record !== 'object' || record === null) return null;
    // .note = a json boundary: the parse yields `unknown`; each field read is checked by type
    //   before use, so no shape is assumed
    return record as {
      type?: unknown;
      isMeta?: unknown;
      isCompactSummary?: unknown;
      timestamp?: unknown;
      sessionId?: unknown;
      message?: { content?: unknown };
    };
  } catch (error) {
    // a partial line is the one fault expected here; JSON.parse throws no other kind
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

/**
 * .what = the words a human typed, from a user record's content; empty when none
 */
const asHumanTextOfContent = (input: { content: unknown }): string => {
  // a plain string is the typed prompt
  if (typeof input.content === 'string')
    return asTextWithoutBrainCliWrappers({ text: input.content });

  // an array: a tool result marks a tool's reply; else the text blocks are the prompt
  if (!Array.isArray(input.content)) return '';
  const blocks: unknown[] = input.content;
  const isToolReply = blocks.some(
    (block) =>
      typeof block === 'object' &&
      block !== null &&
      (block as { type?: unknown }).type === 'tool_result',
  );
  if (isToolReply) return '';
  const text = blocks
    .flatMap((block) => {
      if (typeof block !== 'object' || block === null) return [];
      const { type, text } = block as { type?: unknown; text?: unknown };
      return type === 'text' && typeof text === 'string' ? [text] : [];
    })
    .join('\n');
  return asTextWithoutBrainCliWrappers({ text });
};

/**
 * .what = a prompt's text with the parts the brain-cli wrote itself cut out
 * .why = claude places reminders inside a human's turn, and writes local command output and
 *   interrupt notices as user records; none of those are the human's words
 */
const asTextWithoutBrainCliWrappers = (input: { text: string }): string => {
  const text = input.text
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .trim();
  if (/^<(local-command-[a-z]+|command-[a-z]+)>/.test(text)) return '';
  if (/^\[Request interrupted by user/.test(text)) return '';
  return text;
};
