// Native (iOS/Android) map: Leaflet inside a WebView. Web uses RouteMap.web.tsx.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import { MAP_HTML } from './mapHtml';
import type { RouteMapProps } from './RouteMap.types';

// react-native-webview's class typings collapse to `never` under TypeScript 6
// (WebViewProps & undefined); re-type it as a plain component.
type WebViewHandle = { injectJavaScript: (js: string) => void };
const WV = WebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

export default function RouteMap({ route, vehicles, selected, from, to, onSelect, style }: RouteMapProps) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);

  const post = (msg: object) =>
    ref.current?.injectJavaScript(`window.__handle && window.__handle(${JSON.stringify(msg)}); true;`);

  useEffect(() => {
    if (ready && route) post({ type: 'route', shape: route.shape, stops: route.stops });
  }, [ready, route]);
  useEffect(() => {
    if (ready) post({ type: 'state', vehicles, selected, from, to });
  }, [ready, vehicles, selected, from, to]);

  return (
    <View style={[styles.box, style]}>
      <WV
        ref={ref}
        originWhitelist={['*']}
        source={{ html: MAP_HTML }}
        onMessage={(e: WebViewMessageEvent) => {
          const m = JSON.parse(e.nativeEvent.data);
          if (m.type === 'ready') setReady(true);
          if (m.type === 'select') onSelect?.(m.tripId);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
