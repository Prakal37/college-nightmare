/**
 * The College Nightmare — World 1 game data (self-contained).
 * Missions use the three reusable mechanics implemented in js/missions.js:
 *   - type: 'collect' (find items, press E; optional timer + locked exit)
 *   - type: 'quiz'    (multiple-choice questions; pass mark)
 *   - type: 'order'   (arrange items in the correct order)
 */

export const GAME = {
  title: 'The College Nightmare',
  subtitle: 'The College Chronicles',
  saveKey: 'collegeNightmare.save.v1',
  settingsKey: 'collegeNightmare.settings.v1',
};

/** Theme presets used by the shared environment builder. */
export const THEME_PRESETS = {
  golden: {
    skyTop: '#e9a93a', skyBottom: '#fff2c9', fogColor: '#ffe3a6', fogNear: 55, fogFar: 190,
    ground: '#e6cd94', path: '#f7e8bb', stone: '#f4eede', stoneDark: '#d9cfb8', roof: '#d7a23c',
    roofDark: '#b37f24', wood: '#8a5a2b', windowEmissive: '#ffd47a', windowIntensity: 1.6,
    hemiSky: '#fff3c9', hemiGround: '#c9974e', hemiIntensity: 1.75, dirColor: '#ffe3a4', dirIntensity: 2.5, exposure: 1.12,
  },
  cursed: {
    skyTop: '#06021a', skyBottom: '#5a24a8', fogColor: '#1d0d3a', fogNear: 14, fogFar: 62,
    ground: '#251a3d', path: '#33245a', stone: '#32264c', stoneDark: '#1e1636', roof: '#150c28',
    roofDark: '#0d071c', wood: '#402a4a', windowEmissive: '#c07bff', windowIntensity: 2.8,
    hemiSky: '#9a70ff', hemiGround: '#1c0b38', hemiIntensity: 1.45, dirColor: '#b98aff', dirIntensity: 2.1, exposure: 1.05,
  },
};

export const QUIZ_BANK = {
  surpriseTest: [
    { id: 'q1', question: 'Which keyword declares a value that cannot be reassigned in JavaScript?', options: ['var', 'const', 'let', 'static'], answer: 1, explanation: '`const` creates a binding that cannot be reassigned.' },
    { id: 'q2', question: 'A loop starts at i = 0 and runs while i < 5, adding 1 to i each time. How many times does it run?', options: ['4 times', '5 times', '6 times', 'Never'], answer: 1, explanation: 'i takes the values 0, 1, 2, 3, 4 — five iterations.' },
    { id: 'q3', question: 'Which of these values is falsy in JavaScript?', options: ['"0"', '[]', '0', '{}'], answer: 2, explanation: 'Numeric 0 is falsy; strings and objects are truthy.' },
    { id: 'q4', question: 'What comes next in the sequence: 1, 2, 4, 8, ___ ?', options: ['12', '14', '16', '24'], answer: 2, explanation: 'Each number is doubled, so 8 × 2 = 16.' },
    { id: 'q5', question: 'What is the result of 2 + 3 * 4 in most programming languages?', options: ['20', '14', '24', '9'], answer: 1, explanation: 'Multiplication runs first: 3 * 4 = 12, then 2 + 12 = 14.' },
  ],
};

export const WORLDS = [
  {
    id: 1, key: 'cursed-academy', name: 'Cursed Academy', year: 'First Year', award: 'First-Year Survivor',
    openingTheme: 'golden', worldTheme: 'cursed',
    missions: [
      {
        id: 'w1-m1-first-day', world: 1, number: 1, title: 'First Day', type: 'collect',
        summary: 'Find the notice board, your ID card, and Classroom 1.',
        intro: 'The golden gate slams shut and the academy sheds its light. Orientation begins now — find the notice board, collect your student ID card, and locate Classroom 1.',
        objectives: ['Read the notice board in the entry courtyard', 'Collect your student ID card from its pedestal', 'Find Classroom 1 in the east wing'],
        scoring: '30 points for the notice board, 30 for the ID card, and 40 for finding Classroom 1 — 100/100 total.',
        timerMode: 'up', timeLimit: null, objectiveMode: 'items',
        items: [
          { id: 'notice-board', label: 'Read the notice board', prompt: 'Read the notice board', kind: 'board', objectName: 'Notice Board', x: -8, z: 5.2, radius: 2.9, points: 30 },
          { id: 'id-card', label: 'Collect your student ID card', prompt: 'Pick up your Student ID Card', kind: 'card', objectName: 'Student ID Card', x: 8.5, z: 4.5, radius: 2.6, points: 30 },
          { id: 'classroom', label: 'Find Classroom 1', prompt: 'Enter Classroom 1', kind: 'classroom', objectName: 'Classroom 1', x: 12.4, z: -9, radius: 3.0, points: 40 },
        ],
      },
      {
        id: 'w1-m2-assignment-alert', world: 1, number: 2, title: 'Assignment Alert', type: 'collect',
        summary: 'Collect 5 assignment pages before time runs out.',
        intro: 'A parchment explosion echoes across the courtyard. Professor Morrigan’s assignment has torn itself into five pages and scattered across the grounds. Gather all five before the deadline bell strikes.',
        objectives: ['Collect all 5 assignment pages before the 90-second deadline'],
        scoring: '20 points per page — collect all 5 for 100/100. The countdown starts when the mission begins.',
        timerMode: 'down', timeLimit: 90, objectiveMode: 'grouped', groupedLabel: 'Collect assignment pages',
        items: [
          { id: 'page-1', label: 'Assignment page', prompt: 'Collect assignment page', kind: 'page', x: -9, z: 10.5, radius: 2.6, points: 20 },
          { id: 'page-2', label: 'Assignment page', prompt: 'Collect assignment page', kind: 'page', x: 10.5, z: 8.5, radius: 2.6, points: 20 },
          { id: 'page-3', label: 'Assignment page', prompt: 'Collect assignment page', kind: 'page', x: 18, z: -1.5, radius: 2.6, points: 20 },
          { id: 'page-4', label: 'Assignment page', prompt: 'Collect assignment page', kind: 'page', x: -7.5, z: -18, radius: 2.6, points: 20 },
          { id: 'page-5', label: 'Assignment page', prompt: 'Collect assignment page', kind: 'page', x: 20.5, z: -26, radius: 2.6, points: 20 },
        ],
      },
      {
        id: 'w1-m3-surprise-test', world: 1, number: 3, title: 'Surprise Test', type: 'quiz',
        summary: 'Answer 5 easy programming and logic questions from Professor Morrigan.',
        intro: 'Professor Morrigan materialises in a swirl of chalk dust, a glowing book hovering at her shoulder. “Pop quiz, first-year! Five questions on programming and logic. Score 60 or above and you may keep your enrolment.”',
        objectives: ['Talk to Professor Morrigan in the central courtyard', 'Answer 5 questions and score at least 60/100'],
        scoring: '20 points per correct answer. You need 60/100 or more to pass — below that, you must retake the test.',
        timerMode: 'up', timeLimit: null, passScore: 60,
        npc: { id: 'professor-morrigan', name: 'Professor Morrigan', x: -3.5, z: -12.5, radius: 3.4, prompt: 'Talk to Professor Morrigan (Surprise Test)' },
        questions: QUIZ_BANK.surpriseTest,
      },
      {
        id: 'w1-m4-library-escape', world: 1, number: 4, title: 'Library Escape', type: 'collect',
        summary: 'Find 3 rune keys among the bookshelves and reach the exit.',
        intro: 'The library doors slam shut behind you. Three rune keys are hidden among the towering bookshelves. Find them all, then reach the glowing exit at the back of the library.',
        objectives: ['Find 3 rune keys hidden among the bookshelves', 'Reach the Library Exit at the back of the library'],
        scoring: '20 points per rune key + 40 points for reaching the exit — 100/100 total.',
        timerMode: 'up', timeLimit: null, objectiveMode: 'keys-and-exit', groupedLabel: 'Find rune keys',
        items: [
          { id: 'rune-key-1', label: 'Rune Key', prompt: 'Take Rune Key', kind: 'key', x: -18.8, z: -29.65, radius: 2.5, points: 20 },
          { id: 'rune-key-2', label: 'Rune Key', prompt: 'Take Rune Key', kind: 'key', x: -15.2, z: -29.65, radius: 2.5, points: 20 },
          { id: 'rune-key-3', label: 'Rune Key', prompt: 'Take Rune Key', kind: 'key', x: -20.2, z: -33.5, radius: 2.5, points: 20 },
        ],
        exit: {
          id: 'library-exit', label: 'Reach the Library Exit', prompt: 'Open the Library Exit',
          lockedPrompt: 'The exit is sealed — find all 3 rune keys first.', kind: 'exit', objectName: 'Library Exit',
          x: -17, z: -33.4, radius: 3.0, points: 40,
        },
      },
    ],
  },
];

export const WORLD_1 = WORLDS[0];
export const WORLD_1_MISSIONS = WORLD_1.missions;
