import { clearElement, createAqiIcon, el } from './dom.js';
import { t } from './i18n.js';

function metricTile(label, value) {
  return el('div', { className: 'metric-tile' }, [
    el('span', { className: 'metric-label', text: label }),
    el('span', { className: 'metric-value', text: value }),
  ]);
}

function createGaugeElement(air) {
  const capped = Math.min(500, Math.max(0, Number(air.usAqi) || 0));
  const bar = el('progress', {
    className: `aqi-gauge-bar aqi-gauge-bar--${air.category.key}`,
    max: '500',
    value: String(capped),
    'aria-label': `US AQI ${air.usAqi} out of 500`,
  });
  const scale = el('div', { className: 'aqi-gauge-scale' }, [
    el('span', { text: '0 Good' }),
    el('span', { text: '150 Unhealthy' }),
    el('span', { text: '300+ Hazardous' }),
  ]);
  return el('div', { className: 'aqi-gauge-wrap' }, [bar, scale]);
}

/**
 * Renders an accessible skeleton loader while fetching live data or streaming plans.
 *
 * @param {Element} container Target container element.
 * @param {string} label Accessible status description.
 */
export function renderSkeletonLoader(container, label) {
  clearElement(container);
  container.appendChild(
    el('div', { className: 'skeleton-stack', role: 'status', 'aria-label': label }, [
      el('div', { className: 'skeleton-line skeleton-line--title' }),
      el('div', { className: 'skeleton-line' }),
      el('div', { className: 'skeleton-line skeleton-line--short' }),
    ])
  );
}

/**
 * Renders the AQI hero card with big number, category icon+text, CSS gauge, and 3 stat tiles.
 *
 * @param {Element} container Target container element.
 * @param {object} data `{ location, air }` payload.
 */
export function renderAirCard(container, { location, air }) {
  clearElement(container);

  const badge = el('span', { className: `aqi-badge aqi-badge--${air.category.key}` }, [
    createAqiIcon(air.category.icon),
    el('span', { text: air.category.label }),
  ]);

  const header = el('div', { className: 'air-card-header' }, [
    el('h3', {
      className: 'air-city-title',
      text: location.country ? `${location.name}, ${location.country}` : location.name,
    }),
    badge,
  ]);

  const heroRow = el('div', { className: 'aqi-hero-row' }, [
    el('span', { className: 'aqi-hero-number', text: String(air.usAqi) }),
    el('span', { className: 'muted-label', text: t('metricUsAqi', 'US AQI') }),
  ]);

  const stats = el('div', { className: 'metrics-grid' }, [
    metricTile(t('metricPm25', 'PM2.5'), `${air.pm25} ug/m3`),
    metricTile(t('metricCigs', 'Cigarettes / day eq.'), `~${air.cigarettesPerDay}`),
    metricTile(t('metricWho', 'WHO annual guideline'), `${air.whoAnnualMultiple}x`),
  ]);

  const pm10Note = air.pm10 !== null && air.pm10 !== undefined ? ` · PM10 ${air.pm10} ug/m3` : '';
  const sourceNote = el('p', {
    className: 'muted-label',
    text: `Source: ${air.source === 'manual' ? 'Manual entry' : 'Open-Meteo live reading'}${air.cached ? ' (cached)' : ''}${pm10Note}`,
  });

  container.appendChild(
    el('article', { className: 'air-hero-card' }, [
      header,
      heroRow,
      createGaugeElement(air),
      stats,
      el('p', { text: air.category.meaning }),
      sourceNote,
    ])
  );
}

function buildPlanSectionCard(title, items) {
  const list = el('ul', { className: 'plan-checklist' });
  for (const item of items) {
    const bodyChildren = [el('div', { text: item.text })];
    if (item.impact) {
      bodyChildren.push(el('div', { className: 'impact-callout', text: item.impact }));
    }
    list.appendChild(
      el('li', { className: 'plan-item' }, [
        el('input', { type: 'checkbox', 'aria-label': item.text.slice(0, 80) }),
        el('div', { className: 'plan-item-body' }, bodyChildren),
      ])
    );
  }
  return el('article', { className: 'plan-section-card' }, [el('h3', { text: title }), list]);
}

function parsePlanSections(planText) {
  const sections = [];
  let banner = '';
  let current = null;

  for (const rawLine of String(planText || '').split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    if (line.startsWith('# ') && !line.startsWith('## ')) {
      banner = line.slice(2).replace(/\*\*/g, '');
    } else if (line.startsWith('## ')) {
      current = { title: line.slice(3).replace(/\*\*/g, ''), items: [], notes: [] };
      sections.push(current);
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!current) {
        current = { title: 'Action Steps', items: [], notes: [] };
        sections.push(current);
      }
      current.items.push({ text: line.slice(2).replace(/\*\*/g, ''), impact: '' });
    } else if (/^(impact:|प्रभाव|ਪ੍ਰਭਾਵ)/i.test(line) && current?.items.length) {
      current.items[current.items.length - 1].impact = line.replace(/\*\*/g, '');
    } else if (current) {
      current.notes.push(line.replace(/\*\*/g, ''));
    }
  }
  return { banner, sections };
}

/**
 * Renders the generated plan as separate section cards with checkboxes and Impact callouts.
 *
 * @param {Element} container Target plan container.
 * @param {string} planText Raw markdown-lite plan text.
 */
export function renderPlanOutput(container, planText) {
  clearElement(container);
  const { banner, sections } = parsePlanSections(planText);

  if (banner) {
    container.appendChild(el('p', { className: 'plan-banner-title', text: banner }));
  }

  const grid = el('div', { className: 'plan-cards-grid' });
  for (const section of sections) {
    const card = buildPlanSectionCard(section.title, section.items);
    for (const note of section.notes) {
      card.appendChild(el('p', { className: 'muted-label', text: note }));
    }
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

/**
 * Renders chat message history safely into `#chat-log`.
 *
 * @param {Element} container Chat log container.
 * @param {Array<{ role: string, content: string }>} history Chat history.
 */
export function renderChatLog(container, history) {
  clearElement(container);
  if (history.length === 0) {
    container.appendChild(
      el('p', {
        className: 'placeholder-text',
        text: t(
          'chatPlaceholderText',
          'Ask about masks for kids, DIY box-fan filters, school commutes, or biomass smoke.'
        ),
      })
    );
    return;
  }

  for (const turn of history) {
    const roleClass = turn.role === 'user' ? 'chat-bubble--user' : 'chat-bubble--assistant';
    container.appendChild(el('div', { className: `chat-bubble ${roleClass}`, text: turn.content }));
  }
  container.scrollTop = container.scrollHeight;
}

/**
 * Renders impact calculation metrics and breakdown cards.
 *
 * @param {Element} container Target container.
 * @param {object} result Response from `/api/impact`.
 */
export function renderImpactResults(container, result) {
  clearElement(container);

  const summaryGrid = el('div', { className: 'metrics-grid' }, [
    metricTile('Cigarettes / day eq.', `~${result.cigarettesPerDay}`),
    metricTile('WHO annual (5 ug/m3)', `${result.whoAnnualMultiple}x`),
    metricTile('WHO 24h (15 ug/m3)', `${result.whoDailyMultiple}x`),
    metricTile('Est. CO2 saved / year', `~${result.annualCo2SavedKg} kg`),
    metricTile('Est. CO2 saved / month', `~${result.monthlyCo2SavedKg} kg`),
  ]);

  const wrapper = el('div', { className: 'air-hero-card' }, [summaryGrid]);

  if (Array.isArray(result.breakdown) && result.breakdown.length > 0) {
    const list = el(
      'ul',
      { className: 'impact-breakdown-list' },
      result.breakdown.map((item) =>
        el('li', { className: 'impact-breakdown-item' }, [
          el('strong', { text: `${item.label} (~${item.annualCo2SavedKg} kg CO2/yr)` }),
          el('p', { className: 'muted-label', text: item.explanation }),
        ])
      )
    );
    wrapper.appendChild(list);
  }

  if (Array.isArray(result.caveats) && result.caveats.length > 0) {
    wrapper.appendChild(
      el(
        'ul',
        { className: 'caveats-list' },
        result.caveats.map((note) => el('li', { text: note }))
      )
    );
  }
  container.appendChild(wrapper);
}
