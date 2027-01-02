---
rework: clean
revoke: two-way
---
# F424: a package's `mech.yml` written by hand is refused, sound or not

- **fork**: an author writes `mech.yml` by hand in a package role, where introspect would write it from the build. write over
  it, leave it, or refuse
- **taken**: refuse, and say where its text goes: the `mech` of the role's build. a file that introspect wrote is told by its head line
- **weighed**: to write over it loses an author's work; to leave it ships two answers to one question
- **what follows**: `[g008]`'s "a `mech.yml` that will not parse" can't occur in a package but by hand, so this line has its place
- **also**: `roles boot --manifest` as a hook is a plain command, no skill, so it is refused by F303. the test package
  `with-roles-package` had one, and now calls a skill
- **confidence**: 80%
- **where**: `getOneMechFileByHand`, `setMechFileOfRole`; `[g008]`
- **verdict**: null
