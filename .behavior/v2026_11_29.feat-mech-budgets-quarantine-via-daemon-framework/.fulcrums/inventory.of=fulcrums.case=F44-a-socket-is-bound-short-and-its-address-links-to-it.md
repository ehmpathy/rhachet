# F44 — a socket is bound short, and its address links to it

- **fork**: a unix socket path fits 107 bytes on linux, and a worktree's path alone can pass it (this one is 99).
  (a) hash the path into a short dir (`@unix/<hash>`); (b) bind and connect through the socket's dir with a short
  relative name; (c) bind a short path in the user's runtime dir, and make the address a link to it
- **taken**: (c). `.agent/.socks/<source>.sock` stays the one address a human sees, as a link. the os binds
  `$XDG_RUNTIME_DIR/<unit>.sock`, mode 0600. the unit's name is already unique per worktree and stream. the send verb
  follows the link
- **why not (b)**: the os binds the socket, not rhachet, and systemd refuses a long `ListenStream=`
- **probed**, `rhx mech.sock.path.probe`, systemd 255:

  | way | result |
  |---|---|
  | bound at the long address | refused: the unit does not load |
  | bound short, linked by `Symlinks=` | active, mode 600; events reach a run by the short path, by the followed link, and by the address relative to the worktree |
  | a connect to the whole long address | fails, `ENOENT` |
  | after a stop | the link and the socket both stay, so the reap removes them |

- **the cost**: a raw client connects from the gitroot, or follows the link first
- **rework**: clean — inside the unit and the send verb
- **confidence**: 90% — probed, on one systemd version
- **where**: the sock brief; the vision's sock section
- **verdict**: best-guessed
