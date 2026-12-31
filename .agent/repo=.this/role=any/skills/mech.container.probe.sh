#!/usr/bin/env bash
######################################################################
# .what = prove what a user with no root can read, cap, and end on a
#         detached container that a skill leaves alive
#
# .why  = a keep is worth a kind of its own only if it covers work a run
#         hands to a supervisor (docker compose up -d). the design rests
#         on what the box allows, not on a guess
#
# usage:
#   rhx mech.container.probe
#
# guarantee:
#   - starts and removes only containers it names rhachet-mech-probe-*
#   - pulls no image: it uses one the box already has, else exit 2
#   - exit 0 = probe ran, each verdict printed; 2 = host unfit
######################################################################
set -uo pipefail; PATH="${PATH#*/bin/mech.refuse:}" # the real systemd, and no stand-in for it

while [ $# -gt 0 ]; do
  case "$1" in
    --skill|--repo|--role) shift 2 ;;
    --help|-h) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "✋ ConstraintError: unknown flag $1" >&2; exit 2 ;;
  esac
done

if ! docker info > /dev/null 2>&1; then
  echo "✋ ConstraintError: docker does not answer this user" >&2
  echo "   └─ fix: start docker, or add the user to its group" >&2
  exit 2
fi

DRIVER=$(docker info --format '{{.CgroupDriver}} v{{.CgroupVersion}}')
ROOTLESS=$(docker info --format '{{.SecurityOptions}}' | grep -c rootless || true)
NAME="rhachet-mech-probe-$$"
SLICE=""
cleanup() {
  docker rm -f "$NAME" "$NAME-parent" > /dev/null 2>&1 || true
  if [ -n "$SLICE" ]; then
    systemctl --user stop "$SLICE" > /dev/null 2>&1 || true
    systemctl --user revert "$SLICE" > /dev/null 2>&1 || true
  fi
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
  while read -r candidate; do
    SAID=$(timeout 20 docker run --rm --pull never --network none --entrypoint sh "$candidate" -c 'exit 0' 2>&1 | tail -n 2 | tr '\n' ' ' | head -c 220)
    echo "   ├─ $candidate = ${SAID:-no word}" >&2
  done < <(docker images --format '{{.Repository}}:{{.Tag}}' | head -4)
  echo "   └─ $(docker images -q | wc -l) images on this box" >&2
  exit 2
fi

# a detached container, as `docker compose up -d` leaves one
docker run -d --pull never --network none --name "$NAME" --entrypoint sh "$IMAGE" -c 'while :; do sleep 1; done' > /dev/null
PID=$(docker inspect --format '{{.State.Pid}}' "$NAME")
CG="/sys/fs/cgroup$(cut -d: -f3 "/proc/$PID/cgroup")"

# read: its usage, with no root
MEM=$(cat "$CG/memory.current" 2> /dev/null || echo refused)
CPU=$(awk '$1=="usage_usec"{print $2}' "$CG/cpu.stat" 2> /dev/null || echo refused)

# write: its caps, straight to the kernel
if { echo 67108864 > "$CG/memory.max"; } 2> /dev/null; then DIRECT=allowed; else DIRECT=refused; fi

# cap: through docker, while it lives
if docker update --memory 64m --memory-swap 64m --cpus 0.5 --pids-limit 32 "$NAME" > /dev/null 2>&1; then
  UPDATE=allowed
else
  UPDATE=refused
fi
CAP_MEM=$(cat "$CG/memory.max" 2> /dev/null)
CAP_CPU=$(cat "$CG/cpu.max" 2> /dev/null)
CAP_PIDS=$(cat "$CG/pids.max" 2> /dev/null)

# breach: does the kernel end it at the cap, and can we read that it did
timeout 30 docker exec "$NAME" sh -c 'head -c 200000000 /dev/zero | tail > /dev/null' > /dev/null 2>&1
BREACH_EXIT=$?
OOM=$(awk '$1=="oom_kill"{print $2}' "$CG/memory.events" 2> /dev/null || echo refused)

# place: a slice of ours, capped before the container starts inside it
# it restarts always, as a compose file may ask, so an end must also stop its return
SLICE="rhachetprobe$$.slice"
if systemctl --user set-property --runtime "$SLICE" MemoryMax=64M MemorySwapMax=0 CPUQuota=50% TasksMax=32 > /dev/null 2>&1; then
  PRECAP=allowed
else
  PRECAP=refused
fi
PLACE_OUT=$(docker run -d --pull never --network none --restart always --name "$NAME-parent" --cgroup-parent "$SLICE" --entrypoint sh "$IMAGE" -c 'while :; do sleep 1; done' 2>&1)
sleep 1
PLACE_PID=$(docker inspect --format '{{.State.Pid}}' "$NAME-parent" 2> /dev/null || echo 0)
PLACE_CG=none
SLICE_MEM=none
SLICE_PIDS=none
SLICE_OOM=none
LEFT_ALIVE=none
BACK_FREE=none
BACK_SHUT=none
if [ "${PLACE_PID:-0}" -gt 0 ]; then
  PLACE_CG=$(cut -d: -f3 "/proc/$PLACE_PID/cgroup")
  NODE="/sys/fs/cgroup${PLACE_CG%/*}"
  SLICE_MEM=$(cat "$NODE/memory.max")
  SLICE_PIDS=$(cat "$NODE/pids.max")

  # breach: the slice's own cap, with no cap on the container
  timeout 30 docker exec "$NAME-parent" sh -c 'head -c 200000000 /dev/zero | tail > /dev/null' > /dev/null 2>&1
  SLICE_OOM=$(awk '$1=="oom_kill"{print $2}' "$NODE/memory.events")

  # end: one write to the slice, then does docker start it again
  echo 1 > "$NODE/cgroup.kill"
  sleep 3
  BACK_FREE=$(docker inspect --format '{{.State.Status}}' "$NAME-parent")

  # end, with the slice shut: no node may be made in it again
  echo 0 > "$NODE/cgroup.max.descendants"
  echo 1 > "$NODE/cgroup.kill"
  sleep 4
  BACK_SHUT=$(docker inspect --format '{{.State.Status}}' "$NAME-parent")
  LEFT_ALIVE=$(cat "$NODE"/*/cgroup.procs 2> /dev/null | wc -l)
fi

# compose: the path a testdb takes, `up -d` from a file that names the slice by env
CSLICE="rhachetprobecompose$$.slice"
CDIR="$PWD/.temp/mech.container.probe.$$"
CNAME="$NAME-compose"
mkdir -p "$CDIR"
systemctl --user set-property --runtime "$CSLICE" MemoryMax=64M MemorySwapMax=0 TasksMax=32 > /dev/null 2>&1
cat > "$CDIR/docker-compose.yml" << YML
name: $CNAME
services:
  db:
    image: $IMAGE
    pull_policy: never
    container_name: $CNAME
    network_mode: none
    entrypoint: ['sh', '-c', 'while :; do sleep 1; done']
    cgroup_parent: \${RHX_KEEP_SLICE:-}
YML
compose_up() { docker compose -f "$CDIR/docker-compose.yml" up -d 2>&1; }
compose_id() { docker inspect --format '{{.Id}}' "$CNAME" 2> /dev/null | head -c 12; }
compose_cg() { cut -d: -f3 "/proc/$(docker inspect --format '{{.State.Pid}}' "$CNAME" 2> /dev/null)/cgroup" 2> /dev/null; }

C_OUT=$(RHX_KEEP_SLICE="$CSLICE" compose_up)
C_ID1=$(compose_id)
C_CG1=$(compose_cg)
RHX_KEEP_SLICE="$CSLICE" compose_up > /dev/null
C_ID2=$(compose_id)
compose_up > /dev/null
C_ID3=$(compose_id)
C_CG3=$(compose_cg)
docker compose -f "$CDIR/docker-compose.yml" down > /dev/null 2>&1
systemctl --user stop "$CSLICE" > /dev/null 2>&1
systemctl --user revert "$CSLICE" > /dev/null 2>&1

# auto: the same compose file with no line of ours in it, so a skill's author writes naught
grep -v cgroup_parent "$CDIR/docker-compose.yml" > "$CDIR/plain.yml"
sed -i 's/^    network_mode: none/    network_mode: none\n    restart: always/' "$CDIR/plain.yml"
plain_up() { docker compose -f "$CDIR/plain.yml" up -d 2>&1; }
plain_cg() { cut -d: -f3 "/proc/$(docker inspect --format '{{.State.Pid}}' "$CNAME" 2> /dev/null)/cgroup" 2> /dev/null; }
plain_status() { docker inspect --format '{{.State.Status}}' "$CNAME" 2> /dev/null; }
units() { systemctl --user list-units --type=scope --plain --no-legend 2> /dev/null | awk '{print $1}' | sort; }

# auto, way 1: find the unit born while the skill ran, and cap it where it landed
BEFORE=$(units)
plain_up > /dev/null
sleep 1
BORN=$(comm -13 <(echo "$BEFORE") <(units))
A1_CG=$(plain_cg)
A1_FOUND=no
A1_CAP=none
A1_OOM=none
A1_BACK=none
A1_BACK_CAP=none
A1_MASK=none
UNIT="${A1_CG##*/}"
if [ -n "$UNIT" ] && echo "$BORN" | grep -qx "$UNIT"; then
  A1_FOUND="yes, of $(echo "$BORN" | wc -l) born"
  systemctl --user set-property --runtime "$UNIT" MemoryMax=64M MemorySwapMax=0 TasksMax=32 > /dev/null 2>&1
  A1_CAP="memory.max $(cat "/sys/fs/cgroup$A1_CG/memory.max") · pids.max $(cat "/sys/fs/cgroup$A1_CG/pids.max")"
  timeout 30 docker exec "$CNAME" sh -c 'head -c 200000000 /dev/zero | tail > /dev/null' > /dev/null 2>&1
  A1_OOM=$(awk '$1=="oom_kill"{print $2}' "/sys/fs/cgroup$A1_CG/memory.events" 2> /dev/null)

  # docker starts it again after a kill: does the cap come back with it
  echo 1 > "/sys/fs/cgroup$A1_CG/cgroup.kill"
  sleep 4
  A1_BACK=$(plain_status)
  A1_BACK_CAP=$(cat "/sys/fs/cgroup$(plain_cg)/memory.max" 2> /dev/null || echo none)

  # an end that lasts, with no slice to shut: refuse the unit's name
  systemctl --user mask --runtime "$UNIT" > /dev/null 2>&1
  echo 1 > "/sys/fs/cgroup$(plain_cg)/cgroup.kill" 2> /dev/null
  sleep 5
  A1_MASK=$(plain_status)
  systemctl --user unmask --runtime "$UNIT" > /dev/null 2>&1
fi
docker compose -f "$CDIR/plain.yml" down > /dev/null 2>&1
systemctl --user revert "$UNIT" > /dev/null 2>&1

# auto, way 2: a stand-in for docker's socket, alive for the run alone, that names our slice at each create
ASLICE="rhachetprobeauto$$.slice"
systemctl --user set-property --runtime "$ASLICE" MemoryMax=64M MemorySwapMax=0 TasksMax=32 > /dev/null 2>&1
REAL=$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2> /dev/null)
REAL="${DOCKER_HOST:-$REAL}"
cat > "$CDIR/relay.js" << 'JS'
const http = require('http');
const net = require('net');
const [real, own, slice] = process.argv.slice(2);
const server = http.createServer((req, res) => {
  const pass = (body) => {
    const headers = { ...req.headers };
    if (body) {
      headers['content-length'] = Buffer.byteLength(body);
      delete headers['transfer-encoding'];
    }
    const up = http.request({ socketPath: real, method: req.method, path: req.url, headers }, (back) => {
      res.writeHead(back.statusCode, back.headers);
      back.pipe(res);
    });
    up.on('error', () => res.destroy());
    if (body) return up.end(body);
    return req.pipe(up);
  };
  if (req.method !== 'POST' || !/\/containers\/create(\?|$)/.test(req.url)) return pass(null);
  const parts = [];
  req.on('data', (part) => parts.push(part));
  req.on('end', () => {
    const spec = JSON.parse(Buffer.concat(parts).toString());
    spec.HostConfig = spec.HostConfig || {};
    if (!spec.HostConfig.CgroupParent) spec.HostConfig.CgroupParent = slice;
    pass(JSON.stringify(spec));
  });
});
server.on('upgrade', (req, socket, head) => {
  const up = net.connect(real, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(`${lines.join('\r\n')}\r\n\r\n`);
    up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});
server.listen(own);
JS
RELAY="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/rhx-probe-$$.sock"
node "$CDIR/relay.js" "${REAL#unix://}" "$RELAY" "$ASLICE" > /dev/null 2>&1 &
RELAY_PID=$!
sleep 1
A2_OUT=$(DOCKER_HOST="unix://$RELAY" plain_up)
A2_ID1=$(compose_id)
A2_CG=$(plain_cg)
kill "$RELAY_PID" 2> /dev/null
A2_AFTER=$(plain_status)
plain_up > /dev/null
A2_ID2=$(compose_id)
docker compose -f "$CDIR/plain.yml" down > /dev/null 2>&1
rm -f "$RELAY"
systemctl --user stop "$ASLICE" > /dev/null 2>&1
systemctl --user revert "$ASLICE" > /dev/null 2>&1
rm -rf "$CDIR"

# end: with no root
if docker rm -f "$NAME" > /dev/null 2>&1; then END=allowed; else END=refused; fi

echo "🧮 mech.container.probe"
echo "   ├─ host"
echo "   │  ├─ cgroup driver = $DRIVER"
echo "   │  ├─ rootless = $([ "$ROOTLESS" -gt 0 ] && echo yes || echo no)"
echo "   │  └─ image = $IMAGE"
echo "   ├─ its node = $CG"
echo "   ├─ read its usage = memory $MEM bytes, cpu $CPU us"
echo "   ├─ cap it by a kernel write = $DIRECT"
echo "   ├─ cap it through docker, live = $UPDATE"
echo "   │  └─ memory.max $CAP_MEM · cpu.max $CAP_CPU · pids.max $CAP_PIDS"
echo "   ├─ a breach of 64 MiB = exit $BREACH_EXIT, oom_kill $OOM"
echo "   ├─ start one inside a slice of ours"
echo "   │  ├─ slice capped first = $PRECAP"
echo "   │  ├─ landed in = $PLACE_CG"
echo "   │  ├─ slice caps = memory.max $SLICE_MEM · pids.max $SLICE_PIDS"
echo "   │  ├─ a breach of the slice = oom_kill $SLICE_OOM"
echo "   │  ├─ ended, restart always = $BACK_FREE"
echo "   │  ├─ ended, slice shut = $BACK_SHUT, processes left $LEFT_ALIVE"
echo "   │  └─ docker said = $(echo "$PLACE_OUT" | head -n 1 | head -c 200)"
echo "   ├─ docker compose up -d, with the slice named by env"
echo "   │  ├─ landed in = ${C_CG1:-none}"
echo "   │  ├─ up again, same slice = $([ "$C_ID1" = "$C_ID2" ] && echo 'the same container' || echo 'a new container')"
echo "   │  ├─ up again, no slice = $([ "$C_ID2" = "$C_ID3" ] && echo 'the same container' || echo 'a new container')"
echo "   │  ├─ now in = ${C_CG3:-none}"
echo "   │  └─ docker said = $(echo "$C_OUT" | tail -n 1 | head -c 200)"
echo "   ├─ no line in the compose file, way 1: cap it where it landed"
echo "   │  ├─ landed in = ${A1_CG:-none}"
echo "   │  ├─ found by its birth = $A1_FOUND"
echo "   │  ├─ caps = $A1_CAP"
echo "   │  ├─ a breach = oom_kill ${A1_OOM:-none}"
echo "   │  ├─ killed, restart always = $A1_BACK, memory.max $A1_BACK_CAP"
echo "   │  └─ killed, unit masked = $A1_MASK"
echo "   ├─ no line in the compose file, way 2: a stand-in for docker's socket"
echo "   │  ├─ landed in = ${A2_CG:-none}"
echo "   │  ├─ once the stand-in is gone = $A2_AFTER"
echo "   │  ├─ up again, by hand = $([ -n "$A2_ID1" ] && [ "$A2_ID1" = "$A2_ID2" ] && echo 'the same container' || echo 'a new container')"
echo "   │  └─ docker said = $(echo "$A2_OUT" | tail -n 1 | head -c 700)"
echo "   └─ end it = $END"
