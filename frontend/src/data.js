import {
  ShoppingBag, Users, MessagesSquare, Bot, Sparkles, Wallet, HeartPulse, Truck, GraduationCap,
  Plane, Building2, Clapperboard, Gamepad2, House, Glasses, Briefcase, LayoutGrid, Watch,
  Smartphone, Tablet, Laptop, Tv, Cpu, Mic, ScanEye, Languages, ShieldCheck, Zap,
  Search, PenTool, Code2, TestTube2, Rocket, LifeBuoy, UserCheck, UsersRound, Target,
  RefreshCw, Gauge, Hammer,
} from 'lucide-react';

// Change the studio's name and contact details here.
export const brand = {
  name: 'Apple iOS Apps',
  short: 'Apple iOS Apps',
  email: 'hello@appleiosapps.com',
  // Leave empty until there is a real number: a fake one hurts trust with ad visitors.
  phone: '',
  city: 'Serving clients in the US, UK & worldwide',
};

export const platforms = [
  { icon: Smartphone, name: 'iPhone', tech: 'iOS' },
  { icon: Tablet, name: 'iPad', tech: 'iPadOS' },
  { icon: Watch, name: 'Watch', tech: 'watchOS' },
  { icon: Laptop, name: 'Mac', tech: 'macOS' },
  { icon: Tv, name: 'TV', tech: 'tvOS' },
  { icon: Glasses, name: 'Vision Pro', tech: 'visionOS' },
];

export const appTypes = [
  { icon: ShoppingBag, title: 'E-commerce & Shopping', color: '#ff9f0a',
    text: 'Catalogs, carts, Apple Pay, subscriptions with StoreKit 2, order tracking and loyalty programs.',
    tags: ['Apple Pay', 'StoreKit 2', 'Shopify / custom'] },
  { icon: Users, title: 'Social Media & Communities', color: '#ff375f',
    text: 'Feeds, stories, profiles, follows, media uploads, moderation tools and viral sharing.',
    tags: ['Feeds', 'Stories', 'Moderation'] },
  { icon: MessagesSquare, title: 'Chat & Messaging', color: '#30d158',
    text: 'Real-time 1:1 and group chat, voice notes, read receipts, push notifications and end-to-end encryption.',
    tags: ['WebSockets', 'APNs', 'E2E encryption'] },
  { icon: Bot, title: 'AI Chatbots & Assistants', color: '#0a84ff',
    text: 'Conversational assistants for support, sales and onboarding — with memory, tools and human hand-off.',
    tags: ['LLMs', 'RAG', 'Voice'] },
  { icon: Sparkles, title: 'AI Integrations', color: '#bf5af2',
    text: 'Add summarisation, search, recommendations, image understanding and smart writing to existing apps.',
    tags: ['Claude / LLM APIs', 'Embeddings', 'Vision'] },
  { icon: Cpu, title: 'On-device ML', color: '#64d2ff',
    text: 'Private, offline intelligence with Core ML, Create ML, Vision, Natural Language and Speech.',
    tags: ['Core ML', 'Vision', 'Speech'] },
  { icon: Wallet, title: 'Fintech & Payments', color: '#ffd60a',
    text: 'Wallets, banking, budgeting and trading dashboards with bank-grade security and Face ID.',
    tags: ['Face ID', 'Plaid / Stripe', 'Keychain'] },
  { icon: HeartPulse, title: 'Health & Fitness', color: '#ff453a',
    text: 'Workout trackers, telemedicine, nutrition and wellness apps integrated with HealthKit.',
    tags: ['HealthKit', 'WorkoutKit', 'HIPAA-ready'] },
  { icon: Truck, title: 'On-demand & Delivery', color: '#ff9f0a',
    text: 'Food, grocery, taxi and service booking with live maps, driver apps and Live Activities.',
    tags: ['MapKit', 'Live Activities', 'Dispatch'] },
  { icon: GraduationCap, title: 'Education & E-learning', color: '#5e5ce6',
    text: 'Courses, quizzes, live classes, progress tracking and kid-safe learning experiences.',
    tags: ['Video', 'Gamification', 'iPad-first'] },
  { icon: Plane, title: 'Travel & Hospitality', color: '#64d2ff',
    text: 'Booking engines, itineraries, offline maps, digital keys and Wallet passes.',
    tags: ['Wallet passes', 'Offline', 'Bookings'] },
  { icon: Building2, title: 'Real Estate & Property', color: '#ac8e68',
    text: 'Listings, virtual tours, AR measurements, tenant portals and agent CRMs.',
    tags: ['AR tours', 'Maps', 'CRM'] },
  { icon: Clapperboard, title: 'Streaming & Media', color: '#ff375f',
    text: 'Video and audio streaming, podcasts, SharePlay watch parties and offline downloads.',
    tags: ['AVKit', 'SharePlay', 'DRM'] },
  { icon: Gamepad2, title: 'Games', color: '#30d158',
    text: 'Casual and hyper-casual games with SpriteKit, SceneKit, Game Center and in-app purchases.',
    tags: ['SpriteKit', 'Game Center', 'Metal'] },
  { icon: House, title: 'Smart Home & IoT', color: '#ffd60a',
    text: 'Control devices over Bluetooth, Wi-Fi and Matter, with HomeKit scenes and widgets.',
    tags: ['HomeKit', 'Matter', 'Core Bluetooth'] },
  { icon: Glasses, title: 'AR & Spatial Computing', color: '#bf5af2',
    text: 'Immersive AR experiences and native Apple Vision Pro apps built with RealityKit.',
    tags: ['ARKit', 'RealityKit', 'visionOS'] },
  { icon: Briefcase, title: 'Enterprise & Productivity', color: '#8e8e93',
    text: 'Field-service, inventory, CRM and internal tools with SSO, MDM and offline sync.',
    tags: ['SSO', 'MDM', 'Offline sync'] },
  { icon: LayoutGrid, title: 'Widgets, App Clips & Watch', color: '#0a84ff',
    text: 'Home and Lock Screen widgets, App Clips, Siri Shortcuts and companion Apple Watch apps.',
    tags: ['WidgetKit', 'App Intents', 'watchOS'] },
];

export const aiFeatures = [
  { icon: Bot, title: 'AI chatbots in your app', text: 'Support, sales and concierge bots that know your product, remember context and escalate to a human.' },
  { icon: Mic, title: 'Voice assistants', text: 'Speech-to-text, natural replies and Siri Shortcuts so users can talk to your app.' },
  { icon: ScanEye, title: 'Vision & document AI', text: 'Scan receipts, IDs and products; detect objects and read text with Vision and LLMs.' },
  { icon: Search, title: 'Semantic search & RAG', text: 'Let users ask questions over your catalog, docs or knowledge base in plain language.' },
  { icon: Languages, title: 'Translation & writing', text: 'Summaries, smart replies, rewriting and real-time translation inside your flows.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'On-device models where possible, secure server proxies for cloud models, no keys in the app.' },
];

export const engagements = [
  { icon: UserCheck, name: 'Dedicated Developer', tagline: 'One senior iOS engineer, fully yours.',
    points: ['Full-time or part-time', 'Works in your tools & timezone overlap', 'Daily updates, weekly TestFlight builds', 'Scale up or down monthly'], cta: 'Hire a developer' },
  { icon: UsersRound, name: 'Dedicated Team', tagline: 'A complete product squad.', featured: true,
    points: ['PM, UI/UX designer, iOS devs, backend & QA', 'Agile sprints with demos', 'Architecture, CI/CD & App Store release', 'Ideal for products and scale-ups'], cta: 'Build my team' },
  { icon: Target, name: 'Fixed-scope MVP', tagline: 'From idea to App Store, fast.',
    points: ['Clickable prototype in days', 'Clear scope, price and timeline', 'Launch-ready MVP in weeks', 'Handover or ongoing support'], cta: 'Start my MVP' },
];

export const process = [
  { icon: Search, title: 'Discover', text: 'A free call to understand your idea, users and goals. You get a scope and quote within a day.' },
  { icon: PenTool, title: 'Design', text: 'Human Interface Guidelines-first UX, high-fidelity UI and a clickable prototype.' },
  { icon: Code2, title: 'Build', text: 'Native Swift & SwiftUI in short sprints, with a TestFlight build in your hands every week.' },
  { icon: TestTube2, title: 'Test', text: 'Automated and device testing across iPhone and iPad sizes, accessibility and performance.' },
  { icon: Rocket, title: 'Launch', text: 'App Store Connect setup, screenshots, review submission and a smooth release.' },
  { icon: LifeBuoy, title: 'Grow', text: 'Analytics, new features, iOS version updates and 24/7 monitoring after launch.' },
];

export const techStack = [
  'Swift', 'SwiftUI', 'UIKit', 'Combine', 'Swift Concurrency', 'SwiftData', 'Core Data', 'CloudKit',
  'StoreKit 2', 'Apple Pay', 'Sign in with Apple', 'Push Notifications', 'WidgetKit', 'App Intents',
  'Live Activities', 'HealthKit', 'MapKit', 'ARKit', 'RealityKit', 'Core ML', 'Vision', 'AVFoundation',
  'Firebase', 'Supabase', 'Node.js', 'PostgreSQL', 'GraphQL', 'Xcode Cloud', 'Fastlane', 'TestFlight',
];

export const highlights = [
  { icon: Zap, value: 'Days', label: 'to your first clickable prototype' },
  { icon: Rocket, value: 'Weekly', label: 'TestFlight builds you can install' },
  { icon: ShieldCheck, value: '100%', label: 'code & IP ownership for you' },
  { icon: LifeBuoy, value: '< 24h', label: 'response to every inquiry' },
];

export const faqs = [
  { q: 'Do you work with clients in the US and UK?', a: 'Yes. We build apps for startups and businesses across the United States and the United Kingdom, with daily overlap in your working hours, an NDA before we start, and quotes in USD or GBP.' },
  { q: 'How quickly can you start?', a: 'Usually within a few days of agreeing the scope. Dedicated developers can often be onboarded the same week.' },
  { q: 'How much does an iOS app cost?', a: 'It depends on features, integrations and design. Tell us about your app and we will send a tailored, itemised quote — usually within one business day.' },
  { q: 'Do I own the source code?', a: 'Yes. All code, designs and accounts belong to you. We work in your repository or hand everything over at the end.' },
  { q: 'Do you build the backend too?', a: 'Yes — APIs, databases, admin panels, payments, chat servers and AI integrations, or we connect to your existing systems.' },
  { q: 'Can you add AI to my existing app?', a: 'Absolutely. We audit your app and add chatbots, smart search, summaries or on-device ML without rebuilding from scratch.' },
  { q: 'Will you publish it to the App Store?', a: 'We handle App Store Connect, review guidelines, privacy labels, screenshots and submission, and support you through review.' },
];

export const upgradeOption = 'Upgrade my existing app (iOS 27 & Apple silicon)';
// "Upgrade to iOS 27" service. Keep claims about Apple's rules factual: only state what Apple has announced.
export const upgrade = {
  eyebrow: 'iOS 27 & Apple silicon upgrades',
  title: ['Is your app ready', 'for iOS 27?'],
  intro: 'Apple keeps moving forward, and apps that stand still fall behind. Every year Apple raises the minimum Xcode and SDK version for App Store uploads, older OS versions lose support, and outdated code starts to break or look out of place. Our upgrade programme brings your existing app up to iOS 27 and today’s Apple silicon, without starting from scratch.',
  why: [
    'Since April 2026, App Store uploads must be built with the iOS 26 SDK or later, and Apple raises this bar regularly',
    'Apps that aren’t updated can crash on new iOS releases, lose features and drop down the App Store',
    'macOS 27 runs only on Apple silicon Macs, and Apple is phasing out Rosetta for Intel-only apps',
    'Users expect the latest design, widgets, Apple Intelligence and on-device AI features',
  ],
  steps: [
    { icon: Search, title: 'Free compatibility audit', text: 'We review your code, dependencies and App Store status, then send a clear report: what will break, what is outdated and what it costs to fix.' },
    { icon: RefreshCw, title: 'Rebuild for the latest SDK', text: 'We update your project to the latest Xcode and iOS 27 SDK, replace deprecated APIs and outdated libraries, and adopt Swift 6 and SwiftUI where it pays off.' },
    { icon: Cpu, title: 'Optimised for Apple silicon', text: 'Native arm64 builds tuned for A-series iPhone and iPad chips and M-series Macs: faster launch, smoother scrolling, longer battery life and the Neural Engine for on-device AI.' },
    { icon: Rocket, title: 'Tested and re-released', text: 'We test on current iPhone, iPad and Mac models, update privacy details and screenshots, and handle App Store submission and review for you.' },
  ],
  gains: [
    { icon: ShieldCheck, title: 'Stay on the App Store', text: 'Keep shipping updates and bug fixes without hitting Apple’s SDK requirements at the worst moment.' },
    { icon: Gauge, title: 'Faster on modern chips', text: 'Code compiled and profiled for A-series and M-series Apple silicon runs faster and uses less power.' },
    { icon: Sparkles, title: 'Ready for new features', text: 'A modern codebase lets us add the latest design updates, widgets, Live Activities, App Intents and AI features.' },
    { icon: Hammer, title: 'Upgrade, don’t rewrite', text: 'We keep what works and modernise the rest step by step, so you save time and money versus a full rebuild.' },
  ],
  cta: 'Get a free upgrade audit',
};

export const appTypeOptions = [...appTypes.map((a) => a.title), upgradeOption, 'Something else'];
export const budgetOptions = ['Under $10k', '$10k – $25k', '$25k – $50k', '$50k – $100k', '$100k+', 'Not sure yet'];
export const timelineOptions = ['ASAP', 'Within 1 month', '1 – 3 months', '3 – 6 months', 'Flexible'];
export const engagementOptions = ['Dedicated Developer', 'Dedicated Team', 'Fixed-scope MVP', 'Not sure yet'];
