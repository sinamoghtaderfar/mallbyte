#!/usr/bin/env bash
# Manage the disposable performance benchmark stack. See docs/performance/README.md.
#
#   stack.sh build                build both production images from this checkout
#   stack.sh init                 create throwaway secrets and a database certificate
#   stack.sh up [size]            start the API stack on database bench_<size> (default s)
#   stack.sh workers [size]       start the Celery worker and Beat on that database
#   stack.sh frontend             start the production frontend
#   stack.sh migrate              migrate bench_s and install the platform schedules
#   stack.sh seed <YYYY-MM-DD>    run the repository's demo seeder into bench_s
#   stack.sh scale <m|l> <N>      create bench_m or bench_l with N times the base
#   stack.sh run <script> [args]  run a probe from this directory in the tools container
#                                 (BENCH_DB=bench_l selects the database, BENCH_PGOPTIONS="-c jit=off" server options)
#   stack.sh memory               current and peak memory of every container (cgroup v2)
#   stack.sh compose ...          run docker compose with this stack's settings
#   stack.sh stop                 stop the containers and keep every volume
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../.." && pwd)"
revision="$(git -C "$root" rev-parse --short=8 HEAD 2>/dev/null || echo unknown)"

export BENCH_PROJECT="${BENCH_PROJECT:-mallbyte-bench}"
export BENCH_STATE="${BENCH_STATE:-$root/.local/benchmark}"
export BENCH_API_IMAGE="${BENCH_API_IMAGE:-mallbyte-bench-api:local}"
export BENCH_FRONTEND_IMAGE="${BENCH_FRONTEND_IMAGE:-mallbyte-bench-frontend:local}"

compose() { docker compose --env-file /dev/null -p "$BENCH_PROJECT" -f "$here/compose.yaml" "$@"; }
use_size() { case "${1:-s}" in s|m|l) export BENCH_DB="bench_${1:-s}" ;; *) echo "Size must be s, m or l." >&2; exit 2 ;; esac; }
need_state() { [ -f "$BENCH_STATE/app.env" ] || { echo "Run stack.sh init first." >&2; exit 1; }; }

command="${1:-help}"
[ $# -gt 0 ] && shift
case "$command" in
  build)
    # The public API origin is compiled into the browser bundle.
    docker build -q --label org.opencontainers.image.revision="$revision" \
      -f "$root/backend/Dockerfile.production" -t "$BENCH_API_IMAGE" "$root/backend"
    docker build -q --label org.opencontainers.image.revision="$revision" \
      --build-arg NEXT_PUBLIC_API_BASE_URL="http://127.0.0.1:${BENCH_API_PORT:-18480}" \
      -f "$root/frontend/Dockerfile.production" -t "$BENCH_FRONTEND_IMAGE" "$root/frontend" ;;
  init)
    umask 077
    mkdir -p "$BENCH_STATE/tls" "$BENCH_STATE/out"
    chmod 777 "$BENCH_STATE/out"   # written by the image's unprivileged user
    if [ ! -f "$BENCH_STATE/app.env" ]; then
      password="$(openssl rand -hex 24)"
      {
        echo "SECRET_KEY=$(openssl rand -hex 48)"
        echo "MFA_FERNET_KEY=$(openssl rand -base64 32 | tr '+/' '-_')"
        echo "DB_PASSWORD=$password"
      } > "$BENCH_STATE/app.env"
      echo "POSTGRES_PASSWORD=$password" > "$BENCH_STATE/db.env"
      openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=db" -addext "subjectAltName=DNS:db" \
        -keyout "$BENCH_STATE/tls/server.key" -out "$BENCH_STATE/tls/server.crt" 2>/dev/null
    fi
    echo "State directory ready: $BENCH_STATE (project $BENCH_PROJECT, image $BENCH_API_IMAGE)" ;;
  up)
    need_state; use_size "${1:-s}"
    compose up -d --wait --wait-timeout 180 db redis web tools gateway edge
    # A recreated service gets a new address, and nginx resolves names only when it loads its configuration.
    compose exec -T gateway nginx -s reload 2>/dev/null
    compose exec -T edge nginx -s reload 2>/dev/null
    sleep 1
    curl -fsS -o /dev/null "http://127.0.0.1:${BENCH_API_PORT:-18480}/healthz/" ;;
  workers)
    need_state; use_size "${1:-s}"
    compose --profile workers up -d celery_worker celery_beat ;;
  frontend)
    need_state
    compose --profile frontend up -d frontend ;;
  migrate)
    need_state; use_size s
    compose up -d --wait db redis
    compose run --rm --no-deps web python manage.py initialize_platform ;;
  seed)
    need_state; use_size s
    day="${1:?Give the last day of the simulation (YYYY-MM-DD).}"
    # The seeder runs only on the DEBUG base settings and names its target explicitly.
    compose run --rm --no-deps \
      -e DJANGO_SETTINGS_MODULE=config.settings.base -e DEBUG=True \
      -e MARKETPLACE_DEMO_ENV=development -e MARKETPLACE_DEMO_DATABASE=bench_s \
      -e MARKETPLACE_DEMO_SELLER_PREFIX=bench-seller- -e MARKETPLACE_DEMO_SELLER_DOMAIN=example.test \
      -e MARKETPLACE_DEMO_SUPERUSER_EMAIL=bench-admin@example.test \
      web python manage.py seed_marketplace_demo --as-of "$day" ;;
  scale)
    need_state; use_size "${1:?Give the size to create: m or l.}"
    factor="${2:?Give the number of copies of the base, for example 10.}"
    [ "$BENCH_DB" != bench_s ] || { echo "bench_s is the base; scale m or l." >&2; exit 2; }
    compose stop web   # a template copy needs bench_s without other sessions
    compose exec -T db createdb -U bench -T bench_s "$BENCH_DB"
    compose exec -T -e DB_NAME="$BENCH_DB" tools python /bench/dataset.py scale --factor "$factor" ;;
  run)
    script="${1:?Name a script in scripts/benchmark.}"; shift
    compose exec -T ${BENCH_DB:+-e DB_NAME="$BENCH_DB"} ${BENCH_PGOPTIONS:+-e PGOPTIONS="$BENCH_PGOPTIONS"} tools python "/bench/$script" "$@" ;;
  memory)
    need_state
    for id in $(compose --profile workers --profile frontend ps -q); do
      group="/sys/fs/cgroup/system.slice/docker-$(docker inspect -f '{{.Id}}' "$id").scope"
      printf '%-14s anon_mb=%-5s peak_mb=%-5s oom_kills=%s\n' "$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$id")" \
        "$(awk '$1 == "anon" {print int($2 / 1048576)}' "$group/memory.stat")" "$(($(cat "$group/memory.peak") / 1048576))" \
        "$(awk '$1 == "oom_kill" {print $2}' "$group/memory.events")"
    done ;;
  compose)
    need_state; compose "$@" ;;
  stop)
    compose --profile workers --profile frontend stop ;;
  *)
    sed -n '2,16p' "$here/stack.sh" ;;
esac
