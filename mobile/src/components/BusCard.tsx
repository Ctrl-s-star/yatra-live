import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { JourneyBus } from '../api';
import { C, radius } from '../theme';

export function StatusPill({ bus }: { bus: JourneyBus }) {
  const p = bus.atFrom;
  if (bus.state === 'scheduled' && !p.delayed) return <Pill text={`Departs ${bus.departure}`} fg={C.sched} bg={C.schedBg} />;
  if (p.delayed) return <Pill text={`Delayed ${p.delayMin} min`} fg={C.late} bg={C.lateBg} />;
  return <Pill text="On time" fg={C.ok} bg={C.okBg} />;
}

function Pill({ text, fg, bg }: { text: string; fg: string; bg: string }) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export default function BusCard({ bus, selected, onPress }: { bus: JourneyBus; selected: boolean; onPress: () => void }) {
  const a = bus.atFrom;
  const b = bus.atTo;
  const due = a.minutesAway <= 0 ? 'Now' : `${a.minutesAway}`;
  return (
    <Pressable onPress={onPress} style={[s.card, selected && s.sel]} accessibilityRole="button"
      accessibilityLabel={`Bus ${bus.plate}, ${a.minutesAway} minutes away`}>
      <View style={s.due}>
        <Text style={[s.dueNum, a.delayed && { color: C.late }]}>{due}</Text>
        {due !== 'Now' && <Text style={s.dueUnit}>min</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <View style={s.top}>
          <View style={s.badge}><Text style={s.badgeText}>1</Text></View>
          <Text style={s.head} numberOfLines={1}>to {bus.headsign.replace(' Bus Park', '')}</Text>
          {bus.source === 'gps' && <Text style={s.gps}>GPS</Text>}
        </View>
        <Text style={s.plate}>{bus.plate}{bus.state === 'running' ? ` · next: ${bus.nextStop}` : ` · leaves ${bus.departure}`}</Text>
        <View style={s.times}>
          <Text style={s.timeLine}>
            <Text style={s.strong}>{a.eta}</Text> at {a.stopName}
            {a.delayed ? <Text style={s.was}>  (timetable {a.scheduled})</Text> : null}
          </Text>
          <Text style={s.timeLine}>
            <Text style={s.strong}>{b.eta}</Text> at {b.stopName}
            {b.delayed ? <Text style={s.was}>  (timetable {b.scheduled})</Text> : null}
            <Text style={s.muted}>  · {bus.travelMin} min ride</Text>
          </Text>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 8 }}><StatusPill bus={bus} /></View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, backgroundColor: C.card, borderRadius: radius, padding: 14, marginBottom: 10, borderWidth: 2, borderColor: 'transparent' },
  sel: { borderColor: C.crimson },
  due: { width: 58, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, borderRadius: 12, paddingVertical: 8 },
  dueNum: { fontSize: 24, fontWeight: '800', color: C.blue },
  dueUnit: { fontSize: 12, color: C.muted, fontWeight: '600' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: C.blue, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  head: { fontSize: 16, fontWeight: '700', color: C.ink, flexShrink: 1 },
  gps: { fontSize: 11, fontWeight: '700', color: C.ok, borderWidth: 1, borderColor: C.ok, borderRadius: 4, paddingHorizontal: 4 },
  plate: { color: C.muted, fontSize: 13, marginTop: 3 },
  times: { marginTop: 8, gap: 3 },
  timeLine: { color: C.ink, fontSize: 14 },
  strong: { fontWeight: '700' },
  was: { color: C.late, fontSize: 13 },
  muted: { color: C.muted, fontSize: 13 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontWeight: '700', fontSize: 12 },
});
