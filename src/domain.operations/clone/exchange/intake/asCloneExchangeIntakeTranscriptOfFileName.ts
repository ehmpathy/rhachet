import { TRANSCRIPT_FILE_EXTENSION } from './getAllCloneExchangeIntakeTranscriptFileNames';

/**
 * .what = the transcript id a transcript file is named for: the file name without its extension
 */
export const asCloneExchangeIntakeTranscriptOfFileName = (input: {
  name: string;
}): string => input.name.slice(0, -TRANSCRIPT_FILE_EXTENSION.length);
