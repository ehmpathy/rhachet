# F23 — the rebind notice is locked per line, not as a whole-stream snap

- fork: snap the whole enroll pty stream around the rebind notice at acceptance, or assert each notice line exactly and snap the shape at unit grain
- taken: per line. the notice rides a live pty, and the bytes around it are the brain-cli's boot screen, which varies with the pty's pace. a whole-stream snap would flake on bytes rhachet does not own. each line is asserted exactly at acceptance ([case2] [t1]); the shape is snapped at unit grain (`asCloneBrainPinRebindLines.test.ts`); the json handoff (`pinLeftBehind`) is asserted at acceptance
- rework: clean; a snap that masks the boot screen could be added beside the line asserts
- confidence: 85%; a mask over the boot screen is possible, but it would lock rhachet to the brain-cli's screen shape
- where: 5.1 execution, peer round i007, enroll-impl-behavior-intent nitpick.3
- verdict: open
