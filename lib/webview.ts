// Client-only bridge to the Expo native wrapper (react-native-webview). In a
// normal browser these are no-ops, so importing/calling them anywhere is safe.

interface ReactNativeWebView {
  postMessage: (message: string) => void;
}

declare global {
  interface Window {
    ReactNativeWebView?: ReactNativeWebView;
  }
}

/** True when the app is running inside the native WebView shell. */
export function isReactNativeWebView(): boolean {
  return typeof window !== "undefined" && !!window.ReactNativeWebView;
}

/** Post a JSON message to the native shell. No-op outside the WebView. */
export function postToNative(message: unknown): void {
  if (typeof window === "undefined" || !window.ReactNativeWebView) return;
  try {
    window.ReactNativeWebView.postMessage(JSON.stringify(message));
  } catch {
    // ignore serialization / postMessage failures
  }
}
