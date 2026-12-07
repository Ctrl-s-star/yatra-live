import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { api, clockShiftMs, Journey, MODE, RouteInfo, Stop, Vehicle } from '../api';
import { useAuth } from '../auth';
import { C, radius } from '../theme';
import StopInput from '../components/StopInput';
import BusCard from '../components/BusCard';
import RouteMap from '../components/RouteMap';

const REFRESH_MS = 5000;

/** Current Nepal time (UTC+05:45) as HH:MM:SS, independent of the phone's time zone. */
function nepalClock() {
  return new Date(Date.now() + clockShiftMs() + 345 * 60_000).toISOString().slice(11, 19);
}

export default function JourneyScreen() {
  const { user, token, logout } = useAuth();
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [from, setFrom] = useState<Stop | null>(null);
  const [to, setTo] = useState<Stop | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [clock, setClock] = useState(nepalClock());
  const [error, setError] = useState<string | null>(null);
  const [locNote, setLocNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setClock(nepalClock()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    api.route().then(setRoute).catch((e) => setError(e.message));
  }, []);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const [v, j] = await Promise.all([
        api.vehicles(token),
        from && to && from.id !== to.id ? api.journey(token, from.id, to.id) : Promise.resolve(null),
      ]);
      setVehicles(v.vehicles);
      setJourney(j);
      setError(null);
    } catch (e: any) {
      if (e.status === 401) return logout();
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [token, from, to, logout]);

  // live updates
  useEffect(() => {
    setLoading(!!(from && to));
    refresh();
    const t = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(t);
  }, [refresh]);

  async function locateMe() {
    setLocating(true);
    setLocNote(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('Location permission was not given. Pick your stop instead.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { stop, distanceKm } = await api.nearestStop(pos.coords.latitude, pos.coords.longitude);
      setFrom(stop);
      setLocNote(
        distanceKm > 5
          ? `You are ${Math.round(distanceKm)} km from this route, so we picked the closest stop: ${stop.name}.`
          : `Nearest stop: ${stop.name}, ${distanceKm < 1 ? Math.round(distanceKm * 1000) + ' m' : distanceKm.toFixed(1) + ' km'} away.`,
      );
    } catch (e: any) {
      setLocNote(e.message || 'Could not get your location.');
    } finally {
      setLocating(false);
    }
  }

  const stops = route?.stops ?? [];
  const sameStop = from && to && from.id === to.id;
  const mapVehicles = useMemo(() => {
    // show running buses, plus the selected bus if it is still waiting at the terminal
    const sel = journey?.buses.find((b) => b.tripId === selected);
    return sel && sel.state === 'scheduled' ? [...vehicles, sel] : vehicles;
  }, [vehicles, journey, selected]);
  const lateCount = vehicles.filter((v) => v.delayed).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.blue }} edges={['top']}>
      <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.hello}>Namaste, {user?.name.split(' ')[0]}</Text>
            <Text style={s.where}>Where are you going today?</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.clock}>{clock}</Text>
            <Text style={s.clockLbl}>Nepal time</Text>
          </View>
        </View>

        <View style={s.planner}>
          <StopInput label="Current location" dot={C.blue} stops={stops} value={from} onChange={(v) => { setFrom(v); setSelected(null); }}
            placeholder="Your stop, or tap locate"
            right={
              <Pressable onPress={locateMe} style={s.locBtn} accessibilityLabel="Use my current location">
                {locating ? <ActivityIndicator color={C.blue} /> : <Text style={s.locIcon}>◎</Text>}
              </Pressable>
            } />
          <View style={s.divider}>
            <View style={s.dividerLine} />
            <Pressable onPress={() => { setFrom(to); setTo(from); setSelected(null); }} style={s.swap} accessibilityLabel="Swap">
              <Text style={s.swapText}>⇅</Text>
            </Pressable>
          </View>
          <StopInput label="Destination" dot={C.crimson} stops={stops} value={to} onChange={(v) => { setTo(v); setSelected(null); }}
            placeholder="Where to?" />
          {locNote && <Text style={s.note}>{locNote}</Text>}
          {sameStop && <Text style={s.note}>Choose two different stops.</Text>}
        </View>

        {clockShiftMs() !== 0 && (
          <Text style={s.banner}>No buses run at this hour in Nepal, so the app is showing the 08:30 service as a sample.</Text>
        )}

        <View style={s.mapWrap}>
          <RouteMap route={route} vehicles={mapVehicles} selected={selected} from={from?.id} to={to?.id}
            onSelect={setSelected} style={{ height: 280, borderRadius: radius }} />
          <View style={s.legend}>
            <Text style={s.legendText}>{vehicles.length} buses on the road · {lateCount} delayed</Text>
          </View>
        </View>

        {error && <Text style={s.error}>{error}</Text>}

        <View style={{ paddingHorizontal: 16 }}>
          {!from || !to ? (
            <View style={s.empty}>
              <Text style={s.emptyTitle}>Danda ⇄ Narayanghat, every {route?.route.headwayMin ?? 15} minutes</Text>
              <Text style={s.emptyText}>Enter your stop and destination to see the next buses, where they are now, and when they will reach you.</Text>
            </View>
          ) : loading && !journey ? (
            <ActivityIndicator style={{ marginTop: 24 }} color={C.blue} />
          ) : journey ? (
            <>
              <Text style={s.section}>
                Next buses from {journey.buses[0]?.atFrom.stopName ?? from.name} towards {journey.headsign.replace(' Bus Park', '')}
              </Text>
              {journey.buses.length === 0 && (
                <View style={s.empty}><Text style={s.emptyText}>{journey.nepalTime < '06:00' ? 'Buses start at 06:00 Nepal time.' : 'No more buses today. The first bus leaves at 06:00 tomorrow.'}</Text></View>
              )}
              {journey.buses.map((b) => (
                <BusCard key={b.tripId} bus={b} selected={b.tripId === selected}
                  onPress={() => setSelected(b.tripId === selected ? null : b.tripId)} />
              ))}
              <Text style={s.foot}>Updated {journey.nepalTime} · refreshes every 5 s{MODE === 'standalone' ? ' · simulated bus positions' : ''}</Text>
            </>
          ) : null}
        </View>

        <Pressable onPress={logout} style={s.logout}><Text style={s.logoutText}>Log out</Text></Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.blue, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 56, flexDirection: 'row', alignItems: 'center' },
  hello: { color: '#fff', fontSize: 24, fontWeight: '800' },
  where: { color: '#C9D6F2', fontSize: 15, marginTop: 2 },
  clock: { color: '#fff', fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  clockLbl: { color: '#C9D6F2', fontSize: 12 },
  planner: { backgroundColor: C.card, marginHorizontal: 16, marginTop: -40, borderRadius: radius + 2, paddingHorizontal: 16, paddingVertical: 8,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 16, elevation: 6, zIndex: 20 },
  locBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  locIcon: { fontSize: 22, color: C.blue, fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', marginLeft: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: C.line },
  swap: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', marginLeft: 8 },
  swapText: { fontSize: 18, color: C.blue, fontWeight: '700' },
  note: { color: C.muted, fontSize: 13, paddingVertical: 6 },
  mapWrap: { margin: 16, marginBottom: 8 },
  banner: { backgroundColor: '#FFF3CD', color: '#5C4400', fontSize: 13, marginHorizontal: 16, marginTop: 12, padding: 10, borderRadius: 10 },
  legend: { position: 'absolute', left: 10, bottom: 10, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  legendText: { fontSize: 12, color: C.ink, fontWeight: '600' },
  error: { color: C.late, backgroundColor: C.lateBg, padding: 12, marginHorizontal: 16, borderRadius: 10, marginBottom: 8 },
  section: { fontSize: 15, fontWeight: '700', color: C.ink, marginVertical: 10 },
  empty: { backgroundColor: C.card, borderRadius: radius, padding: 18, marginTop: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.ink, marginBottom: 6 },
  emptyText: { fontSize: 14, color: C.muted, lineHeight: 20 },
  foot: { color: C.muted, fontSize: 12, textAlign: 'center', marginTop: 4 },
  logout: { alignSelf: 'center', marginTop: 24, padding: 12 },
  logoutText: { color: C.crimson, fontWeight: '700' },
});
