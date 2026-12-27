#!/bin/sh
cd "$(dirname "$0")" || exit 1
if [ ! -x "./kanadeus" ]; then
  echo "Extract every file in the ZIP before opening Start Kanadeus.command."
  echo "If macOS blocked the binary or it is not executable, see START HERE.txt."
  printf "Press Return to close..."
  read -r _
  exit 1
fi
"./kanadeus" --open
status=$?
if [ "$status" -ne 0 ]; then
  echo ""
  echo "Check if Kanadeus is already running. See START HERE.txt for help."
  printf "Press Return to close..."
  read -r _
  exit "$status"
fi
