// Web map: the same Leaflet page as native, in an iframe, talking via postMessage.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { MAP_HTML } from './mapHtml';
import type { RouteMapProps } from './RouteMap.types';

export default function RouteMap({ route, vehicles, selected, from, to, onSelect, style }: RouteMapProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const post = (msg: object) => ref.current?.contentWindow?.postMessage(JSON.stringify(msg), '*');

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'ready') setReady(true);
        if (m.type === 'select') onSelect?.(m.tripId);
      } catch {}
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onSelect]);

  useEffect(() => {
    if (ready && route) post({ type: 'route', shape: route.shape, stops: route.stops });
  }, [ready, route]);
  useEffect(() => {
    if (ready) post({ type: 'state', vehicles, selected, from, to });
  }, [ready, vehicles, selected, from, to]);

  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <iframe ref={ref} srcDoc={MAP_HTML} title="Bus map" style={{ border: 0, width: '100%', height: '100%' }} />
    </View>
  );
}
