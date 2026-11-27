import fs from 'node:fs';
import path from 'node:path';
import { jest } from '@jest/globals';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync(path.resolve('public/index.html'), 'utf8');
const enDict = JSON.parse(fs.readFileSync(path.resolve('public/i18n/en.json'), 'utf8'));

describe('Frontend app.js orchestration (JSDOM)', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('wires city search, manual fallback, plan streaming, TTS, print, chat, impact, and settings', async () => {
    const dom = new JSDOM(html, { url: 'http://localhost:8080/' });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.localStorage = dom.window.localStorage;
    globalThis.Headers = Headers;
    globalThis.TextDecoder = TextDecoder;
    globalThis.TextEncoder = TextEncoder;

    dom.window.matchMedia = jest.fn().mockReturnValue({ matches: false });
    dom.window.print = jest.fn();
    let ioCallback = null;
    dom.window.IntersectionObserver = class MockObserver {
      constructor(cb) {
        ioCallback = cb;
      }
      observe(target) {
        ioCallback?.([{ isIntersecting: true, target }]);
      }
    };
    Object.defineProperty(dom.window.navigator, 'clipboard', {
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    globalThis.navigator = dom.window.navigator;
    dom.window.SpeechSynthesisUtterance = function Utterance(text) {
      this.text = text;
    };
    dom.window.speechSynthesis = {
      speak: jest.fn(),
      cancel: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
      speaking: true,
      paused: false,
    };

    const airPayload = {
      location: { name: 'Delhi', country: 'India', latitude: 28.65, longitude: 77.23 },
      air: {
        pm25: 165,
        pm10: 250,
        usAqi: 215,
        cigarettesPerDay: 7.5,
        whoAnnualMultiple: 33,
        source: 'open-meteo',
        cached: false,
        category: {
          key: 'very_unhealthy',
          label: 'Very Unhealthy',
          icon: 'siren',
          meaning: 'Health alert.',
        },
      },
    };

    const impactPayload = {
      cigarettesPerDay: 7.5,
      whoAnnualMultiple: 33,
      whoDailyMultiple: 11,
      annualCo2SavedKg: 600,
      monthlyCo2SavedKg: 50,
      breakdown: [{ label: 'Metro', annualCo2SavedKg: 420, explanation: 'Lower CO2.' }],
      caveats: ['Hedged estimate.'],
    };

    globalThis.fetch = jest.fn(async (url) => {
      const target = String(url);
      if (target.includes('/i18n/')) {
        return { ok: true, json: async () => enDict };
      }
      if (target.includes('/api/air/search')) {
        return {
          ok: true,
          json: async () => ({
            results: [
              { name: 'Delhi', label: 'Delhi, Delhi, India', latitude: 28.65, longitude: 77.23 },
            ],
          }),
        };
      }
      if (target.includes('/api/air?')) {
        return { ok: true, json: async () => airPayload };
      }
      if (target.includes('/api/impact')) {
        return { ok: true, json: async () => impactPayload };
      }
      if (target.includes('/api/plan')) {
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(
              encoder.encode(
                'event: chunk\ndata: {"text":"## 1. Routine\\n- Stay indoors\\n  Impact: Cuts PM2.5."}\n\n'
              )
            );
            controller.enqueue(encoder.encode('event: done\ndata: {"source":"fallback"}\n\n'));
            controller.close();
          },
        });
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'text/event-stream' }),
          body: stream,
        };
      }
      if (target.includes('/api/chat')) {
        return { ok: true, json: async () => ({ reply: 'Use N95 mask. Impact: 95% block.' }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    await import('../../public/js/app.js');
    document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
    await new Promise((r) => setTimeout(r, 40));

    // Theme & language switchers
    const themeSelect = document.getElementById('theme-select');
    themeSelect.value = 'high-contrast';
    themeSelect.dispatchEvent(new dom.window.Event('change'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('high-contrast');

    const langSelect = document.getElementById('language-select');
    langSelect.value = 'hi';
    langSelect.dispatchEvent(new dom.window.Event('change'));
    await new Promise((r) => setTimeout(r, 20));

    // Sample household button & AQI-reactive body attribute
    document.getElementById('sample-household-btn').click();
    await new Promise((r) => setTimeout(r, 40));
    expect(document.getElementById('chip-children').checked).toBe(true);
    expect(document.getElementById('chip-breathing').checked).toBe(true);
    expect(document.body.dataset.aqiBand).toBe('very_unhealthy');
    expect(document.getElementById('medical-urgent-alert').classList.contains('hidden')).toBe(
      false
    );

    // Check urgent banner reacts to chip-infant/chip-elderly/chip-heart on Good AQI
    document.getElementById('manual-pm25-input').value = '5';
    document.getElementById('manual-aqi-input').value = '25';
    document.getElementById('manual-aqi-panel').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 20));
    document.getElementById('chip-breathing').checked = false;
    document.getElementById('chip-heart').checked = true;
    document.getElementById('chip-heart').dispatchEvent(new dom.window.Event('change'));
    expect(document.getElementById('medical-urgent-alert').classList.contains('hidden')).toBe(
      false
    );

    // Back-to-top button reacts to scroll position
    Object.defineProperty(dom.window, 'scrollY', { value: 400, configurable: true });
    dom.window.dispatchEvent(new dom.window.Event('scroll'));
    expect(document.getElementById('back-to-top-btn').classList.contains('is-visible')).toBe(true);

    // Stepper navigation click
    document.querySelector('.step-pill[data-step="section-plan"]').click();
    expect(
      document.querySelector('.step-pill[data-step="section-plan"]').getAttribute('aria-current')
    ).toBe('step');

    // Quick city chip click
    document.querySelector('.btn-chip[data-city="Delhi"]').click();
    await new Promise((r) => setTimeout(r, 40));
    expect(document.getElementById('air-status').textContent).toContain('Delhi, India');

    // Manual AQI toggle & submit
    document.getElementById('toggle-manual-btn').click();
    document.getElementById('manual-pm25-input').value = '99';
    document.getElementById('manual-aqi-panel').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 30));
    expect(document.getElementById('air-status').textContent).toContain('99');

    // City search submit
    const searchInput = document.getElementById('city-search-input');
    searchInput.value = 'Delhi';
    document.getElementById('city-search-form').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 30));

    // Plan generation via SSE
    document.getElementById('profile-form').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 50));
    expect(document.getElementById('plan-output').textContent).toContain('Stay indoors');
    expect(document.getElementById('plan-source-badge').textContent).toBe('Offline rules');

    // Speech, copy & print controls
    document.getElementById('tts-play-btn').click();
    document.getElementById('tts-pause-btn').click();
    document.getElementById('tts-stop-btn').click();
    document.getElementById('copy-plan-btn').click();
    await new Promise((r) => setTimeout(r, 15));
    expect(dom.window.navigator.clipboard.writeText).toHaveBeenCalled();
    expect(document.getElementById('toast-region').classList.contains('hidden')).toBe(false);
    document.getElementById('print-plan-btn').click();
    expect(dom.window.print).toHaveBeenCalled();

    // Chat send & clear
    document.getElementById('chat-input').value = 'What mask?';
    document.getElementById('chat-form').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 30));
    expect(document.getElementById('chat-log').textContent).toContain('Use N95 mask');

    document.getElementById('chat-clear-btn').click();
    expect(document.getElementById('chat-log').querySelectorAll('.chat-bubble')).toHaveLength(0);

    // Impact submit
    document.getElementById('impact-form').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 30));
    expect(document.getElementById('impact-results').textContent).toContain('600 kg');

    // Validation & suggestion flows
    searchInput.value = 'a';
    searchInput.dispatchEvent(new dom.window.Event('input'));
    document.getElementById('city-search-form').dispatchEvent(new dom.window.Event('submit'));
    expect(document.getElementById('global-alert').textContent).toContain('at least 2 characters');

    searchInput.value = 'Del';
    searchInput.dispatchEvent(new dom.window.Event('input'));
    await new Promise((r) => setTimeout(r, 360));
    const suggestionBtn = document.querySelector('#city-suggestions .suggestion-btn');
    expect(suggestionBtn).not.toBeNull();
    suggestionBtn.click();
    await new Promise((r) => setTimeout(r, 30));

    // Manual US AQI only + invalid manual submit
    document.getElementById('manual-pm25-input').value = '';
    document.getElementById('manual-aqi-input').value = '310';
    document.getElementById('manual-aqi-panel').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 30));
    expect(document.getElementById('air-status').textContent).toContain('Hazardous');

    document.getElementById('manual-aqi-input').value = '';
    document.getElementById('manual-aqi-panel').dispatchEvent(new dom.window.Event('submit'));
    expect(document.getElementById('global-alert').textContent).toContain('valid PM2.5');
  });

  test('auto-opens manual AQI panel when upstream air lookup fails', async () => {
    const dom = new JSDOM(html, { url: 'http://localhost:8080/' });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.localStorage = dom.window.localStorage;
    dom.window.matchMedia = jest.fn().mockReturnValue({ matches: true });

    globalThis.fetch = jest.fn(async (url) => {
      if (String(url).includes('/i18n/')) {
        return { ok: true, json: async () => enDict };
      }
      if (String(url).includes('/api/air')) {
        return {
          ok: false,
          status: 502,
          json: async () => ({ error: { message: 'Open-Meteo unavailable' } }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          cigarettesPerDay: 5,
          whoAnnualMultiple: 22,
          whoDailyMultiple: 7.3,
          annualCo2SavedKg: 0,
          monthlyCo2SavedKg: 0,
          breakdown: [],
          caveats: [],
        }),
      };
    });

    await import('../../public/js/app.js');
    document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
    await new Promise((r) => setTimeout(r, 30));

    document.getElementById('city-search-input').value = 'Delhi';
    document.getElementById('city-search-form').dispatchEvent(new dom.window.Event('submit'));
    await new Promise((r) => setTimeout(r, 40));

    expect(document.getElementById('manual-aqi-panel').classList.contains('hidden')).toBe(false);
    expect(document.getElementById('global-alert').textContent).toContain('Open-Meteo unavailable');
  });
});
