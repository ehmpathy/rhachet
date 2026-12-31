# a005 — the brain-cli keeps its hook contract

## .claim

the brain-cli runs each hook as a child process, waits for its exit, and denies a `PreToolUse`
call on exit 2.

## .evidence

claude code's hooks docs; every guard hook in this repo already rests on exit 2 = deny
(`rule.require.qualified-error-headers`)

## .strength

strong: a published contract of the supplier

## .blast radius

a changed contract would let a cancelled guard (a hook on `hook://brain.onTool` with `when: before`) allow the call it
guards (`[i016]`)

## .on break

surfaced: an acceptance test spawns the brain-cli with a guard cancelled at its breach, and
asserts the call is denied

## .review-by

each brain-cli major release
