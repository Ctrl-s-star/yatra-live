// Simulated vehicle feed. Produces a realistic, deterministic picture of the day's
// timetable: every trip has a seeded delay that builds up along the route, so the
// same trip looks the same on every device and after a server restart.
import { ROUTE, FLEET } from '../routeData.js';
import { TRIP_MIN, ROUTE_KM, distAtOffset, pointAtKm } from '../geo.js';
import { nepalMidnight, nepalDayKey, hhmmToMin, minutes } from '../time.js';

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Total minutes a trip will be late at its last stop (55% on time, 30% a bit late, 15% very late). */
export function tripDelayMin(tripId) {
  const r = seeded(hashString(tripId));
  const p = r();
  if (p < 0.55) return r() * 2;
  if (p < 0.85) return 3 + r() * 5;
  return 10 + r() * 10;
}

/** The day's timetable: one trip per headway per direction. */
export function timetable(nowMs) {
  const day0 = nepalMidnight(nowMs);
  const dayKey = nepalDayKey(nowMs);
  const first = hhmmToMin(ROUTE.firstDeparture);
  const last = hhmmToMin(ROUTE.lastDeparture);
  const trips = [];
  let n = 0;
  for (let m = first; m <= last; m += ROUTE.headwayMin, n++) {
    for (const dir of ['NGT', 'DND']) {
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const mm = String(m % 60).padStart(2, '0');
      const tripId = `${dayKey}-${dir}-${hh}${mm}`;
      trips.push({
        tripId,
        dir,
        departure: day0 + minutes(m),
        plate: FLEET[(n * 2 + (dir === 'NGT' ? 0 : 1)) % FLEET.length],
      });
    }
  }
  return trips;
}

export class SimulatedProvider {
  name = 'simulated';

  /**
   * Vehicles relevant at `nowMs`: buses on the road plus trips departing within `lookaheadMin`.
   * Each vehicle: { tripId, plate, dir, departure, state: 'running'|'scheduled', d, km, lat, lng, updatedAt, source }
   */
  getVehicles(nowMs, { lookaheadMin = 90 } = {}) {
    const out = [];
    for (const trip of timetable(nowMs)) {
      const elapsed = (nowMs - trip.departure) / 60_000;
      if (elapsed < -lookaheadMin) continue;
      const D = tripDelayMin(trip.tripId);
      // A late bus runs the whole trip proportionally slower: real time = (T + D) / T * schedule time.
      const tau = elapsed * (TRIP_MIN / (TRIP_MIN + D));
      if (tau >= TRIP_MIN) continue; // finished
      const running = elapsed >= 0;
      const d = running ? distAtOffset(trip.dir, tau) : 0;
      const km = trip.dir === 'NGT' ? d : ROUTE_KM - d;
      const { lat, lng } = pointAtKm(km);
      out.push({
        ...trip,
        state: running ? 'running' : 'scheduled',
        d,
        km,
        lat,
        lng,
        updatedAt: nowMs,
        source: 'simulated',
      });
    }
    return out;
  }
}
