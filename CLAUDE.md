# CLAUDE.md — VoiceHire Project Instructions

## Project Overview
**VoiceHire** ("Your Voice Is Your Resume. Your Voice Is Your Job Application.") is a voice-first local employment marketplace prototype built for the Scalar × Flow hackathon, targeting Chittoor, Andhra Pradesh, India.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router v7, Lucide icons
- **Voice**: Browser-native `SpeechRecognition` / `webkitSpeechRecognition` with graceful manual typing fallback and language selection (`te-IN`, `hi-IN`, `ta-IN`, `kn-IN`, `en-IN`)
- **State & Persistence**: `localStorage` (`src/store/index.ts`) seeded with Chittoor demo data (`src/data/demo.ts`)
- **Deployment**: Multi-stage Docker build (`node:22-alpine` -> `nginx:alpine` with SPA fallback) and `docker-compose.yml`

## Architecture & Conventions
- `src/types/index.ts`: Core domain types (`Worker`, `Job`, `Booking`, `Customer`, `MatchResult`, `BookingStatus`, `VALID_TRANSITIONS`)
- `src/data/demo.ts`: Simulated Chittoor demo data (8 workers, 6 jobs, 3 customers, 2 bookings), all flagged with `isDemo: true`
- `src/store/index.ts`: `localStorage` CRUD and search helpers
- `src/engine/matching.ts`: Pure TypeScript local matching engine (Skill 30%, Proximity 25%, Availability 20%, Budget 15%, Experience 10%; avoids rating-only ranking and protects new workers)
- `src/engine/booking.ts`: Strict booking state machine enforcing `VALID_TRANSITIONS`
- `src/hooks/useVoice.ts` & `src/components/voice/VoiceInput.tsx`: Reusable voice input with interim/final transcripts, editable text, and fallback
- `src/components/ui/`: Reusable design-system primitives (`Button`, `Card`, `Badge`, `Input`, `Select`, `TextArea`, `Modal`, `ProgressBar`, `StarRating`, `EmptyState`)
- `src/pages/`: `HomePage`, `FindWorkPage`, `HireWorkersPage`, `PostJobPage`, `BookingsPage`, `ProfilePage`

## Operating Rules
- Keep the application runnable with zero secret keys.
- Never represent simulated demo profiles as real verified users.
- Maintain strict TypeScript (`tsc -b`) and `oxlint` cleanliness.
- Validate changes with `npm run build` and `npm run lint`.
