# Apple iOS Apps (appleiosapps.com) — iOS App Development Website

A marketing website for an iOS app development studio, with a quote form, a live chat (AI assistant plus human agents), and an agent console.

| Part | Tech |
|---|---|
| Website | React 19 + Vite, plain CSS in the style of Apple product pages, lucide icons |
| API | Node.js 22, Express 5, Socket.IO (real-time chat), Zod validation |
| Database | PostgreSQL 17: inquiries, chat sessions, chat messages, agents |
| AI assistant | Claude (`claude-opus-5-5`) when `ANTHROPIC_API_KEY` is set, otherwise built-in rule-based replies |
| Infra | Docker Compose: `db`, `api`, `web` (nginx serves the site and proxies `/api` and `/socket.io`) |

## Run with Docker

```bash
cp .env.example .env        # then edit the passwords, JWT secret and admin login
docker compose up -d --build
```

- Website: http://localhost:8080
- Agent console: http://localhost:8080/admin (signs in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`)

The database schema and the first agent account are created automatically when the API starts.

## Features

- **Website sections:** hero with iPhone mockups, supported Apple platforms, 18 app categories with filters (e-commerce, social, chat, AI chatbots, AI integrations, fintech, health, delivery, AR/Vision Pro, and more), an AI and chatbots section, dedicated hiring models, process, tech stack, FAQ, and a call-to-action.
- **"What kind of iOS app do you need?" form:** validated and rate-limited. Saved to Postgres and pushed live to the agent console.
- **Live chat widget:** visitors chat right away with the AI assistant. **Talk to a human** asks for an agent. Conversations survive page reloads.
- **Agent console (`/admin`):** live inbox with unread counts and "needs human" flags. Agents can join a chat, reply in real time, hand it back to the AI or close it. Quote requests can be moved through `new → contacted → quoted → won/lost`. Browser notifications fire when a visitor asks for a human.

## Local development (without Docker for the app)

```bash
docker compose up -d db     # first uncomment the db "ports" lines in docker-compose.yml
cd backend && npm install && npm run dev      # API on :4000
cd frontend && npm install && npm run dev     # site on :5173, proxies to :4000
```

## Customise

- Studio name, email, phone, app types, FAQs: `frontend/src/data.js` (and `BRAND_NAME` in `.env` for the AI assistant).
- Colours and typography: the `:root` tokens in `frontend/src/styles.css`.
- AI assistant behaviour: `SYSTEM_PROMPT` in `backend/src/bot.js`.

## Production checklist

- Set strong values for `POSTGRES_PASSWORD`, `JWT_SECRET` and `ADMIN_PASSWORD`.
- Set `CORS_ORIGIN` to your real domain, and put HTTPS in front (for example Caddy, Traefik or a cloud load balancer).
- Back up the `pgdata` volume.

## Branding note

The site uses Apple product *names* in text (iPhone, SwiftUI, App Store…), with the trademark notice in the footer. It does **not** use the Apple logo or copy Apple's artwork: Apple's trademark guidelines don't allow third parties to use them. The icons are open-source [lucide](https://lucide.dev) icons. If you're a member of the Apple Developer Program, you can add the official "Download on the App Store" badge to your case studies under Apple's marketing guidelines.
