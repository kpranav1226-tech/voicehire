# AGENTS.md — VoiceHire Agent Guidelines

## Project Identity
- **Name**: VoiceHire
- **Tagline**: "Your Voice Is Your Resume. Your Voice Is Your Job Application."
- **Target**: Voice-first local employment marketplace for Chittoor, Andhra Pradesh, India (Electricians, Plumbers, Painters, Carpenters, Decorators, Household Helpers).

## Tech Stack & Constraints
- React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, React Router v7.
- Browser-native `SpeechRecognition` / `webkitSpeechRecognition` with manual typed fallback.
- `localStorage` persistence (`src/store/index.ts`) with Chittoor demo data (`src/data/demo.ts`).
- Zero secret keys required; Dockerized via `Dockerfile` + `docker-compose.yml` (`docker compose up --build`).

## Module Map
- `src/types/index.ts` — Domain models & `VALID_TRANSITIONS`
- `src/data/demo.ts` — Simulated Chittoor workers, jobs, customers, bookings (`isDemo: true`)
- `src/store/index.ts` — `localStorage` persistence & search helpers
- `src/engine/matching.ts` — Multi-factor local matching engine
- `src/engine/booking.ts` — Booking state machine
- `src/genui/` — Constrained Generative UI (`types.ts`, `queries.ts` Query Registry, `planner.ts` Intent-to-UI planner, `GenUIRenderer.tsx` Component Registry renderer)
- `src/hooks/useVoice.ts`, `src/components/voice/VoiceInput.tsx`, & `src/components/voice/GenUIComposer.tsx` — Speech recognition + Generative UI composer + fallback
- `src/pages/*` — `HomePage`, `FindWorkPage`, `HireWorkersPage`, `PostJobPage`, `BookingsPage`, `ProfilePage`

## Verification Commands
- `npm run build` (`tsc -b && vite build`)
- `npm run lint` (`oxlint`)
- `node --test tests/engines.test.ts` (unit tests for matching & booking engines)
