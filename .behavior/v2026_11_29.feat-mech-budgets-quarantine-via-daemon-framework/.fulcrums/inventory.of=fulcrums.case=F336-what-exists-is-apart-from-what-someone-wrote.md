---
rework: clean
revoke: two-way
---
# F336 — what exists is apart from what someone wrote

- **fork**: a skill's budget, as a role writes it, and the skill itself: one object, or two?
  - (a) one: `RoleSkill` with optional keys. so a budget that is absent may mean "none", "not read yet", or "a typo"
  - (b) two: `RoleSkill` and `RoleTrigg` are what a role has, each key always there; a `…Manifest…` is what an author wrote, sparse, and it may have faults
- **taken**: (b), ruled by the wisher (S172)
  - one pure way from the second to the first: `asRoleMechsOfManifest`
  - a role's build has one key, `mech`, of the very shape of `mech.yml`. so the build prints it as it stands, and no second list of keys can drift from the first
  - a repo's file names triggs and no skill, so there is a `RepoMechManifestTrigg`, and no peer of it for a skill
  - `RoleSkillFound`, four keys of `RoleSkill`, is what `rhx <skill>` works with: it finds a file, and reads no manifest
- **best-guessed within it**: `RoleManifest` already has the paths of a role's files, and a `Role` must stay one wherever a `RoleManifest` is asked for. so the path of `mech.yml` is `mechFile?: { uri }` there, since `mech` is taken, with another shape. 85%: two words for one file, but only our own code reads that one
- **the rung**: reuse, of the one shape `mech.yml` has
- **what it costs**: two shapes per concept, and the step between them
- **amends**: F103, F167. **supersedes**: F137
- **confidence**: 96%, ruled but for `mechFile`
- **where**: blueprint, contracts 1, 3, 4, 5, codepath g; `1.vision.domain.object=RoleSkill.md`, `1.vision.domain.object=RoleTrigg.md`
- **verdict**: ruled 2026-12-30
