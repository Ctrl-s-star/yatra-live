// Minimal user store: a JSON file with scrypt-hashed passwords.
// Swap for Postgres/SQLite in production; the API stays the same.
import { scryptSync, randomBytes, timingSafeEqual, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export class UserStore {
  constructor(file) {
    this.file = file;
    this.users = [];
    if (file && existsSync(file)) this.users = JSON.parse(readFileSync(file, 'utf8'));
  }

  #save() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.users, null, 2));
  }

  static hash(password, salt = randomBytes(16).toString('hex')) {
    return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  }

  static verify(password, stored) {
    const [salt, hash] = stored.split(':');
    const a = Buffer.from(hash, 'hex');
    const b = scryptSync(password, salt, 64);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  create({ name, email, phone, password }) {
    name = String(name ?? '').trim();
    email = String(email ?? '').trim().toLowerCase();
    phone = String(phone ?? '').trim();
    if (name.length < 2) throw new HttpError(400, 'Please enter your full name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Please enter a valid email');
    if (phone && !/^(\+?977)?[- ]?9\d{9}$/.test(phone.replace(/\s/g, '')))
      throw new HttpError(400, 'Phone should be a Nepali mobile number, e.g. 98XXXXXXXX');
    if (String(password ?? '').length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (this.users.some((u) => u.email === email)) throw new HttpError(409, 'An account with this email already exists');
    const user = { id: randomUUID(), name, email, phone, passwordHash: UserStore.hash(password), createdAt: new Date().toISOString() };
    this.users.push(user);
    this.#save();
    return UserStore.public(user);
  }

  authenticate(email, password) {
    const u = this.users.find((x) => x.email === String(email ?? '').trim().toLowerCase());
    if (!u || !UserStore.verify(String(password ?? ''), u.passwordHash)) throw new HttpError(401, 'Wrong email or password');
    return UserStore.public(u);
  }

  get(id) {
    const u = this.users.find((x) => x.id === id);
    return u ? UserStore.public(u) : null;
  }

  static public({ passwordHash, ...rest }) {
    return rest;
  }
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
