import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  RotateCcw,
  Search,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  OBE_LEVEL_SCHEME_RULES,
  OBE_GRADING_NORMS,
  OBE_GROUP1_LANGUAGES,
  OBE_GROUP2_ACADEMIC,
  OBE_GROUP3_PREVOCATIONAL,
  getSubjectCodeForLevel,
  validateObeSubjectCombination,
  type ObeProspectusLevelKey,
} from '../data/niosObeProspectusCatalog';
import { SLM_BOOK_LESSONS } from '../data/niosSlmBookCatalog';

/** Real lesson titles of a NIOS SLM book, e.g. "Lesson 1: Concept of Family and Interpersonal Relations". */
const bookLessonTitles = (code: string): string[] =>
  (SLM_BOOK_LESSONS[code] || []).map((l) => l.replace(/^.*?·\s*/, ''));

interface CurriculumMapPageProps {
  onStartCheck: () => void;
  onBackToLanding: () => void;
}

export type ObeLevelId = 'level-a' | 'level-b' | 'level-c' | 'secondary-10';
export type SubjectTrackFilter = 'ALL' | 'GROUP_1' | 'GROUP_2' | 'GROUP_3';

export interface ObeSubjectItem {
  code: string;
  title: string;
  track: 'GROUP_1' | 'GROUP_2' | 'GROUP_3';
  trackLabel: string;
  weeklyBlocksRecommended: string;
  schedulingSlotType: string;
  summary: string;
  pdfUrl: string;
  pdfLabel: string;
  unitsAndLessons: string[];
}

export interface ObeLevelCurriculum {
  id: ObeLevelId;
  shortLabel: string;
  title: string;
  formalEquivalent: string;
  minAgeRule: string;
  targetAgeGroup: string;
  dailyStudyHours: string;
  parentLedRatio: string;
  maxBlockCap: string;
  heroImage: string;
  heroImageAlt: string;
  overview: string;
  assessmentPattern: string;
  progressionOutcome: string;
  subjects: ObeSubjectItem[];
}

export const NIOS_OBE_ENGLISH_MEDIUM_URL =
  'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/obesimen.aspx';

export const NIOS_SECONDARY_COURSES_URL =
  'https://nios.ac.in/online-course-material/secondary-courses.aspx';

export const NIOS_OBE_LEVELS_DATA: ObeLevelCurriculum[] = [
  {
    id: 'level-a',
    shortLabel: 'OBE Level A',
    title: 'Level A · Foundational Primary Stage',
    formalEquivalent: 'Equivalent to Class 3 (Foundational Primary · Classes I–III)',
    minAgeRule: 'Minimum 7 years as on 31st March (6–14 yrs OBE Children Programme)',
    targetAgeGroup: 'Ages 7–9 (Class 3 Equivalent Foundation)',
    dailyStudyHours: '1.5 – 2.0 hrs / day (450 hrs/yr)',
    parentLedRatio: '70% Parent-Led · 30% Guided Play & Helper Practice',
    maxBlockCap: 'Max 30–45 mins per block (Under-10 Rule)',
    heroImage: '/src/assets/images/obe_level_a_foundation_1794496893055.jpg',
    heroImageAlt:
      '7-year-old Indian child learning NIOS OBE Level A Mathematics with an abacus, Environmental Studies with a potted plant, and Basic Computer Skills',
    overview:
      'Under the NIOS OBE 2026–27 scheme, Level A requires a minimum of 4 subjects (≥1 Language from Group 1, ≥2 Academic subjects from Group 2, and ≥1 Pre-Vocational subject from Group 3; up to max 7 subjects total) across 450 study hours.',
    assessmentPattern:
      'Annual February Exam (2.5 hrs · 100 marks per subject) · Minimum Pass Grade D (33–44%) · 5 chances over 5 years.',
    progressionOutcome:
      'Qualifies learner for progression to NIOS OBE Level B (Class 5 Equivalent).',
    subjects: [
      {
        code: 'A102',
        title: 'Environmental Studies (EVS)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (Levels A & B Only)',
        weeklyBlocksRecommended: '4 blocks / week (30 mins each)',
        schedulingSlotType: 'Parent Window + Saturday Nature Walk',
        summary:
          'Family and relations, neighbourhood professions and public services, festivals, the environment and its conservation, sun, moon and seasons, basic needs, food, body care, transport and communication, and national identity.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/EVS_Level_A_english_medium.pdf',
        pdfLabel: 'EVS_Level_A_english_medium.pdf',
        unitsAndLessons: bookLessonTitles('A102'),
      },
      {
        code: 'A103',
        title: 'Mathematics',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject',
        weeklyBlocksRecommended: '5 blocks / week (30–45 mins each)',
        schedulingSlotType: 'Morning Parent-Free Window (Priority #1)',
        summary:
          'Reading and writing numbers up to 1000, addition and subtraction, multiplication, division, fractions, measurement, and geometrical figures.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Math_Level_A_english_medium.pdf',
        pdfLabel: 'Math_Level_A_english_medium.pdf',
        unitsAndLessons: bookLessonTitles('A103'),
      },
      {
        code: 'A104',
        title: 'Basic Computer Skills',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject',
        weeklyBlocksRecommended: '2 blocks / week (30 mins each)',
        schedulingSlotType: 'Helper-Supervised or Afternoon Practice Slot',
        summary:
          'What a computer is and how it works, input, output and storage devices, the operating system, Paint and computer games, and word processing.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Basic_Computer-skills_Level_A_english_medium.pdf',
        pdfLabel: 'Basic_Computer-skills_Level_A_english_medium.pdf',
        unitsAndLessons: bookLessonTitles('A104'),
      },
      {
        code: 'A145',
        title: 'Veda (Indian Knowledge Tradition)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '1–2 blocks / week (25 mins each)',
        schedulingSlotType: 'Morning Routine or Family Circle',
        summary:
          'Introduces foundational ethical values, gratitude towards nature and family, and simple peace invocations in English medium.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/indian_knowledge_tradition_level_a_veda_a145.aspx',
        pdfLabel: 'indian_knowledge_tradition_level_a_veda_a145.aspx',
        unitsAndLessons: [
          'Lesson 1: Introduction to the Wisdom of the Vedas in Simple Story Form',
          'Lesson 2: Shanti Mantras & Morning Gratitude Recitation with Meaning',
          'Lesson 3: Respect for Parents, Teachers, Elders & Guests (Matri Devo Bhava)',
          'Lesson 4: Truthfulness, Kindness & Sharing in Moral Tales',
        ],
      },
      {
        code: 'A146',
        title: 'Vijnana – Bharatiya Jnana Parampara',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '1–2 blocks / week (30 mins each)',
        schedulingSlotType: 'Weekend Discovery / Afternoon Exploration',
        summary:
          'Explores India’s traditional observation of nature, the five elements, seasonal cycles, and household medicinal plants.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vijnana-(a146).aspx',
        pdfLabel: 'vijnana-(a146).aspx',
        unitsAndLessons: [
          'Lesson 1: Pancha Mahabhuta — Earth, Water, Fire, Air & Space Around Us',
          'Lesson 2: Six Indian Seasons (Shad Ritus) & Seasonal Foods',
          'Lesson 3: Healing Plants at Home: Tulsi, Neem, Amla & Turmeric',
          'Lesson 4: Eco-Friendly Habits — Clay Pots, Leaf Plates & Zero Waste',
        ],
      },
      {
        code: 'A147',
        title: 'Yoga',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '3 blocks / week (20–30 mins each)',
        schedulingSlotType: 'Morning Movement or Evening Wind-Down',
        summary:
          'Develops posture, balance, breath awareness, and emotional calm through playful nature-inspired yoga poses.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/yoga-a147.aspx',
        pdfLabel: 'yoga-a147.aspx',
        unitsAndLessons: [
          'Lesson 1: What is Yoga? Cleanliness Habits (Shaucha) & Good Posture',
          'Lesson 2: Sukshma Vyayama — Gentle Neck, Shoulder & Ankle Warm-ups',
          'Lesson 3: Nature Asanas: Tadasana (Palm Tree), Vrikshasana (Tree) & Bhujangasana (Cobra)',
          'Lesson 4: Belly Breathing, Balloon Breath & Quiet Sitting',
        ],
      },
      {
        code: 'A116',
        title: 'Sanskrit',
        track: 'GROUP_1',
        trackLabel: 'Group 1 · Language (1 of 23 Official Languages)',
        weeklyBlocksRecommended: '1–2 blocks / week (25 mins each)',
        schedulingSlotType: 'Language Enrichment Slot',
        summary:
          'Spoken Sanskrit greetings, everyday vocabulary for objects, animals, and numbers, and melodious Subhashitani.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/level_a_sanskrit_a148.aspx',
        pdfLabel: 'NIOS Level A Sanskrit SLM Portal (A116)',
        unitsAndLessons: [
          'Lesson 1: Everyday Greetings (Namaste, Suprabhatam, Shubharatri, Mama Nama...)',
          'Lesson 2: Names of Fruits, Flowers, Birds & Domestic Animals',
          'Lesson 3: Counting 1 to 20 in Sanskrit & Simple Action Commands',
          'Lesson 4: Five Easy Subhashitani with English Meaning',
        ],
      },
      {
        code: 'A149',
        title: 'Vocational Skills (Pre-Vocational)',
        track: 'GROUP_3',
        trackLabel: 'Group 3 · Pre-Vocational Subject (1 of 16 Offered)',
        weeklyBlocksRecommended: '1 Saturday Project Block (60 mins)',
        schedulingSlotType: 'Saturday Hands-On Project Window',
        summary:
          'Hands-on motor skill development through paper craft, clay modelling, seed potting, and basic household self-reliance. Learners may choose any 1 of 16 official Group 3 Pre-Vocational subjects.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vocational-skills-(a149).aspx',
        pdfLabel: 'vocational-skills-(a149).aspx',
        unitsAndLessons: [
          'Module 1: Paper Folding (Origami), Collage Making & Natural Dye Stamping',
          'Module 2: Clay Modelling of Fruits, Pots & Geometric Solids',
          'Module 3: Kitchen Gardening — Sowing Fenugreek/Coriander & Watering Care',
          'Module 4: Folding Clothes, Organising the Study Desk & Basic Hygiene Kit (A106–A108 / A131–A143 options available)',
        ],
      },
    ],
  },
  {
    id: 'level-b',
    shortLabel: 'OBE Level B',
    title: 'Level B · Upper Primary Discovery Stage',
    formalEquivalent: 'Equivalent to Class 5 (Upper Primary · Classes IV–V)',
    minAgeRule: 'Minimum 9 years as on 31st March (6–14 yrs OBE Children Programme)',
    targetAgeGroup: 'Ages 9–11 (Class 5 Equivalent Exploration)',
    dailyStudyHours: '2.0 – 3.0 hrs / day (450 hrs/yr)',
    parentLedRatio: '50% Parent-Led · 50% Independent & Helper-Supervised',
    maxBlockCap: 'Max 45 mins per block (Under-10 Rule)',
    heroImage: '/src/assets/images/obe_level_b_intermediate_1794496894474.jpg',
    heroImageAlt:
      '10-year-old Indian child studying NIOS OBE Level B with fraction circles, map of India, solar system model, laptop folder tree, and handloom craft',
    overview:
      'Under the NIOS OBE 2026–27 scheme, Level B requires a minimum of 4 subjects (≥1 Language from Group 1, ≥2 Academic subjects from Group 2, and ≥1 Pre-Vocational subject from Group 3). Level B learners may opt for +1 additional Pre-Vocational subject (up to max 7 subjects total) across 450 study hours.',
    assessmentPattern:
      'Annual February Exam (2.5 hrs · 100 marks per subject) · Minimum Pass Grade D (33–44%) · 5 chances over 5 years.',
    progressionOutcome:
      'Qualifies learner for progression to NIOS OBE Level C (Class 8 Middle School Equivalent).',
    subjects: [
      {
        code: 'B102',
        title: 'Environmental Studies (EVS)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (Levels A & B Only)',
        weeklyBlocksRecommended: '4 blocks / week (40–45 mins each)',
        schedulingSlotType: 'Parent Concept Window + Helper Reading Slot',
        summary:
          'India\'s heritage, peace and unity, social issues, the freedom struggle, states of India, local administration, plants and animals, soil, crops and forests, energy, the solar system, food and health, the human body, common diseases, and waste disposal.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/EVS_Level_B_FINAL_english_medium.pdf',
        pdfLabel: 'EVS_Level_B_FINAL_english_medium.pdf',
        unitsAndLessons: bookLessonTitles('B102'),
      },
      {
        code: 'B103',
        title: 'Mathematics',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject',
        weeklyBlocksRecommended: '5 blocks / week (45 mins each)',
        schedulingSlotType: 'Morning Parent-Free Window (Priority #1)',
        summary:
          'Large numbers, the four operations, fractions, decimals, perimeter, area and volume, geometry, and data handling.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Math_Level_B_english_medium.pdf',
        pdfLabel: 'Math_Level_B_english_medium.pdf',
        unitsAndLessons: bookLessonTitles('B103'),
      },
      {
        code: 'B104',
        title: 'Basic Computer Skills',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject',
        weeklyBlocksRecommended: '2–3 blocks / week (40 mins each)',
        schedulingSlotType: 'Independent / Helper-Covered Practice Window',
        summary:
          'Computer basics, word processing, spreadsheets, presentations, the internet, computer security, and e-mail.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/basic_computer_level_b.pdf',
        pdfLabel: 'basic_computer_level_b.pdf',
        unitsAndLessons: bookLessonTitles('B104'),
      },
      {
        code: 'B145',
        title: 'Veda (Indian Knowledge Tradition)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '1–2 blocks / week (30 mins each)',
        schedulingSlotType: 'Afternoon Reflection or Family Discussion',
        summary:
          'Explores Vedic hymns on collective harmony, environmental stewardship, and character-building narratives from the Upanishads.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/veda_(b145).aspx',
        pdfLabel: 'veda_(b145).aspx',
        unitsAndLessons: [
          'Lesson 1: Overview of Rigveda, Yajurveda, Samaveda & Atharvaveda',
          'Lesson 2: Sangachhadhwam — Working Together in Harmony & Teamwork',
          'Lesson 3: Bhumi Sukta — Reverence for Mother Earth & Ecological Balance',
          'Lesson 4: Inspiring Stories of Satyakama Jabala, Aruni & Nachiketa',
        ],
      },
      {
        code: 'B146',
        title: 'Vijnana – Bharatiya Jnana Parampara',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '1–2 blocks / week (35 mins each)',
        schedulingSlotType: 'Weekend STEM & Heritage Slot',
        summary:
          'Introduces India’s scientific heritage in astronomy, water harvesting architecture, agricultural cycles, and preventive health.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vijnana-(b146).aspx',
        pdfLabel: 'vijnana-(b146).aspx',
        unitsAndLessons: [
          'Lesson 1: Sky Observation — Solar & Lunar Calendars, Tithis & Constellations',
          'Lesson 2: Traditional Water Harvesting Across India (Baolis, Johads, Eri, Zabo)',
          'Lesson 3: Ayurveda Dinacharya & Ritucharya — Daily & Seasonal Wellness',
          'Lesson 4: Natural Fibres, Plant Dyes & Traditional Food Preservation',
        ],
      },
      {
        code: 'B147',
        title: 'Yoga',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '3 blocks / week (30 mins each)',
        schedulingSlotType: 'Morning Physical Activity Window',
        summary:
          'Teaches the 12-step Surya Namaskar, core standing/sitting asanas, and Nadi Shodhana / Anulom-Vilom breathing for focus.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/yoga-(b147).aspx',
        pdfLabel: 'yoga-(b147).aspx',
        unitsAndLessons: [
          'Lesson 1: Yama & Niyama — Ahimsa, Satya, Santosha & Self-Discipline',
          'Lesson 2: Step-by-Step Surya Namaskar (12 Postures with Breath Coordination)',
          'Lesson 3: Trikonasana, Padmasana, Vajrasana, Paschimottanasana & Shavasana',
          'Lesson 4: Anulom-Vilom, Bhramari (Humming Bee Breath) & Mindful Focus',
        ],
      },
      {
        code: 'B116',
        title: 'Sanskrit',
        track: 'GROUP_1',
        trackLabel: 'Group 1 · Language (1 of 23 Official Languages)',
        weeklyBlocksRecommended: '2 blocks / week (30 mins each)',
        schedulingSlotType: 'Language Enrichment Slot',
        summary:
          'Builds sentence construction using genders, numbers, present-tense verbs, Panchatantra fables, and Niti verses.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/sanskrit-(b148).aspx',
        pdfLabel: 'NIOS Level B Sanskrit SLM Portal (B116)',
        unitsAndLessons: [
          'Lesson 1: Three Genders (Pullinga, Strilinga, Napumsakalinga) & Three Numbers',
          'Lesson 2: Action Verbs in Present Tense (Lat Lakara) & Question Words',
          'Lesson 3: Short Illustrated Stories from the Panchatantra',
          'Lesson 4: Subhashitani on Vidya (Knowledge), Effort & Friendship',
        ],
      },
      {
        code: 'B149',
        title: 'Vocational Skills & Craftsmanship (Pre-Vocational)',
        track: 'GROUP_3',
        trackLabel: 'Group 3 · Pre-Vocational Subject (1 compulsory + 1 optional)',
        weeklyBlocksRecommended: '1 Saturday Workshop Block (75 mins)',
        schedulingSlotType: 'Saturday Neighbourhood Pod / Maker Window',
        summary:
          'Practical pre-vocational modules in handloom weaving, basic stitching, nutritious no-fire food preparation, and composting. Level B learners may select 1 compulsory + 1 additional subject from 16 official Group 3 options.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vocational-skills-(b149).aspx',
        pdfLabel: 'vocational-skills-(b149).aspx',
        unitsAndLessons: [
          'Module 1: Frame Loom Weaving, Macramé Knots & Basic Running/Hemming Stitches',
          'Module 2: Nutritious No-Fire Cooking — Sprout Salads, Lemonades & Food Hygiene',
          'Module 3: Home Composting, Seed Balls & Upcycling Household Paper/Cardboard',
          'Module 4: Basic Tool Safety & Creating a Simple Household First-Aid Box',
        ],
      },
    ],
  },
  {
    id: 'level-c',
    shortLabel: 'OBE Level C',
    title: 'Level C · Middle School Mastery Stage',
    formalEquivalent: 'Equivalent to Class 8 (Middle School · Classes VI–VIII)',
    minAgeRule: 'Minimum 12 years as on 31st March (6–14 yrs OBE Children Programme)',
    targetAgeGroup: 'Ages 12–14 (Class 8 Equivalent Mastery)',
    dailyStudyHours: '3.0 – 4.0 hrs / day (550 hrs/yr)',
    parentLedRatio: '30% Parent-Led · 70% Self-Paced Study & Practice',
    maxBlockCap: '45 – 60 mins structured study blocks + Sunday Buffer Half-Day',
    heroImage: '/src/assets/images/obe_level_c_middle_school_1794496896220.jpg',
    heroImageAlt:
      '13-year-old Indian middle-school student working with a microscope, electric circuit, globe, Social Science books, geometry compass, and laptop for NIOS OBE Level C',
    overview:
      'Under the NIOS OBE 2026–27 scheme, Level C requires a minimum of 5 subjects (≥1 Language from Group 1, ≥3 Academic subjects from Group 2 — where Science & Social Science replace EVS — and ≥1 Pre-Vocational subject from Group 3). Learners may opt for +1 additional Pre-Vocational subject (up to max 7 subjects total) across 550 study hours.',
    assessmentPattern:
      'Annual February Exam (3 hrs · 100 marks per subject) · Minimum Pass Grade D (33–44%) · 5 chances over 5 years.',
    progressionOutcome:
      'Recognised by the Govt. of India as Class VIII equivalent for direct progression into NIOS Secondary (Class X) Board.',
    subjects: [
      {
        code: 'C102',
        title: 'Social Science',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (Introduced at Level C)',
        weeklyBlocksRecommended: '4 blocks / week (45–60 mins each)',
        schedulingSlotType: 'Self-Paced Reading + Parent Discussion Block',
        summary:
          'Indian history from early civilisation to independence, India\'s geography, resources, agriculture, industry, transport and population, economic life, and the Constitution, state government, democracy and local administration.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Social_Science_Level_C.pdf',
        pdfLabel: 'Social_Science_Level_C.pdf',
        unitsAndLessons: bookLessonTitles('C102'),
      },
      {
        code: 'C103',
        title: 'Mathematics',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject',
        weeklyBlocksRecommended: '5 blocks / week (45–60 mins each)',
        schedulingSlotType: 'Morning Parent Window + Daily Problem-Solving Practice',
        summary:
          'Integers, squares and cubes, algebra and linear equations, ratio, percentage and interest, geometry of lines, triangles, quadrilaterals and circles, area and volume, statistics, and Vedic mathematics.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Math_C_level_103.pdf',
        pdfLabel: 'Math_C_level_103.pdf',
        unitsAndLessons: bookLessonTitles('C103'),
      },
      {
        code: 'C104',
        title: 'Basic Computer Skills',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject',
        weeklyBlocksRecommended: '3 blocks / week (45 mins each)',
        schedulingSlotType: 'Independent Digital Lab Slot',
        summary:
          'Word processing, spreadsheets, PowerPoint presentations, computer networks, the internet, multimedia, internet banking, and careers in computing.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Basic_computer_skills_Level%20C.pdf',
        pdfLabel: 'Basic_computer_skills_Level C.pdf',
        unitsAndLessons: bookLessonTitles('C104'),
      },
      {
        code: 'C105',
        title: 'Science',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (Introduced at Level C)',
        weeklyBlocksRecommended: '5 blocks / week (45–60 mins each)',
        schedulingSlotType: 'Parent Concept Session + Saturday Experiment Lab',
        summary:
          'Living things and habitats, plants and animals, body processes, materials and changes, fibres, heat, nutrition, micro-organisms, crops, magnets and electricity, force and motion, sound, light, disasters, natural resources, and waste.',
        pdfUrl: 'https://nios.ac.in/media/documents/OBE_SLM/Science_Level_C.pdf',
        pdfLabel: 'Science_Level_C.pdf',
        unitsAndLessons: bookLessonTitles('C105'),
      },
      {
        code: 'C109',
        title: 'English ("My Book of English")',
        track: 'GROUP_1',
        trackLabel: 'Group 1 · Language (1 of 23 Official Languages)',
        weeklyBlocksRecommended: '4 blocks / week (45 mins each)',
        schedulingSlotType: 'Self-Paced Reading + Parent Writing Review',
        summary:
          '"My Book of English": a beginner English reader with short stories and poems about Beena, Amit, Kamla and Mohan, practising reading, speaking and writing everyday English.',
        pdfUrl: 'https://www.nios.ac.in/media/documents/OBE_SLM/OBEEnglish_LevelC.pdf',
        pdfLabel: 'OBEEnglish_LevelC.pdf',
        unitsAndLessons: bookLessonTitles('C109'),
      },
      {
        code: 'C145',
        title: 'Veda (Indian Knowledge Tradition)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '1–2 blocks / week (35 mins each)',
        schedulingSlotType: 'Humanities & Philosophy Elective Slot',
        summary:
          'Examines the literary architecture of the Vedas and Upanishads, social ethics, and philosophical inquiry into duty and truth.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/veda-(c145).aspx',
        pdfLabel: 'veda-(c145).aspx',
        unitsAndLessons: [
          'Lesson 1: Architecture of Vedic Literature — Samhita, Brahmana, Aranyaka & Upanishad',
          'Lesson 2: Introduction to the Six Vedangas (Shiksha, Kalpa, Vyakarana, Nirukta, Chhanda, Jyotisha)',
          'Lesson 3: Taittiriya Upanishad Shikshavalli — Convocation Advice to Graduating Students',
          'Lesson 4: Universal Brotherhood (Vasudhaiva Kutumbakam) & Civic Ethics',
        ],
      },
      {
        code: 'C146',
        title: 'Vijnana – Bharatiya Jnana Parampara',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '1–2 blocks / week (40 mins each)',
        schedulingSlotType: 'STEM History & Project Slot',
        summary:
          'Studies classical Indian contributions to mathematics, astronomy, metallurgy, surgery, architecture, and ecological farming.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vijnana-(c146).aspx',
        pdfLabel: 'vijnana-(c146).aspx',
        unitsAndLessons: [
          'Lesson 1: Mathematical Legacy of Baudhayana (Sulbasutras), Aryabhata, Brahmagupta & Bhaskaracharya',
          'Lesson 2: Ancient Indian Metallurgy — Wootz Steel, Zinc Distillation & the Delhi Iron Pillar',
          'Lesson 3: Ayurveda & Surgery — Charaka Samhita and Sushruta Samhita Instruments',
          'Lesson 4: Temple & Town Planning Architecture, Vrikshayurveda & Sustainable Agriculture',
        ],
      },
      {
        code: 'C147',
        title: 'Yoga',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Subject (IKT)',
        weeklyBlocksRecommended: '3 blocks / week (35 mins each)',
        schedulingSlotType: 'Morning Conditioning or Evening De-Stress Slot',
        summary:
          'Applies Patanjali’s Ashtanga Yoga framework, pranayama, and meditation to adolescent physical health and exam focus.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/yoga-(c147).aspx',
        pdfLabel: 'yoga-(c147).aspx',
        unitsAndLessons: [
          'Lesson 1: Patanjali’s Eight Limbs of Yoga (Ashtanga Yoga) & Mental Hygiene',
          'Lesson 2: Standing, Balancing & Inverted Asanas (Sarvangasana, Matsyasana, Halasana, Dhanurasana)',
          'Lesson 3: Pranayama Mastery — Nadi Shodhana, Kapalabhati, Sheetali & Bhramari',
          'Lesson 4: Pratyahara, Dharana & Dhyana for Concentration and Stress Management',
        ],
      },
      {
        code: 'C116',
        title: 'Sanskrit',
        track: 'GROUP_1',
        trackLabel: 'Group 1 · Language (1 of 23 Official Languages)',
        weeklyBlocksRecommended: '2 blocks / week (40 mins each)',
        schedulingSlotType: 'Classical Language Slot',
        summary:
          'Develops reading fluency in classical Sanskrit prose and verse, Sandhi/Samasa rules, and composition.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/sanskrit-(c148).aspx',
        pdfLabel: 'NIOS Level C Sanskrit SLM Portal (C116)',
        unitsAndLessons: [
          'Lesson 1: Karaka & Vibhakti Cases; Past, Present, Future & Imperative Verb Forms',
          'Lesson 2: Introduction to Sandhi (Vowel/Consonant Joining) & Samasa (Compound Words)',
          'Lesson 3: Selections from Hitopadesha, Bhagavad Gita & Kalidasa’s Works',
          'Lesson 4: Unseen Passage Comprehension & Short Paragraph/Letter Writing in Sanskrit',
        ],
      },
      {
        code: 'C149',
        title: 'Vocational Skills & Pre-Work Readiness (Pre-Vocational)',
        track: 'GROUP_3',
        trackLabel: 'Group 3 · Pre-Vocational Subject (1 compulsory + 1 optional)',
        weeklyBlocksRecommended: '1 Saturday Maker Block (90 mins)',
        schedulingSlotType: 'Saturday Neighbourhood Workshop Pod',
        summary:
          'Hands-on skill certification in garment design (C106), basic electronics/solar kits, agro-processing (C108), and financial literacy. Level C learners may choose 1 compulsory + 1 additional subject from 16 official Group 3 options.',
        pdfUrl: 'https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vocational-skills-(c149).aspx',
        pdfLabel: 'vocational-skills-(c149).aspx',
        unitsAndLessons: [
          'Module 1: Cutting, Tailoring & Dress Making (C106) — Measurements, Pattern Drafting & Stitching',
          'Module 2: Food Processing & Preservation (C108) — Pickles, Jams, Dehydration & Packaging Hygiene',
          'Module 3: Household Electricals, LED Circuits & Solar Lamp Assembly',
          'Module 4: Financial Literacy, Banking Basics, Costing & Neighbourhood Micro-Enterprise Project',
        ],
      },
    ],
  },
  {
    id: 'secondary-10',
    shortLabel: 'Secondary (Class X)',
    title: 'Secondary (Class X) · Board Certification Stage',
    formalEquivalent: 'Equivalent to Formal School Classes IX – X (Secondary Board Certificate)',
    minAgeRule: 'Minimum 14 years of age (as on 31st July / 31st January)',
    targetAgeGroup: 'Ages 14–16 (Secondary Board Preparation)',
    dailyStudyHours: '3.5 – 4.5 hrs / day',
    parentLedRatio: '20% Parent-Led · 80% Self-Paced Study, Tutor & TMA Lab Prep',
    maxBlockCap: '60 mins structured study blocks + TMA & Practical Lab Windows',
    heroImage: '/src/assets/images/nios_secondary_class_x_1794651006712.jpg',
    heroImageAlt:
      '15-year-old Indian Class 10 student preparing for NIOS Secondary Board with Mathematics 211 trigonometry notebook, Science 212 chemistry flask and glass prism, Data Entry 229 laptop charts, and Vocational Art portfolio',
    overview:
      'NIOS Secondary (Class X) prepares 14+ learners for the national Secondary Board Certificate with 5–7 subjects across Core Academic courses, Digital Practical labs, Indian Knowledge Tradition (IKT), and Vocational electives—backed by 20% Tutor Marked Assignments (TMAs).',
    assessmentPattern:
      '20% Tutor Marked Assignments (TMA) + 80% Public / On-Demand Examination (ODE) & Practical Lab Evaluation.',
    progressionOutcome:
      'Awards official NIOS Secondary (Class X) Board Certificate recognised nationwide for Senior Secondary (Class XI–XII) & Junior College admissions.',
    subjects: [
      {
        code: '211',
        title: 'Mathematics',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Core Academic · Secondary Class X',
        weeklyBlocksRecommended: '5–6 blocks / week (60 mins each)',
        schedulingSlotType: 'Morning High-Focus Window + Daily Problem Solving',
        summary:
          'Covers Class IX–X Algebra, Commercial Mathematics, Geometry, Trigonometry, Mensuration, and Statistics with 20% internal TMA weightage.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/mathematics-(211)-syllabus.aspx',
        pdfLabel: 'mathematics-(211)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: Number Systems — Rational & Irrational Numbers, Exponents, Surds & Sets',
          'Module 2: Algebra — Polynomials, Linear Equations in Two Variables, Quadratic Equations & AP',
          'Module 3: Commercial Mathematics — Percentage, Compound Interest, Instalments & GST Basics',
          'Module 4: Geometry — Lines, Angles, Congruence/Similarity of Triangles, Circles & Constructions',
          'Module 5: Coordinate Geometry & Mensuration — Surface Area and Volume of Cones, Spheres & Cylinders',
          'Module 6: Trigonometry — Trigonometric Ratios, Identities & Heights and Distances (Clinometer Lab)',
          'Module 7: Statistics & Probability — Histograms, Ogives, Mean/Median/Mode & Random Experiments',
        ],
      },
      {
        code: '212',
        title: 'Science & Technology (with Practical Lab)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Core Academic & Practical · Secondary Class X',
        weeklyBlocksRecommended: '5–6 blocks / week (60 mins each)',
        schedulingSlotType: 'Concept Block + Saturday Practical Record Book Lab',
        summary:
          'Integrated Secondary Physics, Chemistry, Life Sciences, and Environmental Resource Management with a mandatory 15-experiment Practical Record Book.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/science-and-technology-(212)-syllabus.aspx',
        pdfLabel: 'science-and-technology-(212)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: Measurement in Science, Matter Around Us, Atomic Structure, Periodic Table & Chemical Bonding',
          'Module 2: Chemical Reactions, Acids, Bases & Salts, Metals & Non-Metals, Carbon & Its Compounds',
          'Module 3: Motion, Force & Newton’s Laws, Gravitation, Work, Energy & Thermal Physics',
          'Module 4: Light (Reflection, Refraction, Mirrors & Lenses), Sound Waves, Electricity & Magnetic Effects',
          'Module 5: The Living World — Cell Structure, Tissues, Biodiversity, Life Processes, Control & Reproduction',
          'Module 6: Heredity, Evolution, Health & Hygiene, Agricultural Practices & Sustainable Natural Resources',
          'Practical Lab Manual: 15 Prescribed Physics, Chemistry & Biology Experiments for Board Practical Exam',
        ],
      },
      {
        code: '213',
        title: 'Social Science',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Core Academic · Secondary Class X',
        weeklyBlocksRecommended: '4 blocks / week (60 mins each)',
        schedulingSlotType: 'Self-Paced Reading + TMA Map & Civics Review',
        summary:
          'Covers Ancient-to-Modern World & Indian History, Indian Physical & Economic Geography, Constitutional Democracy, and Contemporary Socio-Economic Challenges.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/social-science-(213)-syllabus.aspx',
        pdfLabel: 'social-science-(213)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: India and the World Through the Ages — Bronze Age Civilisations, Medieval India & Modern World',
          'Module 2: British Colonial Rule in India, Popular Resistance, Socio-Religious Reforms & National Movement',
          'Module 3: India: Natural Environment, Physiographic Divisions, Climate, Drainage, Soil, Forests & Wildlife',
          'Module 4: Resources & Economic Development — Agriculture, Mineral/Energy Resources, Industries & Transport',
          'Module 5: Democratic Governance — Indian Constitution, Fundamental Rights, Parliament, Executive & Judiciary',
          'Module 6: Contemporary Challenges — Electoral Politics, National Integration, Foreign Policy & Peace',
        ],
      },
      {
        code: '202',
        title: 'English',
        track: 'GROUP_1',
        trackLabel: 'Group 1 · Language · Secondary Class X',
        weeklyBlocksRecommended: '4 blocks / week (45–60 mins each)',
        schedulingSlotType: 'Self-Paced Literature + Parent Writing & Grammar Audit',
        summary:
          'Secondary-level literary prose and poetry analysis, unseen passage comprehension, advanced functional grammar, and formal workplace/academic writing.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/english-(202)-syllabus.aspx',
        pdfLabel: 'english-(202)-syllabus.aspx',
        unitsAndLessons: [
          'Prose Anthology: A Tiger Comes to Town, The Shoeshine, Kondiba—A Hero, Caring for Others & My Elder Brother',
          'Poetry Anthology: Snake, A Birthday Letter, Nine Gold Medals, Tall Trees, A Prayer for Healing & The Truth',
          'Reading Skills: Unseen Factual, Discursive & Literary Passages with Note-Making and Summary Writing',
          'Functional Grammar: Tense Concord, Modals, Passive Voice, Reported Speech, Clauses & Synthesis of Sentences',
          'Formal Writing: Official Letters, Job/Enquiry Applications, Newspaper Reports, Notices, E-mails & Essays',
        ],
      },
      {
        code: '229',
        title: 'Data Entry Operations (Digital Practical)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Digital & Practical · Secondary Class X',
        weeklyBlocksRecommended: '3 blocks / week (45–60 mins each)',
        schedulingSlotType: 'Independent Computer Lab & 60% Practical Exam Prep',
        summary:
          'High-scoring Secondary computer course (60% practical weightage) covering OS file management, advanced word processing, mail merge, spreadsheets, formulas, and slide decks.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/data-entry-operations-(229)-syllabus.aspx',
        pdfLabel: 'data-entry-operations-(229)-syllabus.aspx',
        unitsAndLessons: [
          'Lesson 1–2: Basics of Computer Architecture, Input/Output Peripherals, System & Application Software',
          'Lesson 3: Operating System (Windows / Linux) — File Management, Control Panel & System Utilities',
          'Lesson 4–5: Word Processing — Formatting Documents, Page Setup, Tables, Borders & Mail Merge Automation',
          'Lesson 6–7: Spreadsheets — Workbook Navigation, Cell Referencing, Formulas, Functions & Data Charts',
          'Lesson 8–9: Digital Presentations & Internet — Slide Master, Transitions, Web Browsers & E-Mail Productivity',
        ],
      },
      {
        code: '223',
        title: 'Indian Culture & Heritage (IKT Track)',
        track: 'GROUP_2',
        trackLabel: 'Group 2 · Academic Elective (IKT · Secondary Class X)',
        weeklyBlocksRecommended: '2–3 blocks / week (45 mins each)',
        schedulingSlotType: 'Afternoon Humanities & Heritage TMA Window',
        summary:
          'Explores India’s civilisational continuity across philosophy, literature, classical arts, temple architecture, ancient science, and social reform movements.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/indian-culture-and-heritage-(223)-syllabus.aspx',
        pdfLabel: 'indian-culture-and-heritage-(223)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: Concept of Culture & Heritage — Harappan, Vedic, Buddhist, Jain & Classical Synthesis',
          'Module 2: Indian Languages & Literature — Sanskrit, Prakrit, Pali, Dravidian & Regional Bhakti Classics',
          'Module 3: Performing & Visual Arts — Classical Dance, Hindustani/Carnatic Music, Painting & Sculpture',
          'Module 4: Indian Architecture — Stupas, Rock-Cut Caves, Nagara/Dravida Temples & Indo-Islamic Monuments',
          'Module 5: Science & Scientists of Ancient India — Mathematics, Astronomy, Ayurveda, Yoga & Metallurgy',
        ],
      },
      {
        code: '209',
        title: 'Sanskrit Sahitya & Vyakarana',
        track: 'GROUP_1',
        trackLabel: 'Group 1 · Language · Secondary Class X',
        weeklyBlocksRecommended: '2–3 blocks / week (45 mins each)',
        schedulingSlotType: 'Classical Language & Subhashita Enrichment Slot',
        summary:
          'Secondary-level Sanskrit literature selections from Upanishads, Ramayana, Mahabharata, Kalidasa, and Panchatantra alongside formal व्याकरण (Sandhi, Samasa, Karaka, Pratyaya).',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/sanskrit-(209)-syllabus.aspx',
        pdfLabel: 'sanskrit-(209)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: Prose & Verse Selections from Hitopadesha, Panchatantra, Valmiki Ramayana & Vyasa Mahabharata',
          'Module 2: Dramatic & Poetic Extracts from Bhasa, Kalidasa & Subhashita Ratnabhandagara',
          'Module 3: Vyakarana — Swara/Vyanjana/Visarga Sandhi, Samasa, Vibhakti Karaka & Krishi/Taddhita Pratyaya',
          'Module 4: Unseen Gadyamsha Comprehension, Formal Patra-Lekhana (Letter Writing) & Anuchheda Composition',
        ],
      },
      {
        code: '225',
        title: 'Painting & Portfolio Studio',
        track: 'GROUP_3',
        trackLabel: 'Group 3 · Vocational & Practical Elective (70% Practical · Class X)',
        weeklyBlocksRecommended: '2 blocks / week + Weekend Studio (90 mins)',
        schedulingSlotType: 'Saturday Creative Portfolio & Practical File Window',
        summary:
          'Combines History of Indian Art (Indus Valley to Modern Bengal School & Folk Traditions) with a 70-mark studio practical in still-life, nature study, and human composition.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/painting-(225)-syllabus.aspx',
        pdfLabel: 'painting-(225)-syllabus.aspx',
        unitsAndLessons: [
          'Theory Module 1: Prehistoric Cave Paintings, Indus Valley Terracotta/Bronzes, Mauryan & Ajanta Murals',
          'Theory Module 2: Indian Temple Sculptures, Miniature Schools (Mughal, Rajasthani, Pahari) & Company School',
          'Theory Module 3: Folk & Tribal Art of India (Warli, Madhubani, Kalighat, Pattachitra) & Modern Indian Pioneers',
          'Practical Portfolio: Object & Still-Life Drawing, Nature Study in Watercolour/Pastel & Figurative Composition',
        ],
      },
      {
        code: '216',
        title: 'Home Science & Applied Life Skills',
        track: 'GROUP_3',
        trackLabel: 'Group 3 · Vocational & Practical Elective (Class X)',
        weeklyBlocksRecommended: '2–3 blocks / week (45 mins each)',
        schedulingSlotType: 'Weekend Practical Lab & Household Science Slot',
        summary:
          'Practical Secondary course in human nutrition, food preservation, textile science, household resource budgeting, child development, and consumer rights.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/home-science-(216)-syllabus.aspx',
        pdfLabel: 'home-science-(216)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: Food Groups, Balanced Diet Planning, Nutrient Retention in Cooking & Food Adulteration Tests',
          'Module 2: Fibres & Fabrics — Cotton, Silk, Wool & Synthetics; Weaving, Dyeing, Stain Removal & Care',
          'Module 3: Home Management — Family Budgeting, Time/Energy Ergonomics, Kitchen Hygiene & Waste Management',
          'Module 4: Human Development, Adolescent Health, First-Aid Kit & Consumer Protection (ISI/AGMARK/FSSAI)',
        ],
      },
      {
        code: '215',
        title: 'Business Studies & Micro-Enterprise',
        track: 'GROUP_3',
        trackLabel: 'Group 3 · Vocational & Commerce Track (Class X)',
        weeklyBlocksRecommended: '2–3 blocks / week (45 mins each)',
        schedulingSlotType: 'Self-Paced Commerce & Financial Literacy Slot',
        summary:
          'Introduces teenagers to business organisation, digital banking, insurance, logistics, consumer entrepreneurship, and practical self-employment project planning.',
        pdfUrl:
          'https://nios.ac.in/online-course-material/secondary-courses/business-studies-(215)-syllabus.aspx',
        pdfLabel: 'business-studies-(215)-syllabus.aspx',
        unitsAndLessons: [
          'Module 1: Nature & Scope of Business, Industry, Commerce, E-Commerce & Corporate Social Responsibility',
          'Module 2: Forms of Business Organisation — Sole Proprietorship, Partnership, HUF, Cooperative & Company',
          'Module 3: Service Sector — Banking, UPI/Digital Payments, Life/General Insurance, Warehousing & Transport',
          'Module 4: Marketing Channels, Advertising, Consumer Rights & Setting Up a Small Enterprise',
        ],
      },
    ],
  },
];

const DEFAULT_OBE_COMBINATIONS: Record<ObeProspectusLevelKey, string[]> = {
  A: ['A101', 'A102', 'A103', 'A149'],
  B: ['B101', 'B102', 'B103', 'B149'],
  C: ['C109', 'C103', 'C105', 'C102', 'C149'],
};

const LEVEL_ID_TO_OBE_KEY: Partial<Record<ObeLevelId, ObeProspectusLevelKey>> = {
  'level-a': 'A',
  'level-b': 'B',
  'level-c': 'C',
};

export const CurriculumMapPage: React.FC<CurriculumMapPageProps> = ({
  onStartCheck,
  onBackToLanding,
}) => {
  const [selectedLevelId, setSelectedLevelId] = useState<ObeLevelId>('level-a');
  const [trackFilter, setTrackFilter] = useState<SubjectTrackFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroMapFailed, setHeroMapFailed] = useState(false);
  const [levelImgFailed, setLevelImgFailed] = useState<Record<string, boolean>>({});
  const [selectedPoolByLevel, setSelectedPoolByLevel] = useState<
    Record<ObeProspectusLevelKey, string[]>
  >(DEFAULT_OBE_COMBINATIONS);
  const [expandedCodes, setExpandedCodes] = useState<Record<string, boolean>>({
    A102: true,
    A103: true,
    B102: true,
    B103: true,
    C102: true,
    C103: true,
    C105: true,
    '211': true,
    '212': true,
    '213': true,
  });

  const activeLevel =
    NIOS_OBE_LEVELS_DATA.find((lvl) => lvl.id === selectedLevelId) ||
    NIOS_OBE_LEVELS_DATA[0];

  const activeObeKey = LEVEL_ID_TO_OBE_KEY[activeLevel.id];
  const activeSchemeRule = activeObeKey ? OBE_LEVEL_SCHEME_RULES[activeObeKey] : null;
  const activePoolSelection = activeObeKey ? selectedPoolByLevel[activeObeKey] : [];
  const activeValidation = activeObeKey
    ? validateObeSubjectCombination(activeObeKey, activePoolSelection)
    : null;

  const togglePoolSubjectCode = (levelKey: ObeProspectusLevelKey, code: string) => {
    setSelectedPoolByLevel((prev) => {
      const current = prev[levelKey] || [];
      const exists = current.includes(code);
      const next = exists ? current.filter((c) => c !== code) : [...current, code];
      return { ...prev, [levelKey]: next };
    });
  };

  const resetPoolSelection = (levelKey: ObeProspectusLevelKey) => {
    setSelectedPoolByLevel((prev) => ({
      ...prev,
      [levelKey]: [...DEFAULT_OBE_COMBINATIONS[levelKey]],
    }));
  };

  const toggleSubjectExpand = (code: string) => {
    setExpandedCodes((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const filteredSubjects = activeLevel.subjects.filter((sub) => {
    const matchesTrack =
      trackFilter === 'ALL' ? true : sub.track === trackFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesTrack;
    const matchesSearch =
      sub.code.toLowerCase().includes(q) ||
      sub.title.toLowerCase().includes(q) ||
      sub.summary.toLowerCase().includes(q) ||
      sub.unitsAndLessons.some((u) => u.toLowerCase().includes(q));
    return matchesTrack && matchesSearch;
  });

  const expandAllVisible = () => {
    const next: Record<string, boolean> = { ...expandedCodes };
    filteredSubjects.forEach((s) => {
      next[s.code] = true;
    });
    setExpandedCodes(next);
  };

  const collapseAllVisible = () => {
    const next: Record<string, boolean> = { ...expandedCodes };
    filteredSubjects.forEach((s) => {
      next[s.code] = false;
    });
    setExpandedCodes(next);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Hero Section: Visual 4-Stage Curriculum Map & Interactive Level Progression */}
        <div className="gs-card rounded-3xl overflow-hidden">
          {/* Top Header (Single Full-Width Row) */}
          <div className="p-6 sm:p-8 border-b border-[var(--border-subtle)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] tracking-wide">
                NIOS Open Basic Education (OBE 2026–27 Prospectus) &amp; Secondary Board · English Medium study material
              </p>
              <p className="text-xs font-mono text-[var(--text-muted)]">
                Recognised by Ministry of Education, Govt. of India · 3-Group Compulsory Scheme
              </p>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-main)] leading-tight">
              Interactive NIOS Curriculum Map (Levels A, B, C &amp; Secondary Class X)
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
              Verified against the official NIOS OBE Programme (6–14 Years) Prospectus 2026–27, the{' '}
              <a
                href={NIOS_OBE_ENGLISH_MEDIUM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--accent-teal)] hover:underline"
              >
                official NIOS OBE study material
              </a>
              , and Secondary Class X courses. Explore the 3-group subject selection rules (Group 1 Languages, Group 2 Academic, Group 3 Pre-Vocational), test valid combinations, and inspect every unit breakdown.
            </p>
          </div>

          {/* Full-Width Horizontal 4-Stage Curriculum Map Illustration */}
          <div className="w-full bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
            {!heroMapFailed ? (
              <img
                src="/src/assets/images/hero_curriculum_map_4_clean_1794651063344.jpg"
                alt="Illustrated NIOS 4-Stage Curriculum Map showing Level A (early primary), Level B (upper primary), Level C (middle school), and Secondary Class X (board certification) progression"
                referrerPolicy="no-referrer"
                onError={() => setHeroMapFailed(true)}
                className="w-full h-auto block"
              />
            ) : (
              <div className="w-full py-12 flex flex-col items-center justify-center px-8 text-center">
                <Compass className="w-12 h-12 text-[var(--accent-teal)] mb-3" />
                <p className="font-display font-bold text-lg text-[var(--text-main)]">
                  NIOS Visual Curriculum Pathway (Level A → Level B → Level C → Secondary Class X)
                </p>
              </div>
            )}
          </div>

          {/* Interactive 4-Tier Stepping-Stone Map Selector Aligned Below Level A, B, C & Class X Illustration */}
          <div className="p-6 sm:p-8 bg-[var(--bg-surface)]">
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-3">
              Click any stage on the Curriculum Map to inspect its subjects, illustrations &amp; units:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {NIOS_OBE_LEVELS_DATA.map((lvl) => {
                const isSelected = lvl.id === selectedLevelId;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setSelectedLevelId(lvl.id)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] shadow-sm'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          isSelected ? 'text-white/90' : 'text-[var(--accent-teal)]'
                        }`}
                      >
                        {lvl.shortLabel}
                      </span>
                    </div>
                    <p
                      className={`font-display font-bold text-sm sm:text-base leading-snug ${
                        isSelected ? 'text-white' : 'text-[var(--text-main)]'
                      }`}
                    >
                      {lvl.id === 'level-a'
                        ? 'Class 3 Equiv. · Min 4 Subj.'
                        : lvl.id === 'level-b'
                        ? 'Class 5 Equiv. · Min 4 Subj.'
                        : lvl.id === 'level-c'
                        ? 'Class 8 Equiv. · Min 5 Subj.'
                        : 'Class X Board · Min 5 Subj.'}
                    </p>
                    <p
                      className={`text-xs mt-1 font-mono tabular-nums ${
                        isSelected ? 'text-white/85' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {lvl.id === 'level-a'
                        ? '1 Lang · 2 Acad · 1 Pre-Voc (Max 7)'
                        : lvl.id === 'level-b'
                        ? '1 Lang · 2 Acad · 1+1 Pre-Voc (Max 7)'
                        : lvl.id === 'level-c'
                        ? '1 Lang · 3 Acad · 1+1 Pre-Voc (Max 7)'
                        : `${lvl.subjects.length} Curated Board Courses`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Visual Side-by-Side 4-Level Illustrated Map Overview */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                01. Complete 4-Tier Visual Map
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                Compare Level A, Level B, Level C &amp; Secondary (Class X) at a Glance
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Click any level card below to load its full English Medium syllabus &amp; unit map
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {NIOS_OBE_LEVELS_DATA.map((lvl) => {
              const isSelected = lvl.id === selectedLevelId;
              const imgFailed = levelImgFailed[lvl.id];

              return (
                <div
                  key={lvl.id}
                  onClick={() => setSelectedLevelId(lvl.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedLevelId(lvl.id);
                    }
                  }}
                  className={`gs-card rounded-3xl overflow-hidden flex flex-col justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-[var(--accent-teal)]'
                      : 'hover:border-[var(--accent-teal)]'
                  }`}
                >
                  <div>
                    {/* Level Illustration (4:3) */}
                    <div className="aspect-[4/3] w-full bg-[var(--accent-teal-soft)] relative overflow-hidden border-b border-[var(--border-subtle)]">
                      {!imgFailed ? (
                        <img
                          src={lvl.heroImage}
                          alt={lvl.heroImageAlt}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setLevelImgFailed((prev) => ({
                              ...prev,
                              [lvl.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                          <BookOpen className="w-10 h-10 text-[var(--accent-teal)] mb-2" />
                          <span className="font-display font-bold text-sm text-[var(--text-main)]">
                            {lvl.title}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Level Metadata & Subject Code Summary */}
                    <div className="p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--accent-teal)] font-semibold mb-1.5">
                        <span>
                          {lvl.shortLabel}
                        </span>
                        <span className="tabular-nums">{lvl.dailyStudyHours}</span>
                      </div>

                      <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
                        {lvl.title}
                      </h3>

                      <p className="text-xs font-semibold text-[var(--text-muted)] mt-1">
                        {lvl.formalEquivalent} · {lvl.minAgeRule}
                      </p>

                      <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-3 leading-relaxed">
                        {lvl.overview}
                      </p>

                      <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-1.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[var(--text-muted)] shrink-0">Group 1 · Languages:</span>
                          <span className="font-semibold text-[var(--text-main)] text-right">
                            {lvl.id === 'secondary-10'
                              ? lvl.subjects
                                  .filter((s) => s.track === 'GROUP_1')
                                  .map((s) => s.title)
                                  .join(' · ')
                              : 'Min 1 (Max 3) from 23 Languages (incl. English, Hindi, Sanskrit)'}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[var(--text-muted)] shrink-0">Group 2 · Academic:</span>
                          <span className="font-semibold text-[var(--text-main)] text-right">
                            {lvl.subjects
                              .filter((s) => s.track === 'GROUP_2')
                              .map((s) =>
                                s.title
                                  .replace(/\s*\(Indian Knowledge Tradition\)/, '')
                                  .replace(/\s*–\s*Bharatiya Jnana Parampara/, '')
                                  .replace(/\s*\(IKT Track\)/, '')
                                  .replace(/\s*\(with Practical Lab\)/, '')
                                  .replace(/\s*\(Digital Practical\)/, '')
                              )
                              .join(' · ')}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[var(--text-muted)] shrink-0">Group 3 · Pre-Vocational:</span>
                          <span className="font-semibold text-[var(--text-main)] text-right">
                            {lvl.id === 'level-a'
                              ? 'Min 1 from 16 Pre-Vocational skills (e.g. A149, A106–A143)'
                              : lvl.id === 'level-b' || lvl.id === 'level-c'
                              ? 'Min 1 (+1 optional) from 16 Pre-Vocational skills'
                              : lvl.subjects
                                  .filter((s) => s.track === 'GROUP_3')
                                  .map((s) => s.title)
                                  .join(' · ')}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[var(--text-muted)]">Timetable Split:</span>
                          <span className="font-semibold text-[var(--accent-teal)] text-right">
                            {lvl.parentLedRatio}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[var(--bg-canvas)] border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-semibold">
                    <span
                      className={
                        isSelected
                          ? 'text-[var(--accent-teal)] font-bold'
                          : 'text-[var(--text-muted)]'
                      }
                    >
                      {isSelected
                        ? 'Currently Viewing Detailed Syllabus Below'
                        : `Inspect ${lvl.shortLabel} Syllabus (${lvl.subjects.length} Subjects)`}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[var(--accent-teal)]" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Detailed Selected Level Deep-Dive & Subject Explorer */}
        <section className="gs-card rounded-3xl p-6 sm:p-8 lg:p-10 space-y-6">
          {/* Selected Level Banner Header */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-6 border-b border-[var(--border-subtle)] items-center">
            <div className="lg:col-span-8 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--accent-teal)] font-semibold">
                <span>ACTIVE LEVEL SYLLABUS</span>
                <span aria-hidden="true">·</span>
                <span>{activeLevel.formalEquivalent}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
                {activeLevel.title} — English Medium Curriculum
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                {activeLevel.overview}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-muted)]">
                <span>
                  <strong className="text-[var(--text-main)]">Minimum Age:</strong>{' '}
                  {activeLevel.minAgeRule}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--text-main)]">Daily Study Load:</strong>{' '}
                  <span className="font-mono tabular-nums">{activeLevel.dailyStudyHours}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--text-main)]">Block Rule:</strong>{' '}
                  {activeLevel.maxBlockCap}
                </span>
              </div>

              {/* Quick links (moved here from the top of the page) */}
              <div className="pt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="gs-btn-outline inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-semibold text-[var(--accent-teal)] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Home</span>
                </button>
                <a
                  href={NIOS_OBE_ENGLISH_MEDIUM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gs-btn-outline inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-semibold text-[var(--accent-teal)]"
                >
                  <span>NIOS OBE study material (Level A–C)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={NIOS_SECONDARY_COURSES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gs-btn-outline inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs sm:text-sm font-semibold text-[var(--accent-teal)]"
                >
                  <span>NIOS Secondary Courses (Class X)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[var(--bg-canvas)] rounded-2xl p-4 sm:p-5 border border-[var(--border-subtle)] space-y-2.5 text-xs">
              <p className="font-display font-bold text-sm text-[var(--text-main)]">
                How this fits your timetable ({activeLevel.shortLabel})
              </p>
              <p className="text-[var(--text-muted)] leading-relaxed">
                <strong className="text-[var(--text-main)]">Parent/Helper Split:</strong>{' '}
                {activeLevel.parentLedRatio}
              </p>
              <p className="text-[var(--text-muted)] leading-relaxed">
                <strong className="text-[var(--text-main)]">Progression:</strong>{' '}
                {activeLevel.progressionOutcome}
              </p>
            </div>
          </div>

          {/* Official NIOS OBE 2026–27 Compulsory Subject Group Scheme & Interactive Validator */}
          {activeObeKey && activeSchemeRule && activeValidation && (
            <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono font-bold text-[var(--accent-teal)] uppercase tracking-wide">
                    NIOS OBE Prospectus 2026–27 · Compulsory Subject Group Scheme ({activeSchemeRule.levelLabel})
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--text-main)]">
                    Build &amp; Verify Your Child’s {activeSchemeRule.levelLabel} Subject Combination ({activeSchemeRule.equivalentClass})
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                    NIOS OBE does not mandate fixed subject names; learners pick a valid combination from the 3 official subject groups below. Tap subjects across Group 1, Group 2, and Group 3 to check eligibility in real time.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => resetPoolSelection(activeObeKey)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                  <span>Reset Recommended</span>
                </button>
              </div>

              {/* Compulsory Group Rules Metric Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Total Required</p>
                  <p className="font-display font-bold text-base text-[var(--text-main)] mt-0.5 tabular-nums">
                    Min {activeSchemeRule.minTotalSubjects} · Max {activeSchemeRule.maxTotalSubjects}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Selected: <strong className="text-[var(--accent-teal)]">{activeValidation.totalCount}</strong>
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Group 1 · Languages</p>
                  <p className="font-display font-bold text-base text-[var(--text-main)] mt-0.5 tabular-nums">
                    Min {activeSchemeRule.minGroup1Languages} · Max {activeSchemeRule.maxGroup1Languages}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Selected: <strong className="text-[var(--accent-teal)]">{activeValidation.group1Count}</strong> of 23
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Group 2 · Academic</p>
                  <p className="font-display font-bold text-base text-[var(--text-main)] mt-0.5 tabular-nums">
                    Min {activeSchemeRule.minGroup2Academic} Subjects
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Selected: <strong className="text-[var(--accent-teal)]">{activeValidation.group2Count}</strong>{' '}
                    {activeObeKey === 'C' ? '(7 offered)' : '(6 offered)'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Group 3 · Pre-Vocational</p>
                  <p className="font-display font-bold text-base text-[var(--text-main)] mt-0.5 tabular-nums">
                    {activeSchemeRule.allowsAdditionalPreVocational
                      ? 'Min 1 (+1 Optional)'
                      : 'Min 1 Subject'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Selected: <strong className="text-[var(--accent-teal)]">{activeValidation.group3Count}</strong> of 16
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] col-span-2 lg:col-span-1">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Study Hours &amp; Exam</p>
                  <p className="font-display font-bold text-base text-[var(--text-main)] mt-0.5 tabular-nums">
                    {activeSchemeRule.totalStudyHours} hrs/yr
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {activeSchemeRule.pcpHours}h PCP + {activeSchemeRule.selfStudyHours}h Self
                  </p>
                </div>
              </div>

              {/* Live Validation Status Banner */}
              <div
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs sm:text-sm ${
                  activeValidation.isValid
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-50/90 border-amber-200 text-amber-950 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-200'
                }`}
              >
                {activeValidation.isValid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="font-bold">
                    {activeValidation.isValid
                      ? `Valid NIOS OBE ${activeSchemeRule.levelLabel} Certification Combination (${activeValidation.totalCount} subjects selected: ${activeValidation.group1Count} Language + ${activeValidation.group2Count} Academic + ${activeValidation.group3Count} Pre-Vocational).`
                      : `Combination incomplete for ${activeSchemeRule.levelLabel} certification:`}
                  </p>
                  {!activeValidation.isValid && (
                    <ul className="list-disc pl-4 space-y-0.5 text-xs">
                      {activeValidation.issues.map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Complete Table 2 Subject Pools across Group 1, Group 2, and Group 3 */}
              <div className="space-y-4">
                {/* Group 1: Languages (23) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--text-main)]">
                      Group 1 · Languages (Official Languages · Pick 1 to 3)
                    </p>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {activeValidation.group1Count} / 3 max selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {OBE_GROUP1_LANGUAGES.map((subj) => {
                      const code = getSubjectCodeForLevel(subj, activeObeKey);
                      if (!code) return null;
                      const isPicked = activePoolSelection.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => togglePoolSubjectCode(activeObeKey, code)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                            isPicked
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] font-semibold'
                              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          {isPicked && <Check className="w-3 h-3 shrink-0" />}
                          <span className="font-mono text-[11px] opacity-85">{code}</span>
                          <span>{subj.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Group 2: Academic Subjects (6 at A/B, 7 at C) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--text-main)]">
                      Group 2 · Academic Subjects (Pick Min {activeSchemeRule.minGroup2Academic})
                    </p>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {activeObeKey === 'C'
                        ? 'Science (C105) & Social Science (C102) replace EVS at Level C'
                        : 'Environmental Studies (EVS) is offered at Levels A & B only'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {OBE_GROUP2_ACADEMIC.map((subj) => {
                      const code = getSubjectCodeForLevel(subj, activeObeKey);
                      if (!code) return null;
                      const isPicked = activePoolSelection.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => togglePoolSubjectCode(activeObeKey, code)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                            isPicked
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] font-semibold'
                              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          {isPicked && <Check className="w-3 h-3 shrink-0" />}
                          <span className="font-mono text-[11px] opacity-85">{code}</span>
                          <span>{subj.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Group 3: Pre-Vocational Subjects (16) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--text-main)]">
                      Group 3 · Pre-Vocational Subjects (16 Official Skills ·{' '}
                      {activeSchemeRule.allowsAdditionalPreVocational
                        ? 'Min 1, +1 Additional Optional at Level B & C'
                        : 'Min 1 Compulsory at Level A'}
                      )
                    </p>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {activeValidation.group3Count} / {activeSchemeRule.maxGroup3PreVocational} max selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {OBE_GROUP3_PREVOCATIONAL.map((subj) => {
                      const code = getSubjectCodeForLevel(subj, activeObeKey);
                      if (!code) return null;
                      const isPicked = activePoolSelection.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => togglePoolSubjectCode(activeObeKey, code)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                            isPicked
                              ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)] font-semibold'
                              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--accent-teal)]'
                          }`}
                        >
                          {isPicked && <Check className="w-3 h-3 shrink-0" />}
                          <span className="font-mono text-[11px] opacity-85">{code}</span>
                          <span>{subj.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Official Table 9 Grading Pattern & Exam Norms */}
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-main)]">
                  <Award className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                  <span>NIOS OBE Evaluation &amp; Grading:</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                  {OBE_GRADING_NORMS.map((g) => (
                    <span key={g.grade}>
                      <strong className="text-[var(--text-main)]">Grade {g.grade}</strong> ({g.range})
                    </span>
                  ))}
                  <span>· Min Pass: Grade D (33%)</span>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Filter Controls & Search Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Segmented Official Group Filter */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              {(
                [
                  {
                    id: 'ALL',
                    label: `All subjects (${activeLevel.subjects.length})`,
                  },
                  {
                    id: 'GROUP_1',
                    label: `Group 1: Languages (${
                      activeLevel.subjects.filter((s) => s.track === 'GROUP_1').length
                    })`,
                  },
                  {
                    id: 'GROUP_2',
                    label: `Group 2: Academic (${
                      activeLevel.subjects.filter((s) => s.track === 'GROUP_2').length
                    })`,
                  },
                  {
                    id: 'GROUP_3',
                    label: `Group 3: Pre-Vocational (${
                      activeLevel.subjects.filter((s) => s.track === 'GROUP_3').length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrackFilter(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    trackFilter === tab.id
                      ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Input & Expand/Collapse All Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search code (e.g. A103, C105, 211) or topic..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                />
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)]">
                <button
                  type="button"
                  onClick={expandAllVisible}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
                >
                  Expand All
                </button>
                <span aria-hidden="true" className="text-[var(--border-subtle)]">
                  |
                </span>
                <button
                  type="button"
                  onClick={collapseAllVisible}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-canvas)] cursor-pointer whitespace-nowrap"
                >
                  Collapse All
                </button>
              </div>
            </div>
          </div>

          {/* Subject Cards Grid */}
          {filteredSubjects.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center space-y-2">
              <p className="font-display font-bold text-base text-[var(--text-main)]">
                No matching subjects or lessons found in {activeLevel.shortLabel}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Try clearing the search query or switching between Level A, Level B, Level C, and Secondary (Class X).
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTrackFilter('ALL');
                }}
                className="mt-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-teal)] text-white cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="gs-tint-cycle grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredSubjects.map((subject) => {
                const isExpanded = !!expandedCodes[subject.code];
                return (
                  <div
                    key={subject.code}
                    className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between transition-all"
                  >
                    <div>
                      {/* Quiet 1-line metadata kicker with typographic separators */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--accent-teal)] font-semibold mb-1.5">
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded border border-[var(--accent-teal)]/30 bg-[var(--accent-teal)]/10 text-[11px] tabular-nums">
                            {subject.code}
                          </span>
                          <span>{subject.trackLabel}</span>
                        </span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {subject.unitsAndLessons.length} Modules
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-[var(--text-main)]">
                        {subject.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
                        {subject.summary}
                      </p>

                      {/* Timetable Engine Scheduling Metadata */}
                      <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span>
                          <strong className="text-[var(--text-main)]">Pacing:</strong>{' '}
                          <span className="font-mono tabular-nums">
                            {subject.weeklyBlocksRecommended}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          <strong className="text-[var(--text-main)]">Slot Rule:</strong>{' '}
                          {subject.schedulingSlotType}
                        </span>
                      </div>

                      {/* Expandable Units & Lessons List */}
                      {isExpanded && (
                        <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-[var(--text-main)]">
                              Units &amp; lessons from the NIOS study material:
                            </p>
                            <a
                              href={subject.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[var(--accent-teal)] hover:underline"
                            >
                              <span>Open official NIOS study material</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                            {subject.unitsAndLessons.map((unit, uIdx) => (
                              <li key={uIdx} className="flex items-start gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                                <span>{unit}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSubjectExpand(subject.code)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                      >
                        <span>
                          {isExpanded
                            ? 'Hide units'
                            : `View ${subject.unitsAndLessons.length} units & lessons`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <a
                        href={subject.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
                      >
                        <span>Official NIOS {subject.title} material</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Complete Cross-Level Subject Code Matrix Table (Tabular Numerals) */}
        <section className="gs-card rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-mono font-semibold text-[var(--accent-teal)]">
                02. Master NIOS OBE &amp; Secondary English Medium Reference Matrix
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
                Subject Code Progression &amp; Direct Study Material Links Across Level A, Level B, Level C &amp; Secondary (Class X)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={NIOS_OBE_ENGLISH_MEDIUM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
              >
                <span>Open NIOS OBE materials</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={NIOS_SECONDARY_COURSES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
              >
                <span>Open Secondary Class X Portal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm font-mono tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-sans">
                  <th className="py-3 pr-4 font-semibold">Curriculum Domain</th>
                  <th className="py-3 px-4 font-semibold">
                    Level A (Class I–III Equiv.)
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    Level B (Class IV–V Equiv.)
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    Level C (Class VI–VIII Equiv.)
                  </th>
                  <th className="py-3 pl-4 font-semibold">
                    Secondary Class X (Class IX–X Board)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-main)]">
                    Environmental / Social &amp; Science
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/EVS_Level_A_english_medium.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A102</span>
                      <span>· Environmental Studies (EVS) PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/EVS_Level_B_FINAL_english_medium.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B102</span>
                      <span>· Environmental Studies (EVS) PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)] space-x-2">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Social_Science_Level_C.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C102</span>
                      <span>Social Science PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <span>&amp;</span>
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Science_Level_C.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C105</span>
                      <span>Science PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 pl-4 text-[var(--text-muted)] space-x-2">
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/social-science-(213)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">213</span>
                      <span>Social Science</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <span>&amp;</span>
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/science-and-technology-(212)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">212</span>
                      <span>Science &amp; Tech + Lab</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-main)]">
                    Mathematics &amp; Quantitative Logic
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Math_Level_A_english_medium.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A103</span>
                      <span>· Mathematics PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Math_Level_B_english_medium.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B103</span>
                      <span>· Mathematics PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Math_C_level_103.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C103</span>
                      <span>· Mathematics &amp; Vedic Math PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 pl-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/mathematics-(211)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">211</span>
                      <span>· Secondary Mathematics (Algebra &amp; Trig)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-main)]">
                    Digital &amp; Computer Literacy
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Basic_Computer-skills_Level_A_english_medium.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A104</span>
                      <span>· Basic Computer Skills PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/basic_computer_level_b.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B104</span>
                      <span>· Basic Computer Skills PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/media/documents/OBE_SLM/Basic_computer_skills_Level%20C.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C104</span>
                      <span>· Basic Computer Skills PDF</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 pl-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/data-entry-operations-(229)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">229</span>
                      <span>· Data Entry Operations (60% Practical)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-main)]">
                    Group 1 · Languages (Min 1, Max 3 · English at Level C only)
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/level_a_sanskrit_a148.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A116</span> Sanskrit
                    </a>{' '}
                    · <span className="font-mono">A101</span> Hindi · +20 languages (<span className="font-mono">A110–A130</span>)
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/sanskrit-(b148).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B116</span> Sanskrit
                    </a>{' '}
                    · <span className="font-mono">B101</span> Hindi · +20 languages (<span className="font-mono">B110–B130</span>)
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://www.nios.ac.in/media/documents/OBE_SLM/OBEEnglish_LevelC.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C109</span>
                      <span>English</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/sanskrit-(c148).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C116</span> Sanskrit
                    </a>{' '}
                    · <span className="font-mono">C101</span> Hindi · +20 languages (<span className="font-mono">C110–C130</span>)
                  </td>
                  <td className="py-3 pl-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/english-(202)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">202</span> English
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/sanskrit-(209)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">209</span> Sanskrit Sahitya
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-main)]">
                    Group 2 · Academic IKT (Veda, Vijnana &amp; Yoga)
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/indian_knowledge_tradition_level_a_veda_a145.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A145</span> Veda
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vijnana-(a146).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A146</span> Vijnana
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/yoga-a147.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A147</span> Yoga
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/veda_(b145).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B145</span> Veda
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vijnana-(b146).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B146</span> Vijnana
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/yoga-(b147).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B147</span> Yoga
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/veda-(c145).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C145</span> Veda
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vijnana-(c146).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C146</span> Vijnana
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/yoga-(c147).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C147</span> Yoga
                    </a>
                  </td>
                  <td className="py-3 pl-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/indian-culture-and-heritage-(223)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">223</span> Indian Culture &amp; Heritage
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[var(--text-main)]">
                    Group 3 · Pre-Vocational (16 Official Skills)
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vocational-skills-(a149).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">A149</span>
                      <span>Vocational Skills + 15 skills (A106–A143)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vocational-skills-(b149).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">B149</span>
                      <span>Vocational + 15 skills (Min 1, +1 opt.)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 px-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/departmentsunits/academic/open-basic-education-(obe)/vocational-skills-(c149).aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">C149</span>
                      <span>Vocational + 15 skills (Min 1, +1 opt.)</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </td>
                  <td className="py-3 pl-4 text-[var(--text-muted)]">
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/painting-(225)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">225</span> Painting
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/home-science-(216)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">216</span> Home Science
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://nios.ac.in/online-course-material/secondary-courses/business-studies-(215)-syllabus.aspx"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--accent-teal)] hover:underline"
                    >
                      <span className="font-mono font-bold text-[var(--accent-teal)]">215</span> Business Studies
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 03: Full NIOS Syllabus Lesson Counts & Ideal / Recommended Weeks per Level */}
        <section className="gs-card rounded-3xl p-6 sm:p-8 mb-8">
          <div className="mb-5">
            <span className="font-mono text-xs font-semibold text-[var(--accent-teal)] tracking-wider uppercase">
              03 · Syllabus Pacing &amp; Completion Matrix
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)] mt-1">
              Full NIOS Syllabus Lesson Counts &amp; Ideal / Recommended Weeks per Level
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
              Calculated from official NIOS study material chapter counts across assigned subjects, aligned with NIOS OBE Prospectus study hours (450 hrs for Levels A &amp; B; 550 hrs for Level C) at a sustainable working-parent pace.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono text-[11px] uppercase">
                  <th className="py-3 pr-4">NIOS Stage</th>
                  <th className="py-3 px-4">Total Chapters / Lessons Across Assigned Subjects</th>
                  <th className="py-3 px-4">Ideal / Recommended Weeks</th>
                  <th className="py-3 px-4">Fast-Track Range</th>
                  <th className="py-3 pl-4">Relaxed / Full-Year Range</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-[var(--text-main)] whitespace-nowrap">
                    <div>OBE Level A</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      Class 3 Equiv. · Min Age 7 · 450 hrs
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--text-muted)]">
                    <span className="font-mono font-bold text-[var(--text-main)]">33 Lessons</span>{' '}
                    (EVS: 12,{' '}
                    Maths: 7,{' '}
                    Computer: 6,{' '}
                    Indian knowledge, Sanskrit &amp; pre-vocational: 8)
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--accent-teal)]/12 text-[var(--accent-teal)] font-mono font-bold text-xs">
                      ★ 16 Weeks (~4 Months)
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-main)] whitespace-nowrap">
                    12 Weeks
                  </td>
                  <td className="py-3.5 pl-4 font-mono text-[var(--text-muted)] whitespace-nowrap">
                    20 – 24 Weeks
                  </td>
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-[var(--text-main)] whitespace-nowrap">
                    <div>OBE Level B</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      Class 5 Equiv. · Min Age 9 · 450 hrs
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--text-muted)]">
                    <span className="font-mono font-bold text-[var(--text-main)]">39 Lessons</span>{' '}
                    (EVS: 15,{' '}
                    Maths: 7,{' '}
                    Computer: 7,{' '}
                    Indian knowledge, Sanskrit &amp; pre-vocational: 10)
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--accent-teal)]/12 text-[var(--accent-teal)] font-mono font-bold text-xs">
                      ★ 20 Weeks (~5 Months)
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-main)] whitespace-nowrap">
                    14 Weeks
                  </td>
                  <td className="py-3.5 pl-4 font-mono text-[var(--text-muted)] whitespace-nowrap">
                    24 – 30 Weeks
                  </td>
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-[var(--text-main)] whitespace-nowrap">
                    <div>OBE Level C</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      Class 8 Equiv. · Min Age 12 · 550 hrs
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--text-muted)]">
                    <span className="font-mono font-bold text-[var(--text-main)]">105 Lessons</span>{' '}
                    (Science: 21,{' '}
                    Maths: 20,{' '}
                    Social Science: 20,{' '}
                    English: 25,{' '}
                    Computer: 9,{' '}
                    Languages &amp; vocational: 10)
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--accent-teal)]/12 text-[var(--accent-teal)] font-mono font-bold text-xs">
                      ★ 24 Weeks (~6 Months)
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-main)] whitespace-nowrap">
                    16 Weeks
                  </td>
                  <td className="py-3.5 pl-4 font-mono text-[var(--text-muted)] whitespace-nowrap">
                    28 – 36 Weeks
                  </td>
                </tr>

                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-[var(--text-main)] whitespace-nowrap">
                    <div>Secondary Class 10</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      NIOS Secondary · Ages 14+
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[var(--text-muted)]">
                    <span className="font-mono font-bold text-[var(--text-main)]">
                      ~110 Lessons + TMAs &amp; Lab Manuals
                    </span>{' '}
                    (22–28 lessons per subject across 5 subjects:{' '}
                    Maths,{' '}
                    Science,{' '}
                    English,{' '}
                    Social Science,{' '}
                    Data Entry)
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--accent-teal)]/12 text-[var(--accent-teal)] font-mono font-bold text-xs">
                      ★ 32 Weeks (~8 Months)
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[var(--text-main)] whitespace-nowrap">
                    20 Weeks
                  </td>
                  <td className="py-3.5 pl-4 font-mono text-[var(--text-muted)] whitespace-nowrap">
                    36 – 40 Weeks
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] font-mono text-[var(--text-muted)] mt-3.5">
            Note: Parents who add extra subjects in the timetable check automatically receive +2 recommended weeks per extra subject.
          </p>
        </section>

        {/* Bottom Conversion Banner: Map to Timetable Engine */}
        <div className="gs-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] mb-1">
              Ready to schedule {activeLevel.shortLabel} around your Mumbai work hours?
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)]">
              Turn this NIOS OBE Curriculum Map into a conflict-free weekly timetable
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5">
              Answer 10 quick questions about your child’s age and your office/commute hours to automatically map {activeLevel.shortLabel} subjects into 15-minute slots.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartCheck}
            className="gs-btn-primary min-h-[48px] px-6 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Take the 10-Q Quiz</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
