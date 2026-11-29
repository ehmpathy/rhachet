# F40 — the efficiency pr writes the stock tail line for a deny

## .the fork

a `deny:` line written by the dispatcher in-process prints its tail as
`🪝 hooks.dispatch <event> blocked by <path> (deny)`. the stock hook, run as a process, prints the
same line with no ` (deny)`.

- **taken**: the efficiency pr (#853) prints the stock tail, byte for byte, so a deny changes no
  output; the ` (deny)` suffix moves to the effect pr of #880, beside the other new dispatcher text
- **other**: keep ` (deny)` in the efficiency pr, as a trace a human can read

## .why taken

an efficiency pr changes no output. the suffix is new text on stderr, so it is an effect, however
small. the trace already names a deny under `RHACHET_HOOKS_DISPATCH_TRACE`.

## .rework

clean: one string, one snapshot line.

## .confidence

80%.

## .where

`bin/hooks.dispatch.sh`, the deny branch, in the split of pr 875.
