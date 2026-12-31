# F93 — each mech has a default budget, and a maximum no mech passes

- **amended by F296**: a third maximum, the repo's for one trigg; the lowest binds
- **amended by F295**: a key with no layer in front is the maximum
- **fork**: the budget of each one mech was one key with two senses: a default a named mech could pass, in a
  role's file; a cap none could pass, in the repo's. (a) keep one key; (b) split it into `default` and
  `maximum`, in both files
- **taken**: (b), ruled by the wisher (S113, S116)

  ```yaml
  budget:
    # every live run, added up: already a maximum, so one value
    sum: …
    per:
      # where a mech sets no value of its own
      default: …
      # no mech passes it, whatever it sets
      maximum: …
  ```

- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | which value a mech gets | the first one set: its trigg's, its skill's, the role's default, the repo's default | the nearest author knows it best |
  | which maximum applies | the lower of the role's and the repo's | each protects its own whole |
  | a mech past its own role's maximum | a package's build fails; elsewhere lowered to it, the key named (S154) | one author wrote both |
  | a mech past the repo's maximum | lowered to it, never refused | a role cannot know each repo (F20) |
  | only a `maximum` is set for a key | it is the value too; "no limit" is true only where neither is set (S154) | a written maximum always caps |
  | only a `default` is set | that file caps naught on that key; the other file's maximum and `budget.sum` still do | an absent cap is a choice |
  | a default above its maximum, or a maximum above `budget.sum` | a package's build fails; elsewhere lowered to the whole above it, the key named, `rhx init` exits 0 (S154) | a part fits its whole (`[i004]`) |
  | a mod in `.mods` that raises a mech past the role's maximum | it raises that maximum in the same mod, else the value is lowered to it and named; the repo's still caps it | a raise is said out loud |

- **what it buys**: a repo sets a tight default for roles that declare no budget, and a role that raised a key
  on purpose keeps it
- **rework**: clean — no budget is read yet
- **confidence**: 95% for the split; 80% for the table
- **where**: the yield, point 1; `[i003]`, `[i004]`, `g001`; `case=3`, `case=10`–`case=14`
- **supersedes**: F17 and F20 in part (one value per mech, per file)
- **verdict**: split ruled 2026-12-29 (S113); that a maximum always caps, ruled the same day (S154); the rest of the
  table best-guessed
