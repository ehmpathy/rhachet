# F7 — the strike gate ships as the suites prove, the #860 leans are not applied

## .the fork
- (a) ship the strike rule nheuron's suites pin: cpu pressure `some avg10 >= 25` with a 5x wall escape, load1 >
  cores excuses a cpu breach, 5% share, wall/cpu ratio 2
- (b) apply the #860 leans the code never took (`max(avg10, avg60) >= 10%`, or load1/cores for the wall gate)

## .taken
(a). the wish bounds this pr to the behavior the suites prove; a lean with no suite and no measured read behind
it is a behavior change with no proof. one live read showed avg10 77.05 vs avg60 75.49 at load1 61.7: avg10 is
noisy, but the read does not say which gate is right. a dream records the lean with that read.

## .rework
clean: one pure verdict transformer owns the gate.

## .confidence
75%.

## .verdict
open
