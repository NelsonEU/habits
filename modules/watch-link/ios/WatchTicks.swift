import Foundation
import SQLite3
import UserNotifications

/// A tick from the watch: one habit ticked or unticked on a day. Format 1, see src/domain/watch.ts.
struct WatchTick {
  static let format = 1

  let habitId: Int
  let day: String
  let ticked: Bool

  /// Nil for anything this version doesn't understand (a newer watch app, say).
  init?(_ raw: [String: Any]) {
    guard (raw["v"] as? Int) == Self.format,
          let habitId = raw["habitId"] as? Int,
          let day = raw["day"] as? String,
          day.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil,
          let ticked = raw["ticked"] as? Bool
    else { return nil }
    self.habitId = habitId
    self.day = day
    self.ticked = ticked
  }
}

/// Applies watch ticks natively, so they count even when the app's JavaScript isn't running
/// (iOS wakes the app in the background for a watch message, but only briefly).
enum WatchTicks {
  /// Writes the tick to the app's database, the one expo-sqlite opens as "habits.db".
  /// Returns false if nothing could be written (no database yet, or it's busy).
  static func write(_ tick: WatchTick) -> Bool {
    guard let path = databasePath(), FileManager.default.fileExists(atPath: path) else { return false }
    var db: OpaquePointer?
    guard sqlite3_open_v2(path, &db, SQLITE_OPEN_READWRITE, nil) == SQLITE_OK else {
      sqlite3_close(db)
      return false
    }
    defer { sqlite3_close(db) }
    // The app may be writing at the same moment.
    sqlite3_busy_timeout(db, 2000)
    // Through the habits table, so a habit deleted since is skipped.
    let sql = tick.ticked
      ? "INSERT OR IGNORE INTO checks (habit_id, day) SELECT id, ?2 FROM habits WHERE id = ?1"
      : "DELETE FROM checks WHERE habit_id = ?1 AND day = ?2"
    return run(db, sql, tick.habitId, tick.day)
  }

  /// Removes the reminders a tick makes pointless, as the app would when it next reschedules:
  /// that habit's reminders on that day, and the general ones once every habit of that day is
  /// ticked. An untick doesn't bring reminders back here: the app reschedules them when it opens.
  static func cancelReminders(after tick: WatchTick) {
    guard tick.ticked else { return }
    let allTicked = untickedCount(on: tick.day) == 0
    let center = UNUserNotificationCenter.current()
    center.getPendingNotificationRequests { requests in
      let ids = requests.filter { request in
        // expo-notifications keeps a notification's `data` under "body".
        let data = request.content.userInfo["body"] as? [String: Any]
        if let habitId = data?["habitId"] as? Int {
          return habitId == tick.habitId && (data?["day"] as? String) == tick.day
        }
        return allTicked && day(of: request.trigger) == tick.day
      }.map(\.identifier)
      if !ids.isEmpty { center.removePendingNotificationRequests(withIdentifiers: ids) }
    }
  }

  // MARK: Helpers

  private static func databasePath() -> String? {
    FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?
      .appendingPathComponent("SQLite/habits.db").path
  }

  /// Habits of that day (started, not archived) still unticked; nil if it can't be read.
  private static func untickedCount(on day: String) -> Int? {
    guard let path = databasePath() else { return nil }
    var db: OpaquePointer?
    guard sqlite3_open_v2(path, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else {
      sqlite3_close(db)
      return nil
    }
    defer { sqlite3_close(db) }
    sqlite3_busy_timeout(db, 2000)
    let sql = """
      SELECT COUNT(*) FROM habits h WHERE h.archived_at IS NULL AND h.start_day <= ?1
      AND NOT EXISTS (SELECT 1 FROM checks c WHERE c.habit_id = h.id AND c.day = ?1)
      """
    var statement: OpaquePointer?
    guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK else { return nil }
    defer { sqlite3_finalize(statement) }
    sqlite3_bind_text(statement, 1, day, -1, transient)
    guard sqlite3_step(statement) == SQLITE_ROW else { return nil }
    return Int(sqlite3_column_int64(statement, 0))
  }

  private static func run(_ db: OpaquePointer?, _ sql: String, _ habitId: Int, _ day: String) -> Bool {
    var statement: OpaquePointer?
    guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK else { return false }
    defer { sqlite3_finalize(statement) }
    sqlite3_bind_int64(statement, 1, Int64(habitId))
    sqlite3_bind_text(statement, 2, day, -1, transient)
    return sqlite3_step(statement) == SQLITE_DONE
  }

  /// The local day ("YYYY-MM-DD") a scheduled notification fires on.
  private static func day(of trigger: UNNotificationTrigger?) -> String? {
    let date = (trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate()
      ?? (trigger as? UNTimeIntervalNotificationTrigger)?.nextTriggerDate()
    guard let date else { return nil }
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    guard let y = parts.year, let m = parts.month, let d = parts.day else { return nil }
    return String(format: "%04d-%02d-%02d", y, m, d)
  }

  /// SQLite copies the bound text (Swift's string buffer doesn't outlive the call).
  private static let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
}
