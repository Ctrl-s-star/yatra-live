// Nepal Standard Time is UTC+05:45 all year (no daylight saving).
export const NPT_OFFSET_MIN = 345;
const MIN = 60_000;

/** UTC epoch ms of 00:00 Nepal time on the Nepal calendar day containing `ms`. */
export function nepalMidnight(ms) {
  const local = ms + NPT_OFFSET_MIN * MIN;
  const dayStartLocal = Math.floor(local / 86_400_000) * 86_400_000;
  return dayStartLocal - NPT_OFFSET_MIN * MIN;
}

/** 'YYYY-MM-DD' of the Nepal calendar day containing `ms`. */
export function nepalDayKey(ms) {
  return new Date(ms + NPT_OFFSET_MIN * MIN).toISOString().slice(0, 10);
}

export const hhmmToMin = (s) => {
  const [h, m] = s.split(':').map(Number);
  return h * 60 + m;
};

/** 'HH:MM' Nepal time for an epoch ms. */
export function formatNpt(ms) {
  return new Date(ms + NPT_OFFSET_MIN * MIN).toISOString().slice(11, 16);
}

export const minutes = (n) => n * MIN;
