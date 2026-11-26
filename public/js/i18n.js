const LANG_STORAGE_KEY = 'smogwise-lang';
const SUPPORTED_LANGS = new Set(['en', 'hi', 'pa']);

let currentTranslations = {};
let currentLang = 'en';

/**
 * Resolves initial UI language from localStorage or browser preference.
 *
 * @returns {'en'|'hi'|'pa'}
 */
export function resolveInitialLanguage() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_LANGS.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors.
  }
  return 'en';
}

/**
 * Fetches translations for `lang` and applies them to DOM `[data-i18n]` elements.
 * Updates `<html lang="...">` to match for screen-reader pronunciation.
 *
 * @param {string} lang Language code ('en' | 'hi' | 'pa').
 * @param {Function} [fetchFn=fetch] Optional fetch implementation.
 * @returns {Promise<object>} Loaded translation dictionary.
 */
export async function loadLanguage(lang, fetchFn = fetch) {
  const safeLang = SUPPORTED_LANGS.has(lang) ? lang : 'en';
  const response = await fetchFn(`/i18n/${safeLang}.json`);
  if (!response.ok) {
    throw new Error(`Failed to load translations for ${safeLang}.`);
  }
  currentTranslations = await response.json();
  currentLang = safeLang;

  document.documentElement.setAttribute('lang', safeLang);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, safeLang);
  } catch {
    // Ignore storage errors.
  }

  applyTranslationsToDom(document, currentTranslations);
  return currentTranslations;
}

/**
 * Applies a dictionary to `[data-i18n]` and `[data-i18n-placeholder]` nodes.
 *
 * @param {Document|Element} root Root node to translate.
 * @param {object} dict Translation dictionary.
 */
export function applyTranslationsToDom(root, dict) {
  for (const node of root.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n');
    if (key && dict[key]) {
      node.textContent = dict[key];
    }
  }
  for (const node of root.querySelectorAll('[data-i18n-placeholder]')) {
    const key = node.getAttribute('data-i18n-placeholder');
    if (key && dict[key]) {
      node.setAttribute('placeholder', dict[key]);
    }
  }
}

/**
 * Looks up a translation key with a safe fallback.
 *
 * @param {string} key Translation key.
 * @param {string} [fallback=''] Fallback text.
 * @returns {string}
 */
export function t(key, fallback = '') {
  return currentTranslations[key] || fallback || key;
}

/**
 * Returns active language code.
 *
 * @returns {string}
 */
export function getCurrentLanguage() {
  return currentLang;
}
