#!/usr/bin/env bash
# Turns MagpieReply's emails on. Claritia runs on this server too, so this makes everything there: a workspace of its own,
# the sender, the sending domain, the key and the webhook. It lists the DNS records to add, waits until they're found, then
# saves the key in the app's settings and sends one email to try. Safe to stop and run again: it goes on where it was.
#   docker exec magpiereply-web-1 cat docker/emails.sh > emails.sh && bash emails.sh
#   bash emails.sh new-keys     replaces the key and the webhook secret
set -euo pipefail

main() {
  exec 7< "${EMAILS_ANSWERS:-/dev/tty}"
  site=${SITE:-https://app.magpiereply.com}
  worker=$(container claritia-intel)
  [ -n "$worker" ] || stop "Claritia isn't running on this server (no claritia-intel container)."
  docker exec "$worker" test -f worker-intel/product.ts || stop "Claritia here is too old for this. Update it, then run this again."
  web=$(container magpiereply web)
  [ -n "$web" ] || stop "MagpieReply isn't running on this server (no magpiereply web container)."
  state=$(app magpiereply:emails:status < /dev/null) || stop "MagpieReply here is too old for this, or isn't up. Deploy it, then run this again."

  account=$(ask "Email you sign in to Claritia with")
  from=$(ask "Address the emails come from" hello@magpiereply.com)

  say "Setting up Claritia"
  shown=
  started=$SECONDS
  while :; do
    # A moment without an answer is no reason to stop waiting, but the first answer has to come.
    if ! told=$(docker exec "$worker" node worker-intel/product.ts connect MagpieReply "$account" "$from" 2>&1 7<&-); then
      [ -n "$shown" ] || stop "$(tail -n 1 <<< "$told")"
      told=
    fi
    [ "$(one ready)" != yes ] || break
    now=$(grep -P '^(record|error)\t' <<< "$told" || true)
    if [ -n "$now" ] && [ "$now" != "$shown" ]; then
      shown=$now
      records
    fi
    [ $((SECONDS - started)) -lt "${LIMIT:-7200}" ] || stop "the records weren't found within two hours. New ones can take a day. Run this again later: it goes on from here."
    sleep "${EVERY:-20}"
  done
  echo "Verified: $(one domain)"

  if [ "$(tail -n 1 <<< "$state")" != on ] || [ "${1:-}" = new-keys ]; then
    say "Turning emails on"
    told=$(docker exec "$worker" node worker-intel/product.ts keys MagpieReply "$account" "$site/webhooks/claritia" 2>&1 7<&-) || stop "$(tail -n 1 <<< "$told")"
    [ -n "$(one key)" ] && [ -n "$(one secret)" ] || stop "Claritia gave no key. Run this again."
    # Over stdin, so the key never shows in a list of processes.
    printf 'key\t%s\nsecret\t%s\n' "$(one key)" "$(one secret)" | app magpiereply:emails:save || stop "the app couldn't save its key. Run this again with new-keys."
  fi

  say "Sending an email to $account"
  app "magpiereply:emails:test[$account]" < /dev/null || stop "emails are on, but the test didn't go. The lines above say why."
  say "Emails are on. If the test isn't in your inbox within a few minutes, look in spam."
}

# The records as a registrar asks for them, with how each one is doing.
records() {
  problem=$(one error)
  [ -z "$problem" ] || say "Claritia says: $problem"
  grep -q '^record' <<< "$now" || return 0
  servers=$(one nameservers)
  say "Add these DNS records for $(one zone)${servers:+ (its DNS is run by $servers)}:"
  while IFS=$'\x1f' read -r _ state_ type name value priority seen; do
    case "$state_" in verified) state_=found ;; wrong) state_="wrong, now: $seen" ;; *) state_="not found yet" ;; esac
    printf '\n  %-9s %s\n  %-9s %s\n' Type "$type" Name "$name"
    [ -z "$priority" ] || printf '  %-9s %s\n' Priority "$priority"
    printf '  %-9s %s\n  %-9s %s\n' Value "$value" Status "$state_"
  done < <(grep '^record' <<< "$now" | tr '\t' '\037')
  case "$servers" in *cloudflare*) printf '\nIn Cloudflare, set each CNAME to "DNS only" (grey cloud).\n' ;; esac
  printf '\nLooking for them every %s seconds. Leave this open, or press Ctrl+C and run this again later.\n' "${EVERY:-20}"
}

# The running container of an image, and of one compose service when it's named.
container() {
  docker ps -q | xargs -r docker inspect -f '{{.Id}} {{.Config.Image}} {{index .Config.Labels "com.docker.compose.service"}}' |
    awk -v image="$1" -v service="${2:-}" '$2 ~ "(^|/)" image "([:@]|$)" && (service == "" || $3 == service) { print $1; exit }'
}
app() { docker exec -i "$web" bundle exec rails "$@" 7<&-; }
one() { sed -n "s/^$1\t//p" <<< "$told" | head -n 1; }
ask() {
  while :; do
    printf '%s%s: ' "$1" "${2:+ [$2]}" >&2
    read -r answer <&7 || stop "an answer is needed."
    answer=$(tr -d '[:space:]' <<< "${answer:-${2:-}}")
    # No quotes, commas or brackets: the address also goes to a rake task.
    [[ "$answer" =~ ^[^]@\'\",[]+@[^]@\'\",[]+[.][^]@\'\",[]+$ ]] && { echo "$answer"; return; }
    echo "That isn't an email address." >&2
  done
}
say() { printf '\n%s\n' "$*"; }
stop() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }
main "$@"
