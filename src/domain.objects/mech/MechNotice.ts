import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = a fact that a clone is to be told, and that nowhere else shows
 * .why = one shape per kind, so no field is null because it is another kind's (F352)
 */
export type MechNotice =
  | MechNoticeOfInit
  | MechNoticeOfInvocation
  | MechNoticeOfSkill
  | MechNoticeOfStrikes;

export interface MechNoticeOfInit {
  kind: 'init-failed';
  occurredAt: IsoTimeStamp;
  text: string;
}

export interface MechNoticeOfInvocation {
  kind: 'invocation-unwatched';
  occurredAt: IsoTimeStamp;
  skill: string;

  /** who ran it, by its whole serial, and so who is told; null where a person did */
  clone: string | null;
  text: string;
}

export interface MechNoticeOfSkill {
  kind: 'write-lost' | 'keeper-ended' | 'process-outside';
  occurredAt: IsoTimeStamp;
  skill: string;
  text: string;
}

export interface MechNoticeOfStrikes {
  kind: 'struck';
  occurredAt: IsoTimeStamp;
  skill: string;
  trigg: string;

  /** those whose strikes are not told yet, the oldest first. what it says is read from the strikes, as it is told */
  invocations: string[];

  /** whose strikes those are: a clone, for an event of that clone alone; else null, for all. one may be over by now */
  clones: (string | null)[];
}
