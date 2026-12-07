#!/usr/bin/env bash
set -euo pipefail

temp_dir=$(mktemp -d)
url=http://127.0.0.1:18780/api/v1/forecast_ledger_sync.php
PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:18780 -t host_subdomain >"$temp_dir/server.log" 2>&1 &
server_pid=$!
cleanup() {
  local status=$?
  if [[ $status != 0 ]]; then
    cat "$temp_dir/server.log"
    for response in "$temp_dir"/*.json; do
      [[ ! -f "$response" ]] || cat "$response"
    done
  fi
  kill "$server_pid" 2>/dev/null || true
  rm -rf "$temp_dir"
}
trap cleanup EXIT

for attempt in {1..30}; do
  if curl -fsS "$url" >"$temp_dir/ready.json" 2>/dev/null; then break; fi
  sleep 1
done
jq -e '.ok == true' "$temp_dir/ready.json"

record_hash=$(printf '%064d' 1)
for version in original alternate; do
  jq -n --arg hash "$record_hash" --arg batch "$version" \
    '{entries: [{forecastHash: $hash, batchId: $batch}]}' >"$temp_dir/$version.payload"
done

post() {
  curl -sS -o "$temp_dir/$2.json" -w '%{http_code}' \
    -H 'Content-Type: application/json' --data-binary "@$temp_dir/$1.payload" "$url" >"$temp_dir/$2.code"
}

post original original &
first_pid=$!
post alternate alternate &
second_pid=$!
wait "$first_pid"
wait "$second_pid"
if [[ $(cat "$temp_dir/original.code") == 200 ]]; then
  winner=original
  loser=alternate
else
  winner=alternate
  loser=original
fi
[[ $(cat "$temp_dir/$winner.code") == 200 ]]
[[ $(cat "$temp_dir/$loser.code") == 409 ]]
jq -e '.error_code == "LEGACY_LEDGER_CONFLICT"' "$temp_dir/$loser.json"
post "$winner" retry
[[ $(cat "$temp_dir/retry.code") == 200 ]]

jq --arg hash "$(printf '%064d' 2)" \
  '.entries += [{forecastHash: $hash, batchId: "should-roll-back"}]' \
  "$temp_dir/$loser.payload" >"$temp_dir/conflicting-batch.payload"
post conflicting-batch conflicting-batch
[[ $(cat "$temp_dir/conflicting-batch.code") == 409 ]]
curl -fsS "$url" >"$temp_dir/final.json"
jq -e --arg winner "$winner" \
  '.ok and (.data.entries | length == 1 and .[0].batchId == $winner)' "$temp_dir/final.json"
