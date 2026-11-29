import type { MechLine } from '@src/domain.objects/MechLine';

/**
 * .what = the one kind a mech line falls in, for `roles mech cost`
 *
 * - `run`         = live: a hook a manifest wires, or a cron, daemon or skill whose status names it in use
 * - `in`          = a part of another line (`in: <parent>`): its parent runs and measures it
 * - `quarantined` = its marker stands, and it is no safety line: the dispatcher skips it
 * - `retired`     = `status: retire`, or a `drop:` line: kept on record, never run
 * - `external`    = `status: external`: another role wires it
 * - `planned`     = `status: planned`: not built yet
 * - `idle`        = built (or no status) and wired by no manifest
 * - `unwired`     = `status: wired`, yet no manifest wires it (a defect of the record)
 */
export type MechCostStatus =
  | 'run'
  | 'in'
  | 'quarantined'
  | 'retired'
  | 'external'
  | 'planned'
  | 'idle'
  | 'unwired';

/**
 * .what = the kinds in the order every readout lists them
 */
export const MECH_COST_STATUSES: MechCostStatus[] = [
  'run',
  'in',
  'quarantined',
  'retired',
  'external',
  'planned',
  'idle',
  'unwired',
];

/**
 * .what = the kind one line falls in, so the kinds of a role sum to its lines
 * .why = each line is counted once, so an operator reads what each role has live, parked, or
 *   broken, and the sum checks the record (case=5 [t0])
 *
 * .note = the order of the checks is the precedence: a benched line reads quarantined before
 *   aught else, and a part reads `in` before its own status
 * .note = a safety line with a marker stays live, as the dispatcher keeps it: it reads by its
 *   wire, never as quarantined
 */
export const asMechCostStatusOfLine = (input: {
  line: MechLine;
  isWired: boolean;
  isQuarantined: boolean;
}): MechCostStatus => {
  const { line } = input;
  if (input.isQuarantined && !line.safety) return 'quarantined';
  if (line.parent !== null) return 'in';
  if (line.drop || line.status === 'retire') return 'retired';
  if (line.kind === 'hook' && input.isWired) return 'run';
  if (line.status === 'planned') return 'planned';
  if (line.status === 'external') return 'external';
  if (line.kind !== 'hook' && line.status !== null) return 'run';
  if (line.status === 'wired') return 'unwired';
  return 'idle';
};
