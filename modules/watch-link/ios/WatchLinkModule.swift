import ExpoModulesCore
import WatchConnectivity

/// The iPhone side of the watch sync. JS sends today's habits with `updateContext`; ticks made on
/// the watch are kept here until JS takes them with `takeTicks`, and `onTicks` tells JS that some
/// arrived. Ticks are stored, not pushed: they can arrive before JS is listening (at launch).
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

    Function("takeTicks") { () -> [[String: Any]] in
      WatchSession.shared.takeTicks()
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
  private static let ticksKey = "watchLink.pendingTicks"

  func activate() {
    guard WCSession.isSupported() else { return }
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

  /// Ticks received from the watch and not yet applied. Kept on disk until JS takes them,
  /// so a tick isn't lost if the app quits first.
  func takeTicks() -> [[String: Any]] {
    lock.lock()
    defer { lock.unlock() }
    let ticks = UserDefaults.standard.array(forKey: Self.ticksKey) as? [[String: Any]] ?? []
    UserDefaults.standard.removeObject(forKey: Self.ticksKey)
    return ticks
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

  private func store(tick userInfo: [String: Any]) {
    lock.lock()
    var ticks = UserDefaults.standard.array(forKey: Self.ticksKey) as? [[String: Any]] ?? []
    ticks.append(userInfo)
    UserDefaults.standard.set(ticks, forKey: Self.ticksKey)
    lock.unlock()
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
