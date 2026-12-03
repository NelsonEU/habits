import ExpoModulesCore
import WatchConnectivity

/// The iPhone side of the watch sync. JS sends today's habits with `updateContext`. Ticks made on
/// the watch are written to the database here, natively, since they can arrive while JS isn't
/// running; `onTicks` and `takeChanged` tell JS to reload.
public class WatchLinkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchLink")

    Events("onTicks")

    OnCreate {
      WatchSession.shared.onTicks = { [weak self] in
        self?.sendEvent("onTicks")
      }
      WatchSession.shared.activate()
    }

    Function("updateContext") { (payload: String) in
      WatchSession.shared.send(payload: payload)
    }

    Function("takeChanged") { () -> Bool in
      WatchSession.shared.takeChanged()
    }
  }
}

/// Owns the WatchConnectivity session for the app's whole life.
final class WatchSession: NSObject, WCSessionDelegate {
  static let shared = WatchSession()

  var onTicks: (() -> Void)?

  private let lock = NSLock()
  /// The last payload JS asked to send, sent again once the session is ready.
  private var latestPayload: String?
  /// Set when a tick changed the database, until JS has reloaded.
  private static let changedKey = "watchLink.changed"

  /// Called at launch and again when JS starts: only the first call does anything.
  func activate() {
    guard WCSession.isSupported() else { return }
    lock.lock()
    defer { lock.unlock() }
    let session = WCSession.default
    if session.delegate == nil {
      session.delegate = self
      session.activate()
    }
  }

  func send(payload: String) {
    lock.lock()
    latestPayload = payload
    lock.unlock()
    flush()
  }

  /// Sends the latest payload if a watch app is there to receive it. Only the newest context
  /// matters, and the system delivers it whenever the watch next wakes up.
  private func flush() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    lock.lock()
    let payload = latestPayload
    lock.unlock()
    guard let payload else { return }
    try? session.updateApplicationContext(["payload": payload])
  }

  /// Whether ticks from the watch changed the database since the last call.
  func takeChanged() -> Bool {
    let changed = UserDefaults.standard.bool(forKey: Self.changedKey)
    if changed { UserDefaults.standard.removeObject(forKey: Self.changedKey) }
    return changed
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    flush()
  }

  /// Ticks queued by the system while the phone was out of reach arrive here.
  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    store(tick: userInfo)
  }

  /// Ticks sent while the phone was reachable arrive here.
  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    store(tick: message)
  }

  /// Applying a tick twice is harmless: it sets a state, it doesn't flip it.
  private func store(tick raw: [String: Any]) {
    guard let tick = WatchTick(raw), WatchTicks.write(tick) else { return }
    WatchTicks.cancelReminders(after: tick)
    UserDefaults.standard.set(true, forKey: Self.changedKey)
    DispatchQueue.main.async { self.onTicks?() }
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    // The watch app was just installed, for example: give it today's habits.
    flush()
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  /// Happens when the user switches to another watch: activate again for the new one.
  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }
}
