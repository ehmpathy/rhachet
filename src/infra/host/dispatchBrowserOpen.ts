import { spawn } from 'node:child_process';

/**
 * .what = ask the desktop to open a url in the default browser, and move on
 * .why = `brains auth set` sends a human to one approval page; the url is also printed, so a box
 *   with no desktop still reaches it
 * .note = fire and forget: a failed open (no `xdg-open`, a headless box) is swallowed on purpose,
 *   since the printed url is the fallback the caller already showed
 */
export const dispatchBrowserOpen = (input: { url: string }): void => {
  const command = (() => {
    if (process.platform === 'darwin')
      return { bin: 'open', args: [input.url] };
    if (process.platform === 'win32')
      return {
        bin: 'rundll32',
        args: ['url.dll,FileProtocolHandler', input.url],
      }; // never `cmd /c start`: cmd splits the url at each `&`
    return { bin: 'xdg-open', args: [input.url] };
  })();
  const child = spawn(command.bin, command.args, {
    stdio: 'ignore',
    detached: true,
  });
  child.on('error', (error) =>
    emitBrowserOpenFault({ error, bin: command.bin }),
  );
  child.unref();
};

/**
 * .what = name a failed browser open on stderr, unless the box simply has no opener
 * .why = the printed url is the fallback, so no fault stops the mint; but only an absent opener
 *   (`ENOENT`, a headless box) is expected, and every other fault is named rather than hidden
 * .note = never thrown: an error event fires while the mint awaits the approval, and a throw there
 *   would end the process with the human's approval mid-flight
 */
const emitBrowserOpenFault = (input: {
  error: NodeJS.ErrnoException;
  bin: string;
}): void => {
  if (input.error.code === 'ENOENT') return;
  process.stderr.write(
    `🟡 the browser did not open (${input.bin}: ${input.error.code ?? input.error.message}); open the url above by hand\n`,
  );
};
