/**
 * .what = a unit's text → the targets that are to start it, by its `WantedBy=`
 * .why = whoever installs one, and whoever asks whether it is installed, mean the same links
 */
export const asSystemdTargetsOfUnitText = (input: { text: string }): string[] =>
  [...input.text.matchAll(/^WantedBy=(.+)$/gm)].flatMap(([, targets = '']) =>
    targets.split(/\s+/).filter((target) => target.length > 0),
  );
