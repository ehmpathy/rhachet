import { asMechUnitLineOfName } from './asMechUnitLineOfName';
import type { MechUnitLine } from './asMechUnitLinesOfFiles';
import { asMechUnitTimerOfLine } from './asMechUnitTimerOfLine';
import type { MechSystemctl } from './getOneMechSystemctl';
import { isMechQuarantineMarkerPresent } from './isMechQuarantineMarkerPresent';

/**
 * .what = the first word of each line of a `--plain --no-legend` list: the unit names
 */
const asUnitNamesOfList = (input: { text: string }): string[] =>
  input.text
    .split('\n')
    .map((line) => line.trim().split(/\s+/)[0] ?? '')
    .filter((name) => name.length > 0);

/**
 * .what = every user service and timer, each named by the key of the line that prices it, and
 *   every mask a line's unit carries with no marker to own it
 * .why = answers "what runs on this box that no mech.yml line prices?" and "what is masked that
 *   no quarantine owns?" in one read (vision `roles mech units census`)
 *
 * .note = the names are the union of `list-units --all` (loaded) and `list-unit-files` (on disk)
 * .note = `key` is null for an unpriced unit; names only, the census never stops one
 * .note = an orphan mask is a service or timer a line names, `masked` per `is-enabled`, whose
 *   line has no marker: a bench left behind, or a mask a human set by hand
 * .note = `unit` narrows both lists to one name; null reads them all
 */
export const getAllMechUnitCensus = (
  input: {
    lines: MechUnitLine[];
    quarantineDir: string;
    unit: string | null;
  },
  context: { systemctl: MechSystemctl },
): {
  units: Array<{ unit: string; key: string | null }>;
  orphanMasks: Array<{ unit: string; key: string }>;
} => {
  const isAsked = (name: string): boolean =>
    input.unit === null || name === input.unit;
  const isMasked = (unit: string): boolean =>
    context
      .systemctl({ args: ['is-enabled', unit] })
      .stdout.trim()
      .startsWith('masked');

  // every user service and timer, loaded or on disk
  const flags = [
    '--plain',
    '--no-legend',
    '--no-pager',
    '--type=service,timer',
  ];
  const listed = [
    context.systemctl({ args: ['list-units', '--all', ...flags] }).stdout,
    context.systemctl({ args: ['list-unit-files', ...flags] }).stdout,
  ].flatMap((text) => asUnitNamesOfList({ text }));
  const units = [...new Set(listed)]
    .filter(isAsked)
    .sort()
    .map((unit) => ({
      unit,
      key: asMechUnitLineOfName({ lines: input.lines, unit })?.key ?? null,
    }));

  // a mask a line's unit carries, with no marker to own it
  const orphanMasks = input.lines
    .filter(
      (line) =>
        !isMechQuarantineMarkerPresent({
          quarantineDir: input.quarantineDir,
          key: line.key,
        }),
    )
    .flatMap((line) =>
      [line.unit, asMechUnitTimerOfLine({ line })]
        .filter(isAsked)
        .filter(isMasked)
        .map((unit) => ({ unit, key: line.key })),
    );
  return { units, orphanMasks };
};
