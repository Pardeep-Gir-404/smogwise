import { SUPPORTED_LANGUAGES } from '../config/constants.js';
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
      'Medical disclaimer: Smogwise provides educational guidance, not medical care. Seek urgent medical care immediately for shortness of breath at rest, chest pain or tightness, bluish lips or nails, persistent wheezing, confusion/dizziness, or if an asthma rescue inhaler fails to relieve symptoms.',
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
      'चिकित्सा अस्वीकरण: स्मॉगवाइज़ केवल शैक्षिक जानकारी देता है, डॉक्टर की सलाह नहीं। आराम के समय सांस फूलना, सीने में दर्द, होंठ नीले पड़ना, लगातार घरघराहट, चक्कर आना, या इनहेलर से राहत न मिलने पर तुरंत डॉक्टर से मिलें।',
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
      'ਡਾਕਟਰੀ ਸੂਚਨਾ: ਸਮੌਗਵਾਈਜ਼ ਸਿਰਫ਼ ਜਾਣਕਾਰੀ ਲਈ ਹੈ, ਡਾਕਟਰੀ ਸਲਾਹ ਨਹੀਂ। ਆਰਾਮ ਵੇਲੇ ਸਾਹ ਚੜ੍ਹਨ, ਛਾਤੀ ਵਿੱਚ ਦਰਦ, ਬੁੱਲ੍ਹ ਨੀਲੇ ਪੈਣ, ਲਗਾਤਾਰ ਸੀਟੀ ਵਰਗੀ ਆਵਾਜ਼, ਚੱਕਰ ਆਉਣ ਜਾਂ ਇਨਹੇਲਰ ਨਾਲ ਆਰਾਮ ਨਾ ਮਿਲਣ ਤੇ ਤੁਰੰਤ ਡਾਕਟਰ ਕੋਲ ਜਾਓ।',
    chatFallbackHeader: (city, aqi) => `ਸਮੌਗਵਾਈਜ਼ ਸਲਾਹ (${city}, US AQI ${aqi}):`,
  },
};

function buildVulnerabilityNote(profile) {
  const groups = [];
  if (profile.hasChildren) groups.push('children');
  if (profile.hasElderly) groups.push('older adults');
  if (profile.hasRespiratoryOrHeartCondition) groups.push('asthma/heart/lung conditions');
  if (profile.hasPregnancy) groups.push('pregnancy');
  if (profile.hasOutdoorWorkers) groups.push('outdoor workers');
  return groups.length > 0 ? groups.join(', ') : 'your household';
}

function buildMorningItems(city, usAqi, profile, t) {
  const vulnerable = buildVulnerabilityNote(profile);
  const advice =
    usAqi > 150
      ? `Shift morning exercise indoors and keep ${vulnerable} indoors before 10:00 AM when winter temperature inversion traps exhaust near ground level.`
      : `Keep early walks brief away from main roads in ${city}; run errands near midday (12:00-15:00) when smog disperses slightly.`;

  return [
    `- **Delay Early Outdoor Exposure (${city}, AQI ${usAqi}):** ${advice}\n  ${t.impactPrefix} Avoiding cold-morning inversion peaks typically cuts peak-hour PM2.5 inhalation by ~30-50% for ${vulnerable}.`,
  ];
}

function buildCommuteItems(usAqi, profile, t) {
  const maskTip = profile.hasOutdoorWorkers
    ? 'Supply well-fitted N95/KN95 respirators with tight nose-bridge seals for outdoor work shifts and school/office trips.'
    : 'Wear a snug N95/FFP2 mask on commutes instead of cloth masks, which pass fine PM2.5 particles.';
  const schoolTip =
    usAqi > 150 || profile.hasChildren
      ? 'Request schools move PE and morning assembly indoors when AQI exceeds 150.'
      : 'Use quieter side streets away from idling traffic junctions.';

  return [
    `- **Commute & School Protection:** ${maskTip} ${schoolTip}\n  ${t.impactPrefix} Properly sealed N95 filtration blocks ~90-95% of airborne PM2.5, sharply reducing airway irritation.`,
  ];
}

function buildEveningItems(city, usAqi, t) {
  const eveningTip =
    usAqi > 200
      ? `Seal outer doors and windows by 17:00 before evening rush-hour traffic and biomass smoke accumulate in ${city}; wash hands and face after returning.`
      : `Move dusk play indoors after 17:30 and keep prescribed inhalers or medications easily accessible.`;

  return [
    `- **Evening Inversion Shield:** ${eveningTip}\n  ${t.impactPrefix} Closing openings ahead of evening inversion prevents outdoor spikes from raising overnight bedroom PM2.5 by ~25-45%.`,
  ];
}

function buildIndoorHackItems(profile, t) {
  const items = [
    `- **Wet-Mop Instead of Dry Sweeping (Free):** Wipe floors and sills with a damp cloth daily rather than dry sweeping.\n  ${t.impactPrefix} Stops settled soot from resuspending, typically lowering indoor dust spikes by ~20-35%.`,
    `- **Seal Door & Window Gaps (Low-Cost):** Use rolled damp towels or foam weather-stripping on leaky frames in your ${profile.homeType.replaceAll('_', ' ')}.\n  ${t.impactPrefix} Cuts smoky draft infiltration by ~20-40%, keeping indoor air meaningfully cleaner.`,
    `- **Zero Indoor Smoke Sources (Free):** Skip incense (agarbatti), scented candles, and mosquito coils; use kitchen exhaust while frying.\n  ${t.impactPrefix} Eliminates indoor combustion surges that often exceed ~100-300+ ug/m3 PM2.5.`,
  ];

  if (profile.hasPurifier) {
    items.push(
      `- **Bedroom Clean-Room Mode (Existing Purifier):** Run your HEPA purifier continuously on medium-high in one closed sleeping room (ionizer off).\n  ${t.impactPrefix} Concentrating filtration in a sealed bedroom typically reduces PM2.5 by ~50-80%.`
    );
  } else if (profile.budgetLevel !== 'low') {
    items.push(
      `- **HEPA or DIY Corsi-Rosenthal MERV-13 Fan:** Filter the primary sleeping room of vulnerable members first.\n  ${t.impactPrefix} Can cut closed-room PM2.5 by ~45-75% overnight.`
    );
  } else {
    items.push(
      `- **Timed Midday Cross-Ventilation (Free):** Ventilate for 15-20 minutes only around 13:00-15:00.\n  ${t.impactPrefix} Clears stale CO2 while avoiding the worst ~30-50% morning and night inversion peaks.`
    );
  }
  return items;
}

function buildGreenerAlternativeItems(profile, t) {
  const commute =
    profile.commuteMode === 'car_petrol_diesel' || profile.commuteMode === 'two_wheeler'
      ? `Shift 2-3 weekly ${profile.commuteMode.replaceAll('_', ' ')} trips (${profile.commuteKmPerDay} km/day) to metro, bus, or a 3-person carpool.`
      : `Keep using lower-emission ${profile.commuteMode.replaceAll('_', ' ')} and batch errands into single trips.`;
  const cooking =
    profile.cookingFuel === 'biomass_wood_cowdung'
      ? 'Transition from wood/cow-dung cooking to LPG, PNG, or electric induction.'
      : `Maintain clean ${profile.cookingFuel.replaceAll('_', ' ')} cooking with lids on pots to shorten burn time.`;
  const heating =
    profile.budgetLevel === 'low'
      ? 'Avoid wood or charcoal sigri heating; layer woollens, thermal curtains, and hot-water bottles.'
      : 'Use an electric oil-filled radiator instead of coal/wood braziers and insulate windows.';

  return [
    `- **Cleaner Commute:** ${commute}\n  ${t.impactPrefix} Shared transit avoids ~300-500 kg CO2/year and cuts street-level NOx and PM2.5 exhaust.`,
    `- **Clean Cooking:** ${cooking}\n  ${t.impactPrefix} Avoids indoor cooking spikes (>300 ug/m3) and saves roughly ~700-1,100 kg CO2e/year.`,
    `- **Clean Heating & Zero Firecrackers:** ${heating} Skip winter firecrackers.\n  ${t.impactPrefix} Prevents indoor CO/soot buildup and toxic firework metal spikes (~400-650 kg CO2e/winter saved).`,
  ];
}

function buildCommunityActionItems(city, t) {
  return [
    `- **Understand Winter Drivers in ${city}:** Temperature inversion traps emissions from traffic, regional crop-residue (stubble) burning, biomass cooking, and firecrackers near breathing height.\n  ${t.impactPrefix} Timing outdoor chores to midday dispersion cuts exposure by ~15-30%.`,
    `- **Carpools & School AQI Thresholds:** Organise parent/office carpools and urge schools to halt outdoor sports above AQI 150.\n  ${t.impactPrefix} Cutting 10-20 solo school cars lowers curb-side morning PM2.5 by ~25-40%.`,
    `- **Report Open Burning & RWA Pledges:** Compost dry leaves, report trash/biomass burning via municipal helplines, and back firecracker-free RWA pledges.\n  ${t.impactPrefix} Stopping local open fires prevents extreme block-wide soot plumes (~150-220 kg CO2e/year saved).`,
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
    ...buildEveningItems(location.name, air.usAqi, t),
    '',
    t.headings.indoor,
    ...buildIndoorHackItems(profile, t),
    '',
    t.headings.alternatives,
    ...buildGreenerAlternativeItems(profile, t),
    '',
    t.headings.community,
    ...buildCommunityActionItems(location.name, t),
    '',
    t.headings.impact,
    `- **Daily Exposure & Savings Summary:** Breathing ${air.pm25} ug/m3 PM2.5 outdoors all day equals roughly ~${health.cigarettesPerDay} cigarettes/day (~${health.whoAnnualMultiple}x WHO annual 5 ug/m3 and ~${health.whoDailyMultiple}x WHO 24h 15 ug/m3 guidelines).\n  ${t.impactPrefix} Combining timed sheltering, draft sealing, and N95 masking outdoors cuts estimated daily personal PM2.5 dose by ~40-60%.`,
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

  if (/mask|n95|commute|school|outdoor|walk|run/.test(lower)) {
    bullets.push(
      `- Wear a fitted N95/FFP2 respirator outdoors and avoid morning/dusk exercise at US AQI ${air.usAqi} in ${location.name}.\n  ${t.impactPrefix} N95 filtration blocks ~90-95% of fine PM2.5 particles.`
    );
  }
  if (/purifier|indoor|filter|window|clean|fan|mop/.test(lower)) {
    bullets.push(
      `- Seal doors/windows during smog peaks, wet-mop daily, and concentrate HEPA or DIY MERV-13 fan filtration in the bedroom.\n  ${t.impactPrefix} Single-room sealing and filtration cuts indoor PM2.5 by ~40-75%.`
    );
  }
  if (/cook|lpg|wood|smoke|heat|fire|burn|stubble|cracker/.test(lower)) {
    bullets.push(
      `- Avoid open leaf/waste burning, firecrackers, and indoor biomass heating; cook with LPG or induction and exhaust.\n  ${t.impactPrefix} Eliminates acute PM2.5 surges (~100-300+ ug/m3) and saves ~400-1,000 kg CO2e/year.`
    );
  }
  if (bullets.length === 0) {
    bullets.push(
      `- At US AQI ${air.usAqi} (PM2.5 ${air.pm25} ug/m3) in ${location.name}, prioritise indoor protection for ${buildVulnerabilityNote(profile)}, wet-mop daily, and wear N95 outdoors.\n  ${t.impactPrefix} Combined sheltering and masking trims daily PM2.5 dose by ~40-60%.`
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
