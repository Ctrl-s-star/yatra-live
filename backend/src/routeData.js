// Route 1: Danda (Shahidnagar, Kawasoti-16, Nawalpur) <-> Narayanghat (Bharatpur, Chitwan)
// along the Mahendra (East-West) Highway.
//
// Coordinates are approximate (± a few hundred metres) and were placed along the
// highway for demo purposes. Correct them from OpenStreetMap or a driver's phone
// before using this in production: everything else is computed from this file.

export const ROUTE = {
  id: 'R1',
  name: 'Danda – Narayanghat Local',
  shortName: '1',
  color: '#c62828',
  // Scheduled service window and headway, Nepal time (UTC+05:45)
  firstDeparture: '06:00',
  lastDeparture: '19:00',
  headwayMin: 15,
  avgSpeedKmh: 32, // local buses incl. traffic, not counting stop dwell
  dwellMin: 1.5, // average stop at each intermediate stop
};

// Ordered west -> east (Danda first). `km` is filled in by geo.js.
export const STOPS = [
  { id: 'danda', name: 'Danda (Shahidnagar)', lat: 27.6262, lng: 84.053 },
  { id: 'kawasoti', name: 'Kawasoti Bazaar', lat: 27.6403, lng: 84.1246 },
  { id: 'pithauli', name: 'Pithauli', lat: 27.648, lng: 84.15 },
  { id: 'pragatinagar', name: 'Pragatinagar', lat: 27.6575, lng: 84.178 },
  { id: 'arunkhola', name: 'Arunkhola', lat: 27.6655, lng: 84.214 },
  { id: 'daldale', name: 'Daldale', lat: 27.6735, lng: 84.264 },
  { id: 'nayabelhani', name: 'Naya Belhani', lat: 27.683, lng: 84.315 },
  { id: 'gaindakot', name: 'Gaindakot', lat: 27.7037, lng: 84.3827 },
  { id: 'narayanghat', name: 'Narayanghat Bus Park', lat: 27.7006, lng: 84.4295 },
];

// Extra shape points between stops so the line follows the road more closely
// (here: the Narayani river bridge). Inserted after the stop with that id.
export const SHAPE_EXTRA = {
  gaindakot: [{ lat: 27.7062, lng: 84.4018 }, { lat: 27.7031, lng: 84.4142 }],
};

// Fleet names shown in the app (made-up registration numbers)
export const FLEET = [
  'Ga 1 Kha 2041', 'Ga 1 Kha 3318', 'Ga 1 Kha 1187', 'Ga 1 Kha 4520',
  'Ga 1 Kha 2765', 'Ga 1 Kha 3902', 'Ga 1 Kha 1456', 'Ga 1 Kha 5073',
  'Ga 1 Kha 2290', 'Ga 1 Kha 3634', 'Ga 1 Kha 4811', 'Ga 1 Kha 1929',
];
