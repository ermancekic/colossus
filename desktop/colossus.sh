#!/bin/sh
# Starts Colossus. The browser inside locks its pages into a sandbox. Some systems, Ubuntu since 24.04 among them, do
# not let a program from a folder set one up, and then it would not start at all. The game only ever shows its own
# files and never goes online, so there it runs without one.
here=$(dirname "$(readlink -f "$0")")
if [ "$(id -u)" = 0 ] || ! unshare --user --map-root-user true 2>/dev/null; then
  set -- --no-sandbox "$@"
fi
exec "$here/colossus-window" "$@"
