#!/usr/bin/env bash
# generate-changelog.sh — generate CHANGELOG.md from Conventional Commits.
#
# Language-agnostic: reads git history only. No dependencies beyond git and
# bash (unlike git-cliff, which needs a Rust toolchain or a downloaded
# binary — this script is the zero-dependency baseline; projects that want
# git-cliff's full feature set may switch, keeping this file's output
# format as the baseline).
#
# Format: Keep a Changelog (https://keepachangelog.com) + Semantic
# Versioning. One section per `v*` tag (newest first); everything after
# the newest tag lands in [Unreleased].
#
# Usage:
#   scripts/generate-changelog.sh              # write CHANGELOG.md
#   scripts/generate-changelog.sh --stdout     # preview (no write)
#   scripts/generate-changelog.sh --help
#
# Environment overrides:
#   TAG_PATTERN   glob of release tags (default: v[0-9]*)
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

TAG_PATTERN="${TAG_PATTERN:-v[0-9]*}"

HEADER="${HEADER:-# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).}"

usage() {
  cat <<'EOF'
Usage: scripts/generate-changelog.sh [--stdout] [--help]

Generates CHANGELOG.md from Conventional Commits (Keep a Changelog format).
One dated section per v* tag (TAG_PATTERN env overrides the glob, default
v[0-9]*); commits after the newest tag land in [Unreleased]. Non-conventional
commits are skipped.

  (no args)     write CHANGELOG.md
  --stdout      print to stdout, write nothing
  --help        this text
EOF
}

output="CHANGELOG.md"
case "${1:-}" in
  --stdout) output="-" ;;
  --help|-h) usage; exit 0 ;;
  "") ;;
  *) echo "unknown option: $1 (try --help)" >&2; exit 2 ;;
esac

# --- commit records ------------------------------------------------------------
# Emits 0x1e-separated records of: 0x01 subject 0x1f body, oldest first.
# tformat terminates each record with \n (stripped again below) so the
# last record survives the read loop.
collect_commits() { # $1 = revision range ("" = whole history)
  if [ -n "$1" ]; then
    git log --no-merges --reverse --pretty=tformat:'%x01%s%x1f%b%x1e' "$1"
  else
    git log --no-merges --reverse --pretty=tformat:'%x01%s%x1f%b%x1e'
  fi
}

# --- section rendering ----------------------------------------------------------
# Reads commit records on stdin, prints grouped markdown. Non-conventional
# commits (including uppercase "types") are skipped — free-form history
# stays out of the changelog by design.
render_records() {
  local rec subject body type scope desc bang line
  local -a breaking=() added=() changed=() fixed=() deps=() docs=() other=()

  while IFS= read -r -d $'\x1e' rec || [ -n "$rec" ]; do
    rec="${rec#$'\n'}"                        # strip tformat's inter-record \n
    rec="${rec%$'\n'}"                        # strip any trailing \n (body edge)
    rec="${rec#$'\x01'}"                      # strip leading SOH
    [[ "$rec" == *$'\x1f'* ]] || continue
    subject="${rec%%$'\x1f'*}"
    body="${rec#*$'\x1f'}"

    # Conventional header: type(scope)!: description
    if [[ ! "$subject" =~ ^([a-z]+)(\(([^\)]*)\))?(!)?:[[:space:]]*(.+)$ ]]; then
      continue
    fi
    type="${BASH_REMATCH[1]}"
    scope="${BASH_REMATCH[3]}"
    bang="${BASH_REMATCH[4]}"
    desc="${BASH_REMATCH[5]}"

    line="- ${desc}"
    [ -n "$scope" ] && line="- **${scope}**: ${desc}"

    # Breaking: `!` marker or BREAKING CHANGE footer → breaking group only.
    if [ -n "$bang" ] || [[ "$body" == *"BREAKING CHANGE:"* ]] || [[ "$body" == *"BREAKING-CHANGE:"* ]]; then
      breaking+=("$line")
      continue
    fi

    case "$type" in
      feat)                       added+=("$line") ;;
      fix)                        fixed+=("$line") ;;
      perf|refactor|revert|style) changed+=("$line") ;;
      docs)                       docs+=("$line") ;;
      chore)
        if [ "$scope" = "deps" ] || [ "$scope" = "dependencies" ]; then
          deps+=("$line")
        else
          other+=("$line")
        fi ;;
      *)                          other+=("$line") ;;
    esac
  done

  # Emit non-empty groups in Keep-a-Changelog-ish order (namerefs, bash 4.3+).
  emit_group "⚠ Breaking changes" breaking
  emit_group "Added"             added
  emit_group "Changed"           changed
  emit_group "Fixed"             fixed
  emit_group "Dependencies"      deps
  emit_group "Documentation"     docs
  emit_group "Other"             other
}

emit_group() { # $1 = heading, $2 = name of the array to print
  local heading="$1"
  local -n _entries="$2"
  [ "${#_entries[@]}" -gt 0 ] || return 0
  printf '### %s\n\n' "$heading"
  printf '%s\n\n' "${_entries[@]}"
}

# --- assemble -------------------------------------------------------------------
mapfile -t tags < <(git tag --list "$TAG_PATTERN" --sort=version:refname)  # oldest first
n_tags="${#tags[@]}"

render_changelog() {
  printf '%s\n' "$HEADER"
  printf '\n<!-- Generated by scripts/generate-changelog.sh from Conventional Commits. Do not edit by hand. -->\n'

  # No commits yet (fresh template repo) — nothing to generate.
  if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
    printf '\n_No commits yet — land Conventional Commits, then regenerate._\n'
    return 0
  fi

  local -a sections=()   # rendered chunks, oldest first; printed newest first
  local prev="" t range records date rendered i

  # Tagged sections (oldest → newest).
  for ((i = 0; i < n_tags; i++)); do
    t="${tags[$i]}"
    if [ -n "$prev" ]; then range="${prev}..${t}"; else range="$t"; fi
    records=$(collect_commits "$range")
    if [ -n "$records" ]; then
      rendered=$(printf '%s' "$records" | render_records)
      if [ -n "$rendered" ]; then
        date=$(git log -1 --format=%cd --date=short "$t")
        sections+=("## [${t#v}] - ${date}"$'\n'"$rendered")
      fi
    fi
    prev="$t"
  done

  # Unreleased section: everything after the newest tag (or whole history).
  if [ "$n_tags" -gt 0 ]; then
    range="${tags[$((n_tags - 1))]}..HEAD"
  else
    range="HEAD"
  fi
  records=$(collect_commits "$range")
  if [ -n "$records" ]; then
    rendered=$(printf '%s' "$records" | render_records)
    [ -n "$rendered" ] && sections+=("## [Unreleased]"$'\n'"$rendered")
  fi

  if [ "${#sections[@]}" -eq 0 ]; then
    printf '\n_No recorded changes yet — tag a `vX.Y.Z` release or land Conventional Commits._\n'
    return 0
  fi
  for ((i = ${#sections[@]} - 1; i >= 0; i--)); do
    printf '\n%s\n' "${sections[$i]}"
  done
}

if [ "$output" = "-" ]; then
  render_changelog
else
  render_changelog > "$output"
  echo "[changelog] wrote $output ($(git rev-list --count HEAD 2>/dev/null || echo '?') commits, $n_tags tags)" >&2
fi
