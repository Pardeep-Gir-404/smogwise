import { HEALTH_SENSITIVITY_OPTIONS, SUPPORTED_LANGUAGES } from '../config/constants.js';
import { calculatePm25HealthEquivalents, getAqiCategory } from '../utils/aqi.js';

const TRANSLATIONS = {
  en: {
    planTitle: (city, aqi, pm25, label) =>
      `Smogwise Action Plan for ${city} (US AQI ${aqi} · ${label} · PM2.5 ${pm25} ug/m3)`,
    headings: {
      morning: '## Morning Routine',
      commute: '## School & Work Commute',
      evening: '## Evening Routine',
      indoor: '## Indoor Air Hacks (Low-Cost First)',
      alternatives: '## Greener Alternatives',
      community: '## Community Actions',
      impact: '## Your Impact',
      medical: '## Medical Disclaimer & When to See a Doctor',
    },
    impactPrefix: 'Impact:',
    disclaimer:
      'Medical disclaimer: Smogwise offers general wellness guidance only (no medication or dosage advice). Keep any already-prescribed medicines handy, stay hydrated, and seek urgent medical care if anyone experiences breathlessness at rest, chest pain or tightness, bluish lips/nails, dizziness, or worsening symptoms.',
    chatFallbackHeader: (city, aqi) => `Smogwise Guidance (${city}, US AQI ${aqi}):`,
  },
  hi: {
    planTitle: (city, aqi, pm25, label) =>
      `${city} स्मॉगवाइज़ योजना (US AQI ${aqi} · ${label} · PM2.5 ${pm25} ug/m3)`,
    headings: {
      morning: '## सुबह की दिनचर्या (Morning)',
      commute: '## स्कूल व कार्यालय यात्रा (School / Work)',
      evening: '## शाम की दिनचर्या (Evening)',
      indoor: '## घर के अंदर के उपाय (कम लागत पहले)',
      alternatives: '## हरित विकल्प (Greener Alternatives)',
      community: '## सामुदायिक कदम (Community Actions)',
      impact: '## आपका प्रभाव (Your Impact)',
      medical: '## चिकित्सा अस्वीकरण और डॉक्टर से कब मिलें',
    },
    impactPrefix: 'प्रभाव (Impact):',
    disclaimer:
      'चिकित्सा अस्वीकरण: स्मॉगवाइज़ केवल सामान्य स्वास्थ्य मार्गदर्शन देता है (कोई दवा या खुराक सलाह नहीं)। पहले से निर्धारित दवाएं पास रखें, पर्याप्त पानी पिएं, और आराम में सांस फूलने, सीने में दर्द/जकड़न, होंठ नीले पड़ने या लक्षण बढ़ने पर तुरंत डॉक्टर से मिलें।',
    chatFallbackHeader: (city, aqi) => `स्मॉगवाइज़ मार्गदर्शन (${city}, US AQI ${aqi}):`,
  },
  pa: {
    planTitle: (city, aqi, pm25, label) =>
      `${city} ਸਮੌਗਵਾਈਜ਼ ਯੋਜਨਾ (US AQI ${aqi} · ${label} · PM2.5 ${pm25} ug/m3)`,
    headings: {
      morning: '## ਸਵੇਰ ਦੀ ਰੁਟੀਨ (Morning)',
      commute: '## ਸਕੂਲ ਅਤੇ ਕੰਮ ਦਾ ਸਫ਼ਰ (School / Work)',
      evening: '## ਸ਼ਾਮ ਦੀ ਰੁਟੀਨ (Evening)',
      indoor: '## ਘਰ ਦੇ ਅੰਦਰਲੇ ਤਰੀਕੇ (ਘੱਟ ਖਰਚੇ ਪਹਿਲਾਂ)',
      alternatives: '## ਹਰਿਆਲੀ ਵਿਕਲਪ (Greener Alternatives)',
      community: '## ਭਾਈਚਾਰਕ ਕਦਮ (Community Actions)',
      impact: '## ਤੁਹਾਡਾ ਪ੍ਰਭਾਵ (Your Impact)',
      medical: '## ਡਾਕਟਰੀ ਸੂਚਨਾ ਅਤੇ ਡਾਕਟਰ ਨੂੰ ਕਦੋਂ ਮਿਲਣਾ ਹੈ',
    },
    impactPrefix: 'ਪ੍ਰਭਾਵ (Impact):',
    disclaimer:
      'ਡਾਕਟਰੀ ਸੂਚਨਾ: ਸਮੌਗਵਾਈਜ਼ ਸਿਰਫ਼ ਆਮ ਸਿਹਤ ਮਾਰਗਦਰਸ਼ਨ ਦਿੰਦਾ ਹੈ (ਕੋਈ ਦਵਾਈ ਜਾਂ ਖੁਰਾਕ ਸਲਾਹ ਨਹੀਂ)। ਪਹਿਲਾਂ ਤੋਂ ਤਜਵੀਜ਼ ਦਵਾਈਆਂ ਨੇੜੇ ਰੱਖੋ, ਪਾਣੀ ਪੀਂਦੇ ਰਹੋ, ਅਤੇ ਆਰਾਮ ਵੇਲੇ ਸਾਹ ਚੜ੍ਹਨ, ਛਾਤੀ ਵਿੱਚ ਦਰਦ, ਬੁੱਲ੍ਹ ਨੀਲੇ ਪੈਣ ਜਾਂ ਲੱਛਣ ਵਧਣ ਤੇ ਤੁਰੰਤ ਡਾਕਟਰ ਕੋਲ ਜਾਓ।',
    chatFallbackHeader: (city, aqi) => `ਸਮੌਗਵਾਈਜ਼ ਸਲਾਹ (${city}, US AQI ${aqi}):`,
  },
};

const OPTION_TIP_BUILDERS = {
  hasChildren: (t) =>
    `- **Children at Home:** Shift outdoor play indoors when AQI exceeds 150 and encourage warm fluids and hydration after school.\n  ${t.impactPrefix} Children breathe faster per body weight; moving play indoors cuts peak-smog inhalation by ~30-50%.`,
  hasInfant: (t) =>
    `- **Infant or Newborn Protection:** Keep newborns in the cleanest sealed inner room, avoid incense or kitchen fumes nearby, and watch breathing comfort closely.\n  ${t.impactPrefix} Protecting developing infant lungs from indoor infiltration lowers fine-particle exposure by ~40-65%.`,
  hasElderly: (t) =>
    `- **Older Adults (60+):** Delay morning walks until midday (12:00-15:00) or walk gently indoors, keep hydrated, and monitor fatigue.\n  ${t.impactPrefix} Skipping early-morning inversion walks cuts acute cardiopulmonary particulate load by ~30-45%.`,
  hasPets: (t) =>
    `- **Pets at Home:** Walk pets only during the cleaner midday window, keep walks short, and wipe paws and coats with a damp cloth before coming inside.\n  ${t.impactPrefix} Shorter midday walks reduce pet inhalation while wiping paws prevents tracking ~15-30% of settled street soot indoors.`,
  hasWinterHeating: (t) =>
    `- **Winter Heating Safety:** Never burn wood, coal, or waste indoors without dedicated ventilation; prefer electric heaters, blankets, and layered woollen clothing.\n  ${t.impactPrefix} Eliminating unvented solid-fuel heating prevents indoor CO buildup and cuts ~100-300+ ug/m3 soot spikes (~400-650 kg CO2e/winter saved).`,
  hasSensitiveBreathing: (t) =>
    `- **Sensitive Breathing Care:** Stay indoors during smog alerts, keep any already-prescribed medicines handy, wear a snug N95 outdoors, and see a doctor promptly if cough or wheeze worsens.\n  ${t.impactPrefix} Combined indoor sheltering and N95 filtration reduces airway-irritating PM2.5 inhalation by ~50-80%.`,
  hasHeartOrBpSensitivity: (t) =>
    `- **Heart & Blood Pressure Care:** Avoid strenuous outdoor exertion, keep prescribed medicines within reach, stay hydrated, and rest indoors when AQI is elevated.\n  ${t.impactPrefix} Avoiding exertion during high PM2.5 prevents ~20-40% extra deep-lung particle uptake that strains circulation.`,
  hasAllergyProne: (t) =>
    `- **Allergy-Prone Comfort:** Rinse face and eyes with clean water after stepping inside, dry laundry indoors during hazy days, and wet-dust surfaces.\n  ${t.impactPrefix} Washing off trapped pollen and soot prevents lingering eye/nasal irritation and trims indoor allergens by ~25-40%.`,
  nearBusyRoad: (t) =>
    `- **Near a Busy Road:** Sleep in the room facing away from the road and ventilate only on the quiet side during cleaner midday hours.\n  ${t.impactPrefix} Road-adjacent PM2.5 and NO2 drop sharply with distance and shielding, cutting bedroom traffic pollution by ~25-45%.`,
  nearConstructionOrIndustry: (t) =>
    `- **Near Construction or Industry:** Keep windows closed on dusty or windy days, seal gaps with damp cloths, and wet-mop floors frequently.\n  ${t.impactPrefix} Frequent wet mopping and sealing stops coarse dust and fine industrial soot from accumulating, cutting indoor dust by ~30-50%.`,
  nearWasteBurning: (t) =>
    `- **Waste or Garbage Burning Nearby:** Keep windows shut immediately when smoke is visible, run a purifier if available, and report open burning to the local municipal helpline.\n  ${t.impactPrefix} Fast sealing blocks toxic smoke plumes (~50-80% indoor reduction), and civic reporting helps stop repeat local fires.`,
  kitchenWithoutChimney: (t) =>
    `- **Kitchen Without Chimney or Exhaust:** Use a window exhaust fan or crack a window while cooking, and keep lids on pots to cut cooking time.\n  ${t.impactPrefix} Direct cooking ventilation and shorter simmer times slash indoor kitchen PM2.5 spikes by ~40-70%.`,
  workOrExerciseOutdoors: (t) =>
    `- **Outdoor Work or Exercise:** Wear a well-fitted N95/FFP2 respirator with a tight nose seal, pace heavy effort outside peak morning/dusk inversion, and stay hydrated.\n  ${t.impactPrefix} Proper N95 filtration blocks ~90-95% of fine PM2.5 while timing avoids the worst ~30% inversion hours.`,
  twoWheelerOrOpenCommute: (t) =>
    `- **Two-Wheeler or Open-Air Commute:** Wear a fitted N95 beneath your helmet, keep the visor down, and avoid peak traffic rush hours when possible.\n  ${t.impactPrefix} Visor + N95 sealing sharply reduces direct tailpipe PM2.5 inhalation along traffic corridors by ~85-95%.`,
};

function buildSelectedGroupSummary(profile) {
  const labels = HEALTH_SENSITIVITY_OPTIONS.filter((opt) => Boolean(profile[opt.key])).map(
    (opt) => opt.label
  );
  return labels.length > 0 ? labels.join(', ') : 'your household';
}

function buildMorningItems(city, usAqi, profile, t) {
  const summary = buildSelectedGroupSummary(profile);
  const advice =
    usAqi > 150
      ? `Shift morning exercise indoors and keep ${summary} indoors before 10:00 AM when winter temperature inversion traps exhaust near ground level.`
      : `Keep early outdoor routines brief away from main roads in ${city}; schedule errands near midday (12:00-15:00) when smog disperses slightly.`;
  const items = [
    `- **Morning Inversion Timing (${city}, AQI ${usAqi}):** ${advice}\n  ${t.impactPrefix} Avoiding cold-morning inversion peaks cuts peak-hour PM2.5 inhalation by ~30-50%.`,
  ];
  for (const key of ['hasChildren', 'hasInfant', 'hasElderly', 'hasPets']) {
    if (profile[key]) {
      items.push(OPTION_TIP_BUILDERS[key](t));
    }
  }
  return items;
}

function buildCommuteItems(usAqi, profile, t) {
  const items = [
    `- **Commute & School Timing:** ${usAqi > 150 || profile.hasChildren ? 'Urge schools to move sports and assemblies indoors above AQI 150.' : 'Choose quieter side streets away from idling traffic.'} Carry a fitted N95/FFP2 respirator.\n  ${t.impactPrefix} Proper N95 filtration blocks ~90-95% of airborne PM2.5 compared with cloth masks.`,
  ];
  for (const key of ['workOrExerciseOutdoors', 'twoWheelerOrOpenCommute']) {
    if (profile[key]) {
      items.push(OPTION_TIP_BUILDERS[key](t));
    }
  }
  return items;
}

function buildEveningItems(city, usAqi, profile, t) {
  const items = [
    `- **Evening Inversion Shield (${city}):** ${usAqi > 200 ? 'Close outer doors and windows by 17:00 before evening smoke builds up' : 'Wind down outdoor activity before dusk'}, hydrate well, and wash face/hands on return.\n  ${t.impactPrefix} Sealing ahead of evening inversion prevents outdoor spikes from raising overnight bedroom PM2.5 by ~25-45%.`,
  ];
  for (const key of ['hasSensitiveBreathing', 'hasHeartOrBpSensitivity', 'hasAllergyProne']) {
    if (profile[key]) {
      items.push(OPTION_TIP_BUILDERS[key](t));
    }
  }
  return items;
}

function buildIndoorItems(profile, t) {
  const items = [
    `- **Wet-Mop & Zero Indoor Smoke (Free):** Damp-mop floors daily and skip incense, scented candles, and mosquito coils.\n  ${t.impactPrefix} Stops settled soot resuspension (~20-35% lower dust) and prevents ~100-300+ ug/m3 indoor smoke spikes.`,
  ];
  for (const key of [
    'nearBusyRoad',
    'nearConstructionOrIndustry',
    'nearWasteBurning',
    'kitchenWithoutChimney',
  ]) {
    if (profile[key]) {
      items.push(OPTION_TIP_BUILDERS[key](t));
    }
  }
  if (profile.hasPurifier) {
    items.push(
      `- **Bedroom Clean-Room Mode (Existing Purifier):** Run your HEPA purifier continuously on medium-high in one closed sleeping room (ionizer off).\n  ${t.impactPrefix} Concentrating filtration in one sealed room reduces bedroom PM2.5 by ~50-80%.`
    );
  } else if (profile.budgetLevel !== 'low') {
    items.push(
      `- **HEPA or DIY Corsi-Rosenthal MERV-13 Fan:** Filter the primary sleeping room first.\n  ${t.impactPrefix} Lowers closed-room PM2.5 by ~45-75% overnight.`
    );
  } else {
    items.push(
      `- **Timed Midday Cross-Ventilation (Free):** Ventilate 15-20 minutes around 13:00-15:00 on the quieter side of the home.\n  ${t.impactPrefix} Clears stale indoor CO2 while avoiding the worst ~30-50% morning and night inversion peaks.`
    );
  }
  return items;
}

function buildAlternativeItems(profile, t) {
  const commute =
    profile.commuteMode === 'car_petrol_diesel' || profile.commuteMode === 'two_wheeler'
      ? `Shift 2-3 weekly ${profile.commuteMode.replaceAll('_', ' ')} trips (${profile.commuteKmPerDay} km/day) to metro, bus, or a 3-person carpool.`
      : `Maintain lower-emission ${profile.commuteMode.replaceAll('_', ' ')} trips and batch errands together.`;
  const cooking =
    profile.cookingFuel === 'biomass_wood_cowdung'
      ? 'Transition from wood or cow-dung fuel to LPG, PNG, or electric induction.'
      : `Continue clean ${profile.cookingFuel.replaceAll('_', ' ')} cooking with lids on pots to shorten burn time.`;

  const items = [
    `- **Cleaner Commute:** ${commute}\n  ${t.impactPrefix} Shared transit avoids ~300-500 kg CO2/year and reduces street-level NOx and PM2.5 exhaust.`,
    `- **Clean Cooking:** ${cooking}\n  ${t.impactPrefix} Avoids indoor cooking spikes (>300 ug/m3) and saves roughly ~700-1,100 kg CO2e/year.`,
  ];
  if (profile.hasWinterHeating) {
    items.push(OPTION_TIP_BUILDERS.hasWinterHeating(t));
  } else {
    items.push(
      `- **Clean Heating & Zero Firecrackers:** Layer woollens or use electric heaters instead of wood/coal braziers, and skip firecrackers.\n  ${t.impactPrefix} Prevents indoor CO/soot buildup and toxic firework metal spikes (~400-650 kg CO2e/winter saved).`
    );
  }
  return items;
}

function buildCommunityItems(city, t) {
  return [
    `- **Why Winter Smog Peaks in ${city}:** Temperature inversion traps traffic exhaust, crop-residue (stubble) burning plumes, biomass smoke, and firecrackers near breathing height.\n  ${t.impactPrefix} Shifting chores to midday dispersion reduces exposure by ~15-30%.`,
    `- **Carpools & School Advisories:** Organise parent/office carpools and urge schools to shift sports indoors above AQI 150.\n  ${t.impactPrefix} Removing 10-20 solo school cars cuts morning curb PM2.5 by ~25-40%.`,
    `- **Report Burning & Green Pledges:** Compost dry leaves, report open garbage/biomass fires via municipal helplines, and support RWA firecracker-free pledges.\n  ${t.impactPrefix} Stopping open fires prevents severe block-wide soot plumes (~150-220 kg CO2e/year saved).`,
  ];
}

/**
 * Generates a deterministic tailored Smogwise plan separated into clear UI card sections.
 *
 * @param {object} params Validated plan request.
 * @returns {object} Structured fallback plan payload.
 */
export function generateRuleBasedPlan({ location, air, profile, language = 'en' }) {
  const safeLang = SUPPORTED_LANGUAGES.includes(language) ? language : 'en';
  const t = TRANSLATIONS[safeLang];
  const category = getAqiCategory(air.usAqi);
  const health = calculatePm25HealthEquivalents(air.pm25);

  const lines = [
    `# ${t.planTitle(location.name, air.usAqi, air.pm25, category.label)}`,
    '',
    t.headings.morning,
    ...buildMorningItems(location.name, air.usAqi, profile, t),
    '',
    t.headings.commute,
    ...buildCommuteItems(air.usAqi, profile, t),
    '',
    t.headings.evening,
    ...buildEveningItems(location.name, air.usAqi, profile, t),
    '',
    t.headings.indoor,
    ...buildIndoorItems(profile, t),
    '',
    t.headings.alternatives,
    ...buildAlternativeItems(profile, t),
    '',
    t.headings.community,
    ...buildCommunityItems(location.name, t),
    '',
    t.headings.impact,
    `- **Daily Exposure & Savings Summary:** Breathing ${air.pm25} ug/m3 PM2.5 outdoors all day equals ~${health.cigarettesPerDay} cigarettes/day (~${health.whoAnnualMultiple}x WHO annual 5 ug/m3 and ~${health.whoDailyMultiple}x WHO 24h 15 ug/m3 guidelines).\n  ${t.impactPrefix} Combining indoor sheltering, draft sealing, and N95 masking cuts estimated daily personal PM2.5 dose by ~40-60%.`,
    '',
    t.headings.medical,
    `- ${t.disclaimer}`,
  ];

  return {
    source: 'fallback',
    model: 'smogwise-rule-engine-v1',
    cached: false,
    language: safeLang,
    planText: lines.join('\n'),
    disclaimer: t.disclaimer,
  };
}

/**
 * Generates a deterministic rule-based follow-up reply when Gemini is unavailable.
 *
 * @param {object} params Validated chat request.
 * @returns {object} Fallback chat reply payload.
 */
export function generateRuleBasedChatReply({ message, context, language = 'en' }) {
  const safeLang = SUPPORTED_LANGUAGES.includes(language) ? language : 'en';
  const t = TRANSLATIONS[safeLang];
  const lower = message.toLowerCase();
  const { location, air, profile } = context;
  const bullets = [];

  if (/mask|n95|commute|school|outdoor|walk|run|two-wheeler|scooter/.test(lower)) {
    bullets.push(
      `- Wear a fitted N95/FFP2 respirator outdoors (with visor down on two-wheelers) and avoid morning/dusk exercise at US AQI ${air.usAqi} in ${location.name}.\n  ${t.impactPrefix} N95 filtration blocks ~90-95% of fine PM2.5 particles.`
    );
  }
  if (/purifier|indoor|filter|window|clean|fan|mop|road|dust|pet|kitchen/.test(lower)) {
    bullets.push(
      `- Seal windows facing busy roads or dust, wet-mop daily, wipe pet paws, and run kitchen exhaust or HEPA filtration.\n  ${t.impactPrefix} Sealing and targeted filtration cuts indoor PM2.5 by ~40-75%.`
    );
  }
  if (/cook|lpg|wood|smoke|heat|fire|burn|stubble|cracker|garbage/.test(lower)) {
    bullets.push(
      `- Avoid unvented wood/coal heating, firecrackers, and open burning (report garbage fires to your municipal helpline); cook with exhaust and pot lids.\n  ${t.impactPrefix} Eliminates acute PM2.5 surges (~100-300+ ug/m3) and saves ~400-1,000 kg CO2e/year.`
    );
  }
  if (bullets.length === 0) {
    bullets.push(
      `- At US AQI ${air.usAqi} (PM2.5 ${air.pm25} ug/m3) in ${location.name}, prioritise cleaner indoor air for ${buildSelectedGroupSummary(profile)}, stay hydrated, keep prescribed medicines handy, and wear N95 outdoors.\n  ${t.impactPrefix} Combined sheltering and masking trims daily PM2.5 dose by ~40-60%.`
    );
  }

  return {
    source: 'fallback',
    model: 'smogwise-rule-engine-v1',
    language: safeLang,
    reply: [t.chatFallbackHeader(location.name, air.usAqi), '', ...bullets, '', t.disclaimer].join(
      '\n'
    ),
    disclaimer: t.disclaimer,
  };
}
