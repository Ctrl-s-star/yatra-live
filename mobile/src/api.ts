import { localApi, demoShiftMs } from './local/localApi';

// Two modes:
//  - Server mode: set EXPO_PUBLIC_API_URL to where the backend runs
//    (e.g. http://192.168.1.20:4000 for a phone on your Wi-Fi, http://10.0.2.2:4000 for the Android emulator).
//  - Standalone mode (default, used by the APK): no server; the phone runs the same
//    simulation and ETA engine itself and keeps accounts on the device.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
export const MODE: 'server' | 'standalone' = API_URL ? 'server' : 'standalone';

export type User = { id: string; name: string; email: string; phone?: string };
export type Stop = { id: string; name: string; lat: number; lng: number; km: number };
export type RouteInfo = {
  route: { id: string; name: string; shortName: string; color: string; lengthKm: number; tripMin: number; headwayMin: number };
  stops: Stop[];
  shape: [number, number][];
};
export type StopPrediction = {
  stopId: string;
  stopName: string;
  scheduled: string;
  eta: string;
  etaMs: number;
  minutesAway: number;
  delayMin: number;
  delayed: boolean;
};
export type Vehicle = {
  tripId: string;
  routeName: string;
  plate: string;
  dir: 'NGT' | 'DND';
  headsign: string;
  state: 'running' | 'scheduled';
  departure: string;
  lat: number;
  lng: number;
  progress: number;
  nextStop: string;
  delayMin: number;
  delayed: boolean;
  source: 'simulated' | 'gps';
};
export type JourneyBus = Vehicle & { atFrom: StopPrediction; atTo: StopPrediction; travelMin: number };
export type Journey = {
  nepalTime: string;
  from: string;
  to: string;
  dir: 'NGT' | 'DND';
  headsign: string;
  fromNearest: { stopId: string; stopName: string; distanceKm: number } | null;
  buses: JourneyBus[];
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, opts: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + '/api' + path, {
      method: opts.method || 'GET',
      headers: {
        'content-type': 'application/json',
        ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, `Can't reach the server at ${API_URL}. Is the backend running?`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data as T;
}

const serverApi = {
  register: (b: { name: string; email: string; phone?: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: b }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } }),
  me: (token: string) => request<{ user: User }>('/me', { token }),
  route: () => request<RouteInfo>('/route'),
  nearestStop: (lat: number, lng: number) =>
    request<{ stop: Stop; distanceKm: number }>(`/stops/nearest?lat=${lat}&lng=${lng}`),
  vehicles: (token: string) => request<{ nepalTime: string; vehicles: Vehicle[] }>('/vehicles', { token }),
  journey: (token: string, from: string, to: string) =>
    request<Journey>(`/journey?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token }),
};

export const api: typeof serverApi = MODE === 'server' ? serverApi : localApi;

/** Standalone mode outside Nepal service hours shows a sample morning; this is how far the clock is moved (ms). */
export const clockShiftMs = () => (MODE === 'standalone' ? demoShiftMs() : 0);
