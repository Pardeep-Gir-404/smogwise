# Contributing to Smogwise

Thank you for helping make **Smogwise** safer, faster, and more accessible for families navigating severe winter smog.

## Development Setup

```bash
npm install
cp .env.example .env
npm run dev
```

## Quality Gates

Before opening a pull request, please ensure all checks pass with zero warnings:

```bash
npm run lint
npm run format:check
npm run test:coverage
npm audit --omit=dev
```

## Coding Standards

1. **Pure ES Modules:** Use `import`/`export` syntax across `src/`, `public/js/`, and `tests/`.
2. **JSDoc & Modularity:** Keep functions small and single-purpose with JSDoc comments on all public functions.
3. **Zero `innerHTML` with Untrusted Data:** Always build DOM nodes via `public/js/dom.js` (`textContent`).
4. **Accessibility (WCAG 2.1 AA):** Preserve semantic landmarks, `<label for="...">` associations, keyboard focus styles, `aria-live` regions, and >= 4.5:1 contrast across Light, Dark, and High-Contrast themes.
5. **No Secrets:** Never commit API keys or `.env` files.
