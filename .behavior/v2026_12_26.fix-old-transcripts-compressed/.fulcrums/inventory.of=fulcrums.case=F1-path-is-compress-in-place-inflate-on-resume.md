# F1 — the path: compress in place, inflate on resume

- **the fork**: #937 lists three paths: (1) per-file `.jsonl.zst`, inflated on demand; (2) one shared archive per box, with an index; (3) a transparent-compression filesystem
- **taken**: (1). it needs no second store, no index, and no host change, and one damaged file costs one session
- **rework**: clean. (2) could later absorb the `.zst` files as they stand
- **confidence**: 88%. below 93% because the resume proof is not yet run
- **where**: `1.vision.yield.md` `.the decision`
- **verdict**: open
