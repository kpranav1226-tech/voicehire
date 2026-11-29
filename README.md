# VoiceHire

> **"Your Voice Is Your Resume. Your Voice Is Your Job Application."**

VoiceHire is a multilingual, voice-first local employment marketplace connecting skilled tradespeople (electricians, plumbers, painters, carpenters, decorators, and household helpers) with households and local businesses in **Chittoor, Andhra Pradesh, India**.

---

## Features

- **Persistent, Movable AI Voice Assistant (`src/assistant/`, `FloatingVoiceAssistant.tsx`)**: Draggable VoiceHire floating microphone available on every route (persisted position across navigation and refresh, with keyboard/reset fallback) supporting natural commands across navigation, job search, GPS nearby distance, profile updates, bookings, form editing, website FAQ, and 12-language switching with confirmation before consequential actions.
- **12 Indian Languages + Voice Language Switching**: Dedicated `/language` screen and global header switcher supporting **Telugu (`తెలుగు`), Hindi (`हिन्दी`), Tamil (`தமிழ்`), Kannada (`ಕನ್ನಡ`), Malayalam (`മലയാളം`), Bengali (`বাংলা`), Marathi (`मराठी`), Gujarati (`ગુજરાતી`), Punjabi (`ਪੰਜਾਬੀ`), Odia (`ଓଡ଼ିଆ`), Assamese (`অসমীয়া`), Urdu (`اردو`, RTL), and English**, switchable by button or spoken command (`"Switch to Telugu"`, `"हिंदी में बोलो"`, `"தமிழில் பேசுங்கள்"`).
- **Worker Voice Job Discovery (`/find-work`)**: Speak natural requests (`"I am looking for painting jobs in Chittoor"`), review/edit transcripts, confirm cautiously extracted criteria, and view ranked matches via the local matching engine.
- **Customer Voice Job Creation (`/hire/post-job`)**: Speak job requirements (`"I need a painter to paint two rooms in Chittoor this Saturday. My budget is five thousand rupees."`), review flagged uncertainties, preview the job card, publish, and select matched local workers.
- **Constrained Generative UI Intent Workspace (`/`)**: Component Registry + Query Registry intent planner (`src/genui/`) converting natural language or speech into editable job/worker drafts, clarification chips, and ranked match results.
- **Transparent Local Matching Engine (`src/engine/matching.ts`)**: Multi-factor scoring across skill fit (30%), locality distance (25%), availability (20%), wage compatibility (15%), and experience with diminishing returns (10%) so new workers are not excluded.
- **8-Stage Booking Lifecycle (`src/engine/booking.ts`)**: Enforced transitions from `posted` through `worker_selected`, `worker_accepted`, `scope_confirmed`, `booking_confirmed`, `work_started`, `work_completed`, and `completion_confirmed` with feedback.
- **Zero-Secret Client-Side Prototype**: Runs completely in the browser with `localStorage` persistence and simulated Chittoor demo data (`isDemo: true`). Optional non-blocking browser Text-to-Speech confirmations where native voices are installed.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Routing & Icons**: React Router v7, Lucide React
- **Speech & Localization**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`), `window.speechSynthesis`, modular i18n dictionaries (`src/i18n/`)
- **Persistence**: Browser `localStorage` (`src/store/index.ts`)
- **Hosting & Containers**: Vercel (`vercel.json` with SPA rewrites & security headers), Docker & Docker Compose (`Dockerfile`, `docker-compose.yml`)

---

## Installation & Local Development

Prerequisites: Node.js 20+ and npm.

```bash
# 1. Clone the repository
git clone <your-github-repo-url>
cd voicehire

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge to test browser speech recognition locally.

### Quality Checks

```bash
# Run unit tests (matching, booking, speech parser, 12-language i18n)
npm test

# Type-check & build production bundle
npm run build

# Lint codebase
npm run lint
```

No `.env` secrets are required to run or deploy VoiceHire. See `.env.example` for optional metadata variables.

---

## Deploying to Vercel (Public Website)

VoiceHire is a static Vite single-page application pre-configured for **Vercel** via `vercel.json` (with SPA rewrites for React Router deep links, `Permissions-Policy: microphone=(self)`, and long-lived asset caching).

### Option A: Connect GitHub Repository to Vercel (Recommended)

1. Push this repository to GitHub.
2. Sign in to [vercel.com](https://vercel.com) and click **Add New → Project**.
3. Import your `voicehire` GitHub repository.
4. Confirm the detected settings (already codified in `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Environment Variables**: None required.
5. Click **Deploy**. Vercel provides a public **HTTPS** URL (required by mobile Chrome and desktop browsers for microphone permissions).
6. **Automatic Updates**: Every future commit pushed to `main` automatically triggers a fresh Vercel production build and updates your live URL; pull requests receive isolated preview URLs.

### Option B: Deploy via Vercel CLI

```bash
npx vercel login
npx vercel --prod
```

---

## Docker Startup (Single Command)

Prerequisites: [Docker](https://docs.docker.com/get-docker/) and Docker Compose v2+.

No `.env` file or secret API keys are required — VoiceHire starts directly with its full Pan-India demo dataset and browser-native voice engine.

```bash
# Build and start VoiceHire on http://localhost:3000
docker compose up --build
```

Once running:
- Open **[http://localhost:3000](http://localhost:3000)** in Google Chrome or Microsoft Edge.
- All React Router routes (`/language`, `/location`, `/hire`, `/find-work`, `/bookings`, `/profile`) are served with Nginx SPA fallback.
- To stop and remove the container:

```bash
docker compose down
```
