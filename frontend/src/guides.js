// Guides: long-form articles that answer what people search for before hiring an iOS developer.
// Each guide is prerendered at /guides/<slug> with Article + FAQ structured data.
// Keep facts general and verifiable; cost and rate figures are typical market ranges, not our price list.

export const GUIDES_UPDATED = '2026-12-04';

export const guides = [
  {
    slug: 'iphone-app-development-cost',
    category: 'Costs & planning',
    emoji: '💰',
    title: 'How much does it cost to build an iPhone app?',
    seoTitle: 'How Much Does It Cost to Build an iPhone App? (2027 Guide)',
    description: 'Typical iPhone app development costs by app type and complexity, what drives the price, ongoing costs after launch and how to get an accurate quote.',
    readMins: 8,
    intro: 'The honest answer is “it depends”, but not in a vague way. The cost of an iPhone app is driven by a handful of things you can list and size. This guide gives typical market ranges, shows what pushes a project up or down, and explains how to get a quote you can actually budget around.',
    cta: { text: 'Get a free, itemised quote for your app idea within 24 hours.', appType: '' },
    sections: [
      {
        h: 'The short answer: typical ranges',
        p: ['These are broad ranges seen across the US and UK market for a native iPhone app built by a professional team, including design, development, testing and App Store launch. Your project can sit outside them.'],
        table: {
          head: ['Type of app', 'Typical examples', 'Typical range (USD)'],
          rows: [
            ['Simple MVP', 'A few core screens, sign-in, one main feature, simple backend', '$15,000 – $40,000'],
            ['Mid-size app', 'Accounts, payments, push notifications, admin panel, API integrations', '$40,000 – $120,000'],
            ['Complex product', 'Real-time chat or video, marketplaces, AI features, heavy security or compliance', '$120,000 – $300,000+'],
          ],
        },
      },
      {
        h: 'What actually drives the cost',
        p: ['Almost every quote is the sum of the same building blocks. The more of these your app needs, and the more polished each one has to be, the higher the price.'],
        list: [
          'Number of screens and user flows: each flow needs design, code and testing.',
          'Backend: user accounts, databases, admin panels and APIs often cost as much as the app itself.',
          'Integrations: payments (Apple Pay, Stripe), maps, chat, analytics, CRMs or your existing systems.',
          'Real-time features: chat, live tracking or live updates need extra infrastructure and testing.',
          'AI features: chatbots, recommendations or document scanning add model costs and careful privacy work.',
          'Platforms: iPhone only, or also iPad, Apple Watch, Mac and Android.',
          'Design depth: a custom design system and animations cost more than standard iOS components.',
          'Compliance: health, finance and children’s apps need extra privacy and security work.',
        ],
      },
      {
        h: 'Cost by type of app',
        p: ['Rough guidance for a first version (MVP) of common app types, built natively for iPhone:'],
        table: {
          head: ['App type', 'What usually drives the price', 'Typical MVP range (USD)'],
          rows: [
            ['E-commerce & shopping', 'Catalogue, cart, Apple Pay / Stripe, order tracking, store backend', '$30,000 – $90,000'],
            ['Social & community', 'Profiles, feeds, media upload, moderation, notifications', '$50,000 – $150,000'],
            ['Chat & messaging', 'Real-time messaging, media, read receipts, push, encryption', '$40,000 – $120,000'],
            ['AI chatbot / assistant', 'LLM integration, conversation memory, safety, server proxy', '$25,000 – $80,000'],
            ['Booking & on-demand', 'Calendars, payments, live tracking, two-sided apps', '$50,000 – $150,000'],
            ['Fintech & payments', 'Security, KYC, bank integrations, compliance reviews', '$80,000 – $250,000+'],
          ],
        },
      },
      {
        h: 'Costs after launch',
        p: ['Budget for the app’s whole life, not just the build:'],
        list: [
          'Apple Developer Program: $99 per year to publish on the App Store.',
          'Hosting and services: servers, databases, push and email services, AI usage. Often tens to a few hundred dollars a month for a new app.',
          'Maintenance: updates for each new iOS version, bug fixes and security patches. Many teams budget roughly 15–20% of the build cost per year.',
          'New features: most successful apps keep improving after launch based on user feedback.',
        ],
      },
      {
        h: 'How to reduce the cost without hurting quality',
        list: [
          'Start with an MVP: launch the one flow that proves your idea, then grow.',
          'Build native with SwiftUI: modern Apple tools make standard screens fast to build and easy to maintain.',
          'Reuse proven services: use Stripe, Firebase, Supabase or similar instead of building everything from scratch.',
          'Write a clear brief: a short list of users, must-have features and nice-to-haves saves days of back-and-forth.',
          'Agree a fixed scope for version one, with a separate list for later.',
        ],
      },
      {
        h: 'How to get an accurate quote',
        p: [
          'A useful quote breaks the work into features with time and cost for each, lists what is not included, and names who owns the code. Be careful with one-line prices: they usually leave out the backend, testing or App Store work.',
          'Share your idea, who it is for and the 3–5 things the first version must do. A good team will turn that into a scope and an itemised estimate, and suggest where to trim.',
        ],
      },
    ],
    faqs: [
      { q: 'How much does a simple iPhone app cost?', a: 'A simple native iPhone MVP with a few core screens, sign-in and a basic backend typically costs between $15,000 and $40,000 when built by a professional team, depending on design and features.' },
      { q: 'Is it cheaper to build for iPhone and Android at the same time?', a: 'Cross-platform tools can share code between iPhone and Android, which can lower the cost of the second platform. Native iPhone apps usually give the best performance and access to new iOS features. Many startups launch on iPhone first, then add Android.' },
      { q: 'What are the ongoing costs of an app?', a: 'Expect the $99 yearly Apple Developer Program fee, hosting and third-party services, and maintenance for new iOS versions and fixes. Many teams budget around 15–20% of the build cost per year.' },
    ],
  },
  {
    slug: 'ios-27-app-compatibility-checklist',
    category: 'Upgrades & maintenance',
    emoji: '🚀',
    title: 'Is your app ready for iOS 27? A practical checklist',
    seoTitle: 'iOS 27 App Compatibility Checklist: Is Your App Ready?',
    description: 'A step-by-step checklist to make sure your iPhone, iPad or Mac app works on iOS 27, meets Apple’s latest SDK requirements and keeps its place on the App Store.',
    readMins: 7,
    intro: 'Every year Apple releases a new iOS version, and every year some apps start to break, look out of place or fall behind App Store requirements. Use this checklist to see where your app stands and what to fix first.',
    cta: { text: 'Want us to check your app for you? Ask for a free iOS 27 compatibility audit.', appType: 'Upgrade my existing app (iOS 27 & Apple silicon)' },
    sections: [
      {
        h: 'Why apps break after a new iOS release',
        list: [
          'APIs your app uses get deprecated, change behaviour or are removed.',
          'Third-party SDKs (payments, analytics, ads, login) stop working until they are updated.',
          'New system design and screen sizes make older layouts look broken or dated.',
          'Apple raises the minimum Xcode and SDK version for App Store uploads, so you cannot ship updates until the app is rebuilt.',
        ],
      },
      {
        h: '1. Build with the latest Xcode and SDK',
        p: ['Open the project in the current version of Xcode and build it against the latest iOS SDK. Fix every error first, then work through the warnings, especially deprecation warnings. Apple regularly raises the minimum SDK for App Store uploads, so check the “Upcoming requirements” news in App Store Connect.'],
      },
      {
        h: '2. Update third-party libraries',
        p: ['List every dependency (Swift Package Manager, CocoaPods or Carthage) and update to versions that support the latest iOS. Pay special attention to payment, login, analytics and advertising SDKs, and replace any library that is no longer maintained.'],
      },
      {
        h: '3. Test on the latest iOS and real devices',
        list: [
          'Run the full app on the newest iOS release and on the oldest version you still support.',
          'Test on small and large iPhones, iPads and, if relevant, Mac with Apple silicon.',
          'Check sign-in, payments, push notifications, deep links and background tasks, which break most often.',
          'Use TestFlight to let real users try the build before release.',
        ],
      },
      {
        h: '4. Refresh the look for the current design',
        p: ['Apple refreshed its design language with the Liquid Glass look introduced in iOS 26. Standard SwiftUI and UIKit controls pick up much of it automatically when you rebuild, but custom navigation bars, tab bars and backgrounds may need work so the app does not look out of place.'],
      },
      {
        h: '5. Privacy and App Store details',
        list: [
          'Make sure your privacy manifest and the App Store privacy “nutrition label” match what the app and its SDKs actually collect.',
          'Check permission prompts (location, camera, tracking) have clear explanations.',
          'Update screenshots and the description if the app looks different.',
        ],
      },
      {
        h: '6. Apple silicon and Mac',
        p: ['If you ship a Mac version, make sure it runs natively on Apple silicon (M-series) rather than through Rosetta translation. Apple is moving the Mac fully to Apple silicon, so native builds matter more each year.'],
      },
      {
        h: 'What to fix first',
        p: ['Start with anything that stops you uploading to the App Store (Xcode and SDK version), then crashes and broken core flows, then outdated SDKs, then design polish. Keep a short list of “must fix now” and “improve next” so the update ships quickly.'],
      },
    ],
    faqs: [
      { q: 'Will Apple remove my app if I do not update it for iOS 27?', a: 'Apple does not remove apps just because a new iOS version is released, but you need to rebuild with a recent Xcode and SDK to publish updates, and apps that crash or stop working on new iOS versions can lose users and ratings. Apple may also remove apps that have not been updated for a long time and no longer function as expected.' },
      { q: 'How long does an iOS update take?', a: 'A well-maintained app can often be updated in days. Apps that have not been touched for years, or that rely on outdated libraries, can take a few weeks. An audit gives you a clear list and estimate first.' },
      { q: 'Do I need to rebuild my app from scratch?', a: 'Usually not. Most apps can be updated step by step: rebuild with the latest Xcode, replace outdated libraries and refresh the screens that need it.' },
    ],
  },
  {
    slug: 'native-swift-vs-flutter-vs-react-native',
    category: 'Technology choices',
    emoji: '⚖️',
    title: 'Native Swift vs Flutter vs React Native: which should you choose?',
    seoTitle: 'Native Swift vs Flutter vs React Native for iOS Apps',
    description: 'An honest comparison of native Swift/SwiftUI, Flutter and React Native for building an iPhone app: performance, cost, new iOS features and when each one makes sense.',
    readMins: 7,
    intro: 'All three can produce good apps, and the “best” choice depends on your product, budget and team. Here is a plain-English comparison to help you decide.',
    cta: { text: 'Not sure which fits your project? Tell us about it and we’ll recommend the right approach.', appType: '' },
    sections: [
      {
        h: 'The quick comparison',
        table: {
          head: ['', 'Native Swift / SwiftUI', 'Flutter', 'React Native'],
          rows: [
            ['Language', 'Swift', 'Dart', 'JavaScript / TypeScript'],
            ['Performance on iPhone', 'Best', 'Very good', 'Good to very good'],
            ['New iOS features on day one', 'Yes', 'Usually later, via plugins', 'Usually later, via libraries'],
            ['Looks and feels like iOS', 'Exactly', 'Close, drawn by Flutter', 'Close, uses native views'],
            ['One codebase for iPhone and Android', 'No (Android is separate)', 'Yes', 'Yes'],
            ['Widgets, Watch, Live Activities, Vision Pro', 'Full support', 'Needs native code', 'Needs native code'],
          ],
        },
      },
      {
        h: 'When native Swift is the right choice',
        list: [
          'Your users are mostly on iPhone (common in the US and UK premium markets).',
          'You need the smoothest performance, animations or heavy media.',
          'You want new Apple features as soon as they launch: widgets, Live Activities, App Intents, Apple Watch or Vision Pro.',
          'Security and long-term maintainability matter more than sharing code with Android.',
        ],
      },
      {
        h: 'When Flutter or React Native makes sense',
        list: [
          'You must launch on iPhone and Android at the same time with a tight budget.',
          'The app is mostly forms, lists and content, without heavy device features.',
          'Your team already knows Dart (Flutter) or JavaScript/React (React Native).',
        ],
      },
      {
        h: 'Cost over the life of the app',
        p: [
          'Cross-platform can lower the cost of the first release on two platforms. But costs can come back later when you need native features, deep iOS integration or performance work, or when a framework update forces large changes.',
          'Native apps cost more if you also need Android, but each app tends to be simpler to maintain and update for new OS releases.',
        ],
      },
      {
        h: 'A practical path many startups take',
        p: ['Launch a native iPhone app first to the audience most likely to pay, learn from real users, then add Android once the product is proven. If two platforms on day one is a must, choose cross-platform and plan for some native code for device features.'],
      },
    ],
    faqs: [
      { q: 'Is Swift better than Flutter for iOS?', a: 'For iPhone-only or iPhone-first apps, native Swift and SwiftUI usually give the best performance, the most native feel and immediate access to new iOS features. Flutter is a good choice when you need iPhone and Android from one codebase.' },
      { q: 'Can I switch from React Native to native Swift later?', a: 'Yes. Many teams rebuild their most important screens natively first, or move fully to native as the product grows. Planning the backend and APIs well makes the switch easier.' },
    ],
  },
  {
    slug: 'how-to-hire-an-ios-developer',
    category: 'Hiring',
    emoji: '🧑‍💻',
    title: 'How to hire an iOS developer: skills, questions and red flags',
    seoTitle: 'How to Hire an iOS Developer: Skills, Questions & Red Flags',
    description: 'A practical guide to hiring an iOS developer or team: the skills to look for, interview questions to ask, red flags, and freelancer vs agency vs dedicated developer.',
    readMins: 8,
    intro: 'A great iOS developer can take your idea to the App Store smoothly; the wrong hire can cost months. This guide shows what to look for and how to compare your options.',
    cta: { text: 'Need iOS developers who can start this week? Tell us about your project.', appType: '' },
    sections: [
      {
        h: 'Your options: freelancer, agency or dedicated developer',
        table: {
          head: ['Option', 'Best for', 'Watch out for'],
          rows: [
            ['Freelancer', 'Small, well-defined tasks', 'Availability, single point of failure, no designer or QA'],
            ['Agency / studio', 'A full product from idea to launch', 'Make sure you own the code and know who does the work'],
            ['Dedicated developer or team', 'Ongoing product work, your own roadmap', 'Clear daily communication and reporting'],
            ['In-house hire', 'Long-term core product team', 'Time to hire, salary and benefits'],
          ],
        },
      },
      {
        h: 'Skills a strong iOS developer should have',
        list: [
          'Swift and SwiftUI, plus UIKit for older or complex screens.',
          'Modern concurrency (async/await), networking and offline data (Core Data or SwiftData).',
          'App architecture that keeps code testable, plus unit and UI tests (XCTest or Swift Testing).',
          'Experience shipping to the App Store: signing, TestFlight, review guidelines and privacy labels.',
          'Performance and memory profiling with Xcode Instruments.',
          'Clear written communication: they will explain trade-offs to you.',
        ],
      },
      {
        h: 'Questions to ask in the interview',
        list: [
          '“Show me an app you shipped. What did you build yourself?”',
          '“How would you structure an app like mine? What would you build first?”',
          '“How do you handle an App Store rejection?”',
          '“How do you test your code before each release?”',
          '“How will you report progress, and how often will I get a build to try?”',
          '“Who owns the code, the Apple developer account and the designs?”',
        ],
      },
      {
        h: 'Red flags',
        list: [
          'No apps on the App Store they can show you.',
          'A price with no breakdown of features, testing and launch.',
          'They want to publish the app under their own Apple developer account.',
          'No regular builds: you only see the app at the end.',
          'No written agreement on code ownership and confidentiality.',
        ],
      },
      {
        h: 'Typical rates',
        p: ['Rates vary widely by country and seniority. In the US, experienced iOS developers often charge well over $100 per hour; offshore and nearshore teams can cost significantly less. Compare total cost for a defined scope rather than hourly rates alone, and weigh communication, time zone overlap and track record.'],
      },
      {
        h: 'Make the first two weeks count',
        p: ['Start with a short paid milestone, such as a clickable prototype or the first core flow in TestFlight. You will learn more about how a developer works in two weeks of real work than in any interview.'],
      },
    ],
    faqs: [
      { q: 'Should I hire a freelancer or an agency for my iOS app?', a: 'A freelancer works well for small, well-defined tasks. For a full product, an agency or a dedicated team usually brings design, development, testing and App Store experience together, with less risk if one person is unavailable.' },
      { q: 'Who should own the Apple developer account?', a: 'You should. Publish the app under your own Apple Developer Program account and give developers access, so you always control the app, its reviews and its revenue.' },
    ],
  },
  {
    slug: 'app-store-review-time-and-rejections',
    category: 'App Store',
    emoji: '✅',
    title: 'How long does App Store review take? (and how to avoid rejection)',
    seoTitle: 'How Long Does App Store Review Take? Avoid Common Rejections',
    description: 'How long Apple’s App Store review usually takes, the most common reasons apps are rejected, and a pre-submission checklist to get approved faster.',
    readMins: 6,
    intro: 'App Store review is the last step before your app goes live, and it is often faster than people expect. Most delays come from a few avoidable mistakes.',
    cta: { text: 'Want a team that handles App Store submission and review for you? Get a free quote.', appType: '' },
    sections: [
      {
        h: 'How long review takes',
        p: [
          'Apple says that on average most submissions are reviewed within 24 hours. In practice, many apps are reviewed in a day or two; first submissions, complex apps and busy periods (such as before the holidays or after a new iOS launch) can take longer.',
          'If you have a genuine emergency, such as a critical bug fix, you can request an expedited review in App Store Connect.',
        ],
      },
      {
        h: 'The most common reasons for rejection',
        list: [
          'Crashes, broken links or placeholder content (Apple’s “app completeness” rule).',
          'Not enough functionality: the app is too simple, or is just a website in an app.',
          'Missing demo login: reviewers cannot sign in to test the app.',
          'Privacy problems: missing privacy policy, unclear permission requests or data collection that does not match the privacy label.',
          'Digital goods sold outside Apple’s in-app purchase where the rules require it.',
          'Third-party login offered without an equivalent privacy-focused option where Apple requires it.',
          'Misleading metadata: screenshots or descriptions that do not match the app.',
        ],
      },
      {
        h: 'Pre-submission checklist',
        list: [
          'Test the release build on real devices through TestFlight.',
          'Add a working demo account and clear review notes in App Store Connect.',
          'Link a privacy policy and fill in the privacy label accurately.',
          'Explain each permission request in plain language.',
          'Make sure every button, link and screen works, with no “coming soon” areas.',
          'Use real screenshots of the current version.',
        ],
      },
      {
        h: 'If your app is rejected',
        p: ['Read the message in App Store Connect carefully: it names the guideline. Fix the issue, or reply through Resolution Center if you think the reviewer misunderstood something. Most rejections are resolved in one round.'],
      },
    ],
    faqs: [
      { q: 'How long does Apple take to approve an app?', a: 'Apple reports that most submissions are reviewed within 24 hours on average. First submissions and complex apps can take a few days, especially during busy periods.' },
      { q: 'Can I speed up App Store review?', a: 'You can request an expedited review in App Store Connect for urgent issues such as a critical bug fix. The best way to avoid delays is a complete, well-tested build with a demo account and clear review notes.' },
    ],
  },
  {
    slug: 'how-long-to-build-an-iphone-app',
    category: 'Costs & planning',
    emoji: '⏱️',
    title: 'How long does it take to build an iPhone app?',
    seoTitle: 'How Long Does It Take to Build an iPhone App? (Timeline)',
    description: 'Realistic timelines for building an iPhone app, phase by phase: discovery, design, development, testing and App Store launch, plus what speeds a project up.',
    readMins: 6,
    intro: 'Most people underestimate the time it takes to build an app, and almost everyone underestimates how much the first version can be simplified. Here is a realistic, phase-by-phase timeline and how to shorten it.',
    cta: { text: 'Tell us your idea and launch date, and we’ll send a realistic plan and quote within 24 hours.', appType: '' },
    sections: [
      {
        h: 'Typical timelines',
        p: ['For a native iPhone app built by an experienced team, these are common ranges from kickoff to App Store launch:'],
        table: {
          head: ['Type of app', 'Typical timeline'],
          rows: [
            ['Simple MVP (a few core screens, sign-in, simple backend)', '6 – 12 weeks'],
            ['Mid-size app (accounts, payments, notifications, admin panel)', '3 – 6 months'],
            ['Complex product (real-time features, marketplaces, AI, compliance)', '6 – 12 months or more'],
          ],
        },
      },
      {
        h: 'The phases of an app project',
        list: [
          'Discovery (1–2 weeks): goals, users, must-have features and a written scope.',
          'Design (2–4 weeks): user flows, wireframes, then the visual design and a clickable prototype.',
          'Development (4–16+ weeks): the app, the backend and integrations, built in short cycles.',
          'Testing (throughout, plus 1–2 weeks at the end): real devices, TestFlight builds, bug fixing.',
          'App Store launch (a few days): store listing, privacy details, review and release.',
        ],
      },
      {
        h: 'What makes projects take longer',
        list: [
          'Changing the scope in the middle of development.',
          'Slow feedback or decisions on designs and test builds.',
          'Integrations with old or poorly documented systems.',
          'Missing content: texts, images, product data or legal pages.',
          'Features that need approval from third parties, such as banks or payment providers.',
        ],
      },
      {
        h: 'How to launch faster',
        list: [
          'Cut version one down to the one journey that proves your idea.',
          'Use native SwiftUI and proven services (payments, sign-in, hosting) instead of building from scratch.',
          'Review a TestFlight build every week so problems are caught early.',
          'Prepare App Store texts, screenshots and the privacy policy while development is still running.',
          'Keep a single decision-maker on your side.',
        ],
      },
    ],
    faqs: [
      { q: 'Can an iPhone app be built in a month?', a: 'A very small app or prototype can be built in about a month. Most production-ready apps with a backend, payments and testing take two to six months.' },
      { q: 'How long does App Store approval take?', a: 'Apple reports that most submissions are reviewed within 24 hours on average; first submissions and complex apps can take a few days.' },
    ],
  },
  {
    slug: 'how-to-publish-an-app-on-the-app-store',
    category: 'App Store',
    emoji: '📲',
    title: 'How to publish an app on the App Store: step by step',
    seoTitle: 'How to Publish an App on the App Store (Step-by-Step Guide)',
    description: 'Every step to publish an iPhone app on Apple’s App Store: developer account, App Store Connect, signing, TestFlight, screenshots, privacy details and review.',
    readMins: 7,
    intro: 'Publishing on the App Store is not hard once you know the steps, but each one has details that can delay your launch. Here is the full process from developer account to “Ready for Sale”.',
    cta: { text: 'Want a team that handles signing, TestFlight and App Store submission for you? Get a free quote.', appType: '' },
    sections: [
      {
        h: '1. Join the Apple Developer Program',
        p: ['Enrol at developer.apple.com. Membership costs $99 per year. You can enrol as an individual, or as an organization so the App Store shows your company name; organizations need a D-U-N-S number, which can take some days to get, so start early.'],
      },
      {
        h: '2. Create the app in App Store Connect',
        list: [
          'Register a bundle ID (your app’s unique identifier).',
          'Create a new app record with its name, primary language and SKU.',
          'Add your team members with the right roles, so developers never need your password.',
        ],
      },
      {
        h: '3. Sign and upload the build',
        p: ['In Xcode, set the team and let Xcode manage signing automatically. Archive the release build and upload it to App Store Connect, or use Xcode Cloud or another CI service to build and upload automatically.'],
      },
      {
        h: '4. Test with TestFlight',
        p: ['TestFlight lets you share the build before launch: up to 100 internal testers from your team, and up to 10,000 external testers by email or public link. External testing needs a short beta review by Apple first.'],
      },
      {
        h: '5. Prepare the App Store listing',
        list: [
          'App name, subtitle, description and keywords.',
          'Screenshots for the required iPhone (and iPad, if supported) display sizes, plus an optional preview video.',
          'App icon, category, age rating questionnaire and support URL.',
          'A privacy policy URL and the App Privacy details (the “nutrition label”) that match what the app collects.',
        ],
      },
      {
        h: '6. Submit for review',
        p: ['Select the build, answer the export compliance and content questions, add a demo account and notes for the reviewer, and submit. Choose whether to release automatically after approval or manually on a date you pick.'],
      },
      {
        h: '7. After launch',
        list: [
          'Watch crash reports and reviews in App Store Connect and Xcode Organizer.',
          'Reply to reviews; it improves ratings over time.',
          'Plan regular updates, including one for each new iOS release.',
        ],
      },
    ],
    faqs: [
      { q: 'How much does it cost to publish an app on the App Store?', a: 'The Apple Developer Program costs $99 per year. There is no extra fee per app. Apple takes a commission on paid apps and in-app purchases of digital goods.' },
      { q: 'Should the app be published under my account or the developer’s?', a: 'Under your own account. That way you own the app, its reviews and its revenue, and you can change developers at any time.' },
    ],
  },
  {
    slug: 'how-to-build-an-mvp-app',
    category: 'Costs & planning',
    emoji: '🧪',
    title: 'How to build an MVP app: a founder’s guide',
    seoTitle: 'How to Build an MVP App: A Practical Guide for Founders',
    description: 'What an MVP app is, how to choose its features, what it costs and how long it takes, and how to use it to learn from real users before building more.',
    readMins: 7,
    intro: 'A minimum viable product (MVP) is the smallest version of your app that real users can use and that proves your idea is worth building further. Done well, it saves months and a large share of your budget.',
    cta: { text: 'Share your idea and we’ll help you shape a lean MVP scope, with a free quote.', appType: '' },
    sections: [
      {
        h: 'What an MVP is, and is not',
        p: ['An MVP is not a half-finished app or a demo. It is a complete, polished product that does one job very well for one type of user. Everything that does not help prove the main idea waits for version two.'],
      },
      {
        h: 'How to choose the features',
        list: [
          'Write one sentence: “[User] can [do the main thing] so that [result].”',
          'List every feature you can think of, then mark each one must-have, should-have or later.',
          'Keep only the must-haves needed for the main journey, from sign-up to the result.',
          'Replace custom features with simple tools where you can, such as email instead of in-app messaging at first.',
        ],
      },
      {
        h: 'Typical cost and timeline',
        p: ['A native iPhone MVP with sign-in, a few core screens and a simple backend typically takes 6–12 weeks and costs roughly $15,000–$40,000 with a professional team. Payments, real-time features or AI add time and cost.'],
      },
      {
        h: 'Measure what matters',
        list: [
          'Activation: how many new users complete the main journey.',
          'Retention: how many come back after a day, a week and a month.',
          'Feedback: short in-app questions and conversations with your first users.',
          'Revenue signals: pre-orders, subscriptions or requests to pay.',
        ],
      },
      {
        h: 'After the MVP',
        p: ['Use what you learned to decide the next features, or to change direction. Because the MVP is built properly, you keep the code and grow it; you do not start again.'],
      },
    ],
    faqs: [
      { q: 'Should my MVP be iPhone only?', a: 'Often yes. Launching on iPhone first lets you reach the users most likely to pay, with one codebase to maintain. Android can follow once the idea is proven.' },
      { q: 'Can I raise investment with an MVP?', a: 'Many founders do. A live app with real users and early numbers is far more convincing to investors than slides alone.' },
    ],
  },
  {
    slug: 'add-ai-chatbot-to-your-iphone-app',
    category: 'AI',
    emoji: '🤖',
    title: 'How to add an AI chatbot to your iPhone app',
    seoTitle: 'How to Add an AI Chatbot to Your iPhone App (2027 Guide)',
    description: 'Ways to add an AI chatbot or assistant to an iOS app: cloud LLMs, on-device models, keeping data private, avoiding mistakes, and what it costs to run.',
    readMins: 7,
    intro: 'AI assistants can answer customer questions, guide users and handle support around the clock. Adding one to an iPhone app is very doable today, as long as you plan for privacy, accuracy and running costs.',
    cta: { text: 'Want an AI assistant in your app? Tell us what it should do and get a free quote.', appType: 'AI Chatbots & Assistants' },
    sections: [
      {
        h: 'What an in-app AI assistant can do',
        list: [
          'Answer questions about your products, orders or services in plain language.',
          'Help users find items, book appointments or fill in forms.',
          'Summarise documents, translate messages or draft replies.',
          'Hand the conversation to a human on your team when needed.',
        ],
      },
      {
        h: 'Cloud models vs on-device models',
        table: {
          head: ['', 'Cloud AI models', 'On-device models'],
          rows: [
            ['Examples', 'Large models from AI providers, called through an API', 'Apple’s on-device Foundation Models framework on supported devices, or Core ML models'],
            ['Strengths', 'Most capable, broad knowledge, long conversations', 'Private, works offline, no per-message cost'],
            ['Trade-offs', 'Usage costs, needs internet, careful data handling', 'Smaller models, limited to newer devices'],
          ],
        },
      },
      {
        h: 'Keep it safe and private',
        list: [
          'Never put AI provider keys inside the app: route requests through your own secure server.',
          'Send only the data the assistant needs, and explain it in your privacy policy and App Store privacy details.',
          'Ground answers in your own content (product catalogue, help articles) so the assistant does not make things up.',
          'Add limits and moderation so it stays on topic and cannot be misused.',
        ],
      },
      {
        h: 'What it costs',
        p: ['Building a focused in-app assistant typically takes a few weeks on top of an existing app. Running costs depend on usage: cloud models charge per amount of text processed, which is usually small per conversation but grows with active users, so set budgets and caching from day one.'],
      },
      {
        h: 'Getting started',
        p: ['Pick one job for the assistant, such as answering order questions, and measure how often it solves the problem without a human. Expand to more tasks once it works well.'],
      },
    ],
    faqs: [
      { q: 'Can an AI chatbot work inside an iPhone app without internet?', a: 'Yes, with on-device models on supported devices, though they are smaller than cloud models. Many apps combine both: on-device for quick, private tasks and cloud models for harder questions.' },
      { q: 'Will an AI chatbot replace my support team?', a: 'It can handle many routine questions, but the best results come from letting the assistant pass complex or sensitive conversations to a human.' },
    ],
  },
  {
    slug: 'ecommerce-app-features-checklist',
    category: 'App types',
    emoji: '🛍️',
    title: 'E-commerce app features checklist: what your shopping app needs',
    seoTitle: 'E-commerce App Features Checklist for iPhone Shopping Apps',
    description: 'The must-have and nice-to-have features for an iPhone shopping app: catalogue, search, cart, Apple Pay checkout, order tracking, notifications and more.',
    readMins: 6,
    intro: 'A shopping app should make buying faster and more pleasant than your website. This checklist covers what to include in version one and what can come later.',
    cta: { text: 'Planning a shopping app? Get a free feature plan and quote within 24 hours.', appType: 'E-commerce & Shopping' },
    sections: [
      {
        h: 'Must-have features for version one',
        list: [
          'Product catalogue with categories, filters and fast search.',
          'Product pages with photos, variants (size, colour), price and stock.',
          'Cart and a short checkout with Apple Pay plus card payments.',
          'Accounts with saved addresses and order history, plus guest checkout.',
          'Order confirmation and tracking with push notifications.',
          'Connection to your store backend (Shopify, WooCommerce or a custom system) so stock and orders stay in sync.',
        ],
      },
      {
        h: 'Features that lift sales',
        list: [
          'Wish lists and “back in stock” alerts.',
          'Personalised recommendations and recently viewed items.',
          'Promotions, discount codes and loyalty points.',
          'Live Activities for delivery status on the Lock Screen.',
          'Reviews and ratings on product pages.',
        ],
      },
      {
        h: 'Payments and Apple’s rules',
        p: ['For physical goods and real-world services, apps use payment methods such as Apple Pay or card processors (for example Stripe), not Apple’s in-app purchase. Digital goods and subscriptions used inside the app generally must use in-app purchase. Getting this right avoids App Store rejection.'],
      },
      {
        h: 'Behind the scenes',
        list: [
          'An admin panel or store dashboard to manage products, orders and refunds.',
          'Analytics to see where shoppers drop off.',
          'Security: no card data stored on your servers; use your payment provider’s secure tools.',
        ],
      },
    ],
    faqs: [
      { q: 'Do I need a shopping app if I already have a website?', a: 'Not always, but apps tend to suit repeat customers: faster checkout with Apple Pay, saved details and push notifications for offers and deliveries usually bring people back more often.' },
      { q: 'Can my app use my existing Shopify store?', a: 'Yes. A native iPhone app can connect to Shopify or similar platforms, so products, stock and orders stay in one place.' },
    ],
  },
  {
    slug: 'app-maintenance-cost',
    category: 'Upgrades & maintenance',
    emoji: '🛠️',
    title: 'How much does app maintenance cost?',
    seoTitle: 'How Much Does App Maintenance Cost? (iOS Guide)',
    description: 'What app maintenance includes, typical yearly costs, what happens if you skip it, and how to keep an iPhone app healthy, secure and up to date.',
    readMins: 5,
    intro: 'Launching an app is the start, not the finish. Every year Apple releases a new iOS version, libraries change and users expect improvements. Here is what maintenance involves and how to budget for it.',
    cta: { text: 'Need someone to look after your app? Ask about a maintenance plan and free audit.', appType: 'Upgrade my existing app (iOS 27 & Apple silicon)' },
    sections: [
      {
        h: 'What maintenance includes',
        list: [
          'Updates for each new iOS version and new iPhone screen sizes.',
          'Rebuilding with the latest Xcode and SDK so you can keep publishing updates.',
          'Updating third-party libraries and fixing security issues.',
          'Bug fixes from crash reports and user reviews.',
          'Server, database and API upkeep, backups and monitoring.',
          'Small improvements based on feedback.',
        ],
      },
      {
        h: 'Typical yearly cost',
        p: ['A common rule of thumb is to budget roughly 15–20% of the original build cost per year, plus hosting and third-party services. A small app may need only a few days of work per quarter; a large product often has ongoing developer time every month.'],
      },
      {
        h: 'What happens if you skip it',
        list: [
          'Crashes or broken screens after an iOS update, leading to bad reviews.',
          'You cannot ship urgent fixes because the project no longer builds with the required Xcode version.',
          'Security risks from outdated libraries.',
          'A much larger, more expensive update later.',
        ],
      },
      {
        h: 'Keep costs predictable',
        list: [
          'Agree a monthly or quarterly maintenance plan with a fixed number of hours.',
          'Test against Apple’s beta releases each summer, before the new iOS ships in the autumn.',
          'Keep dependencies few and well maintained.',
        ],
      },
    ],
    faqs: [
      { q: 'Is app maintenance really necessary?', a: 'Yes. Without regular updates, apps gradually break on new iOS versions, fall behind App Store requirements and become less secure.' },
      { q: 'How often should an app be updated?', a: 'At least once a year for each major iOS release, and ideally every few weeks or months with fixes and improvements.' },
    ],
  },
];

export const guidePath = (g) => `/guides/${g.slug}`;
