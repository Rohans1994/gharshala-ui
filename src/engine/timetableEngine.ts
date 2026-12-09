/**
 * Pure TypeScript Timetable & Readiness Engine for GharShala (Mumbai · NIOS Board)
 *
 * Implements the 6-Step 15-Minute Slot Constraint Solver with NIOS OBE Level Curriculum Mapping:
 *  Step 1: Build a 7-day grid in 15-minute slots (96 slots/day) marking who is free
 *          (Parent A, Parent B, Helpers, Child Awake & Fixed Activities) and strictly blocking
 *          every adult's working, commuting, and sleeping windows (zero interlock).
 *  Step 2: Read focused hours, parent-led share, and NIOS OBE Level (Level A, Level B, Level C,
 *          or Secondary Class 10) from the child's age and class level:
 *          - 5–7 yrs (OBE Level A · Classes 1–3):   1.5–2.0h/day, 70% parent-led (max 45m/block)
 *          - 8–10 yrs (OBE Level B · Classes 4–5):  2.0–3.0h/day, 50% parent-led (max 45m/block)
 *          - 11–13 yrs (OBE Level C · Classes 6–8): 3.0–4.0h/day, 30% parent-led
 *          - 14–16 yrs (NIOS Secondary Class 10):   4.0–5.0h/day, 15% parent-led
 *  Step 3: Place OBE Level-specific Mathematics and Language/EVS first in morning parent-free windows.
 *  Step 4: Place OBE Level-specific independent practice, Basic Computer Skills, and IKT/Vocational
 *          modules in helper-covered slots and remaining daytime windows.
 *  Step 5: Add one OBE Level weekend project on Saturday and a buffer half-day on Sunday
 *          (weekends hold projects, not drills).
 *  Step 6: Check hard rules and auto-repair if any constraint is violated:
 *          - ZERO interlock with any adult's work, commute, or sleep window
 *          - Max 2 parent-led blocks per adult per day
 *          - Max 45 minutes per block for under-10s
 *          - Weekends hold projects (or buffer/activities), not drills
 */

import {
  NiosSubjectProjectItem,
  selectDynamicWeekendProjectsForWeek,
  resolveTargetSyllabusWeeks,
  getIdealSyllabusWeeksForStage,
  getProgressiveWeekdayTopicForSlot,
} from '../data/niosSubjectProjectsCatalog.ts';
import { stripSubjectCodes as stripCodesForCopy } from '../lib/displayText.ts';
import {
  OBE_GROUP1_LANGUAGES,
  OBE_GROUP2_ACADEMIC,
  OBE_GROUP3_PREVOCATIONAL,
  OBE_LEVEL_SCHEME_RULES,
  ObeProspectusLevelKey,
  ObeSubjectGroupKey,
  getSubjectCodeForLevel,
} from '../data/niosObeProspectusCatalog.ts';

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export const DAYS_OF_WEEK: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const WEEKDAYS: DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const WEEKEND_DAYS: DayOfWeek[] = ['Sat', 'Sun'];

export type JobType =
  | 'office_fixed'
  | 'hybrid_wfh'
  | 'shift'
  | 'rotating_duty'
  | 'self_employed'
  | 'not_working';

export type NiosSubject = string;

export const ALL_NIOS_SUBJECTS: NiosSubject[] = [
  'Mathematics',
  'Science & Technology',
  'English',
  'Hindi / Marathi',
  'Social Science',
  'Business / Economics',
  'Data Entry / Coding',
  'Art & Culture',
];

export type ObeStageCode = 'LEVEL_A' | 'LEVEL_B' | 'LEVEL_C' | 'SECONDARY_10';

export type ScheduleRowCategory = 'learn' | 'read' | 'write' | 'discover' | 'play';

export interface ObeLevelSubjectBlueprint {
  obeCode: string;
  subjectName: string;
  mappedNiosCategory: NiosSubject;
  rowCategory: ScheduleRowCategory;
  dailyTopics: [string, string, string, string, string]; // Mon..Fri topics
}

export interface ObeStageCurriculumConfig {
  stageCode: ObeStageCode;
  shortBadge: string;
  fullTitle: string;
  formalEquivalent: string;
  coreSubjectNames: string[];
  iktAndVocationalNames: string[];
  morningMathBlueprint: ObeLevelSubjectBlueprint;
  morningLangBlueprint: ObeLevelSubjectBlueprint;
  evsOrScienceBlueprint: ObeLevelSubjectBlueprint;
  socialOrSecondCoreBlueprint: ObeLevelSubjectBlueprint;
  computerSkillsBlueprint: ObeLevelSubjectBlueprint;
  iktDiscoveryBlueprint: ObeLevelSubjectBlueprint;
  yogaAndVocationalBlueprint: ObeLevelSubjectBlueprint;
  saturdayProjectTitle: string;
  saturdayProjectNotes: string;
  sundayProjectTitle: string;
  sundayProjectNotes: string;
}

export const OBE_STAGE_CURRICULUM_MAP: Record<ObeStageCode, ObeStageCurriculumConfig> = {
  LEVEL_A: {
    stageCode: 'LEVEL_A',
    shortBadge: 'NIOS OBE Level A',
    fullTitle: 'NIOS OBE Level A (Foundational Primary · Class 3 Equivalent)',
    formalEquivalent: 'Class 3 Equivalent (Min Age 7 · Min 4 Subjects)',
    coreSubjectNames: [
      'Mathematics (A103)',
      'Hindi Language (A101)',
      'Environmental Studies (EVS · A102)',
      'Basic Computer Skills (A104)',
    ],
    iktAndVocationalNames: [
      'Veda (A145)',
      'Vijnana – Bharatiya Jnana Parampara (A146)',
      'Yoga (A147)',
      'Sanskrit (A116)',
      'Vocational Skills (A149)',
    ],
    morningMathBlueprint: {
      obeCode: 'A103',
      subjectName: 'Level A Mathematics (A103)',
      mappedNiosCategory: 'Mathematics',
      rowCategory: 'learn',
      dailyTopics: [
        'Numbers 1–100 & Abacus Place Value (A103)',
        '2-Digit Addition & Subtraction Blocks (A103)',
        'Shapes, Space & Non-Standard Measurement (A103)',
        'Indian Coins, Notes & Simple Shopping Sums (A103)',
        'Reading the Clock, Days of Week & Number Patterns (A103)',
      ],
    },
    morningLangBlueprint: {
      obeCode: 'A101',
      subjectName: 'Level A Hindi Language (A101)',
      mappedNiosCategory: 'Hindi / Marathi',
      rowCategory: 'read',
      dailyTopics: [
        'Varnamala: Swar, Vyanjan & Matra Sounds (Hindi A101)',
        'Picture Story Reading & Naming Words (Hindi A101)',
        'Everyday Conversation & Simple Sentences (Hindi A101)',
        'Balgeet, Rhymes & Moral Stories Read-Aloud (Hindi A101)',
        'Story Retelling & Guided Akshar Copywriting (Hindi A101)',
      ],
    },
    evsOrScienceBlueprint: {
      obeCode: 'A102',
      subjectName: 'Level A Environmental Studies (A102)',
      mappedNiosCategory: 'Science & Technology',
      rowCategory: 'discover',
      dailyTopics: [
        'My Body Parts, Health & Cleanliness Habits (EVS A102)',
        'Plants, Leaves, Flowers & Animals Around Us (EVS A102)',
        'Healthy Food We Eat & Safe Drinking Water (EVS A102)',
        'Neighbourhood Helpers: Post Office, Hospital & Safety (EVS A102)',
        'Seasons, Weather, Sun, Moon & Festivals (EVS A102)',
      ],
    },
    socialOrSecondCoreBlueprint: {
      obeCode: 'A102',
      subjectName: 'Level A Family & Community EVS (A102)',
      mappedNiosCategory: 'Social Science',
      rowCategory: 'read',
      dailyTopics: [
        'My Family Tree & Helping at Home (EVS A102)',
        'Types of Houses & Clean Shelter (EVS A102)',
        'Means of Transport & Traffic Signals (EVS A102)',
        'Our Neighbourhood Market & Occupations (EVS A102)',
        'National Symbols & Festival Stories (EVS A102)',
      ],
    },
    computerSkillsBlueprint: {
      obeCode: 'A104',
      subjectName: 'Level A Basic Computer Skills (A104)',
      mappedNiosCategory: 'Data Entry / Coding',
      rowCategory: 'write',
      dailyTopics: [
        'Parts of a Computer: Monitor, CPU, Keyboard & Mouse (A104)',
        'Level A Maths Number Workbook & Tracing Practice (A103)',
        'Mouse Click, Drag-and-Drop & Alphabet Keys (A104)',
        'Hindi Akshar Copybook & Picture Labelling (A101)',
        'Drawing & Colouring Shapes in Tux Paint / MS Paint (A104)',
      ],
    },
    iktDiscoveryBlueprint: {
      obeCode: 'A145/A146',
      subjectName: 'Level A Vijnana, Veda & Sanskrit (A145/A146 · A116)',
      mappedNiosCategory: 'Hindi / Marathi',
      rowCategory: 'discover',
      dailyTopics: [
        'Vijnana (A146): Five Elements — Earth, Water, Fire, Air & Sky',
        'Sanskrit (A116): Everyday Greetings & Names of Animals/Fruits',
        'Vijnana (A146): Healing Home Plants — Tulsi, Neem & Turmeric',
        'Veda (A145): Gratitude Stories & Respect for Elders/Nature',
        'Sanskrit (A116): Counting 1–20 & Melodious Subhashitani',
      ],
    },
    yogaAndVocationalBlueprint: {
      obeCode: 'A147/A149',
      subjectName: 'Level A Yoga & Vocational Craft (A147 / A149)',
      mappedNiosCategory: 'Art & Culture',
      rowCategory: 'play',
      dailyTopics: [
        'Yoga (A147): Tree Pose (Vrikshasana) & Balloon Breathing',
        'Vocational (A149): Paper Folding (Origami) & Colour Collage',
        'Yoga (A147): Cobra Pose (Bhujangasana) & Joint Warm-ups',
        'Vocational (A149): Clay Modelling of Fruits & Geometric Shapes',
        'Vocational (A149): Kitchen Gardening — Sowing Coriander Seeds',
      ],
    },
    saturdayProjectTitle:
      'Level A Weekend Project: Leaf Herbarium & Clay Number Studio (A102 / A103 / A149)',
    saturdayProjectNotes:
      'Hands-on Level A nature collection, clay abacus beads, and origami portfolio (no drills on weekends)',
    sundayProjectTitle:
      'Level A Weekend Project: Picture Book Storytelling & Family Art Log (A101 / A145)',
    sundayProjectNotes:
      'Parent-child bilingual story creation and weekly Level A portfolio review',
  },

  LEVEL_B: {
    stageCode: 'LEVEL_B',
    shortBadge: 'NIOS OBE Level B',
    fullTitle: 'NIOS OBE Level B (Upper Primary · Class 5 Equivalent)',
    formalEquivalent: 'Class 5 Equivalent (Min Age 9 · Min 4 Subjects)',
    coreSubjectNames: [
      'Mathematics (B103)',
      'Hindi Language (B101)',
      'Environmental Studies (EVS · B102)',
      'Basic Computer Skills (B104)',
    ],
    iktAndVocationalNames: [
      'Veda (B145)',
      'Vijnana – Bharatiya Jnana Parampara (B146)',
      'Yoga (B147)',
      'Sanskrit (B116)',
      'Vocational Skills (B149)',
    ],
    morningMathBlueprint: {
      obeCode: 'B103',
      subjectName: 'Level B Mathematics (B103)',
      mappedNiosCategory: 'Mathematics',
      rowCategory: 'learn',
      dailyTopics: [
        'Large Numbers up to 10 Lakh & Roman Numerals (Maths B103)',
        'Factors, Multiples, Prime Numbers, HCF & LCM (Maths B103)',
        'Equivalent Fractions & Decimal Operations (Maths B103)',
        'Geometry: Measuring Angles with Protractor & Triangles (Maths B103)',
        'Perimeter, Area, Unitary Method & Bar Graphs (Maths B103)',
      ],
    },
    morningLangBlueprint: {
      obeCode: 'B101',
      subjectName: 'Level B Hindi Language (B101)',
      mappedNiosCategory: 'Hindi / Marathi',
      rowCategory: 'read',
      dailyTopics: [
        'Prose & Folktale Comprehension: Main Idea (Hindi B101)',
        'Vyakaran in Context: Sangya, Sarvanaam & Kriya (Hindi B101)',
        'Kavita Appreciation & Vocabulary Paryayvachi (Hindi B101)',
        'Descriptive Paragraph & Informal Letter Writing (Hindi B101)',
        'Dictionary Skills, Vilom Shabd & Spoken Story Review (Hindi B101)',
      ],
    },
    evsOrScienceBlueprint: {
      obeCode: 'B102',
      subjectName: 'Level B Environmental Studies (EVS · B102)',
      mappedNiosCategory: 'Science & Technology',
      rowCategory: 'read',
      dailyTopics: [
        'Human Organ Systems (Digestion, Respiration) & Diet (EVS B102)',
        'Plant Life Cycles, Seed Dispersal & Forest Food Webs (EVS B102)',
        'Water Cycle, Rainwater Harvesting & Conservation (EVS B102)',
        'Physical & Political Map of India: States, Rivers & Soil (EVS B102)',
        'Solar System, Rocks/Minerals, Monuments & First Aid (EVS B102)',
      ],
    },
    socialOrSecondCoreBlueprint: {
      obeCode: 'B102',
      subjectName: 'Level B Indian Geography & Heritage (EVS · B102)',
      mappedNiosCategory: 'Social Science',
      rowCategory: 'discover',
      dailyTopics: [
        'Physical Divisions of India: Himalayas, Plains & Coasts (B102)',
        'Our Cultural Heritage & Historical Monuments of India (B102)',
        'Local Self-Government: Gram Panchayat & Municipal Civic Roles (B102)',
        'Natural Resources, Agriculture & Traditional Crafts (B102)',
        'Disaster Preparedness & Community Health Hygiene (B102)',
      ],
    },
    computerSkillsBlueprint: {
      obeCode: 'B104',
      subjectName: 'Level B Basic Computer Skills & Workbook (B104)',
      mappedNiosCategory: 'Data Entry / Coding',
      rowCategory: 'write',
      dailyTopics: [
        'Computer B104: Creating Desktop Folders & Managing Study Files',
        'Maths B103 Written Practice: Fractions & Multi-Step Word Problems',
        'Computer B104: MS Word / Writer Text Formatting, Lists & Tables',
        'EVS B102 Map Labelling & Organ System Diagram Journal',
        'Computer B104: Inserting Shapes/Pictures & Safe Kid Search',
      ],
    },
    iktDiscoveryBlueprint: {
      obeCode: 'B145/B146',
      subjectName: 'Level B Vijnana, Veda & Sanskrit (B145/B146 · B116)',
      mappedNiosCategory: 'Hindi / Marathi',
      rowCategory: 'discover',
      dailyTopics: [
        'Vijnana (B146): Indian Sky Observation — Solar/Lunar Calendars & Nakshatras',
        'Sanskrit (B116): Panchatantra Fables & Present Tense Verbs (Lat Lakara)',
        'Vijnana (B146): Traditional Indian Stepwells (Baolis, Johads & Eri)',
        'Veda (B145): Bhumi Sukta — Ecological Harmony & Upanishad Tales',
        'Ayurveda Dinacharya (B146) & Sanskrit Niti Shlokas (B116)',
      ],
    },
    yogaAndVocationalBlueprint: {
      obeCode: 'B147/B149',
      subjectName: 'Level B Yoga & Vocational Craftsmanship (B147 / B149)',
      mappedNiosCategory: 'Art & Culture',
      rowCategory: 'play',
      dailyTopics: [
        'Yoga (B147): 12-Step Surya Namaskar & Breath Coordination',
        'Vocational (B149): Frame Loom Weaving & Basic Running Stitch',
        'Yoga (B147): Trikonasana, Vajrasana & Anulom-Vilom Focus',
        'Vocational (B149): Nutritious No-Fire Cooking — Sprout & Fruit Bowl',
        'Vocational (B149): Home Composting & Upcycled Paper Craft',
      ],
    },
    saturdayProjectTitle:
      'Level B Weekend Project: Rainwater Filter Model & India Map Relief Lab (B102 / B149)',
    saturdayProjectNotes:
      'Hands-on Level B environmental science model and physical map craft (weekends hold projects, never drills)',
    sundayProjectTitle:
      'Level B Weekend Project: Fraction Pizza Kitchen & Solar System Scale Poster (B103 / B146)',
    sundayProjectNotes:
      'Applied Level B fractions in the kitchen and astronomy portfolio journal',
  },

  LEVEL_C: {
    stageCode: 'LEVEL_C',
    shortBadge: 'NIOS OBE Level C',
    fullTitle: 'NIOS OBE Level C (Middle School · Class 8 Equivalent)',
    formalEquivalent: 'Class 8 Equivalent (Min Age 12 · Min 5 Subjects)',
    coreSubjectNames: [
      'Mathematics (C103)',
      'Science (C105)',
      'Social Science (C102)',
      'English ("My Book of English" · C109)',
      'Basic Computer Skills (C104)',
    ],
    iktAndVocationalNames: [
      'Veda (C145)',
      'Vijnana – Bharatiya Jnana Parampara (C146)',
      'Yoga (C147)',
      'Sanskrit (C116)',
      'Vocational Skills & Tailoring (C149 / C106)',
    ],
    morningMathBlueprint: {
      obeCode: 'C103',
      subjectName: 'Level C Mathematics (C103)',
      mappedNiosCategory: 'Mathematics',
      rowCategory: 'learn',
      dailyTopics: [
        'Integers, Rational Numbers, Squares & Exponents (Maths C103)',
        'Algebraic Expressions, Factorisation & Linear Equations (Maths C103)',
        'Commercial Math: Ratio, Percentage, Profit/Loss & Interest (Maths C103)',
        'Deductive Geometry: Triangles, Quadrilaterals & Compass Constructions (C103)',
        'Mensuration (Surface Area/Volume), Statistics & Vedic Math Sutras (C103)',
      ],
    },
    morningLangBlueprint: {
      obeCode: 'C109',
      subjectName: 'Level C English ("My Book of English" · C109)',
      mappedNiosCategory: 'English',
      rowCategory: 'read',
      dailyTopics: [
        'Literary Prose & Biographical Sketches ("My Book of English" C109)',
        'Grammar Mastery: Active/Passive Voice & Direct/Indirect Speech (C109)',
        'Poetry Appreciation, Clauses, Modals & Error Correction (C109)',
        'Formal Letter, Notice Writing & Structured Essay Composition (C109)',
        'Unseen Passage Note-Making, Precis & Oral Debate Practice (C109)',
      ],
    },
    evsOrScienceBlueprint: {
      obeCode: 'C105',
      subjectName: 'Level C Science & Technology (C105)',
      mappedNiosCategory: 'Science & Technology',
      rowCategory: 'learn',
      dailyTopics: [
        'Chemistry (C105): Atomic Structure, Elements, Acids, Bases & Salts',
        'Physics (C105): Force, Pressure, Friction & Laws of Motion',
        'Physics (C105): Light Reflection/Refraction, Sound & Electric Circuits',
        'Biology (C105): Cell Organelles, Microorganisms & Human Physiology',
        'Environment (C105): Biodiversity Conservation, Metals & Renewable Energy',
      ],
    },
    socialOrSecondCoreBlueprint: {
      obeCode: 'C102',
      subjectName: 'Level C Social Science (C102)',
      mappedNiosCategory: 'Social Science',
      rowCategory: 'read',
      dailyTopics: [
        'History (C102): Harappan & Mauryan Empires to Medieval Synthesis',
        'History (C102): 1857 Uprising, Social Reformers & Freedom Struggle',
        'Geography (C102): Lithosphere, Monsoon Climate, Agriculture & Minerals',
        'Civics (C102): Indian Constitution, Fundamental Rights & Parliament',
        'Economics (C102): Rural/Urban Livelihoods, Markets & Public Facilities',
      ],
    },
    computerSkillsBlueprint: {
      obeCode: 'C104',
      subjectName: 'Level C Basic Computer Skills & TMA Lab (C104)',
      mappedNiosCategory: 'Data Entry / Coding',
      rowCategory: 'write',
      dailyTopics: [
        'Computer C104: Spreadsheets (Excel/Calc) — Formulas (SUM, AVERAGE, IF)',
        'Maths C103 & Science C105 Numerical Problem Set & Lab Record',
        'Computer C104: Creating Data Charts & Slide Presentations (Impress/PPT)',
        'Social Science C102 Map Work & Civics Case-Study Essay',
        'Computer C104: Document Publishing, Mail Merge & Cyber Safety',
      ],
    },
    iktDiscoveryBlueprint: {
      obeCode: 'C145/C146',
      subjectName: 'Level C Vijnana, Veda & Sanskrit (C145/C146 · C116)',
      mappedNiosCategory: 'Hindi / Marathi',
      rowCategory: 'discover',
      dailyTopics: [
        'Vijnana (C146): Mathematical Legacy of Aryabhata, Brahmagupta & Bhaskara',
        'Sanskrit (C116): Sandhi, Samasa & Selections from Hitopadesha',
        'Vijnana (C146): Ancient Indian Metallurgy (Iron Pillar) & Sushruta Surgery',
        'Veda (C145): Six Vedangas & Taittiriya Upanishad Convocation Ethics',
        'Sanskrit (C116): Unseen Passage & Short Composition in Sanskrit',
      ],
    },
    yogaAndVocationalBlueprint: {
      obeCode: 'C147/C149',
      subjectName: 'Level C Ashtanga Yoga & Vocational Skills (C147 / C149 / C106)',
      mappedNiosCategory: 'Art & Culture',
      rowCategory: 'play',
      dailyTopics: [
        'Yoga (C147): Ashtanga Yoga Limbs, Sarvangasana & Nadi Shodhana',
        'Vocational (C106/C149): Garment Pattern Drafting & Stitching Basics',
        'Yoga (C147): Kapalabhati, Bhramari & Adolescent Focus Meditation',
        'Vocational (C149): Household LED Circuit & Solar Lamp Kit Assembly',
        'Vocational (C149): Financial Literacy, Budgeting & Costing Log',
      ],
    },
    saturdayProjectTitle:
      'Level C Weekend Project: Microscope Slide & Electric Circuit Maker Lab (C105 / C149)',
    saturdayProjectNotes:
      'Middle-school Science practical portfolio and solar/LED circuit build (no drills on weekends)',
    sundayProjectTitle:
      'Level C Weekend Project: Constitutional Civics Audit & Financial Budget Studio (C102 / C103)',
    sundayProjectNotes:
      'Applied Level C Social Science & Commercial Maths project for Class X readiness',
  },

  SECONDARY_10: {
    stageCode: 'SECONDARY_10',
    shortBadge: 'NIOS Secondary (Class 10)',
    fullTitle: 'NIOS Secondary Course (Class IX–X Board Certification Track)',
    formalEquivalent: 'Formal Class X Board Equivalent (Ages 14–16)',
    coreSubjectNames: [
      'Mathematics (NIOS 211)',
      'Science & Technology (NIOS 212)',
      'English (NIOS 202)',
      'Social Science (NIOS 213)',
      'Data Entry / Coding (NIOS 229)',
    ],
    iktAndVocationalNames: [
      'Business Studies / Economics (NIOS 214/215)',
      'Indian Culture & Heritage (NIOS 223)',
      'Painting & Portfolio Art (NIOS 225)',
      'Hindi / Marathi (NIOS 201/204)',
    ],
    morningMathBlueprint: {
      obeCode: 'NIOS 211',
      subjectName: 'NIOS Secondary Mathematics (211)',
      mappedNiosCategory: 'Mathematics',
      rowCategory: 'learn',
      dailyTopics: [
        'Number Systems, Surds & Polynomials (NIOS 211)',
        'Linear & Quadratic Equations + Arithmetic Progressions (NIOS 211)',
        'Trigonometry & Coordinate Geometry (NIOS 211)',
        'Circles, Constructions & Mensuration Volumes (NIOS 211)',
        'Statistics, Probability & Board Past-Paper Drills (NIOS 211)',
      ],
    },
    morningLangBlueprint: {
      obeCode: 'NIOS 202',
      subjectName: 'NIOS Secondary English (202)',
      mappedNiosCategory: 'English',
      rowCategory: 'read',
      dailyTopics: [
        'Prose & Poetry Critical Analysis (NIOS 202)',
        'Advanced Grammar, Synthesis & Transformation (NIOS 202)',
        'Unseen Comprehension & Summary Writing (NIOS 202)',
        'Formal Reports, Official Letters & Article Writing (NIOS 202)',
        'TMA Draft Review & Timed Section-A Reading (NIOS 202)',
      ],
    },
    evsOrScienceBlueprint: {
      obeCode: 'NIOS 212',
      subjectName: 'NIOS Science & Technology (212)',
      mappedNiosCategory: 'Science & Technology',
      rowCategory: 'learn',
      dailyTopics: [
        'Chemical Reactions, Periodic Table & Carbon Compounds (NIOS 212)',
        'Laws of Motion, Gravitation, Work & Energy (NIOS 212)',
        'Electricity, Magnetic Effects & Light Optics (NIOS 212)',
        'Life Processes, Control/Coordination & Genetics (NIOS 212)',
        'Practical Lab Manual Record & Viva Preparation (NIOS 212)',
      ],
    },
    socialOrSecondCoreBlueprint: {
      obeCode: 'NIOS 213',
      subjectName: 'NIOS Social Science (213)',
      mappedNiosCategory: 'Social Science',
      rowCategory: 'read',
      dailyTopics: [
        'Modern World & Indian Nationalism (NIOS 213)',
        'Resources, Agriculture & Manufacturing Industries of India (NIOS 213)',
        'Constitutional Democracy, Judiciary & Electoral Politics (NIOS 213)',
        'Indian Economy, Money, Credit & Globalisation (NIOS 213)',
        'Map Marking & 20% Internal TMA Portfolio (NIOS 213)',
      ],
    },
    computerSkillsBlueprint: {
      obeCode: 'NIOS 229',
      subjectName: 'Data Entry Operations & TMA Writing (NIOS 229)',
      mappedNiosCategory: 'Data Entry / Coding',
      rowCategory: 'write',
      dailyTopics: [
        'Spreadsheets & Formula Automation Practical (NIOS 229)',
        'Mathematics 211 Timed Problem Set & TMA Solutions',
        'Word Processing, Mail Merge & Presentation Design (NIOS 229)',
        'Science 212 Practical Journal Diagrams & Observations',
        'Full-Length NIOS Past Paper Section Practice',
      ],
    },
    iktDiscoveryBlueprint: {
      obeCode: 'NIOS 215/223',
      subjectName: 'Economics, Business & Indian Heritage (NIOS 215 / 223)',
      mappedNiosCategory: 'Business / Economics',
      rowCategory: 'discover',
      dailyTopics: [
        'Economics (215): Micro & Macro Demand/Supply Fundamentals',
        'Hindi / Marathi (201/204): Literature & Official Correspondence',
        'Indian Culture & Heritage (223): Philosophy, Architecture & Arts',
        'Business Studies (214): Banking, Insurance & Entrepreneurship',
        'Board Exam Strategy & Self-Assessment Audit',
      ],
    },
    yogaAndVocationalBlueprint: {
      obeCode: 'NIOS 225',
      subjectName: 'Portfolio Art, Fitness & Exam Mindfulness',
      mappedNiosCategory: 'Art & Culture',
      rowCategory: 'play',
      dailyTopics: [
        'Morning Conditioning, Pranayama & Focus Breathwork',
        'Painting & Design Portfolio (NIOS 225): Composition Study',
        'Outdoor Sports, Mobility & Postural Reset',
        'Practical Skill Project & Maker Documentation',
        'Weekly TMA Submission Checklist & Restorative Yoga',
      ],
    },
    saturdayProjectTitle:
      'Secondary Weekend Project: NIOS Science 212 Practical Lab & TMA Studio',
    saturdayProjectNotes:
      'Hands-on Physics/Chemistry/Biology practical manual experiments and TMA portfolio',
    sundayProjectTitle:
      'Secondary Weekend Project: Mock Paper Review & Economics Case Study',
    sundayProjectNotes:
      'Stress-free diagnostic review and project documentation (no weekday-style drills)',
  },
};

export interface StageSubjectItem {
  code: string;
  name: string;
  label: string; // Canonical stored string e.g. "Environmental Studies (B102)"
  group: ObeSubjectGroupKey;
  note?: string;
  /**
   * Languages only: whether NIOS publishes a study book for this language at this level.
   * A language book is written in that language (e.g. the Hindi book is in Hindi), so it is not
   * part of the English-medium material; languages without a NIOS book use the family's own material.
   */
  bookNote?: string;
}

/**
 * NIOS exemplar study books for Group 1 languages (OBE Prospectus 2026-27, Table 2, "*" =
 * "Exemplar SLM is available in respective language"): Hindi, Sanskrit and Sindhi at Levels A, B
 * and C; English at Level C only (C109).
 */
export function languageBookNote(languageName: string, levelKey: ObeProspectusLevelKey): string {
  const inLanguage = ['Hindi', 'Sanskrit', 'Sindhi'];
  if (inLanguage.includes(languageName)) return `NIOS book in ${languageName}`;
  if (languageName === 'English' && levelKey === 'C') return 'NIOS book in English';
  return 'No NIOS book · use your own material';
}

export interface StageSubjectGroup {
  key: ObeSubjectGroupKey;
  title: string;
  ruleHint: string;
  subjects: StageSubjectItem[];
  /** Additional official subjects in this group (expandable in the quiz UI) */
  moreSubjects?: StageSubjectItem[];
}

const FEATURED_OBE_LANGUAGE_NAMES = ['English', 'Hindi', 'Marathi', 'Sanskrit'];
const FEATURED_OBE_PREVOCATIONAL_NAMES = [
  'Vocational Skills',
  'Art and Craft',
  'Painting',
  'Toy Making',
  'Cutting, Tailoring and Dress Making',
  'Food Processing',
];

const SECONDARY_10_GROUPS: StageSubjectGroup[] = [
  {
    key: 'GROUP_1',
    title: 'Group 1 · Languages',
    ruleHint: 'Pick 1–2 languages (English, Hindi, Marathi, or Sanskrit)',
    subjects: [
      { code: '202', name: 'English', label: 'English (202)', group: 'GROUP_1' },
      { code: '201', name: 'Hindi', label: 'Hindi (201)', group: 'GROUP_1' },
      { code: '204', name: 'Marathi', label: 'Marathi (204)', group: 'GROUP_1' },
      {
        code: '209',
        name: 'Sanskrit Sahitya & Vyakarana',
        label: 'Sanskrit Sahitya & Vyakarana (209)',
        group: 'GROUP_1',
      },
    ],
  },
  {
    key: 'GROUP_2',
    title: 'Group 2 · Core Academic & Practical Subjects',
    ruleHint: 'Core Class X Board SLMs & Digital Practical / IKT subjects',
    subjects: [
      { code: '211', name: 'Mathematics', label: 'Mathematics (211)', group: 'GROUP_2' },
      {
        code: '212',
        name: 'Science & Technology',
        label: 'Science & Technology (212)',
        group: 'GROUP_2',
        note: 'With Practical Lab',
      },
      { code: '213', name: 'Social Science', label: 'Social Science (213)', group: 'GROUP_2' },
      {
        code: '229',
        name: 'Data Entry Operations',
        label: 'Data Entry Operations (229)',
        group: 'GROUP_2',
        note: '60% Practical',
      },
      {
        code: '223',
        name: 'Indian Culture & Heritage',
        label: 'Indian Culture & Heritage (223)',
        group: 'GROUP_2',
        note: 'IKT Track',
      },
    ],
  },
  {
    key: 'GROUP_3',
    title: 'Group 3 · Vocational, Commerce & Practical Electives',
    ruleHint: 'High-scoring practical, life-skills & commerce electives',
    subjects: [
      {
        code: '225',
        name: 'Painting & Portfolio Studio',
        label: 'Painting & Portfolio Studio (225)',
        group: 'GROUP_3',
        note: '70% Practical',
      },
      {
        code: '216',
        name: 'Home Science & Applied Life Skills',
        label: 'Home Science & Applied Life Skills (216)',
        group: 'GROUP_3',
      },
      {
        code: '215',
        name: 'Business Studies & Micro-Enterprise',
        label: 'Business Studies & Micro-Enterprise (215)',
        group: 'GROUP_3',
      },
    ],
  },
];

function stageCodeToObeKey(stageCode: ObeStageCode): ObeProspectusLevelKey | null {
  if (stageCode === 'LEVEL_A') return 'A';
  if (stageCode === 'LEVEL_B') return 'B';
  if (stageCode === 'LEVEL_C') return 'C';
  return null;
}

/**
 * Returns the exact NIOS Curriculum Map 3-Group subject structure for a given learning stage
 * (`LEVEL_A`, `LEVEL_B`, `LEVEL_C`, or `SECONDARY_10`), directly backed by the official
 * NIOS OBE Prospectus 2026–27 catalog and Secondary Class X curriculum map.
 */
export function getStageSubjectGroups(stageCode: ObeStageCode): StageSubjectGroup[] {
  const obeKey = stageCodeToObeKey(stageCode);
  if (!obeKey) {
    return SECONDARY_10_GROUPS;
  }

  const rule = OBE_LEVEL_SCHEME_RULES[obeKey];

  // Group 1: 23 Official Languages (featured 4 shown immediately; remaining 19 expandable)
  const allLanguages: StageSubjectItem[] = OBE_GROUP1_LANGUAGES.map(
    (subj): StageSubjectItem | null => {
      const code = getSubjectCodeForLevel(subj, obeKey);
      if (!code) return null;
      return {
        code,
        name: subj.name,
        label: `${subj.name} (${code})`,
        group: 'GROUP_1',
        ...(subj.slmNote ? { note: subj.slmNote } : {}),
        bookNote: languageBookNote(subj.name, obeKey),
      };
    }
  ).filter((item): item is StageSubjectItem => item !== null);

  const featuredLanguages = FEATURED_OBE_LANGUAGE_NAMES.map((name) =>
    allLanguages.find((l) => l.name === name)
  ).filter((item): item is StageSubjectItem => Boolean(item));
  const moreLanguages = allLanguages.filter(
    (l) => !FEATURED_OBE_LANGUAGE_NAMES.includes(l.name)
  );

  // Group 2: Academic Subjects (6 at Levels A & B with EVS; 7 at Level C with Science & Social Science)
  const academicSubjects: StageSubjectItem[] = OBE_GROUP2_ACADEMIC.map(
    (subj): StageSubjectItem | null => {
      const code = getSubjectCodeForLevel(subj, obeKey);
      if (!code) return null;
      return {
        code,
        name: subj.name,
        label: `${subj.name} (${code})`,
        group: 'GROUP_2',
        ...(subj.slmNote ? { note: subj.slmNote } : {}),
      };
    }
  ).filter((item): item is StageSubjectItem => item !== null);

  // Group 3: 16 Official Pre-Vocational Subjects (featured 6 shown immediately; remaining 10 expandable)
  const allPreVocational: StageSubjectItem[] = OBE_GROUP3_PREVOCATIONAL.map(
    (subj): StageSubjectItem | null => {
      const code = getSubjectCodeForLevel(subj, obeKey);
      if (!code) return null;
      return {
        code,
        name: subj.name,
        label: `${subj.name} (${code})`,
        group: 'GROUP_3',
        ...(subj.slmNote ? { note: subj.slmNote } : {}),
      };
    }
  ).filter((item): item is StageSubjectItem => item !== null);

  const featuredPreVocational = FEATURED_OBE_PREVOCATIONAL_NAMES.map((name) =>
    allPreVocational.find((s) => s.name === name)
  ).filter((item): item is StageSubjectItem => Boolean(item));
  const morePreVocational = allPreVocational.filter(
    (s) => !FEATURED_OBE_PREVOCATIONAL_NAMES.includes(s.name)
  );

  return [
    {
      key: 'GROUP_1',
      title: 'Group 1 · Languages',
      ruleHint: `Pick ${rule.minGroup1Languages}–${rule.maxGroup1Languages} of 23 official NIOS languages`,
      subjects: featuredLanguages,
      moreSubjects: moreLanguages,
    },
    {
      key: 'GROUP_2',
      title: 'Group 2 · Academic Subjects',
      ruleHint:
        obeKey === 'C'
          ? `Min ${rule.minGroup2Academic} required · Science (C105) & Social Science (C102) replace EVS at Level C`
          : `Min ${rule.minGroup2Academic} required · Environmental Studies (EVS) is offered at Levels A & B`,
      subjects: academicSubjects,
    },
    {
      key: 'GROUP_3',
      title: 'Group 3 · Pre-Vocational Subjects',
      ruleHint: rule.allowsAdditionalPreVocational
        ? '16 official skills · 1 compulsory + up to 1 additional optional at Levels B & C'
        : '16 official skills · 1 compulsory Pre-Vocational subject at Level A',
      subjects: featuredPreVocational,
      moreSubjects: morePreVocational,
    },
  ];
}

/**
 * Returns a concise one-line official NIOS subject-scheme summary matching the Curriculum Map.
 */
export function getStageSchemeHint(stageCode: ObeStageCode): string {
  const obeKey = stageCodeToObeKey(stageCode);
  if (!obeKey) {
    return 'NIOS Secondary (Class X) · Min 5, Max 7 subjects across Group 1 Languages, Group 2 Core Academic, and Group 3 Vocational/Practical Electives.';
  }
  const rule = OBE_LEVEL_SCHEME_RULES[obeKey];
  return `NIOS OBE ${rule.levelLabel} (${rule.equivalentClass}) · Min ${rule.minTotalSubjects}, Max ${rule.maxTotalSubjects} subjects: ${rule.minGroup1Languages}–${rule.maxGroup1Languages} Group 1 Languages + Min ${rule.minGroup2Academic} Group 2 Academic + ${rule.minGroup3PreVocational}${rule.maxGroup3PreVocational > rule.minGroup3PreVocational ? `–${rule.maxGroup3PreVocational}` : ''} Group 3 Pre-Vocational.`;
}

/**
 * English is offered at NIOS OBE Level C and Secondary only. At Levels A & B any English
 * subject (including legacy saved labels such as "English (A109)") is dropped from the timetable.
 */
export function isSubjectExcludedForStage(subject: string, stageCode: ObeStageCode): boolean {
  if (stageCode !== 'LEVEL_A' && stageCode !== 'LEVEL_B') return false;
  return /english|phonics|\b[AB]109\b|\b[AB]-ENG\b/i.test(subject);
}

/** Labels carrying an official NIOS code, e.g. "Hindi (A101)" or "English (202)" — never custom subjects. */
const OFFICIAL_CODED_SUBJECT_LABEL = /\((?:[ABC]\d{3}|NIOS \d{3}|\d{3})\)\s*$/i;

/**
 * Returns canonical default comfortable subjects for Parent A and Parent B for a given stage.
 */
export function getDefaultParentSubjectsForStage(stageCode: ObeStageCode): {
  parentA: string[];
  parentB: string[];
} {
  if (stageCode === 'LEVEL_A') {
    return {
      parentA: ['Hindi (A101)', 'Environmental Studies (A102)', 'Sanskrit (A116)'],
      parentB: ['Mathematics (A103)', 'Basic Computer Skills (A104)', 'Vocational Skills (A149)'],
    };
  }
  if (stageCode === 'LEVEL_B') {
    return {
      parentA: ['Hindi (B101)', 'Environmental Studies (B102)', 'Sanskrit (B116)'],
      parentB: ['Mathematics (B103)', 'Basic Computer Skills (B104)', 'Vocational Skills (B149)'],
    };
  }
  if (stageCode === 'LEVEL_C') {
    return {
      parentA: ['English (C109)', 'Social Science (C102)', 'Hindi (C101)'],
      parentB: ['Mathematics (C103)', 'Science (C105)', 'Basic Computer Skills (C104)'],
    };
  }
  return {
    parentA: ['English (202)', 'Social Science (213)', 'Hindi (201)'],
    parentB: ['Mathematics (211)', 'Science & Technology (212)', 'Data Entry Operations (229)'],
  };
}

function getAllStageSubjectItems(stageCode: ObeStageCode): StageSubjectItem[] {
  const groups = getStageSubjectGroups(stageCode);
  return groups.flatMap((g) => [...g.subjects, ...(g.moreSubjects || [])]);
}

/**
 * Normalizes a saved or legacy list of subjects (e.g., bare strings like "English",
 * "Social Science", "Hindi / Marathi", or old "OBE202" / cross-stage labels) onto
 * the exact canonical subject labels valid for `stageCode` (plus any explicit `customSubjects`).
 * Legacy subjects that do not exist at `stageCode` (such as "Social Science" on Level A/B)
 * are cleanly omitted instead of appearing as phantom chips that vanish on deselect.
 */
export function normalizeSubjectsForStage(
  rawSubjects: string[] | undefined,
  stageCode: ObeStageCode,
  customSubjects: string[] = [],
  fallbackIfEmpty?: string[]
): string[] {
  const stageItems = getAllStageSubjectItems(stageCode);
  const byLabelLower = new Map<string, string>();
  const byNameLower = new Map<string, string>();
  const byCodeLower = new Map<string, string>();

  for (const item of stageItems) {
    byLabelLower.set(item.label.toLowerCase(), item.label);
    byNameLower.set(item.name.toLowerCase(), item.label);
    byCodeLower.set(item.code.toLowerCase(), item.label);
  }

  const customLowerMap = new Map<string, string>();
  for (const c of customSubjects) {
    const clean = c.trim();
    if (clean) customLowerMap.set(clean.toLowerCase(), clean);
  }

  const findStageLabel = (predicate: (item: StageSubjectItem) => boolean): string | null => {
    const match = stageItems.find(predicate);
    return match ? match.label : null;
  };

  const resolved: string[] = [];
  const pushUnique = (val: string | null) => {
    if (val && !resolved.includes(val)) {
      resolved.push(val);
    }
  };

  for (const raw of rawSubjects || []) {
    const clean = raw.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();

    // 1. Exact canonical label match
    const exactLabel = byLabelLower.get(lower);
    if (exactLabel) {
      pushUnique(exactLabel);
      continue;
    }

    // 2. Exact custom subject match
    const exactCustom = customLowerMap.get(lower);
    if (exactCustom) {
      pushUnique(exactCustom);
      continue;
    }

    // 3. Exact official subject name match (e.g. "Mathematics", "English", "Yoga", "Social Science")
    const exactName = byNameLower.get(lower);
    if (exactName) {
      pushUnique(exactName);
      continue;
    }

    // 4. Match by embedded code suffix (e.g. A103 -> B103 / C103 when switching OBE levels)
    const obeCodeMatch = lower.match(/\b[abc](1\d{2})\b/);
    if (obeCodeMatch) {
      const numericSuffix = obeCodeMatch[1];
      const mappedByNum = findStageLabel((i) => i.code.toLowerCase().endsWith(numericSuffix));
      if (mappedByNum) {
        pushUnique(mappedByNum);
        continue;
      }
    }

    // 5. Semantic mapping for legacy strings and cross-stage labels
    if (lower.includes('english') || lower.includes('obe202') || lower.includes('202')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'english'));
      continue;
    }
    if (lower.includes('hindi') && lower.includes('marathi')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'hindi'));
      continue;
    }
    if (lower.includes('hindi')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'hindi'));
      continue;
    }
    if (lower.includes('marathi')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'marathi'));
      continue;
    }
    if (lower.includes('sanskrit')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('sanskrit')));
      continue;
    }
    if (lower.includes('math') || lower.includes('obe209')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'mathematics'));
      continue;
    }
    if (lower.includes('environmental') || lower.includes('evs') || lower.includes('obe203')) {
      // EVS exists at Levels A & B; when moving to Level C / Secondary 10, map to Science
      const evsOrScience =
        findStageLabel((i) => i.name.toLowerCase().includes('environmental')) ||
        findStageLabel((i) => i.name.toLowerCase().startsWith('science'));
      pushUnique(evsOrScience);
      continue;
    }
    if (lower.includes('social science') || lower.includes('social studies')) {
      // Social Science only exists at Level C and Secondary Class 10 (not Level A/B)
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'social science'));
      continue;
    }
    if (lower.includes('science')) {
      // Science exists at Level C / Secondary 10; at Level A/B map to Environmental Studies
      const scienceOrEvs =
        findStageLabel((i) => i.name.toLowerCase().startsWith('science')) ||
        findStageLabel((i) => i.name.toLowerCase().includes('environmental'));
      pushUnique(scienceOrEvs);
      continue;
    }
    if (
      lower.includes('computer') ||
      lower.includes('data entry') ||
      lower.includes('coding') ||
      lower.includes('obe204')
    ) {
      pushUnique(
        findStageLabel(
          (i) =>
            i.name.toLowerCase().includes('computer') ||
            i.name.toLowerCase().includes('data entry')
        )
      );
      continue;
    }
    if (lower.includes('vijnana') || lower.includes('obe213')) {
      pushUnique(
        findStageLabel(
          (i) =>
            i.name.toLowerCase().includes('vijnana') ||
            i.name.toLowerCase().includes('indian culture')
        )
      );
      continue;
    }
    if (lower.includes('veda')) {
      pushUnique(
        findStageLabel(
          (i) =>
            i.name.toLowerCase() === 'veda' ||
            i.name.toLowerCase().includes('indian culture')
        )
      );
      continue;
    }
    if (lower.includes('indian culture') || lower.includes('heritage')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('indian culture')));
      continue;
    }
    if (lower.includes('yoga')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase() === 'yoga'));
      continue;
    }
    if (lower.includes('vocational')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('vocational')));
      continue;
    }
    if (lower.includes('painting')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('painting')));
      continue;
    }
    if (lower.includes('home science')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('home science')));
      continue;
    }
    if (lower.includes('business') || lower.includes('economics')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('business')));
      continue;
    }
    if (lower.includes('tailoring')) {
      pushUnique(findStageLabel((i) => i.name.toLowerCase().includes('tailoring')));
      continue;
    }

    // 6. Fallback prefix match against any official subject name for this stage (covers all 23 languages & 16 pre-vocational)
    const matchedOfficial = stageItems.find(
      (i) => lower === i.code.toLowerCase() || lower.startsWith(`${i.name.toLowerCase()} (`)
    );
    if (matchedOfficial) {
      pushUnique(matchedOfficial.label);
    }
  }

  if (resolved.length === 0 && fallbackIfEmpty && fallbackIfEmpty.length > 0) {
    return [...fallbackIfEmpty];
  }

  return resolved;
}

/**
 * Returns all canonical NIOS subject selection options for a given stage
 * (`LEVEL_A`, `LEVEL_B`, `LEVEL_C`, or `SECONDARY_10`), backed by the official
 * Curriculum Map 3-group catalog, merged with any custom subjects added by the parent.
 */
export function getLevelSubjectOptions(
  stageCode: ObeStageCode,
  customSubjects: string[] = []
): string[] {
  const stageLabels = getAllStageSubjectItems(stageCode).map((item) => item.label);
  const merged = [...stageLabels];
  for (const custom of customSubjects) {
    const clean = custom.trim();
    if (clean && !merged.some((m) => m.toLowerCase() === clean.toLowerCase())) {
      merged.push(clean);
    }
  }
  return merged;
}

/**
 * Checks whether a parent's selected subject string (either a level-specific subject like
 * "Mathematics (B103)" or a generic subject like "Mathematics" or a custom subject) matches
 * an OBE Level blueprint. Supports official 2026–27 Prospectus codes (101–149), Secondary codes
 * (201–229), and legacy codes (-ENG, 148, OBE2xx).
 */
export function doesSubjectSelectionMatchBlueprint(
  selectedSubjects: string[],
  blueprint: ObeLevelSubjectBlueprint
): boolean {
  if (!selectedSubjects || selectedSubjects.length === 0) return false;
  const bpName = blueprint.subjectName.toLowerCase();
  const bpCode = blueprint.obeCode.toLowerCase();
  const bpCat = blueprint.mappedNiosCategory.toLowerCase();

  return selectedSubjects.some((raw) => {
    const s = raw.trim().toLowerCase();
    if (!s) return false;
    if (s === bpCat || s === bpName || s.includes(bpCode)) return true;
    if (bpName.includes(s) || s.includes(bpCat)) return true;
    if (
      (s.includes('math') && bpCat.includes('math')) ||
      ((s.includes('english') || s.includes('-eng') || s.includes('109') || s.includes('(202)')) &&
        bpCat.includes('english')) ||
      ((s.includes('evs') ||
        s.includes('environmental') ||
        (s.includes('science') && !s.includes('social science') && !s.includes('home science'))) &&
        (bpCat.includes('science') || bpName.includes('evs') || bpName.includes('environmental'))) ||
      ((s.includes('social science') || s.includes('(c102)') || s.includes('(213)')) &&
        (bpCat.includes('social') || bpName.includes('social'))) ||
      ((s.includes('computer') ||
        s.includes('coding') ||
        s.includes('data entry') ||
        s.includes('(229)')) &&
        (bpCat.includes('data entry') || bpName.includes('computer'))) ||
      ((s.includes('business') ||
        s.includes('economics') ||
        s.includes('indian culture') ||
        s.includes('(215)') ||
        s.includes('(223)')) &&
        (bpCat.includes('business') || bpName.includes('economics') || bpName.includes('heritage'))) ||
      ((s.includes('veda') ||
        s.includes('vijnana') ||
        s.includes('sanskrit') ||
        s.includes('116') ||
        s.includes('148') ||
        s.includes('(209)') ||
        s.includes('hindi') ||
        s.includes('marathi') ||
        s.includes('101') ||
        s.includes('111') ||
        s.includes('(201)') ||
        s.includes('(204)')) &&
        (bpCat.includes('hindi') || bpName.includes('vijnana') || bpName.includes('sanskrit'))) ||
      ((s.includes('yoga') ||
        s.includes('vocational') ||
        s.includes('art') ||
        s.includes('painting') ||
        s.includes('tailoring') ||
        s.includes('craft') ||
        s.includes('toy making') ||
        s.includes('bakery') ||
        s.includes('food processing') ||
        s.includes('home science') ||
        s.includes('(216)') ||
        s.includes('(225)')) &&
        (bpCat.includes('art') || bpName.includes('yoga') || bpName.includes('vocational')))
    ) {
      return true;
    }
    return false;
  });
}

export type BudgetBand = 'low' | 'mid' | 'high';

export type LearningRhythm = 'steady_daily' | 'short_sprints' | 'project_weekend';
export type PeakEnergyWindow = 'morning' | 'afternoon' | 'evening';

export type HelperRole = 'grandparent' | 'relative' | 'guardian' | 'tutor' | 'pod';

export interface ParentScheduleInput {
  enabled: boolean; // For Parent B, false means single-parent household or unavailable
  label: string; // e.g., "Parent A" or "Parent B"
  jobType: JobType;
  workDays: DayOfWeek[];
  workStart: string; // "HH:MM" 24-hour format e.g. "09:00"
  workEnd: string; // "HH:MM" e.g. "18:00" (supports overnight shifts e.g. "18:00" to "02:30")
  commuteMinutes: number; // One-way commute minutes in Mumbai
  sleepStart: string; // "HH:MM" e.g. "23:00" or "03:00" for US-shift parent
  sleepEnd: string; // "HH:MM" e.g. "06:30" or "11:00" for US-shift parent
  subjectsComfortable: NiosSubject[];
  // Separate flags stored in `public.guardian` table (distinct from `public.users`)
  isParent?: boolean;
  isRelative?: boolean;
  isGuardian?: boolean;
  isAccountUser?: boolean;
}

export interface HelperAvailability {
  id: string;
  role: HelperRole;
  label: string;
  days: DayOfWeek[];
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  subjectsSupported?: NiosSubject[];
  // Separate flags stored in `public.guardian` table
  isParent?: boolean;
  isRelative?: boolean;
  isGuardian?: boolean;
}

export interface ChildFixedActivity {
  id: string;
  title: string; // e.g. "Cricket Coaching at Shivaji Park", "Tabla Class"
  days: DayOfWeek[];
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
}

export type StartingPathway = 'direct_start' | 'school_transition';

export interface QuizInput {
  parentA: ParentScheduleInput;
  parentB: ParentScheduleInput;
  helpers: HelperAvailability[];
  childActivities: ChildFixedActivity[];
  targetNiosYear: number;
  budgetBand: BudgetBand;
  learningRhythm?: LearningRhythm; // Q10 Part A: Steady Daily, Short Focus Sprints, or Project & Weekend-Heavy
  peakEnergyWindow?: PeakEnergyWindow; // Q10 Part B: Morning, Afternoon, or Evening peak focus window
  childAgeYears?: number; // Age 5-16 (drives Age-Band Table, OBE Level & under-10 45m cap)
  childName?: string;
  childDateOfBirth?: string;
  childClassLevel?: string;
  startingPathway?: StartingPathway;
  customSubjects?: string[]; // Custom subjects added by parent for the child's timetable
  activeWeekNumber?: number; // Active weekend/weekday rotation week (1..52)
  targetSyllabusWeeks?: number; // Parent-selected total weeks to complete the full syllabus
}

export type AgeBandKey = '5-7' | '8-10' | '11-13' | '14-16';

export interface AgeBandConfig {
  band: AgeBandKey;
  obeStageCode: ObeStageCode;
  obeLevelShortLabel: string;
  minHoursPerDay: number;
  maxHoursPerDay: number;
  targetDailyMinutes: number;
  parentLedShare: number; // 0.70, 0.50, 0.30, 0.15
  maxBlockMinutes: number; // 45 for under-10s; 60 for 10+
}

export const AGE_BAND_CONFIGS: Record<
  AgeBandKey,
  Omit<AgeBandConfig, 'maxBlockMinutes'>
> = {
  '5-7': {
    band: '5-7',
    obeStageCode: 'LEVEL_A',
    obeLevelShortLabel: 'NIOS OBE Level A (Classes 1–3)',
    minHoursPerDay: 1.5,
    maxHoursPerDay: 2.0,
    targetDailyMinutes: 105, // 1.75h/day (7 x 15m slots)
    parentLedShare: 0.7,
  },
  '8-10': {
    band: '8-10',
    obeStageCode: 'LEVEL_B',
    obeLevelShortLabel: 'NIOS OBE Level B (Classes 4–5)',
    minHoursPerDay: 2.0,
    maxHoursPerDay: 3.0,
    targetDailyMinutes: 150, // 2.5h/day (10 x 15m slots)
    parentLedShare: 0.5,
  },
  '11-13': {
    band: '11-13',
    obeStageCode: 'LEVEL_C',
    obeLevelShortLabel: 'NIOS OBE Level C (Classes 6–8)',
    minHoursPerDay: 3.0,
    maxHoursPerDay: 4.0,
    targetDailyMinutes: 210, // 3.5h/day (14 x 15m slots)
    parentLedShare: 0.3,
  },
  '14-16': {
    band: '14-16',
    obeStageCode: 'SECONDARY_10',
    obeLevelShortLabel: 'NIOS Secondary (Class 10)',
    minHoursPerDay: 4.0,
    maxHoursPerDay: 5.0,
    targetDailyMinutes: 270, // 4.5h/day (18 x 15m slots)
    parentLedShare: 0.15,
  },
};

/**
 * Resolves the child's NIOS OBE Stage (`LEVEL_A`, `LEVEL_B`, `LEVEL_C`, or `SECONDARY_10`)
 * from their age and/or selected class level string.
 */
export function resolveObeStageCode(
  ageYears: number,
  classLevel?: string
): ObeStageCode {
  if (classLevel) {
    if (classLevel.includes('Level A') || classLevel.includes('1 – 3')) {
      return 'LEVEL_A';
    }
    if (classLevel.includes('Level B') || classLevel.includes('4 – 5')) {
      return 'LEVEL_B';
    }
    if (classLevel.includes('Level C') || classLevel.includes('6 – 8')) {
      return 'LEVEL_C';
    }
    if (classLevel.includes('Secondary') || classLevel.includes('10')) {
      return 'SECONDARY_10';
    }
  }
  const clamped = Math.max(5, Math.min(16, Math.round(ageYears)));
  if (clamped <= 7) return 'LEVEL_A';
  if (clamped <= 10) return 'LEVEL_B';
  if (clamped <= 13) return 'LEVEL_C';
  return 'SECONDARY_10';
}

/**
 * Step 2 Helper: Returns the focused hours, parent-led share, OBE stage code, and block duration cap
 * for a given child age. Under-10s strictly cap blocks at 45 minutes.
 */
export function getAgeBandConfig(
  ageYears: number,
  classLevel?: string
): AgeBandConfig {
  const clampedAge = Math.max(5, Math.min(16, Math.round(ageYears)));
  const stageCode = resolveObeStageCode(clampedAge, classLevel);

  let bandKey: AgeBandKey = '8-10';
  if (stageCode === 'LEVEL_A' || clampedAge <= 7) bandKey = '5-7';
  else if (stageCode === 'LEVEL_B' || clampedAge <= 10) bandKey = '8-10';
  else if (stageCode === 'LEVEL_C' || clampedAge <= 13) bandKey = '11-13';
  else bandKey = '14-16';

  const base = AGE_BAND_CONFIGS[bandKey];
  return {
    ...base,
    obeStageCode: stageCode,
    obeLevelShortLabel: OBE_STAGE_CURRICULUM_MAP[stageCode].shortBadge,
    maxBlockMinutes: clampedAge < 10 ? 45 : 60,
  };
}

/**
 * Infers child's age in years from YYYY-MM-DD birth date or NIOS class level string
 */
export function inferChildAgeYears(
  dateOfBirth?: string,
  classLevel?: string,
  explicitAge?: number
): number {
  if (typeof explicitAge === 'number' && explicitAge >= 5 && explicitAge <= 18) {
    return explicitAge;
  }
  if (dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    const birthYear = parseInt(dateOfBirth.slice(0, 4), 10);
    const currentYear = 2026;
    const computed = currentYear - birthYear;
    if (computed >= 5 && computed <= 17) {
      return computed;
    }
  }
  if (classLevel) {
    if (classLevel.includes('Level A') || classLevel.includes('1 – 3')) return 7;
    if (classLevel.includes('Level B') || classLevel.includes('4 – 5')) return 9;
    if (classLevel.includes('Level C') || classLevel.includes('6 – 8')) return 12;
    if (classLevel.includes('Secondary') || classLevel.includes('10')) return 15;
  }
  return 9; // Default to 9 yrs (OBE Level B, under-10 45m cap active)
}

export type SlotRole = 'parent_a' | 'parent_b' | 'helper' | 'self_study' | 'activity';

export type TimetableBlockType =
  | 'drill'
  | 'independent'
  | 'project'
  | 'buffer'
  | 'activity';

/**
 * Canonical Timetable Block / Slot output
 * Contains both the specification fields (`day, start, end, subject, ledBy, type`)
 * and OBE Level metadata (`obeCode, rowCategory,obeStageCode`) + UI compatibility fields.
 */
export interface TimetableSlot {
  id: string;
  day: DayOfWeek;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  startTime: string; // Alias of start for UI compatibility
  endTime: string; // Alias of end for UI compatibility
  durationMinutes: number;
  subject: string;
  obeCode?: string; // e.g., "B103", "B102", "B104", "B147"
  rowCategory?: ScheduleRowCategory; // 'learn' | 'read' | 'write' | 'discover' | 'play'
  ledBy: string;
  mentorLabel: string; // Alias of ledBy for UI compatibility
  type: TimetableBlockType;
  role: SlotRole;
  notes: string;
  pdfUrl?: string;
  lessonTitle?: string;
  weekNumber?: number;
  hasConflict?: boolean;
  conflictReasons?: string[];
}

export type DeliveryModelCode =
  | 'parent_split_shift'
  | 'hybrid_parent_helper'
  | 'pod_tutor_anchored'
  | 'weekend_flex_intensive';

export interface FifteenMinuteCell {
  day: DayOfWeek;
  slotIndex: number; // 0..95 (each is 15 mins)
  startMinute: number; // e.g., 450 for 07:30
  endMinute: number; // e.g., 465 for 07:45
  parentAFree: boolean;
  parentBFree: boolean;
  freeHelperIds: string[];
  childAwake: boolean;
  fixedActivityId: string | null;
  occupiedByBlockId: string | null;
}

export interface ParentNonInterlockAudit {
  parentALabel: string;
  parentABusyWindowSummary: string;
  parentASleepWindowSummary: string;
  parentAOverlapMinutes: number;
  parentBEnabled: boolean;
  parentBLabel: string;
  parentBBusyWindowSummary: string;
  parentBSleepWindowSummary: string;
  parentBOverlapMinutes: number;
  zeroInterlockVerified: boolean;
}

export interface ReadinessEvaluationResult {
  readinessScore: number; // 0 to 100
  deliveryModelCode: DeliveryModelCode;
  deliveryModelTitle: string;
  deliveryModelDescription: string;
  budgetTier: BudgetBand;
  budgetRecommendation: string;
  learningRhythm: LearningRhythm;
  peakEnergyWindow: PeakEnergyWindow;
  rhythmSummaryTitle: string;
  rhythmRecommendation: string;
  reasons: string[]; // 3 concrete reasons explaining the score
  childAgeYears: number;
  obeStageCode: ObeStageCode;
  obeStageTitle: string;
  ageBandConfig: AgeBandConfig;
  oneLineSummary: string; // One-line summary of hours per person
  ruleViolations: string[]; // Empty array when all hard rules pass
  nonInterlockAudit: ParentNonInterlockAudit;
  weeklyStats: {
    parentAHours: number;
    parentBHours: number;
    helperHours: number;
    selfStudyHours: number;
    projectAndBufferHours: number;
    totalLearningHours: number;
    parentLedPercentage: number;
    coveredCoreSubjectsCount: number;
  };
  weeklyTimetable: TimetableSlot[];
}

/**
 * Converts "HH:MM" to minutes since 00:00 (0..1440)
 */
export function timeToMinutes(timeStr: string): number {
  const parts = timeStr.trim().split(':');
  if (parts.length !== 2) return 0;
  const hours = Math.max(0, Math.min(24, parseInt(parts[0], 10) || 0));
  const mins = Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0));
  return Math.min(1440, hours * 60 + mins);
}

/**
 * Converts minutes since 00:00 back to "HH:MM"
 */
export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)));
  if (clamped === 1440) return '24:00';
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface TimeInterval {
  start: number;
  end: number;
}

/**
 * Checks whether a 15-minute slot `[slotStart, slotEnd)` falls inside a possibly-overnight
 * window `[winStart, winEnd)` (e.g., sleep 23:00 -> 06:30 or night shift 18:00 -> 02:30).
 */
export function isSlotInCyclicWindow(
  slotStart: number,
  slotEnd: number,
  winStart: number,
  winEnd: number
): boolean {
  if (winStart === winEnd) return false;
  if (winEnd > winStart) {
    // Same-day window
    return slotStart < winEnd && slotEnd > winStart;
  } else {
    // Overnight window wrapping past midnight: [winStart, 1440) U [0, winEnd)
    return slotStart < winEnd || slotEnd > winStart;
  }
}

/**
 * Normalizes a parent's work, commute, and sleep windows so 12-hour AM/PM browser time inputs
 * (e.g., entering "09:00" to "06:00" meaning 9:00 AM – 6:00 PM, or "21:00" to "18:00" meaning
 * 9:00 AM – 6:00 PM, or "11:00" meaning 11:00 PM bedtime) or empty workDays never allow
 * a session to be scheduled during a parent's actual working or sleeping hours.
 */
export function normalizeParentScheduleTimes(parent: ParentScheduleInput): {
  workDays: DayOfWeek[];
  workStartMin: number;
  workEndMin: number;
  commuteMin: number;
  sleepStartMin: number;
  sleepEndMin: number;
  workStartStr: string;
  workEndStr: string;
  sleepStartStr: string;
  sleepEndStr: string;
} {
  const workDays: DayOfWeek[] =
    parent.jobType !== 'not_working' && (!parent.workDays || parent.workDays.length === 0)
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
      : parent.workDays || [];

  let workStartMin = timeToMinutes(parent.workStart || '09:30');
  let workEndMin = timeToMinutes(parent.workEnd || '18:00');
  const commuteMin = Math.max(0, parent.commuteMinutes || 0);

  if (parent.jobType !== 'not_working') {
    // Case 1: Morning start (05:00..12:59) + AM end time <= start time (01:00..11:59), e.g., 09:00 to 06:00 -> meant 18:00 (6:00 PM)
    if (
      workStartMin >= 5 * 60 &&
      workStartMin < 13 * 60 &&
      workEndMin >= 1 * 60 &&
      workEndMin < 12 * 60 &&
      workEndMin <= workStartMin
    ) {
      workEndMin += 12 * 60;
    }
    // Case 2: Non-shift daytime job where start was entered as PM (17:00..23:59, e.g., 21:00 for 9:00 AM) and end is afternoon/evening (13:00..22:00, e.g., 18:00)
    else if (
      parent.jobType !== 'shift' &&
      parent.jobType !== 'rotating_duty' &&
      workStartMin >= 17 * 60 &&
      workEndMin >= 13 * 60 &&
      workEndMin <= 22 * 60 &&
      workEndMin <= workStartMin
    ) {
      workStartMin -= 12 * 60;
    }
    // Case 3: Non-shift daytime job where start was entered as 20:00..23:59 (e.g., 21:00 for 9:00 AM) and end as 04:00..09:00 (e.g., 06:00 for 6:00 PM)
    else if (
      parent.jobType !== 'shift' &&
      parent.jobType !== 'rotating_duty' &&
      workStartMin >= 20 * 60 &&
      workEndMin >= 4 * 60 &&
      workEndMin <= 9 * 60
    ) {
      workStartMin -= 12 * 60;
      workEndMin += 12 * 60;
    }
    // Case 4: Identical start and end times -> default to 8.5h shift
    else if (workStartMin === workEndMin) {
      workEndMin = (workStartMin + 8 * 60 + 30) % 1440;
    }
  }

  let sleepStartMin = timeToMinutes(parent.sleepStart || '23:00');
  const sleepEndMin = timeToMinutes(parent.sleepEnd || '06:30');

  // If bedtime was entered as 08:00..12:59 AM (e.g. 10:00 or 11:00 AM instead of 22:00 / 23:00 PM) while wake-up is morning 04:00..10:00
  if (
    sleepStartMin >= 8 * 60 &&
    sleepStartMin < 13 * 60 &&
    sleepEndMin >= 4 * 60 &&
    sleepEndMin <= 10 * 60 &&
    sleepEndMin <= sleepStartMin
  ) {
    sleepStartMin += 12 * 60;
  }

  return {
    workDays,
    workStartMin,
    workEndMin,
    commuteMin,
    sleepStartMin,
    sleepEndMin,
    workStartStr: minutesToTime(workStartMin),
    workEndStr: minutesToTime(workEndMin),
    sleepStartStr: minutesToTime(sleepStartMin),
    sleepEndStr: minutesToTime(sleepEndMin),
  };
}

/**
 * Determines if a parent is free during a specific 15-minute slot `[slotStart, slotEnd)` on `day`.
 * Strictly enforces: NO block in any adult's work, commute, or sleep window (zero interlock).
 */
export function isParentFreeInSlot(
  parent: ParentScheduleInput,
  day: DayOfWeek,
  slotStart: number,
  slotEnd: number
): boolean {
  if (!parent.enabled) return false;

  const norm = normalizeParentScheduleTimes(parent);

  // 1. Check sleep window on the day itself
  if (isSlotInCyclicWindow(slotStart, slotEnd, norm.sleepStartMin, norm.sleepEndMin)) {
    return false;
  }

  if (parent.jobType === 'not_working') {
    return true;
  }

  const { workDays, workStartMin, workEndMin, commuteMin } = norm;

  // 2. Check work + commute window on working days
  if (workDays.includes(day)) {
    if (workEndMin > workStartMin) {
      // Standard same-day shift (e.g., 09:00 to 18:00):
      // Block the entire continuous interval [max(0, workStart - commute), min(1440, workEnd + commute)]
      const sameDayBusyStart = Math.max(0, workStartMin - commuteMin);
      const sameDayBusyEnd = Math.min(1440, workEndMin + commuteMin);
      if (slotStart < sameDayBusyEnd && slotEnd > sameDayBusyStart) {
        return false;
      }
      // Also directly guard raw [workStartMin, workEndMin]
      if (slotStart < workEndMin && slotEnd > workStartMin) {
        return false;
      }
    } else {
      // Overnight shift wrapping past midnight (e.g., 18:00 to 02:30):
      const busyStart = (workStartMin - commuteMin + 1440) % 1440;
      const busyEnd = (workEndMin + commuteMin) % 1440;
      if (isSlotInCyclicWindow(slotStart, slotEnd, busyStart, busyEnd)) {
        return false;
      }
    }
  }

  // 3. Also check if previous day had an overnight shift (or post-midnight commute) spilling into early morning of `day`
  const dayIdx = DAYS_OF_WEEK.indexOf(day);
  const prevDay = DAYS_OF_WEEK[(dayIdx + 6) % 7];
  if (workDays.includes(prevDay)) {
    if (workEndMin < workStartMin) {
      // Previous day's overnight shift ends at workEndMin + commuteMin on `day`
      const morningSpillEnd = Math.min(1440, workEndMin + commuteMin);
      if (slotStart < morningSpillEnd) {
        return false;
      }
    } else if (workEndMin + commuteMin > 1440) {
      // Same-day late shift whose commute spills past midnight into `day`
      const spillMinutes = workEndMin + commuteMin - 1440;
      if (slotStart < spillMinutes) {
        return false;
      }
    }
  }

  // 4. Also check if next day has an early shift whose morning commute starts before midnight of `day`
  const nextDay = DAYS_OF_WEEK[(dayIdx + 1) % 7];
  if (workDays.includes(nextDay) && workStartMin - commuteMin < 0) {
    const preMidnightStart = 1440 + (workStartMin - commuteMin);
    if (slotEnd > preMidnightStart) {
      return false;
    }
  }

  return true;
}

/**
 * Formats a parent's work + commute window into a human-readable string for the audit banner.
 */
export function formatParentBusyWindowSummary(parent: ParentScheduleInput): string {
  if (!parent.enabled) return 'Not Applicable';
  const norm = normalizeParentScheduleTimes(parent);
  if (parent.jobType === 'not_working' || norm.workDays.length === 0) {
    return 'Full-Time Available (No Office/Commute Lock)';
  }
  const busyStart =
    norm.workEndMin > norm.workStartMin
      ? minutesToTime(Math.max(0, norm.workStartMin - norm.commuteMin))
      : minutesToTime((norm.workStartMin - norm.commuteMin + 1440) % 1440);
  const busyEnd =
    norm.workEndMin > norm.workStartMin
      ? minutesToTime(Math.min(1440, norm.workEndMin + norm.commuteMin))
      : minutesToTime((norm.workEndMin + norm.commuteMin) % 1440);
  return `${busyStart}–${busyEnd} (${norm.workStartStr}–${norm.workEndStr} work ± ${norm.commuteMin}m commute on ${norm.workDays.join(', ')})`;
}

/**
 * Step 1: Build a 7-day grid in 15-minute slots marking who is free.
 * Returns a dictionary keyed by DayOfWeek with 96 FifteenMinuteCell objects per day.
 */
export function buildSevenDayFifteenMinGrid(
  input: QuizInput
): Record<DayOfWeek, FifteenMinuteCell[]> {
  const CHILD_AWAKE_START = 7 * 60; // 07:00
  const CHILD_AWAKE_END = 21 * 60; // 21:00

  const grid = {} as Record<DayOfWeek, FifteenMinuteCell[]>;

  for (const day of DAYS_OF_WEEK) {
    const cells: FifteenMinuteCell[] = [];
    for (let slotIndex = 0; slotIndex < 96; slotIndex++) {
      const startMinute = slotIndex * 15;
      const endMinute = startMinute + 15;
      const childAwake = startMinute >= CHILD_AWAKE_START && endMinute <= CHILD_AWAKE_END;

      // Check fixed child activity
      let fixedActivityId: string | null = null;
      for (const act of input.childActivities || []) {
        if (act?.days?.includes(day)) {
          const actStart = timeToMinutes(act.startTime);
          const actEnd = timeToMinutes(act.endTime);
          if (startMinute < actEnd && endMinute > actStart) {
            fixedActivityId = act.id;
            break;
          }
        }
      }

      // Check helpers free in this 15-min slot
      const freeHelperIds: string[] = [];
      for (const helper of input.helpers || []) {
        if (helper?.days?.includes(day)) {
          const hs = timeToMinutes(helper.startTime);
          const he = timeToMinutes(helper.endTime);
          if (startMinute >= hs && endMinute <= he) {
            freeHelperIds.push(helper.id);
          }
        }
      }

      cells.push({
        day,
        slotIndex,
        startMinute,
        endMinute,
        parentAFree: isParentFreeInSlot(input.parentA, day, startMinute, endMinute),
        parentBFree: isParentFreeInSlot(input.parentB, day, startMinute, endMinute),
        freeHelperIds,
        childAwake,
        fixedActivityId,
        occupiedByBlockId: fixedActivityId ? `act-${day}-${fixedActivityId}` : null,
      });
    }
    grid[day] = cells;
  }

  return grid;
}

/**
 * Legacy helper preserved for unit test / component compatibility:
 * Returns contiguous free awake intervals for a parent on a given day within [07:30..21:00].
 */
export function getParentFreeWindowsForDay(
  parent: ParentScheduleInput,
  day: DayOfWeek
): TimeInterval[] {
  if (!parent.enabled) return [];
  const CHILD_DAY_START = 7 * 60 + 30; // 07:30
  const CHILD_DAY_END = 21 * 60; // 21:00

  const freeSlots: number[] = [];
  for (let m = CHILD_DAY_START; m < CHILD_DAY_END; m += 15) {
    if (isParentFreeInSlot(parent, day, m, m + 15)) {
      freeSlots.push(m);
    }
  }

  const intervals: TimeInterval[] = [];
  for (const s of freeSlots) {
    if (intervals.length === 0 || intervals[intervals.length - 1].end !== s) {
      intervals.push({ start: s, end: s + 15 });
    } else {
      intervals[intervals.length - 1].end = s + 15;
    }
  }
  return intervals.filter((w) => w.end - w.start >= 30);
}

/**
 * Infers a schedule row category ('learn' | 'read' | 'write' | 'discover' | 'play')
 * for any block if not explicitly provided.
 */
export function inferBlockRowCategory(block: {
  subject: string;
  type: TimetableBlockType;
  role: SlotRole;
  rowCategory?: ScheduleRowCategory;
}): ScheduleRowCategory {
  if (block.rowCategory) return block.rowCategory;
  const s = block.subject.toLowerCase();
  if (block.type === 'activity' || block.type === 'project' || block.type === 'buffer') {
    return 'play';
  }
  if (s.includes('yoga') || s.includes('vocational') || s.includes('craft') || s.includes('art')) {
    return 'play';
  }
  if (s.includes('math') || s.includes('algebra') || s.includes('geometry') || s.includes('fraction')) {
    return 'learn';
  }
  if (
    s.includes('computer') ||
    s.includes('workbook') ||
    s.includes('tma') ||
    s.includes('spreadsheet') ||
    s.includes('word') ||
    s.includes('data entry') ||
    block.type === 'independent'
  ) {
    return 'write';
  }
  if (
    s.includes('vijnana') ||
    s.includes('veda') ||
    s.includes('sanskrit') ||
    s.includes('astronomy') ||
    s.includes('social') ||
    s.includes('history') ||
    s.includes('economics')
  ) {
    return 'discover';
  }
  return 'read';
}

/**
 * Helper to create a canonical TimetableSlot
 */
function createBlock(params: {
  id: string;
  day: DayOfWeek;
  startMinute: number;
  endMinute: number;
  subject: string;
  obeCode?: string;
  rowCategory?: ScheduleRowCategory;
  ledBy: string;
  type: TimetableBlockType;
  role: SlotRole;
  notes: string;
  pdfUrl?: string;
  lessonTitle?: string;
  weekNumber?: number;
}): TimetableSlot {
  const start = minutesToTime(params.startMinute);
  const end = minutesToTime(params.endMinute);
  const resolvedCategory = inferBlockRowCategory({
    subject: params.subject,
    type: params.type,
    role: params.role,
    rowCategory: params.rowCategory,
  });
  return {
    id: params.id,
    day: params.day,
    start,
    end,
    startTime: start,
    endTime: end,
    durationMinutes: params.endMinute - params.startMinute,
    subject: params.subject,
    obeCode: params.obeCode,
    rowCategory: resolvedCategory,
    ledBy: params.ledBy,
    mentorLabel: params.ledBy,
    type: params.type,
    role: params.role,
    notes: params.notes,
    pdfUrl: params.pdfUrl,
    lessonTitle: params.lessonTitle,
    weekNumber: params.weekNumber,
    hasConflict: false,
    conflictReasons: [],
  };
}

/**
 * Finds the first contiguous run of `slotsNeeded` 15-minute cells on `day`
 * within `[minMinute, maxMinute]` satisfying `predicate`.
 */
function findContiguousRun(
  dayCells: FifteenMinuteCell[],
  slotsNeeded: number,
  minMinute: number,
  maxMinute: number,
  predicate: (cell: FifteenMinuteCell) => boolean
): { startSlot: number; endSlot: number; startMinute: number; endMinute: number } | null {
  let runLength = 0;
  for (let i = 0; i < dayCells.length; i++) {
    const cell = dayCells[i];
    const inRange = cell.startMinute >= minMinute && cell.endMinute <= maxMinute;
    if (inRange && cell.childAwake && !cell.occupiedByBlockId && predicate(cell)) {
      runLength++;
      if (runLength === slotsNeeded) {
        const startSlot = i - slotsNeeded + 1;
        const endSlot = i + 1;
        return {
          startSlot,
          endSlot,
          startMinute: dayCells[startSlot].startMinute,
          endMinute: dayCells[i].endMinute,
        };
      }
    } else {
      runLength = 0;
    }
  }
  return null;
}

/**
 * Marks a range of 15-minute cells as occupied by `blockId`, plus a 15-minute breather
 * slot immediately after if `addBreather` is true (so two blocks never interlock back-to-back).
 */
function occupyCells(
  dayCells: FifteenMinuteCell[],
  startSlot: number,
  endSlot: number,
  blockId: string,
  addBreather = true
): void {
  for (let i = startSlot; i < endSlot && i < dayCells.length; i++) {
    dayCells[i].occupiedByBlockId = blockId;
  }
  if (addBreather && endSlot < dayCells.length && !dayCells[endSlot].occupiedByBlockId) {
    dayCells[endSlot].occupiedByBlockId = `breather-${blockId}`;
  }
}

/**
 * Step 6 Validator: Audits any list of TimetableSlots against all hard rules
 * and annotates individual blocks with `hasConflict` and `conflictReasons` (used by both
 * the solver's Step 6 retry loop and the interactive drag-to-move UI).
 */
export function validateTimetableRules(
  blocks: TimetableSlot[],
  input: QuizInput,
  childAgeYears: number
): { annotatedBlocks: TimetableSlot[]; violations: string[]; parentAOverlapMinutes: number; parentBOverlapMinutes: number } {
  const violations: string[] = [];
  let parentAOverlapMinutes = 0;
  let parentBOverlapMinutes = 0;

  const cloned: TimetableSlot[] = blocks.map((b) => ({
    ...b,
    startTime: b.start || b.startTime,
    endTime: b.end || b.endTime,
    start: b.start || b.startTime,
    end: b.end || b.endTime,
    ledBy: b.ledBy || b.mentorLabel,
    mentorLabel: b.ledBy || b.mentorLabel,
    rowCategory: inferBlockRowCategory(b),
    hasConflict: false,
    conflictReasons: [],
  }));

  const addConflict = (block: TimetableSlot, reason: string) => {
    block.hasConflict = true;
    block.conflictReasons = [...(block.conflictReasons || []), reason];
    violations.push(`${block.day} ${block.start}–${block.end} (${block.subject}): ${reason}`);
  };

  // Track parent-led block counts per adult per day
  const parentDailyCount: Record<DayOfWeek, { parent_a: number; parent_b: number }> = {
    Mon: { parent_a: 0, parent_b: 0 },
    Tue: { parent_a: 0, parent_b: 0 },
    Wed: { parent_a: 0, parent_b: 0 },
    Thu: { parent_a: 0, parent_b: 0 },
    Fri: { parent_a: 0, parent_b: 0 },
    Sat: { parent_a: 0, parent_b: 0 },
    Sun: { parent_a: 0, parent_b: 0 },
  };

  for (let i = 0; i < cloned.length; i++) {
    const b = cloned[i];
    const sMin = timeToMinutes(b.start);
    const eMin = timeToMinutes(b.end);
    const duration = eMin - sMin;

    // Rule 0: Child awake hours check (07:00 – 21:00)
    if (sMin < 7 * 60 || eMin > 21 * 60) {
      addConflict(b, 'Outside child awake study hours (07:00–21:00)');
    }

    // Rule 1: Overlap with another block on the same day
    for (let j = i + 1; j < cloned.length; j++) {
      const other = cloned[j];
      if (other.day === b.day) {
        const os = timeToMinutes(other.start);
        const oe = timeToMinutes(other.end);
        if (sMin < oe && eMin > os) {
          const msg = `Overlaps "${other.subject}" (${other.start}–${other.end})`;
          addConflict(b, msg);
          other.hasConflict = true;
          other.conflictReasons = [
            ...(other.conflictReasons || []),
            `Overlaps "${b.subject}" (${b.start}–${b.end})`,
          ];
        }
      }
    }

    // Rule 2: ZERO interlock with any adult's work, commute, or sleep window
    if (b.role === 'parent_a') {
      parentDailyCount[b.day].parent_a += 1;
      let slotOverlapCount = 0;
      for (let m = sMin; m < eMin; m += 15) {
        if (!isParentFreeInSlot(input.parentA, b.day, m, m + 15)) {
          slotOverlapCount++;
        }
      }
      if (slotOverlapCount > 0) {
        parentAOverlapMinutes += slotOverlapCount * 15;
        addConflict(
          b,
          `Falls in ${input.parentA.label || 'Parent A'}'s work, commute or sleep hours`
        );
      }
    } else if (b.role === 'parent_b') {
      parentDailyCount[b.day].parent_b += 1;
      let slotOverlapCount = 0;
      for (let m = sMin; m < eMin; m += 15) {
        if (!isParentFreeInSlot(input.parentB, b.day, m, m + 15)) {
          slotOverlapCount++;
        }
      }
      if (slotOverlapCount > 0) {
        parentBOverlapMinutes += slotOverlapCount * 15;
        addConflict(
          b,
          `Falls in ${input.parentB.label || 'Parent B'}'s work, commute or sleep hours`
        );
      }
    }

    // Rule 3: Max 2 parent-led blocks per adult per day
    if (b.role === 'parent_a' && parentDailyCount[b.day].parent_a > 2) {
      addConflict(
        b,
        `Exceeds max 2 parent-led blocks per day for ${input.parentA.label || 'Parent A'}`
      );
    }
    if (b.role === 'parent_b' && parentDailyCount[b.day].parent_b > 2) {
      addConflict(
        b,
        `Exceeds max 2 parent-led blocks per day for ${input.parentB.label || 'Parent B'}`
      );
    }

    // Rule 4: Max 45 minutes per block for under-10s (applies to academic blocks: drill, independent, project)
    if (
      childAgeYears < 10 &&
      (b.type === 'drill' || b.type === 'independent' || b.type === 'project') &&
      duration > 45
    ) {
      addConflict(
        b,
        `Exceeds max 45 minutes per block for under-10 child (age ${childAgeYears})`
      );
    }

    // Rule 5: Weekends hold projects (or buffer/activities), not drills
    if ((b.day === 'Sat' || b.day === 'Sun') && b.type === 'drill') {
      addConflict(b, 'Weekends hold projects and buffer blocks, not subject drills');
    }
  }

  return {
    annotatedBlocks: cloned,
    violations,
    parentAOverlapMinutes,
    parentBOverlapMinutes,
  };
}

/**
 * Automatically repairs any Parent A or Parent B blocks that overlap with parent work,
 * commute, or sleep windows (or exceed max 2 blocks/day) by relocating them to a
 * conflict-free 15-minute window on the same day, or converting them to a Self / Kids
 * independent session if the parent has no free window left on that day.
 */
export function repairParentOverlapsInSlots(
  blocks: TimetableSlot[],
  input: QuizInput,
  childAgeYears: number
): TimetableSlot[] {
  const repaired: TimetableSlot[] = blocks.map((b) => ({ ...b }));
  const parentDailyCount: Record<DayOfWeek, { parent_a: number; parent_b: number }> = {
    Mon: { parent_a: 0, parent_b: 0 },
    Tue: { parent_a: 0, parent_b: 0 },
    Wed: { parent_a: 0, parent_b: 0 },
    Thu: { parent_a: 0, parent_b: 0 },
    Fri: { parent_a: 0, parent_b: 0 },
    Sat: { parent_a: 0, parent_b: 0 },
    Sun: { parent_a: 0, parent_b: 0 },
  };

  const doesWindowCollideWithOtherBlock = (
    day: DayOfWeek,
    candStartMin: number,
    candEndMin: number,
    ignoreId: string
  ): boolean => {
    return repaired.some((other) => {
      if (other.id === ignoreId || other.day !== day) return false;
      const oStart = timeToMinutes(other.start || other.startTime);
      const oEnd = timeToMinutes(other.end || other.endTime);
      return candStartMin < oEnd && candEndMin > oStart;
    });
  };

  const isParentFreeAcrossWindow = (
    parent: ParentScheduleInput,
    day: DayOfWeek,
    startMin: number,
    endMin: number
  ): boolean => {
    const startSlot = Math.floor(startMin / 15);
    const endSlot = Math.ceil(endMin / 15);
    for (let s = startSlot; s < endSlot; s++) {
      if (!isParentFreeInSlot(parent, day, s * 15, (s + 1) * 15)) {
        return false;
      }
    }
    return true;
  };

  for (let i = 0; i < repaired.length; i++) {
    const b = repaired[i];

    // Normalize self_study mentor label so Self / Kids filter and display are clear
    if (b.role === 'self_study' && b.type !== 'buffer') {
      if (!b.ledBy || !b.ledBy.toLowerCase().includes('self')) {
        b.ledBy = 'Self / Kids (Independent SIM)';
        b.mentorLabel = 'Self / Kids (Independent SIM)';
      }
    }

    // Clamp under-10 academic duration to max 45 mins
    let startMin = timeToMinutes(b.start || b.startTime);
    let endMin = timeToMinutes(b.end || b.endTime);
    let dur = Math.max(15, endMin - startMin);
    if (
      childAgeYears < 10 &&
      (b.type === 'drill' || b.type === 'independent' || b.type === 'project') &&
      dur > 45
    ) {
      dur = 45;
      endMin = startMin + dur;
      const endStr = minutesToTime(endMin);
      b.end = endStr;
      b.endTime = endStr;
      b.durationMinutes = dur;
    }

    if ((b.day === 'Sat' || b.day === 'Sun') && b.type === 'drill') {
      b.type = 'project';
    }

    if (b.role === 'parent_a' || b.role === 'parent_b') {
      const isPA = b.role === 'parent_a';
      const parentObj = isPA ? input.parentA : input.parentB;
      const currentCount = isPA
        ? parentDailyCount[b.day].parent_a
        : parentDailyCount[b.day].parent_b;

      const currentlyFree =
        parentObj.enabled && isParentFreeAcrossWindow(parentObj, b.day, startMin, endMin);
      const collidesWithOther = doesWindowCollideWithOtherBlock(b.day, startMin, endMin, b.id);

      if (currentlyFree && !collidesWithOther && currentCount < 2) {
        if (isPA) parentDailyCount[b.day].parent_a += 1;
        else parentDailyCount[b.day].parent_b += 1;
        continue;
      }

      // Need to relocate to a conflict-free window for this parent on the same day
      let relocated = false;
      if (parentObj.enabled && currentCount < 2) {
        // Search candidate 15-min windows in evening first (18:00-21:00), then morning (07:00-12:00), then afternoon (12:00-18:00)
        const candidateStarts: number[] = [];
        for (let m = 18 * 60; m <= 21 * 60 - dur; m += 15) candidateStarts.push(m);
        for (let m = 7 * 60; m <= 12 * 60 - dur; m += 15) candidateStarts.push(m);
        for (let m = 12 * 60; m <= 18 * 60 - dur; m += 15) candidateStarts.push(m);

        for (const candStart of candidateStarts) {
          const candEnd = candStart + dur;
          if (
            isParentFreeAcrossWindow(parentObj, b.day, candStart, candEnd) &&
            !doesWindowCollideWithOtherBlock(b.day, candStart, candEnd, b.id)
          ) {
            const startStr = minutesToTime(candStart);
            const endStr = minutesToTime(candEnd);
            b.start = startStr;
            b.startTime = startStr;
            b.end = endStr;
            b.endTime = endStr;
            b.durationMinutes = dur;
            if (isPA) parentDailyCount[b.day].parent_a += 1;
            else parentDailyCount[b.day].parent_b += 1;
            relocated = true;
            break;
          }
        }
      }

      if (!relocated) {
        // Convert to conflict-free Self / Kids independent block so parent work/sleep is never overlapped
        b.role = 'self_study';
        b.type = b.day === 'Sat' || b.day === 'Sun' ? 'project' : 'independent';
        b.ledBy = 'Self / Kids (Independent SIM)';
        b.mentorLabel = 'Self / Kids (Independent SIM)';
      }
    }
  }

  return repaired.sort((a, b) => {
    const dayDiff = DAYS_OF_WEEK.indexOf(a.day) - DAYS_OF_WEEK.indexOf(b.day);
    if (dayDiff !== 0) return dayDiff;
    return timeToMinutes(a.start || a.startTime) - timeToMinutes(b.start || b.startTime);
  });
}

/**
 * Finds the next conflict-free time window when shifting a block by deltaMinutes
 * so that Parent A and Parent B blocks skip over working, commuting, and sleeping hours.
 */
export function findConflictFreeShiftedTime(
  block: TimetableSlot,
  allBlocks: TimetableSlot[],
  deltaMinutes: number,
  input?: QuizInput
): { start: string; end: string } {
  const curStart = timeToMinutes(block.start || block.startTime);
  const dur = block.durationMinutes;
  const minDayMin = 6 * 60 + 30; // 06:30
  const maxDayMin = 21 * 60 - dur; // 21:00 - dur

  if (!input || (block.role !== 'parent_a' && block.role !== 'parent_b')) {
    const nextStart = Math.max(minDayMin, Math.min(maxDayMin, curStart + deltaMinutes));
    return {
      start: minutesToTime(nextStart),
      end: minutesToTime(nextStart + dur),
    };
  }

  const parentObj = block.role === 'parent_a' ? input.parentA : input.parentB;
  const stepDir = deltaMinutes >= 0 ? 15 : -15;

  const isCandidateValid = (candStart: number): boolean => {
    const candEnd = candStart + dur;
    const startSlot = Math.floor(candStart / 15);
    const endSlot = Math.ceil(candEnd / 15);
    for (let s = startSlot; s < endSlot; s++) {
      if (!isParentFreeInSlot(parentObj, block.day, s * 15, (s + 1) * 15)) {
        return false;
      }
    }
    const collides = allBlocks.some((other) => {
      if (other.id === block.id || other.day !== block.day) return false;
      const oStart = timeToMinutes(other.start || other.startTime);
      const oEnd = timeToMinutes(other.end || other.endTime);
      return candStart < oEnd && candEnd > oStart;
    });
    return !collides;
  };

  // Search in direction of deltaMinutes first
  for (
    let cand = curStart + deltaMinutes;
    cand >= minDayMin && cand <= maxDayMin;
    cand += stepDir
  ) {
    if (isCandidateValid(cand)) {
      return {
        start: minutesToTime(cand),
        end: minutesToTime(cand + dur),
      };
    }
  }

  // Wrap-around search across the day so user can jump from morning pre-work to evening post-work
  const wrapStart = stepDir > 0 ? minDayMin : maxDayMin;
  for (
    let cand = wrapStart;
    stepDir > 0 ? cand < curStart : cand > curStart;
    cand += stepDir
  ) {
    if (isCandidateValid(cand)) {
      return {
        start: minutesToTime(cand),
        end: minutesToTime(cand + dur),
      };
    }
  }

  // Fallback to original conflict-free slot if no other free slot exists
  return {
    start: block.start || block.startTime,
    end: block.end || block.endTime,
  };
}

/**
 * Core deterministic 6-Step Timetable & Readiness Engine (NIOS OBE Level A, B, C & Secondary Aware)
 */
export function evaluateHomeschoolReadiness(
  input: QuizInput,
  childName = 'Your Child',
  childDateOfBirth?: string,
  childClassLevel?: string
): ReadinessEvaluationResult {
  // Step 1: Build 7-day 15-minute slot grid with parent work/commute/sleep strictly locked out
  const grid = buildSevenDayFifteenMinGrid(input);

  // Step 2: Determine child age, OBE Level (Level A / B / C / Secondary) & Age Band Table
  const resolvedClassLevel = childClassLevel || input.childClassLevel;
  const childAgeYears = inferChildAgeYears(
    childDateOfBirth || input.childDateOfBirth,
    resolvedClassLevel,
    input.childAgeYears
  );
  const ageConfig = getAgeBandConfig(childAgeYears, resolvedClassLevel);
  const obeStage = OBE_STAGE_CURRICULUM_MAP[ageConfig.obeStageCode];

  const learningRhythm: LearningRhythm = input.learningRhythm || 'steady_daily';
  const peakEnergyWindow: PeakEnergyWindow = input.peakEnergyWindow || 'morning';

  // Determine standard block duration in 15-min slots:
  // - Short Focus Sprints: 30 min (2 slots) + built-in 15-min breather after each sprint
  // - Steady Daily / Project & Weekend-Heavy: 45 min (under-10) or 60 min (10+)
  const baseStdBlockMinutes = childAgeYears < 10 ? 45 : 60;
  const stdBlockMinutes = learningRhythm === 'short_sprints' ? 30 : baseStdBlockMinutes;
  const stdBlockSlots = stdBlockMinutes / 15;

  // Target daily focused minutes on weekdays from Age Table:
  // - Project & Weekend-Heavy trims weekdays to the age-band lower bound so deeper
  //   hands-on projects shift naturally onto Saturday & Sunday.
  const targetDailyMinutes =
    learningRhythm === 'project_weekend'
      ? Math.max(60, Math.round(ageConfig.minHoursPerDay * 60))
      : ageConfig.targetDailyMinutes;
  const rawTargetParentMinutes = Math.round(targetDailyMinutes * ageConfig.parentLedShare);

  // Identify any custom user-added subjects from QuizInput or parent comfort arrays
  const builtInSubjectKeywords = [
    ...ALL_NIOS_SUBJECTS,
    ...obeStage.coreSubjectNames,
    ...obeStage.iktAndVocationalNames,
  ].map((s) => s.toLowerCase());

  const allUserCustomSubjects = Array.from(
    new Set(
      [
        ...(input.customSubjects || []),
        ...(input.parentA.subjectsComfortable || []),
        ...(input.parentB.enabled ? input.parentB.subjectsComfortable || [] : []),
      ]
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.length > 0 &&
            !isSubjectExcludedForStage(s, obeStage.stageCode) &&
            !OFFICIAL_CODED_SUBJECT_LABEL.test(s) &&
            !builtInSubjectKeywords.some(
              (k) => k === s.toLowerCase() || k.includes(s.toLowerCase())
            )
        )
    )
  );

  const customSubjectBlueprints: ObeLevelSubjectBlueprint[] = allUserCustomSubjects.map(
    (customName) => ({
      obeCode: 'CUSTOM',
      subjectName: customName,
      mappedNiosCategory: customName,
      rowCategory: inferBlockRowCategory({
        subject: customName,
        type: 'drill',
        role: 'parent_a',
      }),
      dailyTopics: [
        `${customName}: Concept & Guided Practice (${obeStage.shortBadge})`,
        `${customName}: Applied Exercises & Skill Building (${obeStage.shortBadge})`,
        `${customName}: Interactive Activity & Review (${obeStage.shortBadge})`,
        `${customName}: Workbook & Creative Application (${obeStage.shortBadge})`,
        `${customName}: Weekly Mastery Check & Portfolio (${obeStage.shortBadge})`,
      ],
    })
  );

  // The child's selected subjects (parents' choices + custom subjects). Empty = use stage defaults.
  const selectedPlan = buildSelectedSubjectPlan(ageConfig.obeStageCode, input);
  const useSelectedPlan = selectedPlan.length > 0;

  const slots: TimetableSlot[] = [];

  // Place all fixed child activities into the output list first (already marked in grid)
  for (const day of DAYS_OF_WEEK) {
    const dayActs = (input.childActivities || []).filter((a) => a?.days?.includes(day));
    for (const act of dayActs) {
      const s = timeToMinutes(act.startTime);
      const e = timeToMinutes(act.endTime);
      if (e > s) {
        slots.push(
          createBlock({
            id: `act-${day}-${act.id}`,
            day,
            startMinute: s,
            endMinute: e,
            subject: act.title,
            obeCode: 'ACTIVITY',
            rowCategory: 'play',
            ledBy: 'Fixed Activity / Peer Socialisation',
            type: 'activity',
            role: 'activity',
            notes: `${childName}'s fixed outdoor/social activity block`,
          })
        );
      }
    }
  }

  // ============================================================================
  // WEEKDAY SCHEDULING (Mon–Fri): Steps 3 & 4 using OBE Level Subject Blueprints
  // ============================================================================
  for (let dIdx = 0; dIdx < WEEKDAYS.length; dIdx++) {
    const day = WEEKDAYS[dIdx];
    const dayCells = grid[day];

    let scheduledFocusedMinutes = 0;
    let scheduledParentMinutes = 0;
    let parentABlocksToday = 0;
    let parentBBlocksToday = 0;
    let parentAMorningBlocksToday = 0;
    let parentBMorningBlocksToday = 0;

    // Daily OBE Level Blueprints for this weekday (dIdx = 0..4), plus any custom subjects
    const dailyParentBlueprints: ObeLevelSubjectBlueprint[] = [
      obeStage.morningMathBlueprint, // Priority #1: Mathematics (Learn)
      obeStage.morningLangBlueprint, // Priority #2: Language (Read) — Hindi at Levels A/B, English at Level C/Secondary
      ...customSubjectBlueprints, // Custom subjects added by parent
      obeStage.evsOrScienceBlueprint, // Priority #3: EVS / Science (Read / Learn)
      obeStage.socialOrSecondCoreBlueprint, // Priority #4: Social Science / EVS (Discover / Read)
    ];

    let parentBlueprintIdx = 0;

    // Selected-subject mode: today's subject order and which subjects were already used today.
    const dayPlanOrder = useSelectedPlan ? orderSelectedSubjectsForDay(selectedPlan, dIdx) : [];
    const usedTodayKeys = new Set<string>();

    const desiredParentMinutes = Math.max(stdBlockMinutes, rawTargetParentMinutes);

    // Helper function to try placing a parent-led block in `[minMin, maxMin]`
    // Strictly requires `c.parentAFree` or `c.parentBFree` across every 15-min slot!
    const tryPlaceParentObeBlock = (
      whichParent: 'parent_a' | 'parent_b',
      minMin: number,
      maxMin: number,
      durationSlots: number,
      customBlueprint?: ObeLevelSubjectBlueprint
    ): boolean => {
      const parentObj = whichParent === 'parent_a' ? input.parentA : input.parentB;
      if (!parentObj.enabled) return false;
      if (whichParent === 'parent_a' && parentABlocksToday >= 2) return false;
      if (whichParent === 'parent_b' && parentBBlocksToday >= 2) return false;

      // On working days, cap morning pre-work blocks to at most 1 block per parent
      // so a working parent never gets two back-to-back morning sessions running into office/commute hours
      const normParent = normalizeParentScheduleTimes(parentObj);
      const isWorkingToday =
        parentObj.jobType !== 'not_working' && normParent.workDays.includes(day);
      if (isWorkingToday && maxMin <= 12 * 60) {
        if (whichParent === 'parent_a' && parentAMorningBlocksToday >= 1) return false;
        if (whichParent === 'parent_b' && parentBMorningBlocksToday >= 1) return false;
      }

      const run = findContiguousRun(
        dayCells,
        durationSlots,
        minMin,
        maxMin,
        (c) =>
          (whichParent === 'parent_a' ? c.parentAFree : c.parentBFree) &&
          isParentFreeInSlot(parentObj, day, c.startMinute, c.endMinute)
      );

      if (!run) return false;

      // Pick the OBE Level blueprint matching parent comfort if possible, Always putting Maths & Language first
      let chosenBlueprint =
        customBlueprint ||
        dailyParentBlueprints[parentBlueprintIdx % dailyParentBlueprints.length];

      if (!customBlueprint && useSelectedPlan) {
        // Only the child's selected subjects. The day's first parent block is Maths (when chosen);
        // after that each parent leads the next subject they're comfortable with.
        const isComfortable = (it: SelectedSubjectPlanItem) =>
          whichParent === 'parent_a' ? it.comfortA : it.comfortB;
        const firstBlockToday = parentABlocksToday + parentBBlocksToday === 0;
        const mathItem = dayPlanOrder.find((it) => it.isMath);
        // Maths opens the day with this parent only if they chose Maths (or no parent did).
        const mathFirst =
          firstBlockToday && mathItem && (isComfortable(mathItem) || (!mathItem.comfortA && !mathItem.comfortB))
            ? mathItem
            : undefined;
        const item =
          mathFirst ||
          dayPlanOrder.find((it) => !usedTodayKeys.has(it.key) && isComfortable(it)) ||
          dayPlanOrder.find((it) => !usedTodayKeys.has(it.key)) ||
          dayPlanOrder[parentBlueprintIdx % dayPlanOrder.length];
        usedTodayKeys.add(item.key);
        chosenBlueprint = selectedBlueprintForDay(item, dIdx);
      } else if (!customBlueprint && parentBlueprintIdx >= 2 && parentObj.subjectsComfortable.length > 0) {
        const comfortMatch = dailyParentBlueprints.find(
          (bp, idx) =>
            idx >= parentBlueprintIdx &&
            doesSubjectSelectionMatchBlueprint(parentObj.subjectsComfortable, bp)
        );
        if (comfortMatch) {
          chosenBlueprint = comfortMatch;
        }
      }
      parentBlueprintIdx++;

      const topicTitle = chosenBlueprint.dailyTopics[dIdx];
      const blockId = `${whichParent}-${day}-${parentABlocksToday + parentBBlocksToday + 1}`;
      occupyCells(dayCells, run.startSlot, run.endSlot, blockId, true);

      const parentLabel =
        parentObj.label || (whichParent === 'parent_a' ? 'Parent A' : 'Parent B');

      slots.push(
        createBlock({
          id: blockId,
          day,
          startMinute: run.startMinute,
          endMinute: run.endMinute,
          subject: topicTitle,
          obeCode: chosenBlueprint.obeCode,
          rowCategory: chosenBlueprint.rowCategory,
          ledBy: parentLabel,
          type: 'drill',
          role: whichParent,
          notes: `${obeStage.shortBadge} parent-led session (${stripCodesForCopy(chosenBlueprint.subjectName)}) — outside ${parentLabel}'s work (${normParent.workStartStr}–${normParent.workEndStr}), commute & sleep hours`,
        })
      );

      const mins = durationSlots * 15;
      scheduledFocusedMinutes += mins;
      scheduledParentMinutes += mins;
      if (whichParent === 'parent_a') {
        parentABlocksToday++;
        if (run.endMinute <= 12 * 60) parentAMorningBlocksToday++;
      } else {
        parentBBlocksToday++;
        if (run.endMinute <= 12 * 60) parentBMorningBlocksToday++;
      }
      return true;
    };

    // Choose which parent leads Maths vs Language/EVS based on comfort and day rotation
    const parentAComforts = input.parentA.subjectsComfortable || [];
    const parentBComforts = input.parentB.enabled
      ? input.parentB.subjectsComfortable || []
      : [];

    const paLikesMath = doesSubjectSelectionMatchBlueprint(
      parentAComforts,
      obeStage.morningMathBlueprint
    );
    const pbLikesMath =
      input.parentB.enabled &&
      doesSubjectSelectionMatchBlueprint(parentBComforts, obeStage.morningMathBlueprint);

    const mathPreferredParent: 'parent_a' | 'parent_b' =
      input.parentB.enabled && pbLikesMath && !paLikesMath
        ? 'parent_b'
        : dIdx % 2 === 0 || !input.parentB.enabled
        ? 'parent_a'
        : 'parent_b';

    const otherParent: 'parent_a' | 'parent_b' =
      mathPreferredParent === 'parent_a' ? 'parent_b' : 'parent_a';

    // STEP 3A & 3B: Prioritize parent-led core Mathematics & Language inside the child's
    // selected Peak Energy Window first, then fall back to the remaining parent-free windows
    // strictly outside work + commute + sleep hours.
    const MORNING_WINDOW: [number, number] = [7 * 60, 12 * 60]; // 07:00 – 12:00
    const AFTERNOON_WINDOW: [number, number] = [12 * 60, 16 * 60 + 30]; // 12:00 – 16:30
    const EVENING_WINDOW: [number, number] = [16 * 60 + 30, 21 * 60]; // 16:30 – 21:00
    const AFTERNOON_EVENING_WINDOW: [number, number] = [12 * 60, 21 * 60]; // 12:00 – 21:00

    const primaryParentWindow: [number, number] =
      peakEnergyWindow === 'afternoon'
        ? AFTERNOON_WINDOW
        : peakEnergyWindow === 'evening'
        ? EVENING_WINDOW
        : MORNING_WINDOW;

    const fallbackParentWindows: [number, number][] =
      peakEnergyWindow === 'afternoon'
        ? [MORNING_WINDOW, EVENING_WINDOW]
        : peakEnergyWindow === 'evening'
        ? [AFTERNOON_WINDOW, MORNING_WINDOW]
        : [AFTERNOON_EVENING_WINDOW];

    const primarySlotLengths = stdBlockSlots > 2 ? [stdBlockSlots, 2] : [2];

    // STEP 3A: Place OBE Level Mathematics & Language first in child's Peak Energy Window
    for (const slotLen of primarySlotLengths) {
      if (scheduledParentMinutes >= desiredParentMinutes) break;
      tryPlaceParentObeBlock(
        mathPreferredParent,
        primaryParentWindow[0],
        primaryParentWindow[1],
        slotLen
      );
      if (scheduledParentMinutes < desiredParentMinutes) {
        tryPlaceParentObeBlock(
          otherParent,
          primaryParentWindow[0],
          primaryParentWindow[1],
          slotLen
        );
      }
    }

    // STEP 3B: Place remaining parent-led OBE Level blocks in fallback parent-free windows
    // Strictly outside work + commute + sleep hours!
    for (const [winStart, winEnd] of fallbackParentWindows) {
      let attempts = 0;
      while (scheduledParentMinutes < desiredParentMinutes && attempts < 4) {
        attempts++;
        const placedFirst =
          tryPlaceParentObeBlock(otherParent, winStart, winEnd, stdBlockSlots) ||
          (stdBlockSlots > 2 && tryPlaceParentObeBlock(otherParent, winStart, winEnd, 2));

        if (scheduledParentMinutes >= desiredParentMinutes) break;

        const placedSecond =
          tryPlaceParentObeBlock(mathPreferredParent, winStart, winEnd, stdBlockSlots) ||
          (stdBlockSlots > 2 &&
            tryPlaceParentObeBlock(mathPreferredParent, winStart, winEnd, 2));

        if (!placedFirst && !placedSecond) break;
      }
    }

    // Queue of OBE Level Independent / Helper / IKT / Vocational blueprints to ensure all 5 daily categories
    // (Learn, Read, Write, Discover, Play) are represented across the child's day:
    const remainingDayBlueprints: {
      bp: ObeLevelSubjectBlueprint;
      preferredDurationSlots: number;
    }[] = [];

    if (useSelectedPlan) {
      // Selected subjects not yet covered by a parent today come first, then the rest again.
      const notYet = dayPlanOrder.filter((it) => !usedTodayKeys.has(it.key));
      const already = dayPlanOrder.filter((it) => usedTodayKeys.has(it.key));
      for (const it of [...notYet, ...already]) {
        remainingDayBlueprints.push({
          bp: selectedBlueprintForDay(it, dIdx),
          preferredDurationSlots: it.shortBlock ? 2 : stdBlockSlots,
        });
      }
    }

    // If Language or EVS/Science wasn't placed in a parent slot today, include it first
    if (!useSelectedPlan && parentBlueprintIdx < 2) {
      remainingDayBlueprints.push({
        bp: obeStage.morningLangBlueprint,
        preferredDurationSlots: stdBlockSlots,
      });
    }
    if (!useSelectedPlan && parentBlueprintIdx < 3) {
      remainingDayBlueprints.push({
        bp: obeStage.evsOrScienceBlueprint,
        preferredDurationSlots: stdBlockSlots,
      });
    }

    // Include any custom subjects not yet scheduled today
    for (const customBp of useSelectedPlan ? [] : customSubjectBlueprints) {
      const alreadyScheduledToday = slots.some(
        (s) => s.day === day && s.subject === customBp.dailyTopics[dIdx]
      );
      if (!alreadyScheduledToday) {
        remainingDayBlueprints.push({
          bp: customBp,
          preferredDurationSlots: 2,
        });
      }
    }

    // Default mode: always include Level-specific Computer Skills & Written Practice ('write'), IKT Discovery ('discover'), and Yoga/Vocational ('play')
    if (!useSelectedPlan) remainingDayBlueprints.push(
      {
        bp: obeStage.computerSkillsBlueprint,
        preferredDurationSlots: stdBlockSlots,
      },
      {
        bp: obeStage.iktDiscoveryBlueprint,
        preferredDurationSlots: 2, // 30 mins
      },
      {
        bp: obeStage.yogaAndVocationalBlueprint,
        preferredDurationSlots: 2, // 30 mins
      }
    );

    let remBpIndex = 0;

    // STEP 4A: Place OBE Level guided modules in helper-covered slots first
    // Prioritizes the child's Peak Energy Window before falling back to full day
    const helperSearchRanges: [number, number][] =
      peakEnergyWindow === 'afternoon'
        ? [AFTERNOON_WINDOW, [7 * 60, 20 * 60]]
        : peakEnergyWindow === 'evening'
        ? [[16 * 60 + 30, 20 * 60], [7 * 60, 20 * 60]]
        : [[7 * 60, 20 * 60]];

    const dayHelpers = (input.helpers || []).filter((h) => h?.days?.includes(day));
    for (const helper of dayHelpers) {
      if (scheduledFocusedMinutes >= targetDailyMinutes && remBpIndex >= 2) break;

      const nextItem =
        remainingDayBlueprints[remBpIndex % remainingDayBlueprints.length];
      const targetSlots = Math.min(stdBlockSlots, nextItem.preferredDurationSlots);

      let run: {
        startSlot: number;
        endSlot: number;
        startMinute: number;
        endMinute: number;
      } | null = null;
      for (const [hStart, hEnd] of helperSearchRanges) {
        run =
          findContiguousRun(dayCells, targetSlots, hStart, hEnd, (c) =>
            c.freeHelperIds.includes(helper.id)
          ) ||
          (targetSlots > 2
            ? findContiguousRun(dayCells, 2, hStart, hEnd, (c) =>
                c.freeHelperIds.includes(helper.id)
              )
            : null);
        if (run) break;
      }

      if (run) {
        remBpIndex++;
        const blockId = `helper-${day}-${helper.id}-${remBpIndex}`;
        occupyCells(dayCells, run.startSlot, run.endSlot, blockId, true);

        const roleLabel =
          helper.role === 'grandparent'
            ? `${helper.label || 'Grandparent'} (Helper-Covered)`
            : helper.role === 'pod'
            ? `${helper.label || 'Learning Pod'} (Helper-Covered)`
            : `${helper.label || 'Tutor'} (Helper-Covered)`;

        slots.push(
          createBlock({
            id: blockId,
            day,
            startMinute: run.startMinute,
            endMinute: run.endMinute,
            subject: nextItem.bp.dailyTopics[dIdx],
            obeCode: nextItem.bp.obeCode,
            rowCategory: nextItem.bp.rowCategory,
            ledBy: roleLabel,
            type: 'independent',
            role: 'helper',
            notes: `${obeStage.shortBadge} session (${stripCodesForCopy(nextItem.bp.subjectName)}) with a helper`,
          })
        );

        scheduledFocusedMinutes += (run.endSlot - run.startSlot) * 15;
      }
    }

    // STEP 4B: Fill remaining focused hours for the OBE Level with Self / Kids independent sessions
    const selfStudyRanges: [number, number][] =
      peakEnergyWindow === 'afternoon'
        ? [AFTERNOON_WINDOW, [8 * 60 + 30, 12 * 60], [16 * 60 + 30, 19 * 60 + 30]]
        : peakEnergyWindow === 'evening'
        ? [[16 * 60 + 30, 20 * 60], AFTERNOON_WINDOW, [8 * 60 + 30, 12 * 60]]
        : [[8 * 60 + 30, 18 * 60 + 30]];

    const maxSelfBlocksPerDay = learningRhythm === 'short_sprints' ? 7 : 5;

    let selfIdx = 1;
    while (
      (scheduledFocusedMinutes + 30 <= targetDailyMinutes ||
        remBpIndex < remainingDayBlueprints.length) &&
      selfIdx <= maxSelfBlocksPerDay
    ) {
      if (scheduledFocusedMinutes >= targetDailyMinutes + 30) break;

      const nextItem =
        remainingDayBlueprints[remBpIndex % remainingDayBlueprints.length];
      remBpIndex++;

      const remainingMins = Math.max(30, targetDailyMinutes - scheduledFocusedMinutes);
      const neededSlots = Math.min(
        nextItem.preferredDurationSlots,
        stdBlockSlots,
        Math.max(2, Math.floor(remainingMins / 15))
      );

      let run: {
        startSlot: number;
        endSlot: number;
        startMinute: number;
        endMinute: number;
      } | null = null;
      for (const [sStart, sEnd] of selfStudyRanges) {
        run = findContiguousRun(dayCells, neededSlots, sStart, sEnd, () => true);
        if (run) break;
      }

      if (!run) break;

      const blockId = `ind-${day}-${selfIdx++}`;
      occupyCells(dayCells, run.startSlot, run.endSlot, blockId, true);

      slots.push(
        createBlock({
          id: blockId,
          day,
          startMinute: run.startMinute,
          endMinute: run.endMinute,
          subject: nextItem.bp.dailyTopics[dIdx],
          obeCode: nextItem.bp.obeCode,
          rowCategory: nextItem.bp.rowCategory,
          ledBy: 'Self / Kids (Independent SIM)',
          type: 'independent',
          role: 'self_study',
          notes: `${obeStage.shortBadge} self-study with the NIOS study book (${stripCodesForCopy(nextItem.bp.subjectName)})`,
        })
      );

      scheduledFocusedMinutes += neededSlots * 15;
    }
  }

  // ============================================================================
  // STEP 5: WEEKEND SCHEDULING (Sat & Sun) — DYNAMIC SUBJECT-SPECIFIC PDF PROJECTS
  // Rule: "Weekends hold projects extracted from the child's assigned subject PDFs
  //        and rotate by weekNumber so every weekend has different chapter projects."
  // ============================================================================
  const activeWeekNum = Math.max(1, Math.round(input.activeWeekNumber || 1));
  const dynamicWeekendSelection = selectDynamicWeekendProjectsForWeek({
    stageCode: ageConfig.obeStageCode,
    weekNumber: activeWeekNum,
    // Same target weeks as applyDynamicWeekProjectsToTimetable so weekends follow the weekday pacing.
    targetSyllabusWeeks: resolveTargetSyllabusWeeks(
      ageConfig.obeStageCode,
      input.targetSyllabusWeeks,
      (input.customSubjects || []).filter((n) => !isSubjectExcludedForStage(n, ageConfig.obeStageCode)).length
    ),
    parentASubjects: input.parentA.subjectsComfortable || [],
    parentBSubjects: input.parentB.enabled ? input.parentB.subjectsComfortable || [] : [],
    customSubjects: allUserCustomSubjects,
  });

  const satCells = grid.Sat;
  const projectSlots =
    learningRhythm === 'short_sprints'
      ? childAgeYears < 10
        ? 2
        : 3
      : stdBlockSlots; // 45m for under-10s (Level A/B), 60m for 10+ (Level C/Secondary); shorter for Short Sprints

  const satPrimaryStart = peakEnergyWindow === 'afternoon' ? 12 * 60 : 8 * 60 + 30;
  const satPrimaryEnd = peakEnergyWindow === 'evening' ? 20 * 60 : 19 * 60;

  const satParentARun = input.parentA.enabled
    ? findContiguousRun(
        satCells,
        projectSlots,
        satPrimaryStart,
        satPrimaryEnd,
        (c) =>
          c.parentAFree &&
          isParentFreeInSlot(input.parentA, 'Sat', c.startMinute, c.endMinute)
      ) ||
      findContiguousRun(
        satCells,
        projectSlots,
        8 * 60 + 30,
        19 * 60,
        (c) =>
          c.parentAFree &&
          isParentFreeInSlot(input.parentA, 'Sat', c.startMinute, c.endMinute)
      )
    : null;
  const satParentBRun =
    !satParentARun && input.parentB.enabled
      ? findContiguousRun(
          satCells,
          projectSlots,
          satPrimaryStart,
          satPrimaryEnd,
          (c) =>
            c.parentBFree &&
            isParentFreeInSlot(input.parentB, 'Sat', c.startMinute, c.endMinute)
        ) ||
        findContiguousRun(
          satCells,
          projectSlots,
          8 * 60 + 30,
          19 * 60,
          (c) =>
            c.parentBFree &&
            isParentFreeInSlot(input.parentB, 'Sat', c.startMinute, c.endMinute)
        )
      : null;
  const satFallbackRun =
    satParentARun ||
    satParentBRun ||
    findContiguousRun(satCells, projectSlots, 9 * 60, 14 * 60, () => true);

  let satParentACount = 0;
  let satParentBCount = 0;

  if (satFallbackRun) {
    const isParentA = Boolean(satParentARun);
    const isParentB = !isParentA && Boolean(satParentBRun);
    if (isParentA) satParentACount++;
    if (isParentB) satParentBCount++;
    const blockId = 'wknd-project-sat-1';
    occupyCells(satCells, satFallbackRun.startSlot, satFallbackRun.endSlot, blockId, true);

    const satPrimary = dynamicWeekendSelection.saturdayPrimary;
    slots.push(
      createBlock({
        id: blockId,
        day: 'Sat',
        startMinute: satFallbackRun.startMinute,
        endMinute: satFallbackRun.endMinute,
        subject: satPrimary.projectTitle,
        obeCode: satPrimary.subjectCode,
        rowCategory: 'play',
        ledBy: isParentA
          ? input.parentA.label || 'Parent A'
          : isParentB
          ? input.parentB.label || 'Parent B'
          : 'Self / Kids (Weekend Project Studio)',
        type: 'project',
        role: isParentA ? 'parent_a' : isParentB ? 'parent_b' : 'self_study',
        notes: satPrimary.projectNotes,
        pdfUrl: satPrimary.pdfUrl,
        lessonTitle: satPrimary.lessonTitle,
        weekNumber: activeWeekNum,
      })
    );
  }

  // Optional second Saturday afternoon synthesis project block if second parent is free
  // (or always attempted for Project & Weekend-Heavy rhythm)
  let satSecondPlaced = false;
  if (input.parentB.enabled && satParentBCount < 2) {
    const satSecondProj = findContiguousRun(
      satCells,
      projectSlots,
      14 * 60,
      19 * 60,
      (c) =>
        c.parentBFree &&
        isParentFreeInSlot(input.parentB, 'Sat', c.startMinute, c.endMinute)
    );
    if (satSecondProj) {
      satSecondPlaced = true;
      satParentBCount++;
      const blockId = 'wknd-project-sat-2';
      occupyCells(satCells, satSecondProj.startSlot, satSecondProj.endSlot, blockId, true);
      const satSecondary = dynamicWeekendSelection.saturdaySecondary;
      slots.push(
        createBlock({
          id: blockId,
          day: 'Sat',
          startMinute: satSecondProj.startMinute,
          endMinute: satSecondProj.endMinute,
          subject: satSecondary.projectTitle,
          obeCode: satSecondary.subjectCode,
          rowCategory: 'discover',
          ledBy: input.parentB.label || 'Parent B',
          type: 'project',
          role: 'parent_b',
          notes: satSecondary.projectNotes,
          pdfUrl: satSecondary.pdfUrl,
          lessonTitle: satSecondary.lessonTitle,
          weekNumber: activeWeekNum,
        })
      );
    }
  }

  if (learningRhythm === 'project_weekend' && !satSecondPlaced) {
    const satExtraParentARun =
      input.parentA.enabled && satParentACount < 2
        ? findContiguousRun(
            satCells,
            projectSlots,
            13 * 60,
            19 * 60,
            (c) =>
              c.parentAFree &&
              isParentFreeInSlot(input.parentA, 'Sat', c.startMinute, c.endMinute)
          )
        : null;
    const satExtraRun =
      satExtraParentARun ||
      findContiguousRun(satCells, projectSlots, 13 * 60, 19 * 60, () => true);

    if (satExtraRun) {
      const isPA = Boolean(satExtraParentARun);
      if (isPA) satParentACount++;
      const blockId = 'wknd-project-sat-2';
      occupyCells(satCells, satExtraRun.startSlot, satExtraRun.endSlot, blockId, true);
      const satSecondary = dynamicWeekendSelection.saturdaySecondary;
      slots.push(
        createBlock({
          id: blockId,
          day: 'Sat',
          startMinute: satExtraRun.startMinute,
          endMinute: satExtraRun.endMinute,
          subject: satSecondary.projectTitle,
          obeCode: satSecondary.subjectCode,
          rowCategory: 'discover',
          ledBy: isPA
            ? input.parentA.label || 'Parent A'
            : 'Self / Kids (Weekend Project Studio)',
          type: 'project',
          role: isPA ? 'parent_a' : 'self_study',
          notes: `${satSecondary.projectNotes} · Project & Weekend-Heavy deep studio block`,
          pdfUrl: satSecondary.pdfUrl,
          lessonTitle: satSecondary.lessonTitle,
          weekNumber: activeWeekNum,
        })
      );
    }
  }

  // 5B. Sunday: Buffer Half-Day (3 hours = 180 mins, e.g. 09:00–12:00) + afternoon OBE Level project
  const sunCells = grid.Sun;
  const bufferRun =
    findContiguousRun(sunCells, 12, 9 * 60, 13 * 60, () => true) ||
    findContiguousRun(sunCells, 8, 9 * 60, 15 * 60, () => true);

  if (bufferRun) {
    const blockId = 'wknd-buffer-sun-1';
    occupyCells(sunCells, bufferRun.startSlot, bufferRun.endSlot, blockId, true);
    slots.push(
      createBlock({
        id: blockId,
        day: 'Sun',
        startMinute: bufferRun.startMinute,
        endMinute: bufferRun.endMinute,
        subject: 'Sunday Buffer Half-Day — Reading, Catch-Up & Family Rest',
        obeCode: 'BUFFER',
        rowCategory: 'read',
        ledBy: 'Self / Kids (Family Buffer Window)',
        type: 'buffer',
        role: 'self_study',
        notes: 'Free half-day to catch up, visit a museum, or rest',
      })
    );
  }

  let sunParentACount = 0;
  let sunParentBCount = 0;

  const sunParentARun = input.parentA.enabled
    ? findContiguousRun(
        sunCells,
        projectSlots,
        14 * 60,
        19 * 60,
        (c) =>
          c.parentAFree &&
          isParentFreeInSlot(input.parentA, 'Sun', c.startMinute, c.endMinute)
      )
    : null;
  const sunParentBRun =
    !sunParentARun && input.parentB.enabled
      ? findContiguousRun(
          sunCells,
          projectSlots,
          14 * 60,
          19 * 60,
          (c) =>
            c.parentBFree &&
            isParentFreeInSlot(input.parentB, 'Sun', c.startMinute, c.endMinute)
        )
      : null;
  const sunProjRun = sunParentARun || sunParentBRun;

  if (sunProjRun) {
    const isPA = Boolean(sunParentARun);
    if (isPA) sunParentACount++;
    else sunParentBCount++;
    const blockId = 'wknd-project-sun-2';
    occupyCells(sunCells, sunProjRun.startSlot, sunProjRun.endSlot, blockId, true);
    const sunPrimary = dynamicWeekendSelection.sundayPrimary;
    slots.push(
      createBlock({
        id: blockId,
        day: 'Sun',
        startMinute: sunProjRun.startMinute,
        endMinute: sunProjRun.endMinute,
        subject: sunPrimary.projectTitle,
        obeCode: sunPrimary.subjectCode,
        rowCategory: 'play',
        ledBy: isPA ? input.parentA.label || 'Parent A' : input.parentB.label || 'Parent B',
        type: 'project',
        role: isPA ? 'parent_a' : 'parent_b',
        notes: sunPrimary.projectNotes,
        pdfUrl: sunPrimary.pdfUrl,
        lessonTitle: sunPrimary.lessonTitle,
        weekNumber: activeWeekNum,
      })
    );
  }

  // Extra Sunday Portfolio / Hands-On Project block for Project & Weekend-Heavy rhythm
  if (learningRhythm === 'project_weekend') {
    const sunExtraParentB =
      input.parentB.enabled && sunParentBCount < 2
        ? findContiguousRun(
            sunCells,
            projectSlots,
            15 * 60,
            20 * 60,
            (c) =>
              c.parentBFree &&
              isParentFreeInSlot(input.parentB, 'Sun', c.startMinute, c.endMinute)
          )
        : null;
    const sunExtraParentA =
      !sunExtraParentB && input.parentA.enabled && sunParentACount < 2
        ? findContiguousRun(
            sunCells,
            projectSlots,
            15 * 60,
            20 * 60,
            (c) =>
              c.parentAFree &&
              isParentFreeInSlot(input.parentA, 'Sun', c.startMinute, c.endMinute)
          )
        : null;
    const sunExtraRun =
      sunExtraParentB ||
      sunExtraParentA ||
      findContiguousRun(sunCells, projectSlots, 14 * 60, 20 * 60, () => true);

    if (sunExtraRun) {
      const isPB = Boolean(sunExtraParentB);
      const isPA = !isPB && Boolean(sunExtraParentA);
      const blockId = 'wknd-project-sun-3';
      occupyCells(sunCells, sunExtraRun.startSlot, sunExtraRun.endSlot, blockId, true);
      slots.push(
        createBlock({
          id: blockId,
          day: 'Sun',
          startMinute: sunExtraRun.startMinute,
          endMinute: sunExtraRun.endMinute,
          subject: `${obeStage.shortBadge} Hands-On Portfolio & TMA Showcase`,
          obeCode: obeStage.iktDiscoveryBlueprint.obeCode,
          rowCategory: 'discover',
          ledBy: isPB
            ? input.parentB.label || 'Parent B'
            : isPA
            ? input.parentA.label || 'Parent A'
            : 'Self / Kids (Weekend Portfolio Studio)',
          type: 'project',
          role: isPB ? 'parent_b' : isPA ? 'parent_a' : 'self_study',
          notes:
            'Project & Weekend-Heavy rhythm: dedicated hands-on NIOS portfolio creation, experiments, and weekly showcase.',
          weekNumber: activeWeekNum,
        })
      );
    }
  }

  // ============================================================================
  // STEP 6: CHECK HARD RULES AND AUTO-REPAIR (ZERO INTERLOCK GUARANTEE)
  // ============================================================================
  const repairedSlots = repairParentOverlapsInSlots(slots, input, childAgeYears);
  const validation = validateTimetableRules(repairedSlots, input, childAgeYears);
  const finalBlocks = validation.annotatedBlocks;

  // Sort chronologically within each day
  finalBlocks.sort((a, b) => {
    const dayDiff = DAYS_OF_WEEK.indexOf(a.day) - DAYS_OF_WEEK.indexOf(b.day);
    if (dayDiff !== 0) return dayDiff;
    return timeToMinutes(a.start) - timeToMinutes(b.start);
  });

  // ============================================================================
  // Compute Hours Per Person & One-Line Summary
  // ============================================================================
  let parentAMins = 0;
  let parentBMins = 0;
  let helperMins = 0;
  let selfStudyMins = 0;
  let projectAndBufferMins = 0;

  for (const b of finalBlocks) {
    if (b.type === 'activity') continue;
    if (b.type === 'buffer') {
      projectAndBufferMins += b.durationMinutes;
      continue;
    }
    if (b.type === 'project') {
      projectAndBufferMins += b.durationMinutes;
    }
    if (b.role === 'parent_a') parentAMins += b.durationMinutes;
    else if (b.role === 'parent_b') parentBMins += b.durationMinutes;
    else if (b.role === 'helper') helperMins += b.durationMinutes;
    else if (b.role === 'self_study') selfStudyMins += b.durationMinutes;
  }

  const parentAHours = Number((parentAMins / 60).toFixed(1));
  const parentBHours = Number((parentBMins / 60).toFixed(1));
  const helperHours = Number((helperMins / 60).toFixed(1));
  const selfStudyHours = Number((selfStudyMins / 60).toFixed(1));
  const projectAndBufferHours = Number((projectAndBufferMins / 60).toFixed(1));

  const totalLearningHours = Number(
    (parentAHours + parentBHours + helperHours + selfStudyHours).toFixed(1)
  );
  const parentLedHours = Number((parentAHours + parentBHours).toFixed(1));
  const parentLedPercentage =
    totalLearningHours > 0
      ? Math.round((parentLedHours / totalLearningHours) * 100)
      : 0;

  const summaryParts: string[] = [
    `${obeStage.shortBadge}`,
    `${input.parentA.label || 'Parent A'}: ${parentAHours}h/wk`,
  ];
  if (input.parentB.enabled) {
    summaryParts.push(`${input.parentB.label || 'Parent B'}: ${parentBHours}h/wk`);
  }
  if (helperHours > 0) {
    summaryParts.push(`Helpers: ${helperHours}h/wk`);
  }
  summaryParts.push(`Independent study: ${selfStudyHours}h/wk`);
  summaryParts.push(
    `Total: ${totalLearningHours}h/wk (Age ${ageConfig.band} target: ${Math.round(
      ageConfig.parentLedShare * 100
    )}% parent-led)`
  );

  const oneLineSummary = summaryParts.join(' · ');

  // ============================================================================
  // Compute Readiness Score (0 - 100)
  // ============================================================================
  const combinedSubjects = Array.from(
    new Set<NiosSubject>([
      ...input.parentA.subjectsComfortable,
      ...(input.parentB.enabled ? input.parentB.subjectsComfortable : []),
    ])
  );
  const uniqueSubjectsCount = Math.max(
    combinedSubjects.length,
    obeStage.coreSubjectNames.length
  );

  const guidedAdultHours = parentAHours + parentBHours + helperHours;
  const targetWeeklyParentHours =
    ((ageConfig.targetDailyMinutes * 5) / 60) * ageConfig.parentLedShare;

  const timeCoveragePoints = Math.min(
    45,
    Math.round(
      (Math.max(guidedAdultHours, parentLedHours) /
        Math.max(3, targetWeeklyParentHours)) *
        38
    )
  );
  const subjectPoints = Math.min(
    25,
    Math.round((Math.max(1, combinedSubjects.length) / 5) * 25)
  );

  let flexibilityPoints = 7;
  const flexibleTypes: JobType[] = ['hybrid_wfh', 'self_employed', 'not_working'];
  if (flexibleTypes.includes(input.parentA.jobType)) flexibilityPoints += 4;
  if (input.parentB.enabled && flexibleTypes.includes(input.parentB.jobType)) {
    flexibilityPoints += 3;
  }
  const avgCommute = input.parentB.enabled
    ? (input.parentA.commuteMinutes + input.parentB.commuteMinutes) / 2
    : input.parentA.commuteMinutes;
  if (avgCommute <= 40) flexibilityPoints += 2;
  flexibilityPoints = Math.min(15, flexibilityPoints);

  const peakRangeMin =
    peakEnergyWindow === 'afternoon'
      ? 12 * 60
      : peakEnergyWindow === 'evening'
      ? 16 * 60 + 30
      : 7 * 60;
  const peakRangeMax =
    peakEnergyWindow === 'afternoon'
      ? 16 * 60 + 30
      : peakEnergyWindow === 'evening'
      ? 21 * 60
      : 12 * 60;
  const hasPeakWindowBlocks = finalBlocks.some((b) => {
    if (b.day === 'Sat' || b.day === 'Sun' || b.type === 'activity' || b.type === 'buffer') {
      return false;
    }
    const sm = timeToMinutes(b.start);
    return sm >= peakRangeMin && sm < peakRangeMax;
  });

  let supportPoints = 6;
  if (input.helpers.length > 0) supportPoints += 5;
  if (hasPeakWindowBlocks) supportPoints += 3;
  else supportPoints += 1;
  supportPoints = Math.min(15, supportPoints);

  const rawScore = timeCoveragePoints + subjectPoints + flexibilityPoints + supportPoints;
  const readinessScore = Math.max(35, Math.min(98, rawScore));

  // Delivery Model classification
  let deliveryModelCode: DeliveryModelCode = 'parent_split_shift';
  let deliveryModelTitle = `${obeStage.shortBadge} · Parent-Led, Around Your Work Hours`;
  let deliveryModelDescription = `Core ${obeStage.shortBadge} Mathematics & Language sessions are taught by parents outside work, commute and sleep hours, plus weekend projects.`;

  if (helperHours >= 3.5 && parentLedHours >= 3.5) {
    deliveryModelCode = 'hybrid_parent_helper';
    deliveryModelTitle = `${obeStage.shortBadge} · Parents + Helpers Together`;
    deliveryModelDescription = `Parents teach the main ${obeStage.shortBadge} Maths/Language sessions while helpers cover Basic Computer Skills, EVS & workbook practice.`;
  } else if (parentLedHours < 4 && (helperHours >= 3 || learningRhythm === 'project_weekend')) {
    deliveryModelCode = 'pod_tutor_anchored';
    deliveryModelTitle = `${obeStage.shortBadge} · Helper-Guided Weekdays + Weekend Projects`;
    deliveryModelDescription = `Built for demanding work/shift schedules: weekday ${obeStage.shortBadge} practice with helpers and the NIOS study books, plus parent-led weekend projects.`;
  } else if (!input.parentB.enabled) {
    deliveryModelCode = 'weekend_flex_intensive';
    deliveryModelTitle = `${obeStage.shortBadge} · One Parent + Helpers`;
    deliveryModelDescription = `Prioritises high-impact ${obeStage.shortBadge} Maths/Language sessions in your free time, weekday practice with helpers and the NIOS study books, and a free Sunday half-day.`;
  }

  const resolvedBudgetBand: BudgetBand = input.budgetBand || 'mid';
  const budgetDescriptions: Record<BudgetBand, string> = {
    low: 'Open access to all NIOS study material, verified Mumbai tutors, and local activity studios.',
    mid: 'Open access to all NIOS study material, verified Mumbai tutors, and local activity studios.',
    high: 'Open access to all NIOS study material, verified Mumbai tutors, and local activity studios.',
  };

  const rhythmLabels: Record<LearningRhythm, string> = {
    steady_daily: 'Steady Daily Routine',
    short_sprints: 'Short Focus Sprints (30m)',
    project_weekend: 'Project & Weekend-Heavy',
  };
  const peakWindowLabels: Record<PeakEnergyWindow, string> = {
    morning: 'Morning Peak (7 AM – 12 PM)',
    afternoon: 'Afternoon Peak (12 PM – 4:30 PM)',
    evening: 'Evening Peak (4:30 PM – 9 PM)',
  };
  const rhythmDescriptions: Record<LearningRhythm, string> = {
    steady_daily: `Balanced ${stdBlockMinutes}-minute weekday blocks with 15-minute breathers and weekend project studio.`,
    short_sprints:
      'High-focus 30-minute micro-blocks followed by automatic 15-minute reset breaks to prevent study fatigue.',
    project_weekend: `Lighter weekday core sessions (${ageConfig.minHoursPerDay}h/day target) with expanded Saturday & Sunday hands-on NIOS project studio.`,
  };
  const peakDescriptions: Record<PeakEnergyWindow, string> = {
    morning: 'Core Maths & Language are prioritized in 07:00–12:00 morning windows first.',
    afternoon: 'Core Maths, Language & guided study sessions are prioritized in 12:00–16:30 afternoon windows first.',
    evening: 'Core Maths & Language are prioritized in 16:30–21:00 evening windows first.',
  };

  const rhythmSummaryTitle = `${rhythmLabels[learningRhythm]} · ${
    peakEnergyWindow === 'morning'
      ? 'Morning Focus'
      : peakEnergyWindow === 'afternoon'
      ? 'Afternoon Focus'
      : 'Evening Focus'
  }`;
  const rhythmRecommendation = `${rhythmDescriptions[learningRhythm]} ${peakDescriptions[peakEnergyWindow]}`;

  const nonInterlockAudit: ParentNonInterlockAudit = {
    parentALabel: input.parentA.label || 'Parent A',
    parentABusyWindowSummary: formatParentBusyWindowSummary(input.parentA),
    parentASleepWindowSummary: `${input.parentA.sleepStart}–${input.parentA.sleepEnd}`,
    parentAOverlapMinutes: validation.parentAOverlapMinutes,
    parentBEnabled: input.parentB.enabled,
    parentBLabel: input.parentB.label || 'Parent B',
    parentBBusyWindowSummary: formatParentBusyWindowSummary(input.parentB),
    parentBSleepWindowSummary: input.parentB.enabled
      ? `${input.parentB.sleepStart}–${input.parentB.sleepEnd}`
      : 'N/A',
    parentBOverlapMinutes: validation.parentBOverlapMinutes,
    zeroInterlockVerified:
      validation.parentAOverlapMinutes === 0 && validation.parentBOverlapMinutes === 0,
  };

  const reasons: string[] = [
    `Follows ${obeStage.fullTitle}: covers ${obeStage.coreSubjectNames.map(stripCodesForCopy).join(
      ', '
    )} plus Indian knowledge & vocational subjects (${obeStage.iktAndVocationalNames.map(stripCodesForCopy).join(', ')}) for Age ${childAgeYears} (${ageConfig.minHoursPerDay}–${ageConfig.maxHoursPerDay}h/day${
      childAgeYears < 10 ? ', sessions kept to 45 minutes max' : ''
    }).`,
    `Fits around your day: no study time during ${nonInterlockAudit.parentALabel}'s work, commute or sleep (${nonInterlockAudit.parentABusyWindowSummary}, sleep ${nonInterlockAudit.parentASleepWindowSummary})${
      input.parentB.enabled
        ? ` or ${nonInterlockAudit.parentBLabel}'s (${nonInterlockAudit.parentBBusyWindowSummary}, sleep ${nonInterlockAudit.parentBSleepWindowSummary})`
        : ''
    }.`,
    `Tuned to ${rhythmLabels[learningRhythm]} & ${peakWindowLabels[peakEnergyWindow]}: ${rhythmDescriptions[learningRhythm]}`,
  ];

  return {
    readinessScore,
    deliveryModelCode,
    deliveryModelTitle,
    deliveryModelDescription,
    budgetTier: resolvedBudgetBand,
    budgetRecommendation: budgetDescriptions[resolvedBudgetBand],
    learningRhythm,
    peakEnergyWindow,
    rhythmSummaryTitle,
    rhythmRecommendation,
    reasons,
    childAgeYears,
    obeStageCode: ageConfig.obeStageCode,
    obeStageTitle: obeStage.fullTitle,
    ageBandConfig: ageConfig,
    oneLineSummary,
    ruleViolations: validation.violations,
    nonInterlockAudit,
    weeklyStats: {
      parentAHours,
      parentBHours,
      helperHours,
      selfStudyHours,
      projectAndBufferHours,
      totalLearningHours,
      parentLedPercentage,
      coveredCoreSubjectsCount: uniqueSubjectsCount,
    },
    weeklyTimetable: finalBlocks,
  };
}

/**
 * Generates an RFC-5545 .ics calendar string for downloading the 7-day timetable
 */
export function generateTimetableIcs(
  blocks: TimetableSlot[],
  childName: string,
  oneLineSummary: string
): string {
  const dayToByDay: Record<DayOfWeek, string> = {
    Mon: 'MO',
    Tue: 'TU',
    Wed: 'WE',
    Thu: 'TH',
    Fri: 'FR',
    Sat: 'SA',
    Sun: 'SU',
  };
  const dayToDateStr: Record<DayOfWeek, string> = {
    Mon: '20261109',
    Tue: '20261110',
    Wed: '20261111',
    Thu: '20261112',
    Fri: '20261113',
    Sat: '20261114',
    Sun: '20261115',
  };

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GharShala//Mumbai NIOS Homeschool Timetable//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:GharShalaHub - ${childName} NIOS Timetable`,
    `X-WR-CALDESC:${oneLineSummary}`,
  ];

  for (const b of blocks) {
    const datePrefix = dayToDateStr[b.day];
    const startClean = (b.start || b.startTime).replace(':', '') + '00';
    const endClean = (b.end || b.endTime).replace(':', '') + '00';
    lines.push(
      'BEGIN:VEVENT',
      `UID:${b.id}@gharshala.in`,
      `DTSTAMP:20261109T090000Z`,
      `DTSTART:${datePrefix}T${startClean}`,
      `DTEND:${datePrefix}T${endClean}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${dayToByDay[b.day]}`,
      `SUMMARY:${b.subject} (${b.ledBy})`,
      `DESCRIPTION:Type: ${b.type.toUpperCase()} | Led by: ${b.ledBy} | ${b.notes}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Generates a formatted WhatsApp share URL (`https://wa.me/?text=...`)
 */
export function buildWhatsAppShareUrl(
  childName: string,
  oneLineSummary: string,
  blocks: TimetableSlot[]
): string {
  const sampleLines = DAYS_OF_WEEK.map((day) => {
    const dayBlocks = blocks.filter((b) => b.day === day);
    if (dayBlocks.length === 0) return `${day}: Free`;
    const items = dayBlocks
      .map((b) => `${b.start}–${b.end} ${b.subject} [${b.ledBy}]`)
      .join(', ');
    return `*${day}*: ${items}`;
  });

  const text = [
    `*GharShalaHub NIOS Weekly Timetable — ${childName}*`,
    `Summary: ${oneLineSummary}`,
    '',
    ...sampleLines,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Dynamically updates BOTH weekday (`Mon–Fri`) AND weekend (`Sat & Sun`) slots in any
 * `weeklyTimetable` array for a given `weekNumber` (1..52) and `targetSyllabusWeeks` (8..52):
 *   1. Rotates subject blueprints across weekday slots by `weekNumber` so every week
 *      varies its subject sequence and swaps afternoon independent slot time windows.
 *   2. Maps every weekday slot to its sequential chapter/lesson from the NIOS SLM PDFs
 *      so that 100% of the syllabus is completed across `1..targetSyllabusWeeks`.
 *   3. Updates Saturday & Sunday project slots with that week's chapter-specific projects
 *      from the child's assigned subjects.
 */
export interface ScheduledWeekendProject {
  title: string;
  /** e.g. "Saturday · 08:30 – 09:15" (multiple sessions joined with " · "). */
  windowLabel: string;
  pdfUrl?: string;
  subjectCode?: string;
  lessonTitle?: string;
  /** Who leads the (first) session. */
  ledBy?: string;
  notes?: string;
}

/**
 * Weekend projects exactly as scheduled in a week's timetable: the Sat/Sun slots whose ids were
 * returned in `weekendProjectSlotIds` by `applyDynamicWeekProjectsToTimetable`, ordered Saturday
 * then Sunday by start time. A project scheduled in several sessions is listed once with all windows.
 */
export function listScheduledWeekendProjects(
  slots: TimetableSlot[],
  weekendProjectSlotIds: readonly string[]
): ScheduledWeekendProject[] {
  const scheduledIds = new Set(weekendProjectSlotIds);
  const dayOrder: Record<string, number> = { Sat: 0, Sun: 1 };
  const projectSlots = slots
    .filter((slot) => scheduledIds.has(slot.id))
    .sort(
      (a, b) =>
        (dayOrder[a.day] ?? 9) - (dayOrder[b.day] ?? 9) ||
        String(a.start || a.startTime || '').localeCompare(String(b.start || b.startTime || ''))
    );

  const entries: ScheduledWeekendProject[] = [];
  for (const slot of projectSlots) {
    const title = slot.subject.trim();
    if (!title) continue;
    const dayLabel = slot.day === 'Sat' ? 'Saturday' : 'Sunday';
    const window = `${dayLabel} · ${slot.start || slot.startTime} – ${slot.end || slot.endTime}`;
    const existing = entries.find((e) => e.title.toLowerCase() === title.toLowerCase());
    if (existing) {
      existing.windowLabel = `${existing.windowLabel} · ${window}`;
    } else {
      entries.push({
        title,
        windowLabel: window,
        pdfUrl: slot.pdfUrl,
        subjectCode: slot.obeCode,
        lessonTitle: slot.lessonTitle,
        ledBy: slot.ledBy || slot.mentorLabel,
        notes: slot.notes,
      });
    }
  }
  return entries;
}

export function applyDynamicWeekProjectsToTimetable(params: {
  slots: TimetableSlot[];
  stageCode: ObeStageCode;
  quizInput: QuizInput;
  weekNumber: number;
  targetSyllabusWeeks?: number;
  catalogOverride?: NiosSubjectProjectItem[];
}): {
  updatedSlots: TimetableSlot[];
  /**
   * Candidate project for every assigned subject this week. Only some of them are actually
   * placed in the timetable — use `weekendProjectSlotIds` for what is scheduled.
   */
  assignedWeekendProjects: NiosSubjectProjectItem[];
  /** Ids of the Sat/Sun slots (in `updatedSlots`) that were assigned a weekend project. */
  weekendProjectSlotIds: string[];
  syllabusProgress: {
    activeWeekNumber: number;
    targetSyllabusWeeks: number;
    idealRecommendedWeeks: number;
    completionPercentage: number;
    completedLessonsCount: number;
    totalLessonsCount: number;
  };
} {
  const { slots, stageCode, quizInput, weekNumber, catalogOverride } = params;
  const customSubjectsList = (quizInput.customSubjects || []).filter(
    (name) => !isSubjectExcludedForStage(name, stageCode)
  );
  const idealMeta = getIdealSyllabusWeeksForStage(
    stageCode,
    customSubjectsList.length
  );

  const safeWeek = Math.max(1, Math.round(weekNumber || 1));
  const safeTargetWeeks = resolveTargetSyllabusWeeks(
    stageCode,
    params.targetSyllabusWeeks || quizInput.targetSyllabusWeeks,
    customSubjectsList.length
  );

  const selection = selectDynamicWeekendProjectsForWeek({
    stageCode,
    weekNumber: safeWeek,
    targetSyllabusWeeks: safeTargetWeeks,
    parentASubjects: quizInput.parentA?.subjectsComfortable || [],
    parentBSubjects: quizInput.parentB?.enabled
      ? quizInput.parentB.subjectsComfortable || []
      : [],
    customSubjects: customSubjectsList,
    catalogOverride,
  });

  const obeStage =
    OBE_STAGE_CURRICULUM_MAP[stageCode] || OBE_STAGE_CURRICULUM_MAP.LEVEL_B;

  // Build custom subject blueprints if any
  const customBlueprints: ObeLevelSubjectBlueprint[] = customSubjectsList.map(
    (cName) => ({
      obeCode: 'CUSTOM',
      subjectName: cName,
      mappedNiosCategory: cName,
      rowCategory: inferBlockRowCategory({
        subject: cName,
        type: 'drill',
        role: 'parent_a',
      }),
      dailyTopics: [cName, cName, cName, cName, cName],
    })
  );

  // Pool of parent-led blueprints & independent/helper blueprints for weekday rotation
  const parentBlueprintPool: ObeLevelSubjectBlueprint[] = [
    obeStage.morningMathBlueprint,
    obeStage.morningLangBlueprint,
    obeStage.evsOrScienceBlueprint,
    obeStage.socialOrSecondCoreBlueprint,
    ...customBlueprints,
  ];

  const independentBlueprintPool: ObeLevelSubjectBlueprint[] = [
    obeStage.computerSkillsBlueprint,
    obeStage.iktDiscoveryBlueprint,
    obeStage.yogaAndVocationalBlueprint,
    obeStage.evsOrScienceBlueprint,
    obeStage.socialOrSecondCoreBlueprint,
    ...customBlueprints,
  ];

  // Track how many times each obeCode has been scheduled in the current week
  const subjectWeeklyCount: Record<string, number> = {};

  // Selected-subject mode: only the child's chosen subjects, each parent leading their own.
  const selectedPlan = buildSelectedSubjectPlan(stageCode, quizInput);
  const planWeeklyCount = new Map<string, number>();
  const planDayUse = new Map<string, Set<string>>();
  const pickPlanItem = (slot: TimetableSlot, dIdx: number): SelectedSubjectPlanItem => {
    const comfortPool =
      slot.role === 'parent_a'
        ? selectedPlan.filter((it) => it.comfortA)
        : slot.role === 'parent_b'
        ? selectedPlan.filter((it) => it.comfortB)
        : [];
    const pool = comfortPool.length > 0 ? comfortPool : selectedPlan;
    const usedToday = planDayUse.get(slot.day) ?? new Set<string>();
    const offset = (safeWeek - 1 + dIdx) % pool.length;
    let best = pool[offset];
    let bestScore = Number.POSITIVE_INFINITY;
    for (let i = 0; i < pool.length; i++) {
      const it = pool[(offset + i) % pool.length];
      // Fewer sessions so far wins; core subjects (Maths, main language, EVS/Science) count half,
      // so they get roughly twice the time; repeating a subject on the same day is avoided.
      const score = (planWeeklyCount.get(it.key) ?? 0) / (it.isCore ? 2 : 1) + (usedToday.has(it.key) ? 1.5 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = it;
      }
    }
    planWeeklyCount.set(best.key, (planWeeklyCount.get(best.key) ?? 0) + 1);
    usedToday.add(best.key);
    planDayUse.set(slot.day, usedToday);
    return best;
  };

  // Group slots by day so we can also swap independent/helper slot times on alternate weeks
  const workingCopy = slots.map((s) => ({ ...s }));

  for (let dIdx = 0; dIdx < WEEKDAYS.length; dIdx++) {
    const day = WEEKDAYS[dIdx];
    const dayIndieIndices: number[] = [];
    workingCopy.forEach((s, idx) => {
      if (
        s.day === day &&
        s.role !== 'activity' &&
        (s.role === 'self_study' || s.role === 'helper')
      ) {
        dayIndieIndices.push(idx);
      }
    });

    // On even weeks (or rotating by weekNumber), swap the time windows of independent slots
    // on the same day if they share the same role ('self_study') so time windows also vary across weeks
    if (safeWeek > 1 && dayIndieIndices.length >= 2 && (safeWeek + dIdx) % 2 === 0) {
      const firstIdx = dayIndieIndices[0];
      const lastIdx = dayIndieIndices[dayIndieIndices.length - 1];
      if (workingCopy[firstIdx].role === workingCopy[lastIdx].role) {
        const tmpStart = workingCopy[firstIdx].start;
        const tmpEnd = workingCopy[firstIdx].end;
        const tmpStartTime = workingCopy[firstIdx].startTime;
        const tmpEndTime = workingCopy[firstIdx].endTime;
        const tmpDur = workingCopy[firstIdx].durationMinutes;

        workingCopy[firstIdx].start = workingCopy[lastIdx].start;
        workingCopy[firstIdx].end = workingCopy[lastIdx].end;
        workingCopy[firstIdx].startTime = workingCopy[lastIdx].startTime;
        workingCopy[firstIdx].endTime = workingCopy[lastIdx].endTime;
        workingCopy[firstIdx].durationMinutes = workingCopy[lastIdx].durationMinutes;

        workingCopy[lastIdx].start = tmpStart;
        workingCopy[lastIdx].end = tmpEnd;
        workingCopy[lastIdx].startTime = tmpStartTime;
        workingCopy[lastIdx].endTime = tmpEndTime;
        workingCopy[lastIdx].durationMinutes = tmpDur;
      }
    }
  }

  let satProjIdx = 0;
  let sunProjIdx = 0;
  const weekendProjectSlotIds: string[] = [];
  let weekdayParentSlotCounter = 0;
  let weekdayIndieSlotCounter = 0;

  const updatedSlots = workingCopy.map((slot) => {
    // 1. Fixed outdoor/social activities stay untouched
    if (slot.role === 'activity' || slot.type === 'activity') {
      return slot;
    }

    // 2. Weekend Buffer slot stays buffer (with week-aware note)
    if ((slot.day === 'Sat' || slot.day === 'Sun') && slot.type === 'buffer') {
      return {
        ...slot,
        weekNumber: safeWeek,
      };
    }

    // 3. Weekend Project slots (`Sat` / `Sun`)
    const isWeekendProject =
      (slot.day === 'Sat' || slot.day === 'Sun') &&
      (slot.type === 'project' ||
        slot.id.startsWith('wknd-project') ||
        slot.subject.toLowerCase().includes('weekend project') ||
        slot.subject.toLowerCase().includes('maker') ||
        slot.subject.toLowerCase().includes('lesson') ||
        slot.subject.toLowerCase().includes('lab'));

    if (isWeekendProject) {
      weekendProjectSlotIds.push(slot.id);
      if (slot.day === 'Sat') {
        const targetProj =
          satProjIdx === 0 ? selection.saturdayPrimary : selection.saturdaySecondary;
        satProjIdx++;
        return {
          ...slot,
          subject: targetProj.projectTitle,
          obeCode: targetProj.subjectCode,
          notes: targetProj.projectNotes,
          pdfUrl: targetProj.pdfUrl,
          lessonTitle: targetProj.lessonTitle,
          weekNumber: safeWeek,
        };
      } else {
        const targetProj =
          sunProjIdx === 0 ? selection.sundayPrimary : selection.saturdaySecondary;
        sunProjIdx++;
        return {
          ...slot,
          subject: targetProj.projectTitle,
          obeCode: targetProj.subjectCode,
          notes: targetProj.projectNotes,
          pdfUrl: targetProj.pdfUrl,
          lessonTitle: targetProj.lessonTitle,
          weekNumber: safeWeek,
        };
      }
    }

    // 4. Weekday Academic / Guided / Self-Study Slots (`Mon`..`Fri`)
    const dIdx = Math.max(0, WEEKDAYS.indexOf(slot.day));
    const isParentSlot = slot.role === 'parent_a' || slot.role === 'parent_b';

    let chosenBp: ObeLevelSubjectBlueprint;
    if (selectedPlan.length > 0) {
      chosenBp = selectedBlueprintForDay(pickPlanItem(slot, dIdx), dIdx + safeWeek - 1);
    } else if (isParentSlot) {
      const poolIdx =
        (weekdayParentSlotCounter + (safeWeek - 1) * 2 + dIdx) %
        parentBlueprintPool.length;
      chosenBp = parentBlueprintPool[poolIdx];
      weekdayParentSlotCounter++;
    } else {
      const poolIdx =
        (weekdayIndieSlotCounter + (safeWeek - 1) + dIdx) %
        independentBlueprintPool.length;
      chosenBp = independentBlueprintPool[poolIdx];
      weekdayIndieSlotCounter++;
    }

    const codeKey = chosenBp.obeCode || chosenBp.subjectName;
    const countSoFar = subjectWeeklyCount[codeKey] || 0;
    subjectWeeklyCount[codeKey] = countSoFar + 1;

    const progressiveLesson = getProgressiveWeekdayTopicForSlot({
      obeCode: chosenBp.obeCode,
      fallbackSubjectName: chosenBp.subjectName,
      weekNumber: safeWeek,
      targetSyllabusWeeks: safeTargetWeeks,
      dayIndex: dIdx,
      slotOrderInWeek: countSoFar,
      // Subjects without NIOS lesson data use their own weekly topics (not "Lesson 1/17").
      fallbackTopics: selectedPlan.length > 0 ? chosenBp.dailyTopics : undefined,
    });

    return {
      ...slot,
      subject: progressiveLesson.topicTitle,
      obeCode: chosenBp.obeCode,
      rowCategory: chosenBp.rowCategory,
      pdfUrl: progressiveLesson.pdfUrl,
      lessonTitle: progressiveLesson.phaseBadge,
      weekNumber: safeWeek,
      notes: `Week ${safeWeek} of ${safeTargetWeeks} (${progressiveLesson.phaseBadge}) · ${stripCodesForCopy(chosenBp.subjectName)}`,
    };
  });

  // Sort chronologically within each day in case independent slot times were swapped
  updatedSlots.sort((a, b) => {
    const dayDiff = DAYS_OF_WEEK.indexOf(a.day) - DAYS_OF_WEEK.indexOf(b.day);
    if (dayDiff !== 0) return dayDiff;
    return timeToMinutes(a.start) - timeToMinutes(b.start);
  });

  const completionPercentage = Math.min(
    100,
    Math.round((safeWeek / safeTargetWeeks) * 100)
  );
  const completedLessonsCount = Math.min(
    idealMeta.totalLessonsCount,
    Math.round((safeWeek / safeTargetWeeks) * idealMeta.totalLessonsCount)
  );

  return {
    updatedSlots,
    assignedWeekendProjects: selection.allAssignedProjectsForWeek,
    weekendProjectSlotIds,
    syllabusProgress: {
      activeWeekNumber: safeWeek,
      targetSyllabusWeeks: safeTargetWeeks,
      idealRecommendedWeeks: idealMeta.idealWeeks,
      completionPercentage,
      completedLessonsCount,
      totalLessonsCount: idealMeta.totalLessonsCount,
    },
  };
}


// ============================================================================
// SELECTED SUBJECT PLAN
// The child's subjects are the union of what the parents chose in the quiz
// (each parent's "comfortable guiding" list) plus any custom subjects. The weekday
// timetable, the weekly re-labelling and the Courses tab all use this single list,
// so only selected subjects are scheduled. Each parent leads the subjects they chose.
// When nothing was selected, callers fall back to the stage's default subject pools.
// ============================================================================

export interface SelectedSubjectPlanItem {
  /** Stable key: canonical label (e.g. "Marathi (B111)") or the custom subject name. */
  key: string;
  /** Canonical label shown to parents, e.g. "Marathi (B111)", or the custom subject name. */
  label: string;
  /** Subject name without code, e.g. "Marathi". */
  name: string;
  /** Official subject code (e.g. "B111", "211") or "CUSTOM". */
  code: string;
  group: ObeSubjectGroupKey | 'CUSTOM';
  /** One or more day-topic blueprints (EVS has two variants); `blueprints[0]` is the main one. */
  blueprints: ObeLevelSubjectBlueprint[];
  comfortA: boolean;
  comfortB: boolean;
  isMath: boolean;
  /** Maths, the main language and EVS / Science / Social Science get more weekly time. */
  isCore: boolean;
  /** Hands-on / IKT / custom subjects use 30-minute blocks. */
  shortBlock: boolean;
}

const planCodeTokens = (code: string) =>
  code
    .split('/')
    .map((t) => t.replace(/^NIOS\s*/i, '').trim().toUpperCase())
    .filter(Boolean);

function genericBlueprintForSubject(
  name: string,
  code: string,
  group: ObeSubjectGroupKey | 'CUSTOM',
  shortBadge: string
): ObeLevelSubjectBlueprint {
  const topics: [string, string, string, string, string] =
    group === 'GROUP_1'
      ? [
          `${name}: Reading & Comprehension`,
          `${name}: Writing Practice (Sentences, Letters & Short Paragraphs)`,
          `${name}: Grammar & Vocabulary in Context`,
          `${name}: Poems, Stories & Recitation`,
          `${name}: Listening, Speaking & Weekly Review`,
        ]
      : group === 'GROUP_3'
      ? [
          `${name}: Observe & Learn the Technique`,
          `${name}: Tools, Materials & Safe Handling`,
          `${name}: Guided Hands-On Practice`,
          `${name}: Create a Small Piece`,
          `${name}: Portfolio & Weekly Review`,
        ]
      : group === 'CUSTOM'
      ? [
          `${name}: Concept & Guided Practice (${shortBadge})`,
          `${name}: Applied Exercises & Skill Building (${shortBadge})`,
          `${name}: Interactive Activity & Review (${shortBadge})`,
          `${name}: Workbook & Creative Application (${shortBadge})`,
          `${name}: Weekly Mastery Check & Portfolio (${shortBadge})`,
        ]
      : [
          `${name}: Concept Introduction & Guided Examples`,
          `${name}: Text Reading & Worked Examples`,
          `${name}: Applied Practice & Activities`,
          `${name}: Exercises & Self-Check Questions`,
          `${name}: Weekly Revision`,
        ];
  return {
    obeCode: code,
    subjectName: code === 'CUSTOM' ? name : `${name} (${code})`,
    mappedNiosCategory: name as NiosSubject,
    rowCategory: inferBlockRowCategory({
      subject: topics[0],
      type: group === 'GROUP_3' ? 'project' : 'drill',
      role: 'parent_a',
    }),
    dailyTopics: topics,
  };
}

/**
 * Builds the child's subject plan for `stageCode` from the quiz selections. Returns [] when no
 * subject was selected (callers then keep the stage's default subject pools).
 */
export function buildSelectedSubjectPlan(
  stageCode: ObeStageCode,
  quizInput: Pick<QuizInput, 'parentA' | 'parentB' | 'customSubjects' | 'helpers'>
): SelectedSubjectPlanItem[] {
  const obeStage = OBE_STAGE_CURRICULUM_MAP[stageCode] || OBE_STAGE_CURRICULUM_MAP.LEVEL_B;
  const customs = Array.from(
    new Set(
      (quizInput.customSubjects || [])
        .map((c) => String(c || '').trim())
        .filter((c) => c && !isSubjectExcludedForStage(c, stageCode))
    )
  );
  const rawA = quizInput.parentA?.subjectsComfortable || [];
  const rawB = quizInput.parentB?.enabled ? quizInput.parentB.subjectsComfortable || [] : [];
  const rawHelpers = (quizInput.helpers || []).flatMap((h) => h?.subjectsSupported || []);

  const normA = normalizeSubjectsForStage(rawA, stageCode, customs);
  const normB = normalizeSubjectsForStage(rawB, stageCode, customs);
  const normH = normalizeSubjectsForStage(rawHelpers, stageCode, customs);

  const stageItems = getAllStageSubjectItems(stageCode);
  const itemByLabel = new Map(stageItems.map((i) => [i.label, i]));
  const customLower = new Set(customs.map((c) => c.toLowerCase()));

  // Existing hand-written stage blueprints, keyed by every code they cover.
  const blueprintsByCode = new Map<string, ObeLevelSubjectBlueprint[]>();
  for (const bp of [
    obeStage.morningMathBlueprint,
    obeStage.morningLangBlueprint,
    obeStage.evsOrScienceBlueprint,
    obeStage.socialOrSecondCoreBlueprint,
    obeStage.computerSkillsBlueprint,
    obeStage.iktDiscoveryBlueprint,
    obeStage.yogaAndVocationalBlueprint,
  ]) {
    for (const token of planCodeTokens(bp.obeCode)) {
      const list = blueprintsByCode.get(token) ?? [];
      if (!list.includes(bp)) list.push(bp);
      blueprintsByCode.set(token, list);
    }
  }

  // Selected labels in a stable order: parent A, parent B, helpers, then custom subjects.
  const ordered: string[] = [];
  for (const label of [...normA, ...normB, ...normH, ...customs]) {
    if (!ordered.some((l) => l.toLowerCase() === label.toLowerCase())) ordered.push(label);
  }

  const plan: SelectedSubjectPlanItem[] = [];
  let primaryLanguageAssigned = false;
  for (const label of ordered) {
    const lower = label.toLowerCase();
    const comfortA = normA.some((l) => l.toLowerCase() === lower);
    const comfortB = normB.some((l) => l.toLowerCase() === lower);
    const stageItem = itemByLabel.get(label);

    if (!stageItem) {
      if (!customLower.has(lower)) continue; // unknown legacy label that didn't normalise
      plan.push({
        key: label,
        label,
        name: label,
        code: 'CUSTOM',
        group: 'CUSTOM',
        blueprints: [genericBlueprintForSubject(label, 'CUSTOM', 'CUSTOM', obeStage.shortBadge)],
        comfortA,
        comfortB,
        isMath: false,
        isCore: false,
        shortBlock: true,
      });
      continue;
    }

    const code = stageItem.code.toUpperCase();
    const token = code.replace(/^NIOS\s*/i, '');
    // Sanskrit (116) shares the Indian Knowledge Tradition blueprint (Veda / Vijnana / Sanskrit).
    const handWritten =
      blueprintsByCode.get(token) ||
      (/116$|148$/.test(token) ? blueprintsByCode.get(planCodeTokens(obeStage.iktDiscoveryBlueprint.obeCode)[0]) : undefined);
    const blueprints =
      handWritten && handWritten.length > 0
        ? handWritten
        : [genericBlueprintForSubject(stageItem.name, stageItem.code, stageItem.group, obeStage.shortBadge)];
    const isMath = /103$|211$/.test(token);
    const isLanguage = stageItem.group === 'GROUP_1';
    const isPrimaryLanguage = isLanguage && !primaryLanguageAssigned;
    if (isPrimaryLanguage) primaryLanguageAssigned = true;
    const isCore = isMath || isPrimaryLanguage || /102$|105$|212$|213$/.test(token);
    const isIktOrVoc = /14[5-9]$|116$/.test(token);

    plan.push({
      key: label,
      label,
      name: stageItem.name,
      code: stageItem.code,
      group: stageItem.group,
      blueprints,
      comfortA,
      comfortB,
      isMath,
      isCore,
      shortBlock: stageItem.group === 'GROUP_3' || isIktOrVoc,
    });
  }
  return plan;
}

/**
 * Order of the child's subjects for weekday `dayIndex`: Maths first, then the main language,
 * then the remaining subjects rotated by day so every subject leads on some day.
 */
export function orderSelectedSubjectsForDay(plan: SelectedSubjectPlanItem[], dayIndex: number): SelectedSubjectPlanItem[] {
  const math = plan.filter((p) => p.isMath);
  const primaryLang = plan.filter((p) => !p.isMath && p.group === 'GROUP_1' && p.isCore);
  const rest = plan.filter((p) => !math.includes(p) && !primaryLang.includes(p));
  const shift = rest.length > 0 ? dayIndex % rest.length : 0;
  return [...math, ...primaryLang, ...rest.slice(shift), ...rest.slice(0, shift)];
}

/** The blueprint variant of `item` for a weekday (EVS alternates between its two variants). */
export function selectedBlueprintForDay(item: SelectedSubjectPlanItem, dayIndex: number): ObeLevelSubjectBlueprint {
  return item.blueprints[dayIndex % item.blueprints.length];
}
