#!/bin/bash
# usage: land.sh <pr> <sha-i-have-read> : brings a pull request I have read up to date with main, waits for the checks, merges when all are green.
R=repos/divanchyshyn/learn-and-play; PR=$1; READ=$2
for round in 1 2 3 4; do
  read -r state sha base < <(gh api $R/pulls/$PR --jq '[.mergeable_state,.head.sha,.head.ref]|@tsv')
  if [ "$round" = 1 ] && [ "$sha" != "$READ" ]; then echo "STOP: head is $sha, not the one that was read"; exit 1; fi
  for i in $(seq 1 10); do [ "$state" != unknown ] && break; sleep 5; state=$(gh api $R/pulls/$PR --jq .mergeable_state); done
  if [ "$state" = dirty ]; then echo "STOP: conflicts"; exit 1; fi
  behind=$(gh api "$R/compare/main...$sha" --jq .behind_by)
  if [ "$behind" != 0 ]; then
    gh api -X PUT $R/pulls/$PR/update-branch -f expected_head_sha=$sha --jq .message || exit 1
    for i in $(seq 1 30); do new=$(gh api $R/pulls/$PR --jq .head.sha); [ "$new" != "$sha" ] && break; sleep 4; done
    sha=$new
    sleep 30
  fi
  for i in $(seq 1 180); do
    s=$(gh api "$R/commits/$sha/check-runs?per_page=100" --jq '[(.check_runs|length),([.check_runs[]|select(.status!="completed")]|length),([.check_runs[]|select(.status=="completed" and .conclusion!="success" and .conclusion!="skipped" and .conclusion!="neutral")]|length)]|@tsv' 2>/dev/null)
    set -- $s
    if [ "${3:-0}" != 0 ]; then echo "STOP: red checks on $sha"; gh api "$R/commits/$sha/check-runs?per_page=100" --jq '.check_runs[]|[.name,.status,.conclusion]|@tsv'; exit 1; fi
    [ "${1:-0}" -ge 5 ] && [ "${2:-1}" = 0 ] && break
    sleep 20
  done
  behind=$(gh api "$R/compare/main...$sha" --jq .behind_by)
  [ "$behind" != 0 ] && { READ=$sha; continue; }
  gh api -X PUT $R/pulls/$PR/merge -f merge_method=merge -f sha=$sha --jq '["merged",.merged,.sha]|@tsv' && exit 0
  sleep 20
done
echo "STOP: gave up"; exit 1
