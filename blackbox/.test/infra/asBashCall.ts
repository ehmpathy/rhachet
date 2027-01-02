/**
 * .what = the payload of one bash call, as claude sends it to a hook
 * .why = the suites of the mech hooks share it
 */
export const asBashCall = (command: string) => ({
  tool_name: 'Bash',
  tool_input: { command },
});
