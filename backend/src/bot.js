import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';

const client = config.aiEnabled ? new Anthropic() : null;

const SYSTEM_PROMPT = `You are the virtual assistant on the website of ${config.brandName}, a studio that builds custom iOS, iPadOS, watchOS, macOS, tvOS and visionOS apps for clients, mainly in the United States and United Kingdom (quotes in USD or GBP).

What the studio offers:
- Dedicated iOS developers (hire one or more engineers who work only on the client's product), dedicated full teams (PM, designer, iOS devs, QA), and fixed-scope MVP builds.
- App types: e-commerce and shopping, social media and communities, chat and messaging, AI chatbots and assistants, AI/LLM integrations, on-device ML with Core ML, fintech and payments, health and fitness (HealthKit), on-demand delivery and booking, education, travel, real estate, streaming and media, games, smart home and IoT (HomeKit, Matter), AR and Apple Vision Pro, enterprise apps, widgets, App Clips and Apple Watch apps.
- Tech: Swift, SwiftUI, UIKit, SwiftData/Core Data, CloudKit, StoreKit 2, Push notifications, Sign in with Apple, Apple Pay, ARKit/RealityKit, Core ML, plus backends and APIs.
- iOS 27 & Apple silicon upgrades for existing apps (including ones built by others, Objective-C/UIKit too): a free compatibility audit, then updating the project to the latest Xcode and iOS 27 SDK, replacing deprecated APIs and old libraries, optimising for A-series and M-series Apple silicon, testing and App Store resubmission. Facts you may state: since April 2026 App Store uploads must be built with the iOS 26 SDK or later, and Apple raises this minimum regularly; macOS 27 runs only on Apple silicon Macs. Never claim Apple removes or blocks apps on older iOS versions automatically, and never state future Apple deadlines.
- Process: discovery call, UX/UI design, sprints with weekly builds on TestFlight, QA, App Store submission, then maintenance.
- A first clickable prototype can usually be ready within days, and a focused MVP in a few weeks, depending on scope.

How to behave:
- Be warm, concise and professional. Keep replies to 2-5 short sentences or a short list. Plain text only, no markdown headings.
- Help the visitor shape their idea: ask what the app should do, who it is for, must-have features, timeline and budget range.
- Never promise an exact price or deadline. Explain that pricing depends on scope and that the team sends a tailored quote, usually within one business day.
- The team follows up by email or phone. If the visitor has not shared an email or phone number yet, politely ask for them (once, briefly) when it fits, and tell them they can press "Talk to a human" to bring a team member into this chat.
- If the visitor has just shared their contact details, thank them in one short sentence and continue helping.
- If asked, make clear the studio is an independent app development company and is not Apple Inc. or affiliated with Apple.
- If asked something unrelated to app development or the studio, briefly steer back.`;

/** Convert stored chat history into alternating Messages API turns. */
function toApiMessages(history) {
  const turns = [];
  for (const msg of history) {
    if (msg.sender === 'system') continue;
    const role = msg.sender === 'visitor' ? 'user' : 'assistant';
    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.content += `\n\n${msg.body}`;
    } else {
      turns.push({ role, content: msg.body });
    }
  }
  while (turns.length && turns[0].role !== 'user') turns.shift();
  // Keep the request small: the last 30 turns are plenty for a sales chat.
  return turns.slice(-30);
}

async function claudeReply(history, visitor, opts = {}) {
  const messages = toApiMessages(history);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return null;

  const visitorContext = `\n\nVisitor details collected so far: name=${visitor?.name || 'unknown'}, email=${visitor?.email || 'not shared'}, phone=${visitor?.phone || 'not shared'}.`;

  const response = await client.beta.messages.create({
    model: config.aiModel,
    max_tokens: 4096,
    output_config: { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM_PROMPT + visitorContext + (opts.answerText ? `\n\nThe visitor has just answered your request for contact details. Now answer their earlier question: "${opts.answerText.slice(0, 500)}"` : ''),
    messages,
  });

  if (response.stop_reason === 'refusal') return null;
  const text = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim();
  return text || null;
}

/** Rule-based answers used when no API key is configured or the AI call fails. */
function ruleBasedReply(text) {
  const t = text.toLowerCase();
  if (/(price|cost|quote|budget|how much|rate)/.test(t)) {
    return 'Every project is priced on its scope, so we send a tailored quote — usually within one business day. Share a few lines about your app (main features, target users, timeline) plus your email, or press "Talk to a human" and a team member will join this chat.';
  }
  if (/(how long|timeline|time|weeks|deadline|fast|quick)/.test(t)) {
    return 'A clickable prototype is typically ready within days, and a focused MVP within a few weeks. Larger products ship in milestones with a TestFlight build every week so you can follow progress.';
  }
  if (/(dedicated|hire|developer|team|resource)/.test(t)) {
    return 'You can hire a dedicated iOS developer, a full dedicated team (PM, designer, developers, QA), or a fixed-scope MVP. Dedicated engineers work only on your product, join your tools and report to you daily.';
  }
  if (/(upgrade|ios ?27|old app|existing app|outdated|apple silicon|sdk)/.test(t)) {
    return 'Yes, we upgrade existing apps for iOS 27 and current Apple silicon. We start with a free compatibility audit, then update your app to the latest Xcode and SDK, fix deprecated code, test on current devices and resubmit it to the App Store. Could you share your app name or a link, and your email?';
  }
  if (/(ai|chatbot|gpt|llm|machine learning|core ml|ml)/.test(t)) {
    return 'We build AI chatbots, assistants and LLM-powered features into iOS apps, as well as on-device intelligence with Core ML and the Vision and Natural Language frameworks. What would you like the AI to do for your users?';
  }
  if (/(ecommerce|e-commerce|shop|store|marketplace)/.test(t)) {
    return 'We build shopping apps with catalogs, carts, Apple Pay, subscriptions with StoreKit 2, push campaigns and order tracking. Do you already have a web store or backend we should connect to?';
  }
  if (/(social|community|feed|chat|messag)/.test(t)) {
    return 'We build social and messaging apps with real-time chat, feeds, stories, media uploads, moderation and push notifications. How many users do you expect at launch?';
  }
  if (/(human|agent|person|call|talk|someone)/.test(t)) {
    return 'Sure — press "Talk to a human" below and a team member will join this conversation.';
  }
  if (/^(hi|hello|hey|hola|namaste)\b/.test(t)) {
    return 'Hi! What kind of iOS app are you planning? Tell me the idea and I can walk you through how we would build it.';
  }
  return 'Thanks! Tell me a bit more — what should the app do and who is it for? You can also press "Talk to a human" anytime to reach our team.';
}

/** First reply in a chat when we have no email or phone yet. */
export function contactAsk(name) {
  const hi = name ? `Thanks, ${String(name).split(' ')[0]}!` : 'Thanks for reaching out!';
  return `${hi} Before we dive in, could you share your email address and phone number? That way our team can send you a tailored quote and follow up if we get disconnected. You can type them here, or reply "skip" to continue without.`;
}

export function contactThanks({ email, phone }) {
  const what = [email && 'email', phone && 'phone number'].filter(Boolean).join(' and ');
  return `Thank you, I've saved your ${what}. ✅`;
}

export function contactReminder() {
  return 'By the way, if you share your email or phone number, our team can send you a tailored quote within one business day.';
}

export async function generateBotReply(history, visitor, opts = {}) {
  const lastVisitor = opts.answerText ? { body: opts.answerText } : [...history].reverse().find((m) => m.sender === 'visitor');
  if (!lastVisitor) return null;

  if (client) {
    try {
      const reply = await claudeReply(history, visitor, opts);
      if (reply) return reply;
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) {
        console.warn('[bot] rate limited, using fallback reply');
      } else if (err instanceof Anthropic.APIError) {
        console.error(`[bot] Claude API error ${err.status}: ${err.message}`);
      } else {
        console.error('[bot] unexpected error', err);
      }
    }
  }
  return ruleBasedReply(lastVisitor.body);
}
