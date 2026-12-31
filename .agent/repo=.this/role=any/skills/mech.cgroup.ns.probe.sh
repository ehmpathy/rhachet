#!/usr/bin/env bash
######################################################################
# .what = probe whether an unprivileged run can be sealed in its cgroup
#         by a namespace, and whether a run's process births can be
#         counted exactly without root
#
# .why  = a process of the user may write itself into any node of the
#         user's own cgroup tree and so leave its run; a cgroup
#         namespace may forbid that. births have no cgroup counter; a
#         pid namespace's last pid, or the box-wide fork counter, may
#         stand in. each claim rests on this measure, not a guess
#
# usage:
#   rhx mech.cgroup.ns.probe
#
# guarantee:
#   - creates cgroups only under this user's delegated user@<uid>.service
#     subtree, in one probe dir, and removes every one at exit
#   - exit 0 = probe ran; each check prints its own verdict
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,20p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

# read the host's namespace gates
sysctl_or_absent() { [ -r "$1" ] && cat "$1" || echo "absent"; }
AA_USERNS=$(sysctl_or_absent /proc/sys/kernel/apparmor_restrict_unprivileged_userns)
CLONE_USERNS=$(sysctl_or_absent /proc/sys/kernel/unprivileged_userns_clone)
MAX_USERNS=$(sysctl_or_absent /proc/sys/user/max_user_namespaces)
UNSHARE_BIN=$(command -v unshare || echo "absent")

# find the delegated root of this user
SELF_CG=$(cut -d: -f3 /proc/self/cgroup)
UID_NOW=$(id -u)
case "$SELF_CG" in
  */user@"$UID_NOW".service/*) ;;
  *) echo "✋ ConstraintError: this shell is not under user@$UID_NOW.service" >&2; exit 2 ;;
esac
DELEG="/sys/fs/cgroup${SELF_CG%%/user@"$UID_NOW".service/*}/user@$UID_NOW.service"
PROBE="$DELEG/rhachet.mech.nsprobe.$$"
cleanup() {
  for cg in "$PROBE"/*/; do
    [ -d "$cg" ] || continue
    echo 1 > "$cg/cgroup.kill" 2>/dev/null || true
    sleep 0.1; rmdir "$cg" 2>/dev/null || true
  done
  rmdir "$PROBE" 2>/dev/null || true
}
trap cleanup EXIT
mkdir "$PROBE"; mkdir "$PROBE/a" "$PROBE/b"

# check: without a namespace, a run leaves its node by one write
ESC_BARE=$(sh -c 'echo $$ > "$1/cgroup.procs"; if echo $$ > "$2/cgroup.procs" 2>/dev/null; then echo escaped; else echo refused; fi' _ "$PROBE/a" "$PROBE/b")

# check: inside a user + cgroup namespace rooted at its node, the same write
NS_OUT=$(sh -c 'echo $$ > "$1/cgroup.procs"; exec unshare --user -c --cgroup sh -c '"'"'v=$(cat /proc/self/cgroup); if echo $$ > "$1/cgroup.procs" 2>/dev/null; then echo "escaped|$v"; else echo "refused|$v"; fi'"'"' _ "$2"' _ "$PROBE/a" "$PROBE/b" 2>&1)
NS_ESC=${NS_OUT%%|*}
NS_VIEW=${NS_OUT#*|}

# check: a pid namespace counts every birth of the run exactly
PIDNS_OUT=$(unshare --user -c --pid --fork sh -c 'i=0; while [ $i -lt 20 ]; do /bin/true; i=$((i+1)); done; cat /proc/sys/kernel/ns_last_pid' 2>&1)

# check: the box-wide fork counter, before and after 20 forks
p0=$(awk '$1=="processes"{print $2}' /proc/stat)
i=0; while [ $i -lt 20 ]; do /bin/true; i=$((i+1)); done
p1=$(awk '$1=="processes"{print $2}' /proc/stat)
BOX_FORKS=$((p1 - p0))

# cost: unshare per run, against a bare run
now_us() { local t=${EPOCHREALTIME/./}; echo "$t"; }
t0=$(now_us); for _ in $(seq 50); do /bin/true; done; t1=$(now_us)
BARE=$(( (t1 - t0) / 50 ))
t0=$(now_us); for _ in $(seq 50); do unshare --user -c --cgroup /bin/true 2>/dev/null; done; t1=$(now_us)
NS_COST=$(( (t1 - t0) / 50 ))

echo "🐢 shell yeah"
echo ""
echo "🐚 mech.cgroup.ns.probe"
echo "   ├─ host gates"
echo "   │  ├─ apparmor_restrict_unprivileged_userns = $AA_USERNS"
echo "   │  ├─ unprivileged_userns_clone = $CLONE_USERNS"
echo "   │  ├─ max_user_namespaces = $MAX_USERNS"
echo "   │  └─ unshare = $UNSHARE_BIN"
echo "   ├─ a run that writes itself into a peer node"
echo "   │  ├─ no namespace = $ESC_BARE"
echo "   │  ├─ in a cgroup namespace = $NS_ESC"
echo "   │  └─ its own view of its cgroup = $NS_VIEW"
echo "   ├─ births, 20 forks of /bin/true"
echo "   │  ├─ pid namespace last pid = $PIDNS_OUT"
echo "   │  └─ box-wide fork counter delta = $BOX_FORKS"
echo "   └─ cost per run, µs"
echo "      ├─ bare = $BARE"
echo "      └─ unshare user + cgroup = $NS_COST (+$((NS_COST - BARE)) over bare)"
