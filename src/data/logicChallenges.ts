import { LogicChallenge } from '../types/quest';

export const LOGIC_CHALLENGES: LogicChallenge[] = [
  {
    id: 'logic-elevation-sequence',
    title: 'Himalayan Altitude Cipher',
    category: 'Puzzle',
    prompt:
      'A Cloudspire surveyor encodes four ridge altitudes in metres: 2,100 -> 2,134 -> 2,202 -> 2,304 -> ?. What is the next elevation number in this sequence?',
    inputType: 'text',
    correctAnswer: '2440',
    acceptedAliases: ['2,440', '2440 m', '2440m'],
    hint: 'Find the differences between consecutive steps: +34, +68, +102...',
    explanation:
      'Each step adds an additional +34 metres (+34, +68, +102, +136), so 2,304 + 136 = 2,440.',
    xpReward: 50,
  },
  {
    id: 'logic-toy-train-schedule',
    title: 'Narrow-Gauge Switchback Timing',
    category: 'Logical Reasoning',
    prompt:
      'Three heritage trains depart toward Batasia every morning: Engine A leaves every 20 minutes, Engine B every 30 minutes, and Engine C every 45 minutes. If all three sound their whistles together at 06:00 AM, when do they next whistle together?',
    inputType: 'choice',
    choices: ['07:30 AM', '08:00 AM', '09:00 AM', '10:30 AM'],
    correctAnswer: '09:00 AM',
    hint: 'Compute the Least Common Multiple (LCM) of 20, 30, and 45 minutes.',
    explanation:
      'The LCM of 20, 30, and 45 is 180 minutes (3 hours). Adding 3 hours to 06:00 AM gives 09:00 AM.',
    xpReward: 45,
  },
  {
    id: 'logic-tea-chests',
    title: 'Three Tea Chests Paradox',
    category: 'Brain Teaser',
    prompt:
      'In a Darjeeling tasting room stand three sealed tea chests labelled "First Flush", "Second Flush", and "Mixed Blend". Every single label is printed on the WRONG chest. You may pick and taste only ONE leaf from ONE chest to relabel all three accurately. Which chest must you sample?',
    inputType: 'choice',
    choices: [
      'Chest labelled "First Flush"',
      'Chest labelled "Second Flush"',
      'Chest labelled "Mixed Blend"',
      'Impossible with just one sample',
    ],
    correctAnswer: 'Chest labelled "Mixed Blend"',
    hint: 'Because all labels are wrong, the chest labelled "Mixed Blend" cannot contain a blend.',
    explanation:
      'Sampling the chest labelled "Mixed Blend" guarantees a pure First Flush or Second Flush leaf. Once you know that chest, the remaining two swap automatically.',
    xpReward: 55,
  },
  {
    id: 'logic-monastery-lanterns',
    title: 'Five Prayer Wheels Order',
    category: 'Logical Reasoning',
    prompt:
      'Five explorers (Asha, Bikram, Choden, Dawa, Eshan) stand at prayer wheels 1 to 5 from west to east. Choden is immediately east of Asha. Dawa is at wheel 5. Eshan is west of Bikram, and Bikram is not beside Dawa. Who stands at wheel 3?',
    inputType: 'choice',
    choices: ['Asha', 'Bikram', 'Choden', 'Eshan'],
    correctAnswer: 'Asha',
    hint: 'Dawa is at wheel 5 and Bikram cannot be at wheel 4, so Asha and Choden take wheels 3 and 4.',
    explanation:
      'Order from west to east is Eshan (1), Bikram (2), Asha (3), Choden (4), Dawa (5). Asha stands at wheel 3.',
    xpReward: 60,
  },
  {
    id: 'logic-ropeway-crossing',
    title: 'Misty Rope Bridge Crossing',
    category: 'Brain Teaser',
    prompt:
      'Four hikers must cross a narrow ridge footbridge at night with one lantern. At most two cross together, moving at the slower hiker’s pace. Their crossing times are 1, 2, 5, and 10 minutes. What is the minimum total minutes needed for all four to cross?',
    inputType: 'text',
    correctAnswer: '17',
    acceptedAliases: ['17 min', '17 mins', '17 minutes'],
    hint: 'Send the two slowest together (5 and 10) after sending the fastest two (1 and 2) first.',
    explanation:
      '1 & 2 cross (2m) -> 1 returns (1m) -> 5 & 10 cross (10m) -> 2 returns (2m) -> 1 & 2 cross (2m). Total: 2 + 1 + 10 + 2 + 2 = 17 minutes.',
    xpReward: 60,
  },
  {
    id: 'logic-observatory-shadow',
    title: 'Compass Bearing Deduction',
    category: 'Puzzle',
    prompt:
      'Facing Kanchenjunga straight North at dawn, an explorer turns 90° clockwise, walks 400 m, turns 135° counter-clockwise, then makes a full 180° turn-around. Which compass direction is the explorer facing now?',
    inputType: 'choice',
    choices: ['North-East', 'South-East', 'South-West', 'North-West'],
    correctAnswer: 'South-East',
    hint: 'Start at 0° (North): +90° brings you to East (90°), -135° brings you to North-West (315°), then turn 180° around.',
    explanation:
      '0° (North) + 90° = 90° (East). 90° - 135° = 315° (North-West). Turning 180° from North-West faces South-East (135°).',
    xpReward: 50,
  },
];
