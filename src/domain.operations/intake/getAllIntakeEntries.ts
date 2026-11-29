import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * .what = one kept turn of the human, as the intake day file has it
 *
 * .note = `id` sorts by time: the turn's own instant, then a hash of its transcript and byte
 * .note = `transcript` and `byte` name where the turn sits, so a consumer can read its context
 * .note = `origin` is present only where the turn looks mechanized yet carries no mark
 */
export interface IntakeEntry {
  id: string;
  at: string;
  text: string;
  transcript: string;
  byte: number;
  origin?: 'doubtful';
}

/**
 * .what = an entry of one json line, or null where the line is torn or of another shape
 */
const asIntakeEntryOfJsonLine = (input: {
  line: string;
}): IntakeEntry | null => {
  const parsed: unknown = (() => {
    try {
      return JSON.parse(input.line);
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  })();
  if (typeof parsed !== 'object' || parsed === null) return null;
  const fieldOf = (key: string): unknown => Reflect.get(parsed, key);
  const id = fieldOf('id');
  const at = fieldOf('at');
  const text = fieldOf('text');
  const transcript = fieldOf('transcript');
  const byte = fieldOf('byte');
  const origin = fieldOf('origin');
  const isEntry =
    typeof id === 'string' &&
    typeof at === 'string' &&
    typeof text === 'string' &&
    typeof transcript === 'string' &&
    typeof byte === 'number';
  if (!isEntry) return null;
  return {
    id,
    at,
    text,
    transcript,
    byte,
    ...(origin === 'doubtful' ? { origin: 'doubtful' } : {}),
  };
};

/**
 * .what = every entry of an intake, in id order, and the day files it read
 * .why = `read`, `ack`, and `get` all walk the same stream; a torn line (a crash mid-append) is
 *   skipped, never fatal
 */
export const getAllIntakeEntries = (input: {
  intakeDir: string;
}): { entries: IntakeEntry[]; files: string[] } => {
  if (!existsSync(input.intakeDir)) return { entries: [], files: [] };
  const files = readdirSync(input.intakeDir)
    .filter((name) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(name))
    .sort();
  const entries = files
    .flatMap((name) =>
      readFileSync(join(input.intakeDir, name), 'utf-8').split('\n'),
    )
    .filter((line) => line.trim().length > 0)
    .flatMap((line) => {
      const entry = asIntakeEntryOfJsonLine({ line });
      return entry ? [entry] : [];
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { entries, files };
};
