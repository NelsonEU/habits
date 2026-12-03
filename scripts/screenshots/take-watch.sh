#!/bin/bash
# Takes the Apple Watch App Store screenshots, in English and French, with the demo data of seed.py
# (the same habits as the iPhone screenshots): today with 3 of 4 ticked, then all done.
# Run it in a terminal: it pauses for you to scroll the watch to "All done" (simctl can't scroll).
# The watch app gets its habits from the iPhone app, so this seeds the paired iPhone simulator.
# Requires the app (with its watch app) installed on both simulators, paired, and booted.
# The watch simulator can't fake its clock: the screenshots show the time they're taken at.
# Output: store/screenshots/watch/<lang>/<n>-<screen>.png (416×496 on a 46 mm watch)
set -euo pipefail
cd "$(dirname "$0")/../.."

PHONE="${PHONE:-iPhone 18 Pro}"
WATCH="${WATCH:-Apple Watch Series 11 (46mm)}"
APP=com.arnaudetienne.habitudes
WATCH_APP=$APP.watchkitapp
TODAY=$(date +%F)

DB="$(xcrun simctl get_app_container "$PHONE" "$APP" data)/Documents/SQLite/habits.db"

locale() { [ "$1" = fr ] && echo fr_FR || echo en_US; }

# Restarts the iPhone app so it sends the watch its habits, then gives the watch time to get them.
send_to_watch() {
  xcrun simctl terminate "$PHONE" "$APP" 2>/dev/null || true
  xcrun simctl launch "$PHONE" "$APP" >/dev/null
  sleep 15
}

shot() { # <lang> <name>
  xcrun simctl io "$WATCH" screenshot "store/screenshots/watch/$1/$2.png" >/dev/null
  echo "  watch/$1/$2"
}

for lang in en fr; do
  mkdir -p "store/screenshots/watch/$lang"
  xcrun simctl terminate "$WATCH" "$WATCH_APP" 2>/dev/null || true
  xcrun simctl terminate "$PHONE" "$APP" 2>/dev/null || true
  python3 scripts/screenshots/seed.py "$DB" "$lang" "$TODAY"
  xcrun simctl launch "$WATCH" "$WATCH_APP" -AppleLanguages "($lang)" -AppleLocale "$(locale "$lang")" >/dev/null
  send_to_watch
  shot "$lang" 1-today

  # Tick the last habit (Floss) on the phone: the watch shows "All done".
  xcrun simctl terminate "$PHONE" "$APP"
  sqlite3 "$DB" "INSERT OR IGNORE INTO checks (habit_id, day) SELECT id, '$TODAY' FROM habits WHERE sort_order = 3"
  send_to_watch
  read -rp "  Scroll the watch down to \"All done\", then press Enter " </dev/tty
  shot "$lang" 2-all-done
done

sips -g pixelWidth -g pixelHeight "store/screenshots/watch/en/1-today.png" | tail -2
