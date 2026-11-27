import {
  calculateImpactApi,
  fetchAirApi,
  searchCitiesApi,
  sendChatApi,
  streamPlanApi,
} from './api.js';
import { clearElement, el } from './dom.js';
import { getCurrentLanguage, loadLanguage, resolveInitialLanguage, t } from './i18n.js';
import {
  renderAirCard,
  renderChatLog,
  renderImpactResults,
  renderPlanOutput,
  renderSkeletonLoader,
} from './renderers.js';
import { isSpeechSupported, speakPlan, stopSpeech, togglePauseSpeech } from './speech.js';
import { applyTheme, resolveInitialTheme } from './theme.js';

const UNHEALTHY_AQI_THRESHOLD = 151;
const SAMPLE_AIR_READING = { pm25: 165, usAqi: 215 };

const HEALTH_FIELD_MAP = [
  ['chip-children', 'hasChildren'],
  ['chip-infant', 'hasInfant'],
  ['chip-elderly', 'hasElderly'],
  ['chip-pets', 'hasPets'],
  ['chip-heating', 'hasWinterHeating'],
  ['chip-breathing', 'hasSensitiveBreathing'],
  ['chip-heart', 'hasHeartOrBpSensitivity'],
  ['chip-allergy', 'hasAllergyProne'],
  ['chip-road', 'nearBusyRoad'],
  ['chip-construction', 'nearConstructionOrIndustry'],
  ['chip-waste', 'nearWasteBurning'],
  ['chip-kitchen', 'kitchenWithoutChimney'],
  ['chip-outdoors', 'workOrExerciseOutdoors'],
  ['chip-twowheeler', 'twoWheelerOrOpenCommute'],
];

const URGENT_HEALTH_IDS = ['chip-breathing', 'chip-heart', 'chip-infant', 'chip-elderly'];

const state = {
  location: null,
  air: null,
  planText: '',
  chatHistory: [],
  debounceTimer: null,
  toastTimer: null,
};

function getManualCategory(usAqi) {
  const bands = [
    { key: 'good', max: 50, label: 'Good', icon: 'leaf', meaning: 'Air quality is satisfactory.' },
    {
      key: 'moderate',
      max: 100,
      label: 'Moderate',
      icon: 'cloud-sun',
      meaning: 'Sensitive groups may feel mild irritation.',
    },
    {
      key: 'sensitive',
      max: 150,
      label: 'Unhealthy for Sensitive Groups',
      icon: 'shield-alert',
      meaning: 'Children, infants, older adults, and sensitive individuals face elevated risk.',
    },
    {
      key: 'unhealthy',
      max: 200,
      label: 'Unhealthy',
      icon: 'mask-alert',
      meaning: 'Everyone may experience irritation; stay indoors where possible.',
    },
    {
      key: 'very_unhealthy',
      max: 300,
      label: 'Very Unhealthy',
      icon: 'siren',
      meaning: 'Health alert: severe winter smog conditions.',
    },
    {
      key: 'hazardous',
      max: 500,
      label: 'Hazardous',
      icon: 'octagon-alert',
      meaning: 'Emergency air conditions: stay indoors and monitor symptoms.',
    },
  ];
  return bands.find((band) => usAqi <= band.max) || bands[bands.length - 1];
}

function computeLocalAirFromManual({ pm25, usAqi }, cityName) {
  const safePm25 = Number.isFinite(pm25) ? pm25 : Math.round(usAqi * 0.75 * 10) / 10;
  const safeAqi = Number.isFinite(usAqi)
    ? Math.round(usAqi)
    : Math.min(500, Math.round(safePm25 * 1.35));

  return {
    location: { name: cityName || state.location?.name || 'Manual Location' },
    air: {
      pm25: Math.round(safePm25 * 10) / 10,
      pm10: null,
      usAqi: safeAqi,
      category: getManualCategory(safeAqi),
      cigarettesPerDay: Math.round((safePm25 / 22) * 100) / 100,
      whoAnnualMultiple: Math.round((safePm25 / 5) * 10) / 10,
      source: 'manual',
      cached: false,
    },
  };
}

function getProfileFromForm() {
  const flags = {};
  for (const [id, key] of HEALTH_FIELD_MAP) {
    flags[key] = Boolean(document.getElementById(id)?.checked);
  }
  return {
    householdSize: Number(document.getElementById('household-size').value) || 4,
    commuteKmPerDay: Number(document.getElementById('commute-km').value) || 12,
    ...flags,
    commuteMode: document.getElementById('commute-mode').value,
    cookingFuel: document.getElementById('cooking-fuel').value,
    homeType: document.getElementById('home-type').value,
    budgetLevel: document.getElementById('budget-level').value,
    hasPurifier: document.getElementById('has-purifier').checked,
    notes: document.getElementById('profile-notes').value.trim(),
  };
}

function showAlert(message) {
  const banner = document.getElementById('global-alert');
  if (!message) {
    banner.classList.add('hidden');
    banner.textContent = '';
    return;
  }
  banner.textContent = message;
  banner.classList.remove('hidden');
}

function showToast(message) {
  const toast = document.getElementById('toast-region');
  if (!toast) {
    return;
  }
  clearTimeout(state.toastTimer);
  toast.textContent = message;
  toast.classList.remove('hidden');
  state.toastTimer = setTimeout(() => toast.classList.add('hidden'), 2400);
}

function applyAirState(data) {
  state.location = data.location;
  state.air = data.air;
  document.body.dataset.aqiBand = data.air.category.key;
  renderAirCard(document.getElementById('air-status'), data);
  updateMedicalUrgencyBanner();
}

function updateMedicalUrgencyBanner() {
  const banner = document.getElementById('medical-urgent-alert');
  if (!banner) {
    return;
  }
  const hasHighAqi = (state.air?.usAqi || 0) >= UNHEALTHY_AQI_THRESHOLD;
  const hasPriorityFlag = URGENT_HEALTH_IDS.some((id) => document.getElementById(id)?.checked);
  banner.classList.toggle('hidden', !(hasHighAqi || hasPriorityFlag));
}

function setActiveStep(sectionId) {
  for (const pill of document.querySelectorAll('.step-pill[data-step]')) {
    const active = pill.dataset.step === sectionId;
    pill.classList.toggle('is-active', active);
    if (active) {
      pill.setAttribute('aria-current', 'step');
    } else {
      pill.removeAttribute('aria-current');
    }
  }
}

function bindStepperAndReveal() {
  for (const pill of document.querySelectorAll('.step-pill[data-step]')) {
    pill.addEventListener('click', () => setActiveStep(pill.dataset.step));
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (reducedMotion || typeof window.IntersectionObserver !== 'function') {
    return;
  }

  const sections = document.querySelectorAll('.reveal-section');
  for (const sec of sections) {
    sec.classList.add('is-pending');
  }

  const observer = new window.IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove('is-pending');
          setActiveStep(entry.target.id);
        }
      }
    },
    { threshold: 0.25 }
  );
  for (const sec of sections) {
    observer.observe(sec);
  }

  const backToTopBtn = document.getElementById('back-to-top-btn');
  if (backToTopBtn) {
    window.addEventListener('scroll', () => {
      backToTopBtn.classList.toggle('is-visible', window.scrollY > 280);
    });
  }
}

async function runImpactCalculation() {
  const air = state.air || { pm25: 145, usAqi: 197 };
  const alternatives = Array.from(
    document.querySelectorAll('input[name="alternative"]:checked')
  ).map((box) => box.value);
  const profile = getProfileFromForm();

  const result = await calculateImpactApi({
    pm25: air.pm25,
    usAqi: air.usAqi,
    alternatives,
    commuteKmPerDay: profile.commuteKmPerDay,
    householdSize: profile.householdSize,
    profile,
  });
  renderImpactResults(document.getElementById('impact-results'), result);
}

async function selectAirLocation(params) {
  showAlert('');
  const airContainer = document.getElementById('air-status');
  renderSkeletonLoader(airContainer, 'Checking live air quality');

  try {
    const data = await fetchAirApi(params);
    applyAirState(data);
    await runImpactCalculation();
  } catch (err) {
    showAlert(`${err.message} You can enter PM2.5 or AQI manually below.`);
    const manualPanel = document.getElementById('manual-aqi-panel');
    manualPanel.classList.remove('hidden');
    document.getElementById('toggle-manual-btn').setAttribute('aria-expanded', 'true');
  }
}

async function applySampleHousehold() {
  document.getElementById('city-search-input').value = 'Delhi';
  document.getElementById('household-size').value = '4';
  document.getElementById('commute-km').value = '16';
  document.getElementById('chip-children').checked = true;
  document.getElementById('chip-breathing').checked = true;
  document.getElementById('chip-road').checked = true;
  document.getElementById('chip-twowheeler').checked = true;
  document.getElementById('commute-mode').value = 'two_wheeler';
  document.getElementById('budget-level').value = 'low';
  document.getElementById('profile-notes').value = 'School starts 7:30 AM';

  try {
    await selectAirLocation({ city: 'Delhi' });
  } catch {
    applyAirState(computeLocalAirFromManual(SAMPLE_AIR_READING, 'Delhi'));
  }
}

function renderCitySuggestions(suggestions) {
  const list = document.getElementById('city-suggestions');
  const input = document.getElementById('city-search-input');
  clearElement(list);

  if (!suggestions || suggestions.length === 0) {
    list.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    return;
  }

  for (const item of suggestions) {
    const btn = el('button', {
      type: 'button',
      className: 'btn suggestion-btn',
      text: item.label,
      onClick: () => {
        input.value = item.name;
        renderCitySuggestions([]);
        selectAirLocation({ lat: item.latitude, lon: item.longitude, name: item.name });
      },
    });
    list.appendChild(el('li', { role: 'option' }, [btn]));
  }
  list.classList.remove('hidden');
  input.setAttribute('aria-expanded', 'true');
}

function bindManualAqiPanel() {
  const toggleBtn = document.getElementById('toggle-manual-btn');
  const manualPanel = document.getElementById('manual-aqi-panel');

  toggleBtn.addEventListener('click', () => {
    const isHidden = manualPanel.classList.toggle('hidden');
    toggleBtn.setAttribute('aria-expanded', String(!isHidden));
  });

  manualPanel.addEventListener('submit', async (event) => {
    event.preventDefault();
    const pm25Raw = document.getElementById('manual-pm25-input').value;
    const aqiRaw = document.getElementById('manual-aqi-input').value;
    const pm25 = pm25Raw !== '' ? Number(pm25Raw) : NaN;
    const usAqi = aqiRaw !== '' ? Number(aqiRaw) : NaN;

    if (!Number.isFinite(pm25) && !Number.isFinite(usAqi)) {
      showAlert('Enter a valid PM2.5 or US AQI number.');
      return;
    }
    showAlert('');
    applyAirState(computeLocalAirFromManual({ pm25, usAqi }));
    await runImpactCalculation();
  });
}

function bindCitySearch() {
  const input = document.getElementById('city-search-input');
  input.addEventListener('input', () => {
    clearTimeout(state.debounceTimer);
    const query = input.value.trim();
    if (query.length < 2) {
      renderCitySuggestions([]);
      return;
    }
    state.debounceTimer = setTimeout(async () => {
      try {
        renderCitySuggestions(await searchCitiesApi(query));
      } catch {
        renderCitySuggestions([]);
      }
    }, 300);
  });

  document.getElementById('city-search-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const city = input.value.trim();
    if (city.length < 2) {
      showAlert('Please enter at least 2 characters for a city name.');
      return;
    }
    renderCitySuggestions([]);
    await selectAirLocation({ city });
  });

  for (const chip of document.querySelectorAll('.btn-chip[data-city]')) {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.city;
      renderCitySuggestions([]);
      selectAirLocation({ city: chip.dataset.city });
    });
  }

  document.getElementById('sample-household-btn')?.addEventListener('click', applySampleHousehold);
  bindManualAqiPanel();
}

function bindPlanGeneration() {
  const form = document.getElementById('profile-form');
  const generateBtn = document.getElementById('generate-plan-btn');
  const planOutput = document.getElementById('plan-output');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showAlert('');
    generateBtn.disabled = true;
    planOutput.setAttribute('aria-busy', 'true');
    renderSkeletonLoader(
      planOutput,
      t('generatingPlan', 'Generating personalised Smogwise plan...')
    );
    state.planText = '';

    try {
      await streamPlanApi(
        {
          location: state.location || { name: 'Delhi', country: 'India' },
          air: state.air || { pm25: 145, usAqi: 197 },
          profile: getProfileFromForm(),
          language: getCurrentLanguage(),
        },
        {
          onChunk(chunkText) {
            state.planText += chunkText;
            renderPlanOutput(planOutput, state.planText);
          },
          onDone(meta) {
            const badge = document.getElementById('plan-source-badge');
            badge.classList.remove('hidden');
            badge.textContent = meta.source === 'gemini' ? 'Gemini AI' : 'Offline rules';
            document.getElementById('tts-play-btn').disabled =
              !isSpeechSupported() || !state.planText;
            document.getElementById('copy-plan-btn').disabled = !state.planText;
            document.getElementById('print-plan-btn').disabled = !state.planText;
            setActiveStep('section-plan');
          },
        }
      );
    } catch (err) {
      showAlert(err.message);
    } finally {
      generateBtn.disabled = false;
      planOutput.setAttribute('aria-busy', 'false');
    }
  });
}

function bindPlanActions() {
  const playBtn = document.getElementById('tts-play-btn');
  const pauseBtn = document.getElementById('tts-pause-btn');
  const stopBtn = document.getElementById('tts-stop-btn');
  const copyBtn = document.getElementById('copy-plan-btn');

  const resetAudioButtons = () => {
    pauseBtn.classList.add('hidden');
    stopBtn.classList.add('hidden');
    pauseBtn.textContent = t('speakPauseBtn', 'Pause');
  };

  playBtn.addEventListener('click', () => {
    if (!state.planText) {
      return;
    }
    pauseBtn.classList.remove('hidden');
    stopBtn.classList.remove('hidden');
    speakPlan(state.planText, getCurrentLanguage(), resetAudioButtons);
  });
  pauseBtn.addEventListener('click', () => {
    const status = togglePauseSpeech();
    pauseBtn.textContent =
      status === 'paused' ? t('speakResumeBtn', 'Resume') : t('speakPauseBtn', 'Pause');
  });
  stopBtn.addEventListener('click', () => {
    stopSpeech();
    resetAudioButtons();
  });
  copyBtn.addEventListener('click', async () => {
    if (!state.planText || !navigator.clipboard?.writeText) {
      return;
    }
    await navigator.clipboard.writeText(state.planText);
    showToast(t('copiedBtn', 'Copied!'));
  });
  document.getElementById('print-plan-btn').addEventListener('click', () => {
    showToast(t('printToast', 'Opening print view for your Smogwise checklist.'));
    window.print();
  });
}

function bindChat() {
  const chatInput = document.getElementById('chat-input');
  const chatLog = document.getElementById('chat-log');
  const sendBtn = document.getElementById('chat-send-btn');

  document.getElementById('chat-clear-btn').addEventListener('click', () => {
    state.chatHistory = [];
    renderChatLog(chatLog, state.chatHistory);
  });

  document.getElementById('chat-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = chatInput.value.trim();
    if (!message) {
      return;
    }
    showAlert('');
    const priorHistory = state.chatHistory.slice(-12);
    state.chatHistory.push({ role: 'user', content: message });
    renderChatLog(chatLog, state.chatHistory);
    chatInput.value = '';
    sendBtn.disabled = true;

    try {
      const response = await sendChatApi({
        message,
        history: priorHistory,
        context: {
          location: state.location || { name: 'Delhi', country: 'India' },
          air: state.air || { pm25: 145, usAqi: 197 },
          profile: getProfileFromForm(),
        },
        language: getCurrentLanguage(),
      });
      state.chatHistory.push({ role: 'assistant', content: response.reply });
      renderChatLog(chatLog, state.chatHistory);
    } catch (err) {
      showAlert(err.message);
    } finally {
      sendBtn.disabled = false;
    }
  });
}

function bindControlsAndImpact() {
  const themeSelect = document.getElementById('theme-select');
  themeSelect.value = applyTheme(resolveInitialTheme());
  themeSelect.addEventListener('change', () => applyTheme(themeSelect.value));

  const langSelect = document.getElementById('language-select');
  langSelect.value = resolveInitialLanguage();
  loadLanguage(langSelect.value).catch(() => {});
  langSelect.addEventListener('change', () => {
    loadLanguage(langSelect.value).catch((err) => showAlert(err.message));
  });

  for (const id of URGENT_HEALTH_IDS) {
    document.getElementById(id)?.addEventListener('change', updateMedicalUrgencyBanner);
  }

  document.getElementById('impact-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await runImpactCalculation();
    } catch (err) {
      showAlert(err.message);
    }
  });
}

function init() {
  bindControlsAndImpact();
  bindStepperAndReveal();
  bindCitySearch();
  bindPlanGeneration();
  bindPlanActions();
  bindChat();
  updateMedicalUrgencyBanner();
  runImpactCalculation().catch(() => {});
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', init);
}
