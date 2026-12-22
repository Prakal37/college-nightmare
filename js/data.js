/**
 * College Nightmare - The College Chronicles
 * All game content lives here. Worlds 1-4 are data entries that use the three
 * shared mechanics: COLLECT, QUIZ and ORDER (the Witch Queen chains QUIZ -> ORDER -> timed QUIZ).
 */

export const GAME_TITLE = 'College Nightmare - The College Chronicles';

export const AVATARS = [
  { id: 'violet', name: 'Violet Coven', robe: 0x5b2ea6, trim: 0xf2c14e, hair: 0x2a1a3a, skin: 0xf1c7a8 },
  { id: 'emerald', name: 'Emerald Wardens', robe: 0x1f7a5a, trim: 0xe8d9a0, hair: 0x3a2a1a, skin: 0xd9a77c },
  { id: 'crimson', name: 'Crimson Oath', robe: 0x8c1f3a, trim: 0xf2c14e, hair: 0x5a1a1a, skin: 0xf3cfb3 },
  { id: 'azure', name: 'Azure Scholars', robe: 0x24508f, trim: 0xbfe3ff, hair: 0x101820, skin: 0xb98262 },
];

export const GRADUATION = {
  title: 'THE CURSE HAS BEEN BROKEN!',
  subtitle: 'Hexworth College is free — and so are you.',
  program: 'Bachelor of Surviving College',
  honour: 'Graduated with Honours in Curse-Breaking & Computer Science',
};

export const WORLDS = [
  /* ------------------------------------------------------------------ *
   *  WORLD 1 - THE ENCHANTED CAMPUS (Freshman Year)
   * ------------------------------------------------------------------ */
  {
    id: 1,
    year: 'Year 1',
    yearLabel: 'Freshman Year',
    name: 'The Enchanted Campus',
    short: 'Enchanted Campus',
    theme: 'campus',
    tagline: 'A magical college. A witch-ruled faculty. Your first year begins.',
    intro: 'Hexworth College looks beautiful in the moonlight... until the gargoyles start watching you back.',
    missions: [
      {
        id: 'w1-m1',
        title: 'Lost Student IDs',
        icon: 'ID',
        brief: 'Three student IDs were scattered across the courtyard by a prank spell. Find them before orientation ends.',
        steps: [
          {
            kind: 'collect',
            label: 'Find your 3 student IDs',
            action: 'Collect',
            items: [
              { name: 'Your Student ID', model: 'card', x: -12, z: 6 },
              { name: "Riya's Student ID", model: 'card', x: 0, z: 2 },
              { name: "Kabir's Student ID", model: 'card', x: 12, z: 6 },
            ],
          },
        ],
      },
      {
        id: 'w1-m2',
        title: 'Spellbook Basics',
        icon: 'QUIZ',
        brief: 'The Enchanted Lectern only opens the library gate to those who pass its welcome quiz.',
        steps: [
          {
            kind: 'quiz',
            label: "Pass the Enchanted Lectern's welcome quiz",
            stationName: 'Enchanted Lectern',
            stationModel: 'lectern',
            station: { x: 0, z: -5 },
            verb: 'Read',
            intro: 'The old lectern clears its throat. "Three questions, first-year. Let us see if you belong here."',
            questions: [
              {
                q: 'A quiz has 10 questions and you answer 8 correctly. What percentage did you score?',
                options: ['60%', '70%', '80%', '90%'],
                answer: 2,
                explain: '8 out of 10 is 0.8, which is 80%.',
              },
              {
                q: 'What is the best way to survive a college semester?',
                options: [
                  'Cram everything the night before',
                  'Study a little every day and track deadlines',
                  "Skip the syllabus - it's just paper",
                  'Ignore every email from professors',
                ],
                answer: 1,
                explain: 'Steady study and tracking deadlines beats last-minute cramming every time.',
              },
              {
                q: "In Hexworth's grading system, how is a year's CGPA calculated from its score?",
                options: ['Score x 10', 'Score / 10', 'Score + 10', 'Score - 10'],
                answer: 1,
                explain: 'A score of 85 gives a CGPA of 8.5.',
              },
            ],
          },
        ],
      },
      {
        id: 'w1-m3',
        title: 'First Day Timeline',
        icon: 'ORDER',
        brief: 'The Orientation Altar scrambled your first-day plan. Put your first day back in the right order.',
        steps: [
          {
            kind: 'order',
            label: 'Restore the First Day Timeline',
            stationName: 'Orientation Altar',
            stationModel: 'altar',
            station: { x: 0, z: 3 },
            verb: 'Use',
            prompt: 'The Orientation Altar hums. Put your first day at Hexworth in the right order.',
            items: [
              { id: 'id', label: 'Collect your student ID at the gate' },
              { id: 'assembly', label: 'Attend the welcome assembly' },
              { id: 'lecture', label: 'Go to your first lecture' },
              { id: 'curfew', label: 'Return to the dorm before curfew' },
            ],
            correct: ['id', 'assembly', 'lecture', 'curfew'],
            maxAttempts: 3,
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ *
   *  WORLD 2 - THE FORBIDDEN FOREST (Sophomore Year)
   * ------------------------------------------------------------------ */
  {
    id: 2,
    year: 'Year 2',
    yearLabel: 'Sophomore Year',
    name: 'The Forbidden Forest',
    short: 'Forbidden Forest',
    theme: 'forest',
    tagline: 'Twisted trees, glowing mushrooms and a fog that whispers your timetable.',
    intro: 'The trees lean closer as you step off the path. Every mushroom glows a little brighter - and the bell tower is already counting.',
    missions: [
      {
        id: 'w2-m1',
        title: 'Attendance Trap',
        icon: 'BELL',
        brief: "The forest's bell tower rings in 45 seconds. Find three hidden classrooms and mark attendance before it rings - or be marked absent!",
        steps: [
          {
            kind: 'collect',
            label: 'Find 3 classrooms before the bell rings',
            action: 'Enter',
            timeLimit: 45,
            timerLabel: 'Bell rings in',
            failTitle: 'The bell rang!',
            failText: 'Marked absent! The classrooms vanished into the fog. Find all three before the bell rings.',
            items: [
              { name: 'Classroom 101', model: 'door', x: -12, z: 6 },
              { name: 'Classroom 202', model: 'door', x: 12, z: 6 },
              { name: 'Classroom 303', model: 'door', x: -7, z: -10 },
            ],
          },
        ],
      },
      {
        id: 'w2-m2',
        title: 'Coding Curse',
        icon: 'QUIZ',
        brief: 'A cursed terminal in the forest blocks the path. Break its spell by answering four programming questions.',
        steps: [
          {
            kind: 'quiz',
            label: 'Break the Coding Curse at the cursed terminal',
            stationName: 'Cursed Terminal',
            stationModel: 'terminal',
            station: { x: 0, z: 3 },
            verb: 'Hack',
            intro: 'The terminal flickers green: "CURSE.EXE is running. Answer correctly to break the loop."',
            questions: [
              {
                q: 'What does console.log(2 + 3 * 4) print in JavaScript?',
                options: ['20', '14', '24', '9'],
                answer: 1,
                explain: 'Multiplication happens before addition: 3 * 4 = 12, then 2 + 12 = 14.',
              },
              {
                q: 'Which loop always runs its body at least once?',
                options: ['for', 'while', 'do...while', 'forEach'],
                answer: 2,
                explain: 'A do...while loop checks its condition after running the body, so it always runs once.',
              },
              {
                q: 'What is the value of x after: let x = 5; x += 3;',
                options: ['5', '8', '15', '3'],
                answer: 1,
                explain: 'x += 3 means x = x + 3, so x becomes 8.',
              },
              {
                q: 'Which data structure works Last-In, First-Out (LIFO)?',
                options: ['Queue', 'Stack', 'Linked list', 'Graph'],
                answer: 1,
                explain: 'A stack pushes and pops from the same end - the last item in is the first item out.',
              },
            ],
          },
        ],
      },
      {
        id: 'w2-m3',
        title: 'Project Deadline',
        icon: 'ORDER',
        brief: 'Your project parts are lost in the forest, and the deadline altar will only accept a perfect plan. Collect the parts, then order the milestones.',
        steps: [
          {
            kind: 'collect',
            label: 'Collect the 3 project parts',
            action: 'Collect',
            items: [
              { name: 'Source Code', model: 'scroll', x: -12, z: 6 },
              { name: 'Design Notes', model: 'book', x: 12, z: 6 },
              { name: 'Demo Drive', model: 'fragment', x: 0, z: -5 },
            ],
          },
          {
            kind: 'order',
            label: 'Order the project milestones at the Deadline Altar',
            stationName: 'Deadline Altar',
            stationModel: 'altar',
            station: { x: 0, z: 3 },
            verb: 'Use',
            prompt: 'Its clock is stuck at 11:59 PM. Put the project milestones in the right order before it strikes midnight.',
            items: [
              { id: 'scope', label: 'Pick a realistic project scope' },
              { id: 'tasks', label: 'Split the work into small tasks' },
              { id: 'build', label: 'Build and test each part' },
              { id: 'submit', label: 'Submit before 11:59 PM' },
              { id: 'demo', label: 'Present the final demo' },
            ],
            correct: ['scope', 'tasks', 'build', 'submit', 'demo'],
            maxAttempts: 3,
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ *
   *  WORLD 3 - THE SHADOW KINGDOM (Junior Year)
   * ------------------------------------------------------------------ */
  {
    id: 3,
    year: 'Year 3',
    yearLabel: 'Junior Year',
    name: 'The Shadow Kingdom',
    short: 'Shadow Kingdom',
    theme: 'shadow',
    tagline: 'Black castles, living crystals and a storm that never ends.',
    intro: 'Lightning splits the sky above the black castles. Between the crystals, fake recruiters whisper offers that are too good to be true.',
    missions: [
      {
        id: 'w3-m1',
        title: 'Internship Hunt',
        icon: 'QUIZ',
        brief: 'Spot the real internship offer among the scams at the Scrying Orb, then collect your certificate.',
        steps: [
          {
            kind: 'quiz',
            label: 'Spot the real internship offer at the Scrying Orb',
            stationName: 'Scrying Orb',
            stationModel: 'crystal',
            station: { x: 0, z: 3 },
            verb: 'Scry',
            intro: 'The orb shows three offers from the shadow network. "One is real," it whispers. "Choose wisely."',
            questions: [
              {
                q: "An 'internship offer' demands a Rs 15,000 registration fee before you can join. What is it?",
                options: [
                  'A standard corporate registration fee',
                  "A scam - genuine internships never charge you to join",
                  'A government training tax',
                  'A refundable security deposit',
                ],
                answer: 1,
                explain: 'Legitimate employers pay you for your work. They never ask you to pay them.',
              },
              {
                q: 'Which offer is the REAL one?',
                options: [
                  "A named recruiter on the company's official careers portal, after an interview you attended",
                  "'You are selected without an interview - pay Rs 2,000 to confirm your seat'",
                  'A WhatsApp forward with a blurry PDF and a personal UPI number',
                  "An email asking you to 'verify' your bank password through a link",
                ],
                answer: 0,
                explain: 'Official domains, a real interview and no fees are the marks of a genuine offer.',
              },
              {
                q: "A recruiter asks for your bank OTP to 'release your stipend'. What do you do?",
                options: [
                  'Share it quickly before the deadline passes',
                  'Share only the last four digits',
                  'Never share it - report the message to your placement cell',
                  'Post it in the batch group so friends can help',
                ],
                answer: 2,
                explain: 'No real employer ever needs your OTP. Never share it - report and block.',
              },
            ],
          },
          {
            kind: 'collect',
            label: 'Collect your internship certificate',
            action: 'Take',
            items: [{ name: 'Internship Certificate', model: 'certificate', x: 12, z: 6 }],
          },
        ],
      },
      {
        id: 'w3-m2',
        title: 'Presentation Panic',
        icon: 'ORDER',
        brief: 'Your presentation slides were blown out of order by the storm. Rearrange them before the viva begins.',
        steps: [
          {
            kind: 'order',
            label: 'Put the presentation slides in order',
            stationName: 'Presentation Stage',
            stationModel: 'altar',
            station: { x: 0, z: 3 },
            verb: 'Arrange',
            prompt: 'Your slides are scrambled on the stage. Arrange them in a clear presentation order.',
            items: [
              { id: 'title', label: "Title slide: 'Internship Findings'" },
              { id: 'intro', label: 'Introduction: why this topic matters' },
              { id: 'method', label: 'Method: how we researched it' },
              { id: 'results', label: 'Results: charts and key findings' },
              { id: 'conclusion', label: 'Conclusion and Thank You' },
            ],
            correct: ['title', 'intro', 'method', 'results', 'conclusion'],
            maxAttempts: 3,
          },
        ],
      },
      {
        id: 'w3-m3',
        title: 'Viva',
        icon: 'QUIZ',
        brief: 'The examiners of the Shadow Kingdom do not accept guesses. Survive four harder questions at the Viva circle.',
        steps: [
          {
            kind: 'quiz',
            label: 'Survive the Viva examinations',
            stationName: "Examiners' Circle",
            stationModel: 'crystal',
            station: { x: -12, z: 6 },
            verb: 'Face',
            intro: 'Three hooded examiners materialise around the crystals. "No notes. No mercy. Begin."',
            questions: [
              {
                q: 'What is the time complexity of binary search on a sorted array of n elements?',
                options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
                answer: 1,
                explain: 'Each step halves the search space, so it takes O(log n) time.',
              },
              {
                q: 'Which SQL clause filters groups AFTER aggregation?',
                options: ['WHERE', 'HAVING', 'GROUP BY', 'ORDER BY'],
                answer: 1,
                explain: 'WHERE filters rows before grouping; HAVING filters groups after aggregation.',
              },
              {
                q: 'In object-oriented programming, what is encapsulation?',
                options: [
                  'Inheriting methods from a parent class',
                  'Bundling data and methods together and hiding internal state',
                  'Writing one method that works on many types',
                  'Creating many objects from a single class',
                ],
                answer: 1,
                explain: 'Encapsulation keeps data and the methods that use it together, hiding internals behind an interface.',
              },
              {
                q: 'Which of these is NOT a primitive type in JavaScript?',
                options: ['symbol', 'bigint', 'boolean', 'array'],
                answer: 3,
                explain: 'Arrays are objects in JavaScript, not primitives.',
              },
            ],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ *
   *  WORLD 4 - THE WITCH QUEEN'S REALM (Final Year)
   * ------------------------------------------------------------------ */
  {
    id: 4,
    year: 'Year 4',
    yearLabel: 'Final Year',
    name: "The Witch Queen's Realm",
    short: "Witch Queen's Realm",
    theme: 'throne',
    tagline: 'A crimson throne room where every deadline you ever feared is waiting.',
    intro: 'The doors slam shut behind you. At the far end of the crimson hall, the Witch Queen rises from her throne. "One last year, little scholar."',
    missions: [
      {
        id: 'w4-m1',
        title: 'Final Project',
        icon: 'ORDER',
        brief: 'Collect your three final project pieces, then arrange the submission pipeline at the altar.',
        steps: [
          {
            kind: 'collect',
            label: 'Collect the 3 final project pieces',
            action: 'Collect',
            items: [
              { name: 'Source Code', model: 'scroll', x: -12, z: 6 },
              { name: 'Research Data', model: 'gem', x: 12, z: 6 },
              { name: 'Design Blueprint', model: 'book', x: 0, z: -5 },
            ],
          },
          {
            kind: 'order',
            label: 'Order the final project pipeline',
            stationName: 'Submission Altar',
            stationModel: 'altar',
            station: { x: 0, z: 3 },
            verb: 'Use',
            prompt: 'The Submission Altar burns crimson. Put the final project pipeline in the right order.',
            items: [
              { id: 'topic', label: 'Choose a feasible project topic' },
              { id: 'design', label: 'Design the system and collect data' },
              { id: 'code', label: 'Write the code and test it' },
              { id: 'report', label: 'Write the report and prepare slides' },
              { id: 'submit', label: 'Submit before the deadline' },
            ],
            correct: ['topic', 'design', 'code', 'report', 'submit'],
            maxAttempts: 3,
          },
        ],
      },
      {
        id: 'w4-m2',
        title: 'Final Exam',
        icon: 'TIMED',
        brief: 'Five hard questions. Ninety seconds. Score at least 70% or face the paper again.',
        steps: [
          {
            kind: 'quiz',
            label: 'Pass the Final Exam: 5 questions, 90 seconds, 70% to pass',
            stationName: 'Final Exam Lectern',
            stationModel: 'lectern',
            station: { x: -12, z: 6 },
            verb: 'Begin',
            intro: 'The exam paper slams onto the lectern by itself. A 90-second hourglass flips over. "Good luck," it glows.',
            timeLimit: 90,
            passPercent: 70,
            passLabel: '70%',
            questions: [
              {
                q: 'What is the average-case time complexity of Quicksort?',
                options: ['O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)'],
                answer: 1,
                explain: 'Quicksort partitions around pivots; on average it splits evenly and runs in O(n log n).',
              },
              {
                q: 'Which normal form removes partial dependencies so every non-key attribute depends on the whole primary key?',
                options: ['First Normal Form (1NF)', 'Second Normal Form (2NF)', 'Third Normal Form (3NF)', 'Boyce-Codd Normal Form (BCNF)'],
                answer: 1,
                explain: '2NF requires 1NF plus no partial dependency on part of a composite key.',
              },
              {
                q: 'What does the static keyword mean for a method in Java/C++?',
                options: [
                  'The method cannot be called from outside the class',
                  'It belongs to the class rather than to a specific instance',
                  'The method runs only once per program',
                  'It is hidden from subclasses',
                ],
                answer: 1,
                explain: 'A static method belongs to the class itself and is called without creating an object.',
              },
              {
                q: 'Evaluate the postfix expression: 5 3 + 2 *',
                options: ['16', '13', '30', '11'],
                answer: 0,
                explain: 'Push 5 and 3, add them to get 8, push 2, then multiply: 8 * 2 = 16.',
              },
              {
                q: 'Which set of conditions is required for a deadlock?',
                options: [
                  'CPU, RAM, cache, and disk',
                  'Mutual exclusion, hold and wait, no preemption, and circular wait',
                  'Encryption, hashing, salting, and signing',
                  'TCP, UDP, IP, and DNS',
                ],
                answer: 1,
                explain: "Those are the four Coffman conditions - all four must hold for a deadlock to occur.",
              },
            ],
          },
        ],
      },
      {
        id: 'w4-m3',
        title: 'The Witch Queen',
        icon: 'BOSS',
        brief: 'Three trials stand between you and graduation: a quiz, an ordering puzzle, and a timed quiz. Break the curse.',
        boss: true,
        station: { x: 0, z: -12.5 },
        steps: [
          {
            kind: 'quiz',
            label: "Trial 1: Answer the Witch Queen's riddle quiz",
            stationName: 'The Witch Queen',
            stationModel: 'boss',
            station: { x: 0, z: -12.5 },
            verb: 'Confront',
            bossLine: '"You dare enter my throne room? Then prove your mind, mortal."',
            intro: 'The Witch Queen raises her staff. Crimson lightning gathers above the throne.',
            questions: [
              {
                q: "'I speak without a mouth and hear without ears. I have no body, but I come alive with wind.' What am I?",
                options: ['A ghost', 'An echo', 'A shadow', 'A bell'],
                answer: 1,
                explain: 'An echo repeats sound without a mouth or ears, carried by the air.',
              },
              {
                q: 'Which traversal of a binary search tree visits nodes in ascending sorted order?',
                options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
                answer: 1,
                explain: 'In-order traversal (left, node, right) visits a BST in sorted order.',
              },
              {
                q: 'A function that calls itself until it reaches a base case uses what technique?',
                options: ['Iteration', 'Recursion', 'Compilation', 'Sorting'],
                answer: 1,
                explain: 'A function calling itself with a base case is recursion.',
              },
            ],
          },
          {
            kind: 'order',
            label: 'Trial 2: Reorder the trials that brought you here',
            stationName: 'The Witch Queen',
            stationModel: 'boss',
            station: { x: 0, z: -12.5 },
            verb: 'Confront',
            bossLine: '"Cute. Now untangle the threads of your own journey - in order!"',
            prompt: 'The Witch Queen scatters your memories across the floor. Put the five trials back in the order you lived them.',
            items: [
              { id: 'enroll', label: 'Enroll at Hexworth College' },
              { id: 'year1', label: 'Survive your first year on campus' },
              { id: 'forest', label: 'Escape the Forbidden Forest' },
              { id: 'shadow', label: 'Conquer the Shadow Kingdom' },
              { id: 'queen', label: 'Confront the Witch Queen' },
            ],
            correct: ['enroll', 'year1', 'forest', 'shadow', 'queen'],
            maxAttempts: 3,
          },
          {
            kind: 'quiz',
            label: "Trial 3: Defeat the Witch Queen's timed quiz (30 seconds)",
            stationName: 'The Witch Queen',
            stationModel: 'boss',
            station: { x: 0, z: -12.5 },
            verb: 'Confront',
            bossLine: '"Time is running out, little scholar. Answer quickly - or be cursed to repeat First Year forever!"',
            intro: 'The throne room starts to collapse. Thirty seconds. Answer two of three to break the curse.',
            timeLimit: 30,
            passPercent: 60,
            passLabel: '60%',
            questions: [
              {
                q: 'Which data structure does Breadth-First Search (BFS) use?',
                options: ['Stack', 'Queue', 'Heap', 'Trie'],
                answer: 1,
                explain: 'BFS visits nodes level by level using a queue (FIFO).',
              },
              {
                q: 'Which sorting algorithm is stable and runs in O(n log n) in the worst case?',
                options: ['Quicksort', 'Heapsort', 'Merge sort', 'Selection sort'],
                answer: 2,
                explain: 'Merge sort is stable and always O(n log n).',
              },
              {
                q: 'According to the CAP theorem, a distributed system cannot guarantee all three of...',
                options: [
                  'Consistency, Availability, Partition tolerance',
                  'Concurrency, Atomicity, Persistence',
                  'Caching, Authentication, Privacy',
                  'Compilation, Assembly, Packaging',
                ],
                answer: 0,
                explain: 'The CAP theorem: under a network partition you must trade off consistency and availability.',
              },
            ],
          },
        ],
      },
    ],
  },
];

export function getWorld(id) {
  return WORLDS.find((w) => w.id === id) || null;
}

export function getAvatar(id) {
  return AVATARS.find((a) => a.id === id) || AVATARS[0];
}
