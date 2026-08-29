import type { Mandi, Place } from '@/types/domain'

/**
 * Real places, real coordinates. The Agmarknet snapshot gives market names but
 * no geometry, so the registry below carries the coordinates and the `market`
 * string is the join key - it must match the feed exactly.
 */

export const NASHIK: Place = { name: 'Nashik', district: 'Nashik', lat: 19.9975, lng: 73.7898 }

export const MANDIS: Mandi[] = [
  {
    id: 'pimpalgaon',
    market: 'Pimpalgaon Baswant APMC',
    label: 'Pimpalgaon Baswant',
    district: 'Nashik',
    place: { name: 'Pimpalgaon Baswant', taluka: 'Niphad', district: 'Nashik', lat: 20.1697, lng: 73.9847 },
  },
  {
    id: 'lasalgaon',
    market: 'Lasalgaon(Vinchur) APMC',
    label: 'Lasalgaon (Vinchur)',
    district: 'Nashik',
    place: { name: 'Vinchur', taluka: 'Niphad', district: 'Nashik', lat: 20.1094, lng: 74.3483 },
  },
  {
    id: 'dindori',
    market: 'Dindori APMC',
    label: 'Dindori',
    district: 'Nashik',
    place: { name: 'Dindori', taluka: 'Dindori', district: 'Nashik', lat: 20.2019, lng: 73.8368 },
  },
  {
    id: 'vani',
    market: 'Dindori(Vani) APMC',
    label: 'Vani',
    district: 'Nashik',
    place: { name: 'Vani', taluka: 'Dindori', district: 'Nashik', lat: 20.3167, lng: 73.8833 },
  },
  {
    id: 'kalvan',
    market: 'Kalvan APMC',
    label: 'Kalvan',
    district: 'Nashik',
    place: { name: 'Kalvan', taluka: 'Kalvan', district: 'Nashik', lat: 20.5064, lng: 74.0106 },
  },
  {
    id: 'manmad',
    market: 'Manmad APMC',
    label: 'Manmad',
    district: 'Nashik',
    place: { name: 'Manmad', taluka: 'Nandgaon', district: 'Nashik', lat: 20.2543, lng: 74.4386 },
  },
  {
    id: 'yeola',
    market: 'Yeola APMC',
    label: 'Yeola',
    district: 'Nashik',
    place: { name: 'Yeola', taluka: 'Yeola', district: 'Nashik', lat: 20.0424, lng: 74.4894 },
  },
  {
    id: 'saykheda',
    market: 'Pimpalgaon Baswant(Saykheda) APMC',
    label: 'Saykheda',
    district: 'Nashik',
    place: { name: 'Saykheda', taluka: 'Niphad', district: 'Nashik', lat: 20.0483, lng: 74.0619 },
  },
  {
    id: 'sambhajinagar',
    market: 'Chattrapati Sambhajinagar APMC',
    label: 'Chh. Sambhajinagar',
    district: 'Chattrapati Sambhajinagar',
    place: {
      name: 'Chh. Sambhajinagar',
      district: 'Chattrapati Sambhajinagar',
      lat: 19.8762,
      lng: 75.3433,
    },
  },
  {
    id: 'shrirampur',
    market: 'Shrirampur APMC',
    label: 'Shrirampur',
    district: 'Ahilyanagar',
    place: { name: 'Shrirampur', taluka: 'Shrirampur', district: 'Ahilyanagar', lat: 19.6186, lng: 74.6600 },
  },
  {
    id: 'rahata',
    market: 'Rahata APMC',
    label: 'Rahata',
    district: 'Ahilyanagar',
    place: { name: 'Rahata', taluka: 'Rahata', district: 'Ahilyanagar', lat: 19.7100, lng: 74.4800 },
  },
  {
    id: 'ahilyanagar',
    market: 'Ahilyanagar APMC',
    label: 'Ahilyanagar',
    district: 'Ahilyanagar',
    place: { name: 'Ahilyanagar', district: 'Ahilyanagar', lat: 19.0948, lng: 74.7480 },
  },
  {
    id: 'shevgaon',
    market: 'Shevgaon APMC',
    label: 'Shevgaon',
    district: 'Ahilyanagar',
    place: { name: 'Shevgaon', taluka: 'Shevgaon', district: 'Ahilyanagar', lat: 19.3500, lng: 75.2300 },
  },
  {
    id: 'bhusaval',
    market: 'Bhusaval APMC',
    label: 'Bhusaval',
    district: 'Jalgaon',
    place: { name: 'Bhusaval', taluka: 'Bhusaval', district: 'Jalgaon', lat: 21.0436, lng: 75.7850 },
  },
  {
    id: 'pune-moshi',
    market: 'Pune(Moshi) APMC',
    label: 'Pune (Moshi)',
    district: 'Pune',
    place: { name: 'Moshi', district: 'Pune', lat: 18.6700, lng: 73.8400 },
  },
]

export const MANDI_BY_ID = new Map(MANDIS.map((m) => [m.id, m]))
export const MANDI_BY_MARKET = new Map(MANDIS.map((m) => [m.market, m]))

/** Villages and small towns across the Nashik onion belt, used to place farmers. */
export const VILLAGES: Place[] = [
  { name: 'Niphad', taluka: 'Niphad', district: 'Nashik', lat: 20.0806, lng: 74.1103 },
  { name: 'Ozar', taluka: 'Niphad', district: 'Nashik', lat: 20.1006, lng: 73.9286 },
  { name: 'Chandwad', taluka: 'Chandwad', district: 'Nashik', lat: 20.3306, lng: 74.2447 },
  { name: 'Sinnar', taluka: 'Sinnar', district: 'Nashik', lat: 19.8500, lng: 73.9989 },
  { name: 'Deola', taluka: 'Deola', district: 'Nashik', lat: 20.5486, lng: 74.0575 },
  { name: 'Satana', taluka: 'Baglan', district: 'Nashik', lat: 20.5975, lng: 74.2039 },
  { name: 'Nandgaon', taluka: 'Nandgaon', district: 'Nashik', lat: 20.3081, lng: 74.6597 },
  { name: 'Igatpuri', taluka: 'Igatpuri', district: 'Nashik', lat: 19.6947, lng: 73.5622 },
  { name: 'Trimbakeshwar', taluka: 'Trimbak', district: 'Nashik', lat: 19.9333, lng: 73.5333 },
  { name: 'Peth', taluka: 'Peth', district: 'Nashik', lat: 20.1500, lng: 73.5000 },
  { name: 'Umrane', taluka: 'Deola', district: 'Nashik', lat: 20.4667, lng: 74.1500 },
  { name: 'Vinchur', taluka: 'Niphad', district: 'Nashik', lat: 20.1094, lng: 74.3483 },
  { name: 'Kasbe Sukene', taluka: 'Niphad', district: 'Nashik', lat: 20.0600, lng: 73.9800 },
  { name: 'Palkhed', taluka: 'Dindori', district: 'Nashik', lat: 20.1800, lng: 73.9200 },
  { name: 'Mohadi', taluka: 'Dindori', district: 'Nashik', lat: 20.2400, lng: 73.8900 },
  { name: 'Lakhalgaon', taluka: 'Nashik', district: 'Nashik', lat: 20.0400, lng: 73.8800 },
  { name: 'Girnare', taluka: 'Nashik', district: 'Nashik', lat: 20.0800, lng: 73.6800 },
  { name: 'Wadner', taluka: 'Chandwad', district: 'Nashik', lat: 20.2700, lng: 74.1500 },
  { name: 'Rajapur', taluka: 'Yeola', district: 'Nashik', lat: 20.0000, lng: 74.4000 },
  { name: 'Andarsul', taluka: 'Yeola', district: 'Nashik', lat: 20.1200, lng: 74.4500 },
]

/** The bounding box the offline basemap tiles cover. */
export const NASHIK_BOUNDS: [[number, number], [number, number]] = [
  [73.35, 19.55],
  [75.0, 20.75],
]
