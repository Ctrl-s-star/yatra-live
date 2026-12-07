import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { UserStore, HttpError } from './users.js';
import { SimulatedProvider } from './providers/simulatedProvider.js';
import { DriverGpsProvider, CompositeProvider } from './providers/driverGpsProvider.js';
import { planJourney, describeVehicle } from './eta.js';
import { STOPS_KM, SHAPE, ROUTE_KM, TRIP_MIN, nearestStop } from './geo.js';
import { ROUTE } from './routeData.js';
import { formatNpt } from './time.js';

export function createApp({
  usersFile = null,
  jwtSecret = 'dev-secret-change-me',
  driverKey = 'dev-driver-key',
  simulation = true,
  now = () => Date.now(),
} = {}) {
  const users = new UserStore(usersFile);
  const gps = new DriverGpsProvider();
  const feed = new CompositeProvider(simulation ? [new SimulatedProvider(), gps] : [gps]);

  const app = express();
  app.use(cors());
  app.use(express.json());

  const sign = (user) => jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: '30d' });
  const requireUser = (req, _res, next) => {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    try {
      const { sub } = jwt.verify(token, jwtSecret);
      req.user = users.get(sub);
      if (!req.user) throw new Error();
      next();
    } catch {
      next(new HttpError(401, 'Please log in again'));
    }
  };
  const requireDriver = (req, _res, next) =>
    req.headers['x-driver-key'] === driverKey ? next() : next(new HttpError(401, 'Invalid driver key'));

  // --- health
  app.get('/api/health', (_req, res) =>
    res.json({ ok: true, time: new Date(now()).toISOString(), nepalTime: formatNpt(now()), simulation }),
  );

  // --- auth
  app.post('/api/auth/register', (req, res) => {
    const user = users.create(req.body || {});
    res.status(201).json({ token: sign(user), user });
  });
  app.post('/api/auth/login', (req, res) => {
    const user = users.authenticate(req.body?.email, req.body?.password);
    res.json({ token: sign(user), user });
  });
  app.get('/api/me', requireUser, (req, res) => res.json({ user: req.user }));

  // --- route and stops (public)
  app.get('/api/route', (_req, res) =>
    res.json({
      route: { ...ROUTE, lengthKm: +ROUTE_KM.toFixed(1), tripMin: Math.round(TRIP_MIN) },
      stops: STOPS_KM.map(({ id, name, lat, lng, km }) => ({ id, name, lat, lng, km: +km.toFixed(2) })),
      shape: SHAPE.map(({ lat, lng }) => [lat, lng]),
    }),
  );

  app.get('/api/stops/nearest', (req, res) => {
    const lat = Number(req.query.lat), lng = Number(req.query.lng);
    if (![lat, lng].every(Number.isFinite)) throw new HttpError(400, 'lat and lng are required');
    const { stop, distanceKm } = nearestStop({ lat, lng });
    res.json({ stop: { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng }, distanceKm: +distanceKm.toFixed(2) });
  });

  // --- live data (signed-in users)
  app.get('/api/vehicles', requireUser, (_req, res) => {
    const t = now();
    const vehicles = feed.getVehicles(t, { lookaheadMin: 0 }).filter((v) => v.state === 'running');
    res.json({ nepalTime: formatNpt(t), vehicles: vehicles.map((v) => describeVehicle(v, t)) });
  });

  app.get('/api/journey', requireUser, (req, res) => {
    const t = now();
    let from = String(req.query.from || '');
    const to = String(req.query.to || '');
    let fromNearest = null;
    if (!from && req.query.lat) {
      const n = nearestStop({ lat: Number(req.query.lat), lng: Number(req.query.lng) });
      from = n.stop.id;
      fromNearest = { stopId: n.stop.id, stopName: n.stop.name, distanceKm: +n.distanceKm.toFixed(2) };
    }
    try {
      const plan = planJourney(feed.getVehicles(t, { lookaheadMin: 120 }), from, to, t);
      res.json({ nepalTime: formatNpt(t), from, to, fromNearest, ...plan });
    } catch (e) {
      throw new HttpError(400, e.message);
    }
  });

  // --- driver GPS ingest (driver phones)
  app.post('/api/driver/trips', requireDriver, (req, res) => {
    const { plate, dir } = req.body || {};
    if (!plate) throw new HttpError(400, 'plate is required');
    const t = now();
    const tripId = req.body.tripId || `gps-${plate.replace(/\s+/g, '')}-${t}`;
    try {
      res.status(201).json({ trip: gps.startTrip({ tripId, plate, dir, departure: Number(req.body.departure) || t }) });
    } catch (e) {
      throw new HttpError(400, e.message);
    }
  });
  app.post('/api/driver/ping', requireDriver, (req, res) => {
    try {
      const { tripId, lat, lng, ts } = req.body || {};
      res.json({ fix: gps.ping(tripId, { lat: Number(lat), lng: Number(lng), ts: Number(ts) || now() }) });
    } catch (e) {
      throw new HttpError(400, e.message);
    }
  });
  app.delete('/api/driver/trips/:tripId', requireDriver, (req, res) => res.json({ ended: gps.endTrip(req.params.tripId) }));

  // --- errors
  app.use((req, res) => res.status(404).json({ error: `No route ${req.method} ${req.path}` }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
  });

  return app;
}
