# F15: a hook load fault fails init, even on a bare init

## .the fork

F10 syncs hooks on every init, so a role package whose hooks cannot be loaded now meets every init,
where before it met only `--hooks`.

- (a) the fault stays loud: the tree names it and init exits 1
- (b) a bare init downgrades the fault to a warn and exits 0; `--hooks` keeps exit 1

## .taken

(a). a role whose hooks cannot be read boots without its guards, so the session it enrolls runs
unguarded with no signal. the fault is the one moment a human can see it. the cost lands on test
fixtures that declared a manifest with no `dist/` entry; each healthy fixture now ships a real
`dist/index.js`, and the broken-import fixture asserts exit 1.

## .rework

clean — one exit condition in `invokeInit`, and the case3 assertions in `init.acceptance`.

## .confidence

80% — a repo with a stale or half-built role package used to init green and now exits 1 until the
package is rebuilt. that is the right signal, but it is a new red for a bare `rhx init` in prepare.

## .verdict

settled by the director, 2026-12-13: fail loud over a hidden half-wire; concur.