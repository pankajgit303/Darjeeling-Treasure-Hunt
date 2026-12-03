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
      'ghoom',
      'ঘুম স্টেশন',
      'ঘুম রেলওয়ে স্টেশন',
      'घूम स्टेशन',
      'घूम रेलवे स्टेशन',
    ],
    coords: { lat: 27.0079, lng: 88.2435 },
    checkpointRadiusMeters: 100,
    baseXp: 150,
    stampCode: 'CLD-01-2258M',
    qrSecretToken: 'CLD26-GHUM-STATION',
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
    checkpointRadiusMeters: 100,
    baseXp: 180,
    stampCode: 'CLD-02-360LOOP',
    qrSecretToken: 'CLD26-BATASIA-LOOP',
    verifiedFacts:
      'Built in 1919, Batasia Loop forms a spiral narrow-gauge railway loop around a hilltop garden and the Gorkha War Memorial overlooking Kanchenjunga.',
  },
  chowrasta: {
    id: 'chowrasta',
    canonicalName: 'Chowrasta',
    acceptedAliases: [
      'chowrasta',
      'the mall',
      'darjeeling mall',
      'mall road darjeeling',
      'chowrasta mall',
      'চৌরাস্তা',
      'चौरास्ता',
    ],
    coords: { lat: 27.0439, lng: 88.2665 },
    checkpointRadiusMeters: 100,
    baseXp: 160,
    stampCode: 'CLD-03-4WAYS',
    qrSecretToken: 'CLD26-CHOWRASTA',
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
    checkpointRadiusMeters: 100,
    baseXp: 200,
    stampCode: 'CLD-04-TEA1854',
    qrSecretToken: 'CLD26-HAPPY-VALLEY',
    verifiedFacts:
      'Founded in 1854, Happy Valley Tea Estate is one of Darjeeling’s oldest and highest-elevation organic tea gardens.',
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
    checkpointRadiusMeters: 100,
    baseXp: 190,
    stampCode: 'CLD-05-STUPA92',
    qrSecretToken: 'CLD26-PEACE-PAGODA',
    verifiedFacts:
      'Inaugurated in 1992 on Jalapahar hill under the Nipponzan Myohoji order, the Peace Pagoda displays four golden statues of Buddha.',
  },
  'padmaja-naidu-zoo': {
    id: 'padmaja-naidu-zoo',
    canonicalName: 'Padmaja Naidu Himalayan Zoological Park',
    acceptedAliases: [
      'padmaja naidu himalayan zoological park',
      'padmaja naidu zoo',
      'darjeeling zoo',
      'himalayan zoological park',
      'birch hill zoo',
      'padmaja naidu',
      'red panda zoo',
    ],
    coords: { lat: 27.0586, lng: 88.2544 },
    checkpointRadiusMeters: 100,
    baseXp: 200,
    stampCode: 'CLD-06-PANDA58',
    qrSecretToken: 'CLD26-HIMALAYAN-ZOO',
    verifiedFacts:
      'Founded in 1958 on Birch Hill, Padmaja Naidu Himalayan Zoological Park is India’s premier high-altitude conservation park for red pandas and snow leopards.',
  },
  'lloyd-botanical-garden': {
    id: 'lloyd-botanical-garden',
    canonicalName: "Lloyd's Botanical Garden",
    acceptedAliases: [
      "lloyd's botanical garden",
      'lloyds botanical garden',
      'lloyd botanical garden',
      'botanical garden darjeeling',
      'lloyd garden',
    ],
    coords: { lat: 27.0411, lng: 88.2602 },
    checkpointRadiusMeters: 100,
    baseXp: 180,
    stampCode: 'CLD-07-ORCHID78',
    qrSecretToken: 'CLD26-LLOYD-GARDEN',
    verifiedFacts:
      'Donated in 1878 by William Lloyd, Lloyd’s Botanical Garden preserves over 1,800 Sikkim-Himalayan plant species and historic orchid conservatories.',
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
    checkpointRadiusMeters: 100,
    baseXp: 230,
    stampCode: 'CLD-08-YIGA1850',
    qrSecretToken: 'CLD26-GHUM-MONASTERY',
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
    checkpointRadiusMeters: 100,
    baseXp: 260,
    stampCode: 'CLD-09-DAWN2590',
    qrSecretToken: 'CLD26-TIGER-HILL',
    verifiedFacts:
      'At 2,590 metres, Tiger Hill is the highest summit around Darjeeling, famed for dawn light over Mount Kanchenjunga.',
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
    checkpointRadiusMeters: 100,
    baseXp: 220,
    stampCode: 'CLD-10-SIVOK1889',
    qrSecretToken: 'CLD26-DHR-MUSEUM',
    verifiedFacts:
      'Situated inside the Ghum station complex, the DHR Museum preserves historic narrow-gauge artefacts including the vintage Baby Sivok locomotive.',
  },
  'observatory-hill': {
    id: 'observatory-hill',
    canonicalName: 'Observatory Hill & Mahakal Temple',
    acceptedAliases: [
      'observatory hill',
      'mahakal temple',
      'mahakal mandir',
      'observatory hill & mahakal temple',
      'observatory hill darjeeling',
      'dorje ling',
      'dorjeling',
    ],
    coords: { lat: 27.0462, lng: 88.2669 },
    checkpointRadiusMeters: 100,
    baseXp: 240,
    stampCode: 'CLD-11-DORJE2148',
    qrSecretToken: 'CLD26-OBSERVATORY-HILL',
    verifiedFacts:
      'Rising at 2,148 metres above Chowrasta, Observatory Hill hosts the sacred Mahakal Shrine and marks the historic site of the Dorje-ling monastery.',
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
    checkpointRadiusMeters: 100,
    baseXp: 250,
    stampCode: 'CLD-12-CHUNNU1850',
    qrSecretToken: 'CLD26-ROCK-GARDEN',
    verifiedFacts:
      'Also known as Barbotey Rock Garden, this terraced hillside sanctuary wraps around the cascading Chunnu Summer Falls.',
  },
  'himalayan-mountaineering-institute': {
    id: 'himalayan-mountaineering-institute',
    canonicalName: 'Himalayan Mountaineering Institute',
    acceptedAliases: [
      'himalayan mountaineering institute',
      'hmi',
      'hmi darjeeling',
      'mountaineering institute',
      'tenzing norgay museum',
      'everest museum',
    ],
    coords: { lat: 27.0593, lng: 88.2549 },
    checkpointRadiusMeters: 100,
    baseXp: 260,
    stampCode: 'CLD-13-HMI1954',
    qrSecretToken: 'CLD26-HMI-EVEREST',
    verifiedFacts:
      'Founded in 1954 with Tenzing Norgay as Director of Field Training, the Himalayan Mountaineering Institute curates 1953 Everest artefacts on Birch Hill.',
  },
  'dali-monastery': {
    id: 'dali-monastery',
    canonicalName: 'Dali Monastery',
    acceptedAliases: [
      'dali monastery',
      'dali gompa',
      'druk sangag choling',
      'druk sangag choling monastery',
      'dali',
    ],
    coords: { lat: 27.0243, lng: 88.2546 },
    checkpointRadiusMeters: 100,
    baseXp: 240,
    stampCode: 'CLD-14-DRUK1971',
    qrSecretToken: 'CLD26-DALI-MONASTERY',
    verifiedFacts:
      'Founded in 1971 by Kyabje Thuksey Rinpoche along Hill Cart Road, Dali Monastery is the principal seat of the Drukpa Kagyu lineage in Darjeeling.',
  },
  'darjeeling-ropeway': {
    id: 'darjeeling-ropeway',
    canonicalName: 'Darjeeling Rangeet Valley Ropeway',
    acceptedAliases: [
      'darjeeling rangeet valley ropeway',
      'darjeeling ropeway',
      'rangeet valley ropeway',
      'rangeet valley cable car',
      'ropeway',
      'singamari ropeway',
    ],
    coords: { lat: 27.0566, lng: 88.2512 },
    checkpointRadiusMeters: 100,
    baseXp: 300,
    stampCode: 'CLD-15-CABLE68',
    qrSecretToken: 'CLD26-RANGEET-ROPEWAY',
    verifiedFacts:
      'Opened in 1968 at North Point (Singamari), the Darjeeling Rangeet Valley Ropeway was India’s first passenger cable car gliding over tea gardens.',
  },
  'bengal-natural-history-museum': {
    id: 'bengal-natural-history-museum',
    canonicalName: 'Bengal Natural History Museum',
    acceptedAliases: [
      'bengal natural history museum',
      'natural history museum',
      'natural history museum darjeeling',
      'bnhm',
    ],
    coords: { lat: 27.0584, lng: 88.2538 },
    checkpointRadiusMeters: 100,
    baseXp: 280,
    stampCode: 'CLD-16-FAUNA1903',
    qrSecretToken: 'CLD26-BNHM-MUSEUM',
    verifiedFacts:
      'Founded in 1903, the Bengal Natural History Museum showcases over 4,300 specimens of Eastern Himalayan birds, butterflies, reptiles, and mammals.',
  },
  'bhutia-busty-monastery': {
    id: 'bhutia-busty-monastery',
    canonicalName: 'Bhutia Busty Monastery',
    acceptedAliases: [
      'bhutia busty monastery',
      'bhutia busty gompa',
      'bhutia busty',
      'karmaa dorjee chyoling',
      'dorjee chyoling',
    ],
    coords: { lat: 27.0528, lng: 88.2683 },
    checkpointRadiusMeters: 100,
    baseXp: 290,
    stampCode: 'CLD-17-CHYOLING',
    qrSecretToken: 'CLD26-BHUTIA-BUSTY',
    verifiedFacts:
      'Traced back to 1765 on Observatory Hill and relocated in 1879, Bhutia Busty Monastery preserves ancient Tibetan Buddhist texts below Raj Bhavan.',
  },
  'nightingale-park': {
    id: 'nightingale-park',
    canonicalName: 'Nightingale Park',
    acceptedAliases: [
      'nightingale park',
      'the shrubbery',
      'shrubbery park',
      'shrubbery nightingale park',
    ],
    coords: { lat: 27.0457, lng: 88.2636 },
    checkpointRadiusMeters: 100,
    baseXp: 270,
    stampCode: 'CLD-18-SHRUBBERY',
    qrSecretToken: 'CLD26-NIGHTINGALE-PARK',
    verifiedFacts:
      'Once Sir Thomas Tartan’s private colonial lawn known as The Shrubbery, Nightingale Park offers a scenic cobblestone amphitheater near Richmond Hill.',
  },
  'st-andrews-church': {
    id: 'st-andrews-church',
    canonicalName: "St. Andrew's Church",
    acceptedAliases: [
      "st. andrew's church",
      "st andrew's church",
      'st andrews church',
      'saint andrews church',
      'st andrews',
    ],
    coords: { lat: 27.0445, lng: 88.2654 },
    checkpointRadiusMeters: 100,
    baseXp: 280,
    stampCode: 'CLD-19-KIRK1843',
    qrSecretToken: 'CLD26-ST-ANDREWS',
    verifiedFacts:
      'Founded in 1843 and rebuilt in 1873 overlooking Chowrasta, St. Andrew’s Church preserves Victorian stained glass and colonial Himalayan memorials.',
  },
  'lebong-race-course': {
    id: 'lebong-race-course',
    canonicalName: 'Lebong Race Course',
    acceptedAliases: [
      'lebong race course',
      'lebong racecourse',
      'lebong stadium',
      'lebong',
    ],
    coords: { lat: 27.0645, lng: 88.2738 },
    checkpointRadiusMeters: 100,
    baseXp: 320,
    stampCode: 'CLD-20-DERBY1885',
    qrSecretToken: 'CLD26-LEBONG-OVAL',
    verifiedFacts:
      'Laid out in 1885 at 1,820 metres down Darjeeling’s northern spur, Lebong Race Course was famous as one of the world’s highest and smallest turf racing ovals.',
  },
};

export function getDifficultyLabel(difficulty: DifficultyLevel | string): string {
  if (difficulty === 'Easy' || difficulty === 'Beginner') {
    return 'Accessible poetic clues with clear landmarks';
  }
  if (difficulty === 'Hard' || difficulty === 'Explorer') {
    return 'Moderate historical and architectural clues';
  }
  return 'Cryptic heritage lore requiring sharp deduction';
}
