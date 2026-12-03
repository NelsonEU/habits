import SwiftUI

/// Entry point of the Apple Watch app.
@main
struct HabitsApp: App {
  @StateObject private var store: HabitStore
  @Environment(\.scenePhase) private var scenePhase
  private let link: PhoneLink

  init() {
    let store = HabitStore()
    _store = StateObject(wrappedValue: store)
    link = PhoneLink(store: store)
  }

  var body: some Scene {
    WindowGroup {
      TodayView()
        .environmentObject(store)
    }
    .onChange(of: scenePhase) { _, phase in
      if phase == .active { store.refreshDay() }
    }
  }
}
