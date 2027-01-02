#!/usr/bin/env bash
# Run from backend/. One disposable HTTP fixture takes the place of the API.
set -euo pipefail

image=nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
network=$(docker network create --internal "gateway-gzip-$$-$RANDOM")
fixture=$(mktemp -d)
containers=()
cleanup() {
  if (( ${#containers[@]} )); then
    docker stop -t 2 "${containers[@]}" >/dev/null || true
  fi
  docker network rm "$network" >/dev/null
  rm -r "$fixture"
}
trap cleanup EXIT

mkdir "$fixture/files"
for _ in {1..60}; do printf '{"id":7,"name":"Walnut desk","price":"1290.00"},'; done > "$fixture/files/large"
printf '{"count":0}' > "$fixture/files/small"
cat > "$fixture/api.conf" <<'EOF'
server {
    listen 8000;
    root /srv/files;
    default_type application/json;

    location /api/products/ { rewrite ^ /large break; }
    location /api/products/empty/ { rewrite ^ /small break; }
    location /api/products/image/ { default_type image/png; rewrite ^ /large break; }
    location /api/analytics/export/ {
        default_type "text/csv; charset=utf-8";
        add_header Content-Disposition 'attachment; filename="orders.csv"';
        add_header Access-Control-Allow-Origin https://shop.example.test;
        add_header X-Frame-Options DENY;
        rewrite ^ /large break;
    }
    location /api/orders/busy/ { error_page 503 /large; return 503; }
    location /api/encoded/ { add_header Content-Encoding br; rewrite ^ /large break; }
    location /api/headers/ { return 200 "$http_host $http_x_forwarded_proto $http_x_forwarded_for $http_x_real_ip"; }
    location /api/auth/ { rewrite ^ /large break; }
    location /api/products/html/ { default_type text/html; rewrite ^ /large break; }
    location /api/auth/html/ { default_type text/html; rewrite ^ /large break; }
    location /admin/ { default_type text/html; rewrite ^ /large break; }
    location = /large { internal; }
    location / { return 404; }
}
EOF
chmod -R a+rX "$fixture"

containers+=("$(docker run --rm -d --network "$network" --network-alias web \
  -v "$fixture/api.conf:/etc/nginx/conf.d/default.conf:ro" -v "$fixture/files:/srv/files:ro" "$image")")
gateway=$(docker run --rm -d --network "$network" \
  --user 101:101 --cap-drop ALL --security-opt no-new-privileges:true --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,nodev,mode=1777 --tmpfs /run:uid=101,gid=101,mode=0750 \
  --tmpfs /var/cache/nginx:uid=101,gid=101,mode=0750 \
  -v "$PWD/deploy/nginx/mallbyte-api.conf:/etc/nginx/conf.d/default.conf:ro" -v "$fixture/files:/expected:ro" "$image")
containers+=("$gateway")
request() { docker exec "$gateway" curl -s --path-as-is -o /tmp/body -D /tmp/headers "$@"; }
for _ in {1..40}; do
  if [[ $(request -w '%{http_code}' http://127.0.0.1:8080/api/products/) == 200 ]]; then break; fi
  sleep 0.25
done

failures=0
report() {
  echo "Failed: $1" >&2
  failures=$((failures + 1))
}
# expect <status and content encoding> <path> [curl options]: also compares the decoded body.
expect() {
  local expected=$1 path=$2 body=large actual
  shift 2
  [[ $path == */empty/ ]] && body=small
  actual=$(request -w '%{http_code} %header{content-encoding}' "$@" "http://127.0.0.1:8080$path")
  if [[ $path == */html/ || $path == /admin/ ]]; then
    docker exec "$gateway" grep -qi '^Content-Type: text/html' /tmp/headers || report "$path did not serve HTML"
  fi
  if [[ $actual != "$expected" ]]; then
    report "$path $* answered '$actual' instead of '$expected'"
  elif ! docker exec "$gateway" sh -c "if [ '${expected#* }' = gzip ]; then gzip -dc /tmp/body; else cat /tmp/body; fi | cmp -s - /expected/$body"; then
    report "$path $* changed the body"
  fi
}
gzip=(-H 'Accept-Encoding: gzip, deflate, br')

# JSON and CSV arrive compressed, also behind a proxy that names itself or speaks HTTP/1.0.
expect '200 gzip' /api/products/ "${gzip[@]}"
expect '200 gzip' /api/products/ "${gzip[@]}" -H 'Via: 1.1 proxy'
expect '200 gzip' /api/products/ "${gzip[@]}" --http1.0
expect '200 gzip' /api/analytics/export/ "${gzip[@]}"
for header in 'Vary: Accept-Encoding' 'Content-Type: text/csv; charset=utf-8' 'Content-Disposition: attachment; filename="orders.csv"' \
  'Access-Control-Allow-Origin: https://shop.example.test' 'X-Frame-Options: DENY'; do
  docker exec "$gateway" grep -qF "$header" /tmp/headers || report "the CSV answer lost '$header'"
done

# Authentication answers never do, however the path is written.
for path in /api/auth/otp/verify/ /api/auth/token/refresh/ /api//auth/profile/ /api/%61uth/profile/ /api/products/../auth/profile/; do
  actual=$(request -w '%{http_code} %header{content-encoding}' "${gzip[@]}" "http://127.0.0.1:8080$path")
  [[ $actual == *gzip* ]] && report "$path arrived compressed"
done
expect '200 ' /api/auth/mfa/setup/ "${gzip[@]}"

# nginx includes HTML in gzip_types. Check the same large response under each prefix.
expect '200 gzip' /api/products/html/ "${gzip[@]}"
expect '200 ' /api/auth/html/ "${gzip[@]}"
expect '200 ' /admin/ "${gzip[@]}"

# Short answers, images, encoded answers and answers for clients that did not ask stay unchanged.
# nginx compresses the statuses 200, 403 and 404 only. Every other answer passes unchanged.
expect '200 ' /api/products/empty/ "${gzip[@]}"
expect '200 ' /api/products/image/ "${gzip[@]}"
expect '200 br' /api/encoded/ "${gzip[@]}"
expect '200 ' /api/products/
expect '503 ' /api/orders/busy/ "${gzip[@]}"

# Every path still reaches the API with the same headers, and nginx adds no redirect of its own.
request -H 'Host: api.example.test' -H 'X-Forwarded-Proto: https' -H 'X-Mallbyte-Client-IP: 192.0.2.7' \
  -H 'X-Forwarded-For: 198.51.100.1' http://127.0.0.1:8080/api/headers/
received=$(docker exec "$gateway" cat /tmp/body)
[[ $received == 'api.example.test https 192.0.2.7 192.0.2.7' ]] || report "the API received '$received'"
for path in /api /api/auth; do
  actual=$(request -w '%{http_code}' "http://127.0.0.1:8080$path")
  [[ $actual == 404 ]] || report "$path answered $actual instead of the API's 404"
done

if (( failures )); then exit 1; fi
echo "The gateway compresses JSON and CSV and leaves authentication answers alone."
