# F5 — the picker gap is accepted

- **the fork**: accept that `/resume` and `--continue` see only raw sessions, or keep the picker whole (a stub file per session, or inflate every session the picker might show)
- **taken**: accept it. a stub would be loaded as the session itself (q3), and a pre-inflate of all sessions undoes the bytes back
- **rework**: dirty. callers and humans learn that old sessions are reached by id. a later change to a whole picker would move that habit
- **confidence**: 85%. below 93% because the picker's file filter is read from strings, not run
- **where**: `1.vision.yield.md` `.evaluation`; `case=5`
- **verdict**: open — flagged for the wisher at the end, since its rework is dirty
