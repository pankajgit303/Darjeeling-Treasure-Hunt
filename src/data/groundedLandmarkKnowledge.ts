/**
 * Grounded landmark knowledge base.
 *
 * Every riddle shown by the "New AI Riddle" grounded flow is built only from the
 * facts in this structured file, so riddles never invent history. Facts are
 * cross-checked against public heritage sources (DHR / UNESCO listing, HMI,
 * Nipponzan-Myohoji) and each checkpoint is a public pedestrian viewpoint.
 */

export interface GroundedLandmarkEntry {
  locationId: string;
  name: string;
  verifiedFacts: string[];
  riddles: string[];
  safeZoneNote: string;
  sources: string[];
}

export const GROUNDED_LANDMARK_KNOWLEDGE: Record<string, GroundedLandmarkEntry> = {
  'batasia-loop': {
    locationId: 'batasia-loop',
    name: 'Batasia Loop',
    verifiedFacts: [
      'A spiral loop of the Darjeeling Himalayan Railway, built in 1919 to ease the steep gradient below Ghum.',
      'The Darjeeling Himalayan Railway was inscribed as a UNESCO World Heritage Site in 1999.',
      'The garden at the centre holds the Gorkha War Memorial honouring Gorkha soldiers of the Indian Army.',
      'On clear mornings the loop offers a panoramic view of Kangchenjunga.',
    ],
    riddles: [
      'Where the toy train turns a full circle to tame a mountain slope, a memorial to brave Gorkha soldiers stands in a garden of flowers. Find the spiral built in 1919.',
      'I am a railway knot tied in 1919 on a UNESCO line. Ride me and you circle a war memorial while Kangchenjunga watches. What am I?',
    ],
    safeZoneNote: 'Verified public pedestrian garden with railings — stay on paved paths and away from the track while trains pass.',
    sources: ['UNESCO World Heritage listing: Mountain Railways of India (1999)', 'Darjeeling Himalayan Railway heritage records'],
  },
  'peace-pagoda': {
    locationId: 'peace-pagoda',
    name: 'Japanese Peace Pagoda',
    verifiedFacts: [
      'Built by the Nipponzan-Myohoji Buddhist order founded by Nichidatsu Fujii.',
      'Foundation laid in 1972 and the pagoda was inaugurated in 1992 on Jalapahar hill.',
      'It displays the four avatars of the Buddha and is one of many Peace Pagodas worldwide.',
      'The white stupa stands about 28.5 metres tall.',
    ],
    riddles: [
      'A white tower of peace rises on Jalapahar, raised by a Japanese order whose founder was Nichidatsu Fujii. Four forms of the Buddha keep watch. Find me.',
      'Laid in 1972, opened in 1992, I am a gleaming stupa for world peace above Darjeeling town. Where do the drums of Nipponzan-Myohoji echo?',
    ],
    safeZoneNote: 'Verified public temple courtyard reached by a paved approach road — remove footwear where asked and keep to the walkway.',
    sources: ['Nipponzan-Myohoji Peace Pagoda records', 'West Bengal Tourism heritage listing'],
  },
  'himalayan-mountaineering-institute': {
    locationId: 'himalayan-mountaineering-institute',
    name: 'Himalayan Mountaineering Institute',
    verifiedFacts: [
      'Founded on 4 November 1954, following the first ascent of Everest in 1953.',
      'Tenzing Norgay served as its first Director of Field Training.',
      'Established with the support of Prime Minister Jawaharlal Nehru.',
      'Houses the Everest Museum and sits beside the Padmaja Naidu Himalayan Zoological Park.',
    ],
    riddles: [
      'Born in 1954 after Everest was first conquered, I trained climbers under Tenzing Norgay himself. My museum keeps the summit story alive. What am I?',
      'Next to the snow leopards of the zoo, an institute guards ice axes and Everest memories. Tenzing taught here first. Find the school of the mountains.',
    ],
    safeZoneNote: 'Verified public campus and museum — ticketed entry, paved paths, no cliff-edge access required.',
    sources: ['Himalayan Mountaineering Institute official history', 'Everest Museum, Darjeeling'],
  },
};

export const FEATURED_GROUNDED_LANDMARK_IDS = [
  'batasia-loop',
  'peace-pagoda',
  'himalayan-mountaineering-institute',
] as const;

export function getGroundedEntry(locationId: string): GroundedLandmarkEntry | undefined {
  return GROUNDED_LANDMARK_KNOWLEDGE[locationId];
}
