/**
 * .what = the report lines for a repaired settings file, or none where it was found as it was
 * .why = `rhx init --hooks` replaced a file, so it names the file, the side it took, and each key
 *        it could not keep; with no side that parsed, it says the keys the file had are unknown
 */
export const asRepoActorSettingsRepairedReportLines = (input: {
  repaired:
    | { effect: 'FOUND' }
    | {
        effect: 'REPAIRED';
        path: string;
        pathKept: string;
        source: 'STAGE_2' | 'EMPTY';
        keysLost: string[];
      };
}): string[] => {
  if (input.repaired.effect === 'FOUND') return [];
  const { path, pathKept, source, keysLost } = input.repaired;
  return [
    '🪝 settings repaired',
    `   ├─ file = ${path}`,
    `   ├─ text kept at = ${pathKept}`,
    source === 'STAGE_2'
      ? "   ├─ it did not parse, so it was replaced by git's stage 2, the side a merge kept"
      : '   ├─ it did not parse, and no side git kept did, so it was replaced by an empty object',
    source === 'EMPTY'
      ? '   └─ keys it could not keep = every key it had, since none could be read'
      : keysLost.length > 0
        ? `   └─ keys it could not keep = ${keysLost.join(', ')}`
        : '   └─ no key lost',
    '',
  ];
};
