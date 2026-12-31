import { existsSync, readdirSync } from 'node:fs';

/** the extension of a transcript the brain-cli writes */
export const TRANSCRIPT_FILE_EXTENSION = '.jsonl';

/**
 * .what = the transcript files a clone's history dir links, in name order, none when the dir is absent
 */
export const getAllCloneExchangeIntakeTranscriptFileNames = (input: {
  historyDir: string;
}): string[] => {
  if (!existsSync(input.historyDir)) return [];
  return readdirSync(input.historyDir)
    .filter((name) => name.endsWith(TRANSCRIPT_FILE_EXTENSION))
    .sort();
};
