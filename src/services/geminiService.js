import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  buildChatContents,
  buildPlanPrompt,
  SMOGWISE_SYSTEM_INSTRUCTION,
} from '../prompts/smogPrompts.js';
import { TtlCache } from '../utils/cache.js';
import { GEMINI_MAX_TOKENS_CHAT, GEMINI_MAX_TOKENS_PLAN } from '../config/constants.js';
import { stripMarkdown } from '../utils/stripMarkdown.js';
import { logger } from '../utils/logger.js';
import { generateRuleBasedChatReply, generateRuleBasedPlan } from './ruleEngineService.js';

const PLAN_DISCLAIMER =
  'Medical disclaimer: Smogwise provides educational guidance only and is not medical advice. Seek urgent care for severe breathing symptoms.';

const TRUNCATED_FINISH_REASON = 'MAX_TOKENS';

function createPlanCacheKey(planInput) {
  const payload = {
    city: planInput.location.name,
    usAqi: planInput.air.usAqi,
    pm25: planInput.air.pm25,
    profile: planInput.profile,
    language: planInput.language,
  };
  const hash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return `plan:${hash}`;
}

function buildGeminiPlanResult(model, language, planText) {
  return {
    source: 'gemini',
    model,
    cached: false,
    language,
    planText: planText.trim(),
    disclaimer: PLAN_DISCLAIMER,
  };
}

async function callGeminiText(aiClient, model, contents, timeoutMs, maxOutputTokens) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await aiClient.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SMOGWISE_SYSTEM_INSTRUCTION,
        temperature: 0.4,
        maxOutputTokens,
        abortSignal: controller.signal,
      },
    });
    const text = (response?.text || '').trim();
    if (!text) {
      throw new Error('Empty response from Gemini.');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function consumeGeminiStream(aiClient, model, prompt, timeoutMs, onChunk) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let accumulated = '';
  let finishReason = '';
  try {
    const stream = await aiClient.models.generateContentStream({
      model,
      contents: prompt,
      config: {
        systemInstruction: SMOGWISE_SYSTEM_INSTRUCTION,
        temperature: 0.4,
        maxOutputTokens: GEMINI_MAX_TOKENS_PLAN,
        abortSignal: controller.signal,
      },
    });
    for await (const chunk of stream) {
      const chunkText = chunk?.text || '';
      if (chunkText) {
        accumulated += chunkText;
        onChunk(chunkText);
      }
      finishReason = chunk?.candidates?.[0]?.finishReason || finishReason;
    }
    if (!accumulated.trim()) {
      throw new Error('Empty stream from Gemini.');
    }
    return { text: accumulated, truncated: finishReason === TRUNCATED_FINISH_REASON };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Creates a privacy-preserving Gemini AI service with ephemeral TTL caching,
 * request timeouts, streaming, and deterministic offline fallback.
 *
 * @param {object} options Service options.
 * @returns {object} GeminiService instance.
 */
export function createGeminiService({
  apiKey = '',
  model = 'gemini-2.5-flash',
  timeoutMs = 45000,
  cacheTtlMs = 900000,
  client = undefined,
}) {
  const planCache = new TtlCache({ defaultTtlMs: cacheTtlMs });
  const aiClient = client || (apiKey ? new GoogleGenAI({ apiKey }) : null);
  const isConfigured = () => Boolean(aiClient);

  async function generatePlan(planInput) {
    const cacheKey = createPlanCacheKey(planInput);
    const cached = planCache.get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
    if (!isConfigured()) {
      const fallback = generateRuleBasedPlan(planInput);
      planCache.set(cacheKey, fallback);
      return fallback;
    }
    try {
      const text = await callGeminiText(
        aiClient,
        model,
        buildPlanPrompt(planInput),
        timeoutMs,
        GEMINI_MAX_TOKENS_PLAN
      );
      const cleaned = stripMarkdown(text);
      const result = buildGeminiPlanResult(model, planInput.language, cleaned);
      planCache.set(cacheKey, result);
      return result;
    } catch (err) {
      logger.warn('Gemini plan generation failed; using deterministic fallback.', {
        reason: err?.name || 'Error',
      });
      return generateRuleBasedPlan(planInput);
    }
  }

  async function streamPlan(planInput, onChunk) {
    const cacheKey = createPlanCacheKey(planInput);
    const cached = planCache.get(cacheKey);
    if (cached) {
      onChunk(cached.planText);
      return { ...cached, cached: true };
    }
    if (!isConfigured()) {
      const fallback = generateRuleBasedPlan(planInput);
      planCache.set(cacheKey, fallback);
      onChunk(fallback.planText);
      return fallback;
    }
    try {
      const { text, truncated } = await consumeGeminiStream(
        aiClient,
        model,
        buildPlanPrompt(planInput),
        timeoutMs,
        onChunk
      );
      const result = buildGeminiPlanResult(model, planInput.language, text);
      if (truncated) {
        logger.warn('Gemini plan hit the token limit; result not cached.');
      } else {
        planCache.set(cacheKey, result);
      }
      return result;
    } catch (err) {
      logger.warn('Gemini plan stream failed; emitting fallback plan.', {
        reason: err?.name || 'Error',
      });
      const fallback = generateRuleBasedPlan(planInput);
      onChunk(fallback.planText);
      return fallback;
    }
  }

  async function generateChatReply(chatInput) {
    if (!isConfigured()) {
      return generateRuleBasedChatReply(chatInput);
    }
    try {
      const replyRaw = await callGeminiText(
        aiClient,
        model,
        buildChatContents(chatInput),
        timeoutMs,
        GEMINI_MAX_TOKENS_CHAT
      );
      const reply = stripMarkdown(replyRaw);
      return {
        source: 'gemini',
        model,
        language: chatInput.language,
        reply,
        disclaimer: PLAN_DISCLAIMER,
      };
    } catch (err) {
      logger.warn('Gemini chat failed; using deterministic fallback.', {
        reason: err?.name || 'Error',
      });
      return generateRuleBasedChatReply(chatInput);
    }
  }

  return {
    isConfigured,
    generatePlan,
    streamPlan,
    generateChatReply,
    clearCache: () => planCache.clear(),
  };
}
