import ExpoModulesCore

/// Starts the watch session as the app launches, before JS: when a watch message wakes the app
/// in the background, the session must be ready to take it.
public class WatchLinkAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    WatchSession.shared.activate()
    return true
  }
}
