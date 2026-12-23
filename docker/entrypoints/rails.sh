#!/bin/sh

set -x

# Remove a potentially pre-existing server.pid for Rails.
rm -rf /app/tmp/pids/server.pid
rm -rf /app/tmp/cache/*

echo "Waiting for postgres to become ready...."

# Let DATABASE_URL env take presedence over individual connection params.
# This is done to avoid printing the DATABASE_URL in the logs
$(docker/entrypoints/helpers/pg_database_url.rb)
PG_READY="pg_isready -h $POSTGRES_HOST -p $POSTGRES_PORT -U $POSTGRES_USERNAME"

until $PG_READY
do
  sleep 2;
done

echo "Database ready to accept connections."

#install missing gems for local dev as we are using base image compiled for production
bundle install

BUNDLE="bundle check"

until $BUNDLE
do
  sleep 2;
done

# Bring the database up to date before the app starts. Only the web container changes it: Sidekiq starts at the same
# time from the same image, so it waits until nothing is left to run. If an update fails, the web container stops here.
case "$*" in
  *sidekiq*)
    until bundle exec rails db:abort_if_pending_migrations
    do
      sleep 5;
    done
    ;;
  *)
    POSTGRES_STATEMENT_TIMEOUT=600s bundle exec rails db:chatwoot_prepare || exit 1
    ;;
esac

# Execute the main process of the container
exec "$@"
