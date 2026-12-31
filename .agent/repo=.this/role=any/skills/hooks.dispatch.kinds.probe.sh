#!/usr/bin/env bash
######################################################################
# .what = time one no-op hook by each way a role may declare it
#
# .why  = "a hook that calls `rhx <skill>` costs what `bash <file>` costs,
#         since the dispatcher sources both" is a claim a build refusal
#         rests on, so it is measured, never assumed
#
# usage:
#   rhx hooks.dispatch.kinds.probe [--runs 40]
#
# guarantee:
#   - writes only to a temp dir of its own, removed on exit
#   - interleaves the ways, so a change in the box's load falls on each alike
#   - prints the median and the p90 of each way, in ms
######################################################################
set -euo pipefail

RUNS=40
while [[ $# -gt 0 ]]; do
  case "$1" in
    --runs) RUNS="$2"; shift 2 ;;
    --skill|--repo|--role) shift 2 ;;
    --) shift ;;
    *) echo "✋ ConstraintError: unknown argument $1" >&2; exit 2 ;;
  esac
done

DISPATCH="$PWD/bin/hooks.dispatch.sh"
RHX="$PWD/node_modules/.bin/rhx"
DIR=$(mktemp -d)
trap 'rm -rf "$DIR"' EXIT

# one no-op skill, in a role dir of a repo of its own, so `rhx` can find it too
SKILL=".agent/repo=.this/role=any/skills/noop.sh"
mkdir -p "$DIR/.agent/repo=.this/role=any/skills"
printf '#!/usr/bin/env bash\nexit 0\n' > "$DIR/$SKILL"
chmod +x "$DIR/$SKILL"
cd "$DIR"
git init -q .

# one manifest per way: the same file, declared as each kind
genManifest() {
  local kind="$1" path="$2" frame="$3" command="$4"
  printf '# rhachet hooks.dispatch manifest v1\n' > "$DIR/$kind.manifest"
  printf 'Stop\x1f*\x1f10\x1frepo=.this/role=any\x1f%s\x1f%s\x1f%s\x1f\x1f%s\x1f\n' "$kind" "$path" "$frame" "$command" >> "$DIR/$kind.manifest"
}
genManifest shell "$SKILL" '' "bash $SKILL"
genManifest rhx-skill "$SKILL" 'run solid skill' "./node_modules/.bin/rhx noop"
genManifest foreign '' '' "$RHX noop"

# time one call, in microseconds, and append it to that way's list
timeOne() {
  local list="$1"; shift
  local since="$EPOCHREALTIME" code=0
  "$@" < "$DIR/payload" > "$DIR/last.out" 2>&1 || code=$?
  local until="$EPOCHREALTIME"
  [[ "$code" == 0 ]] || { echo "💥 MalfunctionError: $list exited $code" >&2; cat "$DIR/last.out" >&2; exit 1; }
  echo $(( ${until/./} - ${since/./} )) >> "$DIR/$list.list"
}
printf '{"hook_event_name":"Stop"}' > "$DIR/payload"

for (( i = 0; i < RUNS; i++ )); do
  timeOne shell bash "$DISPATCH" "$DIR/shell.manifest" Stop
  timeOne rhx-skill bash "$DISPATCH" "$DIR/rhx-skill.manifest" Stop
  timeOne foreign bash "$DISPATCH" "$DIR/foreign.manifest" Stop
done

echo "🔭 one no-op hook, $RUNS runs of each, load $(cut -d' ' -f1 /proc/loadavg)"
for way in shell rhx-skill foreign; do
  sort -n "$DIR/$way.list" | awk -v way="$way" -v n="$RUNS" '
    { v[NR] = $1 / 1000 }
    END { printf "   ├─ %-10s median %.1f ms · p90 %.1f ms\n", way, v[int((n + 1) / 2)], v[int(n * 0.9)] }'
done
echo "   └─ shell = bash <file> · rhx-skill = rhx <skill>, as init declares it · foreign = a true rhx start"
