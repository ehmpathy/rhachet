# F3 — a suggestion must parse; it need not name a live clone

## .the fork

the wish: "no refusal suggests an address that also fails". "fails" can mean fails to parse, or fails to find a clone.

- (a) every suggestion parses (a unit clamp); the lookup refusal, which already suggests `rhx clone list`, owns the "no clone answers" case
- (b) the wrong-grain refusal looks up `@:<body>` and suggests it only when a clone answers

## .taken, why

(a). `asCloneRef` is a pure transformer; (b) puts a disk read inside a parse, against `define.domain-operation-grains`. the defect #907 names was a suggestion that the grammar itself could never honor (`@:self` for the caller); (a) closes that class. `@driver` → `@:driver` is a fair guess that may miss, and its miss lands on a refusal that lists clones, not on another guess.

## .rework, why clean

(b) adds one lookup in `invokeCloneSay`/`invokeCloneGet` before the wrong-grain throw; no contract changes.

## .confidence, why not higher

75%. the wish's words read strict; the wisher may mean (b).
