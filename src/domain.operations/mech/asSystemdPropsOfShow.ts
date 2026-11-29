/**
 * .what = the `Key=Value` lines of `systemctl show` output, as a lookup by key
 * .why = every unit read asks systemd for a few keys at once; one parse serves each read
 *
 * .note = the first `=` splits a line, so a value with `=` in it is kept whole
 * .note = a line with no `=` is no key
 */
export const asSystemdPropsOfShow = (input: {
  text: string;
}): Record<string, string> =>
  Object.fromEntries(
    input.text
      .split('\n')
      .filter((line) => line.includes('='))
      .map((line) => {
        const at = line.indexOf('=');
        return [line.slice(0, at), line.slice(at + 1)];
      }),
  );
