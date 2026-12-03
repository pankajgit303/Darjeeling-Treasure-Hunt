import { Coordinates, DifficultyLevel } from '../src/types/quest.js';

export interface ServerLocationAnswer {
  id: string;
  canonicalName: string;
  acceptedAliases: string[];
  coords: Coordinates;
  checkpointRadiusMeters: number;
  baseXp: number;
  stampCode: string;
  qrSecretToken: string;
  verifiedFacts: string;
}

export const SERVER_LOCATION_ANSWERS: Record<string, ServerLocationAnswer> = {
  'ghum-railway-station': {
    id: 'ghum-railway-station',
    canonicalName: 'Ghum Railway Station',
    acceptedAliases: [
      'ghum railway station',
      'ghum station',
      'ghoom station',
      'ghoom railway station',
      'ghum',
      'ঘুম স্টেশন',
      'ঘুম রেলওয়ে স্টেশন',
      'घूम स्टेशन',
      'घूम रेलवे स्टेशन',
    ],
    coords: { lat: 27.0079, lng: 88.2435 },
    checkpointRadiusMeters: 200,
    baseXp: 150,
    stampCode: 'DHR-2258-GHUM',
    qrSecretToken: 'DQ26-GHUM-STATION',
    verifiedFacts:
      'Opened in 1881 on the Darjeeling Himalayan Railway, Ghum Railway Station sits at 2,258 metres and is the highest railway station in India.',
  },
  'batasia-loop': {
    id: 'batasia-loop',
    canonicalName: 'Batasia Loop',
    acceptedAliases: [
      'batasia loop',
      'batasia',
      'batasia eco garden',
      'gorkha war memorial',
      'বাতাসিয়া লুপ',
      'बतासिया लूप',
    ],
    coords: { lat: 27.0168, lng: 88.2454 },
    checkpointRadiusMeters: 220,
    baseXp: 180,
    stampCode: 'BATASIA-360-LOOP',
    qrSecretToken: 'DQ26-BATASIA-LOOP',
    verifiedFacts:
      'Built in 1919, Batasia Loop forms a spiral narrow-gauge railway loop around a hilltop garden and the Gorkha War Memorial overlooking Kanchenjunga.',
  },
  'ghum-monastery': {
    id: 'ghum-monastery',
    canonicalName: 'Ghum Monastery',
    acceptedAliases: [
      'ghum monastery',
      'ghoom monastery',
      'yiga choeling',
      'yiga choeling monastery',
      'samten choeling',
      'ঘুম মনাস্ট্রি',
      'ঘুম মঠ',
      'घूम मठ',
      'घूम गुम्बा',
    ],
    coords: { lat: 27.0061, lng: 88.2409 },
    checkpointRadiusMeters: 200,
    baseXp: 220,
    stampCode: 'YIGA-1850-SANGHA',
    qrSecretToken: 'DQ26-GHUM-MONASTERY',
    verifiedFacts:
      'Yiga Choeling (Ghum Monastery) was established in 1850 by Lama Sherab Gyatso and houses a 15-foot statue of Maitreya Buddha.',
  },
  'tiger-hill': {
    id: 'tiger-hill',
    canonicalName: 'Tiger Hill',
    acceptedAliases: [
      'tiger hill',
      'tiger hill darjeeling',
      'senchal',
      'টাইগার হিল',
      'टाइगर हिल',
    ],
    coords: { lat: 26.9949, lng: 88.2827 },
    checkpointRadiusMeters: 250,
    baseXp: 260,
    stampCode: 'SENCHAL-2590-DAWN',
    qrSecretToken: 'DQ26-TIGER-HILL',
    verifiedFacts:
      'At 2,590 metres, Tiger Hill is the highest summit around Darjeeling, famed for dawn light over Mount Kanchenjunga.',
  },
  chowrasta: {
    id: 'chowrasta',
    canonicalName: 'Chowrasta',
    acceptedAliases: [
      'chowrasta',
      'the mall',
      'darjeeling mall',
      'mall road darjeeling',
      'চৌরাস্তা',
      'चौरास्ता',
    ],
    coords: { lat: 27.0439, lng: 88.2665 },
    checkpointRadiusMeters: 220,
    baseXp: 160,
    stampCode: 'MALL-4WAYS-DARJ',
    qrSecretToken: 'DQ26-CHOWRASTA',
    verifiedFacts:
      'Chowrasta (The Mall) is Darjeeling’s historic car-free promenade plaza where four mountain roads converge.',
  },
  'happy-valley-tea-estate': {
    id: 'happy-valley-tea-estate',
    canonicalName: 'Happy Valley Tea Estate',
    acceptedAliases: [
      'happy valley tea estate',
      'happy valley',
      'happy valley tea garden',
      'হ্যাপি ভ্যালি',
      'হ্যাপি ভ্যালি চা বাগান',
      'हैप्पी वैली',
    ],
    coords: { lat: 27.0488, lng: 88.2572 },
    checkpointRadiusMeters: 250,
    baseXp: 240,
    stampCode: 'TEA-1854-FLUSH',
    qrSecretToken: 'DQ26-HAPPY-VALLEY',
    verifiedFacts:
      'Founded in 1854, Happy Valley Tea Estate is one of Darjeeling’s oldest and highest-elevation organic tea gardens.',
  },
  'dhr-museum': {
    id: 'dhr-museum',
    canonicalName: 'Darjeeling Himalayan Railway Museum',
    acceptedAliases: [
      'darjeeling himalayan railway museum',
      'dhr museum',
      'ghum railway museum',
      'railway museum',
      'toy train museum',
      'baby sivok',
    ],
    coords: { lat: 27.0082, lng: 88.2438 },
    checkpointRadiusMeters: 200,
    baseXp: 210,
    stampCode: 'DHR-ARCHIVE-1889',
    qrSecretToken: 'DQ26-DHR-MUSEUM',
    verifiedFacts:
      'Situated inside the Ghum station complex, the DHR Museum preserves historic narrow-gauge artefacts including the vintage Baby Sivok locomotive.',
  },
  'peace-pagoda': {
    id: 'peace-pagoda',
    canonicalName: 'Darjeeling Peace Pagoda',
    acceptedAliases: [
      'darjeeling peace pagoda',
      'peace pagoda',
      'shanti stupa',
      'nipponzan myohoji',
      'পিস প্যাগোডা',
      'शांति स्तूप',
    ],
    coords: { lat: 27.0285, lng: 88.2591 },
    checkpointRadiusMeters: 220,
    baseXp: 290,
    stampCode: 'SHANTI-1992-STUPA',
    qrSecretToken: 'DQ26-PEACE-PAGODA',
    verifiedFacts:
      'Inaugurated in 1992 on Jalapahar hill under the Nipponzan Myohoji order, the Peace Pagoda displays four golden statues of Buddha.',
  },
  'rock-garden': {
    id: 'rock-garden',
    canonicalName: 'Rock Garden',
    acceptedAliases: [
      'rock garden',
      'barbotey rock garden',
      'chunnu summer falls',
      'রক গার্ডেন',
      'रॉक गार्डन',
    ],
    coords: { lat: 27.0298, lng: 88.2345 },
    checkpointRadiusMeters: 260,
    baseXp: 320,
    stampCode: 'BARBOTEY-FALLS-09',
    qrSecretToken: 'DQ26-ROCK-GARDEN',
    verifiedFacts:
      'Also known as Barbotey Rock Garden, this terraced hillside sanctuary wraps around the cascading Chunnu Summer Falls.',
  },
};

export function getDifficultyLabel(difficulty: DifficultyLevel): string {
  if (difficulty === 'Beginner') return 'Accessible poetic clues with clear landmarks';
  if (difficulty === 'Explorer') return 'Moderate historical and architectural clues';
  return 'Cryptic heritage lore requiring sharp deduction';
}
