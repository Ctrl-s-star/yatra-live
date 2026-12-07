// Pretends to be a driver's phone: starts a trip and sends a GPS fix every 3 s,
// moving along the route at ~4x real speed. Use it to test the real-GPS path.
//   node scripts/fake-driver.js [NGT|DND] [http://localhost:4000]
import { pointAtKm, ROUTE_KM } from '../src/geo.js';

const dir = process.argv[2] || 'NGT';
const base = (process.argv[3] || 'http://localhost:4000') + '/api';
const headers = { 'content-type': 'application/json', 'x-driver-key': process.env.DRIVER_API_KEY || 'dev-driver-key' };

const res = await fetch(`${base}/driver/trips`, { method: 'POST', headers, body: JSON.stringify({ plate: 'Ga 1 Kha 7777', dir }) });
const { trip } = await res.json();
console.log('Started trip', trip.tripId);

let d = 0;
const timer = setInterval(async () => {
  d = Math.min(ROUTE_KM, d + 0.1); // 100 m every 3 s
  const p = pointAtKm(dir === 'NGT' ? d : ROUTE_KM - d);
  // a little GPS noise
  const fix = { tripId: trip.tripId, lat: p.lat + (Math.random() - 0.5) * 2e-4, lng: p.lng + (Math.random() - 0.5) * 2e-4 };
  const r = await fetch(`${base}/driver/ping`, { method: 'POST', headers, body: JSON.stringify(fix) });
  console.log(`${d.toFixed(1)} km`, r.status);
  if (d >= ROUTE_KM) clearInterval(timer);
}, 3000);
