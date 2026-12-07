import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Stop } from '../api';
import { C } from '../theme';

type Props = {
  label: string;
  dot: string;
  stops: Stop[];
  value: Stop | null;
  onChange: (s: Stop | null) => void;
  placeholder: string;
  right?: React.ReactNode;
};

/** Text box that suggests stops on the route as you type. */
export default function StopInput({ label, dot, stops, value, onChange, placeholder, right }: Props) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : value?.name ?? text;

  const matches = useMemo(() => {
    const q = text.trim().toLowerCase();
    return stops.filter((s) => !q || s.name.toLowerCase().includes(q)).slice(0, 10);
  }, [text, stops]);

  return (
    <View style={{ zIndex: focused ? 10 : 1 }}>
      <View style={s.row}>
        <View style={[s.dot, { backgroundColor: dot }]} />
        <View style={{ flex: 1 }}>
          <Text style={s.label}>{label}</Text>
          <TextInput
            style={s.input}
            value={shown}
            placeholder={placeholder}
            placeholderTextColor="#98A1B2"
            onFocus={() => { setFocused(true); setText(''); }}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            onChangeText={(t) => { setText(t); if (value) onChange(null); }}
            accessibilityLabel={label}
          />
        </View>
        {right}
      </View>
      {focused && matches.length > 0 && (
        <View style={s.list}>
          {matches.map((m) => (
            <Pressable key={m.id} style={({ pressed }) => [s.item, pressed && { backgroundColor: C.bg }]}
              onPress={() => { onChange(m); setText(''); setFocused(false); }}>
              <Text style={s.itemText}>{m.name}</Text>
              <Text style={s.itemKm}>{m.km.toFixed(1)} km from Danda</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  label: { fontSize: 12, color: C.muted, fontWeight: '600' },
  input: { fontSize: 16, color: C.ink, paddingVertical: 4, outlineStyle: 'none' } as any,
  list: { position: 'absolute', top: 58, left: 24, right: 0, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.line,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8, overflow: 'hidden' },
  item: { paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.bg },
  itemText: { fontSize: 15, color: C.ink, fontWeight: '600' },
  itemKm: { fontSize: 12, color: C.muted, marginTop: 1 },
});
