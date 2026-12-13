# F27 — a linked `.this/any` is ambient before the record names it

## .the fork

a record curated before `role=any` had a `boot.yml` lacks `any`. once the human adds the spec,
`any` is linked but not recorded until the next init.

- (a) the read treats a linked `any` as ambient, whatever the record names; the next init records it
- (b) the read follows the record alone; `any` boots only after the next init

## .taken

(a). the converge already treats `any` as a fixed member: it refuses `-any` and adds `any` to every
record while its dir exists. the read now applies the same rule, so the gap between a spec added and
the next init never drops the one native role the wish says always boots. under (b), a session
silently loses `any`, with no report to name the cause.

## .rework

clean — one clause in `asAmbientRoleRefs`, its unit cases, and the note.

## .confidence

85%. the cost: `actor list` reads the record, so for that gap it omits an `any` the boot renders.
the next init closes it.

## .where

`src/domain.operations/actor/repo/asAmbientRoleRefs.ts`; proven by `asAmbientRoleRefs.test.ts` and
`blackbox/cli/enroll.bootboundary.acceptance.test.ts`, whose fixture inits before it writes the spec.

## .verdict

open.
