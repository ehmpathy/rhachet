# S83 — init installs every trigger kind by default

## .said

also, we should drop the --hooks --crons --socks flag and just say default --mech = hooks,crons,socks and allow folks to say rhx init --mechs -hooks or -crons,-socks if they want to customize

## .settled

`rhx init` installs every trigger kind by default: `--mechs` defaults to `hooks,crons,socks`. the
per-kind flags `--hooks`, `--crons`, `--socks` leave the surface. a caller who wants fewer names
the kinds to drop, in the same delta form `--roles` takes: `--mechs -hooks`, or
`--mechs -crons,-socks`.

## .landed

| where | what |
|---|---|
| F59 | the flag shape, and the sub-guesses it leaves |
| the vision, the cases, the invariants and guarantees, the mech catalogs, the views | `rhx init` in place of `rhx init --hooks --crons --socks` |
