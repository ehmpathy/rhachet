# S64 — the address carries no tree convention

## .said

yeah i guess i wonder whether we need an absolute filepath here actually; [quotes the open question: is
the `tree=<tree>` value the tree's slug or its path? the proposal used the slug the phone registry
keeps, so the uri never carries a filesystem path]

cause rhachet shouldn't know about any tree repo storage convention

no two forms. only one form. absolute path; [quotes the two drafted forms:
`socket://[grove=local/]tree=@this[/clone=@:<clone>]/.socks/repo=<repo>/role=<role>/<name>.sock` and
`socket:///<absolute path to the .sock file>`]

we just need to be able to specify a relative path from the gitroot in the socket addresses ideally too

## .settled

rhachet knows no convention for where trees live on a box and keeps no tree registry. a tree is named
by a dir the sender brings: absolute, or relative to the gitroot. one address form, never two.

## .landed

| where | what |
|---|---|
| the sock catalog | `--for-tree <dir>`, relative or absolute; absent → the gitroot of the cwd; no registry |
