# bundle optimization status

## .what

tracks bundle size optimizations for CLI latency reduction.

## .current state

two bytecode bundles on the one pinned bun (`bun build --target=bun --bytecode`, no `--compile`). a release adds ~15MB; the `--compile` binaries added ~231MB (~262MB per #936), since each embedded a whole bun runtime.

| bundle | modules | size (js + jsc + map) | notes |
|--------|---------|-----------------------|-------|
| `run.bun.rhachet-run` | 236 | ~3.5MB | run command only |
| `run.bun.rhachet-roles` | 536 | ~12.2MB | roles commands; `js-tiktoken` external (it was 5.6MB of 7.0MB of js) |

latency, measured 2026-12-26 with `perf.test.sh --measure` (mean, σ): `run --skill say-hello` bundle 147ms (19) vs `.bc` 141ms (25); `roles boot` bundle 708ms (48) vs `.bc` 714ms (46); `roles boot` output byte-identical. through the dispatcher, the pinned-bun resolve costs within noise of a bare bash exec (177ms vs 176ms) because it forks no process: a `$(...)`, `wc`, or `uname` there cost ~40ms per call.

## .completed optimizations

### ✅ date-fns tree-shake (-362 modules)

**before**: date-fns (302 files) was bundled via `@ehmpathy/uni-time`

**solution**: cutover to `iso-time` which uses scoped imports:
- scoped imports allow bun to tree-shake unused date-fns modules
- rhachet-roles: 681 → 319 modules (53% reduction)
- rhachet-all: 855 → 513 modules (40% reduction)

### ✅ shell dispatcher (-200ms actual)

**before**: `bin/run` was symlink to `run.bun.dispatcher.bc` (~102MB bun binary)

**solution**: `bin/run` → `run.bun` (shell script) that routes to specialized binaries:
- `run` command → `run.bun.rhachet-run.bc` (151 modules)
- `roles` commands → `run.bun.rhachet-roles.bc` (319 modules)
- other commands → `run.bun.rhachet-all.bc` (513 modules)

**measured improvement**:
- run --skill: 36ms mean (was ~270ms via old dispatcher)
- roles boot: 42ms mean (was ~600ms via old dispatcher)

## .queued optimizations

### dedupe type-fns (-20ms, -80 modules)

**problem**: multiple versions bundled

**fix**:
```bash
pnpm dedupe
# or add resolutions in package.json
"resolutions": {
  "type-fns": "1.21.0"
}
```

## .performance test results

all 6 tests pass with lowered thresholds (after shell dispatcher):

| command | pattern | threshold | actual | status |
|---------|---------|-----------|--------|--------|
| run --skill | collocated | <150ms | ~36ms | ✅ |
| run --skill | published | <150ms | ~36ms | ✅ |
| roles boot | collocated | <250ms | ~69ms | ✅ |
| roles boot | published | <250ms | ~69ms | ✅ |
| roles init --command | collocated | <250ms | ~69ms | ✅ |
| roles init --command | published | <250ms | ~69ms | ✅ |

## .skills for investigation

```bash
# show deps in specific bundle
./.agent/repo=.this/role=any/skills/show.bun.deps.sh

# show import chain for specific package
pnpm why date-fns

# check for duplicates
pnpm dedupe --check
```
