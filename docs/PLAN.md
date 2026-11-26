# Smogwise — Architecture & Implementation Plan

> **Tagline:** "Be smogwise: breathe smarter, every day."

## 1. Architecture Overview

Smogwise uses a lean two-tier architecture:

- **Backend (Node.js 20+ / Express ESM):** Serves static frontend assets, enforces security headers (strict CSP via Helmet, CORS allow-list, rate limiting, input validation/sanitisation), fetches and caches live air quality from Open-Meteo, proxies all AI calls server-side via `@google/genai`, and falls back deterministically to a rule-based engine whenever `GEMINI_API_KEY` is absent or upstream Gemini fails.
- **Frontend (Vanilla ES Modules + Semantic HTML5 + CSS Custom Properties):** Zero framework overhead, strict no-`innerHTML` policy (`textContent` + structured DOM builders), debounced city search, live AQI card with manual fallback, household profile form, Server-Sent Events (SSE) streamed AI plan, multi-turn follow-up chat, real-time impact calculator, EN/HI/PA i18n switcher, printable checklist, Web Speech API text-to-speech, and Light/Dark/High-Contrast themes.

```
[Browser (Vanilla ES Modules)]
   |-- GET /api/air/search?q=...       --> [Air Controller] --> [TTL Cache] --> [Open-Meteo Geocoding API]
   |-- GET /api/air?city=...           --> [Air Controller] --> [TTL Cache] --> [Open-Meteo Air Quality API]
   |-- POST /api/plan (SSE / JSON)     --> [AI Controller]  --> [Prompt Guard + Cache] --> [Gemini API (@google/genai)]
   |                                                                                    \-> [Rule Engine Fallback]
   |-- POST /api/chat (SSE / JSON)     --> [AI Controller]  --> [Prompt Guard] --> [Gemini API / Rule Engine Fallback]
   |-- POST /api/impact                --> [Impact Controller] --> [Impact Calculator]
   |-- GET /api/health                 --> [Health Controller]
```

## 2. Folder Structure

```
smogwise/
├── .github/workflows/ci.yml
├── docs/
│   └── PLAN.md
├── public/
│   ├── css/
│   │   └── styles.css
│   ├── i18n/
│   │   ├── en.json
│   │   ├── hi.json
│   │   └── pa.json
│   ├── js/
│   │   ├── api.js
│   │   ├── app.js
│   │   ├── dom.js
│   │   ├── i18n.js
│   │   ├── renderers.js
│   │   ├── speech.js
│   │   └── theme.js
│   └── index.html
├── src/
│   ├── config/
│   │   ├── constants.js
│   │   └── env.js
│   ├── controllers/
│   │   ├── airController.js
│   │   ├── healthController.js
│   │   ├── impactController.js
│   │   └── planController.js
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   ├── rateLimiter.js
│   │   └── security.js
│   ├── prompts/
│   │   └── smogPrompts.js
│   ├── routes/
│   │   ├── airRoutes.js
│   │   ├── apiRoutes.js
│   │   ├── healthRoutes.js
│   │   ├── impactRoutes.js
│   │   └── planRoutes.js
│   ├── services/
│   │   ├── airQualityService.js
│   │   ├── geminiService.js
│   │   ├── impactService.js
│   │   └── ruleEngineService.js
│   ├── utils/
│   │   ├── aqi.js
│   │   ├── cache.js
│   │   ├── errors.js
│   │   ├── logger.js
│   │   ├── promptGuard.js
│   │   └── validators.js
│   ├── app.js
│   └── server.js
├── tests/
│   ├── a11y/
│   │   └── accessibility.test.js
│   ├── integration/
│   │   ├── airRoutes.test.js
│   │   ├── healthRoutes.test.js
│   │   ├── impactRoutes.test.js
│   │   ├── planAndChatRoutes.test.js
│   │   └── securityMiddleware.test.js
│   └── unit/
│       ├── aqi.test.js
│       ├── cache.test.js
│       ├── frontendDom.test.js
│       ├── impactService.test.js
│       ├── promptGuard.test.js
│       ├── ruleEngineService.test.js
│       └── validators.test.js
├── .dockerignore
├── .env.example
├── .gitignore
├── .prettierrc
├── CONTRIBUTING.md
├── Dockerfile
├── LICENSE
├── README.md
├── eslint.config.js
├── jest.config.js
└── package.json
```

## 3. API Contracts

### `GET /api/health`

- **200 OK:** `{ status: "ok", geminiConfigured: boolean, uptimeSeconds: number, timestamp: string }`

### `GET /api/air/search?q=<query>`

- **Query:** `q` (string, 2..80 chars)
- **200 OK:** `{ results: Array<{ name, admin1, country, latitude, longitude, label }> }`
- **400 Bad Request:** `{ error: { code: "VALIDATION_ERROR", message, details } }`

### `GET /api/air?city=<name>` OR `GET /api/air?lat=<num>&lon=<num>&name=<optional>`

- **200 OK:**
  ```json
  {
    "location": { "name": "Delhi", "country": "India", "latitude": 28.65, "longitude": 77.23 },
    "air": {
      "pm25": 168.4,
      "pm10": 265.0,
      "usAqi": 218,
      "europeanAqi": 135,
      "category": {
        "key": "very_unhealthy",
        "label": "Very Unhealthy",
        "color": "#8f3f97",
        "icon": "mask-alert",
        "meaning": "..."
      },
      "cigarettesPerDay": 7.65,
      "whoAnnualMultiple": 33.7,
      "whoDailyMultiple": 11.2,
      "observedAt": "2026-11-26T05:00",
      "source": "open-meteo",
      "cached": false
    }
  }
  ```
- **502 Bad Gateway:** When Open-Meteo fails or times out (frontend switches gracefully to manual AQI/PM2.5 input).

### `POST /api/plan`

- **Body:** `{ location: { name, country?, latitude?, longitude? }, air: { pm25?, usAqi?, pm10? }, profile: HouseholdProfile, language: "en"|"hi"|"pa", stream?: boolean }`
- **Response:**
  - If `stream: true` (or `Accept: text/event-stream`): SSE events `event: meta`, `event: chunk`, `event: done`, `event: error`.
  - If `stream: false`: JSON `{ source: "gemini"|"fallback", model, cached, planText, sections, disclaimer }`.
- Every recommendation includes an explicit `Impact:` line, covers winter causes (crop-residue burning, temperature inversion, traffic, biomass cooking, firecrackers), community actions, low-cost indoor hacks first, and medical escalation guidance.

### `POST /api/chat`

- **Body:** `{ message: string (1..500 chars), history: Array<{ role: "user"|"assistant", content: string }> (max 12 turns), context: { location, air, profile }, language: "en"|"hi"|"pa", stream?: boolean }`
- **Response:** SSE stream or JSON `{ source: "gemini"|"fallback", reply, disclaimer }`.

### `POST /api/impact`

- **Body:** `{ pm25?: number, usAqi?: number, alternatives: string[], commuteKmPerDay?: number, householdSize?: number }`
- **200 OK:** `{ pm25, usAqi, cigarettesPerDay, whoAnnualMultiple, whoDailyMultiple, annualCo2SavedKg, monthlyCo2SavedKg, breakdown: Array<{ id, label, annualCo2SavedKg, explanation }>, caveats: string[] }`

## 4. Test Plan

- **Unit Tests:**
  - `aqi.test.js`: US EPA PM2.5 <-> AQI piecewise linear breakpoints, category classification, boundary clamping, invalid input rejection.
  - `impactService.test.js`: Cigarettes-equivalent (`22 µg/m³` rule), WHO annual (`5 µg/m³`) & 24h (`15 µg/m³`) multiples, CO₂ savings per alternative, hedged caveats.
  - `ruleEngineService.test.js`: Output structure for all severity bands, vulnerable household profiles (asthma, elderly, pregnancy, children, outdoor workers, low budget, biomass cooking), presence of `Impact:` lines, winter causes, community actions, medical disclaimer, EN/HI/PA support.
  - `validators.test.js`: Valid/invalid payloads across `/air`, `/plan`, `/chat`, `/impact`, sanitisation edge cases.
  - `cache.test.js`: TTL expiration, LRU/max-size eviction, key isolation.
  - `promptGuard.test.js`: Control char stripping, length caps, injection detection, safe delimiter wrapping.
  - `frontendDom.test.js`: Safe DOM helper (`textContent` immunity against XSS payloads), i18n lookup/fallback, plan parser.
- **Integration Tests (Supertest, mocked upstream fetch & Gemini):**
  - `healthRoutes.test.js`, `airRoutes.test.js`, `impactRoutes.test.js`, `planAndChatRoutes.test.js`, `securityMiddleware.test.js`.
  - Covers 200 success, 400 validation errors, 413 payload limits, 429 rate limits, 502 upstream failure, Gemini fallback when API key missing or SDK throws, SSE streaming responses, CSP/Helmet headers, CORS allow-list.
- **Accessibility Tests (`jest-axe` + `jsdom`):**
  - Validates `public/index.html` and rendered states against WCAG 2.1 AA rules with zero axe violations.
- **Coverage Enforcement:** >= 85% across branches, functions, lines, statements in `jest.config.js`.
