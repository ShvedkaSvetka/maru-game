#!/usr/bin/env bash
# Runs every dead-code scan at once and prints the results one after another.
# Changes nothing in the project. Run from the project root:
#   bash .claude/skills/dead-code/scripts/scan.sh [folder] [--include-tests]
set -u
here=.claude/skills/dead-code/scripts
folder=src
tests=()
skip_tests=(--ignore-pattern '**/*.test.ts')
for arg in "$@"; do
  case $arg in
    --include-tests) tests=(--include-tests); skip_tests=() ;;
    --*) echo "Unknown option: $arg" >&2; exit 2 ;;
    *) folder=${arg%/} ;;
  esac
done
[ -d "$folder" ] || { echo "No such folder: $folder" >&2; exit 2; }
[ -x node_modules/.bin/knip ] || { echo "knip is not installed. Run npm ci first." >&2; exit 2; }

# Overwritten by the next scan, so nothing has to be deleted.
out=node_modules/.cache/dead-code
mkdir -p "$out"
npx tsc --noEmit --allowUnreachableCode false --allowUnusedLabels false > "$out/1" 2>&1 &
npx eslint --config $here/reachability.config.js ${skip_tests[@]+"${skip_tests[@]}"} "$folder" > "$out/2" 2>&1 &
npx knip --no-exit-code --include files,exports,types,dependencies,unlisted,duplicates,enumMembers,cycles > "$out/3" 2>&1 &
npx knip --no-exit-code --production --include files,exports,types > "$out/4" 2>&1 &
node $here/analyze-source.mjs "$folder" ${tests[@]+"${tests[@]}"} > "$out/5" 2>&1 &
node $here/find-unused-assets.mjs > "$out/6" 2>&1 &
wait

show() {
  printf '\n######## %s\n' "$2"
  if [ -s "$out/$1" ]; then cat "$out/$1"; else echo 'Nothing found.'; fi
}
show 1 'tsc: unused locals and parameters, code after return'
show 2 'eslint: conditions that never change, values overwritten before use (read each one: many are guards)'
show 3 'knip: files, exports, types, packages, circular imports (whole project)'
show 4 'knip without tests: anything here and not above is used only by tests or its own file (whole project)'
show 5 "analyze-source: unread fields and methods, @deprecated, commented-out code ($folder)"
show 6 'find-unused-assets: files, styles, page names, package sections (whole project)'
