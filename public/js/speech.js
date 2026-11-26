const SPEECH_LOCALES = {
  en: 'en-IN',
  hi: 'hi-IN',
  pa: 'pa-IN',
};

/**
 * Checks whether browser Web Speech API synthesis is available.
 *
 * @returns {boolean}
 */
export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

/**
 * Speaks plan text aloud using the browser's speechSynthesis engine.
 *
 * @param {string} text Plain text to read aloud.
 * @param {string} lang Active UI language ('en'|'hi'|'pa').
 * @param {Function} [onEnd] Callback fired when playback finishes or errors.
 */
export function speakPlan(text, lang, onEnd) {
  if (!isSpeechSupported() || !text) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const cleanText = text.replace(/[#*`]/g, '').replace(/\s+/g, ' ').trim();
  const utterance = new window.SpeechSynthesisUtterance(cleanText);
  utterance.lang = SPEECH_LOCALES[lang] || 'en-IN';
  utterance.rate = 0.96;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

/**
 * Toggles pause/resume state of ongoing speech playback.
 *
 * @returns {'paused'|'resumed'|'idle'}
 */
export function togglePauseSpeech() {
  if (!isSpeechSupported()) {
    return 'idle';
  }
  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
    return 'resumed';
  }
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.pause();
    return 'paused';
  }
  return 'idle';
}

/**
 * Stops speech playback immediately.
 */
export function stopSpeech() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}
