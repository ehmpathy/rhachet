# F92 — `roles cost` shows boot and mechs, and each half has its own command

- **fork**: how a role's two costs are read. (a) `roles cost` for boot and `roles mech cost` for mechs;
  (b) `roles cost` alone, for both; (c) `roles cost` for both, `roles boot cost` and `roles mech cost` for
  one each
- **taken**: (c), ruled by the wisher (S111)

  ```
  rhx roles cost         # both
  rhx roles boot cost    # the boot alone
  rhx roles mech cost    # the mechs alone
  ```

- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | `--since` | the mech half alone; `roles boot cost` refuses it | a boot's cost is a size, not a history |
  | the stop hook | calls `roles boot cost` | it checks the boot alone; a mech is stopped as it runs |
  | a hook installed as `roles cost --all --when hook.onStop` | still checks the boot alone | published roles call it today |
  | `rhx roles boot` | unchanged: it prints a role's boot; `cost` is its subcommand | each boot hook calls it |

- **rework**: clean — command names; the mech half is not built
- **confidence**: 95% for the three commands; 85% for the table
- **where**: the yield, `.the verbs`; `g004`; `define.the-cli-nests-as-the-domain-does.md`; the root catalog
- **verdict**: ruled 2026-12-28 (S111); the table best-guessed
