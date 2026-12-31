import { Command } from 'commander';

/**
 * .what = one cli command, run in this process as if from some dir and some env → what it printed, and its exit
 * .why = each verb is one function that prints; a test of its words and its exit code needs no process of its own
 *
 * .note = an error that no verb's own frame took is thrown, as the entry of the cli would have it
 */
export const execCliVerbWithin = async (input: {
  args: string[];
  cwd: string;
  env?: Record<string, string | undefined>;
  register: (program: Command) => void;
}): Promise<{ stdout: string; stderr: string; status: number }> => {
  const { args, cwd, register } = input;
  const program = new Command();
  program.name('rhachet').exitOverride();
  register(program);

  const said = { stdout: [] as string[], stderr: [] as string[] };
  const spies = [
    jest.spyOn(process, 'cwd').mockReturnValue(cwd),
    jest.spyOn(console, 'log').mockImplementation((text: string) => {
      said.stdout.push(text);
    }),
    jest.spyOn(console, 'error').mockImplementation((text: string) => {
      said.stderr.push(text);
    }),
  ];
  const envWas = { ...process.env };
  const exitWas = process.exitCode;
  Object.assign(process.env, input.env ?? {});
  process.exitCode = 0;
  try {
    await program.parseAsync(['node', 'rhachet', ...args]);
    return {
      stdout: said.stdout.join('\n'),
      stderr: said.stderr.join('\n'),
      status: Number(process.exitCode ?? 0),
    };
  } finally {
    process.exitCode = exitWas;
    for (const key of Object.keys(input.env ?? {}))
      if (envWas[key] === undefined) delete process.env[key];
      else process.env[key] = envWas[key];
    for (const spy of spies) spy.mockRestore();
  }
};
