/**
 * .what = one mistake in a manifest: a mech.yml, a mod, or the repo's budget file; or in the
 *   `.agent/actors.yml` that says who carries a role
 * .why = a parser gives back what is sound beside these, and never throws. who called decides what
 *   a fault does: an init names it and goes on, a package's build fails on any
 */
export interface MechManifestFault {
  /**
   * .what = what an init does with it: drop one value, lower one value, skip one trigg, or skip the file
   */
  answer: 'ignored' | 'lowered' | 'skipped' | 'unread';
  file: string;

  /** null where it is of no one line, as of a file that can't be read */
  line: number | null;

  /**
   * .what = where in the file, as `skills.git.crew.poll.budget.time.cpu`; empty for a file that won't parse
   * .note = a trigg of a list is named by its source and its call, never by its number in the list
   */
  place: string;

  /**
   * .what = what is wrong, and a value that would fit
   * .note = no line number, since `line` has it
   */
  what: string;

  /**
   * .what = what applies until it is fixed
   *
   * .note = null from a parser whose fault hides a part of its file: what stays is known only to whoever has
   *   the last version of that file, and `asMechFaultsBound` says it there
   */
  binds: string | null;

  /**
   * .what = who can fix it: this repo, or the package the file came from
   */
  owner: 'here' | 'package';
}
