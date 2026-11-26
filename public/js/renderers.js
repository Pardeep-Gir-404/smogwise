import { clearElement, createAqiIcon, el } from './dom.js';
import { t } from './i18n.js';

/**
 * Renders the live or manual AQI summary card without using innerHTML.
 * Never conveys AQI by colour alone (pairs icon + text badge + health meaning).
 *
 * @param {Element} container Target container element.
 * @param {object} data `{ location, air }` payload.
 */
export function renderAirCard(container, { location, air }) {
  clearElement(container);

  const badge = el('span', { className: `aqi-badge aqi-badge--${air.category.key}` }, [
    createAqiIcon(air.category.icon),
    el('span', { text: `${air.category.label} (${air.usAqi})` }),
  ]);

  const cityHeading = el('h3', {
    className: 'air-city-title',
    text: location.country ? `${location.name}, ${location.country}` : location.name,
  });

  const header = el('div', { className: 'air-card-header' }, [cityHeading, badge]);

  const metrics = el('div', { className: 'metrics-grid' }, [
    metricTile(t('metricUsAqi', 'US AQI'), String(air.usAqi)),
    metricTile(t('metricPm25', 'PM2.5'), `${air.pm25} ug/m3`),
    metricTile(
      t('metricPm10', 'PM10'),
      air.pm10 !== null && air.pm10 !== undefined ? `${air.pm10} ug/m3` : 'N/A'
    ),
    metricTile(t('metricCigs', 'Cigarettes / day eq.'), `~${air.cigarettesPerDay}`),
    metricTile(t('metricWho', 'WHO annual guideline'), `${air.whoAnnualMultiple}x`),
  ]);

  const meaning = el('p', { text: air.category.meaning });
  const sourceNote = el('p', {
    className: 'muted-label',
    text: `Source: ${air.source === 'manual' ? 'Manual entry' : 'Open-Meteo live reading'}${air.cached ? ' (cached)' : ''}`,
  });

  container.appendChild(
    el('article', { className: 'air-card' }, [header, metrics, meaning, sourceNote])
  );
}

function metricTile(label, value) {
  return el('div', { className: 'metric-tile' }, [
    el('span', { className: 'metric-label', text: label }),
    el('span', { className: 'metric-value', text: value }),
  ]);
}

/**
 * Parses Smogwise markdown-lite text into safe DOM nodes with interactive checklist checkboxes
 * and highlighted `Impact:` callouts.
 *
 * @param {Element} container Target plan container.
 * @param {string} planText Raw plan text from Gemini or rule engine.
 */
export function renderPlanOutput(container, planText) {
  clearElement(container);
  const lines = String(planText || '').split('\n');
  let activeList = null;
  let lastBodyContainer = null;

  const flushList = () => {
    if (activeList) {
      container.appendChild(activeList);
      activeList = null;
    }
    lastBodyContainer = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushList();
      const headingText = line.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '');
      container.appendChild(el('h3', { text: headingText }));
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!activeList) {
        activeList = el('ul', { className: 'plan-checklist' });
      }
      const cleanBullet = line.slice(2).replace(/\*\*/g, '');
      const checkbox = el('input', {
        type: 'checkbox',
        'aria-label': cleanBullet.slice(0, 80),
      });
      const bodyDiv = el('div', { className: 'plan-item-body' }, [
        el('div', { text: cleanBullet }),
      ]);
      lastBodyContainer = bodyDiv;
      activeList.appendChild(el('li', { className: 'plan-item' }, [checkbox, bodyDiv]));
      continue;
    }

    if (/^(impact:|प्रभाव|ਪ੍ਰਭਾਵ)/i.test(line) && lastBodyContainer) {
      lastBodyContainer.appendChild(
        el('div', { className: 'impact-callout', text: line.replace(/\*\*/g, '') })
      );
      continue;
    }

    flushList();
    container.appendChild(el('p', { text: line.replace(/\*\*/g, '') }));
  }

  flushList();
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
    container.appendChild(
      el('div', {
        className: `chat-bubble ${roleClass}`,
        text: turn.content,
      })
    );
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

  const wrapper = el('div', { className: 'air-card' }, [summaryGrid]);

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

  if (Array.isArray(result.caveats)) {
    const caveats = el(
      'ul',
      { className: 'caveats-list' },
      result.caveats.map((note) => el('li', { text: note }))
    );
    wrapper.appendChild(caveats);
  }

  container.appendChild(wrapper);
}
