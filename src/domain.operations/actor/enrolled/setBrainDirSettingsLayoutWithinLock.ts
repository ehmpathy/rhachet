import { ConstraintError } from 'helpful-errors';

import {
  CLAUDE_KEYBINDINGS_FILENAMES,
  CLAUDE_SETTINGS_FILENAMES,
} from '@src/domain.operations/brains/claudeCodeSettings';
import { setFileAtomic } from '@src/infra/setFileAtomic';
import { setSymlinkSwapped } from '@src/infra/setSymlinkSwapped';

import {
  accessSync,
  constants,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  rmSync,
  type Stats,
  statSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { assertBrainDirInsideRepo } from './assertBrainDirInsideRepo';

/**
 * .what = one change the layout findsert made to a brain dir
 */
type BrainDirSettingsLayoutEffect =
  | { kind: 'LINKED'; name: string; target: string }
  | {
      kind: 'UNLINKED';
      name: string;
      reason: BrainDirSettingsLayoutUnlinkReason;
    };

/**
 * .what = why the layout removed one of its own entries
 * .note = one union, read by each removal leaf, so a new reason is added in one place
 */
type BrainDirSettingsLayoutUnlinkReason =
  | 'grove absent'
  | 'keybindings absent'
  | 'keybindings unreadable';

/**
 * .what = what the home holds at the keybindings name
 */
type KeybindingsSourceState = 'file' | 'absent' | 'unreadable';

/**
 * .what = the layout findsert of one brain dir, for a caller that already holds its
 *   `settings.of.repo.json` mutex (`setBrainDirSettingsLayout` and the settings shield)
 * .why = the mutex is not reentrant, so a caller that holds it across a wider span runs the
 *   findsert in this form; the layout rules themselves are documented on
 *   `setBrainDirSettingsLayout`
 *
 * .note = rhachet never writes outside the repo: the guard runs here, at the leaf that writes,
 *   so every caller is safe by construction
 * .note = preconditions — the caller holds the mutex, and the brain dir exists (both callers
 *   create it before they take the mutex)
 * .note = the grove counts as present only where `~/.claude/settings.json` is a file; a dir
 *   there is no settings file to point at
 * .note = `grove` and `keybindings` ride out so a caller can say a box has no grove (vision
 *   case=4), or holds a keybindings file it cannot read, without a second probe of the home dir
 */
export const setBrainDirSettingsLayoutWithinLock = (input: {
  repoPath: string;
  brainDir: string;
  home: string;
}): {
  effects: BrainDirSettingsLayoutEffect[];
  grove: { source: string; isPresent: boolean };
  keybindings: { source: string; state: KeybindingsSourceState };
} => {
  assertBrainDirInsideRepo(input);
  const { brainDir } = input;
  const pathGrove = join(brainDir, CLAUDE_SETTINGS_FILENAMES.grove);
  const pathClaude = join(brainDir, CLAUDE_SETTINGS_FILENAMES.claude);
  const pathHome = join(brainDir, CLAUDE_SETTINGS_FILENAMES.home);
  const groveSource = join(
    input.home,
    '.claude',
    CLAUDE_SETTINGS_FILENAMES.claude,
  );
  const isGrovePresent = !!statSync(groveSource, {
    throwIfNoEntry: false,
  })?.isFile();
  const grove = { source: groveSource, isPresent: isGrovePresent };

  // the one real file must be a file: refuse before any mutation, since a write through an
  //   arrow would land wherever it points
  const pathRepo = join(brainDir, CLAUDE_SETTINGS_FILENAMES.repo);
  const statRepo = lstatSync(pathRepo, { throwIfNoEntry: false });
  if (statRepo && !statRepo.isFile())
    throw new ConstraintError(
      `${CLAUDE_SETTINGS_FILENAMES.repo} must be a real file`,
      {
        path: pathRepo,
        found: asEntryFoundText({ stat: statRepo, path: pathRepo }),
        hint: `rhachet derives it from the roles, so remove ${relative(input.repoPath, pathRepo)}, then rerun \`rhx init --hooks\``,
      },
    );

  // the keybindings source is read before any mutation, so an unexpected fault throws with the
  //   layout untouched
  //
  // .note = the read and the lay are not atomic: a home file that vanishes between them leaves a
  //   dead arrow, which the next findsert removes. claude reads a dead arrow as absent
  const keybindingsSource = join(
    input.home,
    '.claude',
    CLAUDE_KEYBINDINGS_FILENAMES.claude,
  );
  const keybindingsSourceState = getOneKeybindingsSourceState({
    source: keybindingsSource,
  });

  // no second answer lingers: drop each fork copy an earlier layout left behind
  delForkedSettingsCopies({ brainDir });

  // the one real file is always present, so a role init or a hook sync always finds it
  if (!statRepo) setFileAtomic({ path: pathRepo, content: '{}\n' });

  // the home link: the one name that holds this box's home path, so it stays out of git.
  //   a box with no grove drops it, so the chain ends inside the brain dir and no write
  //   through it can create the human's home settings
  mkdirSync(dirname(pathHome), { recursive: true });
  const effectsHome = isGrovePresent
    ? setArrow({
        name: CLAUDE_SETTINGS_FILENAMES.home,
        path: pathHome,
        target: groveSource,
      })
    : delEntryIfPresent({
        name: CLAUDE_SETTINGS_FILENAMES.home,
        path: pathHome,
        reason: 'grove absent',
      });

  // the grove arrows: our clear name to the home link (relative, so its bytes match on every
  //   box, grove or not), claude's fixed name to ours. both are tracked, so both stay put
  return {
    grove,
    keybindings: { source: keybindingsSource, state: keybindingsSourceState },
    effects: [
      ...effectsHome,
      ...setArrow({
        name: CLAUDE_SETTINGS_FILENAMES.grove,
        path: pathGrove,
        target: CLAUDE_SETTINGS_FILENAMES.home,
      }),
      ...setArrow({
        name: CLAUDE_SETTINGS_FILENAMES.claude,
        path: pathClaude,
        target: CLAUDE_SETTINGS_FILENAMES.grove,
      }),
      ...setKeybindingsArrows({
        brainDir,
        source: keybindingsSource,
        sourceState: keybindingsSourceState,
      }),
    ],
  };
};

/**
 * .what = what holds a name that must be a real file: the link target, a dir, or "not a file"
 * .note = the guard clauses name the two shapes a human meets; "not a file" covers the rest
 *   (a socket, a fifo, a device)
 */
const asEntryFoundText = (input: { stat: Stats; path: string }): string => {
  if (input.stat.isSymbolicLink())
    return `a symlink to ${readlinkSync(input.path)}`;
  if (input.stat.isDirectory()) return 'a dir';
  return 'not a file';
};

/**
 * .what = what the home holds at the keybindings name, read through links
 * .why = the arrows aim only at a readable file. an absent entry, a dead link, or a file parent
 *        reads as `absent` (statSync folds ENOENT and ENOTDIR into absence). a link loop or a
 *        denied read reads as `unreadable`: a bare claude on that box logs the fault and runs on
 *        defaults, so enroll does the same and never fails over an optional file
 * .note = `stat` needs no read permission on the file itself, so a file this process cannot read
 *   (mode 000, or one a `sudo claude` left root-owned) stats as a file. the read check after it
 *   catches that case, as EACCES
 * .note = any other fault is rethrown; it names no state of the human's file
 */
const getOneKeybindingsSourceState = (input: {
  source: string;
}): KeybindingsSourceState => {
  try {
    const stat = statSync(input.source, { throwIfNoEntry: false });
    if (!stat?.isFile()) return 'absent';
    accessSync(input.source, constants.R_OK);
    return 'file';
  } catch (error) {
    // the errno is read by shape, never by `instanceof Error`: a node fs error may come from
    //   another realm (a jest vm), where that check is false
    if (typeof error !== 'object' || error === null) throw error;
    const errno = 'code' in error ? error.code : null;
    if (errno !== 'ELOOP' && errno !== 'EACCES' && errno !== 'EPERM')
      throw error;
    return 'unreadable';
  }
};

/**
 * .what = findsert the keybindings arrows: `keybindings.json -> .home/.claude/keybindings.json`
 *         (relative) and `.home/.claude/keybindings.json -> ~/.claude/keybindings.json`
 * .why = claude reads `keybindings.json` from its config dir, and a clone spawns with this brain
 *        dir as that dir, so without the arrows a clone shows keys the human rebound or unbound
 * .note = laid only while the home file is a readable file (`getOneKeybindingsSourceState`: a dead
 *   link or a dir reads as absent, a link loop or a denied read as unreadable). no arrow is laid
 *   at an absent file, so a write through one at lay time cannot create the human's home file
 * .note = with no readable source file, only rhachet's own entries go: the home name sits in
 *   `.home/`, which the layout owns, so its entry is removed whole; at the top name only our arrow
 *   is removed, and a file or arrow a hand left there stays
 */
const setKeybindingsArrows = (input: {
  brainDir: string;
  source: string;
  sourceState: KeybindingsSourceState;
}): BrainDirSettingsLayoutEffect[] => {
  const pathTop = join(input.brainDir, CLAUDE_KEYBINDINGS_FILENAMES.claude);
  const pathHome = join(input.brainDir, CLAUDE_KEYBINDINGS_FILENAMES.home);

  // a source file: the home name aims at it, the top name aims at the home name
  if (input.sourceState === 'file') {
    mkdirSync(dirname(pathHome), { recursive: true });
    return [
      ...setArrow({
        name: CLAUDE_KEYBINDINGS_FILENAMES.home,
        path: pathHome,
        target: input.source,
      }),
      ...setArrow({
        name: CLAUDE_KEYBINDINGS_FILENAMES.claude,
        path: pathTop,
        target: CLAUDE_KEYBINDINGS_FILENAMES.home,
      }),
    ];
  }

  // no readable source file: drop rhachet's own entries, never one a hand left at the top name
  const reason =
    input.sourceState === 'unreadable'
      ? 'keybindings unreadable'
      : 'keybindings absent';
  return [
    ...delEntryIfPresent({
      name: CLAUDE_KEYBINDINGS_FILENAMES.home,
      path: pathHome,
      reason,
    }),
    ...delArrowIfOurs({
      name: CLAUDE_KEYBINDINGS_FILENAMES.claude,
      path: pathTop,
      target: CLAUDE_KEYBINDINGS_FILENAMES.home,
      reason,
    }),
  ];
};

/**
 * .what = remove an arrow only if it is ours: a symlink whose target is the one we lay
 * .why = a top-level name outside `.home/` may hold a file a hand put there; only our own arrow is
 *        ours to retire
 * .note = a real file, a dir, or an arrow aimed elsewhere is not rhachet's, so it stays
 */
const delArrowIfOurs = (input: {
  name: string;
  path: string;
  target: string;
  reason: BrainDirSettingsLayoutUnlinkReason;
}): BrainDirSettingsLayoutEffect[] => {
  const stat = lstatSync(input.path, { throwIfNoEntry: false });
  if (!stat?.isSymbolicLink()) return [];
  if (readlinkSync(input.path) !== input.target) return [];
  rmSync(input.path, { force: true });
  return [{ kind: 'UNLINKED', name: input.name, reason: input.reason }];
};

/**
 * .what = the names an earlier layout used to keep a replaced settings file aside
 * .note = `settings.forked.<iso>.json` and `settings.grove.forked.<iso>.json`, with an
 *   optional random suffix before `.json`
 */
const FORKED_SETTINGS_COPY_PATTERN = /^settings(\.grove)?\.forked\..+\.json$/;

/**
 * .what = remove each fork copy an earlier layout kept aside in this brain dir
 */
const delForkedSettingsCopies = (input: { brainDir: string }): void => {
  for (const name of readdirSync(input.brainDir)) {
    if (!FORKED_SETTINGS_COPY_PATTERN.test(name)) continue;
    rmSync(join(input.brainDir, name), { recursive: true, force: true });
  }
};

/**
 * .what = remove whatever holds one name under `.home/` — an arrow, a real file, or a dir
 * .why = `.home/` is the layout's own namespace, so with no source the name it would aim from goes
 * .note = an UNLINKED effect only when an arrow was removed: a real file at a home name with no
 *   source is a write that landed there, dropped without a row
 */
const delEntryIfPresent = (input: {
  name: string;
  path: string;
  reason: BrainDirSettingsLayoutUnlinkReason;
}): BrainDirSettingsLayoutEffect[] => {
  const stat = lstatSync(input.path, { throwIfNoEntry: false });
  if (!stat) return [];
  rmSync(input.path, { recursive: true, force: true });
  if (!stat.isSymbolicLink()) return [];
  return [{ kind: 'UNLINKED', name: input.name, reason: input.reason }];
};

/**
 * .what = findsert one symlink; a real file in its place is replaced, never kept
 * .note = a file or another arrow is swapped in one `rename(2)` (`setSymlinkSwapped`), so a
 *   concurrent reader meets either the old entry or the new arrow, never ENOENT. a dir cannot
 *   be renamed over, so it is removed first
 */
const setArrow = (input: {
  name: string;
  path: string;
  target: string;
}): BrainDirSettingsLayoutEffect[] => {
  const stat = lstatSync(input.path, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink() && readlinkSync(input.path) === input.target)
    return [];
  if (stat?.isDirectory()) rmSync(input.path, { recursive: true, force: true });
  setSymlinkSwapped({ path: input.path, target: input.target });
  return [{ kind: 'LINKED', name: input.name, target: input.target }];
};
