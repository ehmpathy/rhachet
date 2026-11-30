import type { BootDeltaCounts } from '@src/domain.operations/boot/BootDeltaCounts';

/**
 * .what = the boot drift of one clone: the boot it booted on, against its actor's current boot
 * .why = the reader (`getOneCloneBootDrift`), the notice decision, and the readout each speak this
 *        one shape, so the three cannot disagree
 *
 * .note = `unrecorded`: rhachet has no copy of the boot this clone booted on — it was resumed,
 *         or enrolled before rhachet kept one — so no drift can be computed for it
 * .note = `current`: it booted on the actor's current boot. `drifted`: it booted on an older one,
 *         and the change rides the `CLAUDE.md` in its clone boot dir
 * .note = `booted` is the hash of the boot the clone booted on
 * .note = `capped`: the drift ran past `BOOT_DRIFT_CARRY_LINES_MAX`, so its `CLAUDE.md` carries a
 *         stub and no brief; a compaction loads none of the change, and only a reboot takes it
 */
export type CloneBootDrift =
  | { kind: 'unrecorded' }
  | {
      kind: 'current';
      booted: string;
      drift: null;
      lines: number;
      counts: BootDeltaCounts;
      outside: boolean;
      capped: false;
    }
  | {
      kind: 'drifted';
      booted: string;
      drift: string;
      lines: number;
      counts: BootDeltaCounts;
      outside: boolean;
      capped: boolean;
    };
