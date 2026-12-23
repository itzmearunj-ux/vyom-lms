'use strict';

const DAY_MS = 1000 * 60 * 60 * 24;

function buildUniversalCourses(now) {
  return [
    {
      categoryKey: 'biz',
      shortname: 'BIZ301',
      fullname: 'Management Consulting & Client Advisory',
      summary: 'Master structured problem solving (MECE issue trees), executive stakeholder alignment, pricing advisory engagements, and 1-on-1 client coaching.',
      course_type: 'mentorship_1on1',
      level: 'Intermediate',
      estimated_hours: 18,
      accent_color: '#1e3a8a',
      teacherKey: 'consultant.raj',
      forumName: 'BIZ301 Consulting Case Clinic',
      forumTopic: 'Framing messy client briefs into MECE issue trees',
      forumMessage: 'Share your anonymized client problem statements here—let us structure hypotheses together!',
      sections: [
        {
          name: 'Topic 1: Hypothesis-Driven Problem Solving',
          summary: 'MECE decomposition, SCQA executive storytelling, and client discovery interviews.',
          pages: [
            {
              name: '1.1 SCQA Narrative & MECE Issue Trees',
              reading_minutes: 11,
              intro: 'Structure high-stakes boardroom recommendations clearly.',
              content: `### Executive Communication Framework\n\n- **Situation**: Undisputed baseline facts.\n- **Complication**: Why action is needed now.\n- **Question**: Core decision facing leadership.\n- **Answer**: Lead with the recommendation first.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Consulting Frameworks',
            intro: 'Verify MECE and SCQA principles.',
            timelimit: 600,
            duedate: now + 6 * DAY_MS,
            questions: [
              {
                questiontext: 'What does MECE stand for in management consulting?',
                options: ['Mutually Exclusive, Collectively Exhaustive', 'Minimum Effort, Maximum Efficiency', 'Market Entry, Cost Evaluation', 'Managed Execution, Client Engagement'],
                correct_index: 0,
                explanation: 'MECE ensures issue branches do not overlap while covering every possibility.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 1: Executive Framing Simulator',
            intro: 'Practice turning vague client complaints into crisp advisory hypotheses.',
            cards: [
              { front: 'MECE Principle', back: 'Zero overlap between branches, zero gaps across the full problem space.' },
              { front: 'Pyramid Principle', back: 'Start with the governing recommendation before presenting supporting arguments.' },
              { front: '80/20 Focus', back: 'Prioritize the 20% of root causes driving 80% of margin or growth impact.' }
            ],
            steps: [
              {
                title: 'Step 1: Spot Non-MECE Categories',
                prompt: 'A consultant splits revenue decline by: "North America, Retail Stores, Q4 Holiday". Why is this flawed?',
                code: 'Issue Tree Branches:\n- North America\n- Retail Stores\n- Q4 Holiday',
                options: ['It mixes geography, channel, and time dimensions (overlapping & incomplete)', 'It has too few words', 'Retail cannot decline in Q4', 'North America is too large'],
                correct_index: 0,
                hint: 'Every branch at one tree level should share a single consistent dimension.',
                explanation: 'Keep each level uniform (e.g., split strictly by Region OR strictly by Channel).'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Value-Based Pricing & Retainers',
          summary: 'Proposal scoping, ROI modeling, and 1-to-1 executive advisory retainers.',
          quiz: {
            name: 'Module 2 Quiz: Advisory Economics',
            intro: 'Check scope creep prevention and value-based pricing.',
            timelimit: 600,
            duedate: now + 10 * DAY_MS,
            questions: [
              {
                questiontext: 'Why do senior consultants prefer value-based retainers over pure hourly billing?',
                options: ['It aligns fees with client business impact rather than penalizing speed', 'It hides deliverables', 'It forbids 1-on-1 calls', 'It eliminates contracts'],
                correct_index: 0,
                explanation: 'Hourly billing penalizes experienced advisors who solve problems faster.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 2: Retainer Scope Builder',
            intro: 'Protect advisory margins with clear deliverables and escalation boundaries.',
            cards: [
              { front: 'Value Anchor', back: 'Price engagements at a fraction (e.g. 10-15%) of quantified client ROI.' },
              { front: 'Change Order', back: 'Formal amendment when client adds out-of-scope workstreams.' },
              { front: 'Cadence', back: 'Weekly 1-on-1 sponsor sync + biweekly steering deck.' }
            ],
            steps: [
              {
                title: 'Step 1: Handle Scope Creep Professionally',
                prompt: 'Mid-project, the client asks for a full ERP vendor RFP outside the agreed diagnostic scope. Best response?',
                options: ['Acknowledge the need, finish the diagnostic, and propose a Phase-2 addendum', 'Work double hours silently for free', 'Ignore the email', 'Cancel the contract immediately'],
                correct_index: 0,
                hint: 'Stay helpful while preserving commercial boundaries.',
                explanation: 'Structuring Phase 2 builds trust and protects engagement economics.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Live Advisory Capstone',
          summary: 'Deliver a 10-slide strategic turnaround memo.',
          quiz: {
            name: 'Module 3 Quiz: Stakeholder Alignment',
            intro: 'Assess change management and executive buy-in.',
            timelimit: 600,
            duedate: now + 14 * DAY_MS,
            questions: [
              {
                questiontext: 'When should key operational stakeholders first see your emerging findings?',
                options: ['Only on final presentation day', 'Early via "no-surprises" working sessions before the final readout', 'Never', 'After invoicing'],
                correct_index: 1,
                explanation: 'Early pre-reads catch factual nuances and build coalition buy-in.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 3: Turnaround Pitch Clinic',
            intro: 'Anticipate CFO and COO objections before the board meeting.',
            cards: [
              { front: 'Pre-Wiring', back: '1-on-1 alignment with key decision-makers ahead of the group vote.' },
              { front: 'Risk Register', back: 'Top 5 implementation risks paired with concrete owners & mitigations.' },
              { front: 'Quick Wins', back: '30-day visible improvements that fund longer-term transformation.' }
            ],
            steps: [
              {
                title: 'Step 1: Address CFO Skepticism',
                prompt: 'The CFO asks: "How confident are you in this $2M cost-saving estimate?" Best answer?',
                options: ['Show sensitivity ranges (conservative/base/upside) & baseline invoice evidence', 'Guarantee 100% precision with zero data', 'Change the subject', 'Blame the finance team'],
                correct_index: 0,
                explanation: 'Transparent assumptions and sensitivity ranges establish executive credibility.'
              }
            ]
          },
          assignment: {
            name: 'Assignment 1: Executive Turnaround Brief',
            intro: 'Write an SCQA memo + 90-day roadmap for a mid-market services firm.',
            instructions: 'Include quantified baseline metrics, 3 strategic pillars, and risk mitigations.',
            duedate: now + 16 * DAY_MS,
            grade: 100
          }
        }
      ]
    },
    {
      categoryKey: 'health',
      shortname: 'HLTH120',
      fullname: 'Clinical Nutrition & Preventive Wellness',
      summary: 'Evidence-based metabolic health, macronutrient physiology, micronutrient biomarkers, circadian sleep hygiene, and sustainable habit coaching.',
      course_type: 'self_paced',
      level: 'Beginner',
      estimated_hours: 16,
      accent_color: '#0f766e',
      teacherKey: 'dr.sarah',
      forumName: 'HLTH120 Wellness & Evidence Forum',
      forumTopic: 'Reading peer-reviewed nutrition studies critically',
      forumMessage: 'Always check sample size, randomized vs observational design, and absolute vs relative risk!',
      sections: [
        {
          name: 'Topic 1: Metabolic Physiology & Macronutrients',
          summary: 'Glycemic variability, protein synthesis thresholds, and dietary fiber.',
          pages: [
            {
              name: '1.1 Protein Timing, Fiber & Glucose Stability',
              reading_minutes: 10,
              intro: 'Understand energy balance and satiety signaling.',
              content: `### Foundations of Metabolic Health\n\n- **Protein**: ~1.2–1.6 g/kg supports lean mass retention.\n- **Soluble Fiber**: Slows gastric emptying and feeds short-chain fatty acid gut microbes.\n- **Post-Meal Movement**: A 10–15 minute walk blunts postprandial glucose spikes.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Macronutrients & Metabolism',
            intro: 'Check protein, fiber, and glycemic fundamentals.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'Which macronutrient has the highest thermic effect of food (TEF) and strongest satiety signaling?',
                options: ['Refined sugar', 'Protein', 'Dietary fat', 'Ethanol'],
                correct_index: 1,
                explanation: 'Protein requires ~20–30% of its caloric energy for digestion/metabolism and stimulates satiety hormones.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 1: Meal & Biomarker Analyzer',
            intro: 'Balance meals for steady energy and interpret common lab panels.',
            cards: [
              { front: 'HbA1c', back: 'Reflects average blood glucose over roughly the past 8–12 weeks.' },
              { front: 'Soluble vs Insoluble Fiber', back: 'Soluble forms viscous gel slowing glucose absorption; insoluble adds bulk.' },
              { front: 'Circadian Eating', back: 'Aligning most caloric intake earlier in the active daylight window supports insulin sensitivity.' }
            ],
            steps: [
              {
                title: 'Step 1: Blunt a Morning Glucose Spike',
                prompt: 'A client eats plain white toast + orange juice and crashes at 10:30 AM. Best practical upgrade?',
                options: ['Pair eggs/Greek yogurt + berries/oats with fiber and protein', 'Skip water', 'Double the juice', 'Add table sugar'],
                correct_index: 0,
                hint: 'Combine protein, healthy fat, and intact fiber.',
                explanation: 'Protein and intact fiber slow gastric emptying and stabilize energy.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Sleep Architecture & Stress Recovery',
          summary: 'Melatonin timing, HRV tracking, and behavioral sleep coaching.',
          quiz: {
            name: 'Module 2 Quiz: Circadian & Recovery Science',
            intro: 'Assess sleep hygiene and autonomic recovery.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the strongest daily external cue (zeitgeber) anchoring the human circadian clock?',
                options: ['Morning outdoor sunlight exposure', 'Late-night espresso', 'Blue LED screens at midnight', 'Irregular wake times'],
                correct_index: 0,
                explanation: 'Morning daylight triggers cortisol awakening response and sets the melatonin timer ~14–16h later.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 2: Sleep Protocol Designer',
            intro: 'Diagnose circadian drift and build sustainable recovery habits.',
            cards: [
              { front: 'Adenosine', back: 'Sleep pressure molecule accumulating while awake; caffeine temporarily blocks its receptors.' },
              { front: 'HRV', back: 'Heart Rate Variability reflects parasympathetic recovery capacity.' },
              { front: 'Thermal Drop', back: 'A cool bedroom (~18–19°C) facilitates deep slow-wave sleep onset.' }
            ],
            steps: [
              {
                title: 'Step 1: Caffeine Cutoff Window',
                prompt: 'Caffeine has a ~5–7 hour half-life. For a 10:30 PM bedtime, when should a client take their last coffee?',
                options: ['Before 12:00–1:00 PM', '8:30 PM', '9:45 PM', 'Midnight'],
                correct_index: 0,
                explanation: 'Cutting caffeine 9–10 hours before bed prevents hidden deep-sleep fragmentation.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Preventive Coaching Plan',
          summary: 'Synthesize nutrition, movement, and sleep into an actionable 4-week plan.',
          quiz: {
            name: 'Module 3 Quiz: Habit Adherence',
            intro: 'Verify behavior-change principles.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'Which coaching approach improves long-term habit adherence most reliably?',
                options: ['Tiny sustainable keystone habits tailored to the client’s schedule', 'Extreme 7-day crash restriction', 'Zero tracking or check-ins', 'Shaming missed days'],
                correct_index: 0,
                explanation: 'Small friction-free habits compound sustainably.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 3: Client Coaching Case Study',
            intro: 'Prioritize high-leverage interventions for a busy consultant.',
            cards: [
              { front: 'Motivational Interviewing', back: 'Co-create goals around the client’s intrinsic values.' },
              { front: 'Minimum Viable Day', back: 'Define a 10-minute fallback workout so travel days never break momentum.' }
            ],
            steps: [
              {
                title: 'Step 1: Travel Week Fallback',
                prompt: 'Your client travels 3 days/week and misses gym sessions. Best adjustment?',
                options: ['Prescribe 15-min hotel bodyweight circuits + 10-min post-dinner walks', 'Tell them to quit trying during travel', 'Require 2-hour workouts only'],
                correct_index: 0,
                explanation: 'Consistent adaptable routines outperform all-or-nothing plans.'
              }
            ]
          }
        }
      ]
    },
    {
      categoryKey: 'arts',
      shortname: 'FILM210',
      fullname: 'Digital Cinema & Video Rendering Pipeline',
      summary: 'Master storyboarding, lighting ratios, color grading (Rec.709/ACES), audio mastering (-14 LUFS), codecs (H.264/VP9/AV1), and browser/cloud video rendering.',
      course_type: 'cohort',
      level: 'Intermediate',
      estimated_hours: 22,
      accent_color: '#9f1239',
      teacherKey: 'elena.design',
      forumName: 'FILM210 Post-Production & Rendering Forum',
      forumTopic: 'Choosing bitrate, FPS, and container formats for course videos',
      forumMessage: 'For crisp screen/slide tutorials, render at 30fps with constant frame rate and clean 48kHz audio!',
      sections: [
        {
          name: 'Topic 1: Cinematography, Framing & Lighting',
          summary: 'Three-point lighting, color temperature, and visual pacing.',
          pages: [
            {
              name: '1.1 Three-Point Lighting & Key-to-Fill Ratios',
              reading_minutes: 10,
              intro: 'Shape depth on camera with Key, Fill, and Hair/Rim lights.',
              content: `### Studio Lighting Essentials\n\n- **Key Light**: Primary directional source (45° off axis).\n- **Fill Light**: Softens shadows without erasing depth.\n- **Back/Rim Light**: Separates subject cleanly from the background.`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Lighting & Composition',
            intro: 'Verify exposure, white balance, and framing fundamentals.',
            timelimit: 600,
            duedate: now + 7 * DAY_MS,
            questions: [
              {
                questiontext: 'What is the main role of a Rim (Back) Light in studio portrait framing?',
                options: ['Separate the subject’s silhouette from the background', 'Flatten all facial shadows', 'Record stereo audio', 'Compress MP4 keyframes'],
                correct_index: 0,
                explanation: 'Rim lighting adds a crisp edge highlight separating subject and backdrop.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 1: Studio Lighting & Codec Sandbox',
            intro: 'Test color temperature matching and bitrate tradeoffs.',
            cards: [
              { front: '5600K vs 3200K', back: '5600K matches crisp daylight; 3200K gives warm tungsten tone.' },
              { front: 'Rule of Thirds', back: 'Place eyes along the upper horizontal third line for natural balance.' },
              { front: '-14 LUFS', back: 'Standard integrated loudness target for web video platforms.' }
            ],
            steps: [
              {
                title: 'Step 1: Fix Mixed Color Casts',
                prompt: 'Your key light is 5600K daylight, but a desk lamp behind you casts orange 3000K spill on your face. Fix?',
                options: ['Match key & ambient color temperatures or separate the warm lamp strictly as background accent', 'Lower audio gain', 'Switch to 12fps', 'Disable autofocus'],
                correct_index: 0,
                explanation: 'Consistent foreground color temperature ensures accurate skin tones.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Video Codecs, Bitrates & Web Rendering',
          summary: 'Frames, keyframes (GOP), WebM/VP9 vs MP4/H.264, and Canvas MediaRecorder rendering.',
          quiz: {
            name: 'Module 2 Quiz: Encoding & Rendering',
            intro: 'Test codecs, containers, and streaming delivery.',
            timelimit: 600,
            duedate: now + 11 * DAY_MS,
            questions: [
              {
                questiontext: 'Which browser API captures a live HTML5 `<canvas>` stream to render downloadable WebM video?',
                options: ['canvas.captureStream() + MediaRecorder', 'localStorage.setItem()', 'navigator.geolocation', 'CSS keyframes'],
                correct_index: 0,
                explanation: 'Canvas captureStream paired with MediaRecorder encodes frames directly into WebM chunks.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 2: Export Settings Optimizer',
            intro: 'Pick optimal resolution, GOP, and audio settings for course exports.',
            cards: [
              { front: 'Keyframe (I-Frame)', back: 'Full reference frame enabling clean seeking and scrubbing.' },
              { front: 'CBR vs VBR', back: 'Variable Bitrate allocates extra bits to fast motion while saving space on static slides.' },
              { front: 'WebM (VP8/VP9/Opus)', back: 'Open royalty-free web video format supported natively by Chromium & Firefox.' }
            ],
            steps: [
              {
                title: 'Step 1: Crisp Slide Tutorial Export',
                prompt: 'You are rendering a narrated slide deck video with crisp small text. Which setting preserves sharpness best?',
                options: ['1080p (1920x1080) or 720p crisp vector canvas + sufficient bitrate', '360p heavy compression', '128kbps video bitrate', '10fps'],
                correct_index: 0,
                explanation: 'HD resolution keeps text edges sharp during screen/slide rendering.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Render & Publish Your Video Lesson',
          summary: 'Use VYOM Video Studio to render a multi-slide course video.',
          quiz: {
            name: 'Module 3 Quiz: Post-Production Workflow',
            intro: 'Verify captions, transcripts, and publishing standards.',
            timelimit: 600,
            duedate: now + 15 * DAY_MS,
            questions: [
              {
                questiontext: 'Why include transcripts and captions alongside rendered course videos?',
                options: ['Improves accessibility, searchability, and comprehension across environments', 'Deletes audio tracks', 'Prevents mobile playback', 'Increases buffering'],
                correct_index: 0,
                explanation: 'Transcripts make video lessons searchable, accessible, and easy to review.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 3: Pre-Publish Quality Checklist',
            intro: 'Verify pacing, contrast, and transcript readiness before publishing.',
            cards: [
              { front: '3–7 Min Micro-Videos', back: 'Short focused video lessons outperform 60-minute unedited recordings.' },
              { front: 'Visual Pacing', back: 'Transition slides or visual cues every 15–30 seconds to hold attention.' }
            ],
            steps: [
              {
                title: 'Step 1: Optimal Lesson Length',
                prompt: 'You have 45 minutes of lecture material. What structure maximizes student completion?',
                options: ['Split into 6 focused 6–8 minute videos per sub-topic with an interactive check between them', 'Upload one 45-minute uncut file', 'Remove all slides'],
                correct_index: 0,
                explanation: 'Chunked micro-lectures paired with interactive checks boost retention.'
              }
            ]
          }
        }
      ]
    },
    {
      categoryKey: 'law',
      shortname: 'LAW105',
      fullname: 'Business Law, IP & Contract Strategy',
      summary: 'Understand contract formation, IP ownership, trademark clearance, SaaS terms, privacy compliance (GDPR/DPDP), and creator licensing.',
      course_type: 'self_paced',
      level: 'Beginner',
      estimated_hours: 15,
      accent_color: '#7c2d12',
      teacherKey: 'prof.marcus',
      forumName: 'LAW105 Legal & IP Strategy Forum',
      forumTopic: 'Distinctive trademarks vs descriptive names',
      forumMessage: 'Fanciful or coined marks (like Kodak or Xerox) receive the strongest trademark protection compared to generic or merely descriptive terms.',
      sections: [
        {
          name: 'Topic 1: Contract Formation & Risk Allocation',
          summary: 'Offer, acceptance, consideration, indemnity, and limitation of liability.',
          pages: [
            {
              name: '1.1 Anatomy of a Commercial Consulting Agreement',
              reading_minutes: 10,
              intro: 'Key clauses every independent consultant and educator should review.',
              content: `### Core Contract Clauses\n\n- **Scope & Deliverables (SOW)**\n- **IP Ownership vs License-Back**\n- **Limitation of Liability (Cap)**\n- **Termination for Convenience & Notice Period**`
            }
          ],
          quiz: {
            name: 'Module 1 Quiz: Contract Fundamentals',
            intro: 'Verify essential elements of enforceable agreements.',
            timelimit: 600,
            duedate: now + 8 * DAY_MS,
            questions: [
              {
                questiontext: 'Which elements are required to form a valid binding contract?',
                options: ['Offer, Acceptance, Consideration, and Mutual Intent', 'Only a verbal wish', 'Color logo and PDF watermark', 'Social media likes'],
                correct_index: 0,
                explanation: 'Valid contracts require offer, acceptance, consideration (value exchanged), and legal capacity/intent.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 1: Clause Redline Workshop',
            intro: 'Spot one-sided indemnity and IP traps in sample contracts.',
            cards: [
              { front: 'Work Made for Hire', back: 'Transfers full copyright of created works to the client unless background IP is carved out.' },
              { front: 'Background IP', back: 'Pre-existing frameworks/templates a consultant owns before the project and merely licenses.' },
              { front: 'Liability Cap', back: 'Limits total damages (commonly to fees paid in the trailing 12 months).' }
            ],
            steps: [
              {
                title: 'Step 1: Protect Your Teaching Frameworks',
                prompt: 'A client contract assigns "all intellectual property used during the engagement" to the client. What carve-out do you add?',
                options: ['Retain ownership of Pre-Existing / Background IP and grant the client a non-exclusive license to use it', 'Delete the signature block', 'Give away all future courses too', 'Ignore the clause'],
                correct_index: 0,
                explanation: 'Carving out Background IP ensures you can keep teaching your own frameworks to other clients.'
              }
            ]
          }
        },
        {
          name: 'Topic 2: Trademarks, Copyright & Creator Rights',
          summary: 'Spectrum of distinctiveness, Nice classes, and trademark clearance searches.',
          quiz: {
            name: 'Module 2 Quiz: Intellectual Property & Trademarks',
            intro: 'Understand trademark strength and clearance.',
            timelimit: 600,
            duedate: now + 12 * DAY_MS,
            questions: [
              {
                questiontext: 'Which category on the trademark distinctiveness spectrum offers the strongest legal protection?',
                options: ['Generic ("Online School")', 'Merely Descriptive ("Fast Courses")', 'Fanciful / Coined ("VYOM")', 'Geographic ("Local Learning")'],
                correct_index: 2,
                explanation: 'Fanciful/coined words invented specifically as brand names enjoy the broadest protection.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 2: Brand & Trademark Clearance Lab',
            intro: 'Evaluate likelihood of confusion across Nice Class 41 (Education) & Class 9/42 (Software).',
            cards: [
              { front: 'Nice Class 41', back: 'International trademark class covering education, training, and live workshops.' },
              { front: 'Nice Class 42', back: 'Covers SaaS platforms and cloud software engineering.' },
              { front: 'Likelihood of Confusion', back: 'Evaluates similarity in sight, sound, meaning, and overlapping goods/services.' }
            ],
            steps: [
              {
                title: 'Step 1: Pre-Launch Brand Clearance',
                prompt: 'Before launching a new EdTech brand commercially, which official step is essential?',
                options: ['Search official trademark registries (USPTO/WIPO/EUIPO/IP India) in Classes 9, 41, and 42', 'Check only one Instagram hashtag', 'Assume any unused .xyz domain means zero trademark risk', 'Skip clearance'],
                correct_index: 0,
                explanation: 'Domain availability does not guarantee trademark clearance—always search official registries.'
              }
            ]
          }
        },
        {
          name: 'Topic 3: Privacy & Platform Compliance',
          summary: 'Consent, data minimization, and transparent creator terms.',
          quiz: {
            name: 'Module 3 Quiz: Data Privacy Essentials',
            intro: 'Check privacy-by-design fundamentals.',
            timelimit: 600,
            duedate: now + 16 * DAY_MS,
            questions: [
              {
                questiontext: 'What does the principle of "Data Minimization" require?',
                options: ['Collect only personal data strictly necessary for the stated purpose', 'Store every keystroke forever', 'Share student grades publicly', 'Disable password hashing'],
                correct_index: 0,
                explanation: 'Data minimization lowers breach exposure and complies with GDPR/DPDP standards.'
              }
            ]
          },
          interactive: {
            name: 'Interactive Lab 3: Privacy Audit Drill',
            intro: 'Identify over-collection in sign-up forms and retention policies.',
            cards: [
              { front: 'Purpose Limitation', back: 'Do not repurpose learner emails for unrelated ads without explicit consent.' },
              { front: 'Right to Erasure', back: 'Ability for users to delete accounts and personal records cleanly.' }
            ],
            steps: [
              {
                title: 'Step 1: Clean Sign-Up Form',
                prompt: 'An online course sign-up form asks for passport number and home street address for a digital video course. Issue?',
                options: ['Violates data minimization—only collect name, email, and credentials needed', 'Not enough fields', 'Should also ask for bank PIN', 'No issue'],
                correct_index: 0,
                explanation: 'Collecting unnecessary sensitive PII creates unnecessary legal and security liability.'
              }
            ]
          }
        }
      ]
    }
  ];
}

function seedExtraPlatformData(db, { categories, users, courseRecords, now }) {
  // 1. Seed the 4 cross-domain courses (Business/Consulting, Health/Wellness, Film/Video Rendering, Law/IP)
  const extraCourses = buildUniversalCourses(now);
  const {
    createCourse,
    createSection,
    addPageActivity,
    addForumActivity,
    addAssignmentActivity,
    addQuizActivity,
    addInteractiveActivity,
    addVideoActivity,
    addLiveClassActivity,
    enrolUserInCourse
  } = require('../lib/courseBuilder');

  for (const spec of extraCourses) {
    const teacherId = users[spec.teacherKey];
    const courseId = createCourse(db, {
      category: categories[spec.categoryKey],
      shortname: spec.shortname,
      fullname: spec.fullname,
      summary: spec.summary,
      course_type: spec.course_type,
      level: spec.level,
      estimated_hours: spec.estimated_hours,
      accent_color: spec.accent_color,
      startdate: now - 5 * DAY_MS,
      enddate: now + 90 * DAY_MS,
      created_by: teacherId,
      teacherIds: [teacherId]
    });

    const sec0 = db.prepare('SELECT id FROM mdl_course_sections WHERE course = ? AND section = 0').get(courseId);
    const forum = addForumActivity(db, {
      course: courseId,
      sectionId: sec0.id,
      name: spec.forumName,
      intro: 'Ask questions, share case studies, and connect with peers.',
      sortorder: 1
    });
    const dRes = db.prepare(`
      INSERT INTO mdl_forum_discussions (course, forum, name, userid, pinned, timemodified)
      VALUES (?, ?, ?, ?, 1, ?)
    `).run(courseId, forum.instanceId, spec.forumTopic, teacherId, now - DAY_MS);
    db.prepare(`
      INSERT INTO mdl_forum_posts (discussion, parent, userid, subject, message, created, modified)
      VALUES (?, 0, ?, ?, ?, ?, ?)
    `).run(Number(dRes.lastInsertRowid), teacherId, spec.forumTopic, spec.forumMessage, now - DAY_MS, now - DAY_MS);

    spec.sections.forEach((secSpec, sIdx) => {
      const sectionId = createSection(db, {
        course: courseId,
        section: sIdx + 1,
        name: secSpec.name,
        summary: secSpec.summary
      });
      let order = 1;
      for (const p of secSpec.pages || []) {
        addPageActivity(db, { course: courseId, sectionId, ...p, sortorder: order++ });
      }
      if (sIdx === 0) {
        addVideoActivity(db, {
          course: courseId,
          sectionId,
          name: `Video Lecture: ${spec.shortname} Overview & Walkthrough`,
          intro: 'Interactive narrated slide presentation (open in Video Player or re-render in Video Studio).',
          video_source: 'rendered',
          slides: [
            { title: `${spec.shortname}: ${spec.fullname}`, subtitle: 'Module 1 Executive Overview', body: spec.summary, bg: spec.accent_color },
            { title: 'Core Learning Outcomes', subtitle: secSpec.name, body: secSpec.summary, bg: '#1e293b' },
            { title: 'Next Steps', subtitle: 'Practice & Live Q&A', body: 'Complete the Interactive Lab, pass the Module Quiz, and join our Live Class session.', bg: '#0f172a' }
          ],
          transcript: `${spec.fullname}. ${spec.summary} ${secSpec.summary}`,
          duration_seconds: 90,
          sortorder: order++
        });
      }
      if (secSpec.interactive) {
        addInteractiveActivity(db, { course: courseId, sectionId, ...secSpec.interactive, sortorder: order++ });
      }
      if (secSpec.quiz) {
        addQuizActivity(db, { course: courseId, sectionId, ...secSpec.quiz, sortorder: order++ });
      }
      if (secSpec.assignment) {
        addAssignmentActivity(db, { course: courseId, sectionId, ...secSpec.assignment, sortorder: order++ });
      }
    });

    courseRecords[spec.shortname] = { courseId };
  }

  // Enrol Alex into BIZ301 & FILM210 as well
  enrolUserInCourse(db, { userid: users['alex.student'], courseid: courseRecords.BIZ301.courseId });
  enrolUserInCourse(db, { userid: users['alex.student'], courseid: courseRecords.FILM210.courseId });

  // 2. Attach Sample Rendered Video Lectures into CS101 & AI201 Topic 1 too
  const cs101Sec1 = db.prepare('SELECT id FROM mdl_course_sections WHERE course = ? AND section = 1').get(courseRecords.CS101.courseId);
  if (cs101Sec1) {
    addVideoActivity(db, {
      course: courseRecords.CS101.courseId,
      sectionId: cs101Sec1.id,
      name: 'Video Lecture 1.3: Visualizing Python References & Big-O',
      intro: 'Slide-rendered visual explanation of mutable objects and O(1) hash lookups.',
      video_source: 'rendered',
      slides: [
        { title: 'CS101: Memory & Big-O', subtitle: 'Visualizing Object References', body: 'Variables are labels pointing to heap objects—lists mutate in place while ints/tuples are immutable.', bg: '#0f172a' },
        { title: 'Hash Tables in O(1)', subtitle: 'Why Dicts & Sets Scale', body: 'Replacing linear list scans with set/dict membership drops Two-Sum from O(n^2) to O(n).', bg: '#3730a3' }
      ],
      transcript: 'Variables are labels pointing to objects in memory. Hash tables give O(1) average lookup.',
      duration_seconds: 60,
      sortorder: 6
    });
  }

  // 3. Seed Live Classes (1-to-1 Coaching Slots & 1-to-Many Masterclasses)
  const bizSec1 = db.prepare('SELECT id FROM mdl_course_sections WHERE course = ? AND section = 1').get(courseRecords.BIZ301.courseId);
  const live1 = addLiveClassActivity(db, {
    course: courseRecords.BIZ301.courseId,
    sectionId: bizSec1 ? bizSec1.id : null,
    host_userid: users['consultant.raj'],
    name: '1-on-1 Executive Case Advisory Slot',
    intro: 'Book a private 30-minute 1-to-1 consulting mentorship session to review your client brief or career roadmap.',
    session_mode: '1on1',
    scheduled_at: now + 4 * 3600 * 1000,
    duration_minutes: 30,
    sortorder: 7
  });

  const filmSec1 = db.prepare('SELECT id FROM mdl_course_sections WHERE course = ? AND section = 1').get(courseRecords.FILM210.courseId);
  const live2 = addLiveClassActivity(db, {
    course: courseRecords.FILM210.courseId,
    sectionId: filmSec1 ? filmSec1.id : null,
    host_userid: users['elena.design'],
    name: 'Live Workshop: Browser Video Rendering & Color Grading Q&A',
    intro: 'Open 1-to-many live studio session demonstrating multi-slide video rendering, lighting, and bitrate tuning.',
    session_mode: '1tomany',
    scheduled_at: now + 2 * 3600 * 1000,
    duration_minutes: 60,
    max_participants: 100,
    sortorder: 7
  });
  db.prepare("UPDATE mdl_live_sessions SET status = 'live' WHERE id = ?").run(live2.instanceId);

  addLiveClassActivity(db, {
    course: courseRecords.CS101.courseId,
    sectionId: cs101Sec1 ? cs101Sec1.id : null,
    host_userid: users['dr.sarah'],
    name: 'Live Office Hours: Algorithms & Dynamic Programming (1-to-Many)',
    intro: 'Join Professor Sarah Chen live for interactive whiteboard walkthroughs of BFS, DFS, and DP recurrences.',
    session_mode: '1tomany',
    scheduled_at: now + DAY_MS,
    duration_minutes: 50,
    max_participants: 80,
    sortorder: 7
  });

  addLiveClassActivity(db, {
    course: courseRecords.HLTH120.courseId,
    sectionId: null,
    host_userid: users['dr.sarah'],
    name: '1-on-1 Metabolic & Sleep Habit Consultation',
    intro: 'Private 1-to-1 consultation slot to tailor nutrition, circadian light, and recovery protocols.',
    session_mode: '1on1',
    scheduled_at: now + 2 * DAY_MS,
    duration_minutes: 30
  });

  db.prepare(`
    INSERT INTO mdl_live_messages (sessionid, userid, msg_type, body, created_at)
    VALUES (?, ?, 'chat', ?, ?)
  `).run(live2.instanceId, users['elena.design'], 'Welcome to the Live Video Rendering Studio! Drop your questions or click Raise Hand anytime.', now - 600000);

  // Suppress unused warning for live1
  void live1;

  // 4. Seed Aggregator Engine Sources & Multi-Domain Knowledge Items
  const aggItems = [
    {
      courseid: courseRecords.BIZ301.courseId,
      owner: users['consultant.raj'],
      title: 'McKinsey-Style MECE Issue Trees — Open Consulting Playbook',
      type: 'article',
      media: 'article',
      domain: 'Business & Consulting',
      url: 'https://en.wikipedia.org/wiki/MECE_principle',
      summary: 'Structured guide to Mutually Exclusive, Collectively Exhaustive decomposition for client diagnostics.',
      mins: 12
    },
    {
      courseid: courseRecords.FILM210.courseId,
      owner: users['elena.design'],
      title: 'MDN Web Docs: MediaRecorder & Canvas CaptureStream Video Rendering',
      type: 'video',
      media: 'video',
      domain: 'Arts & Video Production',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder',
      summary: 'Technical reference on capturing real-time HTML5 Canvas animations and audio tracks into WebM video.',
      mins: 18
    },
    {
      courseid: courseRecords.HLTH120.courseId,
      owner: users['dr.sarah'],
      title: 'WHO Healthy Diet & Metabolic Prevention Guidelines',
      type: 'document',
      media: 'pdf',
      domain: 'Health & Clinical Science',
      url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet',
      summary: 'Global evidence-based recommendations on dietary fiber, free sugars, sodium balance, and preventive nutrition.',
      mins: 15
    },
    {
      courseid: courseRecords.LAW105.courseId,
      owner: users['prof.marcus'],
      title: 'WIPO Global Brand & Nice Classification Guide (Class 41 & 42)',
      type: 'article',
      media: 'article',
      domain: 'Law & Humanities',
      url: 'https://www.wipo.int/classifications/nice/en/',
      summary: 'Official international classification guide for registering education, tutoring, and SaaS trademarks.',
      mins: 14
    },
    {
      courseid: courseRecords.AI201.courseId,
      owner: users['dr.sarah'],
      title: 'MIT OpenCourseWare: Linear Algebra & Deep Learning Foundations',
      type: 'rss',
      media: 'course',
      domain: 'Technology & AI',
      url: 'https://ocw.mit.edu/',
      summary: 'Aggregated open university lecture notes, problem sets, and matrix calculus visualizations.',
      mins: 45
    }
  ];

  for (const item of aggItems) {
    const sRes = db.prepare(`
      INSERT INTO mdl_aggregator_sources (courseid, owner_userid, title, source_type, source_url, domain_tag, status, last_synced, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
    `).run(item.courseid, item.owner, item.title, item.type, item.url, item.domain, now, now);
    db.prepare(`
      INSERT INTO mdl_aggregated_items (sourceid, courseid, title, summary, domain_tag, media_type, content_url, raw_content, author_name, duration_minutes, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'VYOM Curated Feed', ?, ?)
    `).run(Number(sRes.lastInsertRowid), item.courseid, item.title, item.summary, item.domain, item.media, item.url, item.summary, item.mins, now);
  }

  // 5. Seed Sample Marketing Campaign (Draft)
  db.prepare(`
    INSERT INTO mdl_marketing_campaigns (
      courseid, userid, title, target_audience, tone, hook, caption, hashtags, cta,
      generated_via, ig_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'local_template', 'draft', ?)
  `).run(
    courseRecords.BIZ301.courseId,
    users['consultant.raj'],
    'BIZ301 — Management Consulting & Client Advisory',
    'Independent Consultants, MBA Graduates & Senior Analysts',
    'Executive & Authoritative',
    'Stop pitching vague advice. Start framing boardroom-ready strategy with MECE & SCQA.',
    'Master hypothesis-driven problem solving, value-based retainers, and executive pre-wiring inside BIZ301 on VYOM. Includes interactive case labs, rendered video walkthroughs, and 1-on-1 advisory coaching slots.',
    '#ManagementConsulting #ExecutiveCoaching #BusinessStrategy #VYOM #AdvisorySkills',
    'Link in bio to enrol or book your 1-on-1 advisory session.',
    now - 3600 * 1000 * 3
  );
}

module.exports = {
  seedExtraPlatformData
};
