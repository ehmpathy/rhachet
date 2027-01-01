/**
 * .what = the three boot file names every brain dir holds
 * .why = one source for the pointer files, the exclude list, the gitignore line, and
 *        the migration drops — so a rename cannot leave one reader behind
 */
export const BRAIN_DIR_BOOT_FILENAMES = {
  agentsMd: 'AGENTS.md',
  claudeMd: 'CLAUDE.md',
  bootMd: 'boot.md',
} as const;

/**
 * .what = the agent a brain dir owns so a plain `claude` boots from the corpus
 * .why = one source for the file path, the `agent` key value, and the subagent deny entry, so a
 *        rename cannot leave one of the three behind
 * .note = `denyEntry` is the vendor's `Agent(<name>)` permission form (`permissions.deny`)
 */
const BRAIN_DIR_AMBIENT_AGENT_NAME = 'ambient';
export const BRAIN_DIR_AMBIENT_AGENT = {
  dir: 'agents',
  file: `${BRAIN_DIR_AMBIENT_AGENT_NAME}.md`,
  name: BRAIN_DIR_AMBIENT_AGENT_NAME,
  denyEntry: `Agent(${BRAIN_DIR_AMBIENT_AGENT_NAME})`,
} as const;

/**
 * .what = the name of a clone's clone boot dir, inside its clone dir: `clones/serial=<s>/boot/`
 * .why = one owner for the name, so the writer, the sweep, and the reader never disagree
 */
export const CLONE_BOOT_DIR_NAME = 'boot';

/**
 * .what = the three file names a clone's clone boot dir holds
 * .why = the clone boot layout has one owner, apart from the brain dir's door files
 * .note = `driftMd` is a vendor fact: the name the brain cli reads as memory from an
 *         `--add-dir`. it matches the brain dir's `CLAUDE.md` by coincidence of vendor, never
 *         by reference, so a rename of the door cannot rename the drift
 * .note = `metaJson` holds the clone boot's hash and the current boot hash the drift was last
 *         written against, so a check is a hash compare, never a re-hash or a re-delta
 */
export const CLONE_BOOT_FILENAMES = {
  bootMd: 'boot.md',
  metaJson: 'boot.meta.json',
  driftMd: 'CLAUDE.md',
} as const;

/**
 * .what = the constant content of a brain dir's `AGENTS.md` — an import of `boot.md`
 */
export const BRAIN_DIR_AGENTS_MD_CONTENT = `@${BRAIN_DIR_BOOT_FILENAMES.bootMd}\n`;
