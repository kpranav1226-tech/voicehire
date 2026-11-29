# VoiceHire

> **"Your Voice Is Your Resume. Your Voice Is Your Job Application."**

**Live Demo:** [https://voicehire-livid.vercel.app/](https://voicehire-livid.vercel.app/)

VoiceHire is a Pan-India, multilingual, voice-first local employment marketplace connecting skilled tradespeople (electricians, plumbers, painters, carpenters, decorators, AC repair technicians, mechanics, welders, masons, cleaners, tailors, gardeners, pest control workers, and household helpers) with households and local businesses across **20 Indian States & Union Territories** and **33+ cities**.

---

## Key Features

- **40 Pan-India Demo Workers & Portfolios (`src/data/demo.ts`, `src/data/panIndiaDemo.ts`)**:
  - 40 realistic demo worker profiles distributed across Andhra Pradesh, Telangana, Karnataka, Tamil Nadu, Kerala, Maharashtra, Delhi, Uttar Pradesh, Haryana, Rajasthan, Gujarat, West Bengal, Odisha, Bihar, Madhya Pradesh, Chandigarh, Punjab, Assam, Jharkhand, and Chhattisgarh.
  - Each worker includes skills, years of experience, INR daily rate, languages spoken, availability, rating, completed job count, synthetic demo phone (`+91 00000 000XX`), and 1–2 portfolio projects.
  - Marketplace directory (`/hire`) supports filtering by trade, search query, availability, language spoken, minimum rating, minimum experience, and maximum daily rate.
- **Location-First Onboarding (`/language` → Location Modal / Selection)**:
  - Step 1: Choose from **13 languages** by tap or voice.
  - Step 2: Select State/UT and City across India via searchable dropdowns, browser GPS (with graceful permission-denied handling), voice commands (`"I live in Hyderabad"`, `"Find jobs in Chennai"`), or skip.
- **13-Language Support + Voice Language Switching (`src/i18n/`)**:
  - Supports **English, Telugu (`తెలుగు`), Hindi (`हिन्दी`), Tamil (`தமிழ்`), Kannada (`ಕನ್ನಡ`), Malayalam (`മലയാളം`), Bengali (`বাংলা`), Marathi (`मराठी`), Gujarati (`ગુજરાતી`), Punjabi (`ਪੰਜਾਬੀ`), Odia (`ଓଡ଼ିଆ`), Assamese (`অসমীয়া`), and Urdu (`اردو`, RTL)**.
- **Centralized Multilingual VoiceHire Assistant (`src/assistant/`)**:
  - Persistent, draggable floating voice/text assistant available on every route.
  - **Centralized Intent Registry (`intentRegistry.ts`)** covering 10 intent groups (`SEARCH`, `PROFILE`, `PORTFOLIO`, `ANALYTICS`, `JOB_MANAGEMENT`, `APPLICATIONS`, `HIRING`, `LOCATION`, `SETTINGS`, `GENERAL`).
  - Understands natural English, native Indian scripts, and Romanized/code-switched queries (e.g., `"Hyderabad lo electricians chupinchu"`, `"mujhe plumber chahiye Delhi mein"`, `"enakku carpenter venum Chennai la"`, `"nanage painter beku Bengaluru nalli"`).
  - Grounded strictly in real `Worker`, `Job`, `Booking`, and `Analytics` records (`dataRetriever.ts`, `responseValidator.ts`) — never invents missing ratings, views, or prices.
  - Supports worker comparison, suitability evaluation, workplace location sharing, map links, and confirmation prompts before consequential actions.
- **Transparent Local Matching Engine (`src/engine/matching.ts`)**:
  - Multi-factor scoring across skill fit, locality distance, availability, wage compatibility, and experience with diminishing returns so newer workers remain discoverable.
- **8-Stage Booking Lifecycle (`src/engine/booking.ts`)**:
  - Enforced transitions from `posted` → `worker_selected` → `worker_accepted` → `scope_confirmed` → `booking_confirmed` → `work_started` → `work_completed` → `completion_confirmed`.
- **Zero-Secret Client-Side Architecture**:
  - Runs completely in the browser with `localStorage` persistence and requires **no paid AI APIs or secret keys**.

---

## Project Structure

```text
voicehire/
├── src/
│   ├── assistant/          # Centralized intentRegistry, intelligence, dataRetriever, qaTemplates, i18nReplies, AssistantContext
│   ├── components/         # UI primitives, Layout + Footer, FloatingVoiceAssistant, PortfolioManager, LocationPicker
│   ├── data/               # 40 Pan-India demo workers, demo jobs/bookings, India states & cities
│   ├── engine/             # Matching engine, booking state machine, analytics, worker evaluation, speech/TTS formatters
│   ├── genui/              # Constrained Generative UI planner & registries
│   ├── i18n/               # 13-language translation dictionaries & hooks
│   ├── pages/              # Home, Language, HireWorkers, PostJob, FindWork, Bookings, Profile
│   └── store/              # localStorage persistence, idempotent demo seeding, searchWorkers & searchJobs
├── tests/                  # Node unit test suites (engines, i18n, speech, assistant, intentRegistry)
├── Dockerfile              # Multi-stage Node 22 + Nginx 1.27 SPA container
├── docker-compose.yml      # Single-command local container startup on port 3000
├── .dockerignore           # Excludes node_modules, dist, .git, secrets, and logs
├── .env.example            # Optional non-secret metadata variables
└── vercel.json             # Vercel Vite SPA configuration & security headers
```

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Routing & Icons**: React Router v7, Lucide React
- **Speech & Localization**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), `window.speechSynthesis`, 13-language i18n dictionaries
- **Persistence**: Browser `localStorage` (`src/store/index.ts`)
- **Hosting & Containers**: Vercel (`vercel.json`), Docker & Docker Compose (`Dockerfile`, `docker-compose.yml`)

---

## Installation & Local Development

Prerequisites: **Node.js 20+** and **npm**.

```bash
# 1. Clone the repository
git clone https://github.com/kpranav1226-tech/voicehire.git
cd voicehire

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Open `http://localhost:5173` in Google Chrome or Microsoft Edge.

### Quality Checks

```bash
# Run all unit tests (37 tests across 5 suites)
npm test

# Lint codebase (oxlint)
npm run lint

# Type-check & build production bundle
npm run build
```

---

## Docker Startup (Single Command)

Prerequisites: [Docker](https://docs.docker.com/get-docker/) and Docker Compose v2+.

No `.env` file or secret API keys are required — VoiceHire starts directly with its full 40-worker Pan-India demo dataset and browser-native voice engine.

```bash
# Build and start VoiceHire on http://localhost:3000
docker compose up --build
```

Once running:
- Open **[http://localhost:3000](http://localhost:3000)** in Google Chrome or Microsoft Edge.
- All React Router routes (`/language`, `/hire`, `/hire/post-job`, `/find-work`, `/bookings`, `/profile`) are served with Nginx SPA fallback and `Permissions-Policy: microphone=(self)`.
- To stop and remove the container:

```bash
docker compose down
```

---

## Environment Variables

VoiceHire requires **zero secret API keys** to run locally, in Docker, or on Vercel. See `.env.example` for optional metadata variables:

```env
VITE_APP_NAME=VoiceHire
VITE_APP_VERSION=0.1.0
```

---

## Deploying to Vercel

VoiceHire is pre-configured for **Vercel** via `vercel.json` (SPA rewrites, asset caching, and `Permissions-Policy: microphone=(self)`).

1. Push this repository to GitHub.
2. Import the repository in [vercel.com](https://vercel.com) (**Framework Preset**: `Vite`, **Build Command**: `npm run build`, **Output Directory**: `dist`).
3. Deploy — Vercel provides an **HTTPS** URL required by browsers for live microphone permissions.

---

## Prototype Scope & Known Limitations

- **Browser-Only Persistence**: Workers, jobs, bookings, and portfolios are stored locally in `localStorage`; there is no shared cloud database or payment gateway.
- **Speech API Browser Support**: Live microphone transcription relies on Chrome/Edge Web Speech API over HTTPS (a text input fallback is always available in the assistant drawer).
- **Untracked Historical Analytics**: Profile view counts and month-over-month comparisons are not tracked in `localStorage`; the assistant reports this honestly instead of inventing numbers.
