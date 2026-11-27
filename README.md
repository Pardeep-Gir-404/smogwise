# Smogwise — Urban Air Quality Assistant

> **Tagline:** "Be smogwise: breathe smarter, every day."

Smogwise is a GenAI-powered urban air quality assistant built for **Hack2Skill PromptWars (Challenge 6)**. It helps families and communities navigate severe winter smog by combining live Open-Meteo air quality data, a personalised server-side Gemini AI action planner (with a deterministic offline rule-based fallback), an exposure & CO2 impact calculator, multilingual support (**English / Hindi / Punjabi**), and a WCAG 2.1 AA accessible interface.

---

## Architecture

```mermaid
flowchart LR
  Browser["Vanilla ES-Module UI<br/>(EN / HI / PA · Light / Dark / High-Contrast · TTS)"]
  Express["Node.js 20 + Express API<br/>(Helmet CSP · CORS · Rate Limiter · Validators)"]
  Cache["Bounded TTL Cache<br/>(Air · Geocoding · Plans)"]
  OpenMeteo["Open-Meteo APIs<br/>(Geocoding + Air Quality)"]
  Guard["Prompt-Injection Guard<br/>& Isolated System Prompt"]
  Gemini["Google Gemini API<br/>(@google/genai · Server-Side Only)"]
  Fallback["Deterministic Rule Engine<br/>(Offline / Error Fallback)"]

  Browser -->|"GET /api/air, /api/air/search"| Express
  Browser -->|"POST /api/plan (SSE), /api/chat, /api/impact"| Express
  Express --> Cache
  Cache --> OpenMeteo
  Express --> Guard
  Guard --> Gemini
  Gemini -.->|"No API key or upstream failure"| Fallback
```

---

## Quick Start

### Prerequisites

- **Node.js 20+** (`node -v`)
- Optional: a Google Gemini API key (`GEMINI_API_KEY`) — **Smogwise works completely out of the box without an API key** using its deterministic rule-based engine.

### Local Setup

```bash
npm install
cp .env.example .env
# Optionally set GEMINI_API_KEY in .env
npm start
```

Open `http://localhost:8080` in your browser.

### Available Scripts

| Script                  | Description                                                          |
| ----------------------- | -------------------------------------------------------------------- |
| `npm start`             | Start production Express server                                      |
| `npm run dev`           | Start server with Node file-watch mode                               |
| `npm run lint`          | Run ESLint across `src/`, `public/js/`, and `tests/` (zero warnings) |
| `npm run format:check`  | Verify Prettier formatting                                           |
| `npm test`              | Run Jest unit, integration, and `jest-axe` accessibility suites      |
| `npm run test:coverage` | Run tests and enforce >= 85% global coverage                         |

---

## Environment Variables

| Variable                    | Required    | Default                                       | Description                                                              |
| --------------------------- | ----------- | --------------------------------------------- | ------------------------------------------------------------------------ |
| `PORT`                      | No          | `8080`                                        | HTTP port listened on by Express (Cloud Run sets this automatically)     |
| `NODE_ENV`                  | No          | `development`                                 | Set to `production` in deployed containers                               |
| `GEMINI_API_KEY`            | Recommended | `""`                                          | Server-side Google Gemini API key; if empty, deterministic fallback runs |
| `GEMINI_MODEL`              | No          | `gemini-2.5-flash`                            | Gemini model ID used by `@google/genai`                                  |
| `ALLOWED_ORIGINS`           | No          | `http://localhost:8080,http://127.0.0.1:8080` | Comma-separated CORS allow-list                                          |
| `UPSTREAM_TIMEOUT_MS`       | No          | `8000`                                        | `AbortController` timeout for Open-Meteo HTTP calls                      |
| `GEMINI_TIMEOUT_MS`         | No          | `25000`                                       | `AbortController` timeout for Gemini API calls                           |
| `AIR_CACHE_TTL_SECONDS`     | No          | `600`                                         | TTL cache duration for live air quality lookups                          |
| `GEOCODE_CACHE_TTL_SECONDS` | No          | `3600`                                        | TTL cache duration for city search results                               |
| `AI_CACHE_TTL_SECONDS`      | No          | `900`                                         | TTL cache duration for identical plan prompts                            |
| `RATE_LIMIT_WINDOW_MS`      | No          | `60000`                                       | Rate limiter sliding window in milliseconds                              |
| `RATE_LIMIT_GENERAL_MAX`    | No          | `100`                                         | Max general `/api/*` requests per IP per window                          |
| `RATE_LIMIT_AI_MAX`         | No          | `20`                                          | Max `/api/plan` and `/api/chat` requests per IP per window               |

---

## API Documentation

### `GET /api/health`

Returns `{ status: "ok", geminiConfigured: boolean, uptimeSeconds: number, timestamp: string }`.

### `GET /api/air/search?q=<city>`

Queries Open-Meteo Geocoding API (cached 1 hour) and returns up to 6 matching locations.

### `GET /api/air?city=<name>` or `GET /api/air?lat=<lat>&lon=<lon>`

Fetches live PM2.5, PM10, US AQI, European AQI, category metadata (color, icon, meaning), cigarette equivalence, and WHO guideline multiples. Returns `502` with a safe message on upstream failure so the frontend switches to manual AQI entry.

### `POST /api/plan`

Accepts `{ location, air, profile, language, stream }`. Streams SSE (`event: chunk`, `event: done`) when `stream: true` or `Accept: text/event-stream`, or JSON otherwise. Falls back automatically to `ruleEngineService` if `GEMINI_API_KEY` is unset or Gemini fails.

### `POST /api/chat`

Accepts `{ message, history, context, language }` (max 500-char message, max 12 prior turns) and returns contextual follow-up advice with explicit `Impact:` notes and medical escalation safeguards.

### `POST /api/impact`

Accepts `{ pm25?, usAqi?, alternatives, commuteKmPerDay, householdSize }` and computes cigarette-equivalent exposure (`pm25 / 22`), WHO annual (`5 ug/m3`) & 24h (`15 ug/m3`) multiples, and hedged annual/monthly kg CO2 savings.

---

## Documented Assumptions

1. **Health Equivalence Approximation:** Cigarette equivalence uses the widely cited Berkeley Earth rule of thumb (`~22 ug/m3 PM2.5 ≈ 1 cigarette/day`) strictly as an intuitive communication aid, paired with explicit caveats.
2. **WHO Benchmarks:** Compares against WHO 2021 Air Quality Guidelines (`5 ug/m3` annual mean, `15 ug/m3` 24-hour mean).
3. **US EPA AQI Breakpoints:** PM2.5 ↔ US AQI conversions use the updated 2024 US EPA 24-hour PM2.5 breakpoints (`0–9.0` Good, `9.1–35.4` Moderate, etc.).
4. **CO2 Savings Factors:** Sustainable alternative savings (metro/carpool, clean cooking, electric heating, composting/reporting burning, hybrid WFH, cracker-free festivals) are hedged planning estimates rather than metered audits.
5. **Multilingual Fallback:** The UI switches cleanly across English (`en`), Hindi (`hi`), and Punjabi (`pa`) with matching `<html lang>` updates; Gemini generates full plans in the chosen language, while the offline fallback engine localises headings, `Impact:` labels, and medical escalation notices across all three languages.

---

## Privacy Notice & Data Minimization

- **Zero Server-Side Persistence:** Smogwise uses no database and writes no profiles, chat histories, or user notes to disk. Only ephemeral in-memory TTL caches (`TtlCache`) hold Open-Meteo air lookups and hashed plan keys.
- **No Input or Secret Logging:** `src/utils/logger.js` redacts sensitive keys (`apiKey`, `message`, `notes`, `profile`, `history`, `city`, `location`, `prompt`, `reply`) and never logs raw user inputs or credentials.
- **Minimal Gemini Context:** `src/prompts/smogPrompts.js` omits coordinates (`latitude`, `longitude`), `country`, and `householdSize`, forwarding only the city name, AQI/PM2.5, vulnerability flags, and lifestyle enums.
- **Browser Privacy Headers:** Responses enforce `Referrer-Policy: no-referrer` and `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=()`.

---

## Evaluation Criteria Alignment

| Criterion                       | What Was Built in Smogwise                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Code Quality**                | Modular `src/{config,routes,controllers,services,middleware,utils,prompts}` and `public/js/` ES modules; JSDoc on public functions; zero `console.log` (structured `logger.js`); ESLint + Prettier with zero warnings.                                                                                                                                                                                   |
| **Security**                    | Server-side-only `@google/genai` key handling; Helmet strict CSP (`script-src 'self'`); CORS allow-list; `express-rate-limit`; 32kb body limit; input validation/sanitisation; zero `innerHTML` (`textContent` + DOM helpers); prompt-injection guard (`stripControlChars` + XML boundary tags + isolated `systemInstruction`); non-root Docker user (`USER node`).                                      |
| **Efficiency**                  | Lean 7-dependency production tree; gzip compression (bypassed for SSE); static cache headers; bounded LRU TTL caches for geocoding, AQI, and plans; `AbortController` upstream timeouts; SSE streaming; zero render-blocking scripts.                                                                                                                                                                    |
| **Testing**                     | Unit tests (EPA AQI conversion, impact math, rule engine, validators, TTL cache, prompt guard, frontend DOM/i18n/speech/theme/API modules), Supertest integration tests for every route and security middleware, `jest-axe` WCAG tests, >= 85% coverage enforced in `jest.config.js`, GitHub Actions CI.                                                                                                 |
| **Accessibility**               | WCAG 2.1 AA semantic landmarks, skip link, strict heading order, `<label for>` on all inputs, `aria-live` regions, keyboard focus rings, >= 4.5:1 contrast across Light/Dark/High-Contrast themes, icon + text + colour AQI badges, `prefers-reduced-motion` & `prefers-color-scheme`, responsive down to 320px, dynamic `<html lang>`, 44px touch targets, printable checklist, Web Speech TTS.         |
| **Problem Statement Alignment** | Tailored morning/school-work/evening routines, low-cost-first indoor air hacks, sustainable commute/cooking/heating alternatives, winter-specific causes (inversion, stubble burning, traffic, biomass, firecrackers), community actions (carpooling, burning reports, school/RWA tips), explicit `Impact:` on every recommendation, cigarettes/WHO/CO2 calculator, and clear "see a doctor" escalation. |

---

## Live Demo & Screenshots

- **Live Demo:** `<DEPLOYED_CLOUD_RUN_URL>` _(placeholder — deploy with the Cloud Run command below)_

### Screenshots (Planned Capture Views)

| View                            | Description                                                                                                                                                                                                                                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AQI Hero Card & Empty Guide** | Shows the 3-step onboarding guide with "Try a sample household", then upgrades to the AQI hero number, category icon + text badge, CSS gauge bar, and 3 stat tiles (PM2.5, cigarette equivalence, WHO multiple).                                                                                                      |
| **Health & Sensitivity Chips**  | Accessible keyboard-navigable checkbox chips grouped into Household, Sensitivities, Surroundings, and Activity (14 options including children, infants, older adults, pets, winter heating, sensitive breathing, heart/BP, allergies, surroundings, and outdoor commute) with explicit SVG checkmark + border states. |
| **Personalised Action Cards**   | Separate cards for Morning, School/Work, Evening, Indoor Air Hacks, Greener Alternatives, Community Actions, and Your Impact, each with explicit `Impact:` callouts and Copy/Print controls.                                                                                                                          |
| **Themes & Multilingual**       | Light, Dark, and High-Contrast themes across EN / HI / PA languages, responsive down to 320px.                                                                                                                                                                                                                        |

---

## Cloud Run Deployment

```bash
# 1. Authenticate & set your GCP project
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID

# 2. Store GEMINI_API_KEY securely in Secret Manager
printf "%s" "YOUR_GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=- --replication-policy="automatic"

# 3. Build and deploy directly from source using the Dockerfile
gcloud run deploy smogwise \
  --source . \
  --region asia-south1 \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-2.5-flash" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

_(If you do not use Secret Manager yet, you can pass `--set-env-vars "NODE_ENV=production,GEMINI_API_KEY=your_key"` or omit `GEMINI_API_KEY` to run in deterministic offline mode.)_
