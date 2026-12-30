/** @type {import('@bacons/apple-targets').Config} */
module.exports = {
  type: "widget",
  name: "LeoFeedWidget",
  // Frameworks the SwiftUI Live Activity needs.
  frameworks: ["SwiftUI", "WidgetKit", "ActivityKit"],
  // Must match the app's app group so the widget and app share context.
  entitlements: {
    "com.apple.security.application-groups": ["group.me.tivona.leo"],
  },
};
