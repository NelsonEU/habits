import SwiftUI

/// Entry point of the Apple Watch app.
@main
struct HabitsApp: App {
  @StateObject private var store = HabitStore()

  var body: some Scene {
    WindowGroup {
      TodayView()
        .environmentObject(store)
    }
  }
}
