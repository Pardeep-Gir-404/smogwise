const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_PATHS = {
  leaf: 'M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75',
  'cloud-sun': 'M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A6 6 0 0 0 7.1 8.4 4.5 4.5 0 0 0 6.5 19Z',
  'shield-alert':
    'M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z',
  'mask-alert': 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z',
  siren: 'M12 3l9 16H3L12 3zm1 13h-2v-2h2v2zm0-4h-2V8h2v4z',
  'octagon-alert':
    'M7.86 2h8.28L22 7.86v8.28L16.14 22H7.86L2 16.14V7.86L7.86 2zM13 17h-2v-2h2v2zm0-4h-2V7h2v6z',
};

function applyAttr(node, key, value) {
  if (value === undefined || value === null || value === false) {
    return;
  }
  if (key === 'className') {
    node.className = String(value);
  } else if (key === 'text') {
    node.textContent = String(value);
  } else if (key === 'dataset' && typeof value === 'object') {
    for (const [dKey, dVal] of Object.entries(value)) {
      node.dataset[dKey] = String(dVal);
    }
  } else if (key.startsWith('on') && typeof value === 'function') {
    node.addEventListener(key.slice(2).toLowerCase(), value);
  } else if (value === true) {
    node.setAttribute(key, '');
  } else {
    node.setAttribute(key, String(value));
  }
}

/**
 * Removes all child nodes from an element safely.
 *
 * @param {Element} element Target DOM element.
 */
export function clearElement(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

/**
 * Creates a DOM element safely using `textContent` (never `innerHTML`).
 *
 * @param {string} tag HTML tag name.
 * @param {object} [attrs={}] Attributes, className, dataset, or event listeners.
 * @param {Array<Node|string>} [children=[]] Child nodes or text strings.
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    applyAttr(node, key, value);
  }
  for (const child of children) {
    if (child === undefined || child === null) {
      continue;
    }
    node.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
  }
  return node;
}

/**
 * Creates a small `<svg><use href="#..."></use></svg>` sprite reference safely.
 *
 * @param {string} symbolId ID of `<symbol>` in the inline SVG sprite.
 * @param {string} [className=''] Optional CSS class.
 * @returns {SVGElement}
 */
export function useIcon(symbolId, className = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) {
    svg.setAttribute('class', className);
  }
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.appendChild(use);
  return svg;
}

/**
 * Creates an accessible inline SVG icon without innerHTML.
 *
 * @param {string} iconName Icon identifier from AQI category.
 * @returns {SVGElement}
 */
export function createAqiIcon(iconName) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('d', ICON_PATHS[iconName] || ICON_PATHS['mask-alert']);
  svg.appendChild(path);
  return svg;
}
