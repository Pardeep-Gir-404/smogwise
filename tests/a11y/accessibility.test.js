import fs from 'node:fs';
import path from 'node:path';
import jestAxe from 'jest-axe';
import { JSDOM } from 'jsdom';

const { axe, toHaveNoViolations } = jestAxe;
expect.extend(toHaveNoViolations);

describe('WCAG 2.1 AA Accessibility (jest-axe)', () => {
  const html = fs.readFileSync(path.resolve('public/index.html'), 'utf8');

  test('static document has zero axe accessibility violations', async () => {
    const dom = new JSDOM(html);
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    const results = await axe(dom.window.document.documentElement);
    expect(results).toHaveNoViolations();
  });

  test('dynamically rendered AQI card, plan checklist, chat log, and impact results have zero axe violations', async () => {
    const dom = new JSDOM(html, { url: 'http://localhost:8080/' });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;

    const { renderAirCard, renderChatLog, renderImpactResults, renderPlanOutput } =
      await import('../../public/js/renderers.js');

    renderAirCard(document.getElementById('air-status'), {
      location: { name: 'Delhi', country: 'India' },
      air: {
        pm25: 190,
        pm10: 270,
        usAqi: 240,
        cigarettesPerDay: 8.64,
        whoAnnualMultiple: 38,
        source: 'open-meteo',
        cached: false,
        category: {
          key: 'very_unhealthy',
          label: 'Very Unhealthy',
          icon: 'siren',
          meaning: 'High winter smog exposure.',
        },
      },
    });

    renderPlanOutput(
      document.getElementById('plan-output'),
      '## Morning Routine\n- Keep children indoors before 10 AM\n  Impact: Cuts morning exposure ~40%.'
    );
    document.body.dataset.aqiBand = 'very_unhealthy';
    document.getElementById('medical-urgent-alert').classList.remove('hidden');

    renderChatLog(document.getElementById('chat-log'), [
      { role: 'user', content: 'Are cloth masks useful?' },
      { role: 'assistant', content: 'Prefer snug N95 masks. Impact: Blocks ~95% PM2.5.' },
    ]);

    renderImpactResults(document.getElementById('impact-results'), {
      cigarettesPerDay: 8.64,
      whoAnnualMultiple: 38,
      whoDailyMultiple: 12.7,
      annualCo2SavedKg: 600,
      monthlyCo2SavedKg: 50,
      breakdown: [
        {
          label: 'Metro / carpool',
          annualCo2SavedKg: 420,
          explanation: 'Cuts tailpipe emissions.',
        },
      ],
      caveats: ['Hedged planning estimates.'],
    });

    const results = await axe(document.documentElement);
    expect(results).toHaveNoViolations();
  });
});
