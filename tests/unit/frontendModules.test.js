import fs from 'node:fs';
import path from 'node:path';
import { jest } from '@jest/globals';
import { JSDOM } from 'jsdom';

const htmlContent = fs.readFileSync(path.resolve('public/index.html'), 'utf8');

function setupDomGlobals() {
  const dom = new JSDOM(htmlContent, { url: 'http://localhost:8080/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.TextDecoder = TextDecoder;
  globalThis.TextEncoder = TextEncoder;
  return dom;
}

describe('Frontend ES modules (JSDOM)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('dom.js safely builds elements using textContent (no XSS injection)', async () => {
    setupDomGlobals();
    const { clearElement, createAqiIcon, el } = await import('../../public/js/dom.js');

    const payload = '<img src=x onerror=alert(1)>';
    const node = el('div', { className: 'box', text: payload, dataset: { role: 'test' } });
    expect(node.textContent).toBe(payload);
    expect(node.querySelector('img')).toBeNull();
    expect(node.dataset.role).toBe('test');

    const svg = createAqiIcon('leaf');
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.querySelector('path')).not.toBeNull();

    const { useIcon } = await import('../../public/js/dom.js');
    const spriteIcon = useIcon('icon-pm25', 'metric-icon');
    expect(spriteIcon.querySelector('use').getAttribute('href')).toBe('#icon-pm25');

    const parent = el('section', {}, [node, 'extra']);
    clearElement(parent);
    expect(parent.children).toHaveLength(0);
  });

  test('theme.js resolves Night Haze dark default and switches themes cleanly', async () => {
    setupDomGlobals();
    const { applyTheme, resolveInitialTheme } = await import('../../public/js/theme.js');

    window.matchMedia = jest.fn().mockReturnValue({ matches: false });
    expect(resolveInitialTheme()).toBe('dark');

    expect(applyTheme('light')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(resolveInitialTheme()).toBe('light');

    expect(applyTheme('invalid-theme')).toBe('dark');
  });

  test('i18n.js loads dictionary, translates DOM, and updates html lang attribute', async () => {
    setupDomGlobals();
    const { getCurrentLanguage, loadLanguage, t } = await import('../../public/js/i18n.js');

    const hiDict = JSON.parse(fs.readFileSync(path.resolve('public/i18n/hi.json'), 'utf8'));
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => hiDict,
    });

    await loadLanguage('hi', fetchMock);
    expect(getCurrentLanguage()).toBe('hi');
    expect(document.documentElement.getAttribute('lang')).toBe('hi');
    expect(t('searchButton')).toBe(hiDict.searchButton);
    expect(document.querySelector('[data-i18n="searchButton"]').textContent).toBe(
      hiDict.searchButton
    );
  });

  test('renderers.js renders AQI hero card, skeleton loader, plan cards, chat, and impact results', async () => {
    setupDomGlobals();
    const {
      renderAirCard,
      renderChatLog,
      renderImpactResults,
      renderPlanOutput,
      renderSkeletonLoader,
    } = await import('../../public/js/renderers.js');

    const airContainer = document.getElementById('air-status');
    renderSkeletonLoader(airContainer, 'Loading air');
    expect(airContainer.querySelector('.skeleton-stack')).not.toBeNull();

    renderAirCard(airContainer, {
      location: { name: 'Delhi', country: 'India' },
      air: {
        pm25: 180,
        pm10: 250,
        usAqi: 230,
        cigarettesPerDay: 8.18,
        whoAnnualMultiple: 36,
        source: 'open-meteo',
        cached: false,
        category: {
          key: 'very_unhealthy',
          label: 'Very Unhealthy',
          icon: 'siren',
          meaning: 'Severe winter smog.',
        },
      },
    });
    expect(airContainer.textContent).toContain('Delhi, India');
    expect(airContainer.querySelector('.aqi-hero-number').textContent).toBe('230');
    expect(airContainer.querySelector('.aqi-ring').getAttribute('aria-label')).toContain('230');

    const planContainer = document.getElementById('plan-output');
    renderPlanOutput(
      planContainer,
      [
        '# Title',
        '## Morning Routine',
        '- Wet mop floors',
        '  Impact: Cuts dust 30%.',
        '## School & Work Commute',
        '- Wear N95',
        '## Evening Routine',
        '- Seal windows',
        '## Indoor Air Hacks',
        '- Avoid incense',
        '## Greener Alternatives',
        '- Metro commute',
        '## Community Actions',
        '- Carpool',
        '## Your Impact',
        '- Summary',
        '## Medical Disclaimer',
        '- See doctor',
      ].join('\n')
    );
    expect(planContainer.querySelectorAll('.plan-section-card')).toHaveLength(8);
    expect(planContainer.querySelector('.plan-section-card--morning')).not.toBeNull();
    expect(planContainer.querySelector('.impact-callout').textContent).toContain('Impact:');

    const chatLog = document.getElementById('chat-log');
    renderChatLog(chatLog, []);
    expect(chatLog.querySelector('.placeholder-text')).not.toBeNull();
    renderChatLog(chatLog, [
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Wear N95.' },
    ]);
    expect(chatLog.querySelectorAll('.chat-bubble')).toHaveLength(2);

    const impactContainer = document.getElementById('impact-results');
    renderImpactResults(impactContainer, {
      cigarettesPerDay: 5,
      whoAnnualMultiple: 22,
      whoDailyMultiple: 7.3,
      annualCo2SavedKg: 420,
      monthlyCo2SavedKg: 35,
      breakdown: [{ label: 'Metro', annualCo2SavedKg: 420, explanation: 'Saves CO2.' }],
      caveats: ['Hedged estimate.'],
    });
    expect(impactContainer.textContent).toContain('420 kg');
  });

  test('speech.js handles supported and unsupported speechSynthesis gracefully', async () => {
    setupDomGlobals();
    const { isSpeechSupported, speakPlan, stopSpeech, togglePauseSpeech } =
      await import('../../public/js/speech.js');

    expect(isSpeechSupported()).toBe(false);
    expect(togglePauseSpeech()).toBe('idle');
    stopSpeech();

    const speakMock = jest.fn();
    const cancelMock = jest.fn();
    const pauseMock = jest.fn();
    const resumeMock = jest.fn();

    window.SpeechSynthesisUtterance = function Utterance(text) {
      this.text = text;
    };
    window.speechSynthesis = {
      speak: speakMock,
      cancel: cancelMock,
      pause: pauseMock,
      resume: resumeMock,
      speaking: true,
      paused: false,
    };

    expect(isSpeechSupported()).toBe(true);
    speakPlan('## Heading\n- Action', 'en');
    expect(cancelMock).toHaveBeenCalled();
    expect(speakMock).toHaveBeenCalled();
    expect(togglePauseSpeech()).toBe('paused');
    window.speechSynthesis.paused = true;
    expect(togglePauseSpeech()).toBe('resumed');
    stopSpeech();
  });

  test('api.js handles JSON and SSE stream endpoints cleanly', async () => {
    setupDomGlobals();
    const { calculateImpactApi, fetchAirApi, searchCitiesApi, sendChatApi, streamPlanApi } =
      await import('../../public/js/api.js');

    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ results: [{ name: 'Delhi' }] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ location: { name: 'Delhi' } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ reply: 'Use N95.' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ annualCo2SavedKg: 300 }) });

    const cities = await searchCitiesApi('Delhi');
    expect(cities).toHaveLength(1);
    const air = await fetchAirApi({ city: 'Delhi' });
    expect(air.location.name).toBe('Delhi');
    const chat = await sendChatApi({ message: 'Hi' });
    expect(chat.reply).toBe('Use N95.');
    const impact = await calculateImpactApi({ pm25: 100 });
    expect(impact.annualCo2SavedKg).toBe(300);

    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ location: { name: 'Coords' } }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: 'Bad request' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ planText: 'JSON plan', source: 'fallback' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({}),
      });

    const coordAir = await fetchAirApi({ lat: 28.6, lon: 77.2, name: 'Coords' });
    expect(coordAir.location.name).toBe('Coords');
    await expect(searchCitiesApi('X')).rejects.toThrow('Bad request');

    let jsonPlanText = '';
    await streamPlanApi(
      { location: { name: 'Delhi' }, air: { pm25: 120 }, profile: {} },
      { onChunk: (txt) => (jsonPlanText = txt), onDone: () => {} }
    );
    expect(jsonPlanText).toBe('JSON plan');
    await expect(
      streamPlanApi({ location: { name: 'Delhi' }, air: { pm25: 120 }, profile: {} }, {})
    ).rejects.toThrow('Plan request failed');

    // SSE error event inside stream + i18n error branch + dark/high-contrast matchMedia
    const encoder2 = new TextEncoder();
    const errStream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder2.encode('event: error\ndata: {"message":"Stream aborted"}\n\n'));
        controller.close();
      },
    });
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'text/event-stream' }),
      body: errStream,
    });
    await expect(
      streamPlanApi({ location: { name: 'Delhi' }, air: { pm25: 120 }, profile: {} }, {})
    ).rejects.toThrow('Stream aborted');

    const { loadLanguage } = await import('../../public/js/i18n.js');
    await expect(loadLanguage('en', jest.fn().mockResolvedValue({ ok: false }))).rejects.toThrow(
      'Failed to load translations'
    );

    const { resolveInitialTheme } = await import('../../public/js/theme.js');
    localStorage.clear();
    window.matchMedia = jest.fn((q) => ({ matches: q.includes('prefers-contrast') }));
    expect(resolveInitialTheme()).toBe('high-contrast');
    window.matchMedia = jest.fn((q) => ({ matches: q.includes('prefers-color-scheme') }));
    expect(resolveInitialTheme()).toBe('light');

    const { animateCountUp } = await import('../../public/js/renderers.js');
    const counter = document.createElement('span');
    window.requestAnimationFrame = jest.fn((cb) => cb(performance.now() + 1000));
    window.matchMedia = jest.fn().mockReturnValue({ matches: false });
    animateCountUp(counter, 188);
    expect(counter.textContent).toBe('188');

    // Mock SSE stream response
    const encoder = new TextEncoder();
    const sseBody = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('event: chunk\ndata: {"text":"Hello "}\n\n'));
        controller.enqueue(encoder.encode('event: done\ndata: {"source":"fallback"}\n\n'));
        controller.close();
      },
    });
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'text/event-stream' }),
      body: sseBody,
    });

    let collected = '';
    let doneMeta = null;
    await streamPlanApi(
      { location: { name: 'Delhi' }, air: { pm25: 120 }, profile: {} },
      {
        onChunk: (txt) => {
          collected += txt;
        },
        onDone: (meta) => {
          doneMeta = meta;
        },
      }
    );
    expect(collected).toBe('Hello ');
    expect(doneMeta.source).toBe('fallback');
  });
});
