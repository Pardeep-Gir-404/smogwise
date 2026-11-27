const THEME_STORAGE_KEY = 'smogwise-theme';
const VALID_THEMES = new Set(['light', 'dark', 'high-contrast']);

/**
 * Resolves the initial theme from localStorage, OS preferences, or Night Haze dark default.
 *
 * @returns {'light'|'dark'|'high-contrast'}
 */
export function resolveInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && VALID_THEMES.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }

  if (typeof window !== 'undefined' && window.matchMedia) {
    if (window.matchMedia('(prefers-contrast: more)').matches) {
      return 'high-contrast';
    }
    if (window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
  }
  return 'dark';
}

/**
 * Applies a theme to the root HTML element and persists it.
 *
 * @param {string} themeName Target theme name.
 * @returns {string} Applied valid theme name.
 */
export function applyTheme(themeName) {
  const safeTheme = VALID_THEMES.has(themeName) ? themeName : 'dark';
  document.documentElement.setAttribute('data-theme', safeTheme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, safeTheme);
  } catch {
    // Ignore storage errors.
  }
  return safeTheme;
}
