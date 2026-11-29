import { formatTokens } from '@src/utils/formatTokens';

import type { BootSpecEntryDropped } from './getAllBootSpecEntriesDropped';

/**
 * .what = why the write-time budget check refuses one write, with what each refusal names
 */
export type BootBudgetRefusal =
  | {
      reason: 'orphan';
      specRel: string;
      fileRel: string;
      sourceRel: string;
    }
  | {
      reason: 'dropped';
      specRel: string;
      fileRel: string;
      entries: BootSpecEntryDropped[];
    }
  | {
      reason: 'breaks-boot';
      specRel: string;
      fileRel: string;
      bootRefusal: string;
    }
  | {
      reason: 'budget';
      role: string;
      specRel: string;
      fileRel: string;
      isNewFile: boolean;
      tokensBefore: number;
      tokensAfter: number;
      budget: number;
    };

/**
 * .what = the stderr of one refusal: what went wrong, why, and the fix
 * .why = the writer is the one seat that can cure the boot cheaply, and the cure is one edit in a
 *        file it already has open, so the refusal names that edit
 *
 * .note = the first line of each is pinned: a seat or a suite may key on it
 */
export const asBootBudgetRefusalLines = (input: {
  refusal: BootBudgetRefusal;
}): string[] => {
  const { refusal } = input;
  if (refusal.reason === 'orphan')
    return [
      `✋ ConstraintError: orphan .md.min: ${refusal.specRel} boots a brief whose .md source is absent`,
      `   ├─ file = ${refusal.fileRel}`,
      `   ├─ source = ${refusal.sourceRel} (absent)`,
      '   ├─ why = a .md.min condenses the .md beside it, and the .md carries the argument; with no .md no one can trim or audit the brief',
      '   └─ fix: write the .md source first, then its .md.min. a brief with no argument to keep is a plain .md',
    ];
  if (refusal.reason === 'dropped')
    return [
      `✋ ConstraintError: ${refusal.specRel} names an entry that boots naught`,
      `   ├─ file = ${refusal.fileRel}`,
      ...refusal.entries.map((one) =>
        one.kind === 'min'
          ? `   ├─ entry = ${one.section} ${one.entry} (names a .md.min)`
          : `   ├─ entry = say ${one.entry} (the not list names it too, and not wins)`,
      ),
      '   ├─ why = the boot serves the .md.min of each .md an entry names, so an entry that names the .min selects naught; a say entry the not list names is dropped. either way the brief leaves the boot with no error',
      '   └─ fix: name the .md source in the entry (the boot then serves its .md.min), and strike it from the not list',
    ];
  if (refusal.reason === 'breaks-boot')
    return [
      `✋ ConstraintError: this edit breaks the boot of ${refusal.specRel}, which renders today`,
      `   ├─ file = ${refusal.fileRel}`,
      `   ├─ boot = ${refusal.bootRefusal}`,
      '   ├─ why = a boot that cannot render fails every seat’s boot and stop check, and no budget can be read for it',
      '   └─ fix: cure what the boot names above in this same edit, then repeat it',
    ];
  return [
    `✋ ConstraintError: boot budget at write: this edit lifts the ${refusal.role} boot to ${formatTokens({ tokens: refusal.tokensAfter })} tokens, over its budget of ${formatTokens({ tokens: refusal.budget })}`,
    `   ├─ spec = ${refusal.specRel}`,
    `   ├─ file = ${refusal.fileRel}`,
    `   ├─ count = ${formatTokens({ tokens: refusal.tokensBefore })} → ${formatTokens({ tokens: refusal.tokensAfter })} (+${formatTokens({ tokens: refusal.tokensAfter - refusal.tokensBefore })})`,
    '   ├─ why = a boot past its budget fails every seat’s stop check until the count is back under it',
    ...(refusal.isNewFile
      ? [
          '   ├─ new file = this write adds a path the boot reaches; list it under not in boot.yml and it adds naught',
        ]
      : []),
    '   ├─ fix: move argument to ref and keep each cue; a write that shrinks the boot is always allowed, so trim first, then repeat this write',
    '   │  ├─ catalogize = boot one catalog at say, and list its members under not, each still one read away',
    '   │  ├─ condense = cut a say brief to its cue in a .md.min beside its .md',
    '   │  ├─ reference = move a brief from say to ref, or eject a dated case to its own .example=<id>.md',
    '   │  └─ eliminate = list a brief under not, or delete one a peer already covers',
    `   ├─ where the tokens go: rhx cost --what ${refusal.specRel}`,
    '   └─ measure: exact, the boot’s own render and count with this edit applied in memory; no file on disk changed',
  ];
};
