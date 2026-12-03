import SwiftUI
import WatchKit

/// One of today's habits, as the watch shows it. Same fields as the phone's WatchHabit
/// (src/domain/watch.ts).
struct WatchHabit: Identifiable, Equatable, Codable {
  let id: Int
  var name: String
  /// "#RRGGBB", one of the app's habit colors.
  var color: String
  /// Days in a row up to yesterday: the phone computes it, the watch adds today's tick.
  var streakBeforeToday: Int
  var ticked: Bool

  var streak: Int { streakBeforeToday + (ticked ? 1 : 0) }
}

/// Phone → watch: the habits of `day` ("YYYY-MM-DD"). Format version 1 of src/domain/watch.ts.
struct WatchPayload: Codable, Equatable {
  static let version = 1
  let v: Int
  let day: String
  let habits: [WatchHabit]
}

/// Calendar days as "YYYY-MM-DD" in the watch's timezone, like the phone stores them.
enum Day {
  private static var calendar: Calendar { Calendar(identifier: .gregorian) }

  static func of(_ date: Date) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }

  static func before(_ day: String) -> String? {
    let parts = day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3,
          let date = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])),
          let previous = calendar.date(byAdding: .day, value: -1, to: date)
    else { return nil }
    return of(previous)
  }
}

/// Today's habits and their ticks. The phone's latest payload is the base; ticks made here are
/// shown at once and kept as pending until a payload from the phone includes them.
@MainActor
final class HabitStore: ObservableObject {
  @Published private(set) var payload: WatchPayload?
  /// Ticks made on the watch the phone hasn't confirmed yet, by "habitId|day".
  @Published private var pending: [String: Bool]
  @Published private(set) var today: String

  /// Sends a tick to the phone; set by the app once the phone link exists.
  var sendTick: ((_ habitId: Int, _ day: String, _ ticked: Bool) -> Void)?

  private let defaults: UserDefaults?
  private static let payloadKey = "payload"
  private static let pendingKey = "pendingTicks"

  /// The store used by the app, restored from the last session so it opens with data
  /// even when the phone is out of reach.
  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    payload = (defaults.data(forKey: Self.payloadKey)).flatMap { try? JSONDecoder().decode(WatchPayload.self, from: $0) }
    pending = defaults.dictionary(forKey: Self.pendingKey) as? [String: Bool] ?? [:]
    today = Day.of(Date())
  }

  /// A store with fixed data and no storage, for previews.
  init(preview payload: WatchPayload?) {
    defaults = nil
    self.payload = payload
    pending = [:]
    today = payload?.day ?? Day.of(Date())
  }

  /// Nothing received from the phone yet.
  var waitingForPhone: Bool { payload == nil }

  var habits: [WatchHabit] {
    guard let payload else { return [] }
    let tick = { (id: Int, day: String) in self.pending["\(id)|\(day)"] }
    let synced = payload.habits.map { h -> WatchHabit in
      var h = h
      h.ticked = tick(h.id, payload.day) ?? h.ticked
      return h
    }
    if payload.day == today { return synced }
    // The payload is from an earlier day (the phone hasn't sent today's yet): roll it forward.
    let fromYesterday = payload.day == Day.before(today)
    return synced.map { h in
      var h = h
      h.streakBeforeToday = fromYesterday && h.ticked ? h.streak : 0
      h.ticked = tick(h.id, today) ?? false
      return h
    }
  }

  var tickedCount: Int { habits.filter(\.ticked).count }

  func toggle(_ id: WatchHabit.ID) {
    guard let habit = habits.first(where: { $0.id == id }) else { return }
    let ticked = !habit.ticked
    pending["\(id)|\(today)"] = ticked
    save()
    sendTick?(id, today, ticked)
    WKInterfaceDevice.current().play(ticked ? .success : .click)
  }

  /// A payload from the phone, as JSON. Ignored if it's in a format this version doesn't know.
  func receive(json: String) {
    guard let data = json.data(using: .utf8),
          let next = try? JSONDecoder().decode(WatchPayload.self, from: data),
          next.v == WatchPayload.version
    else { return }
    payload = next
    // Pending ticks the phone now reflects are done; so are those older than yesterday.
    let yesterday = Day.before(today) ?? today
    pending = pending.filter { key, ticked in
      let parts = key.split(separator: "|")
      guard parts.count == 2, let id = Int(parts[0]) else { return false }
      let day = String(parts[1])
      if day < yesterday { return false }
      if day == next.day, let h = next.habits.first(where: { $0.id == id }) { return h.ticked != ticked }
      return true
    }
    save()
  }

  /// Sends again the ticks the phone hasn't reflected yet, in case one was lost on the way.
  /// Safe to repeat: a tick sets a state, it doesn't flip it.
  func resendPending() {
    for (key, ticked) in pending {
      let parts = key.split(separator: "|")
      guard parts.count == 2, let id = Int(parts[0]) else { continue }
      sendTick?(id, String(parts[1]), ticked)
    }
  }

  /// Call when the app comes back: the day may have changed since.
  func refreshDay() {
    let now = Day.of(Date())
    if now != today { today = now }
  }

  private func save() {
    guard let defaults else { return }
    defaults.set(try? JSONEncoder().encode(payload), forKey: Self.payloadKey)
    defaults.set(pending, forKey: Self.pendingKey)
  }
}

extension WatchPayload {
  /// Stand-ins for previews.
  static let sample = WatchPayload(v: 1, day: Day.of(Date()), habits: [
    WatchHabit(id: 1, name: "No screens in bed", color: "#F0B35A", streakBeforeToday: 22, ticked: true),
    WatchHabit(id: 2, name: "Read 10 pages", color: "#6E9BF2", streakBeforeToday: 46, ticked: true),
    WatchHabit(id: 3, name: "Walk 30 minutes", color: "#80DAB5", streakBeforeToday: 8, ticked: false),
    WatchHabit(id: 4, name: "Floss", color: "#D3B8FF", streakBeforeToday: 3, ticked: false),
  ])
}
