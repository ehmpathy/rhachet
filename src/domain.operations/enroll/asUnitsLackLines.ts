/**
 * .what = the crons and socks of a clone that were not put in step → the lines that tell why, and the fix
 * .why = no fault of a role, of systemd, or of ours ever costs an enroll its brain or its exit code (`[i020]`),
 *   so the clone is told what it lacks
 */
export const asUnitsLackLines = (input: {
  by: 'enroll' | 'exit';
  lack: string;
}): string[] => [
  `👉 the crons and socks of this clone's roles were not ${input.by === 'enroll' ? 'installed' : 'all taken away'}`,
  `   ├─ reason = ${input.lack}`,
  '   └─ solve = rhx init',
];
