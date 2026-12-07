// Offline ("standalone") mode: the same API as the server, answered on the phone.
// It runs the backend's own simulation and ETA engine (imported from ../backend/src),
// and keeps accounts on the device. Used when EXPO_PUBLIC_API_URL is not set, so the
// installed APK works with no server at all.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
// @ts-ignore - plain JS modules shared with the backend
import { ROUTE } from '../../../backend/src/routeData.js';
// @ts-ignore
import { STOPS_KM, SHAPE, ROUTE_KM, TRIP_MIN, nearestStop } from '../../../backend/src/geo.js';
// @ts-ignore
import { SimulatedProvider } from '../../../backend/src/providers/simulatedProvider.js';
// @ts-ignore
import { planJourney, describeVehicle } from '../../../backend/src/eta.js';
// @ts-ignore
import { formatNpt } from '../../../backend/src/time.js';
import type { Journey, RouteInfo, Stop, User, Vehicle } from '../api';

class LocalError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const USERS_KEY = 'yatra.local.users';
type StoredUser = User & { pw: string; salt: string };
const sim = new SimulatedProvider();

// Outside service hours in Nepal (19:00 to 06:00 there, which is daytime in New Zealand)
// no bus runs, so standalone mode shows the 08:30 service instead and says so on screen.
let shiftMs = 0;
function now() {
  const real = Date.now();
  const running = sim.getVehicles(real, { lookaheadMin: 0 }).some((v: any) => v.state === 'running');
  if (running) shiftMs = 0;
  else if (!shiftMs) {
    const nptMidnight = Math.floor((real + 345 * 60_000) / 86_400_000) * 86_400_000 - 345 * 60_000;
    shiftMs = nptMidnight + 510 * 60_000 - real; // 08:30 Nepal time
  }
  return real + shiftMs;
}
export const demoShiftMs = () => shiftMs;

async function users(): Promise<Record<string, StoredUser>> {
  return JSON.parse((await AsyncStorage.getItem(USERS_KEY)) || '{}');
}
const hash = (pw: string, salt: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pw}`);
const pub = ({ pw, salt, ...u }: StoredUser): User => u;

async function userByToken(token: string | null | undefined) {
  const all = await users();
  const u = Object.values(all).find((x) => x.id === token);
  if (!u) throw new LocalError(401, 'Please log in again');
  return pub(u);
}

export const localApi = {
  async register(b: { name: string; email: string; phone?: string; password: string }) {
    const name = b.name.trim();
    const email = b.email.trim().toLowerCase();
    const phone = (b.phone || '').replace(/\s/g, '');
    if (name.length < 2) throw new LocalError(400, 'Please enter your full name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new LocalError(400, 'Please enter a valid email');
    if (phone && !/^(\+?977)?[- ]?9\d{9}$/.test(phone)) throw new LocalError(400, 'Phone should be a Nepali mobile number, e.g. 98XXXXXXXX');
    if (b.password.length < 6) throw new LocalError(400, 'Password must be at least 6 characters');
    const all = await users();
    if (all[email]) throw new LocalError(409, 'An account with this email already exists');
    const salt = Crypto.randomUUID();
    const u: StoredUser = { id: Crypto.randomUUID(), name, email, phone, salt, pw: await hash(b.password, salt) };
    all[email] = u;
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(all));
    return { token: u.id, user: pub(u) };
  },

  async login(email: string, password: string) {
    const u = (await users())[email.trim().toLowerCase()];
    if (!u || u.pw !== (await hash(password, u.salt))) throw new LocalError(401, 'Wrong email or password');
    return { token: u.id, user: pub(u) };
  },

  async me(token: string) {
    return { user: await userByToken(token) };
  },

  async route(): Promise<RouteInfo> {
    return {
      route: { ...ROUTE, lengthKm: +ROUTE_KM.toFixed(1), tripMin: Math.round(TRIP_MIN) },
      stops: STOPS_KM.map(({ id, name, lat, lng, km }: Stop) => ({ id, name, lat, lng, km: +km.toFixed(2) })),
      shape: SHAPE.map(({ lat, lng }: { lat: number; lng: number }) => [lat, lng]),
    };
  },

  async nearestStop(lat: number, lng: number) {
    const { stop, distanceKm } = nearestStop({ lat, lng })!;
    return { stop: { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng, km: stop.km } as Stop, distanceKm: +distanceKm.toFixed(2) };
  },

  async vehicles(token: string): Promise<{ nepalTime: string; vehicles: Vehicle[] }> {
    await userByToken(token);
    const t = now();
    const vs = sim.getVehicles(t, { lookaheadMin: 0 }).filter((v: any) => v.state === 'running');
    return { nepalTime: formatNpt(t), vehicles: vs.map((v: any) => describeVehicle(v, t)) };
  },

  async journey(token: string, from: string, to: string): Promise<Journey> {
    await userByToken(token);
    const t = now();
    try {
      const plan: any = planJourney(sim.getVehicles(t, { lookaheadMin: 120 }), from, to, t);
      return { nepalTime: formatNpt(t), from, to, fromNearest: null, ...plan };
    } catch (e: any) {
      throw new LocalError(400, e.message);
    }
  },
};
