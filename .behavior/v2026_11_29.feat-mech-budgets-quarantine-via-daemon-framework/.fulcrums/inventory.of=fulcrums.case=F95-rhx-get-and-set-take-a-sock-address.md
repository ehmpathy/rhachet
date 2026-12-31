# F95 — `rhx get` and `rhx set` take a `sock://` address

- **fork**: the short form of a sock's event commands. (a) none; (b) `rhx socks get --from <source>`, which
  already means "list the socks" one level up; (c) `rhx get sock://<source>` and `rhx set sock://<source>`
- **taken**: (c), proposed by the wisher (S115)

  | short | full |
  |---|---|
  | `rhx get sock://github.events --output echo` | `rhx roles triggs socks event get --from-sock github.events --output echo` |
  | `rhx set sock://github.events --what @stdin` | `rhx roles triggs socks event set --into-sock github.events --what @stdin` |

- **`get` and `set` are reserved at the top level**, as `keyrack`, `clone`, and `help` are. a skill named
  exactly `get` or `set` runs by `rhachet run --skill get`; a longer name (`get.package.docs`) is untouched
- **best-guessed within it**

  | point | guess | why |
  |---|---|---|
  | what follows `sock://` | the stream's name, `github.events`; naught else, since a stream has no owner (F110) | whom an event is for stays in `--for-tree` and `--for-clone` (F121): a tree in a uri was tried and dropped (S66, F45) |
  | what a declaration's `source` uses | the short form alone; the full one is a fault that prints the short one | one form to read and to grep |
  | another scheme | `cron://` reads a schedule (F102); any other is refused, with those two named | none has a need yet; the words leave room |
  | one implementation | both reach the same command | they cannot drift |

- **rework**: clean — a route in `bin/rhx`
- **confidence**: 90% for the form; 80% for the table
- **where**: `g007`; the sock catalog; `rule.require.literal-commands-in-declarations`; each sock sample
- **verdict**: the form ruled 2026-12-29 (S115); the table best-guessed
