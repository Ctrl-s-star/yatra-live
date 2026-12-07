# Yatra Live: live local buses, Danda ⇄ Narayanghat

A journey-planner mobile app for the local buses between **Danda (Shahidnagar, Kawasoti-16, Nawalpur)** and **Narayanghat (Bharatpur, Chitwan)** on the Mahendra Highway. Passengers register or log in, enter their current location and destination, and see the next buses with a live map position, arrival time at their stop and at their destination, and a **Delayed** status when a bus runs late.

```
nepbus/
├── backend/   Node.js + Express API: auth, route data, live vehicle feed, ETA engine, driver GPS ingest
├── mobile/    Expo (React Native) app for Android, iOS and web
└── demo/      Single-file browser preview (same ETA engine, runs with no server)
```

## Run it

You need Node.js 20 or newer.

### 1. Backend

```bash
cd backend
npm install
npm start            # http://localhost:4000
npm test             # 6 tests: geometry, timetable, auth, journey planning, GPS ingest
```

Environment variables (all optional):

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | HTTP port |
| `JWT_SECRET` | `dev-secret-change-me` | Signs login tokens. **Change it in production.** |
| `DRIVER_API_KEY` | `dev-driver-key` | Key driver phones send as `x-driver-key` |
| `SIMULATION` | on | `off` shows only real GPS buses |
| `USERS_FILE` | `backend/data/users.json` | Where accounts are stored |

### 2. Mobile app

```bash
cd mobile
npm install
npx expo start
```

- **Web:** press `w` (opens http://localhost:8081).
- **Android emulator:** press `a`. The app talks to `http://10.0.2.2:4000` automatically.
- **Real phone with Expo Go:** your phone can't reach `localhost`, so start with your computer's LAN IP:
  `EXPO_PUBLIC_API_URL=http://192.168.1.20:4000 npx expo start` (Windows PowerShell: `$env:EXPO_PUBLIC_API_URL="http://192.168.1.20:4000"; npx expo start`), then scan the QR code. Phone and computer must be on the same Wi-Fi.
- Store builds: `npx eas-cli@latest build -p android` (see Expo's EAS docs).

### 3. Try live GPS (optional)

With the backend running, pretend to be a driver's phone:

```bash
cd backend
node scripts/fake-driver.js NGT     # a bus "Ga 1 Kha 7777" starts at Danda heading to Narayanghat
```

It appears in the app with a green **GPS** tag and a dashed ring on the map.

## How it works

### Screens
1. **Log in / Register**: name, email, optional Nepali mobile number, password (6+ characters). The session is saved on the device, so the app opens straight to the planner next time.
2. **Journey planner**: "Current location" (type a stop or tap ◎ to use GPS and snap to the nearest stop) and "Destination", with a swap button. Below: a live OpenStreetMap map of the route with every bus on the road (red when delayed), then cards for the next buses: minutes until it reaches you, ETA at your stop and destination, timetable time when late, and a status pill (*On time*, *Delayed N min*, *Departs HH:MM*). Tap a card or a bus to follow it. Data refreshes every 5 seconds; the clock shows Nepal time (UTC+05:45) whatever the phone's time zone.

### Backend design

```
             ┌──────────────────────┐
 Simulation ─┤                      │      ┌────────────┐     ┌──────────────┐
             │  CompositeProvider   ├────▶ │ ETA engine │ ──▶ │ /api/journey │
 Driver GPS ─┤ (GPS wins per trip)  │      │  (eta.js)  │     │ /api/vehicles│
             └──────────────────────┘      └────────────┘     └──────────────┘
```

- **`routeData.js`**: the only place the route lives: stops with coordinates, timetable (06:00 to 19:00, every 15 min), average speed and stop dwell time. Coordinates are approximate; correct them from OpenStreetMap or a driver's recorded trip and everything else follows.
- **Providers** return vehicles in one shape: `{ tripId, plate, dir, departure, d (km travelled), lat, lng, source }`.
  - `SimulatedProvider`: deterministic per trip (seeded by trip id), so every phone sees the same picture. About 55% of trips run on time, 30% run 3 to 8 minutes late, 15% run 10 to 20 minutes late, and delay builds up along the route like real traffic.
  - `DriverGpsProvider`: driver phones `POST /api/driver/trips` then `POST /api/driver/ping` with `{tripId, lat, lng}` every few seconds. Fixes are snapped to the route, more than 1.5 km off the route is rejected, and a bus that has not pinged for 2 minutes drops off.
- **ETA engine (`eta.js`)** uses only position and departure time, so it treats real and simulated buses the same: delay = time since departure minus timetable time to reach this point; ETA = remaining timetable time × the bus's current pace (capped at 1.6×). **Delayed** means 3 or more minutes behind.

### API

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | none | `{name, email, phone?, password}` → `{token, user}` |
| POST | `/api/auth/login` | none | `{email, password}` → `{token, user}` |
| GET | `/api/me` | user | Current user |
| GET | `/api/route` | none | Route, stops, map shape |
| GET | `/api/stops/nearest?lat=&lng=` | none | Nearest stop and distance |
| GET | `/api/vehicles` | user | All buses on the road now |
| GET | `/api/journey?from=&to=` (or `lat=&lng=&to=`) | user | Next buses between two stops, with ETAs and delays |
| POST | `/api/driver/trips` | driver key | Start a GPS trip `{plate, dir: 'NGT'\|'DND', departure?}` |
| POST | `/api/driver/ping` | driver key | `{tripId, lat, lng, ts?}` |
| DELETE | `/api/driver/trips/:tripId` | driver key | End a trip |

## What is real and what is simulated

- **Real:** the route along the Mahendra Highway and the stop names (Danda, Kawasoti, Pithauli, Pragatinagar, Arunkhola, Daldale, Naya Belhani, Gaindakot, Narayanghat). Auth, the API, the ETA engine and the GPS ingest work as described.
- **Approximate:** stop coordinates (a few hundred metres either way) and the order of the smaller stops between Kawasoti and Gaindakot. Check them on the ground.
- **Simulated:** bus positions, plates and timetable, because these buses have no public GPS feed. Change the timetable in `routeData.js` to the operators' real one.

## Next steps toward production

1. A small **driver app** (or a mode in this app) that sends a GPS ping every 5 to 10 seconds. The API is ready for it.
2. Replace the JSON user file with PostgreSQL, put the API behind HTTPS, and set real `JWT_SECRET` and `DRIVER_API_KEY` values.
3. Push updates over WebSockets instead of 5-second polling once there are many users.
4. Nepali language (नेपाली) support, and fares.
