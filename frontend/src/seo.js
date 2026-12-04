// SEO content and metadata for every indexable page.
// Target keywords (priority order): apple app developer, apple developers, apple application developer,
// apple devs, apple's xcode, ios developers.
import { brand, faqs as generalFaqs } from './data.js';
import { guides, guidePath, GUIDES_UPDATED } from './guides.js';

export const SITE_URL = 'https://appleiosapps.com';

const disclaimer = `${brand.name} is an independent app development company. It is not Apple Inc. and is not affiliated with or endorsed by Apple Inc.`;

export const pages = {
  '/': {
    path: '/',
    nav: 'Apple App Developer',
    title: 'Apple App Developer & iOS Developers for Hire | Apple iOS Apps',
    description: 'Hire an expert Apple app developer. Our iOS developers build iPhone, iPad and Mac apps in Swift with Apple’s Xcode: e-commerce, social, AI chatbots. Free quote in 24h.',
    badge: 'Apple app developer · iOS developers ready this week',
    h1: ['Apple app developers', 'for your iPhone idea.'],
    intro: 'We are an Apple app developer studio that designs and builds native apps for iPhone, iPad, Apple Watch, Mac and Vision Pro. Hire dedicated iOS developers who build e-commerce, social, chat and AI chatbot apps for your product alone.',
    content: {
      eyebrow: 'Apple app development',
      title: 'An Apple app developer team that ships, not just codes.',
      blocks: [
        {
          h: 'What our Apple app developers do',
          p: 'Every project is led by a senior Apple app developer who owns the result: product strategy, native UX, clean Swift code and a smooth App Store launch. Our Apple developers work in Apple’s Xcode with Swift, SwiftUI and UIKit. They follow Apple’s Human Interface Guidelines, so your app looks and feels native on every device.',
        },
        {
          h: 'Apple application developer for every platform',
          p: 'Need more than an iPhone app? As a full Apple application developer we build for iPhone and iPad (iOS, iPadOS), Apple Watch (watchOS), Mac (macOS), Apple TV (tvOS) and Apple Vision Pro (visionOS), with one shared codebase where it makes sense.',
        },
        {
          h: 'iOS developers dedicated to your product',
          p: 'Hire one dedicated iOS developer or a complete team of Apple devs (product manager, designer, iOS engineers and QA). They join your Slack, Jira and GitHub, report daily and ship a TestFlight build every week.',
        },
      ],
      bullets: [
        'Native Swift and SwiftUI apps built in Apple’s Xcode',
        'Senior Apple developers with years of App Store releases',
        'E-commerce, social, chat, AI chatbot, fintech and health apps',
        'App Store submission, review support and long-term maintenance',
        'You own 100% of the code, design and accounts',
      ],
    },
    faqs: [
      { q: 'What does an Apple app developer do?', a: 'An Apple app developer designs, codes, tests and publishes apps for Apple devices: iPhone, iPad, Mac, Apple Watch, Apple TV and Vision Pro. Our team covers the full journey, from idea and UX design to Swift development in Xcode, App Store submission and updates after launch.' },
      { q: 'How do I hire an Apple app developer?', a: 'Tell us about your app using the form or live chat. Within one business day we send a tailored plan and quote, and you can interview the iOS developers who would work on your project before you start.' },
    ],
  },

  '/hire-apple-developers': {
    path: '/hire-apple-developers',
    nav: 'Hire Apple Developers',
    title: 'Hire Apple Developers & Apple Devs for iOS Apps | Apple iOS Apps',
    description: 'Hire experienced Apple developers and Apple devs for iPhone, iPad and Mac apps. Dedicated Swift engineers or full teams, onboarded in days. Free quote within 24 hours.',
    badge: 'Hire Apple developers · Start in days',
    h1: ['Hire Apple developers', 'who ship great apps.'],
    display: ['Hire', 'iOS developers', 'who ship.'],
    intro: 'Add senior Apple developers to your team in days, not months. Our Apple devs build native iPhone, iPad, Mac and Apple Watch apps in Swift and SwiftUI and work only on your product.',
    content: {
      eyebrow: 'Apple developers for hire',
      title: 'Experienced Apple devs, ready when you are.',
      blocks: [
        {
          h: 'Why hire Apple developers from us',
          p: 'Finding great Apple developers is slow and expensive. We give you pre-vetted Swift engineers who have already shipped apps to the App Store: e-commerce, social networks, chat apps and AI products. Each one is matched to your stack, time zone and goals.',
        },
        {
          h: 'Flexible ways to hire Apple devs',
          p: 'Hire a single dedicated Apple developer to extend your team, a complete squad of Apple devs with a project manager, designer and QA, or a fixed-scope team to build your MVP. You can scale up or down month by month.',
        },
        {
          h: 'Skills our Apple developers bring',
          p: 'Swift, SwiftUI, UIKit, Combine and Swift Concurrency; Core Data and SwiftData; CloudKit; StoreKit 2 subscriptions; Apple Pay; push notifications; Sign in with Apple; HealthKit; ARKit and RealityKit; Core ML and AI integrations. All built and tested in Apple’s Xcode.',
        },
      ],
      bullets: [
        'Pre-vetted, senior Apple developers only',
        'Interview your Apple devs before they start',
        'Onboarding within days, with daily updates and weekly TestFlight builds',
        'Monthly engagement you can scale anytime',
        'NDA and full IP ownership from day one',
      ],
    },
    faqs: [
      { q: 'How fast can I hire Apple developers?', a: 'Most clients have their Apple developers onboarded within a few days of agreeing the scope. Larger teams of Apple devs usually start within one to two weeks.' },
      { q: 'Can I interview the Apple devs first?', a: 'Yes. We share profiles and you can interview each Apple developer before they join your project, so you are confident in the fit.' },
      { q: 'Are your Apple developers employees of Apple?', a: `No. ${disclaimer} “Apple developers” here means engineers who specialise in building apps for Apple platforms.` },
    ],
  },

  '/apple-application-developer': {
    path: '/apple-application-developer',
    nav: 'Apple Application Developer',
    title: 'Apple Application Developer for iPhone, iPad & Mac | Apple iOS Apps',
    description: 'Custom Apple application developer for iPhone, iPad, Mac, Apple Watch and Vision Pro apps. Native Swift apps with AI, payments and chat. Get a free quote in 24 hours.',
    badge: 'Apple application developer · Every Apple platform',
    h1: ['Apple application developer', 'for every Apple device.'],
    intro: 'From a first iPhone MVP to a full product across iPad, Mac and Apple Watch, we are the Apple application developer that takes your idea all the way to the App Store.',
    content: {
      eyebrow: 'Apple application development',
      title: 'One Apple application developer for the whole Apple ecosystem.',
      blocks: [
        {
          h: 'Apple applications built natively',
          p: 'We build native Apple applications in Swift and SwiftUI, so your app is fast, secure and feels right at home on every device. Native code gets the best performance, battery life and access to new Apple features on launch day.',
        },
        {
          h: 'iPhone, iPad, Mac, Watch, TV and Vision Pro',
          p: 'As your Apple application developer we plan your product for every screen it needs: iPhone and iPad apps, Mac apps (native or Mac Catalyst), Apple Watch companions and complications, Apple TV apps and spatial experiences for Apple Vision Pro.',
        },
        {
          h: 'Business features that grow revenue',
          p: 'E-commerce catalogs and Apple Pay checkout, subscriptions with StoreKit 2, real-time chat, social feeds, AI chatbots and assistants, bookings, maps, HealthKit and HomeKit integrations, all connected to a secure backend we can build or integrate for you.',
        },
      ],
      bullets: [
        'Native Swift and SwiftUI for top performance',
        'Universal apps for iPhone, iPad and Mac',
        'Apple Watch, Apple TV and visionOS experiences',
        'Backend, admin panel and API development included',
        'App Store optimisation and launch support',
      ],
    },
    faqs: [
      { q: 'What is an Apple application developer?', a: 'An Apple application developer builds software for Apple platforms: iOS, iPadOS, macOS, watchOS, tvOS and visionOS. We handle design, development in Xcode, testing, App Store submission and updates after launch.' },
      { q: 'Can one app run on iPhone, iPad and Mac?', a: 'Yes. With SwiftUI we can share most of the code between iPhone, iPad and Mac while still giving each device a layout that feels native.' },
    ],
  },

  '/ios-developers': {
    path: '/ios-developers',
    nav: 'iOS Developers',
    title: 'iOS Developers for Hire: Dedicated Swift Engineers | Apple iOS Apps',
    description: 'Hire dedicated iOS developers for your iPhone and iPad app. Senior Swift and SwiftUI engineers, full teams or fixed-price MVPs. Weekly TestFlight builds. Free quote in 24h.',
    badge: 'Dedicated iOS developers · Weekly TestFlight builds',
    h1: ['iOS developers', 'dedicated to your app.'],
    display: ['Hire', 'iOS developers', 'for your app.'],
    intro: 'Hire senior iOS developers who build, test and launch iPhone and iPad apps in Swift and SwiftUI. Work with one dedicated iOS developer or a complete team that runs your product end to end.',
    content: {
      eyebrow: 'iOS developers for hire',
      title: 'Senior iOS developers. Transparent, weekly progress.',
      blocks: [
        {
          h: 'Dedicated iOS developers, not freelancers',
          p: 'Our iOS developers are full-time engineers who work only on your app. They join your workflow, attend your stand-ups and ship a new TestFlight build every week, so you always see real progress.',
        },
        {
          h: 'What our iOS developers build',
          p: 'Shopping and marketplace apps, social networks, chat and messaging, AI chatbots and assistants, fintech and payments, health and fitness, on-demand delivery, education, streaming, smart home and AR apps, plus widgets, App Clips and Live Activities.',
        },
        {
          h: 'Modern iOS development stack',
          p: 'Swift 6, SwiftUI and UIKit, Swift Concurrency, SwiftData and Core Data, CloudKit, StoreKit 2, push notifications, Core ML, ARKit, automated tests with XCTest and Swift Testing, and CI/CD with Xcode Cloud or GitHub Actions.',
        },
      ],
      bullets: [
        'Hire one iOS developer or a full team',
        'Senior engineers with App Store track records',
        'Code reviews, automated tests and CI/CD',
        'Weekly TestFlight builds and daily updates',
        'Ongoing maintenance for new iOS releases',
      ],
    },
    faqs: [
      { q: 'How much does it cost to hire iOS developers?', a: 'It depends on seniority, team size and how long you need them. Share your requirements and we will send a tailored monthly or fixed-price quote within one business day.' },
      { q: 'Do your iOS developers write tests?', a: 'Yes. Our iOS developers write unit and UI tests with XCTest and Swift Testing, review each other’s code and use CI to catch problems before every TestFlight build.' },
    ],
  },

  '/xcode-app-development': {
    path: '/xcode-app-development',
    nav: 'Xcode App Development',
    title: 'Apple’s Xcode App Development: Swift & SwiftUI Experts | Apple iOS Apps',
    description: 'Expert app development with Apple’s Xcode, Swift and SwiftUI. We build, test, profile and ship iPhone, iPad and Mac apps with Xcode Cloud and TestFlight. Free quote in 24h.',
    badge: 'Built in Apple’s Xcode · Swift & SwiftUI',
    h1: ['Apple’s Xcode experts', 'building your next app.'],
    intro: 'Our developers live in Apple’s Xcode every day. We use Xcode, Swift and SwiftUI to design, build, test, profile and ship high-quality apps for iPhone, iPad, Mac, Apple Watch and Vision Pro.',
    content: {
      eyebrow: 'Apple’s Xcode development',
      title: 'Everything Apple’s Xcode can do, used to build your app.',
      blocks: [
        {
          h: 'Why Apple’s Xcode matters for your app',
          p: 'Xcode is Apple’s official development environment for every Apple platform. Building natively in Xcode with Swift gives your app the best performance, the newest Apple features and a smooth App Store review.',
        },
        {
          h: 'Our Xcode workflow',
          p: 'SwiftUI previews for fast design iteration, Swift Package Manager for clean dependencies, Instruments for performance and memory profiling, the Xcode debugger and accessibility inspector for quality, plus XCTest and Swift Testing for automated tests.',
        },
        {
          h: 'From Xcode to the App Store',
          p: 'We automate builds with Xcode Cloud or GitHub Actions, deliver weekly TestFlight builds for your feedback, and manage signing, App Store Connect, privacy labels, screenshots and submission for you.',
        },
      ],
      bullets: [
        'Native Swift and SwiftUI development in Xcode',
        'Performance profiling with Instruments',
        'Automated testing with XCTest and Swift Testing',
        'Xcode Cloud CI/CD and TestFlight distribution',
        'Upgrades for the latest Xcode and iOS releases',
      ],
    },
    faqs: [
      { q: 'What is Apple’s Xcode?', a: 'Xcode is Apple’s integrated development environment (IDE) for building apps for iPhone, iPad, Mac, Apple Watch, Apple TV and Vision Pro. It includes the Swift compiler, SwiftUI previews, simulators, debugging and profiling tools, and App Store upload.' },
      { q: 'Can you update my old app to the latest Xcode and iOS?', a: 'Yes. We migrate older Objective-C or UIKit apps to modern Swift and SwiftUI, fix deprecations for the latest Xcode and iOS SDK, and get your app ready for new App Store requirements.' },
    ],
  },
};

// Added to `pages` below (kept separate so its keywords stay easy to find).
pages['/ios-27-app-upgrade'] = {
  path: '/ios-27-app-upgrade',
  nav: 'iOS 27 App Upgrade',
  title: 'Upgrade Your App to iOS 27 & Apple Silicon | Apple iOS Apps',
  description: 'Update your iPhone, iPad or Mac app for iOS 27, the latest Xcode SDK and Apple silicon (A & M-series chips). Free compatibility audit.',
  badge: 'iOS 27 app upgrades · Free compatibility audit',
  h1: ['Upgrade your app', 'for iOS 27 & Apple silicon.'],
  display: ['Get your app ready for', 'iOS 27.', ''],
  intro: 'Keep your app on the App Store and running at its best. We update existing iPhone, iPad and Mac apps to the latest Xcode and iOS 27 SDK, replace outdated code and optimise them for today’s A-series and M-series Apple silicon chips.',
  content: {
    eyebrow: 'iOS app modernisation',
    title: 'Why apps need updating for every new iOS.',
    blocks: [
      {
        h: 'Apple’s SDK requirements keep rising',
        p: 'Apple regularly raises the minimum Xcode and SDK version that App Store uploads must be built with. Since April 2026 that minimum has been the iOS 26 SDK. If your app is built on an old toolchain, even a small bug fix can be blocked until the project is updated.',
      },
      {
        h: 'Old code breaks on new iOS',
        p: 'Deprecated APIs, abandoned third-party libraries and old layouts cause crashes, broken screens and missing features on new iOS releases. We find and fix these issues before your users and App Store reviews do.',
      },
      {
        h: 'Built for modern Apple silicon',
        p: 'iPhones and iPads run on A-series and M-series chips, and macOS 27 runs only on Apple silicon Macs. We compile, test and profile your app on current hardware so it launches faster, scrolls smoothly, saves battery and can use the Neural Engine for on-device AI.',
      },
    ],
    bullets: [
      'Free compatibility audit with a clear, itemised report',
      'Latest Xcode, iOS 27 SDK, Swift 6 and SwiftUI where it pays off',
      'Objective-C and UIKit apps modernised step by step',
      'Optimised for A-series and M-series Apple silicon',
      'Testing, App Store resubmission and ongoing iOS updates',
    ],
  },
  faqs: [
    { q: 'Can you upgrade my existing app to iOS 27?', a: 'Yes. We start with a free compatibility audit, then update your app to the latest Xcode and iOS 27 SDK, optimise it for current Apple silicon (A-series and M-series chips) and re-release it on the App Store. It works for apps we didn’t build, including older Objective-C and UIKit projects.' },
    { q: 'Will Apple remove my app if I don’t update it?', a: 'Apple doesn’t remove apps just because a new iOS version comes out. But you can’t upload updates unless the app is built with a recent Xcode and SDK, and apps that stop working well on current devices risk poor reviews and lower rankings. Apple has also said it may remove apps that haven’t been updated in a long time and are rarely downloaded, and apps that no longer work can be removed in review. Updating regularly avoids all of that.' },
    { q: 'Do you upgrade apps built by other developers?', a: 'Yes. We regularly take over apps built by other studios or freelancers, including older Objective-C and UIKit projects. The free audit tells you exactly what needs to change before you commit.' },
    { q: 'How long does an iOS 27 upgrade take?', a: 'Small apps can often be updated in one to two weeks; larger apps with many dependencies take longer. After the audit we send a fixed quote and timeline, usually within one business day.' },
    { q: 'What does “Apple silicon ready” mean?', a: 'It means your app is built natively for the Apple-designed chips in current devices: A-series chips in iPhone and iPad, and M-series chips in iPad and Mac. Native builds run faster, use less power and can use the Neural Engine for on-device machine learning.' },
  ],
};

export const landingPaths = Object.keys(pages).filter((p) => p !== '/');

// ---------- Guides (articles) ----------
export const guidesIndexPage = {
  path: '/guides',
  kind: 'guides',
  nav: 'Guides',
  title: 'iOS App Development Guides: Cost, Hiring & iOS 27',
  description: 'Free guides for anyone planning an iPhone app: what it costs, Swift vs Flutter, hiring iOS developers, iOS 27 upgrades and App Store review.',
};

export const guidePages = Object.fromEntries(guides.map((g) => [guidePath(g), {
  path: guidePath(g),
  kind: 'guide',
  guide: g,
  nav: g.title,
  title: g.seoTitle,
  description: g.description,
  ogType: 'article',
}]));

/** Every prerendered, indexable page: service pages, the guides index and each guide. */
export const allPages = { ...pages, [guidesIndexPage.path]: guidesIndexPage, ...guidePages };

export const notFoundPage = {
  path: '/404',
  title: 'Page not found | Apple iOS Apps',
  description: 'This page does not exist. Explore our Apple app developer and iOS developer services.',
  noindex: true,
};

/** All FAQs shown on a page: page-specific questions first, then the general ones. */
export const faqsFor = (page) => [...(page.faqs || []), ...generalFaqs];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function guideGraph(page, url, org) {
  const crumbs = [{ name: 'Home', item: `${SITE_URL}/` }, { name: 'Guides', item: `${SITE_URL}/guides` }];
  if (page.kind === 'guide') crumbs.push({ name: page.guide.title, item: url });
  const graph = [
    org,
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: `${SITE_URL}/`, name: brand.name, publisher: { '@id': `${SITE_URL}/#organization` } },
    {
      '@type': page.kind === 'guide' ? 'WebPage' : 'CollectionPage', '@id': `${url}#webpage`, url, name: page.title, description: page.description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
    },
    { '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })) },
  ];
  if (page.kind === 'guide') {
    const g = page.guide;
    graph.push(
      {
        '@type': 'Article', '@id': `${url}#article`, headline: g.title, description: g.description,
        datePublished: GUIDES_UPDATED, dateModified: GUIDES_UPDATED, inLanguage: 'en',
        author: { '@id': `${SITE_URL}/#organization` }, publisher: { '@id': `${SITE_URL}/#organization` },
        mainEntityOfPage: { '@id': `${url}#webpage` }, image: `${SITE_URL}/og-image.png`, articleSection: g.category,
      },
      { '@type': 'FAQPage', mainEntity: g.faqs.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    );
  } else {
    graph.push({
      '@type': 'ItemList',
      itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}${guidePath(g)}`, name: g.title })),
    });
  }
  return graph;
}

function structuredData(page) {
  const url = SITE_URL + (page.path === '/' ? '/' : page.path);
  const org = {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: brand.name,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/icon-512.png`,
    email: brand.email,
    description: `Apple app developer and iOS development company serving clients in the United States, the United Kingdom and worldwide. ${disclaimer}`,
    areaServed: ['US', 'GB'],
  };
  if (page.kind) return JSON.stringify({ '@context': 'https://schema.org', '@graph': guideGraph(page, url, org) }).replace(/</g, '\\u003c');
  const graph = [
    org,
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: `${SITE_URL}/`, name: brand.name, publisher: { '@id': `${SITE_URL}/#organization` } },
    {
      '@type': 'WebPage', '@id': `${url}#webpage`, url, name: page.title, description: page.description,
      isPartOf: { '@id': `${SITE_URL}/#website` }, about: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'Service',
      name: page.nav,
      serviceType: 'iOS and Apple app development',
      provider: { '@id': `${SITE_URL}/#organization` },
      areaServed: [{ '@type': 'Country', name: 'United States' }, { '@type': 'Country', name: 'United Kingdom' }, 'Worldwide'],
      url,
      description: page.description,
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqsFor(page).map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ];
  if (page.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: page.nav, item: url },
      ],
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

/** <head> tags for a page, injected into the prerendered HTML at build time. */
export function headTags(page) {
  const url = SITE_URL + (page.path === '/' ? '/' : page.path);
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
  ];
  if (page.noindex) {
    tags.push('<meta name="robots" content="noindex, follow" />');
    return tags.join('\n    ');
  }
  tags.push(
    '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />',
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${page.ogType || 'website'}" />`,
    `<meta property="og:site_name" content="${esc(brand.name)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${SITE_URL}/og-image.png" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:locale" content="en_US" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${SITE_URL}/og-image.png" />`,
    `<script type="application/ld+json">${structuredData(page)}</script>`,
  );
  return tags.join('\n    ');
}
