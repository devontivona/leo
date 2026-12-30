import ActivityKit
import SwiftUI
import WidgetKit

// IMPORTANT: keep this struct identical to the copy in
// modules/feed-activity/ios/FeedActivityModule.swift. ActivityKit matches a
// running activity to this widget by the attributes type; the two targets each
// compile their own copy, so they must stay in sync.
struct FeedActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {}
  var startDate: Date
}

// A count-up timer that ticks on its own (no pushes/updates): Text(timerInterval:)
// is one of the few views iOS interpolates live on the Lock Screen / Dynamic
// Island. Cap the range at 24h — a feed will never run that long.
private func elapsedRange(_ start: Date) -> ClosedRange<Date> {
  start...start.addingTimeInterval(24 * 60 * 60)
}

struct LeoFeedLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: FeedActivityAttributes.self) { context in
      // Lock Screen / banner presentation.
      HStack {
        Text("🍼 Feeding")
          .font(.headline)
        Spacer()
        Text(timerInterval: elapsedRange(context.attributes.startDate), countsDown: false)
          .monospacedDigit()
          .font(.headline)
          .frame(maxWidth: 90, alignment: .trailing)
      }
      .padding()
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Text("🍼").font(.title2)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(timerInterval: elapsedRange(context.attributes.startDate), countsDown: false)
            .monospacedDigit()
            .frame(maxWidth: 90)
        }
        DynamicIslandExpandedRegion(.center) {
          Text("Feeding")
        }
      } compactLeading: {
        Text("🍼")
      } compactTrailing: {
        Text(timerInterval: elapsedRange(context.attributes.startDate), countsDown: false)
          .monospacedDigit()
          .frame(maxWidth: 44)
      } minimal: {
        Text("🍼")
      }
    }
  }
}

@main
struct LeoFeedWidgetBundle: WidgetBundle {
  var body: some Widget {
    LeoFeedLiveActivity()
  }
}
