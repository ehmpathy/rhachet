const REGEX_OFFSET_TEXT = /^(?<byte>\d+)(?<skip> skip)?\s*$/;

/**
 * .what = the byte and skip flag an `offset.<transcript>` file's text names
 * .why = a text that names neither reads as byte 0, so a first capture reads from the start
 */
export const asCloneExchangeIntakeOffsetOfText = (input: {
  text: string;
}): { byte: number; isSkip: boolean } => {
  const groups = REGEX_OFFSET_TEXT.exec(input.text)?.groups;
  if (!groups) return { byte: 0, isSkip: false };
  return { byte: Number(groups.byte), isSkip: groups.skip !== undefined };
};
