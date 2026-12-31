#!/usr/bin/env bash
######################################################################
# .what = prove which way to shut a keeper's box keeps it shut, and
#         what the kernel's cpu wait figure counts
#
# .why  = a quarantine must end a kept container and keep it ended, though
#         docker was told to restart it always. four ways could do it, and
#         only a real docker says which ones do
#
# usage:
#   rhx mech.keeper.shut.probe                    all five ways, ~2 min
#   rhx mech.keeper.shut.probe --way slicemask    one: freeze, descendants, tasks, mask, slicemask
#
# guarantee:
#   - starts and removes only containers it names rhachet-shut-probe-*
#   - pulls no image: it uses one the box already has, else exit 2
#   - exit 0 = probe ran, each verdict printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --way) WAYS="$2"; shift 2 ;;
    --help|-h) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

if ! docker info > /dev/null 2>&1; then
  echo "✋ ConstraintError: docker does not answer this user" >&2
  echo "   └─ fix: start docker, or add the user to its group" >&2
  exit 2
fi

BASE="rhachet-shut-probe-$$"
USED=()
cleanup() {
  local slice
  for slice in "${USED[@]}"; do
    timeout 10 systemctl --user thaw "$slice" > /dev/null 2>&1 || true
    timeout 10 systemctl --user unmask "$slice" > /dev/null 2>&1 || true
    timeout 20 docker rm -f "$BASE-${slice%.slice}" > /dev/null 2>&1 || true
    timeout 10 systemctl --user stop "$slice" > /dev/null 2>&1 || true
    timeout 10 systemctl --user revert "$slice" > /dev/null 2>&1 || true
  done
  return 0
}
trap cleanup EXIT

# find an image on the box that has a shell
IMAGE=""
while read -r candidate; do
  if timeout 20 docker run --rm --pull never --network none --entrypoint sh "$candidate" -c 'exit 0' > /dev/null 2>&1; then
    IMAGE="$candidate"
    break
  fi
done < <(docker images --format '{{.Repository}}:{{.Tag}}' | grep -v '<none>' | head -8)
if [ -z "$IMAGE" ]; then
  echo "✋ ConstraintError: no local image has a shell, and this probe pulls none" >&2
  exit 2
fi

status_of() { timeout 10 docker inspect --format '{{.State.Status}}, restarts {{.RestartCount}}' "$1" 2> /dev/null || echo 'no answer in 10s'; }
procs_in() { cat "$1"/cgroup.procs "$1"/*/cgroup.procs 2> /dev/null | wc -l; }

# trial: a restart-always container in a capped slice; shut it one way, watch, open it, start it
trial() {
  local way="$1" slice="rhachetshut$$$1.slice" name node pid cg said took begun
  name="$BASE-${slice%.slice}"
  USED+=("$slice")
  systemctl --user set-property "$slice" MemoryMax=64M TasksMax=32 > /dev/null 2>&1
  docker run -d --pull never --network none --restart always --name "$name" --cgroup-parent "$slice" \
    --entrypoint sh "$IMAGE" -c 'while :; do sleep 1; done' > /dev/null 2>&1
  sleep 1
  pid=$(docker inspect --format '{{.State.Pid}}' "$name" 2> /dev/null || echo 0)
  if [ "${pid:-0}" -le 0 ]; then echo "   ├─ $way = never started"; return 0; fi
  cg=$(cut -d: -f3 "/proc/$pid/cgroup")
  node="/sys/fs/cgroup${cg%/*}"

  # shut, by the way under trial
  case "$way" in
    freeze) said=$(timeout 10 systemctl --user freeze "$slice" 2>&1) ;;
    descendants) said=$({ echo 0 > "$node/cgroup.max.descendants"; } 2>&1) ;;
    tasks) said=$(timeout 10 systemctl --user set-property --runtime "$slice" TasksMax=0 2>&1) ;;
    mask) said=$(timeout 10 systemctl --user mask --runtime "${cg##*/}" 2>&1) ;;
    slicemask)
      begun=$(date +%s%N)
      said=$(timeout 10 systemctl --user mask "$slice" 2>&1)
      timeout 10 systemctl --user stop --no-block "$slice" 2>&1
      ;;
  esac
  echo 1 > "$node/cgroup.kill"
  if [ "$way" = slicemask ]; then
    while [ -d "$node" ] && [ $((($(date +%s%N) - begun) / 1000000)) -lt 10000 ]; do sleep 0.02; done
    said="$said, node gone after $((($(date +%s%N) - begun) / 1000000)) ms"
  fi

  echo "   ├─ $way"
  echo "   │  ├─ shut said = ${said:-naught}"
  sleep 3
  echo "   │  ├─ after 3s = $(status_of "$name"), processes $(procs_in "$node")"
  sleep 12
  begun=$(date +%s%N)
  said=$(status_of "$name")
  took=$((($(date +%s%N) - begun) / 1000000))
  echo "   │  ├─ after 15s = $said, processes $(procs_in "$node"), docker answered in ${took} ms"
  echo "   │  ├─ its node = $([ -d "$node" ] && echo "there, max.descendants $(cat "$node/cgroup.max.descendants"), frozen $(cat "$node/cgroup.freeze")" || echo gone)"

  # a person or a skill starts it by hand while it is shut
  said=$(timeout 15 docker start "$name" 2>&1 | tail -n 1 | head -c 160)
  sleep 1
  echo "   │  ├─ docker start while shut = $(status_of "$name"), processes $(procs_in "$node")"
  echo "   │  │  └─ docker said = ${said:-no answer in 15s}"

  # open
  case "$way" in
    freeze) echo 1 > "$node/cgroup.kill"; timeout 10 systemctl --user thaw "$slice" > /dev/null 2>&1 ;;
    descendants) echo max > "$node/cgroup.max.descendants" ;;
    tasks) timeout 10 systemctl --user set-property --runtime "$slice" TasksMax=32 > /dev/null 2>&1 ;;
    mask) timeout 10 systemctl --user unmask --runtime "${cg##*/}" > /dev/null 2>&1 ;;
    slicemask) timeout 10 systemctl --user unmask "$slice" > /dev/null 2>&1 ;;
  esac
  sleep 2
  echo "   │  ├─ opened = $(status_of "$name"), processes $(procs_in "$node")"
  timeout 15 docker start "$name" > /dev/null 2>&1
  sleep 1
  echo "   │  └─ docker start once open = $(status_of "$name"), processes $(procs_in "$node"), memory.max $(cat "$node/memory.max" 2> /dev/null || echo none)"
}

# pressure: one busy loop, alone in its node, slowed by its own rate; is that wait in cpu.pressure
pressure() {
  systemd-run --user --scope --quiet -p "CPUQuota=$1" -p TasksMax=64 -p MemoryMax=64M bash -c '
    node="/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)"
    read_wait() { awk -F= "/^some/{print \$NF}" "$node/cpu.pressure"; }
    read_slow() { awk "\$1==\"throttled_usec\"{print \$2}" "$node/cpu.stat"; }
    w0=$(read_wait); s0=$(read_slow)
    end=$((SECONDS + 4)); while [ $SECONDS -lt $end ]; do :; done
    w1=$(read_wait); s1=$(read_slow)
    echo "waited $(((w1 - w0) / 1000)) ms, throttled $(((s1 - s0) / 1000)) ms · memory.peak $(cat "$node/memory.peak" 2>/dev/null || echo absent) · pids.peak $(cat "$node/pids.peak" 2>/dev/null || echo absent)"
  ' 2>&1
}

echo "🧮 mech.keeper.shut.probe"
echo "   ├─ kernel $(uname -r), $(systemctl --version | head -n 1)"
echo "   ├─ image $IMAGE"
for way in ${WAYS:-freeze descendants tasks mask slicemask}; do trial "$way"; done
echo "   ├─ busy at 10% of a core = $(pressure 10%)"
echo "   └─ busy at 100% of a core = $(pressure 100%)"
