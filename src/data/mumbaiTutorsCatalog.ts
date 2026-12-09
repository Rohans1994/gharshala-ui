import { CatalogStageCode } from './niosSubjectProjectsCatalog.ts';

export type TutorDeliveryMode = 'Online' | 'Offline' | 'Online & Offline';

export type TutorTimingBucket = 'Morning' | 'Afternoon' | 'Evening' | 'Weekend';

export type TutorSubjectDomain =
  | 'Mathematics'
  | 'Science & EVS'
  | 'English'
  | 'Social Science'
  | 'Hindi & Marathi'
  | 'Computer & Data Entry'
  | 'Economics & Business'
  | 'Sanskrit, IKT & Yoga';

export interface TutorSlotOption {
  id: string;
  label: string;
  bucket: TutorTimingBucket;
  days: string;
  timeRange: string;
  supportedModes: ('Online' | 'Offline')[];
}

export interface TutorRateTier {
  gradeLabel: string;
  classMin: number | null;
  classMax: number | null;
  subjects: string[];
  mode: string;
  modeLabel: string;
  feeInr: number;
  feeUnit: 'per_month' | 'per_hour';
}

export interface TutorProfile {
  id: string;
  name: string;
  headline: string;
  qualification: string;
  experienceYears: number;
  levels: CatalogStageCode[];
  subjects?: string[];
  subjectDomains: TutorSubjectDomain[];
  niosSubjectCodes: string[];
  languages: string[];
  deliveryMode: TutorDeliveryMode;
  offlineFormat?: string;
  area: string;
  pincode: string;
  city: string;
  travelRadiusKm?: number;
  hourlyFeeOnlineInr: number;
  hourlyFeeOfflineInr?: number;
  monthlyPack8SessionsInr: number;
  monthlyFeeOnlineInr?: number | null;
  monthlyFeeOfflineInr?: number | null;
  trialSessionFeeInr?: number | null;
  weeklyRecurringFeeInr?: number | null;
  feeMinInr?: number | null;
  feeMaxInr?: number | null;
  feeUnit?: 'per_month' | 'per_hour';
  classMin?: number | null;
  classMax?: number | null;
  rates?: TutorRateTier[];
  profileUrl?: string;
  verifiedOnSource?: boolean;
  adminVerifiedCredentials?: boolean;
  featuredOnSource?: boolean;
  source?: string;
  bio: string;
  tmaSupport: boolean;
  timingBuckets: TutorTimingBucket[];
  availableSlots: TutorSlotOption[];
  rating: number;
  completedSessionsCount: number;
}

export type TutorBookingPlan =
  | 'Trial Session (60 min)'
  | 'Weekly Recurring (2x / wk)'
  | 'Monthly Recurring (8x / month)'
  | 'Monthly Pack (8 Sessions)';

export interface TutorBookingRecord {
  id: string;
  kidId: string;
  kidName: string;
  parentId?: string;
  tutorId: string;
  tutorName: string;
  tutorHeadline: string;
  levelCode: CatalogStageCode;
  subjectLabel: string;
  mode: 'Online' | 'Offline';
  timingSlotLabel: string;
  plan: TutorBookingPlan;
  locationNote: string;
  parentNotes?: string;
  feeEstimateInr: number;
  status: 'Confirmed' | 'Cancelled';
  startDate?: string;
  endDate?: string;
  createdAt: string;
}

export const TUTOR_LEVEL_LABELS: Record<CatalogStageCode, string> = {
  LEVEL_A: 'OBE Level A (Classes I–III)',
  LEVEL_B: 'OBE Level B (Classes IV–V)',
  LEVEL_C: 'OBE Level C (Classes VI–VIII)',
  SECONDARY_10: 'Secondary (Class X)',
};

export const TUTOR_SUBJECT_DOMAINS: TutorSubjectDomain[] = [
  'Mathematics',
  'Science & EVS',
  'English',
  'Social Science',
  'Hindi & Marathi',
  'Computer & Data Entry',
  'Economics & Business',
  'Sanskrit, IKT & Yoga',
];

export const MUMBAI_TUTORS_CATALOG: TutorProfile[] = [
  {
    id: 'tutor-ananya-kulkarni',
    name: 'Ananya Kulkarni',
    headline: 'NIOS Mathematics & Vedic Math Specialist',
    qualification: 'M.Sc. Mathematics (Mumbai University), B.Ed.',
    experienceYears: 11,
    levels: ['LEVEL_B', 'LEVEL_C', 'SECONDARY_10'],
    subjects: ['Mathematics', 'Vedic Mathematics', 'Algebra & Geometry (NIOS 211)'],
    subjectDomains: ['Mathematics'],
    niosSubjectCodes: ['B103', 'C103', 'NIOS 211'],
    languages: ['English', 'Marathi', 'Hindi'],
    deliveryMode: 'Online & Offline',
    offlineFormat: 'Home visit or Dadar Study Studio',
    area: 'Dadar West',
    pincode: '400028',
    city: 'Mumbai',
    travelRadiusKm: 8,
    hourlyFeeOnlineInr: 750,
    hourlyFeeOfflineInr: 950,
    monthlyPack8SessionsInr: 5600,
    bio: 'Guides homeschoolers from foundational fractions in OBE Level B/C through full NIOS 211 Secondary Algebra, Geometry, and Trigonometry with weekly TMA problem-sets.',
    tmaSupport: true,
    timingBuckets: ['Morning', 'Evening', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-ak-1',
        label: 'Mon / Wed · 08:30 – 09:30 AM',
        bucket: 'Morning',
        days: 'Mon, Wed',
        timeRange: '08:30 – 09:30 AM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-ak-2',
        label: 'Tue / Thu · 05:30 – 06:30 PM',
        bucket: 'Evening',
        days: 'Tue, Thu',
        timeRange: '05:30 – 06:30 PM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-ak-3',
        label: 'Sat · 10:00 – 11:30 AM',
        bucket: 'Weekend',
        days: 'Sat',
        timeRange: '10:00 – 11:30 AM',
        supportedModes: ['Online', 'Offline'],
      },
    ],
    rating: 4.9,
    completedSessionsCount: 340,
  },
  {
    id: 'tutor-rohan-deshmukh',
    name: 'Dr. Rohan Deshmukh',
    headline: 'Hands-on Science, Physics & Chemistry Mentor',
    qualification: 'Ph.D. Applied Chemistry (ICT Mumbai)',
    experienceYears: 9,
    levels: ['LEVEL_C', 'SECONDARY_10'],
    subjects: ['Science (NIOS 212)', 'Physics', 'Chemistry', 'Home-Lab Practicals'],
    subjectDomains: ['Science & EVS'],
    niosSubjectCodes: ['C105', 'NIOS 212'],
    languages: ['English', 'Hindi', 'Marathi'],
    deliveryMode: 'Online & Offline',
    offlineFormat: 'Bandra / Khar Home Visit & Weekend Home-Lab Kit Sessions',
    area: 'Bandra West',
    pincode: '400050',
    city: 'Mumbai',
    travelRadiusKm: 10,
    hourlyFeeOnlineInr: 850,
    hourlyFeeOfflineInr: 1100,
    monthlyPack8SessionsInr: 6400,
    bio: 'Focuses on concept clarity and NIOS 212 practical experiments using safe kitchen/home lab kits so homeschoolers excel in both theory papers and practical exams.',
    tmaSupport: true,
    timingBuckets: ['Afternoon', 'Evening', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-rd-1',
        label: 'Mon / Thu · 03:30 – 04:30 PM',
        bucket: 'Afternoon',
        days: 'Mon, Thu',
        timeRange: '03:30 – 04:30 PM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-rd-2',
        label: 'Wed / Fri · 06:30 – 07:30 PM',
        bucket: 'Evening',
        days: 'Wed, Fri',
        timeRange: '06:30 – 07:30 PM',
        supportedModes: ['Online'],
      },
      {
        id: 'slot-rd-3',
        label: 'Sun · 10:30 – 12:00 PM',
        bucket: 'Weekend',
        days: 'Sun',
        timeRange: '10:30 – 12:00 PM',
        supportedModes: ['Online', 'Offline'],
      },
    ],
    rating: 4.9,
    completedSessionsCount: 285,
  },
  {
    id: 'tutor-meera-iyer',
    name: 'Meera Iyer',
    headline: 'Early Literacy, Phonics & OBE Level A/B Foundational Tutor',
    qualification: 'Montessori Diploma + M.A. English Literature',
    experienceYears: 12,
    levels: ['LEVEL_A', 'LEVEL_B'],
    subjects: ['English & Phonics', 'Environmental Studies (EVS)', 'Foundational Mathematics'],
    subjectDomains: ['English', 'Science & EVS', 'Mathematics'],
    niosSubjectCodes: ['A102', 'A103', 'B102'],
    languages: ['English', 'Hindi', 'Tamil'],
    deliveryMode: 'Offline',
    offlineFormat: 'Child-safe home visit across Andheri West, Juhu & Versova',
    area: 'Andheri West',
    pincode: '400053',
    city: 'Mumbai',
    travelRadiusKm: 7,
    hourlyFeeOnlineInr: 700,
    hourlyFeeOfflineInr: 850,
    monthlyPack8SessionsInr: 6200,
    bio: 'Gentle, structured morning/afternoon mentor for working parents of 5–10 year olds. Builds fluent reading, tactile numeracy, and nature-journal EVS habits.',
    tmaSupport: false,
    timingBuckets: ['Morning', 'Afternoon'],
    availableSlots: [
      {
        id: 'slot-mi-1',
        label: 'Mon / Wed / Fri · 10:00 – 11:00 AM',
        bucket: 'Morning',
        days: 'Mon, Wed, Fri',
        timeRange: '10:00 – 11:00 AM',
        supportedModes: ['Offline'],
      },
      {
        id: 'slot-mi-2',
        label: 'Tue / Thu · 02:30 – 03:30 PM',
        bucket: 'Afternoon',
        days: 'Tue, Thu',
        timeRange: '02:30 – 03:30 PM',
        supportedModes: ['Offline'],
      },
    ],
    rating: 4.8,
    completedSessionsCount: 410,
  },
  {
    id: 'tutor-farhan-merchant',
    name: 'Farhan Merchant',
    headline: 'English Literature, Grammar & NIOS 202 Writing Coach',
    qualification: 'M.A. English (St. Xavier’s Mumbai), CELTA Certified',
    experienceYears: 8,
    levels: ['LEVEL_B', 'LEVEL_C', 'SECONDARY_10'],
    subjects: ['English (NIOS 202)', 'Grammar & Essay Writing', 'Social Science (NIOS 213)'],
    subjectDomains: ['English', 'Social Science'],
    niosSubjectCodes: ['C109', 'NIOS 202', 'NIOS 213'],
    languages: ['English', 'Hindi'],
    deliveryMode: 'Online',
    area: 'Colaba',
    pincode: '400005',
    city: 'Mumbai',
    hourlyFeeOnlineInr: 700,
    monthlyPack8SessionsInr: 5200,
    bio: 'Specialises in structured essay writing, reading comprehension, and concise answer framing for NIOS Secondary English (202) and Social Science (213).',
    tmaSupport: true,
    timingBuckets: ['Morning', 'Afternoon', 'Evening', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-fm-1',
        label: 'Tue / Thu · 09:00 – 10:00 AM',
        bucket: 'Morning',
        days: 'Tue, Thu',
        timeRange: '09:00 – 10:00 AM',
        supportedModes: ['Online'],
      },
      {
        id: 'slot-fm-2',
        label: 'Mon / Wed · 04:00 – 05:00 PM',
        bucket: 'Evening',
        days: 'Mon, Wed',
        timeRange: '04:00 – 05:00 PM',
        supportedModes: ['Online'],
      },
      {
        id: 'slot-fm-3',
        label: 'Sat · 11:30 – 12:30 PM',
        bucket: 'Weekend',
        days: 'Sat',
        timeRange: '11:30 – 12:30 PM',
        supportedModes: ['Online'],
      },
    ],
    rating: 4.9,
    completedSessionsCount: 230,
  },
  {
    id: 'tutor-kavita-sawant',
    name: 'Kavita Sawant',
    headline: 'Hindi, Marathi & Social Science Homeschool Tutor',
    qualification: 'M.A. Hindi & History, D.Ed.',
    experienceYears: 14,
    levels: ['LEVEL_A', 'LEVEL_B', 'LEVEL_C', 'SECONDARY_10'],
    subjects: ['Hindi (NIOS 201)', 'Marathi', 'Social Science (History & Geography)'],
    subjectDomains: ['Hindi & Marathi', 'Social Science'],
    niosSubjectCodes: ['C102', 'NIOS 201', 'NIOS 213'],
    languages: ['Marathi', 'Hindi', 'English'],
    deliveryMode: 'Online & Offline',
    offlineFormat: 'Home visit in Powai, Chandivali & Ghatkopar',
    area: 'Powai',
    pincode: '400076',
    city: 'Mumbai',
    travelRadiusKm: 8,
    hourlyFeeOnlineInr: 600,
    hourlyFeeOfflineInr: 750,
    monthlyPack8SessionsInr: 4500,
    bio: 'Builds fluent reading, grammar, and conversational confidence in Hindi and Marathi alongside engaging Indian History & Geography storytelling for OBE and Class X.',
    tmaSupport: true,
    timingBuckets: ['Morning', 'Afternoon', 'Evening'],
    availableSlots: [
      {
        id: 'slot-ks-1',
        label: 'Mon / Wed · 11:00 – 12:00 PM',
        bucket: 'Morning',
        days: 'Mon, Wed',
        timeRange: '11:00 – 12:00 PM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-ks-2',
        label: 'Tue / Fri · 03:00 – 04:00 PM',
        bucket: 'Afternoon',
        days: 'Tue, Fri',
        timeRange: '03:00 – 04:00 PM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-ks-3',
        label: 'Thu / Sat · 05:00 – 06:00 PM',
        bucket: 'Evening',
        days: 'Thu, Sat',
        timeRange: '05:00 – 06:00 PM',
        supportedModes: ['Online'],
      },
    ],
    rating: 4.8,
    completedSessionsCount: 520,
  },
  {
    id: 'tutor-siddharth-nair',
    name: 'Siddharth Nair',
    headline: 'Computer Skills, Coding & NIOS 229 Data Entry Mentor',
    qualification: 'B.E. Computer Engineering (VJTI), 7 yrs EdTech Teaching',
    experienceYears: 7,
    levels: ['LEVEL_B', 'LEVEL_C', 'SECONDARY_10'],
    subjects: ['Data Entry Operations (NIOS 229)', 'Computer Skills & Coding', 'Mathematics'],
    subjectDomains: ['Computer & Data Entry', 'Mathematics'],
    niosSubjectCodes: ['B104', 'C104', 'NIOS 229', 'C103'],
    languages: ['English', 'Hindi'],
    deliveryMode: 'Online',
    area: 'Vile Parle East',
    pincode: '400057',
    city: 'Mumbai',
    hourlyFeeOnlineInr: 750,
    monthlyPack8SessionsInr: 5600,
    bio: 'Covers NIOS Data Entry Operations (229) spreadsheets, documentation, practical viva preparation, plus logic-first Python & Scratch for curious homeschoolers.',
    tmaSupport: true,
    timingBuckets: ['Afternoon', 'Evening', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-sn-1',
        label: 'Tue / Thu · 04:00 – 05:00 PM',
        bucket: 'Evening',
        days: 'Tue, Thu',
        timeRange: '04:00 – 05:00 PM',
        supportedModes: ['Online'],
      },
      {
        id: 'slot-sn-2',
        label: 'Sat / Sun · 03:00 – 04:00 PM',
        bucket: 'Weekend',
        days: 'Sat, Sun',
        timeRange: '03:00 – 04:00 PM',
        supportedModes: ['Online'],
      },
    ],
    rating: 4.9,
    completedSessionsCount: 195,
  },
  {
    id: 'tutor-priya-chatterjee',
    name: 'Priya Chatterjee',
    headline: 'Economics, Business Studies & Secondary Humanities Tutor',
    qualification: 'M.A. Economics (Delhi School of Economics)',
    experienceYears: 10,
    levels: ['LEVEL_C', 'SECONDARY_10'],
    subjects: ['Economics (NIOS 214)', 'Business Studies (NIOS 215)', 'Social Science & Civics'],
    subjectDomains: ['Economics & Business', 'Social Science'],
    niosSubjectCodes: ['NIOS 214/215', 'NIOS 213', 'C102'],
    languages: ['English', 'Hindi', 'Bengali'],
    deliveryMode: 'Online & Offline',
    offlineFormat: 'Small-group or 1-on-1 study table in Thane West',
    area: 'Thane West',
    pincode: '400602',
    city: 'Thane',
    travelRadiusKm: 6,
    hourlyFeeOnlineInr: 800,
    hourlyFeeOfflineInr: 950,
    monthlyPack8SessionsInr: 6000,
    bio: 'Uses real-world Indian household budgets, UPI/banking examples, and case studies to make NIOS Economics (214), Business Studies (215), and Civics intuitive.',
    tmaSupport: true,
    timingBuckets: ['Morning', 'Evening', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-pc-1',
        label: 'Wed / Fri · 08:00 – 09:00 AM',
        bucket: 'Morning',
        days: 'Wed, Fri',
        timeRange: '08:00 – 09:00 AM',
        supportedModes: ['Online'],
      },
      {
        id: 'slot-pc-2',
        label: 'Mon / Thu · 06:00 – 07:00 PM',
        bucket: 'Evening',
        days: 'Mon, Thu',
        timeRange: '06:00 – 07:00 PM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-pc-3',
        label: 'Sun · 09:30 – 11:00 AM',
        bucket: 'Weekend',
        days: 'Sun',
        timeRange: '09:30 – 11:00 AM',
        supportedModes: ['Online', 'Offline'],
      },
    ],
    rating: 4.8,
    completedSessionsCount: 260,
  },
  {
    id: 'tutor-ashwini-joshi',
    name: 'Acharya Ashwini Joshi',
    headline: 'Sanskrit, IKT (Veda/Vijnana) & Yoga Mentor',
    qualification: 'M.A. Sanskrit, Certified Yoga Instructor (Kaivalyadhama)',
    experienceYears: 15,
    levels: ['LEVEL_A', 'LEVEL_B', 'LEVEL_C', 'SECONDARY_10'],
    subjects: ['Sanskrit', 'Indian Knowledge Tradition (Veda & Vijnana)', 'Yoga & Breathwork', 'Marathi & Hindi'],
    subjectDomains: ['Sanskrit, IKT & Yoga', 'Hindi & Marathi'],
    niosSubjectCodes: ['A116', 'A145–A147', 'B116', 'B145–B147', 'C116', 'C145–C147', 'NIOS 223'],
    languages: ['Sanskrit', 'Marathi', 'Hindi', 'English'],
    deliveryMode: 'Online & Offline',
    offlineFormat: 'Home visit in Kandivali, Borivali & Malad',
    area: 'Kandivali West',
    pincode: '400067',
    city: 'Mumbai',
    travelRadiusKm: 7,
    hourlyFeeOnlineInr: 600,
    hourlyFeeOfflineInr: 750,
    monthlyPack8SessionsInr: 4400,
    bio: 'Teaches NIOS Indian Knowledge Tradition (Veda, Vijnana, Sanskrit) and practical Yoga/breathwork in engaging, story-rich sessions tailored to children’s attention spans.',
    tmaSupport: true,
    timingBuckets: ['Morning', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-aj-1',
        label: 'Mon to Fri · 07:30 – 08:30 AM',
        bucket: 'Morning',
        days: 'Mon–Fri',
        timeRange: '07:30 – 08:30 AM',
        supportedModes: ['Online', 'Offline'],
      },
      {
        id: 'slot-aj-2',
        label: 'Sat / Sun · 08:00 – 09:00 AM',
        bucket: 'Weekend',
        days: 'Sat, Sun',
        timeRange: '08:00 – 09:00 AM',
        supportedModes: ['Online', 'Offline'],
      },
    ],
    rating: 4.9,
    completedSessionsCount: 470,
  },
  {
    id: 'tutor-vikram-patil',
    name: 'Vikram Patil',
    headline: 'All-Subject OBE Level B/C & Exam Readiness Coach',
    qualification: 'B.Sc. Physics, B.Ed., 10 yrs Homeschool & Pod Mentor',
    experienceYears: 10,
    levels: ['LEVEL_B', 'LEVEL_C'],
    subjects: ['Mathematics', 'Science & EVS', 'Social Science'],
    subjectDomains: ['Mathematics', 'Science & EVS', 'Social Science'],
    niosSubjectCodes: ['B102', 'B103', 'C102', 'C103', 'C105'],
    languages: ['English', 'Marathi', 'Hindi'],
    deliveryMode: 'Offline',
    offlineFormat: 'Home visit in Chembur, Wadala & Navi Mumbai (Vashi)',
    area: 'Chembur',
    pincode: '400071',
    city: 'Mumbai',
    travelRadiusKm: 10,
    hourlyFeeOnlineInr: 650,
    hourlyFeeOfflineInr: 800,
    monthlyPack8SessionsInr: 5900,
    bio: 'Ideal afternoon support for dual-income families: supervises independent worksheets, clears daily Maths & Science doubts, and maintains weekly NIOS portfolios.',
    tmaSupport: true,
    timingBuckets: ['Afternoon', 'Evening'],
    availableSlots: [
      {
        id: 'slot-vp-1',
        label: 'Mon / Wed / Fri · 02:00 – 03:30 PM',
        bucket: 'Afternoon',
        days: 'Mon, Wed, Fri',
        timeRange: '02:00 – 03:30 PM',
        supportedModes: ['Offline'],
      },
      {
        id: 'slot-vp-2',
        label: 'Tue / Thu · 04:30 – 06:00 PM',
        bucket: 'Evening',
        days: 'Tue, Thu',
        timeRange: '04:30 – 06:00 PM',
        supportedModes: ['Offline'],
      },
    ],
    rating: 4.8,
    completedSessionsCount: 310,
  },
  {
    id: 'tutor-neha-kapoor',
    name: 'Neha Kapoor',
    headline: 'NIOS 211 & 212 Secondary Mock-Test & Concept Coach',
    qualification: 'M.Sc. Physics (IIT Bombay), Former Olympiad Coach',
    experienceYears: 9,
    levels: ['LEVEL_C', 'SECONDARY_10'],
    subjects: ['Mathematics (NIOS 211)', 'Physics & Science (NIOS 212)', 'Olympiad & JEE/NEET Foundations'],
    subjectDomains: ['Mathematics', 'Science & EVS'],
    niosSubjectCodes: ['C103', 'C105', 'NIOS 211', 'NIOS 212'],
    languages: ['English', 'Hindi'],
    deliveryMode: 'Online',
    area: 'Powai',
    pincode: '400076',
    city: 'Mumbai',
    hourlyFeeOnlineInr: 950,
    monthlyPack8SessionsInr: 7200,
    bio: 'Designed for self-paced Class VIII–X learners aiming for high scores in NIOS Secondary Maths & Science, or transitioning smoothly toward JEE/NEET foundations.',
    tmaSupport: true,
    timingBuckets: ['Evening', 'Weekend'],
    availableSlots: [
      {
        id: 'slot-nk-1',
        label: 'Tue / Thu · 07:00 – 08:00 PM',
        bucket: 'Evening',
        days: 'Tue, Thu',
        timeRange: '07:00 – 08:00 PM',
        supportedModes: ['Online'],
      },
      {
        id: 'slot-nk-2',
        label: 'Sat / Sun · 04:30 – 06:00 PM',
        bucket: 'Weekend',
        days: 'Sat, Sun',
        timeRange: '04:30 – 06:00 PM',
        supportedModes: ['Online'],
      },
    ],
    rating: 5.0,
    completedSessionsCount: 215,
  },
];
