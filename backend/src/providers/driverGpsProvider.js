// Real GPS feed from drivers' phones. A driver app calls POST /api/driver/trips to start
// a trip and then POST /api/driver/ping every few seconds with its GPS fix. Each fix is
// snapped onto the route so the ETA engine treats it exactly like a simulated bus.
import { projectToRoute, alongDir, pointAtKm } from '../geo.js';

const STALE_MS = 2 * 60_000; // a bus that has not pinged for 2 min disappears from the map
const MAX_OFF_ROUTE_KM = 1.5;

export class DriverGpsProvider {
  name = 'driver-gps';
  trips = new Map(); // tripId -> { tripId, plate, dir, departure, fix }

  startTrip({ tripId, plate, dir, departure }) {
    if (!['NGT', 'DND'].includes(dir)) throw new Error('dir must be NGT or DND');
    const t = { tripId, plate, dir, departure, fix: null };
    this.trips.set(tripId, t);
    return t;
  }

  endTrip(tripId) {
    return this.trips.delete(tripId);
  }

  ping(tripId, { lat, lng, ts = Date.now() }) {
    const t = this.trips.get(tripId);
    if (!t) throw new Error('Unknown trip: start it first');
    if (![lat, lng].every(Number.isFinite)) throw new Error('lat and lng must be numbers');
    const proj = projectToRoute({ lat, lng });
    if (proj.offKm > MAX_OFF_ROUTE_KM) throw new Error(`Fix is ${proj.offKm.toFixed(1)} km off the route`);
    // GPS never moves a bus backwards along its trip (jitter at stops)
    const d = alongDir(t.dir, proj.km);
    const prevD = t.fix?.d ?? 0;
    t.fix = { lat, lng, ts, km: proj.km, d: Math.max(d, prevD - 0.05) };
    return t.fix;
  }

  getVehicles(nowMs) {
    const out = [];
    for (const t of this.trips.values()) {
      if (!t.fix || nowMs - t.fix.ts > STALE_MS) continue;
      const snapped = pointAtKm(t.fix.km);
      out.push({
        tripId: t.tripId,
        plate: t.plate,
        dir: t.dir,
        departure: t.departure,
        state: 'running',
        d: t.fix.d,
        km: t.fix.km,
        lat: snapped.lat,
        lng: snapped.lng,
        updatedAt: t.fix.ts,
        source: 'gps',
      });
    }
    return out;
  }
}

/** Real GPS wins over the simulation for the same trip; GPS-only trips are added. */
export class CompositeProvider {
  constructor(providers) {
    this.providers = providers;
  }
  getVehicles(nowMs, opts) {
    const byTrip = new Map();
    for (const p of this.providers) for (const v of p.getVehicles(nowMs, opts)) byTrip.set(v.tripId, v);
    return [...byTrip.values()];
  }
}
