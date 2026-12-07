// ETA engine. Works from a vehicle's position only, so it gives the same answers
// whether the position came from the simulation or from a driver's GPS.
import { stopsFor, offsetAtDist, TRIP_MIN } from './geo.js';
import { ROUTE } from './routeData.js';
import { formatNpt, minutes } from './time.js';

export const DELAY_THRESHOLD_MIN = 3; // 3+ minutes late shows as "Delayed"

/** How much slower than the timetable the bus is running (1 = on schedule). */
function paceFactor(v, nowMs) {
  if (v.state !== 'running') return 1;
  const elapsed = (nowMs - v.departure) / 60_000;
  const sched = offsetAtDist(v.dir, v.d);
  if (sched < 5) return 1; // too early in the trip to judge
  return Math.min(1.6, Math.max(1, elapsed / sched));
}

/** Minutes the bus is behind schedule right now. */
export function currentDelayMin(v, nowMs) {
  if (v.state !== 'running') return Math.max(0, (nowMs - v.departure) / 60_000);
  const elapsed = (nowMs - v.departure) / 60_000;
  return Math.max(0, elapsed - offsetAtDist(v.dir, v.d));
}

/** Predicted arrival at a stop for a vehicle, or null if it has already passed it. */
export function predictStop(v, stopId, nowMs) {
  const stop = stopsFor(v.dir).find((s) => s.id === stopId);
  if (!stop) return null;
  if (v.state === 'running' && stop.d < v.d - 0.05) return null; // already passed
  const scheduledMs = v.departure + minutes(stop.offsetMin);
  let etaMs;
  if (v.state === 'running') {
    const remaining = stop.offsetMin - offsetAtDist(v.dir, v.d);
    etaMs = nowMs + minutes(Math.max(0, remaining) * paceFactor(v, nowMs));
  } else {
    // not departed: if it is already late leaving, push the whole trip back
    etaMs = Math.max(nowMs, v.departure) + minutes(stop.offsetMin);
  }
  const delayMin = Math.max(0, (etaMs - scheduledMs) / 60_000);
  return {
    stopId,
    stopName: stop.name,
    scheduledMs,
    etaMs,
    scheduled: formatNpt(scheduledMs),
    eta: formatNpt(etaMs),
    minutesAway: Math.max(0, Math.round((etaMs - nowMs) / 60_000)),
    delayMin: Math.round(delayMin),
    delayed: delayMin >= DELAY_THRESHOLD_MIN,
  };
}

/** Name of the next stop ahead of the bus (or the stop it is at). */
export function nextStop(v) {
  const st = stopsFor(v.dir);
  return st.find((s) => s.d >= v.d - 0.05) ?? st[st.length - 1];
}

/** Public, JSON-friendly view of a vehicle. */
export function describeVehicle(v, nowMs) {
  const delay = currentDelayMin(v, nowMs);
  const ns = nextStop(v);
  const last = stopsFor(v.dir).at(-1);
  return {
    tripId: v.tripId,
    routeId: ROUTE.id,
    routeName: ROUTE.name,
    plate: v.plate,
    dir: v.dir,
    headsign: last.name,
    state: v.state,
    departure: formatNpt(v.departure),
    lat: v.lat,
    lng: v.lng,
    progress: Math.min(1, offsetAtDist(v.dir, v.d) / TRIP_MIN),
    nextStop: ns.name,
    delayMin: Math.round(delay),
    delayed: delay >= DELAY_THRESHOLD_MIN,
    source: v.source,
    updatedAt: new Date(v.updatedAt).toISOString(),
  };
}

/**
 * Buses that will take a passenger from stop `fromId` to stop `toId`, soonest first.
 */
export function planJourney(vehicles, fromId, toId, nowMs, limit = 6) {
  const ngt = stopsFor('NGT');
  const fi = ngt.findIndex((s) => s.id === fromId);
  const ti = ngt.findIndex((s) => s.id === toId);
  if (fi < 0 || ti < 0) throw new Error('Unknown stop');
  if (fi === ti) throw new Error('Choose two different stops');
  const dir = ti > fi ? 'NGT' : 'DND';
  const options = [];
  for (const v of vehicles) {
    if (v.dir !== dir) continue;
    const atFrom = predictStop(v, fromId, nowMs);
    if (!atFrom) continue;
    const atTo = predictStop(v, toId, nowMs);
    options.push({ ...describeVehicle(v, nowMs), atFrom, atTo, travelMin: Math.round((atTo.etaMs - atFrom.etaMs) / 60_000) });
  }
  options.sort((a, b) => a.atFrom.etaMs - b.atFrom.etaMs);
  return { dir, headsign: stopsFor(dir).at(-1).name, buses: options.slice(0, limit) };
}
