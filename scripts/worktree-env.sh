#!/usr/bin/env bash
# Ports, databases and setup for one feature folder of tightloop, which runs it inside the feature's worktree with
# "up" or "down". Both can run twice. "up" prints one line per service on stdout; everything else goes to stderr.
set -euo pipefail
: "${TIGHTLOOP_PORT_OFFSET:?}" "${TIGHTLOOP_DB_PREFIX:?}" "${TIGHTLOOP_SOURCE:?}"

# Not 3000 and 3100 plus the offset: the app of the first feature would sit on the port of the usual E2E tests.
WEB_PORT=$((3001 + TIGHTLOOP_PORT_OFFSET))
E2E_PORT=$((3002 + TIGHTLOOP_PORT_OFFSET))
SOURCE_DB=drillstack
DEV_DB="${TIGHTLOOP_DB_PREFIX}drillstack"
E2E_DB="${TIGHTLOOP_DB_PREFIX}drillstack_e2e" # the E2E tests create it themselves
URL="postgres://drillstack:drillstack@localhost:5432/$DEV_DB"

# All features share the Postgres container of the usual checkout, each with databases of its own.
compose() { (cd "$TIGHTLOOP_SOURCE" && docker compose "$@"); }
pg() { local c="$1"; shift; compose exec -T db "$c" -U drillstack "$@"; }
exists() { [ "$(echo "select 1 from pg_database where datname = '$1'" | pg psql -d postgres -tA)" = 1 ]; }

set_var() { # key value: replace or add one line in .env.local
  local rest=""
  [ -f .env.local ] && rest="$(grep -v "^$1=" .env.local || true)"
  (umask 077 && printf '%s\n' ${rest:+"$rest"} "$1=$2" >.env.local)
}

case "${1:-}" in
  up)
    compose up -d --wait >&2
    if ! exists "$DEV_DB"; then
      pg createdb "$DEV_DB" >&2
      # A half-made copy would look finished next time.
      pg pg_dump --no-owner "$SOURCE_DB" </dev/null | pg psql -q -v ON_ERROR_STOP=1 -d "$DEV_DB" >&2 || { pg dropdb "$DEV_DB"; exit 1; }
    fi

    [ -f .env.local ] || cp .env.example .env.local
    grep -q '^BETTER_AUTH_SECRET=.' .env.local || set_var BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
    set_var DATABASE_URL "$URL"
    set_var DATABASE_URL_UNPOOLED "$URL"
    set_var BETTER_AUTH_URL "http://localhost:$WEB_PORT"
    # No live services: sign-in links are printed in the terminal, and no e-mail goes out.
    for key in RESEND_API_KEY GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET TURNSTILE_SITE_KEY TURNSTILE_SECRET_KEY; do set_var "$key" ""; done
    # `pnpm db:reset` here would otherwise delete the shared container with everybody's databases.
    set_var COMPOSE_PROJECT_NAME "${TIGHTLOOP_DB_PREFIX}drillstack"

    # A copy, not a link: .gitignore covers only a folder with this name.
    if [ -d "$TIGHTLOOP_SOURCE/seed" ] && [ ! -e seed ]; then cp -R "$TIGHTLOOP_SOURCE/seed" seed; fi

    if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
      set +eu
      . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" --no-use
      nvm use >&2
      set -eu
    fi
    pnpm install --frozen-lockfile >&2
    pnpm db:migrate >&2

    echo "app http://localhost:$WEB_PORT, start with \`nvm use && pnpm dev --port $WEB_PORT\`"
    echo "E2E tests on port $E2E_PORT: \`E2E_PORT=$E2E_PORT E2E_DATABASE=$E2E_DB pnpm test:e2e\`, never without both variables"
    echo "database $DEV_DB, a copy of $SOURCE_DB, in the shared container; don't run db:up, db:reset or db:stop here"
    ;;
  down)
    compose up -d --wait >&2
    # Everything with the prefix, so databases that tests left behind go too.
    echo "select datname from pg_database where starts_with(datname, '$TIGHTLOOP_DB_PREFIX')" |
      pg psql -d postgres -tA | while IFS= read -r db; do
      [ -z "$db" ] || pg dropdb --if-exists --force "$db" </dev/null
    done
    ;;
  *) echo "usage: $0 up|down" >&2; exit 1 ;;
esac
