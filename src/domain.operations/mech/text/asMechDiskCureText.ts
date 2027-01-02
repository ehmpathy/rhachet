/**
 * .what = what to do about a write that a disk would not take, by what its error says
 * .why = a full disk and a dir with no right to write in it end alike for us, and to clear space cures the first alone
 */
export const asMechDiskCureText = (input: {
  /** as node has it: a code, then its words */
  cause: string;
}): string => {
  const [code = ''] = input.cause.split(':');
  if (['ENOSPC', 'EDQUOT'].includes(code)) return 'clear space on that disk';
  if (['EACCES', 'EPERM', 'EROFS'].includes(code))
    return 'make that dir one you may write in';
  return 'mend what that cause names';
};
