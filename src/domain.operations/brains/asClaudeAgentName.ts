/**
 * .what = the name claude knows an actor's boot file by: the value of the actor's exid
 * .why = the name comes from the actor, so no new noun is coined for it. `repo=ambient` is `ambient`,
 *        `slug=mech` is `mech`, `hash=b774ce40` is `b774ce40`, and a derived actor
 *        (`slug=mech._.delta=9f3a`) is `mech-9f3a`
 * .note = measured against a real claude: a dot in a name boots, letters and digits boot, and digits
 *   alone boot only when the frontmatter quotes them (`asClaudeAgentFileContent` always does)
 */
export const asClaudeAgentName = (input: { actorExid: string }): string =>
  input.actorExid.replace('._.delta=', '-').replace(/^[a-z]+=/, '');
