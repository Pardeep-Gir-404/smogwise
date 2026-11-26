async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Request failed with HTTP ${response.status}.`;
    throw new Error(message);
  }
  return data;
}

function handleSseFrame(frame, callbacks) {
  const lines = frame.split('\n');
  const eventLine = lines.find((line) => line.startsWith('event:'));
  const dataLine = lines.find((line) => line.startsWith('data:'));
  if (!dataLine) {
    return null;
  }
  const eventName = eventLine ? eventLine.slice(6).trim() : 'message';
  const parsed = JSON.parse(dataLine.slice(5).trim());

  if (eventName === 'chunk' && parsed.text) {
    callbacks.onChunk?.(parsed.text);
  } else if (eventName === 'done') {
    callbacks.onDone?.(parsed);
    return parsed;
  } else if (eventName === 'error') {
    throw new Error(parsed.message || 'Streaming error occurred.');
  }
  return null;
}

async function consumeSseBody(body, callbacks) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalMeta = {};

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';
    for (const frame of frames) {
      const doneMeta = handleSseFrame(frame, callbacks);
      if (doneMeta) {
        finalMeta = doneMeta;
      }
    }
  }
  return finalMeta;
}

/**
 * Searches matching cities via `/api/air/search`.
 *
 * @param {string} query Search string.
 * @returns {Promise<Array<object>>}
 */
export async function searchCitiesApi(query) {
  const data = await requestJson(`/api/air/search?q=${encodeURIComponent(query)}`);
  return data.results || [];
}

/**
 * Fetches live air quality by city or coordinates.
 *
 * @param {object} params `{ city }` or `{ lat, lon, name }`.
 * @returns {Promise<object>}
 */
export async function fetchAirApi(params) {
  const searchParams = new URLSearchParams();
  if (params.lat !== undefined && params.lon !== undefined) {
    searchParams.set('lat', String(params.lat));
    searchParams.set('lon', String(params.lon));
    if (params.name) {
      searchParams.set('name', params.name);
    }
  } else {
    searchParams.set('city', params.city);
  }
  return requestJson(`/api/air?${searchParams.toString()}`);
}

/**
 * Streams a personalised plan via SSE from `POST /api/plan`.
 *
 * @param {object} payload Validated plan payload.
 * @param {object} callbacks `{ onChunk, onDone }`.
 * @returns {Promise<object>} Final completion metadata.
 */
export async function streamPlanApi(payload, callbacks = {}) {
  const response = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify({ ...payload, stream: true }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `Plan request failed (${response.status}).`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !response.body) {
    const data = await response.json();
    callbacks.onChunk?.(data.planText || '');
    callbacks.onDone?.(data);
    return data;
  }
  return consumeSseBody(response.body, callbacks);
}

/**
 * Sends a follow-up chat question with history to `POST /api/chat`.
 *
 * @param {object} payload Chat payload.
 * @returns {Promise<object>}
 */
export async function sendChatApi(payload) {
  return requestJson('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

/**
 * Calculates health & CO2 impact via `POST /api/impact`.
 *
 * @param {object} payload Impact request payload.
 * @returns {Promise<object>}
 */
export async function calculateImpactApi(payload) {
  return requestJson('/api/impact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
