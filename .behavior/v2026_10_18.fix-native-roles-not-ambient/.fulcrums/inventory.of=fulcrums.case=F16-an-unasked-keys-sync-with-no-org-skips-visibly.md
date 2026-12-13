# F16: an unasked keys sync with no detectable org skips visibly

## .the fork

F10 syncs the keyrack manifest on every init. the manifest write needs an org, and the org is
detected from `package.json` only. a repo with a keyed role and no detectable org now meets that
refusal on every init, where before it met it only on `--keys`.

- (a) refuse on every init (exit 2) until the human runs `keyrack init --org`
- (b) skip the unasked sync with a visible branch that names the fix; `--keys` still refuses loud

## .taken

(b). the precondition is checked before the write (no caught error), and the tree prints
`skipped, no org detectable from package.json` with the exact command. a repo that never asked for
keys keeps a green init, and an explicit ask is never silently skipped.

## .rework

clean — one guard in `setKeyrackForRecord`.

## .confidence

75% — a keyed role then boots with no keyrack manifest until the human acts; the skip line is the
only signal. (a) is the stricter read of F10.
