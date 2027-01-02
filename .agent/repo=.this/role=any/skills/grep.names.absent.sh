#!/usr/bin/env bash
######################################################################
# .what = list each code name a doc uses that no code file has, with the
#         doc lines it is on
#
# .why  = a design doc lags each rename; this finds the stale names at once,
#         with no eye on each line
#
# usage:
#   rhx grep.names.absent --doc <file.md>
#   rhx grep.names.absent --doc <file.md> --since 2290 --until 4658
#
# guarantee:
#   - reads only inside the repo; writes naught
#   - a name = a camelCase or PascalCase word of two humps or more, or a
#     `*.ts`, `*.rs`, `*.sh` file name
#   - code = git's files under src, bin, blackbox, and .agent/repo=.this skills
#   - exit 0 with the list, empty or not; exit 2 on bad input
######################################################################
set -euo pipefail

DOC=""
SINCE=1
UNTIL=999999
while [[ $# -gt 0 ]]; do
  case "$1" in
    --doc) DOC="${2:-}"; shift 2 ;;
    --since) SINCE="${2:-}"; shift 2 ;;
    --until) UNTIL="${2:-}"; shift 2 ;;
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -e '1,2d' -e '/^###/Q' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx grep.names.absent --help" >&2
      exit 2
      ;;
  esac
done

# guard the inputs
[[ -n "$DOC" && -f "$DOC" ]] || { echo "✋ ConstraintError: --doc must name a file" >&2; exit 2; }
[[ "$SINCE" =~ ^[0-9]+$ && "$UNTIL" =~ ^[0-9]+$ ]] || { echo "✋ ConstraintError: --since and --until take a line number" >&2; exit 2; }
REPO_ROOT="$(git rev-parse --show-toplevel)"
abs="$(realpath -m "$DOC")"
[[ "$abs" == "$REPO_ROOT"/* ]] || { echo "✋ ConstraintError: --doc leaves the repo: '$DOC'" >&2; exit 2; }

# read each word of the code, and each file name; then print the doc's names that are not among them
cd "$REPO_ROOT"
git ls-files --cached --others --exclude-standard -- src bin blackbox '.agent/repo=.this/role=any/skills' \
  | DOC="$abs" SINCE="$SINCE" UNTIL="$UNTIL" perl -e '
      my %seen;
      while (my $file = <STDIN>) {
        chomp $file;
        next if -l $file || !-f $file;
        next if $file =~ /grep\.names\.absent\.sh$/;
        (my $base = $file) =~ s{.*/}{};
        $seen{$base} = 1;
        $seen{$_} = 1 for $file =~ /([A-Za-z][A-Za-z0-9]*)/g;
        open(my $in, "<", $file) or next;
        while (<$in>) { $seen{$_} = 1 for /([A-Za-z][A-Za-z0-9]*)/g; }
      }
      my %lines;
      open(my $doc, "<", $ENV{DOC}) or die "no doc";
      while (<$doc>) {
        next if $. < $ENV{SINCE};
        last if $. > $ENV{UNTIL};
        my %here;
        $here{$_} = 1 for grep { /[a-z0-9][A-Z]/ } /\b([A-Za-z][A-Za-z0-9]*)\b/g;
        $here{$_} = 1 for /\b([A-Za-z][\w.]*\.(?:ts|rs|sh))\b/g;
        for (keys %here) { push @{ $lines{$_} }, $. unless $seen{$_}; }
      }
      print "$_ = @{ $lines{$_} }\n" for sort keys %lines;
    '
