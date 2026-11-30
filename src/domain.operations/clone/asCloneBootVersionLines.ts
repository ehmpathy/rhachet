import { CLONE_BOOT_REBOOT_LINE } from './CLONE_BOOT_REBOOT_LINE';

/**
 * .what = the tree a human reads for one clone's boot version
 * .why = the boot a clone booted on, beside its actor's current boot, answers "does this clone run
 *        the current boot?" by hash alone, with the one next step that each answer calls for
 */
export const asCloneBootVersionLines = (input: {
  address: string;
  booted: string | null;
  current: string | null;
}): string[] => {
  const header = `😶 boot version of ${input.address}`;
  const bootedLine = `   ├─ booted on = ${input.booted ?? 'unrecorded'}`;
  const currentLine = `   ├─ current   = ${input.current ?? 'none rendered'}`;

  // no copy of the boot it booted on
  if (input.booted === null)
    return [
      header,
      bootedLine,
      currentLine,
      '   ├─ rhachet has no copy of the boot this clone booted on: it was resumed, or enrolled before rhachet kept one',
      CLONE_BOOT_REBOOT_LINE,
    ];

  // the clone runs the current boot
  if (input.booted === input.current)
    return [
      header,
      bootedLine,
      currentLine,
      '   └─ it booted on the current boot',
    ];

  // the boot moved on since the clone booted
  return [
    header,
    bootedLine,
    currentLine,
    `   └─ the boot has changed since it booted; see what changed with \`rhx clone boot drift --of ${input.address}\``,
  ];
};
