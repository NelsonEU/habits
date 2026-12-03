import SwiftUI

/// Today's habits: tap one to tick it, tap again to undo.
struct TodayView: View {
  @EnvironmentObject private var store: HabitStore

  var body: some View {
    NavigationStack {
      Group {
        if store.waitingForPhone {
          WaitingView()
        } else if store.habits.isEmpty {
          EmptyHabitsView()
        } else {
          ScrollView {
            VStack(spacing: 4) {
              ForEach(store.habits) { habit in
                HabitRow(habit: habit) { store.toggle(habit.id) }
              }
              Footer(ticked: store.tickedCount, total: store.habits.count)
                .padding(.top, 6)
            }
          }
        }
      }
      .toolbar {
        ToolbarItem(placement: .topBarLeading) {
          Text("Today")
            .font(AppFont.title(17))
            .foregroundStyle(Theme.amber)
        }
      }
      .background(Theme.background)
    }
  }
}

/// A habit as a capsule: outlined circle when not done, filled with the habit's color when done.
struct HabitRow: View {
  let habit: WatchHabit
  let toggle: () -> Void

  var body: some View {
    let color = Color(hexString: habit.color)
    Button(action: toggle) {
      HStack(spacing: 8) {
        ZStack {
          Circle()
            .strokeBorder(habit.ticked ? Theme.onAccent : color, lineWidth: 1.5)
            .background(Circle().fill(habit.ticked ? Theme.onAccent : .clear))
          if habit.ticked {
            Image(systemName: "checkmark")
              .font(.system(size: 12, weight: .bold))
              .foregroundStyle(color)
          }
        }
        .frame(width: 26, height: 26)

        VStack(alignment: .leading, spacing: 1) {
          Text(habit.name)
            .font(AppFont.figtree(14.5, semibold: true))
            .lineLimit(1)
          StreakText(streak: habit.streak)
            .font(AppFont.figtree(11.5, relativeTo: .footnote))
            .foregroundStyle(habit.ticked ? Theme.onAccent.opacity(0.72) : Theme.muted)
            .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      }
      .foregroundStyle(habit.ticked ? Theme.onAccent : Theme.ink)
      .padding(.leading, 8)
      .padding(.trailing, 11)
      .frame(height: 44)
      .background(Capsule().fill(habit.ticked ? color : Theme.surface))
      .contentShape(Capsule())
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(habit.ticked ? .isSelected : [])
    .animation(.easeOut(duration: 0.15), value: habit.ticked)
  }
}

/// "23 days in a row", or "No streak yet".
struct StreakText: View {
  let streak: Int

  var body: some View {
    if streak == 0 {
      Text("No streak yet")
    } else {
      Text("\(streak) days in a row")
    }
  }
}

/// Progress under the list: a nudge, the count, or "All done" once everything is ticked.
struct Footer: View {
  let ticked: Int
  let total: Int

  var body: some View {
    Group {
      if ticked == total {
        HStack(spacing: 6) {
          Logo(ring: false).frame(width: 14)
          Text("All done")
            .font(AppFont.figtree(11.5, semibold: true, relativeTo: .footnote))
            .foregroundStyle(Theme.amber)
        }
      } else if ticked == 0 {
        Text("Tap what you did today.")
      } else {
        Text("\(ticked) of \(total) · Saved")
      }
    }
    .font(AppFont.figtree(11.5, relativeTo: .footnote))
    .foregroundStyle(Theme.muted)
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.leading, 9)
  }
}

/// Shown until a habit exists: habits are created on the iPhone only.
struct EmptyHabitsView: View {
  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        Logo().frame(width: 56)
        Text("No habits yet")
          .font(AppFont.title(19))
          .foregroundStyle(Theme.ink)
        Text("Create your first habit in Habits on your iPhone. It will show up here.")
          .font(AppFont.figtree(12.5, relativeTo: .footnote))
          .foregroundStyle(Theme.muted)
          .multilineTextAlignment(.center)
      }
      .padding(.top, 8)
    }
  }
}

/// Shown until the phone has sent anything, for example right after installing.
struct WaitingView: View {
  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        Logo().frame(width: 56)
        Text("Waiting for your iPhone")
          .font(AppFont.title(19))
          .foregroundStyle(Theme.ink)
          .multilineTextAlignment(.center)
        Text("Open Habits on your iPhone to bring your habits here.")
          .font(AppFont.figtree(12.5, relativeTo: .footnote))
          .foregroundStyle(Theme.muted)
          .multilineTextAlignment(.center)
      }
      .padding(.top, 8)
    }
  }
}

#Preview("Today") {
  TodayView().environmentObject(HabitStore(preview: .sample))
}

#Preview("Empty") {
  TodayView().environmentObject(HabitStore(preview: WatchPayload(v: 1, day: Day.of(Date()), habits: [])))
}

#Preview("Waiting") {
  TodayView().environmentObject(HabitStore(preview: nil))
}
