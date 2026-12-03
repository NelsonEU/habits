import SwiftUI
import WatchKit

/// One of today's habits, as the watch sees it.
struct WatchHabit: Identifiable, Equatable {
  let id: Int
  var name: String
  /// "#RRGGBB", one of the app's habit colors.
  var color: String
  /// Days in a row up to yesterday: the phone computes it, the watch adds today's tick.
  var streakBeforeToday: Int
  var ticked: Bool

  var streak: Int { streakBeforeToday + (ticked ? 1 : 0) }
}

/// Today's habits and their ticks. For now it holds sample data; the phone will feed it later.
@MainActor
final class HabitStore: ObservableObject {
  @Published var habits: [WatchHabit]

  init(habits: [WatchHabit] = WatchHabit.samples) {
    self.habits = habits
  }

  var tickedCount: Int { habits.filter(\.ticked).count }

  func toggle(_ id: WatchHabit.ID) {
    guard let index = habits.firstIndex(where: { $0.id == id }) else { return }
    habits[index].ticked.toggle()
    WKInterfaceDevice.current().play(habits[index].ticked ? .success : .click)
  }
}

extension WatchHabit {
  /// Stand-ins until the phone sends real habits.
  static let samples: [WatchHabit] = [
    WatchHabit(id: 1, name: String(localized: "No screens in bed"), color: "#F0B35A", streakBeforeToday: 22, ticked: true),
    WatchHabit(id: 2, name: String(localized: "Read 10 pages"), color: "#6E9BF2", streakBeforeToday: 46, ticked: true),
    WatchHabit(id: 3, name: String(localized: "Walk 30 minutes"), color: "#80DAB5", streakBeforeToday: 8, ticked: false),
    WatchHabit(id: 4, name: String(localized: "Floss"), color: "#D3B8FF", streakBeforeToday: 3, ticked: false),
  ]
}
