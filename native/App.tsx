import { useCallback } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { handleBridgeMessage } from "./src/bridge";

// The web app, served privately over the Tailscale tailnet (HTTPS via
// `tailscale serve`, so no iOS App Transport Security exception is needed).
const TAILNET_URL = "https://janeway.tail7f149.ts.net";

export default function App() {
  const onMessage = useCallback((e: WebViewMessageEvent) => {
    handleBridgeMessage(e.nativeEvent.data);
  }, []);

  return (
    <SafeAreaProvider>
      {/* White top/bottom safe areas blend with the web app's menu bar. */}
      <SafeAreaView style={styles.safe}>
        <WebView
          source={{ uri: TAILNET_URL }}
          onMessage={onMessage}
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          // Keep the app feeling native.
          bounces={false}
          overScrollMode="never"
          style={styles.webview}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#ffffff" },
  webview: { flex: 1, backgroundColor: "#8497A8" },
});
