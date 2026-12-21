#!/usr/bin/env bash
# Builds the site the suite runs against, in a DDEV project of type php (nginx-fpm, no database container):
#
#   https://<project>.ddev.site   the video meeting server (its official images at a pinned release): the start page
#                                 at /, a meeting at /<room>, through the web container's nginx (site/ddev/nginx-site.conf)
#
# Four services of the project (site/ddev/docker-compose.meet.yaml): the web app, the XMPP server, the conference focus
# and the video bridge. A meeting starts once a host signs in (the XMPP server's own accounts, made here); a guest who
# comes first waits for the host. The media goes from the browser to the bridge on the project's network address (a
# browser on the same machine reaches it); no STUN server and no third-party request. Each container is capped at
# MEMORY_LIMIT.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME    the DDEV project name                        (default jitsimeetsteps)
#   SITE_DIR        the project folder                           (default a new temporary folder)
#   APP_VERSION     the release of the app's images               (default stable-11653)
#   MEMORY_LIMIT    the memory cap of each container              (default 1g)
#   HOST_PASSWORD   the password of the accounts "host" and "cohost" (default the one cucumber.js names; a test site)
#   START_LOCK      a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#   COUNTS_ONLY     1: build nothing; print what the server holds that a suite could change (the accounts, the
#                   meetings the focus and the bridge hold, the bridge's endpoints), to compare runs
#
# No account of any vendor service is used.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-jitsimeetsteps}"
APP_VERSION="${APP_VERSION:-stable-11653}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
HOST_PASSWORD="${HOST_PASSWORD:-meeting-host-1234}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
SITE_URL="https://${PROJECT_NAME}.ddev.site"

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in a container of the project, with stdin closed (an open stdin pipe keeps some tools waiting).
in_web() { ddev exec "$1" < /dev/null; }
in_svc() { ddev exec -s "$1" "$2" < /dev/null; }

# The XMPP server's own command line (its config is written at start, under /run).
prosodyctl() { in_svc meetxmpp "prosodyctl --config /run/prosody/config/prosody.cfg.lua $1"; }

json() { python3 -c "import json,sys; d=json.load(sys.stdin); $1"; }

# The focus's and the bridge's statistics (their REST ports, on the project's network only).
focus_stats() { in_web "curl -fsS --max-time 10 http://meetfocus:8888/stats"; }
bridge_stats() { in_web "curl -fsS --max-time 10 http://meetbridge:8080/colibri/stats"; }

wait_for() {
  local what="$1" probe="$2" i
  for i in $(seq 1 90); do
    if eval "$probe" > /dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "$what did not come up in the project." >&2
  return 1
}

# The accounts of the XMPP server's meeting domain (the hosts), sorted.
accounts() {
  prosodyctl "shell user list meet.jitsi" | grep '@' | sort | tr '\n' ' ' | sed 's/ $//'
}

# What the server holds that a suite could change, one line each, to compare runs (a run must leave it as it found it).
# A meeting ends a moment after its last participant leaves; the bridge lets it go once its media has timed out, so
# this waits (up to three minutes) until neither holds a meeting.
counts() {
  local i conferences=""
  for i in $(seq 1 90); do
    conferences="$(focus_stats | json 'print(d.get("conferences", 0))'):$(bridge_stats | json 'print(d.get("conferences", 0))')"
    [ "$conferences" = "0:0" ] && break
    sleep 2
  done
  echo "accounts: $(accounts)"
  echo "meetings (focus:bridge): ${conferences}"
  bridge_stats | json 'print("bridge endpoints: %s" % d.get("endpoints", d.get("participants", 0)))'
}

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  [ -f .ddev/config.yaml ] || { echo "SITE_DIR=${SITE_DIR} holds no site: give SITE_DIR the folder of the built site." >&2; exit 1; }
  counts
  exit 0
fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j < /dev/null > /dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j < /dev/null 2> /dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

mkdir -p public
cat > public/index.html <<'HTML'
<!doctype html><title>Served by the meeting server</title><p>Every request of this project goes to the meeting server.</p>
HTML
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --nodejs-version=24 \
  --webserver-type=nginx-fpm --omit-containers=db < /dev/null
mkdir -p .ddev/nginx_full
cp "$REPO_DIR/site/ddev/nginx-site.conf" .ddev/nginx_full/nginx-site.conf
# Two passwords the services share (the focus's and the bridge's XMPP accounts): made once per site, kept in the
# project's own file, never printed.
if [ ! -f .ddev/meet-passwords ]; then
  ( umask 077; printf 'FOCUS=%s\nBRIDGE=%s\n' "$(openssl rand -hex 16)" "$(openssl rand -hex 16)" > .ddev/meet-passwords )
fi
FOCUS_PASSWORD="$(sed -n 's/^FOCUS=//p' .ddev/meet-passwords)"
BRIDGE_PASSWORD="$(sed -n 's/^BRIDGE=//p' .ddev/meet-passwords)"
( umask 077; sed -e "s#@APP_VERSION@#${APP_VERSION}#g" -e "s#@MEMORY_LIMIT@#${MEMORY_LIMIT}#g" -e "s#@PUBLIC_URL@#${SITE_URL}#g" \
  -e "s#@FOCUS_PASSWORD@#${FOCUS_PASSWORD}#g" -e "s#@BRIDGE_PASSWORD@#${BRIDGE_PASSWORD}#g" \
  "$REPO_DIR/site/ddev/docker-compose.meet.yaml" > .ddev/docker-compose.meet.yaml )
cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the web container of this project (nginx in front of the meeting server).
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
YAML

if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y < /dev/null
else
  ddev start -y < /dev/null
fi
wait_for "The XMPP server" "in_svc meetxmpp 'curl -fsS --max-time 5 http://127.0.0.1:5280/health'"
wait_for "The conference focus" focus_stats
wait_for "The video bridge" bridge_stats
wait_for "The web app" "in_web 'curl -fsS --max-time 10 http://meetweb:8000/config.js'"

# The hosts: accounts of the XMPP server (a scenario never makes or removes one).
for account in host cohost; do
  if ! accounts | grep -qw "${account}@meet.jitsi"; then
    prosodyctl "shell user create ${account}@meet.jitsi ${HOST_PASSWORD}" > /dev/null
  fi
done

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the meeting server ${APP_VERSION} at ${SITE_URL} (hosts: host, cohost)"
counts
