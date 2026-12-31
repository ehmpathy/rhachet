import { asIsoTimeStamp } from 'iso-time';
import { given, then, when } from 'test-fns';

import type { MechNotice } from '@src/domain.objects/mech/MechNotice';

import { getAllMechNoticesOfMarks } from './getAllMechNoticesOfMarks';

const AT = { occurredAt: asIsoTimeStamp('2026-12-29T14:30:00.000Z') };
const SKILL = 'skill://repo=.this/role=any/skill=use.testdb';
const NOTICES: MechNotice[] = [
  { ...AT, kind: 'init-failed', text: 'an init failed' },
  { ...AT, kind: 'write-lost', skill: SKILL, text: 'a write was lost' },
  { ...AT, kind: 'keeper-ended', skill: SKILL, text: 'a sum ended it' },
  { ...AT, kind: 'process-outside', skill: SKILL, text: 'one is outside' },
  {
    ...{ ...AT, kind: 'invocation-unwatched', skill: SKILL },
    ...{ clone: null, text: 'no budget was on it' },
  },
  {
    ...{ ...AT, kind: 'struck', skill: SKILL, trigg: 'call' },
    ...{ invocations: ['a1b2c3d4-1-1'], clones: [null] },
  },
];
const marks = NOTICES.flatMap((notice) => [
  { path: `/marks/${notice.kind}`, notice },
]);

describe('getAllMechNoticesOfMarks', () => {
  given('[case1] a mark of each kind', () => {
    when('[t0] one kind is asked for', () => {
      then('it alone is told, by its own text, to whom it is for', () => {
        const ofRole = {
          ...{ kind: 'roles', ifNone: 'no-one' },
          roles: [{ repo: '.this', role: 'any' }],
        };
        for (const [kind, about, whose] of [
          ['init-failed', 'init', { kind: 'everyone' }],
          ['write-lost', SKILL, { kind: 'everyone' }],
          ['invocation-unwatched', SKILL, { kind: 'everyone' }],
          ['keeper-ended', SKILL, ofRole],
          ['process-outside', SKILL, ofRole],
        ] as const) {
          const found = getAllMechNoticesOfMarks(
            { kind, to: 'person', goes: 'never' },
            { marks },
          );
          expect(found).toHaveLength(1);
          expect(found[0]).toMatchObject({ about, whose, to: 'person' });
          expect(found[0]?.said.kind).toEqual('text');
        }
      });
    });
    when('[t1] its kind goes once it is told, or never', () => {
      then('its file is among what goes, or it is not', () => {
        const filesOf = (goes: 'once-told' | 'never') =>
          getAllMechNoticesOfMarks(
            { kind: 'keeper-ended', to: 'person', goes },
            { marks },
          ).flatMap(({ files }) => files);
        expect(filesOf('once-told')).toEqual(['/marks/keeper-ended']);
        expect(filesOf('never')).toEqual([]);
      });
    });
  });
});
