import { asIsoTimeStamp, type IsoDuration } from 'iso-time';

import type {
  MechBoxUse,
  MechDiskUse,
  MechInvocationRecord,
  MechInvocationReport,
} from '@src/domain.objects/mech/MechInvocationRecord';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = an invocation on record, at a time of one day, `14:02`; each part that is left out is a calm one's
 * .why = a test of a report says which figures it is about, and no more
 */
export const genSampleMechRecord = (
  input: {
    /** `14:02`, on the 29th; or `28T14:02` */
    at: string;
    tree?: string;
    clone?: string;

    /** null for one that no gate could measure */
    cpu?: IsoDuration | null;
    wall?: IsoDuration;
    ram?: { max: IsoQuant<'B'>; cache?: IsoQuant<'B'> };
    depth?: IsoQuant<'TASK'>;
    width?: IsoQuant<'TASK'>;
    disk?: MechDiskUse;
    left?: string[];
    slowed?: MechInvocationReport['slowed']['byBudget'];
    freed?: MechInvocationReport['cleanup']['freed'];
    sums?: MechInvocationReport['around']['sums'];
    box?: MechBoxUse;
    diskSums?: MechInvocationReport['around']['disk'];
  } & Partial<
    Pick<
      MechInvocationRecord,
      'slug' | 'invoked' | 'outcome' | 'strike' | 'overhead'
    >
  >,
): MechInvocationRecord => {
  const at = asIsoTimeStamp(
    `2026-12-${input.at.includes('T') ? input.at : `29T${input.at}`}:00.000Z`,
  );
  const outcome = input.outcome ?? {
    watch: 'watched',
    how: 'ended',
    exit: 0,
    loss: null,
  };
  return {
    kind: 'invocation',
    slug: input.slug ?? `0a1b2c3d-${input.at.replace(/\D/g, '')}-1`,
    occurredAt: at,
    observedAt: at,
    tree: input.tree ?? '/a/tree',
    invoked: input.invoked ?? {
      skill: 'skill://repo=surfschool/role=surfer/skill=wax.board',
      trigg: 'call',
    },
    invoker: { actor: null, clone: input.clone ?? null },
    outcome,
    strike: input.strike ?? null,
    waited: 'PT0S',
    report:
      outcome.how === 'refused'
        ? null
        : {
            used: {
              time: {
                wall: input.wall ?? 'PT2S',
                cpu: input.cpu === undefined ? 'PT0.5S' : input.cpu,
              },
              iron: {
                ram: {
                  size: {
                    max: input.ram?.max ?? 'MiB 40',
                    cache: input.ram?.cache ?? 'MiB 1',
                  },
                },
                disk: input.disk ?? null,
              },
              proc: {
                width: input.width ?? 'TASK 1',
                depth: { max: input.depth ?? 'TASK 3' },
              },
            },
            slowed: { byBudget: input.slowed ?? {}, byBox: 'PT0S' },
            cleanup: { left: input.left ?? [], freed: input.freed ?? null },
            unkept: [],
            around: {
              load1: 1,
              sums: input.sums ?? null,
              box: input.box ?? null,
              disk: input.diskSums ?? null,
            },
          },
    overhead: input.overhead ?? {
      time: { cpu: 'PT0.004S' },
      iron: { ram: { size: { max: 'MiB 2' } } },
    },
  };
};
