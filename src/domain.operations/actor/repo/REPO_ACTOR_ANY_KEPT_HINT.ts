/**
 * .what = the hint a `-any` refusal carries, wherever it is refused
 * .why = `any` always boots in the repo actor, so a human who types `-any` wants one of three
 *        other moves; the cli check and the record converge both refuse, and must name the same
 */
export const REPO_ACTOR_ANY_KEPT_HINT =
  '`any` always boots in the repo actor. to boot less of it, trim .agent/repo=.this/role=any/boot.yml; for one session without it, `rhx enroll claude --roles -any`; to drop a lens, `rhx init -<lens>`';
