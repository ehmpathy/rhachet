/**
 * .what = the lines of a skill that leaves a process of that name behind it, and goes on once it has that name
 * .why = a child is still its shell till its `exec`. one that is looked at sooner, on a busy box, has its shell's name
 */
export const asShellLinesOfDetached = (input: {
  name: string;
  seconds: number;
}): string[] => [
  `setsid bash -c 'exec -a ${input.name} sleep ${input.seconds}' > /dev/null 2>&1 < /dev/null &`,
  `until read -r -d "" seen < "/proc/$!/cmdline" && [[ "$seen" == ${input.name} ]]; do sleep 0.01; done`,
];
