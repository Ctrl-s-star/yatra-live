import { STOPS, SHAPE_EXTRA, ROUTE } from './routeData.js';

const R = 6371; // km
const rad = (d) => (d * Math.PI) / 180;

export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Build the polyline (stops + shape points) with cumulative distance.
function buildShape() {
  const pts = [];
  for (const s of STOPS) {
    pts.push({ lat: s.lat, lng: s.lng, stopId: s.id });
    for (const p of SHAPE_EXTRA[s.id] || []) pts.push({ ...p });
  }
  let km = 0;
  pts.forEach((p, i) => {
    if (i > 0) km += haversineKm(pts[i - 1], p);
    p.km = km;
  });
  return pts;
}

export const SHAPE = buildShape();
export const ROUTE_KM = SHAPE[SHAPE.length - 1].km;

// Stops with distance from Danda (`km`).
export const STOPS_KM = STOPS.map((s, i) => ({
  ...s,
  index: i,
  km: SHAPE.find((p) => p.stopId === s.id).km,
}));

// Directions: 'NGT' = towards Narayanghat (eastbound), 'DND' = towards Danda (westbound).
export const DIRECTIONS = {
  NGT: { id: 'NGT', headsign: 'Narayanghat' },
  DND: { id: 'DND', headsign: 'Danda' },
};

/** Distance from the start of the trip for a route km, in a direction. */
export const alongDir = (dir, km) => (dir === 'NGT' ? km : ROUTE_KM - km);

/** Stops in travel order for a direction, with `d` (km from trip start) and `offsetMin`. */
export function dirStops(dir) {
  const list = dir === 'NGT' ? STOPS_KM : [...STOPS_KM].reverse();
  return list.map((s, i) => ({
    ...s,
    seq: i,
    d: alongDir(dir, s.km),
    offsetMin: (alongDir(dir, s.km) / ROUTE.avgSpeedKmh) * 60 + i * ROUTE.dwellMin,
  }));
}
const DIR_STOPS = { NGT: dirStops('NGT'), DND: dirStops('DND') };
export const stopsFor = (dir) => DIR_STOPS[dir];
export const TRIP_MIN = DIR_STOPS.NGT[DIR_STOPS.NGT.length - 1].offsetMin;

/** Point on the route at `km` from Danda. */
export function pointAtKm(km) {
  const k = Math.max(0, Math.min(ROUTE_KM, km));
  for (let i = 1; i < SHAPE.length; i++) {
    const a = SHAPE[i - 1];
    const b = SHAPE[i];
    if (k <= b.km) {
      const t = b.km === a.km ? 0 : (k - a.km) / (b.km - a.km);
      return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    }
  }
  const last = SHAPE[SHAPE.length - 1];
  return { lat: last.lat, lng: last.lng };
}

/** Project an arbitrary GPS point onto the route: distance along route and offset from it. */
export function projectToRoute(pt) {
  let best = { km: 0, offKm: Infinity };
  for (let i = 1; i < SHAPE.length; i++) {
    const a = SHAPE[i - 1];
    const b = SHAPE[i];
    // equirectangular local projection is plenty accurate at this scale
    const kx = Math.cos(rad(pt.lat)) * 111.32;
    const ky = 110.57;
    const ax = a.lng * kx, ay = a.lat * ky, bx = b.lng * kx, by = b.lat * ky;
    const px = pt.lng * kx, py = pt.lat * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    const off = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (off < best.offKm) best = { km: a.km + t * (b.km - a.km), offKm: off };
  }
  return best;
}

// Timing model: the bus arrives at stop i at `offsetMin`, waits `dwellMin`, then drives
// at avgSpeedKmh to the next stop. offsetMin of the last stop is the trip length.

/** Scheduled minutes from trip start until the bus has travelled `d` km. */
export function offsetAtDist(dir, d) {
  const st = stopsFor(dir);
  if (d <= 0) return 0;
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1];
    const b = st[i];
    if (d <= b.d) {
      const leaveA = a.offsetMin + ROUTE.dwellMin;
      return leaveA + ((d - a.d) / (b.d - a.d)) * (b.offsetMin - leaveA);
    }
  }
  return TRIP_MIN;
}

/** Distance travelled after `min` scheduled minutes (inverse of offsetAtDist). */
export function distAtOffset(dir, min) {
  const st = stopsFor(dir);
  if (min <= 0) return 0;
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1];
    const b = st[i];
    if (min <= b.offsetMin) {
      const leaveA = a.offsetMin + ROUTE.dwellMin;
      if (min <= leaveA) return a.d;
      return a.d + ((min - leaveA) / (b.offsetMin - leaveA)) * (b.d - a.d);
    }
  }
  return ROUTE_KM;
}

export function nearestStop(pt) {
  let best = null;
  for (const s of STOPS_KM) {
    const d = haversineKm(pt, s);
    if (!best || d < best.distanceKm) best = { stop: s, distanceKm: d };
  }
  return best;
}
