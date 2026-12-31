#!/usr/bin/env bash
######################################################################
# .what = prove which way to end a keeper's box also takes its node away,
#         with two containers in it that docker restarts always
#
# .why  = the most tasks a box ever had goes only with its node. docker may
#         start one container again while another is slow to stop, and that
#         start may cancel the stop of the slice, so the old node would stay
#
# usage:
#   rhx mech.box.anew.probe                 both ways, ~1 min
#   rhx mech.box.anew.probe --way masked    one: plain, masked
#
# guarantee:
#   - starts and removes only containers it names rhachet-anew-probe-*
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

BASE="rhachet-anew-probe-$$"
USED=()
cleanup() {
  local slice
  for slice in "${USED[@]}"; do
    timeout 10 systemctl --user unmask "$slice" > /dev/null 2>&1 || true
    timeout 20 docker rm -f "$BASE-fast-${slice%.slice}" "$BASE-slow-${slice%.slice}" > /dev/null 2>&1 || true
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
node_says() {
  if [ -d "$1" ]; then
    echo "there, id $(stat -c %i "$1"), pids.peak $(cat "$1/pids.peak" 2> /dev/null || echo absent)"
    return 0
  fi
  echo gone
}

# trial: two restart-always containers in one slice, one that ends at once and one slow to stop
trial() {
  local way="$1" slice="rhachetanew$$$1.slice" fast slow pid cg node begun
  fast="$BASE-fast-${slice%.slice}"
  slow="$BASE-slow-${slice%.slice}"
  USED+=("$slice")
  systemctl --user set-property "$slice" MemoryMax=128M TasksMax=64 > /dev/null 2>&1
  docker run -d --pull never --network none --restart always --name "$fast" --cgroup-parent "$slice" \
    --entrypoint sh "$IMAGE" -c 'trap "exit 0" TERM; while :; do sleep 0.1; done' > /dev/null 2>&1
  docker run -d --pull never --network none --restart always --name "$slow" --cgroup-parent "$slice" \
    --entrypoint sh "$IMAGE" -c 'trap "sleep 4; exit 0" TERM; i=0; while [ $i -lt 20 ]; do sleep 5 & i=$((i + 1)); done; while :; do sleep 0.1; done' > /dev/null 2>&1
  sleep 2
  pid=$(docker inspect --format '{{.State.Pid}}' "$slow" 2> /dev/null || echo 0)
  if [ "${pid:-0}" -le 0 ]; then echo "   ├─ $way = never started"; return 0; fi
  cg=$(cut -d: -f3 "/proc/$pid/cgroup")
  node="/sys/fs/cgroup${cg%/*}"

  echo "   ├─ $way"
  echo "   │  ├─ node before = $(node_says "$node")"
  begun=$(date +%s%N)
  case "$way" in
    plain)
      timeout 10 systemctl --user stop --no-block "$slice" 2>&1
      ;;
    masked)
      echo 1 > "$node/cgroup.kill"
      timeout 10 systemctl --user mask "$slice" > /dev/null 2>&1
      timeout 10 systemctl --user stop --no-block "$slice" 2>&1
      { echo 1 > "$node/cgroup.kill"; } 2> /dev/null
      while [ -d "$node" ] && [ $((($(date +%s%N) - begun) / 1000000)) -lt 10000 ]; do sleep 0.02; done
      echo "   │  ├─ node after the stop = $(node_says "$node"), $((($(date +%s%N) - begun) / 1000000)) ms"
      timeout 10 systemctl --user unmask "$slice" > /dev/null 2>&1
      ;;
  esac
  sleep 12
  echo "   │  ├─ 12s later, node = $(node_says "$node")"
  echo "   │  ├─ fast = $(status_of "$fast")"
  echo "   │  ├─ slow = $(status_of "$slow")"

  # whoever calls next starts it afresh
  timeout 15 docker start "$slow" > /dev/null 2>&1
  sleep 1
  echo "   │  └─ started by hand = $(status_of "$slow"), node $(node_says "$node"), pids.max $(cat "$node/pids.max" 2> /dev/null || echo none)"
}

echo "🧮 mech.box.anew.probe"
echo "   ├─ kernel $(uname -r), $(systemctl --version | head -n 1)"
echo "   ├─ image $IMAGE"
for way in ${WAYS:-plain masked}; do trial "$way"; done
echo "   └─ done"
