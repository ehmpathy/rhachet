#!/usr/bin/env bash
######################################################################
# .what = walk every order in which a sock's wakes, their children, and
#         the gates of runs may take their steps, and look for an event
#         that is left with a place free
#
# .why  = who wakes whom, as a place frees, is spread over four
#         processes. a design on paper can lose a wake in an order no one
#         thought of; a walk of all of them can't miss it, within its size
#
# usage:
#   rhx mech.sock.rounds.probe
#   rhx mech.sock.rounds.probe --design now --trace
#   rhx mech.sock.rounds.probe --most 1000000     # moments per case
#
# guarantee:
#   - in memory alone: starts no process, writes no file
#   - `now` is the design; each other name puts one rule back as it was,
#     and has to fail, or the walk would prove naught
#   - exit 0 = the design leaves none, and each other one does · 1 = not so
#     · 2 = no such design
######################################################################
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node --max-old-space-size=6000 "$SKILL_DIR/mech.sock.rounds.probe.js" "$@"
