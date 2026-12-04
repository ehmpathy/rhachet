/**
 * .what = cast a command name into the file names it may sit under on PATH, per platform
 * .why = on win32 a program is found by its PATHEXT suffix (`aws` → `aws.exe`, `aws.cmd`),
 *        so a probe for the bare name alone misses it; elsewhere the bare name is the file
 *
 * .note = PATHEXT absent on win32 falls back to the windows default set
 */
export const asCommandFileNames = (input: {
  command: string;
  platform: NodeJS.Platform;
  pathext: string | null;
}): string[] => {
  // posix: the bare name is the file
  if (input.platform !== 'win32') return [input.command];

  // win32: the bare name, then one name per PATHEXT suffix, in PATHEXT order
  const suffixes = (input.pathext ?? '.COM;.EXE;.BAT;.CMD')
    .split(';')
    .map((suffix) => suffix.trim().toLowerCase())
    .filter(Boolean);
  return [
    input.command,
    ...suffixes.map((suffix) => `${input.command}${suffix}`),
  ];
};
