import ActivityKit
import ExpoModulesCore

// IMPORTANT: this struct must stay byte-for-byte identical to the copy in
// targets/feed-widget/index.swift — ActivityKit matches the Live Activity to its
// widget by this attributes type. (They live in separate build targets, so the
// definition is intentionally duplicated rather than shared.)
struct FeedActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {}
  var startDate: Date
}

public class FeedActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FeedActivity")

    // startAtEpochMs: feed start time in milliseconds since epoch (from JS).
    Function("start") { (startAtEpochMs: Double) in
      if #available(iOS 16.2, *) {
        Self.startActivity(startAtEpochMs: startAtEpochMs)
      }
    }

    Function("end") {
      if #available(iOS 16.2, *) {
        Self.endAll()
      }
    }
  }

  @available(iOS 16.2, *)
  private static func startActivity(startAtEpochMs: Double) {
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    endAll() // never run more than one feed activity

    let attributes = FeedActivityAttributes(
      startDate: Date(timeIntervalSince1970: startAtEpochMs / 1000)
    )
    let content = ActivityContent(state: FeedActivityAttributes.ContentState(), staleDate: nil)
    do {
      _ = try Activity.request(attributes: attributes, content: content, pushType: nil)
    } catch {
      // ignore — Live Activity is best-effort
    }
  }

  @available(iOS 16.2, *)
  private static func endAll() {
    for activity in Activity<FeedActivityAttributes>.activities {
      Task { await activity.end(nil, dismissalPolicy: .immediate) }
    }
  }
}
