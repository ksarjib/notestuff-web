#!/usr/bin/env bash
# Prints migration files in the order they must be run.
# Does not execute them (use Supabase SQL editor or CLI for that).

set -e
DIR="$(cd "$(dirname "$0")" && pwd)/migrations"
echo "NoteStuff migrations (run in this order):"
echo "----------------------------------------"
ls -1 "$DIR"/*.sql | sort | while read -r f; do
  echo "  $(basename "$f")"
done
echo
echo "Apply via:"
echo "  1. Supabase Dashboard → SQL Editor (paste each file)"
echo "  2. or: supabase db push"
