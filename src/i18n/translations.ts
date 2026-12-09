/**
 * Centralised Translations Dictionary for GharShala
 * Primary language: English ('en').
 * Structured with identical keys so Hindi ('hi') and Marathi ('mr') can be toggled or expanded seamlessly.
 * Rule compliance: Never calls GharShala a "school" or claims to issue certificates (NIOS certifies).
 */

export type SupportedLocale = 'en' | 'hi' | 'mr';

export interface FAQItem {
  id: string;
  category: string;
  question: string;
  shortAnswer: string;
  detailedPoints: string[];
}

export interface TranslationStrings {
  brandName: string;
  nav: {
    faq: string;
    howItWorks: string;
    niosBoard: string;
    dashboard: string;
    ctaCheck: string;
    signIn: string;
    signOut: string;
  };
  landing: {
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    disclaimer: string;
    howItWorksTitle: string;
    howItWorksSubtitle: string;
    steps: {
      number: string;
      title: string;
      description: string;
    }[];
    faqSectionTitle: string;
    faqSectionSubtitle: string;
    faqs: FAQItem[];
  };
  auth: {
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    sendOtpButton: string;
    otpSentTo: string;
    otpLabel: string;
    verifyOtpButton: string;
    resendWait: string;
    resendNow: string;
    changeEmail: string;
    parentOnlyNotice: string;
  };
  consent: {
    kicker: string;
    title: string;
    subtitle: string;
    versionCode: string;
    versionText: string;
    clauses: {
      title: string;
      body: string;
    }[];
    checkboxLabel: string;
    confirmButton: string;
  };
  children: {
    kicker: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    dobLabel: string;
    classLevelLabel: string;
    addChildButton: string;
    continueToQuizButton: string;
    savedChildrenTitle: string;
  };
  quiz: {
    stepOf: string;
    backButton: string;
    nextButton: string;
    finishButton: string;
  };
  results: {
    kicker: string;
    title: string;
    scoreLabel: string;
    deliveryModelLabel: string;
    budgetTierLabel: string;
    reasonsTitle: string;
    timetablePreviewTitle: string;
    timetablePreviewSubtitle: string;
    faqReferenceTitle: string;
    goToDashboardCta: string;
    retakeQuizCta: string;
  };
  dashboard: {
    welcomePrefix: string;
    activeChildLabel: string;
    tabs: {
      timetable: string;
      courses: string;
      community: string;
      exchange: string;
      workshops: string;
      activities: string;
      tutors: string;
      progress: string;
    };
  };
}

export const TRANSLATIONS: Record<SupportedLocale, TranslationStrings> = {
  en: {
    brandName: 'GharShalaHub',
    nav: {
      faq: 'NIOS FAQs',
      howItWorks: 'How It Works',
      niosBoard: 'Why NIOS',
      dashboard: 'Family Dashboard',
      ctaCheck: 'Take the 10-minute check',
      signIn: 'Parent Sign In',
      signOut: 'Sign Out',
    },
    landing: {
      kicker: 'Mumbai Launch · NIOS Open Basic & Secondary Pathway',
      headline: 'Can we homeschool while working?',
      subheadline:
        'Yes—without quitting your job. Focused 1-on-1 home study takes just 1.5–4.5 hours a day instead of a 7-hour school schedule, split across Parent A, Parent B, and grandparents or helpers around your office and commute hours. Take the 10-question check below to get your family readiness score and a conflict-free weekly NIOS timetable.',
      primaryCta: 'Take the 10-minute check',
      secondaryCta: 'Read the 4 Essential FAQs',
      disclaimer:
        'GharShalaHub is a family planning and learning companion platform—not a school. Official board examinations and certificates are issued exclusively by NIOS (National Institute of Open Schooling, Govt. of India).',
      howItWorksTitle: 'Designed around real Mumbai workdays and commutes',
      howItWorksSubtitle:
        'Whether you commute on the Western Line, work hybrid shifts in BKC, or share mentoring with grandparents, we map out when and how learning actually happens.',
      steps: [
        {
          number: '01. Map Both Work Schedules',
          title: 'Input job hours, commute & sleep windows',
          description:
            'We subtract office hours, local train/road commute buffers, and sleep from both parents to uncover genuine stress-free teaching blocks.',
        },
        {
          number: '02. Layer Family & Tutor Support',
          title: 'Include grandparents, tutors & fixed activities',
          description:
            'Factor in Nani/Dadi reading time, subject tutors, and your child’s evening sports or music classes so nothing clashes.',
        },
        {
          number: '03. Get Your Readiness & Weekly Plan',
          title: 'Personalised NIOS timetable + delivery model',
          description:
            'Receive an honest readiness score out of 100, a recommended budget tier, and a day-by-day NIOS study schedule.',
        },
      ],
      faqSectionTitle: 'Four questions every Mumbai parent asks first',
      faqSectionSubtitle:
        'Clear, factual answers on Indian legality, NIOS recognition, daily parent time, and peer socialisation.',
      faqs: [
        {
          id: 'legal',
          category: '01 · Legal Status in India',
          question: 'Is homeschooling legal in Mumbai and across India?',
          shortAnswer:
            'Yes. Parents in India can educate their children at home and register directly with NIOS for formal board certification.',
          detailedPoints: [
            'The Right of Children to Free and Compulsory Education (RTE) Act places obligations on authorities to provide schooling, while affidavits and central guidance clarify that parents are free to educate children at home.',
            'Maharashtra and central universities accept recognized open board qualifications on par with regular boards.',
            'Your child studies at their own pace at home and appears for exams at an accredited NIOS exam centre in Mumbai.',
          ],
        },
        {
          id: 'nios-certificate',
          category: '02 · NIOS Certificate & Recognition',
          question: 'Who issues the certificate, and is it accepted by Mumbai colleges?',
          shortAnswer:
            'NIOS (National Institute of Open Schooling), an autonomous institution under the Ministry of Education, Govt. of India, issues the official mark sheet and certificate.',
          detailedPoints: [
            'GharShalaHub is not a school and does not issue certificates. NIOS certifies your child directly.',
            'NIOS Secondary (Class 10) and Senior Secondary (Class 12) certificates carry the exact same legal weight as CBSE, ICSE, and Maharashtra State Board.',
            'Recognized for FYJC admissions across Mumbai colleges, as well as JEE, NEET, CUET, and international universities.',
          ],
        },
        {
          id: 'time-needed',
          category: '03 · Daily Time Needed',
          question: 'How many hours a day do working parents actually need to teach?',
          shortAnswer:
            'Focused 1-on-1 home learning takes 2 to 2.5 hours per day (12–15 hours/week)—far less than a 7-hour classroom day.',
          detailedPoints: [
            'Without classroom crowd management, assemblies, and school bus commutes, a child covers core NCERT/NIOS concepts in 2 focused hours.',
            'Working parents often split shifts: e.g., Parent A takes a 45-minute morning Maths block before work, and Parent B takes a 60-minute evening Science block.',
            'Saturday and Sunday morning deep-dives cover laboratory practicals, projects, and Tutor Marked Assignments (TMAs).',
          ],
        },
        {
          id: 'socialisation',
          category: '04 · Socialisation & Peer Groups',
          question: 'How will my child make friends and socialise without a regular classroom?',
          shortAnswer:
            'Homeschooled children socialise intentionally through neighbourhood sports batches, hobby clubs, learning pods, and weekend workshops.',
          detailedPoints: [
            'Instead of sitting silently at a desk for 6 hours, your child has the energy for evening football, classical music, swimming, or theatre batches in your locality.',
            'Mumbai has active homeschooling parent groups across Bandra, Andheri, Powai, Thane, Dadar, and Navi Mumbai.',
            'GharShalaHub’s planner protects your child’s fixed sports and activity hours first so peer time is never compromised.',
          ],
        },
      ],
    },
    auth: {
      title: 'Parent Account Verification',
      subtitle:
        'Enter your email to receive a 6-digit login code. Children never have separate logins.',
      emailLabel: 'Parent Email Address',
      emailPlaceholder: 'parent@example.com',
      sendOtpButton: 'Send 6-Digit Code',
      otpSentTo: 'We sent a 6-digit verification code to',
      otpLabel: 'Enter 6-Digit Verification Code',
      verifyOtpButton: 'Verify & Continue',
      resendWait: 'Resend code in',
      resendNow: 'Resend 6-digit code',
      changeEmail: 'Use a different email address',
      parentOnlyNotice:
        'Parent Account Only: In compliance with child safety rules, only parents or legal guardians may hold an account.',
    },
    consent: {
      kicker: 'Mandatory Child Data Safeguard',
      title: 'Parental Consent & Family Privacy Agreement',
      subtitle:
        'Before adding your child’s learning profile, please review and confirm how GharShalaHub protects your family’s data.',
      versionCode: 'v1.0-2026-11',
      versionText:
        'I am the parent or legal guardian of the child profile(s) being added. I understand that GharShalaHub is a planning platform (not a school), that NIOS issues all official board certificates, that my child will never have a separate login or direct messaging, and I consent to storing my child’s name, date of birth, class level, and study schedule strictly under my parent-owned account.',
      clauses: [
        {
          title: '1. Zero Child Logins or Messaging',
          body: 'Children never receive login credentials, public profiles, or chat access. All data sits privately inside your parent account.',
        },
        {
          title: '2. Your Family’s Data Stays Private',
          body: 'Your family’s records are kept separate and private. No other family or third party can see your child’s schedule.',
        },
        {
          title: '3. Zero Ad Trackers & Full Control',
          body: 'We never run third-party advertising trackers or profile minors. You can export or permanently delete your family profile at any time.',
        },
      ],
      checkboxLabel:
        'I confirm that I am the parent/legal guardian and I consent to creating child sub-profiles under these terms.',
      confirmButton: 'Record Parental Consent & Continue',
    },
    children: {
      kicker: 'Step 2 · Child Sub-Profiles',
      title: 'Add your child’s learning profile',
      subtitle:
        'You can add one or more children under your parent account. Each child gets their own age-appropriate NIOS schedule.',
      nameLabel: 'Child’s First Name or Nickname',
      namePlaceholder: 'e.g., Aarav or Ananya',
      dobLabel: 'Date of Birth',
      classLevelLabel: 'Current Equivalent Class Level',
      addChildButton: 'Save Child Profile',
      continueToQuizButton: 'Start the 10-Question Schedule Check',
      savedChildrenTitle: 'Children in your family profile',
    },
    quiz: {
      stepOf: 'Question {current} of {total}',
      backButton: 'Previous question',
      nextButton: 'Next question',
      finishButton: 'Generate Readiness Report & Timetable',
    },
    results: {
      kicker: 'Personalised Family Assessment · NIOS Mumbai',
      title: 'Your Homeschooling Readiness & Weekly Timetable',
      scoreLabel: 'Family Readiness Score',
      deliveryModelLabel: 'Recommended Delivery Model',
      budgetTierLabel: 'Aligned Monthly Budget Tier',
      reasonsTitle: '3 Key Reasons Behind Your Assessment',
      timetablePreviewTitle: 'Personalised 7-Day NIOS Timetable',
      timetablePreviewSubtitle:
        'Automatically built around Parent A & B work shifts, Mumbai commute buffers, helper hours, and fixed child activities.',
      faqReferenceTitle: 'Have questions about legal status or NIOS exams? Jump to an FAQ:',
      goToDashboardCta: 'Login to access Full Family Dashboard',
      retakeQuizCta: 'Adjust Quiz Answers',
    },
    dashboard: {
      welcomePrefix: 'Mumbai NIOS Family Workspace',
      activeChildLabel: 'Active Child Profile',
      tabs: {
        timetable: 'Timetable',
        courses: 'Courses',
        community: 'Community',
        exchange: 'Exchange',
        workshops: 'Projects',
        activities: 'Activities',
        tutors: 'Tutors',
        progress: 'Progress',
      },
    },
  },
  hi: {
    // Ready fallback mirroring 'en' structure so Hindi strings can be populated seamlessly
    brandName: 'घरशाला (GharShalaHub)',
    nav: {
      faq: 'NIOS सामान्य प्रश्न',
      howItWorks: 'यह कैसे काम करता है',
      niosBoard: 'NIOS बोर्ड जानकारी',
      dashboard: 'फ़ैमिली डैशबोर्ड',
      ctaCheck: '10-मिनट की जाँच शुरू करें',
      signIn: 'पैरेंट लॉग इन',
      signOut: 'लॉग आउट',
    },
    landing: {
      kicker: 'मुंबई लॉन्च · NIOS ओपन बेसिक और सेकेंडरी पाथवे',
      headline: 'क्या हम नौकरी करते हुए होमस्कूलिंग कर सकते हैं?',
      subheadline:
        'हाँ—बिना नौकरी छोड़े। 7 घंटे के स्कूल की जगह घर पर 1-ऑन-1 पढ़ाई में केवल 1.5 से 4.5 घंटे लगते हैं, जिसे दोनों माता-पिता और दादा-दादी/नाना-नानी अपने ऑफिस व सफर के समय के बाहर बाँट सकते हैं। अपना रेडीनेस स्कोर और साप्ताहिक NIOS टाइमटेबल पाने के लिए 10 प्रश्नों के उत्तर दें।',
      primaryCta: '10-मिनट की जाँच शुरू करें',
      secondaryCta: '4 मुख्य प्रश्न पढ़ें',
      disclaimer:
        'घरशाला एक पारिवारिक शिक्षण योजना मंच है—स्कूल नहीं। आधिकारिक परीक्षा और प्रमाणपत्र केवल NIOS (भारत सरकार) द्वारा जारी किए जाते हैं।',
      howItWorksTitle: 'मुंबई के कामकाजी माता-पिता की दिनचर्या के अनुसार',
      howItWorksSubtitle:
        'चाहे आप लोकल ट्रेन से सफर करते हों या हाइब्रिड काम करते हों, हम आपके समय के अनुसार पढ़ाई का प्लान बनाते हैं।',
      steps: [
        {
          number: '01. माता-पिता का कार्य समय',
          title: 'ऑफिस के घंटे, यात्रा और नींद का समय दर्ज करें',
          description: 'हम आपके काम और यात्रा के समय को घटाकर पढ़ाने के लिए सही समय निकालते हैं।',
        },
        {
          number: '02. परिवार और ट्यूटर का सहयोग',
          title: 'दादा-दादी/नाना-नानी, ट्यूटर और खेलकूद का समय जोड़ें',
          description: 'बच्चे के खेलकूद या संगीत क्लास के समय को सुरक्षित रखते हुए टाइमटेबल बनता है।',
        },
        {
          number: '03. रेडीनेस स्कोर और टाइमटेबल',
          title: 'व्यक्तिगत NIOS साप्ताहिक समय-सारणी प्राप्त करें',
          description: '100 में से रेडीनेस स्कोर, बजट टियर और सोमवार से रविवार का प्लान पाएं।',
        },
      ],
      faqSectionTitle: 'हर कामकाजी माता-पिता के 4 सबसे ज़रूरी सवाल',
      faqSectionSubtitle: 'कानूनी मान्यता, NIOS सर्टिफिकेट, रोज़ाना समय और बच्चों के सामाजिक विकास पर स्पष्ट जानकारी।',
      faqs: [],
    },
    auth: {
      title: 'माता-पिता खाता सत्यापन',
      subtitle: '6-अंकीय ओटीपी कोड प्राप्त करने के लिए अपना ईमेल दर्ज करें।',
      emailLabel: 'पैरेंट ईमेल पता',
      emailPlaceholder: 'parent@example.com',
      sendOtpButton: '6-अंकीय कोड भेजें',
      otpSentTo: 'हमने 6-अंकीय कोड भेजा है:',
      otpLabel: '6-अंकीय कोड दर्ज करें',
      verifyOtpButton: 'सत्यापित करें और आगे बढ़ें',
      resendWait: 'कोड पुनः भेजें:',
      resendNow: '6-अंकीय कोड पुनः भेजें',
      changeEmail: 'दूसरा ईमेल पता चुनें',
      parentOnlyNotice: 'बच्चों का अलग लॉगिन नहीं होता है। केवल माता-पिता ही खाता बना सकते हैं।',
    },
    consent: {
      kicker: 'अनिवार्य अभिभावक सहमति',
      title: 'अभिभावक सहमति और डेटा गोपनीयता',
      subtitle: 'बच्चे की प्रोफ़ाइल जोड़ने से पहले कृपया अपनी सहमति दर्ज करें।',
      versionCode: 'v1.0-2026-11',
      versionText:
        'मैं पुष्टि करता/करती हूँ कि मैं बच्चे का माता-पिता/अभिभावक हूँ। घरशाला कोई स्कूल नहीं है और NIOS ही प्रमाणपत्र जारी करता है।',
      clauses: [],
      checkboxLabel: 'मैं माता-पिता के रूप में इन शर्तों से सहमत हूँ।',
      confirmButton: 'सहमति दर्ज करें और आगे बढ़ें',
    },
    children: {
      kicker: 'चरण 2 · बच्चे की प्रोफ़ाइल',
      title: 'अपने बच्चे की प्रोफ़ाइल जोड़ें',
      subtitle: 'आप अपने खाते के अंतर्गत एक या अधिक बच्चों को जोड़ सकते हैं।',
      nameLabel: 'बच्चे का नाम',
      namePlaceholder: 'उदा. आरव या अनन्या',
      dobLabel: 'जन्म तिथि',
      classLevelLabel: 'वर्तमान कक्षा स्तर',
      addChildButton: 'प्रोफ़ाइल सहेजें',
      continueToQuizButton: '10-प्रश्नों की जाँच शुरू करें',
      savedChildrenTitle: 'पंजीकृत बच्चे',
    },
    quiz: {
      stepOf: 'प्रश्न {current} / {total}',
      backButton: 'पिछला प्रश्न',
      nextButton: 'अगला प्रश्न',
      finishButton: 'रिपोर्ट और टाइमटेबल बनाएं',
    },
    results: {
      kicker: 'पारिवारिक मूल्यांकन · NIOS मुंबई',
      title: 'आपकी होमस्कूलिंग रेडीनेस और साप्ताहिक टाइमटेबल',
      scoreLabel: 'रेडीनेस स्कोर',
      deliveryModelLabel: 'अनुशंसित शिक्षण मॉडल',
      budgetTierLabel: 'मासिक बजट स्तर',
      reasonsTitle: 'आपके स्कोर के 3 मुख्य कारण',
      timetablePreviewTitle: 'व्यक्तिगत 7-दिवसीय NIOS टाइमटेबल',
      timetablePreviewSubtitle: 'माता-पिता के काम के घंटों और बच्चे की गतिविधियों के अनुसार।',
      faqReferenceTitle: 'NIOS या कानूनी मान्यता पर प्रश्न? यहाँ पढ़ें:',
      goToDashboardCta: 'फ़ैमिली डैशबोर्ड खोलें',
      retakeQuizCta: 'उत्तर बदलें',
    },
    dashboard: {
      welcomePrefix: 'मुंबई NIOS फ़ैमिली वर्कस्पेस',
      activeChildLabel: 'सक्रिय प्रोफ़ाइल',
      tabs: {
        timetable: 'टाइमटेबल',
        courses: 'कोर्स',
        community: 'कम्युनिटी',
        exchange: 'किताब एक्सचेंज',
        workshops: 'प्रोजेक्ट्स',
        activities: 'गतिविधियाँ',
        tutors: 'ट्यूटर',
        progress: 'प्रगति',
      },
    },
  },
  mr: {
    brandName: 'घरशाळा (GharShalaHub)',
    nav: {
      faq: 'NIOS प्रश्नोत्तरे',
      howItWorks: 'हे कसे चालते',
      niosBoard: 'NIOS बोर्ड माहिती',
      dashboard: 'फॅमिली डॅशबोर्ड',
      ctaCheck: '10-मिनिटांची चाचणी घ्या',
      signIn: 'पालक लॉग इन',
      signOut: 'लॉग आउट',
    },
    landing: {
      kicker: 'मुंबई लॉन्च · NIOS ओपन बेसिक आणि सेकंडरी पाथवे',
      headline: 'नोकरी सांभाळून आपण होमस्कूलिंग करू शकतो का?',
      subheadline:
        'होय—नोकरी न सोडता. ७ तासांच्या शाळेऐवजी घरी वैयक्तिक अभ्यासासाठी दिवसाचे फक्त १.५ ते ४.५ तास लागतात, जे दोन्ही पालक आणि आजी-आजोबा ऑफिस व प्रवासाच्या वेळा सांभाळून वाटून घेऊ शकतात. तुमचा रेडीनेस स्कोअर आणि साप्ताहिक NIOS वेळापत्रक मिळवण्यासाठी १० प्रश्नांची उत्तरे द्या.',
      primaryCta: '10-मिनिटांची चाचणी घ्या',
      secondaryCta: '४ महत्त्वाचे प्रश्न वाचा',
      disclaimer:
        'घरशाळा हे नियोजन व्यासपीठ आहे—शाळा नाही. अधिकृत परीक्षा आणि प्रमाणपत्रे केवळ NIOS (भारत सरकार) द्वारे दिली जातात.',
      howItWorksTitle: 'मुंबईतील पालकांच्या कामाच्या वेळेनुसार नियोजन',
      howItWorksSubtitle:
        'तुमचा लोकल ट्रेनचा प्रवास, ऑफिसच्या वेळा आणि आजी-आजोबांची मदत लक्षात घेऊन अभ्यासक्रम वेळापत्रक तयार केले जाते.',
      steps: [
        {
          number: '01. दोन्ही पालकांच्या कामाच्या वेळा',
          title: 'ऑफिसच्या वेळा, प्रवास आणि झोपेची वेळ नोंदवा',
          description: 'कामाच्या आणि प्रवासाच्या वेळा वगळून शिकवण्यासाठी मोकळा वेळ शोधला जातो.',
        },
        {
          number: '02. कुटुंब आणि ट्यूटरची मदत',
          title: 'आजी-आजोबा, ट्यूटर आणि खेळाच्या वेळा जोडा',
          description: 'मुलांच्या खेळाच्या किंवा संगीताच्या वेळा सांभाळून वेळापत्रक तयार होते.',
        },
        {
          number: '03. रेडीनेस स्कोअर आणि वेळापत्रक',
          title: 'वैयक्तिक NIOS साप्ताहिक वेळापत्रक मिळवा',
          description: '१०० पैकी रेडीनेस स्कोअर, बजेट टियर आणि सोमवार ते रविवारचे नियोजन मिळवा.',
        },
      ],
      faqSectionTitle: 'प्रत्येक मुंबईकर पालकाच्या मनातील ४ महत्त्वाचे प्रश्न',
      faqSectionSubtitle: 'कायदेशीर मान्यता, NIOS प्रमाणपत्र, रोजचा वेळ आणि मुलांचे सामाजिकीकरण.',
      faqs: [],
    },
    auth: {
      title: 'पालक खाते पडताळणी',
      subtitle: '६-अंकी ओटीपी कोड मिळवण्यासाठी तुमचा ईमेल प्रविष्ट करा.',
      emailLabel: 'पालक ईमेल पत्ता',
      emailPlaceholder: 'parent@example.com',
      sendOtpButton: '६-अंकी कोड पाठवा',
      otpSentTo: 'आम्ही ६-अंकी कोड पाठवला आहे:',
      otpLabel: '६-अंकी कोड प्रविष्ट करा',
      verifyOtpButton: 'तपासा आणि पुढे जा',
      resendWait: 'कोड पुन्हा पाठवा:',
      resendNow: '६-अंकी कोड पुन्हा पाठवा',
      changeEmail: 'वेगळा ईमेल वापरा',
      parentOnlyNotice: 'मुलांना स्वतःचे लॉगिन नसते. फक्त पालकच खाते वापरू शकतात.',
    },
    consent: {
      kicker: 'अनिवार्य पालक संमती',
      title: 'पालक संमती आणि गोपनीयता करार',
      subtitle: 'मुलाची प्रोफाइल जोडण्यापूर्वी कृपया संमती नोंदवा.',
      versionCode: 'v1.0-2026-11',
      versionText:
        'मी पुष्टी करतो/करते की मी या मुलाचा पालक आहे. घरशाळा ही शाळा नाही आणि NIOS द्वारेच अधिकृत प्रमाणपत्र दिले जाते.',
      clauses: [],
      checkboxLabel: 'मी पालक म्हणून या अटींशी सहमत आहे.',
      confirmButton: 'पालक संमती नोंदवा आणि पुढे जा',
    },
    children: {
      kicker: 'पायरी २ · मुलाची प्रोफाइल',
      title: 'तुमच्या मुलाची प्रोफाइल जोडा',
      subtitle: 'तुम्ही तुमच्या पालक खात्याखाली एक किंवा अधिक मुलांची प्रोफाइल जोडू शकता.',
      nameLabel: 'मुलाचे नाव',
      namePlaceholder: 'उदा. आरव किंवा अनन्या',
      dobLabel: 'जन्मतारीख',
      classLevelLabel: 'सध्याचा इयत्ता स्तर',
      addChildButton: 'प्रोफाइल सेव्ह करा',
      continueToQuizButton: '१०-प्रश्नांची चाचणी सुरू करा',
      savedChildrenTitle: 'नोंदणीकृत मुले',
    },
    quiz: {
      stepOf: 'प्रश्न {current} / {total}',
      backButton: 'मागील प्रश्न',
      nextButton: 'पुढील प्रश्न',
      finishButton: 'रिपोर्ट आणि वेळापत्रक तयार करा',
    },
    results: {
      kicker: 'कौटुंबिक मूल्यांकन · NIOS मुंबई',
      title: 'तुमचा होमस्कूलिंग रेडीनेस आणि साप्ताहिक वेळापत्रक',
      scoreLabel: 'रेडीनेस स्कोअर',
      deliveryModelLabel: 'शिफारस केलेले मॉडेल',
      budgetTierLabel: 'मासिक बजेट टियर',
      reasonsTitle: 'तुमच्या निकालामागील ३ मुख्य कारणे',
      timetablePreviewTitle: 'वैयक्तिक ७-दिवसीय NIOS वेळापत्रक',
      timetablePreviewSubtitle: 'पालकांच्या कामाच्या वेळा आणि मुलांच्या खेळाच्या वेळांनुसार तयार केलेले.',
      faqReferenceTitle: 'NIOS किंवा कायदेशीर प्रश्नांसाठी खालील माहिती वाचा:',
      goToDashboardCta: 'फॅमिली डॅशबोर्ड उघडा',
      retakeQuizCta: 'उत्तरे बदला',
    },
    dashboard: {
      welcomePrefix: 'मुंबई NIOS फॅमिली वर्कस्पेस',
      activeChildLabel: 'सक्रिय प्रोफाइल',
      tabs: {
        timetable: 'वेळापत्रक',
        courses: 'अभ्यासक्रम',
        community: 'कम्युनिटी',
        exchange: 'पुस्तक देवाणघेवाण',
        workshops: 'प्रकल्प',
        activities: 'उपक्रम',
        tutors: 'ट्यूटर',
        progress: 'प्रगती',
      },
    },
  },
};

// Ensure hi and mr inherit detailed FAQ & Consent clauses from 'en' if not overridden
TRANSLATIONS.hi.landing.faqs = TRANSLATIONS.en.landing.faqs;
TRANSLATIONS.hi.consent.clauses = TRANSLATIONS.en.consent.clauses;
TRANSLATIONS.mr.landing.faqs = TRANSLATIONS.en.landing.faqs;
TRANSLATIONS.mr.consent.clauses = TRANSLATIONS.en.consent.clauses;
