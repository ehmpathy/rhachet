/**
 * .what = the one line an enroll prints about the boot its clone booted on
 * .why = every boot says which boot it loaded, so a human can later tell a current clone from a
 *        drifted one by the hash alone (`rhx clone boot version --of @:<x>`)
 * .note = a fresh boot names its hash; it is the actor's current boot, by construction
 */
export const asCloneBootEnrolledLine = (input: { booted: string }): string =>
  `😶 booted on the current boot (${input.booted}); check it later with \`rhx clone boot version\``;
