---
rework: clean
revoke: two-way
---

# F429: the manifest's head line still says `rhx init --hooks`

- **the fork**: `--hooks` is no longer needed, and each hint says `rhx init` now. the manifest's first line names the older command, and the dispatcher compares that line whole
- **taken**: that line stays. it is a version mark, and a tracked file: with another text, two versions of rhachet in one repo would each write the other's file anew
- **weighed**: the new text, and a dispatcher that reads both. it buys nicer words in a line few read
- **its limit**: whoever does as it says is told that `--hooks` is no longer needed, and gets what they came for
- **confidence**: 90%
- **where**: `HOOK_DISPATCH_MANIFEST_HEAD`
- **verdict**: null
