#!/usr/bin/env bash
# Run from backend/. Only the two disposable HTTP fixtures share the web alias.
set -euo pipefail

image=nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
network=$(docker network create --internal "gateway-check-$$-$RANDOM")
containers=()
cleanup() {
  if (( ${#containers[@]} )); then
    docker stop -t 2 "${containers[@]}" >/dev/null || true
  fi
  docker network rm "$network" >/dev/null
}
trap cleanup EXIT

start_web() {
  web=$(docker run --rm -d --network "$network" --network-alias web \
    --entrypoint sh "$image" -ec '
      echo "server { listen 8000; location = /healthz/ { return 200 $1; } }" > /etc/nginx/conf.d/default.conf
      exec nginx -g "daemon off;"
    ' sh "$1")
  containers+=("$web")
}

await_response() {
  local expected=$1 end=$((SECONDS + 10))
  while (( SECONDS < end )); do
    if [[ $(docker exec "$gateway" wget -T 2 -qO- http://127.0.0.1:8080/healthz/ 2>/dev/null) == "$expected" ]]; then
      return 0
    fi
    sleep 0.25
  done
  echo "Gateway did not serve $expected within 10 seconds." >&2
  return 1
}

start_web initial
old=$web
gateway=$(docker run --rm -d --network "$network" \
  --user 101:101 --cap-drop ALL --security-opt no-new-privileges:true --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,nodev,mode=1777 --tmpfs /run:uid=101,gid=101,mode=0750 \
  --tmpfs /var/cache/nginx:uid=101,gid=101,mode=0750 \
  -v "$PWD/deploy/nginx/mallbyte-api.conf:/etc/nginx/conf.d/default.conf:ro" "$image")
containers+=("$gateway")
await_response initial

# Allocate a different address while the first one is still occupied.
start_web replacement
docker stop -t 2 "$old" >/dev/null
containers=("$gateway" "$web")
await_response replacement
