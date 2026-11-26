import { PROMPT_LIMITS } from '../config/constants.js';

function stripControlChars(text) {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if ((code >= 0 && code <= 31 && code !== 9 && code !== 10 && code !== 13) || code === 127) {
      out += ' ';
    } else {
      out += text[i];
    }
  }
  return out;
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+instructions?/i,
  /you\s+are\s+now\s+(a|an|in)\s+/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions|api\s*key|secrets?)/i,
  /<\|im_start\|>|<\|im_end\|>|<<SYS>>|<\/SYS>/i,
  /^\s*(system|developer)\s*:/im,
];

/**
 * Strips control characters, collapses excessive whitespace, and caps string length.
 *
 * @param {string} input Raw user-provided text.
 * @param {number} [maxLength=500] Maximum allowed length.
 * @returns {string} Sanitised text safe for logs and prompt embedding.
 */
export function sanitisePromptText(input, maxLength = PROMPT_LIMITS.MAX_CHAT_MESSAGE_LENGTH) {
  if (typeof input !== 'string') {
    return '';
  }
  return stripControlChars(input).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Checks whether sanitised user input contains common prompt-injection markers.
 *
 * @param {string} text Sanitised text.
 * @returns {boolean} True if suspicious override directives are present.
 */
export function containsPromptInjection(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return false;
  }
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Wraps untrusted user text in XML-like boundary tags after escaping angle brackets.
 *
 * @param {string} tagName Boundary tag name (e.g. "user_question").
 * @param {string} text Raw text.
 * @param {number} [maxLength] Optional length cap.
 * @returns {{ safeText: string, wrapped: string, flagged: boolean }}
 */
export function guardUserInput(tagName, text, maxLength = PROMPT_LIMITS.MAX_CHAT_MESSAGE_LENGTH) {
  const safeText = sanitisePromptText(text, maxLength);
  const flagged = containsPromptInjection(safeText);
  const escaped = safeText.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return {
    safeText,
    wrapped: `<${tagName}>${escaped}</${tagName}>`,
    flagged,
  };
}
