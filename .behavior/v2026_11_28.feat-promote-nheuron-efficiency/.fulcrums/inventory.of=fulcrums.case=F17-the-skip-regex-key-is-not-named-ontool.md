# F17 — the skip regex key is not named `onTool`

## .the fork
- (a) keep the patch's `onTool: '<ERE>'`, a regex the raw payload must fit, else the rule is skipped
- (b) name it apart from the event: `fits: '<ERE>'`

## .taken
(b). in this repo `onTool` already names a brain event: the `onTool` key of `hooks.yml`, the `BrainHookEvent`
value, and (with F16) the first word of an `on:` line. in the patch the same word names a payload regex. one word
for two concepts in one contract is the overload `rule.forbid.domain-term-ambiguity` blocks; a role author who
reads `on: onTool Write` beside `onTool: '"file_path"'` cannot tell the two apart. `fits` says what the regex
does to the payload, and pairs with the ledger cut it produces (a misfit). a rename, named in the pr body; the
nheuron suites' asserts move with it, and each pinned stderr line that says `onTool` says `fits` instead.

## .rework
clean before release: one parser key, one dispatcher field, one string in each refusal.

## .confidence
55%. the word is a best guess; the overload is not. the commander may pick another word; the rename stands
either way.

## .where
`case=1`, `case=4`, the gallery's dispatcher and init refusals.

## .verdict
open
