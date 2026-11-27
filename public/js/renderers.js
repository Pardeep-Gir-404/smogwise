import { clearElement, createAqiIcon, el, useIcon } from './dom.js';
import { t } from './i18n.js';

/**
 * Animates a numeric element from 0 to targetValue unless reduced motion is active.
 *
 * @param {Element} element Target text node holder.
 * @param {number} targetValue Final integer AQI value.
 */
export function animateCountUp(element, targetValue) {
  const target = Math.max(0, Math.round(Number(targetValue) || 0));
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (reduced || typeof window.requestAnimationFrame !== 'function' || target === 0) {
    element.textContent = String(target);
    return;
  }

  const start = performance.now();
  const duration = 520;
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    element.textContent = String(Math.round(target * progress));
    if (progress < 1) {
      window.requestAnimationFrame(tick);
    }
  };
  window.requestAnimationFrame(tick);
}

function metricTile(label, value, symbolId = '') {
  const labelRow = symbolId
    ? el('div', { className: 'metric-tile-head' }, [
        useIcon(symbolId),
        el('span', { className: 'metric-label', text: label }),
      ])
    : el('span', { className: 'metric-label', text: label });

  return el('div', { className: 'metric-tile' }, [
    labelRow,
    el('span', { className: 'metric-value', text: value }),
  ]);
}

function getRingStepClass(usAqi) {
  const pct = Math.min(100, Math.max(0, Math.round(((Number(usAqi) || 0) / 500) * 20) * 5));
  return `aqi-ring--p${pct}`;
}

function createAqiRing(air, badge) {
  const numberEl = el('span', { className: 'aqi-hero-number', text: String(air.usAqi) });
  const ring = el(
    'div',
    {
      className: `aqi-ring aqi-ring--${air.category.key} ${getRingStepClass(air.usAqi)}`,
      role: 'img',
      'aria-label': `US AQI ${air.usAqi} out of 500, ${air.category.label}`,
    },
    [
      el('div', { className: 'aqi-ring-inner' }, [
        numberEl,
        el('span', { className: 'aqi-ring-unit', text: t('metricUsAqi', 'US AQI') }),
      ]),
    ]
  );
  animateCountUp(numberEl, air.usAqi);

  const summary = el('div', { className: 'aqi-ring-summary' }, [
    badge,
    el('p', { text: air.category.meaning }),
  ]);

  return el('div', { className: 'aqi-ring-row' }, [ring, summary]);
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
 * Renders the AQI hero card with conic-gradient ring, category badge, and 3 icon stat tiles.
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
  ]);

  const stats = el('div', { className: 'metrics-grid' }, [
    metricTile(t('metricPm25', 'PM2.5'), `${air.pm25} ug/m3`, 'icon-pm25'),
    metricTile(
      t('metricCigs', 'Cigarettes / day eq.'),
      `~${air.cigarettesPerDay}`,
      'icon-cigarette'
    ),
    metricTile(t('metricWho', 'WHO annual guideline'), `${air.whoAnnualMultiple}x`, 'icon-who'),
  ]);

  const pm10Note = air.pm10 !== null && air.pm10 !== undefined ? ` · PM10 ${air.pm10} ug/m3` : '';
  const sourceNote = el('p', {
    className: 'muted-label',
    text: `Source: ${air.source === 'manual' ? 'Manual entry' : 'Open-Meteo live reading'}${air.cached ? ' (cached)' : ''}${pm10Note}`,
  });

  container.appendChild(
    el('article', { className: 'air-hero-card' }, [
      header,
      createAqiRing(air, badge),
      stats,
      sourceNote,
    ])
  );
}

function getSectionMeta(title) {
  const lower = title.toLowerCase();
  if (/morning|सुबह|ਸਵੇਰ/.test(lower)) return { key: 'morning', icon: 'icon-morning' };
  if (/school|commute|स्कूल|ਸਕੂਲ/.test(lower)) return { key: 'commute', icon: 'icon-commute' };
  if (/evening|शाम|ਸ਼ਾਮ/.test(lower)) return { key: 'evening', icon: 'icon-evening' };
  if (/indoor|अंदर|ਅੰਦਰ/.test(lower)) return { key: 'indoor', icon: 'icon-indoor' };
  if (/alternative|हरित|ਹਰਿਆਲੀ/.test(lower)) return { key: 'alternatives', icon: 'icon-green' };
  if (/community|सामुदायिक|ਭਾਈਚਾਰਕ/.test(lower)) return { key: 'community', icon: 'icon-community' };
  if (/impact|प्रभाव|ਪ੍ਰਭਾਵ/.test(lower)) return { key: 'impact', icon: 'icon-impact' };
  return { key: 'medical', icon: 'icon-medical' };
}

function buildPlanSectionCard(title, items) {
  const { key, icon } = getSectionMeta(title);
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
  return el('article', { className: `plan-section-card plan-section-card--${key}` }, [
    el('div', { className: 'plan-card-title-row' }, [useIcon(icon), el('h3', { text: title })]),
    list,
  ]);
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
 * Renders the generated plan as accented section cards with icons, checkboxes, and Impact callouts.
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
    metricTile('Cigarettes / day eq.', `~${result.cigarettesPerDay}`, 'icon-cigarette'),
    metricTile('WHO annual (5 ug/m3)', `${result.whoAnnualMultiple}x`, 'icon-who'),
    metricTile('WHO 24h (15 ug/m3)', `${result.whoDailyMultiple}x`, 'icon-who'),
    metricTile('Est. CO2 saved / year', `~${result.annualCo2SavedKg} kg`, 'icon-impact'),
    metricTile('Est. CO2 saved / month', `~${result.monthlyCo2SavedKg} kg`, 'icon-impact'),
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
