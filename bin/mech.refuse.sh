#!/bin/sh
# .what = what each stand-in of `mech.refuse/` does: refuse the call, or pass it on to the real program
# .why  = what a scheduler starts is in no invocation, so no budget binds it and no one ends it. a cron is that
#         same work, declared: it has a budget, a record, and goes with its role
#
# .note = these are first on an invocation's PATH alone. rhachet's own calls go past them
# .note = no program but the shell's own words, since an invocation may have a PATH with naught on it

# refuse the call: $1 = the call, as a person knows it
mech_refuse() {
  skill="${RHACHET_MECH_DIR##*/.agent/.cache/}"
  {
    echo "✋ ConstraintError: a skill can't call \`$1\`, since no budget would bind what it starts"
    [ -n "$skill" ] && echo "   ├─ skill = skill://$skill"
    echo "   └─ solve = declare a cron in the mech.yml of its role, and run \`rhx init\`"
    echo "      ├─ triggs:"
    echo "      │    cron:"
    echo "      │      - { source: rhx get cron://PT1H --output echo, invoke: rhx <skill> }"
    echo "      └─ a cron has a budget and a record, and goes away with its role"
  } >&2
  exit 2
}

# pass the call on: $1 = the program, and the rest its args
# .note = only a dir past the stand-ins is looked in. one ahead of them may be a skill's own wrapper, that has
#         just called this, and the two would call each other for good
mech_pass() {
  name="$1"
  shift
  rest="$PATH:"
  rest="${rest##*/mech.refuse:}"
  while [ -n "$rest" ]; do
    dir="${rest%%:*}"
    rest="${rest#*:}"
    [ -x "${dir:-.}/$name" ] && [ ! -d "${dir:-.}/$name" ] && exec "${dir:-.}/$name" "$@"
  done
  echo "$name: command not found" >&2
  exit 127
}
