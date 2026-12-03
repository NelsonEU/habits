import WatchConnectivity

/// The watch side of the sync (the phone side is modules/watch-link). Receives today's habits as
/// the session's application context. Ticks go as a message when the phone is reachable (fast, and
/// it wakes the iPhone app), otherwise with transferUserInfo, which the system queues and delivers
/// once the phone is back in reach.
final class PhoneLink: NSObject, WCSessionDelegate {
  private let store: HabitStore

  @MainActor
  init(store: HabitStore) {
    self.store = store
    super.init()
    store.sendTick = { [weak self] habitId, day, ticked in
      self?.send(["v": WatchPayload.version, "habitId": habitId, "day": day, "ticked": ticked])
    }
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  private func send(_ tick: [String: Any]) {
    let session = WCSession.default
    // Before activation, the tick stays pending in the store and goes out once activated.
    guard session.activationState == .activated else { return }
    deliver(tick, with: session)
  }

  private func deliver(_ tick: [String: Any], with session: WCSession) {
    guard session.isReachable else {
      session.transferUserInfo(tick)
      return
    }
    session.sendMessage(tick, replyHandler: nil) { _ in
      // The phone went out of reach meanwhile: queue it instead.
      session.transferUserInfo(tick)
    }
  }

  private func receive(_ context: [String: Any]) {
    guard let json = context["payload"] as? String else { return }
    Task { @MainActor in store.receive(json: json) }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    guard state == .activated else { return }
    // Ticks made before activation, and any lost on the way earlier.
    Task { @MainActor in store.resendPending() }
    // The latest habits the phone sent while this app wasn't running.
    receive(session.receivedApplicationContext)
  }

  func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
    receive(context)
  }
}
