import { createApp } from './app.js';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT) || 4000;

if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || !process.env.DRIVER_API_KEY)) {
  console.error('Set JWT_SECRET and DRIVER_API_KEY before running in production.');
  process.exit(1);
}

const app = createApp({
  usersFile: process.env.USERS_FILE || fileURLToPath(new URL('../data/users.json', import.meta.url)),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  driverKey: process.env.DRIVER_API_KEY || 'dev-driver-key',
  simulation: process.env.SIMULATION !== 'off',
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`NepBus API listening on http://localhost:${PORT}  (simulation ${process.env.SIMULATION === 'off' ? 'off' : 'on'})`);
});
