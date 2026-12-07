import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { SimulatedProvider, timetable, tripDelayMin } from '../src/providers/simulatedProvider.js';
import { predictStop } from '../src/eta.js';
import { offsetAtDist, distAtOffset, ROUTE_KM, STOPS_KM } from '../src/geo.js';

// 10:00 Nepal time = 04:15 UTC
const NOW = Date.parse('2026-12-07T04:15:00Z');

async function withServer(fn, opts = {}) {
  const app = createApp({ now: () => NOW, ...opts });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  };
  try {
    await fn(call);
  } finally {
    server.close();
  }
}

test('route geometry is sane', () => {
  assert.ok(ROUTE_KM > 30 && ROUTE_KM < 50, `route length ${ROUTE_KM}`);
  for (const d of [0, 5, 12.3, 30, ROUTE_KM]) {
    assert.ok(Math.abs(distAtOffset('NGT', offsetAtDist('NGT', d)) - d) < 1e-6);
    assert.ok(Math.abs(distAtOffset('DND', offsetAtDist('DND', d)) - d) < 1e-6);
  }
});

test('timetable runs 06:00-19:00 every 15 min both ways', () => {
  const trips = timetable(NOW);
  assert.equal(trips.length, 53 * 2);
  assert.ok(trips[0].tripId.endsWith('NGT-0600'));
});

test('some trips are delayed and some are on time', () => {
  const delays = timetable(NOW).map((t) => tripDelayMin(t.tripId));
  assert.ok(delays.some((d) => d >= 3));
  assert.ok(delays.some((d) => d < 2));
});

test('simulated buses are on the road at 10:00 and ETAs are in the future', () => {
  const vs = new SimulatedProvider().getVehicles(NOW, { lookaheadMin: 0 });
  assert.ok(vs.length >= 8, `only ${vs.length} buses`);
  for (const v of vs) {
    const end = STOPS_KM.at(v.dir === 'NGT' ? -1 : 0).id;
    const p = predictStop(v, end, NOW);
    assert.ok(p.etaMs >= NOW);
    assert.ok(p.etaMs >= p.scheduledMs - 60_000, 'never predicted early');
  }
});

test('register, login, journey and live vehicles', async () => {
  await withServer(async (call) => {
    let r = await call('POST', '/auth/register', { name: 'Sita', email: 'Sita@Example.com', password: 'secret1', phone: '9812345678' });
    assert.equal(r.status, 201);
    assert.equal(r.body.user.email, 'sita@example.com');
    assert.ok(!('passwordHash' in r.body.user));

    r = await call('POST', '/auth/register', { name: 'Sita', email: 'sita@example.com', password: 'secret1' });
    assert.equal(r.status, 409);

    r = await call('POST', '/auth/login', { email: 'sita@example.com', password: 'nope' });
    assert.equal(r.status, 401);

    r = await call('POST', '/auth/login', { email: 'sita@example.com', password: 'secret1' });
    assert.equal(r.status, 200);
    const auth = { authorization: `Bearer ${r.body.token}` };

    assert.equal((await call('GET', '/journey?from=danda&to=narayanghat')).status, 401);

    r = await call('GET', '/journey?from=kawasoti&to=narayanghat', null, auth);
    assert.equal(r.status, 200);
    assert.equal(r.body.dir, 'NGT');
    assert.equal(r.body.nepalTime, '10:00');
    assert.ok(r.body.buses.length > 0);
    const b = r.body.buses[0];
    assert.ok(b.atFrom.etaMs <= b.atTo.etaMs);
    assert.match(b.atFrom.eta, /^\d\d:\d\d$/);

    r = await call('GET', '/journey?from=gaindakot&to=danda', null, auth);
    assert.equal(r.body.dir, 'DND');

    r = await call('GET', '/journey?lat=27.641&lng=84.12&to=danda', null, auth);
    assert.equal(r.body.fromNearest.stopId, 'kawasoti');

    r = await call('GET', '/vehicles', null, auth);
    assert.ok(r.body.vehicles.length > 0);
  });
});

test('driver GPS pings appear as live buses with a delay estimate', async () => {
  await withServer(
    async (call) => {
      const drv = { 'x-driver-key': 'k' };
      assert.equal((await call('POST', '/driver/trips', { plate: 'X', dir: 'NGT' })).status, 401);
      // trip left Danda 30 min ago but is only at Kawasoti (scheduled 15 min) -> ~15 min late
      let r = await call('POST', '/driver/trips', { plate: 'Ga 1 Kha 9999', dir: 'NGT', departure: NOW - 30 * 60_000 }, drv);
      assert.equal(r.status, 201);
      const { tripId } = r.body.trip;
      r = await call('POST', '/driver/ping', { tripId, lat: 40, lng: 84 }, drv);
      assert.equal(r.status, 400, 'far off route is rejected');
      r = await call('POST', '/driver/ping', { tripId, lat: 27.6403, lng: 84.1246 }, drv);
      assert.equal(r.status, 200);

      const { body } = await call('POST', '/auth/register', { name: 'Ram', email: 'ram@x.np', password: 'secret1' });
      r = await call('GET', '/vehicles', null, { authorization: `Bearer ${body.token}` });
      assert.equal(r.body.vehicles.length, 1);
      const v = r.body.vehicles[0];
      assert.equal(v.source, 'gps');
      assert.ok(v.delayed && v.delayMin >= 13 && v.delayMin <= 17, `delay ${v.delayMin}`);
    },
    { simulation: false, driverKey: 'k' },
  );
});
