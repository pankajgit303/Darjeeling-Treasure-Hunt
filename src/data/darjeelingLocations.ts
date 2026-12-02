import {
  AchievementBadge,
  DailyChallenge,
  DestinationLocation,
  FestivalEvent,
  LeaderboardEntry,
  RewardItem,
  SuspiciousSubmissionLog,
} from '../types/quest';

export const DARJEELING_CENTER = { lat: 27.0225, lng: 88.2555 };

export const DARJEELING_LOCATIONS: DestinationLocation[] = [
  {
    id: 'ghum-railway-station',
    order: 1,
    name: 'Ghum Railway Station',
    subtitle: 'UNESCO Heritage Summit Stop',
    coords: { lat: 27.0079, lng: 88.2435 },
    elevationMeters: 2258,
    checkpointRadiusMeters: 200,
    difficulty: 'Beginner',
    baseXp: 150,
    artworkVariant: 'station',
    historySummary:
      'Opened in 1881 along the Darjeeling Himalayan Railway, Ghum is the highest railway station in India at 2,258 metres and a UNESCO World Heritage landmark.',
    culturalHighlight: 'Home to the iconic blue steam locomotives and the starting hub of the Himalayan rail trail.',
    defaultRiddles: {
      Beginner:
        'At 2,258 metres I greet the morning clouds, where India’s highest narrow-gauge iron rails rest beside a tiny blue steam whistle.',
      Explorer:
        'Born in 1881 where two-foot rails touch their tallest Indian crest, travelers step onto timber platforms shrouded in pine mist.',
      Legendary:
        'Seven thousand four hundred feet above the Bengal plains, the iron horse catches its breath at the summit before descending toward Kurseong.',
    },
    defaultHints: [
      'It is located along Hill Cart Road in Ghum at 2,258 m.',
      'It holds the record as the highest railway station in India.',
      'The UNESCO Darjeeling Himalayan Railway stops right here.',
    ],
    stampCode: 'DHR-2258-GHUM',
    qrSecretToken: 'DQ26-GHUM-STATION',
  },
  {
    id: 'batasia-loop',
    order: 2,
    name: 'Batasia Loop',
    subtitle: 'Spiral Engineering & War Memorial',
    coords: { lat: 27.0168, lng: 88.2454 },
    elevationMeters: 2134,
    checkpointRadiusMeters: 220,
    difficulty: 'Beginner',
    baseXp: 180,
    imageUrl: '/src/assets/images/loc_batasia_loop_1796230757282.jpg',
    artworkVariant: 'batasia',
    historySummary:
      'Commissioned in 1919, Batasia Loop solves a steep 140-foot elevation drop using a graceful spiral railway loop encircling a manicured hilltop garden and the Gorkha War Memorial.',
    culturalHighlight: 'Named "Batasia" meaning windy space, offering a sweeping 360-degree panorama of Kanchenjunga.',
    defaultRiddles: {
      Beginner:
        "I spin around the mountains high, where iron tracks embrace the sky. A soldier's memory stands with pride. Find the place where trains gently glide.",
      Explorer:
        'Engineers of 1919 coiled steel into a flower-ringed circle to tame a 140-foot Himalayan drop around a stone tribute to brave Gorkha soldiers.',
      Legendary:
        'In the windy clearing between Ghum and Darjeeling, a narrow-gauge serpent swallows its own tail beneath the gaze of the third highest peak on Earth.',
    },
    defaultHints: [
      'Look for the famous spiral railway track near Ghum.',
      'In the center of the loop stands the Gorkha War Memorial.',
      'The Toy Train makes a full 360-degree circle here.',
    ],
    stampCode: 'BATASIA-360-LOOP',
    qrSecretToken: 'DQ26-BATASIA-LOOP',
  },
  {
    id: 'ghum-monastery',
    order: 3,
    name: 'Ghum Monastery',
    subtitle: 'Yiga Choeling Gelugpa Sanctuary',
    coords: { lat: 27.0061, lng: 88.2409 },
    elevationMeters: 2250,
    checkpointRadiusMeters: 200,
    difficulty: 'Explorer',
    baseXp: 220,
    imageUrl: '/src/assets/images/loc_ghum_monastery_1796230758508.jpg',
    artworkVariant: 'monastery',
    historySummary:
      'Founded in 1850 by Lama Sherab Gyatso, Yiga Choeling (Ghum Monastery) is the oldest Tibetan Buddhist monastery in the Darjeeling region, famous for its 15-foot Maitreya Buddha statue.',
    culturalHighlight: 'Preserves rare Kangyur manuscripts and vibrant fluttering prayer flags along the ridge.',
    defaultRiddles: {
      Beginner:
        'Crimson walls and golden roofs echo with spinning prayer wheels; inside sits a fifteen-foot Future Buddha founded in 1850.',
      Explorer:
        'Lama Sherab Gyatso established Yiga Choeling in the mid-nineteenth century to guard sacred Tibetan Kangyur texts above the clouds.',
      Legendary:
        'Where the Yellow Hat Gelugpa monks chant beneath five-colored wind-horse flags, the Coming One watches silently in gilded stillness.',
    },
    defaultHints: [
      'Also known as Yiga Choeling, near Ghum town.',
      'Built in 1850, it houses a 15-foot Maitreya Buddha.',
      'Search for the oldest monastery in Darjeeling.',
    ],
    stampCode: 'YIGA-1850-SANGHA',
    qrSecretToken: 'DQ26-GHUM-MONASTERY',
  },
  {
    id: 'tiger-hill',
    order: 4,
    name: 'Tiger Hill',
    subtitle: 'Kanchenjunga Dawn Summit',
    coords: { lat: 26.9949, lng: 88.2827 },
    elevationMeters: 2590,
    checkpointRadiusMeters: 250,
    difficulty: 'Explorer',
    baseXp: 260,
    imageUrl: '/src/assets/images/loc_tiger_hill_1796230757836.jpg',
    artworkVariant: 'tiger_hill',
    historySummary:
      'Rising to 2,590 metres, Tiger Hill is the highest summit in the immediate Darjeeling hills and is renowned worldwide for golden-hour sunrise views across Mount Kanchenjunga and, on clear mornings, Mount Everest.',
    culturalHighlight: 'Explorers gather before dawn with warm Darjeeling tea to witness the first pink alpenglow.',
    defaultRiddles: {
      Beginner:
        'Climb to 2,590 metres before sunrise to watch the first golden light ignite Mount Kanchenjunga above a silver sea of clouds.',
      Explorer:
        'Named after no jungle cat alone, this loftiest Darjeeling ridge grants rare clear-day glimpses of both Kanchenjunga and distant Everest.',
      Legendary:
        'At the apex of Senchal Wildlife Sanctuary, night surrenders to molten saffron along the five treasures of the snow.',
    },
    defaultHints: [
      'It is the highest accessible sunrise viewpoint near Ghum (2,590 m).',
      'Famous for morning views of Mount Kanchenjunga.',
      'Its name shares a big cat with the hill ridge.',
    ],
    stampCode: 'SENCHAL-2590-DAWN',
    qrSecretToken: 'DQ26-TIGER-HILL',
  },
  {
    id: 'chowrasta',
    order: 5,
    name: 'Chowrasta',
    subtitle: 'The Historic Mall Crossroads',
    coords: { lat: 27.0439, lng: 88.2665 },
    elevationMeters: 2100,
    checkpointRadiusMeters: 220,
    difficulty: 'Beginner',
    baseXp: 160,
    artworkVariant: 'chowrasta',
    historySummary:
      'Meaning "Four Roads" in Hindi and Nepali, Chowrasta (The Mall) has been Darjeeling’s pedestrian heart since the Victorian era, linking Observatory Hill, Nehru Road, and the Ridge.',
    culturalHighlight: 'Surrounded by century-old bookshops, brass statues, ponies, and evening mountain breezes.',
    defaultRiddles: {
      Beginner:
        'Four historic mountain paths meet at this flat, car-free plaza where benches face Kanchenjunga and golden bells ring nearby.',
      Explorer:
        'From Victorian promenade mornings to lively mountain folk gatherings, this four-way ridge plaza beats as the social heart of town.',
      Legendary:
        'No engine climbs my paved crossroads; poets, tea planters, and Bhanubhakta’s bronze gaze have shared these benches for generations.',
    },
    defaultHints: [
      'It is also called The Mall in central Darjeeling.',
      'The name literally translates to "four crossroads".',
      'Observatory Hill rises right beside this pedestrian square.',
    ],
    stampCode: 'MALL-4WAYS-DARJ',
    qrSecretToken: 'DQ26-CHOWRASTA',
  },
  {
    id: 'happy-valley-tea-estate',
    order: 6,
    name: 'Happy Valley Tea Estate',
    subtitle: '1854 Heritage First-Flush Gardens',
    coords: { lat: 27.0488, lng: 88.2572 },
    elevationMeters: 2100,
    checkpointRadiusMeters: 250,
    difficulty: 'Explorer',
    baseXp: 240,
    imageUrl: '/src/assets/images/loc_happy_valley_tea_1796230759665.jpg',
    artworkVariant: 'tea_estate',
    historySummary:
      'Established in 1854, Happy Valley Tea Estate is one of the oldest and highest-elevation tea gardens in Darjeeling, cultivating fragrant Camellia sinensis bushes at 2,100 metres.',
    culturalHighlight: 'Famous for delicate First Flush muscatel aroma harvested along terraced mountain slopes.',
    defaultRiddles: {
      Beginner:
        'Founded in 1854, endless emerald terraces perfume the hillside here with world-famous First Flush Darjeeling tea.',
      Explorer:
        'Just downhill from Chowrasta, hundred-year-old Camellia sinensis bushes yield champagne-hued infusions in copper withering troughs.',
      Legendary:
        'Where David Wilson planted heritage leaves in the mid-nineteenth century, mist and altitude steep the finest muscatel leaf on Earth.',
    },
    defaultHints: [
      'Established in 1854, it is one of Darjeeling’s oldest tea estates.',
      'Located along Lebong Cart Road below town.',
      'Its name sounds joyful and sits in a green valley.',
    ],
    stampCode: 'TEA-1854-FLUSH',
    qrSecretToken: 'DQ26-HAPPY-VALLEY',
  },
  {
    id: 'dhr-museum',
    order: 7,
    name: 'Darjeeling Himalayan Railway Museum',
    subtitle: 'Locomotive Archive & Baby Sivok',
    coords: { lat: 27.0082, lng: 88.2438 },
    elevationMeters: 2258,
    checkpointRadiusMeters: 200,
    difficulty: 'Explorer',
    baseXp: 210,
    artworkVariant: 'museum',
    historySummary:
      'Located inside the Ghum Station complex, the DHR Museum curates vintage railway lanterns, brass telegraph instruments, historic blueprints, and "Baby Sivok", the oldest surviving DHR locomotive.',
    culturalHighlight: 'Celebrates over 140 years of mountain engineering and narrow-gauge railway craft.',
    defaultRiddles: {
      Beginner:
        'Step beside Ghum platforms to inspect brass signal lamps, archival blueprints, and the miniature vintage engine nicknamed Baby Sivok.',
      Explorer:
        'Curating over a century of two-foot gauge ingenuity, this gallery honors Z-reverses, loop builders, and steam firemen.',
      Legendary:
        'Every ticket punch, cast-iron boiler plate, and 1889 relic of the Toy Train rests under one heritage roof at 2,258 metres.',
    },
    defaultHints: [
      'It is located right adjacent to Ghum Railway Station.',
      'You can see the historic "Baby Sivok" locomotive here.',
      'It is a museum dedicated to the Darjeeling Himalayan Railway.',
    ],
    stampCode: 'DHR-ARCHIVE-1889',
    qrSecretToken: 'DQ26-DHR-MUSEUM',
  },
  {
    id: 'peace-pagoda',
    order: 8,
    name: 'Darjeeling Peace Pagoda',
    subtitle: 'Nipponzan Myohoji Stupa',
    coords: { lat: 27.0285, lng: 88.2591 },
    elevationMeters: 2160,
    checkpointRadiusMeters: 220,
    difficulty: 'Legendary',
    baseXp: 290,
    imageUrl: '/src/assets/images/loc_peace_pagoda_1796230759429.jpg',
    artworkVariant: 'pagoda',
    historySummary:
      'Built under the guidance of Nichidatsu Fujii and inaugurated in November 1992, the Darjeeling Peace Pagoda stands on Jalapahar hill with four golden avatars of Lord Buddha.',
    culturalHighlight: 'Taiko prayer drums echo gently across the cedar forest at dawn and dusk.',
    defaultRiddles: {
      Beginner:
        'A gleaming white dome crowned with gold rises above tall deodar pines on Jalapahar, uniting people of every faith in quiet peace.',
      Explorer:
        'Inaugurated in 1992 by Nipponzan Myohoji monks, four gilded reliefs circle this lofty sanctuary while cedar winds carry rhythmic drums.',
      Legendary:
        'Nichidatsu Fujii’s vision materialized in whitewashed stone high on Jalapahar ridge, whispering harmony toward the snowy Himalayas.',
    },
    defaultHints: [
      'Situated on Jalapahar hill beside Nipponzan Myohoji temple.',
      'A white and gold Buddhist stupa inaugurated in 1992.',
      'Built to inspire world peace.',
    ],
    stampCode: 'SHANTI-1992-STUPA',
    qrSecretToken: 'DQ26-PEACE-PAGODA',
  },
  {
    id: 'rock-garden',
    order: 9,
    name: 'Rock Garden',
    subtitle: 'Chunnu Summer Falls Terraces',
    coords: { lat: 27.0298, lng: 88.2345 },
    elevationMeters: 1850,
    checkpointRadiusMeters: 260,
    difficulty: 'Legendary',
    baseXp: 320,
    artworkVariant: 'rock_garden',
    historySummary:
      'Also known as Barbotey Rock Garden, this multi-tiered hillside sanctuary carved around the cascading Chunnu Summer Falls sits 10 km down winding hairpin bends from town.',
    culturalHighlight: 'Stone bridges, mountain wildflowers, and roaring Himalayan cascades.',
    defaultRiddles: {
      Beginner:
        'Descend winding mountain bends to stone terraces and arched bridges built beside the silvery cascade of Chunnu Summer Falls.',
      Explorer:
        'Carved directly into living Himalayan granite slopes, tiered flower beds listen to cold snowmelt tumbling over stepped boulders.',
      Legendary:
        'Barbotey’s terraced amphitheater turns raw mountain stone and monsoon-fed torrent into a vertical botanical labyrinth.',
    },
    defaultHints: [
      'Known locally as Barbotey and home to Chunnu Summer Falls.',
      'Famous for terraced stone seating and cascading waterfalls.',
      'A garden sculpted directly into hillside rocks.',
    ],
    stampCode: 'BARBOTEY-FALLS-09',
    qrSecretToken: 'DQ26-ROCK-GARDEN',
  },
];

export const ACHIEVEMENT_BADGES: AchievementBadge[] = [
  {
    id: 'first-whistle',
    title: 'First Steam Whistle',
    description: 'Unlock your very first heritage checkpoint in Darjeeling.',
    requiredStamps: 1,
    xpBonus: 50,
    iconKey: 'train',
  },
  {
    id: 'mist-navigator',
    title: 'Mist Navigator',
    description: 'Collect 3 passport stamps using GPS and riddle decoding.',
    requiredStamps: 3,
    xpBonus: 120,
    iconKey: 'compass',
  },
  {
    id: 'tea-connoisseur',
    title: 'High-Altitude Botanist',
    description: 'Reach 5 unlocked heritage sites across the Darjeeling ridge.',
    requiredStamps: 5,
    xpBonus: 200,
    iconKey: 'tea',
  },
  {
    id: 'kanchenjunga-eye',
    title: 'Eye of Kanchenjunga',
    description: 'Verify 7 checkpoints including sunrise and monastery trails.',
    requiredStamps: 7,
    xpBonus: 320,
    iconKey: 'camera',
  },
  {
    id: 'himalayan-legend',
    title: 'Legendary Himalayan Explorer',
    description: 'Complete all 9 Darjeeling heritage treasure checkpoints.',
    requiredStamps: 9,
    xpBonus: 500,
    iconKey: 'crown',
  },
];

export const INITIAL_DAILY_CHALLENGES: DailyChallenge[] = [
  {
    id: 'daily-ai-riddle',
    title: 'Decode a Fresh AI Riddle',
    description: 'Generate and solve a dynamic Gemini riddle at any Darjeeling landmark.',
    xpReward: 75,
    targetType: 'riddle',
    completed: false,
  },
  {
    id: 'daily-scanner',
    title: 'Verify via AI Landmark Scanner',
    description: 'Scan or upload a photo of a checkpoint with Gemini Vision.',
    xpReward: 100,
    targetType: 'scanner',
    completed: false,
  },
  {
    id: 'daily-questbot',
    title: 'Consult QuestBot Guide',
    description: 'Ask QuestBot about local Darjeeling heritage in any supported language.',
    xpReward: 40,
    targetType: 'questbot',
    completed: false,
  },
];

export const FESTIVAL_REWARDS: RewardItem[] = [
  {
    id: 'reward-bronze',
    title: 'Digital Explorer Postcard Pack',
    tier: 'Bronze',
    requiredStamps: 2,
    description: 'Collectible Darjeeling heritage artwork bundle.',
  },
  {
    id: 'reward-silver',
    title: 'Explorer Enamel Pin Voucher',
    tier: 'Silver',
    requiredStamps: 5,
    description: 'Redeemable at the Ghum Station Heritage Pavilion.',
  },
  {
    id: 'reward-gold',
    title: 'First-Flush Tea Tasting Pass',
    tier: 'Gold',
    requiredStamps: 7,
    description: 'Guided tasting voucher at partner Darjeeling tea houses.',
  },
  {
    id: 'reward-grand',
    title: 'Himalayan Grandmaster Certificate & Trophy',
    tier: 'Grand Expedition',
    requiredStamps: 9,
    description: 'Official signed completion certificate plus explorer grandmaster recognition.',
  },
];

export const INITIAL_EVENTS: FestivalEvent[] = [
  {
    id: 'evt-ghum-opening',
    title: 'Darjeeling Heritage Grand Opening Hunt',
    venue: 'Ghum Railway Station Pavilion',
    timeWindow: '09:00 AM – 05:00 PM IST',
    active: true,
    bonusXp: 100,
  },
  {
    id: 'evt-sunrise-sprint',
    title: 'Tiger Hill Alpenglow Sprint',
    venue: 'Tiger Hill Observatory',
    timeWindow: '05:15 AM – 07:30 AM IST',
    active: true,
    bonusXp: 150,
  },
  {
    id: 'evt-heritage-walk',
    title: 'Chowrasta AI Heritage Walk',
    venue: 'Chowrasta Mall Promenade',
    timeWindow: '02:00 PM – 04:30 PM IST',
    active: true,
    bonusXp: 120,
  },
];

export const SEED_LEADERBOARD: LeaderboardEntry[] = [
  {
    uid: 'exp-ananya',
    username: 'Ananya_Sherpa',
    xp: 2340,
    level: 8,
    stampsCount: 9,
    mode: 'Expedition Challenge',
    teamName: 'Kanchenjunga Voyagers',
  },
  {
    uid: 'exp-rohan',
    username: 'Rohan_DHR',
    xp: 1890,
    level: 6,
    stampsCount: 7,
    mode: 'Team Adventure',
    teamName: 'Himalayan Trailblazers',
  },
  {
    uid: 'exp-tashi',
    username: 'Tashi_Lama',
    xp: 1540,
    level: 5,
    stampsCount: 6,
    mode: 'Solo Adventure',
  },
  {
    uid: 'exp-meera',
    username: 'Meera_TeaTrail',
    xp: 1120,
    level: 4,
    stampsCount: 4,
    mode: 'Expedition Challenge',
    teamName: 'Misty Pines',
  },
  {
    uid: 'exp-kabir',
    username: 'Kabir_Peak',
    xp: 680,
    level: 3,
    stampsCount: 3,
    mode: 'Solo Adventure',
  },
];

export const SEED_SUSPICIOUS_LOGS: SuspiciousSubmissionLog[] = [
  {
    id: 'flag-101',
    username: 'ghost_runner99',
    locationName: 'Rock Garden',
    reason: 'Teleported 14.2 km from Tiger Hill in 18 seconds',
    speedKmh: 2840,
    timestamp: '2026-12-02T07:14:00Z',
    status: 'flagged',
  },
  {
    id: 'flag-102',
    username: 'rapid_bot',
    locationName: 'Darjeeling Peace Pagoda',
    reason: 'Submitted 6 answer guesses within 2 seconds',
    speedKmh: 0,
    timestamp: '2026-12-02T08:02:00Z',
    status: 'flagged',
  },
];
