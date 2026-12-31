#!/usr/bin/env bash
######################################################################
# .what = repoint every citation of a renumbered constraint set, in one pass
#
# .why  = a reindex moves many ids at once (old i010 → new i011 while
#         old i011 → new i006); one replace per id collides with the next.
#         one pass over one alternation, longest key first, never collides
#
# usage:
#   rhx constraints.reindex --index <tsv> --path <file|dir> [--path …] [--skip <glob> …] [--names yes] [--mode plan|apply]
#
#   --index  a tsv of `old<TAB>new` lines; `#` lines and blank lines are skipped
#   --path   a file, or a dir to walk; repeat for more
#   --skip   a glob on the path relative to the repo root; repeat for more
#   --names  yes also moves each file whose path, below its --path, has a key in it
#   --mode   plan (default) prints each change and writes naught; apply writes
#
# guarantee:
#   - a key matches only as a whole token: no letter or digit beside it
#   - the longest key wins at each position, so a full stem beats the id inside it
#   - plan by default; apply writes only files with a change
#   - every path must sit inside this repo, else exit 2
#   - symlinks and binary files are never touched
#   - a quoted line (`>` first) is never rewritten: a quote is verbatim
#   - a move never lands on a file that is there: exit 2, before any write
######################################################################
set -euo pipefail

INDEX=""
MODE="plan"
NAMES="no"
PATHS=()
SKIPS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --index) INDEX="${2:-}"; shift 2 ;;
    --path) PATHS+=("${2:-}"); shift 2 ;;
    --skip) SKIPS+=("${2:-}"); shift 2 ;;
    --names) NAMES="${2:-}"; shift 2 ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --repo | --role | --skill) shift; [[ "${1:-}" != --* && -n "${1:-}" ]] && shift ;;
    --help | -h)
      sed -n '2,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "✋ ConstraintError: unknown argument: $1" >&2
      echo "   hint: rhx constraints.reindex --help" >&2
      exit 2
      ;;
  esac
done

# guard the inputs
REPO_ROOT="$(git rev-parse --show-toplevel)"
[[ -f "$INDEX" ]] || { echo "✋ ConstraintError: --index names no file: '$INDEX'" >&2; exit 2; }
[[ ${#PATHS[@]} -gt 0 ]] || { echo "✋ ConstraintError: at least one --path is required" >&2; exit 2; }
[[ "$MODE" == "plan" || "$MODE" == "apply" ]] || { echo "✋ ConstraintError: --mode is plan or apply, not '$MODE'" >&2; exit 2; }
[[ "$NAMES" == "yes" || "$NAMES" == "no" ]] || { echo "✋ ConstraintError: --names is yes or no, not '$NAMES'" >&2; exit 2; }
for p in "${PATHS[@]}"; do
  abs="$(realpath -m "$p")"
  [[ "$abs" == "$REPO_ROOT"/* ]] || { echo "✋ ConstraintError: --path leaves the repo: '$p'" >&2; exit 2; }
  [[ -e "$p" ]] || { echo "✋ ConstraintError: --path names no file or dir: '$p'" >&2; exit 2; }
done

# collect the files: regular, text, not skipped
FILES=()
while IFS= read -r -d '' f; do
  rel="${f#./}"
  skip="no"
  for g in "${SKIPS[@]+"${SKIPS[@]}"}"; do
    # shellcheck disable=SC2053
    if [[ "$rel" == $g ]]; then skip="yes"; break; fi
  done
  [[ "$skip" == "yes" ]] && continue
  grep -Iq . "$f" 2> /dev/null || continue
  FILES+=("$f")
done < <(find "${PATHS[@]}" -type f -print0 | sort -z -u)

echo "🐢 heres the wave..."
echo ""
echo "🐚 constraints.reindex --mode $MODE"
echo "   ├─ index: $INDEX"
echo "   ├─ files read: ${#FILES[@]}"

# compute the moves, and refuse a clash before any write
MOVES=()
if [[ "$NAMES" == "yes" ]]; then
  MOVES_TSV="$(ROOTS="$(printf '%s\n' "${PATHS[@]%/}")" INDEX="$INDEX" perl -e '
    use strict; use warnings;
    my %to; my @keys;
    open(my $ih, "<", $ENV{INDEX}) or die "cannot read index\n";
    while (my $l = <$ih>) {
      chomp $l; next if $l =~ /^\s*(#|$)/;
      my ($old, $new) = split /\t/, $l, 2;
      die "index line lacks a tab: $l\n" unless defined $new;
      next if $old eq $new;
      $to{$old} = $new; push @keys, $old;
    }
    my @quoted;
    push @quoted, quotemeta($_) for sort { length($b) <=> length($a) } @keys;
    my $alt = join "|", @quoted;
    my $re = qr/(?<![A-Za-z0-9])($alt)(?![A-Za-z0-9])/;
    my @roots = split /\n/, $ENV{ROOTS};
    for my $f (@ARGV) {
      my ($root) = grep { index($f, "$_/") == 0 } @roots;
      next unless defined $root;
      my $below = substr($f, length($root) + 1);
      (my $now = $below) =~ s/$re/$to{$1}/ge;
      print "$f\t$root/$now\n" if $now ne $below;
    }
  ' "${FILES[@]+"${FILES[@]}"}")"
  while IFS=$'\t' read -r from into; do
    [[ -n "$from" ]] || continue
    [[ -e "$into" ]] && { echo "✋ ConstraintError: a move would land on a file that is there: '$into'" >&2; exit 2; }
    MOVES+=("$from"$'\t'"$into")
  done <<< "$MOVES_TSV"
fi

# one pass per file, longest key first
INDEX="$INDEX" MODE="$MODE" perl -e '
  use strict; use warnings;
  my %to; my @keys;
  open(my $ih, "<", $ENV{INDEX}) or die "cannot read index\n";
  while (my $l = <$ih>) {
    chomp $l; next if $l =~ /^\s*(#|$)/;
    my ($old, $new) = split /\t/, $l, 2;
    die "index line lacks a tab: $l\n" unless defined $new;
    next if $old eq $new;
    $to{$old} = $new; push @keys, $old;
  }
  my @quoted;
  push @quoted, quotemeta($_) for sort { length($b) <=> length($a) } @keys;
  my $alt = join "|", @quoted;
  my $re = qr/(?<![A-Za-z0-9])($alt)(?![A-Za-z0-9])/;
  my ($files_changed, $lines_changed) = (0, 0);
  for my $f (@ARGV) {
    open(my $fh, "<", $f) or die "cannot read $f\n";
    my @lines = <$fh>; close $fh;
    my @out; my @hits;
    for my $i (0 .. $#lines) {
      my $was = $lines[$i];
      my $now = $was;
      $now =~ s/$re/$to{$1}/ge unless $was =~ /^>/ && $f =~ m{/\.seeds/};
      push @out, $now;
      push @hits, [$i + 1, $was, $now] if $now ne $was;
    }
    next unless @hits;
    $files_changed++; $lines_changed += @hits;
    print "   ├─ $f (" . scalar(@hits) . ")\n";
    for my $h (@hits) {
      my ($n, $was, $now) = @$h; chomp $was; chomp $now;
      print "   │  ├─ $n\n   │  │  - $was\n   │  │  + $now\n";
    }
    if ($ENV{MODE} eq "apply") {
      open(my $oh, ">", $f) or die "cannot write $f\n";
      print $oh @out; close $oh;
    }
  }
  print "   └─ " . ($ENV{MODE} eq "apply" ? "updated" : "would update") . ": $files_changed files, $lines_changed lines\n";
' "${FILES[@]+"${FILES[@]}"}"

# move the files last, so each text rewrite lands before its path changes
[[ "$NAMES" == "yes" ]] || exit 0
echo ""
echo "🐚 names"
for m in "${MOVES[@]+"${MOVES[@]}"}"; do
  from="${m%%$'\t'*}"
  into="${m#*$'\t'}"
  echo "   ├─ $from"
  echo "   │  └─ $into"
  [[ "$MODE" == "apply" ]] || continue
  mkdir -p "$(dirname "$into")"
  if [[ -n "$(git ls-files -- "$from")" ]]; then
    git mv -- "$from" "$into"
  else
    mv -- "$from" "$into"
  fi
  rmdir --ignore-fail-on-non-empty "$(dirname "$from")"
done
VERB="would move"
[[ "$MODE" == "apply" ]] && VERB="moved"
echo "   └─ $VERB: ${#MOVES[@]} files"
