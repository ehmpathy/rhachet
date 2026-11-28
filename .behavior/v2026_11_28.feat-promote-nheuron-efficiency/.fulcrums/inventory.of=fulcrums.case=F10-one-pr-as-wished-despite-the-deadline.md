# F10 — one pr as wished, despite the deadline

## .the fork
- (a) one pr with all twelve lines, as the wish says
- (b) split along the dependency chain (event wires → parser + ledger → quarantine → the rest) to meet the
  4-hour shipgate with less

## .taken
(a). the wish fixes one pr, and its lines interlock: line 1's `onTool`/`deny` keys reach the dispatcher only
through line 2's parser; line 5's safety default is line 4's marker; line 12 amends line 4. the source is ~12k
patch lines, mostly bash rebuilt under F8. the 4-hour shipgate is at risk; the vision says so, and the
execution stone orders work by that chain so the pr is coherent at each commit.

## .rework
clean: the chain order makes a later split a matter of branch cuts.

## .confidence
65%. the low part is the deadline, not the shape.

## .verdict
open
