# F04: the fall to jit prints naught

- **the fork**: (a) silent fall to `run.jit` · (b) a one-line stderr notice that names the fix
- **taken**: (a)
- **why**: the fast path fires from a SessionStart hook on every session; a notice there would repeat every session for a defect the human cannot always fix (a blocked postinstall). output stays correct either way
- **rework**: clean — one `echo >&2` line
- **confidence**: 80% — a stderr-only notice may be cheap enough to want
- **where**: `bin/run.bun`
- **verdict**: —
