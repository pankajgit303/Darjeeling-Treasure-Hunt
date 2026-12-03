import {
  AchievementBadge,
  DailyChallenge,
  DestinationLocation,
  FestivalEvent,
  LeaderboardEntry,
  RewardItem,
  SuspiciousSubmissionLog,
} from '../types/quest';

export const DARJEELING_CENTER = { lat: 27.032, lng: 88.258 };

export const LEGACY_DEFAULT_COORDS_BY_ID: Record<string, { lat: number; lng: number }> = {
  'ghum-railway-station': { lat: 27.0079, lng: 88.2435 },
  'batasia-loop': { lat: 27.0168, lng: 88.2454 },
  chowrasta: { lat: 27.0439, lng: 88.2665 },
  'happy-valley-tea-estate': { lat: 27.0488, lng: 88.2572 },
  'peace-pagoda': { lat: 27.0285, lng: 88.2591 },
  'padmaja-naidu-zoo': { lat: 27.0586, lng: 88.2544 },
  'lloyd-botanical-garden': { lat: 27.0411, lng: 88.2602 },
  'ghum-monastery': { lat: 27.0061, lng: 88.2409 },
  'tiger-hill': { lat: 26.9949, lng: 88.2827 },
  'dhr-museum': { lat: 27.0082, lng: 88.2438 },
  'observatory-hill': { lat: 27.0462, lng: 88.2669 },
  'rock-garden': { lat: 27.0298, lng: 88.2345 },
  'himalayan-mountaineering-institute': { lat: 27.0593, lng: 88.2549 },
  'dali-monastery': { lat: 27.0243, lng: 88.2546 },
  'darjeeling-ropeway': { lat: 27.0566, lng: 88.2512 },
  'bengal-natural-history-museum': { lat: 27.0584, lng: 88.2538 },
  'bhutia-busty-monastery': { lat: 27.0528, lng: 88.2683 },
  'nightingale-park': { lat: 27.0457, lng: 88.2636 },
  'st-andrews-church': { lat: 27.0445, lng: 88.2654 },
  'lebong-race-course': { lat: 27.0645, lng: 88.2738 },
};

export const DARJEELING_LOCATIONS: DestinationLocation[] = [
  {
    id: 'ghum-railway-station',
    order: 1,
    name: 'Ghum Railway Station',
    subtitle: 'UNESCO Heritage Summit Stop',
    coords: { lat: 27.0084, lng: 88.2536 },
    elevationMeters: 2258,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 150,
    artworkVariant: 'station',
    historySummary:
      'Opened in 1881 along the Darjeeling Himalayan Railway, Ghum is the highest railway station in India at 2,258 metres and a UNESCO World Heritage landmark.',
    culturalHighlight: 'Home to the iconic blue steam locomotives and the starting hub of the Himalayan rail trail.',
    defaultRiddles: {
      Easy:
        'At 2,258 metres I greet the morning clouds, where India’s highest narrow-gauge iron rails rest beside a tiny blue steam whistle.',
      Hard:
        'Born in 1881 where two-foot rails touch their tallest Indian crest, travelers step onto timber platforms shrouded in pine mist.',
      Extreme:
        'Seven thousand four hundred feet above the Bengal plains, the iron horse catches its breath at the summit before descending toward Kurseong.',
    },
    defaultHints: [
      'Located along Hill Cart Road on the southern ridge at 2,258 metres.',
      'Holds the record as the highest railway station in India.',
      'A UNESCO narrow-gauge heritage train stops at this lofty summit platform.',
    ],
    stampCode: 'CLD-01-2258M',
    qrSecretToken: 'CLD26-GHUM-STATION',
  },
  {
    id: 'batasia-loop',
    order: 2,
    name: 'Batasia Loop',
    subtitle: 'Spiral Engineering & War Memorial',
    coords: { lat: 27.0167, lng: 88.2471 },
    elevationMeters: 2134,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 180,
    imageUrl: '/src/assets/images/loc_batasia_loop_1796230757282.jpg',
    artworkVariant: 'batasia',
    historySummary:
      'Commissioned in 1919, Batasia Loop solves a steep 140-foot elevation drop using a graceful spiral railway loop encircling a manicured hilltop garden and the Gorkha War Memorial.',
    culturalHighlight: 'Named "Batasia" meaning windy space, offering a sweeping 360-degree panorama of Kanchenjunga.',
    defaultRiddles: {
      Easy:
        "I spin around the mountains high, where iron tracks embrace the sky. A soldier's memory stands with pride. Find the place where trains gently glide.",
      Hard:
        'Engineers of 1919 coiled steel into a flower-ringed circle to tame a 140-foot Himalayan drop around a stone tribute to brave Gorkha soldiers.',
      Extreme:
        'In the windy clearing between summit and town, a narrow-gauge serpent swallows its own tail beneath the gaze of the third highest peak on Earth.',
    },
    defaultHints: [
      'Look for the famous 360-degree spiral railway track below the summit.',
      'At the center of the manicured circle stands the Gorkha War Memorial.',
      'Its Nepali-rooted name means a windy mountain clearing.',
    ],
    stampCode: 'CLD-02-360LOOP',
    qrSecretToken: 'CLD26-BATASIA-LOOP',
  },
  {
    id: 'chowrasta',
    order: 3,
    name: 'Chowrasta',
    subtitle: 'The Historic Mall Crossroads',
    coords: { lat: 27.0447, lng: 88.2677 },
    elevationMeters: 2100,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 160,
    artworkVariant: 'chowrasta',
    historySummary:
      'Meaning "Four Roads" in Hindi and Nepali, Chowrasta (The Mall) has been Darjeeling’s pedestrian heart since the Victorian era, linking Observatory Hill, Nehru Road, and the Ridge.',
    culturalHighlight: 'Surrounded by century-old bookshops, brass statues, ponies, and evening mountain breezes.',
    defaultRiddles: {
      Easy:
        'Four historic mountain paths meet at this flat, car-free plaza where benches face snowy peaks and golden temple bells ring nearby.',
      Hard:
        'From Victorian promenade mornings to lively mountain folk gatherings, this four-way ridge plaza beats as the social heart of town.',
      Extreme:
        'No engine climbs my paved crossroads; poets, tea planters, and Bhanubhakta’s bronze gaze have shared these benches for generations.',
    },
    defaultHints: [
      'Known widely as The Mall in the heart of town.',
      'The name translates directly to "four crossroads".',
      'Four ridge roads converge at this open pedestrian promenade.',
    ],
    stampCode: 'CLD-03-4WAYS',
    qrSecretToken: 'CLD26-CHOWRASTA',
  },
  {
    id: 'happy-valley-tea-estate',
    order: 4,
    name: 'Happy Valley Tea Estate',
    subtitle: '1854 Heritage First-Flush Gardens',
    coords: { lat: 27.0511, lng: 88.2585 },
    elevationMeters: 2100,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 200,
    imageUrl: '/src/assets/images/loc_happy_valley_tea_1796230759665.jpg',
    artworkVariant: 'tea_estate',
    historySummary:
      'Established in 1854, Happy Valley Tea Estate is one of the oldest and highest-elevation tea gardens in Darjeeling, cultivating fragrant Camellia sinensis bushes at 2,100 metres.',
    culturalHighlight: 'Famous for delicate First Flush muscatel aroma harvested along terraced mountain slopes.',
    defaultRiddles: {
      Easy:
        'Founded in 1854, endless emerald terraces perfume the hillside here with world-famous First Flush Darjeeling tea.',
      Hard:
        'Just downhill from central town, hundred-year-old Camellia sinensis bushes yield champagne-hued infusions in copper withering troughs.',
      Extreme:
        'Where David Wilson planted heritage leaves in the mid-nineteenth century, mist and altitude steep the finest muscatel leaf on Earth.',
    },
    defaultHints: [
      'Established in 1854 along Lebong Cart Road below town.',
      'One of Darjeeling’s oldest historic tea plantations and factories.',
      'Its English name pairs gladness with a mountain hollow.',
    ],
    stampCode: 'CLD-04-TEA1854',
    qrSecretToken: 'CLD26-HAPPY-VALLEY',
  },
  {
    id: 'peace-pagoda',
    order: 5,
    name: 'Darjeeling Peace Pagoda',
    subtitle: 'Nipponzan Myohoji Stupa',
    coords: { lat: 27.0276, lng: 88.2590 },
    elevationMeters: 2160,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 190,
    imageUrl: '/src/assets/images/loc_peace_pagoda_1796230759429.jpg',
    artworkVariant: 'pagoda',
    historySummary:
      'Built under the guidance of Nichidatsu Fujii and inaugurated in November 1992, the Darjeeling Peace Pagoda stands on Jalapahar hill with four golden avatars of Lord Buddha.',
    culturalHighlight: 'Taiko prayer drums echo gently across the cedar forest at dawn and dusk.',
    defaultRiddles: {
      Easy:
        'A gleaming white dome crowned with gold rises above tall deodar pines on Jalapahar, uniting people of every faith in quiet harmony.',
      Hard:
        'Inaugurated in 1992 by Nipponzan Myohoji monks, four gilded reliefs circle this lofty sanctuary while cedar winds carry rhythmic drums.',
      Extreme:
        'Nichidatsu Fujii’s vision materialized in whitewashed stone high on Jalapahar ridge, whispering serenity toward the snowy Himalayas.',
    },
    defaultHints: [
      'Situated on Jalapahar hill beside Nipponzan Myohoji temple.',
      'A gleaming white-and-gold Buddhist stupa inaugurated in 1992.',
      'Built as a shrine symbolizing global harmony and non-violence.',
    ],
    stampCode: 'CLD-05-STUPA92',
    qrSecretToken: 'CLD26-PEACE-PAGODA',
  },
  {
    id: 'padmaja-naidu-zoo',
    order: 6,
    name: 'Padmaja Naidu Himalayan Zoological Park',
    subtitle: 'Alpine Red Panda Sanctuary',
    coords: { lat: 27.0569, lng: 88.2547 },
    elevationMeters: 2150,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 200,
    artworkVariant: 'tea_estate',
    historySummary:
      'Founded in 1958 on Jawahar Parbat, this high-altitude conservation park specializes in breeding endangered alpine wildlife including the snow leopard, red panda, and Himalayan wolf.',
    culturalHighlight: 'Honored internationally for successful captive conservation of rare Eastern Himalayan species.',
    defaultRiddles: {
      Easy:
        'On Birch Hill forested slopes, spotted snow leopards and flame-furred red pandas roam India’s highest wildlife conservation sanctuary.',
      Hard:
        'Established in 1958 beside mountain oaks, this alpine refuge safeguards Tibetan wolves and snow pheasants at 2,150 metres.',
      Extreme:
        'Named after Bengal’s first female governor after Independence, glass-free enclosures mirror craggy Himalayan timberlines for vanishing highland fauna.',
    },
    defaultHints: [
      'Located on Jawahar Parbat (Birch Hill) sharing a campus with mountaineering archives.',
      'Renowned worldwide for red panda and snow leopard conservation.',
      'Named after a former Governor of West Bengal, it is Darjeeling’s famous alpine zoo.',
    ],
    stampCode: 'CLD-06-PANDA58',
    qrSecretToken: 'CLD26-HIMALAYAN-ZOO',
  },
  {
    id: 'lloyd-botanical-garden',
    order: 7,
    name: "Lloyd's Botanical Garden",
    subtitle: '1878 Alpine Conservatory & Orchids',
    coords: { lat: 27.0444, lng: 88.2626 },
    elevationMeters: 2070,
    checkpointRadiusMeters: 100,
    difficulty: 'Easy',
    baseXp: 180,
    artworkVariant: 'rock_garden',
    historySummary:
      'Donated in 1878 by merchant William Lloyd just below Chowrasta, this 40-acre terraced sanctuary nurtures over 1,800 Sikkim-Himalayan plant species, weeping cypresses, and glowing glasshouses.',
    culturalHighlight: 'Home to an antique Victorian conservatory bursting with rare Himalayan orchids and living fossils.',
    defaultRiddles: {
      Easy:
        'Glass greenhouses below the central market shelter rare Himalayan orchids, ancient magnolias, and towering cedars planted in 1878.',
      Hard:
        'Forty terraced acres gifted by a 19th-century Calcutta banker preserve Sikkim flora, cacti, and prehistoric maidenhair trees.',
      Extreme:
        'Descend past Eden Hospital slopes to an 1878 botanical sanctuary where crimson rhododendrons frame iron-ribbed Victorian conservatories.',
    },
    defaultHints: [
      'Forty-acre hillside plant sanctuary established in 1878 just below the market.',
      'Features Victorian glasshouses packed with Himalayan orchids and rock flora.',
      'Named after William Lloyd, the philanthropist who donated the land.',
    ],
    stampCode: 'CLD-07-ORCHID78',
    qrSecretToken: 'CLD26-LLOYD-GARDEN',
  },
  {
    id: 'ghum-monastery',
    order: 8,
    name: 'Ghum Monastery',
    subtitle: 'Yiga Choeling Gelugpa Sanctuary',
    coords: { lat: 27.0118, lng: 88.2503 },
    elevationMeters: 2250,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 230,
    imageUrl: '/src/assets/images/loc_ghum_monastery_1796230758508.jpg',
    artworkVariant: 'monastery',
    historySummary:
      'Founded in 1850 by Lama Sherab Gyatso, Yiga Choeling is the oldest Tibetan Buddhist monastery in the Darjeeling region, famous for its 15-foot Maitreya Buddha statue.',
    culturalHighlight: 'Preserves rare Kangyur manuscripts and vibrant fluttering prayer flags along the ridge.',
    defaultRiddles: {
      Easy:
        'Crimson walls and golden roofs echo with spinning prayer wheels; inside sits a fifteen-foot Future Buddha founded in 1850.',
      Hard:
        'Lama Sherab Gyatso established Yiga Choeling in the mid-nineteenth century to guard sacred Tibetan Kangyur texts above the clouds.',
      Extreme:
        'Where the Yellow Hat Gelugpa monks chant beneath five-colored wind-horse flags, the Coming One watches silently in gilded stillness.',
    },
    defaultHints: [
      'Officially titled Yiga Choeling, near the southern railway crest.',
      'Built in 1850, it houses a 15-foot seated Maitreya Buddha.',
      'Recognized as the oldest Tibetan Buddhist monastery in the Darjeeling hills.',
    ],
    stampCode: 'CLD-08-YIGA1850',
    qrSecretToken: 'CLD26-GHUM-MONASTERY',
  },
  {
    id: 'tiger-hill',
    order: 9,
    name: 'Tiger Hill',
    subtitle: 'Kanchenjunga Dawn Summit',
    coords: { lat: 26.9949, lng: 88.2853 },
    elevationMeters: 2590,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 260,
    imageUrl: '/src/assets/images/loc_tiger_hill_1796230757836.jpg',
    artworkVariant: 'tiger_hill',
    historySummary:
      'Rising to 2,590 metres, Tiger Hill is the highest summit in the immediate Darjeeling hills and is renowned worldwide for golden-hour sunrise views across Mount Kanchenjunga and Mount Everest.',
    culturalHighlight: 'Explorers gather before dawn with warm Darjeeling tea to witness the first pink alpenglow.',
    defaultRiddles: {
      Easy:
        'Climb to 2,590 metres before sunrise to watch the first golden light ignite snowy Himalayan giants above a silver sea of clouds.',
      Hard:
        'Named after no jungle cat alone, this loftiest Senchal ridge grants rare clear-day glimpses of both Kanchenjunga and distant Everest.',
      Extreme:
        'At the apex of Senchal Wildlife Sanctuary, night surrenders to molten saffron along the five treasures of the snow.',
    },
    defaultHints: [
      'Highest accessible sunrise viewpoint above Senchal ridge (2,590 m).',
      'Famous worldwide for pre-dawn views of Mount Kanchenjunga.',
      'Its name pairs a striped big cat with a lofty summit.',
    ],
    stampCode: 'CLD-09-DAWN2590',
    qrSecretToken: 'CLD26-TIGER-HILL',
  },
  {
    id: 'dhr-museum',
    order: 10,
    name: 'Darjeeling Himalayan Railway Museum',
    subtitle: 'Locomotive Archive & Baby Sivok',
    coords: { lat: 27.0083, lng: 88.2539 },
    elevationMeters: 2258,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 220,
    artworkVariant: 'museum',
    historySummary:
      'Located inside the Ghum Station complex, the Railway Museum curates vintage lanterns, brass telegraph instruments, historic blueprints, and "Baby Sivok", the oldest surviving narrow-gauge locomotive.',
    culturalHighlight: 'Celebrates over 140 years of mountain engineering and narrow-gauge railway craft.',
    defaultRiddles: {
      Easy:
        'Step beside the highest platform to inspect brass signal lamps, archival blueprints, and the miniature vintage engine nicknamed Baby Sivok.',
      Hard:
        'Curating over a century of two-foot gauge ingenuity, this gallery honors Z-reverses, loop builders, and steam firemen.',
      Extreme:
        'Every ticket punch, cast-iron boiler plate, and 1889 relic of the mountain rail rests under one heritage roof at 2,258 metres.',
    },
    defaultHints: [
      'Located directly beside the summit railway station complex at 2,258 m.',
      'Exhibits the historic 1889 "Baby Sivok" locomotive.',
      'An official archive museum celebrating the mountain Toy Train.',
    ],
    stampCode: 'CLD-10-SIVOK1889',
    qrSecretToken: 'CLD26-DHR-MUSEUM',
  },
  {
    id: 'observatory-hill',
    order: 11,
    name: 'Observatory Hill & Mahakal Temple',
    subtitle: 'Sacred Ridge of Dorje-Ling',
    coords: { lat: 27.0475, lng: 88.2679 },
    elevationMeters: 2148,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 240,
    artworkVariant: 'monastery',
    historySummary:
      'Standing at 2,148 metres above Chowrasta, Observatory Hill once housed the Dorje-ling Buddhist monastery from which Darjeeling takes its name, and today hosts the sacred Mahakal Shrine shared by Hindu and Buddhist pilgrims.',
    culturalHighlight: 'Hundreds of brass bells and prayer flags drape its pine-shaded summit beside snowy vistas.',
    defaultRiddles: {
      Easy:
        'Climb wooded steps just north of the Mall where Hindu bells and Tibetan prayer flags chime together atop the sacred hill that named this town.',
      Hard:
        'Before a Gorkha conflict shifted monastic stones downward in 1815, Dorje-ling stood proud atop this wind-swept hilltop shrine.',
      Extreme:
        'Inside a misted crest shrine above the four crossroads, Shiva and Shakyamuni share incense beneath ancient cypresses.',
    },
    defaultHints: [
      'Located on the wooded knoll rising immediately north of Chowrasta.',
      'Shared sacred site featuring the Mahakal shrine alongside Buddhist prayer flags.',
      'Historically hosted the Dorje-ling monastery that inspired the town name.',
    ],
    stampCode: 'CLD-11-DORJE2148',
    qrSecretToken: 'CLD26-OBSERVATORY-HILL',
  },
  {
    id: 'rock-garden',
    order: 12,
    name: 'Rock Garden',
    subtitle: 'Chunnu Summer Falls Terraces',
    coords: { lat: 27.0251, lng: 88.2380 },
    elevationMeters: 1850,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 250,
    artworkVariant: 'rock_garden',
    historySummary:
      'Also known as Barbotey Rock Garden, this multi-tiered hillside sanctuary carved around the cascading Chunnu Summer Falls sits 10 km down winding hairpin bends from town.',
    culturalHighlight: 'Stone bridges, mountain wildflowers, and roaring Himalayan cascades.',
    defaultRiddles: {
      Easy:
        'Descend winding mountain bends to stone terraces and arched bridges built beside the silvery cascade of Chunnu Summer Falls.',
      Hard:
        'Carved directly into living Himalayan granite slopes, tiered flower beds listen to cold snowmelt tumbling over stepped boulders.',
      Extreme:
        'Barbotey’s terraced amphitheater turns raw mountain stone and monsoon-fed torrent into a vertical botanical labyrinth.',
    },
    defaultHints: [
      'Known locally as Barbotey and fed by Chunnu Summer Falls.',
      'Famous for zig-zagging terraced stone seating cut into the mountainside.',
      'A multi-level picnic garden sculpted around natural hillside boulders and waterfalls.',
    ],
    stampCode: 'CLD-12-CHUNNU1850',
    qrSecretToken: 'CLD26-ROCK-GARDEN',
  },
  {
    id: 'himalayan-mountaineering-institute',
    order: 13,
    name: 'Himalayan Mountaineering Institute',
    subtitle: '1954 Everest Pioneers Museum',
    coords: { lat: 27.0588, lng: 88.2533 },
    elevationMeters: 2170,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 260,
    artworkVariant: 'museum',
    historySummary:
      'Founded in November 1954 with Tenzing Norgay as its first Director of Field Training after the historic 1953 Everest ascent, HMI preserves mountaineering boots, ice axes, and a bronze statue of Tenzing.',
    culturalHighlight: 'Houses one of Asia’s richest collections of 1953 Everest expedition gear and peak relief models.',
    defaultRiddles: {
      Easy:
        'Honoring Tenzing Norgay’s 1953 triumph on Everest, vintage crampons, rope coils, and summit flags fill this Birch Hill academy.',
      Hard:
        'Established in 1954 at the urging of Prime Minister Nehru, this training bastion faces the white ridges where ice-craft is taught.',
      Extreme:
        'Beside the Birch Hill memorial of the Sherpa pioneer, compasses and 1924 Mallory relics guard the cradle of Indian alpinism.',
    },
    defaultHints: [
      'Situated on Birch Hill right alongside the zoological park.',
      'Co-founded in 1954 following Tenzing Norgay’s first ascent of Mount Everest.',
      'Features a legendary mountaineering museum, climbing wall, and Tenzing Memorial.',
    ],
    stampCode: 'CLD-13-HMI1954',
    qrSecretToken: 'CLD26-HMI-EVEREST',
  },
  {
    id: 'dali-monastery',
    order: 14,
    name: 'Dali Monastery',
    subtitle: 'Druk Sangag Choling Gompa',
    coords: { lat: 27.0237, lng: 88.2547 },
    elevationMeters: 2140,
    checkpointRadiusMeters: 100,
    difficulty: 'Hard',
    baseXp: 240,
    artworkVariant: 'monastery',
    historySummary:
      'Founded in 1971 by Kyabje Thuksey Rinpoche along Hill Cart Road between Ghum and Darjeeling, Druk Sangag Choling (Dali Monastery) serves as a vibrant center of the Drukpa Kagyu lineage housing 200+ monks.',
    culturalHighlight: 'Renowned for vibrant ceiling mandalas, golden stupas, and masked Cham dances.',
    defaultRiddles: {
      Easy:
        'Perched steeply beside Hill Cart Road midway down from the summit loop, towering crimson walls hold Drukpa Kagyu murals and smiling monks.',
      Hard:
        'Founded in 1971 by Kyabje Thuksey Rinpoche, two hundred red-robed scholars gather in its vast assembly hall facing the valley.',
      Extreme:
        'Named Druk Sangag Choling—sanctuary of Secret Mantra—this terraced gompa bridges the spiritual corridor between town and summit.',
    },
    defaultHints: [
      'Sits visibly along Hill Cart Road about 5 km south of central town.',
      'Principal seat of the Drukpa Kagyu Buddhist order in Darjeeling, built in 1971.',
      'Commonly known by the name of the neighborhood just north of Batasia.',
    ],
    stampCode: 'CLD-14-DRUK1971',
    qrSecretToken: 'CLD26-DALI-MONASTERY',
  },
  {
    id: 'darjeeling-ropeway',
    order: 15,
    name: 'Darjeeling Rangeet Valley Ropeway',
    subtitle: 'India’s First Cable Car Crossing',
    coords: { lat: 27.0613, lng: 88.2539 },
    elevationMeters: 2120,
    checkpointRadiusMeters: 100,
    difficulty: 'Extreme',
    baseXp: 300,
    artworkVariant: 'batasia',
    historySummary:
      'Opened in 1968 at North Point (Singamari), the Rangeet Valley Passenger Cable Car was India’s first ropeway, originally connecting Darjeeling hills with emerald tea estates down toward Tukvar.',
    culturalHighlight: 'Glides silently over terraced tea valleys, gushing mountain streams, and pine canyons.',
    defaultRiddles: {
      Easy:
        'From Singamari’s North Point ridge, colorful cabins glide high on steel cables above emerald tea gardens toward the valley floor.',
      Hard:
        'Inaugurated in 1968 as India’s pioneering passenger aerial tramway, passengers suspend 7,000 feet high over Rangeet waters.',
      Extreme:
        'Leaving Tukvar tea pickers far below steel pylons, North Point’s aerial lifeline was the subcontinent’s very first mountain cableway.',
    },
    defaultHints: [
      'Terminal located at North Point (Singamari), ~3 km north of town center.',
      'Inaugurated in 1968 as India’s oldest passenger aerial cable car.',
      'Look up toward colorful cabins floating over the Rangeet Valley tea slopes.',
    ],
    stampCode: 'CLD-15-CABLE68',
    qrSecretToken: 'CLD26-RANGEET-ROPEWAY',
  },
  {
    id: 'bengal-natural-history-museum',
    order: 16,
    name: 'Bengal Natural History Museum',
    subtitle: '1903 Himalayan Fauna Archive',
    coords: { lat: 27.0577, lng: 88.2525 },
    elevationMeters: 2150,
    checkpointRadiusMeters: 100,
    difficulty: 'Extreme',
    baseXp: 280,
    artworkVariant: 'museum',
    historySummary:
      'Founded in 1903 as a small curio hall and relocated inside the Padmaja Naidu campus, this historic museum exhibits over 4,300 specimens of Himalayan birds, reptiles, butterflies, and rare mammals.',
    culturalHighlight: 'A Victorian-era scientific cabinet preserving over a century of Eastern Himalayan biodiversity.',
    defaultRiddles: {
      Easy:
        'Glass cabinets inside the Birch Hill wildlife campus guard four thousand preserved Himalayan birds, iridescent beetles, and flying squirrels since 1903.',
      Hard:
        'Born from the enthusiasm of early Darjeeling naturalists in 1903, this archive catalogs every feathered wing from foothill Terai to icy passes.',
      Extreme:
        'Before wildlife parks existed here, Edwardian ornithologists amassed 4,300 taxidermy wonders into Bengal’s premier natural archive.',
    },
    defaultHints: [
      'Housed inside the Birch Hill zoological campus near Jawahar Parbat.',
      'Originating in 1903, it showcases over 4,300 Himalayan birds, insects, and mammals.',
      'The oldest wildlife and taxidermy archive museum in Bengal’s hills.',
    ],
    stampCode: 'CLD-16-FAUNA1903',
    qrSecretToken: 'CLD26-BNHM-MUSEUM',
  },
  {
    id: 'bhutia-busty-monastery',
    order: 17,
    name: 'Bhutia Busty Monastery',
    subtitle: 'Karmaa Dorjee Chyoling Temple',
    coords: { lat: 27.0503, lng: 88.2700 },
    elevationMeters: 1990,
    checkpointRadiusMeters: 100,
    difficulty: 'Extreme',
    baseXp: 290,
    artworkVariant: 'monastery',
    historySummary:
      'Originally built on Observatory Hill in 1765 as a branch of Sikkim’s Phodong Monastery and moved downslope in 1879, Bhutia Busty Monastery holds the ancient Tibetan Book of the Dead manuscripts.',
    culturalHighlight: 'Framed directly below the Raj Bhavan gardens with unobstructed backdrops of Kanchenjunga.',
    defaultRiddles: {
      Easy:
        'Descend east below the Governor’s estate to a tranquil red-and-gold Sikkimese-style temple facing Kanchenjunga’s white throne.',
      Hard:
        'Carrying the ancient stones of Dorje-ling downslope in 1879, this Karma Kagyu shrine treasures manuscripts of Bardo Thodol.',
      Extreme:
        'Older in lineage than Ghum itself—rooted in 1765 hilltop ruins—its tiered pagoda roof rebuilt after 1934 tremors watches the northern flank.',
    },
    defaultHints: [
      'Located along CR Das Road downhill to the northeast of Observatory Hill.',
      'Originally the hilltop Dorje-ling branch of Sikkim’s Phodong Monastery before moving in 1879.',
      'Officially Karmaa Dorjee Chyoling Gompa, set in an old settlement below Raj Bhavan.',
    ],
    stampCode: 'CLD-17-CHYOLING',
    qrSecretToken: 'CLD26-BHUTIA-BUSTY',
  },
  {
    id: 'nightingale-park',
    order: 18,
    name: 'Nightingale Park',
    subtitle: 'Shrubbery Hill Musical Amphitheater',
    coords: { lat: 27.0537, lng: 88.2598 },
    elevationMeters: 2110,
    checkpointRadiusMeters: 100,
    difficulty: 'Extreme',
    baseXp: 270,
    artworkVariant: 'chowrasta',
    historySummary:
      'Originally Sir Thomas Tartan’s private Victorian lawn called The Shrubbery, this hilltop green features a stone amphitheater, giant Shiva statue over musical fountains, and sweeping snowy views.',
    culturalHighlight: 'A serene stone courtyard tucked quietly behind the Raj Bhavan hillside away from busy streets.',
    defaultRiddles: {
      Easy:
        'Follow Richmond Hill past quiet cottages to a cobblestone amphitheater where a towering Shiva watches mist swirl around musical fountains.',
      Hard:
        'Once Sir Thomas Tartan’s private Shrubbery estate in colonial days, this terraced hilltop garden reopened to celebrate songbird echoes.',
      Extreme:
        'West of Observatory Hill lies a pine-edged lawn whose modern songbird name honors a melody rather than the British shrubbery of old.',
    },
    defaultHints: [
      'Walk just 10 minutes west of Chowrasta down Richmond Hill toward The Shrubbery.',
      'Formerly Sir Thomas Tartan’s private courtyard lawn, now hosting a stone amphitheater.',
      'Named after a nocturnal singing bird and known locally as The Shrubbery.',
    ],
    stampCode: 'CLD-18-SHRUBBERY',
    qrSecretToken: 'CLD26-NIGHTINGALE-PARK',
  },
  {
    id: 'st-andrews-church',
    order: 19,
    name: "St. Andrew's Church",
    subtitle: '1843 Colonial Stone Kirk',
    coords: { lat: 27.0480, lng: 88.2670 },
    elevationMeters: 2130,
    checkpointRadiusMeters: 100,
    difficulty: 'Extreme',
    baseXp: 280,
    artworkVariant: 'station',
    historySummary:
      'Foundation stone laid in 1843 and rebuilt in 1873 above the Mall, St. Andrew’s Church showcases stained-glass lancets, marble plaques commemorating early Himalayan pioneers, and Scottish Kirk heritage.',
    culturalHighlight: 'Stands right beside the approach path between Chowrasta and Observatory Hill.',
    defaultRiddles: {
      Easy:
        'Slate roofs, stone buttresses, and stained-glass windows overlook the Mall promenade, commemorating early highland pioneers since 1843.',
      Hard:
        'Built first in 1843 for Scottish soldiers and tea planters and rebuilt thirty years later, its marble tablets read like a Victorian chronicle.',
      Extreme:
        'On the first ascent rising off the Mall toward Mahakal slopes, the patron saint of Scotland crowns a quiet Gothic parish.',
    },
    defaultHints: [
      'Stands prominently right above the north side of Chowrasta Mall.',
      'Built in 1843 and rebuilt in 1873 with stone buttresses and stained glass.',
      'Named after the patron saint of Scotland.',
    ],
    stampCode: 'CLD-19-KIRK1843',
    qrSecretToken: 'CLD26-ST-ANDREWS',
  },
  {
    id: 'lebong-race-course',
    order: 20,
    name: 'Lebong Race Course',
    subtitle: 'World’s Highest Vintage Derby Oval',
    coords: { lat: 27.0516, lng: 88.2778 },
    elevationMeters: 1820,
    checkpointRadiusMeters: 100,
    difficulty: 'Extreme',
    baseXp: 320,
    artworkVariant: 'tiger_hill',
    historySummary:
      'Laid out in 1885 just 8 km down the northern spur, Lebong Race Course was famed as one of the smallest and highest vintage horse-racing ovals in the world, measuring roughly 480 yards around.',
    culturalHighlight: 'Cradled on an open mountain saddle surrounded by tea slopes and northern valleys.',
    defaultRiddles: {
      Easy:
        'Eight kilometres north down wooded spurs sits a remarkably tiny 480-yard grassy oval where vintage Tibetan ponies once raced above tea valleys.',
      Hard:
        'Carved in 1885 across a flat northern spur at 1,820 metres, British officers turned this miniature plateau into the highest derby ground.',
      Extreme:
        'Beyond Bhutia Busty along the northern cantonment spur, only four hundred eighty yards of turf circled the world’s loftiest pony track.',
    },
    defaultHints: [
      'Located 8 km north of central Darjeeling down Cart Road on the northern spur.',
      'Opened in 1885 as one of the world’s highest and smallest turf racing ovals.',
      'Named after the leafy northern ridge settlement below Ging and Happy Valley slopes.',
    ],
    stampCode: 'CLD-20-DERBY1885',
    qrSecretToken: 'CLD26-LEBONG-OVAL',
  },
];

export const ACHIEVEMENT_BADGES: AchievementBadge[] = [
  {
    id: 'badge-1-first-step',
    title: 'First Step',
    description: 'Verify and complete 1 Darjeeling mystery destination.',
    requiredStamps: 1,
    xpBonus: 50,
    iconKey: 'train',
  },
  {
    id: 'badge-2-explorer',
    title: 'Explorer',
    description: 'Verify and complete 3 Darjeeling mystery destinations.',
    requiredStamps: 3,
    xpBonus: 120,
    iconKey: 'compass',
  },
  {
    id: 'badge-3-adventure-seeker',
    title: 'Adventure Seeker',
    description: 'Verify and complete 7 Darjeeling mystery destinations.',
    requiredStamps: 7,
    xpBonus: 220,
    iconKey: 'tea',
  },
  {
    id: 'badge-4-master-explorer',
    title: 'Master Explorer',
    description: 'Verify and complete 11 Darjeeling mystery destinations.',
    requiredStamps: 11,
    xpBonus: 340,
    iconKey: 'camera',
  },
  {
    id: 'badge-5-legendary-explorer',
    title: 'Legendary Explorer',
    description: 'Verify and complete 15 Darjeeling mystery destinations.',
    requiredStamps: 15,
    xpBonus: 480,
    iconKey: 'mountain',
  },
  {
    id: 'badge-6-ultimate-champion',
    title: 'Ultimate Cloudspire Champion',
    description: 'FINAL BADGE · Complete all 20 mysteries to unlock your personalised Completion Certificate.',
    requiredStamps: 20,
    xpBonus: 750,
    iconKey: 'crown',
  },
];

export const INITIAL_DAILY_CHALLENGES: DailyChallenge[] = [
  {
    id: 'daily-ai-riddle',
    title: 'Decode a Fresh AI Mystery',
    description: 'Generate and solve a dynamic Gemini mystery clue at any Darjeeling landmark.',
    xpReward: 75,
    targetType: 'riddle',
    completed: false,
  },
  {
    id: 'daily-scanner',
    title: 'Verify Destination Within 100m',
    description: 'Arrive within 100 metres of an unlocked landmark and verify via Gemini photo scan.',
    xpReward: 100,
    targetType: 'scanner',
    completed: false,
  },
  {
    id: 'daily-questbot',
    title: 'Consult Cloudspire AI Guide',
    description: 'Ask the Cloudspire AI Bot about local heritage in any supported language.',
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
    requiredStamps: 3,
    description: 'Unlocked at Badge 2 (Explorer) · Collectible Darjeeling ridge artwork bundle.',
  },
  {
    id: 'reward-silver',
    title: 'Cloudspire Pin Voucher',
    tier: 'Silver',
    requiredStamps: 7,
    description: 'Unlocked at Badge 3 (Adventure Seeker) · Cloudspire collector recognition.',
  },
  {
    id: 'reward-gold',
    title: 'First-Flush Tea Tasting Pass',
    tier: 'Gold',
    requiredStamps: 15,
    description: 'Unlocked at Badge 5 (Legendary Explorer) · Guided tasting voucher recognition.',
  },
  {
    id: 'reward-grand',
    title: 'Ultimate Cloudspire Champion Certificate',
    tier: 'Grand Expedition',
    requiredStamps: 20,
    description: 'Unlocked at Badge 6 (20/20) · Personalised downloadable & shareable Completion Certificate.',
  },
];

export const INITIAL_EVENTS: FestivalEvent[] = [
  {
    id: 'evt-ghum-opening',
    title: 'Cloudspire Summit Opening Expedition',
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
    title: 'Chowrasta Ridge Heritage Walk',
    venue: 'Chowrasta Mall Promenade',
    timeWindow: '02:00 PM – 04:30 PM IST',
    active: true,
    bonusXp: 120,
  },
];

export const SEED_LEADERBOARD: LeaderboardEntry[] = [];

export const SEED_SUSPICIOUS_LOGS: SuspiciousSubmissionLog[] = [];
