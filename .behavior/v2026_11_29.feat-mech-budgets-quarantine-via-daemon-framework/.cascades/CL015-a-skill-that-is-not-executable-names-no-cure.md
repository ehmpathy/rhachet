---
from: self
repo: ehmpathy/rhachet
task: null
hazardous: no
pointless: no
bothersome: no
---

# a skill that is not executable names no cure

a skill of a repo's own that was made in an editor has no executable bit. `rhx <skill>` then ends with bash's own `Permission denied`, exit 126,
and no word on what to do. a role package has this checked at its build, by `findNonExecutableShellSkills`; a repo's own role has no build, so
no one tells its author.

it was so before mechs, and no promise of theirs is on it: the skill never starts, so naught is measured wrong, and no one is struck.

**where**

- `src/domain.operations/manifest/findNonExecutableShellSkills.ts`, what a package's build asks
- `src/infra/filesystem/isFileExecutable.ts`, what a boot asks
- `rhx <skill>`, which asks neither

**the shape of the repair**

- where the file that was found is not executable, refuse with a `ConstraintError` and exit 2, and name the cure: `chmod +x <path>`
- ask it where the skill is found, so that a call, a hook, a cron, and a sock all get it
- clamp: a blackbox case with such a skill, which asserts the exit and the command
