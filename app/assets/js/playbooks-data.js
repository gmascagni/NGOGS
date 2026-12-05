(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});

  // Single source of truth for EPA/CDC emergency household bleach disinfection (A1)
  const WATER_CHLORINATION = {
    standard: 'EPA/CDC Emergency Disinfection',
    dropMl: 0.05,
    refPct: 6.0,
    dropsPerGalClear: 8,
    dropsPerGalCloudy: 16,
    dropsPerLiterClear: 2,
    dropsPerLiterCloudy: 4,
    waitClearMin: 30,
    waitColdMin: 60,
    litersPerGal: 3.78541,
    notes: 'Use unscented plain NaOCl only (no scented, splashless, or thickened additives). Bleach potency degrades with age; 0.05 mL/drop varies by dropper; pre-filter cloudy water first; chlorine does not reliably kill Cryptosporidium.'
  };
  AEGIS.WATER_CHLORINATION = WATER_CHLORINATION;

  const clearLiterMl = (WATER_CHLORINATION.dropsPerLiterClear * WATER_CHLORINATION.dropMl).toFixed(2);
  const clearGalMl = (WATER_CHLORINATION.dropsPerGalClear * WATER_CHLORINATION.dropMl).toFixed(2);
  const cloudyLiterMl = (WATER_CHLORINATION.dropsPerLiterCloudy * WATER_CHLORINATION.dropMl).toFixed(2);
  const cloudyGalMl = (WATER_CHLORINATION.dropsPerGalCloudy * WATER_CHLORINATION.dropMl).toFixed(2);

  AEGIS.PLAYBOOKS = [
    {
      id: 'march-trauma',
      title: 'Massive Hemorrhage & Trauma (MARCH)',
      sub: 'Immediate life-threat sequence (0–5 min)',
      severity: 'CRITICAL',
      lastReviewed: '2026-12-04 (Pending clinician review — TODO(owner-verify))',
      sources: [
        'Emergency War Surgery Manual (pp. 540, 543–544 — TCCC)',
        'US Army First Aid FM 4-25.11'
      ],
      warning: 'STOP ARTERIAL BLEEDING FIRST. Call emergency services immediately if reachable. Apply a windlass tourniquet 2–3 inches ABOVE the wound (never over a joint) and tighten until bright red bleeding stops and the distal pulse is gone.',
      steps: [
        // TODO(owner-verify): clinician review of austere MARCH trauma guidance
        'M — Massive Hemorrhage: Apply direct heavy pressure or windlass tourniquet high & tight above bleeding limb. If bleeding continues or a distal pulse remains, tighten further or apply a second tourniquet side-by-side with the first. Do NOT loosen a working tourniquet; clearly mark the application time on the tourniquet and casualty.',
        'M — Wound Packing: For junctional wounds (groin/axilla/neck), pack gauze tightly into the wound cavity and hold continuous firm pressure for 3+ minutes.',
        'A — Airway: Clear blood/debris; perform jaw-thrust (if spine injury suspected) or head-tilt chin-lift; place unconscious breathing casualty in recovery position.',
        'R — Respiration: Expose chest; seal any open/sucking chest wound immediately with an occlusive/vented chest seal during full exhalation.',
        // TODO(owner-verify): clinician review of austere hemorrhagic shock positioning (leg elevation removed per modern TCCC guidance)
        'C — Circulation: Treat for hemorrhagic shock: keep casualty lying flat, control all external bleeding, prevent heat loss, and monitor mental status and radial pulse.',
        'H — Hypothermia Prevention: Insulate casualty from ground and wrap in dry blankets/tarp — even in warm weather, cold impairs blood clotting.'
      ],
      mermaid: `flowchart TD
  A["Scene Safe & Gloves On"] --> B{"Bright Pulsing / Pooling Blood?"}
  B -- Yes --> C["Tourniquet 2-3 in. Above Wound / 2nd Side-by-Side if Needed"]
  B -- No --> D["Check Airway & Breathing"]
  C --> D
  D --> E{"Open Chest Wound?"}
  E -- Yes --> F["Seal on Exhale + Monitor Tension Pneumothorax"]
  E -- No --> G["Lay Flat (Shock) + Wrap Against Hypothermia"]
  F --> G`,
      refs: [
        { label: 'Emergency War Surgery Manual (TCCC)', url: './archives/library/medical/Emergency_War_Surgery_Manual.pdf#page=543' },
        { label: 'US Army First Aid FM 4-25.11', url: './archives/library/medical/US_Army_First_Aid_FM_4-25.11.pdf#page=45' }
      ]
    },
    {
      id: 'dehydration-ors',
      title: 'Severe Dehydration & Field ORS',
      sub: 'WHO Oral Rehydration Solution mixing & triage',
      severity: 'URGENT',
      lastReviewed: '2026-12-04 (Pending clinician review — TODO(owner-verify))',
      sources: [
        'Where There Is No Doctor (Werner) p. 199 — Home Mix Rehydration Drink',
        'WHO / UNICEF Oral Rehydration Salts Formula'
      ],
      warning: 'NEVER double the salt concentration — hypertonic salt water accelerates fatal dehydration and seizures. Taste before giving: properly mixed ORS should be no saltier than tears. Do NOT give honey to infants under 1 year (botulism risk). Seek urgent medical care if unable to keep fluids down or for severe dehydration signs.',
      steps: [
        'Purify 1 Liter (about 4.25 cups / 1 quart) of water first by rolling boil (1 min, or 3 min above 6,500 ft / 2,000 m) or EPA/CDC chemical disinfection.',
        'Dissolve 6 level teaspoons (25.2 g) of white sugar (or cereal powder; never honey for infants <12 months) into the clean water.',
        'Dissolve 1/2 level teaspoon (2.9 g) of table salt completely until clear (per WHO / Werner p. 199 home mix).',
        'Optional potassium boost (children/adults >1 yr): add 1/2 mashed ripe banana or splash of orange/citrus juice if available.',
        'Administer in small frequent sips every 5 minutes (if vomiting, pause 10 min then resume tiny sips). For breastfed/formula infants, continue breastfeeding or formula alongside small ORS sips.',
        // TODO(owner-verify): clinician review of austere oral rehydration red-flag criteria
        'Red Flags / Escalation: Seek emergency medical care immediately if the person cannot keep fluids down, has sunken eyes, very dry mouth, no urine for 8+ hours, bloody stool, high fever, or severe lethargy/confusion. Discard unused ORS after 24 hours (12 hours in hot weather).'
      ],
      mermaid: `flowchart LR
  A["1L Boiled / Purified Water"] --> B["+ 6 Level tsp Sugar (25.2g)"]
  B --> C["+ 1/2 Level tsp Salt (2.9g)"]
  C --> D{"Taste <= Tears?"}
  D -- Yes --> E["Small Sips Every 5 Min"]
  D -- No --> F["Discard & Remix Carefully"]`,
      refs: [
        { label: 'Where There Is No Doctor (Werner, p. 199 ORS)', url: './archives/library/medical/Where_There_Is_No_Doctor.pdf#page=199' }
      ]
    },
    {
      id: 'water-purification',
      title: 'Emergency Water Purification & Sanitation',
      sub: 'EPA/CDC pathogen inactivation & latrine setback rules',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Verified against EPA/CDC & Emergency Water Purification Manual)',
      sources: [
        'EPA / CDC Emergency Disinfection of Drinking Water',
        'Emergency Water Purification Manual (p. 29–31)'
      ],
      warning: 'Bleach MUST be unscented plain Sodium Hypochlorite (NaOCl) without thickeners, splashless surfactants, or color-safe additives. Potency drops with age/heat. Chemical disinfection does NOT reliably kill Cryptosporidium — filter or boil cloudy/surface water whenever possible.',
      steps: [
        'Pre-filter turbid, muddy, or cloudy water through clean cloth, coffee filter, or layered sand/charcoal until visually clear before chemical treatment.',
        'Boiling (Gold Standard): Bring water to a rolling boil for 1 full minute (3 minutes above 6,500 ft / 2,000 m), then cool in a covered clean vessel.',
        `Chlorination (${WATER_CHLORINATION.refPct}% unscented plain NaOCl bleach, assuming ${WATER_CHLORINATION.dropMl} mL/drop; droppers vary): Add ${WATER_CHLORINATION.dropsPerLiterClear} drops (${clearLiterMl} mL) per Liter / ${WATER_CHLORINATION.dropsPerGalClear} drops (${clearGalMl} mL) per US gallon for clear water, OR double to ${WATER_CHLORINATION.dropsPerLiterCloudy} drops (${cloudyLiterMl} mL) per L / ${WATER_CHLORINATION.dropsPerGalCloudy} drops (${cloudyGalMl} mL) per gal if still cloudy. Stir and let stand ${WATER_CHLORINATION.waitClearMin} minutes (${WATER_CHLORINATION.waitColdMin} minutes if water is cold <10°C / 50°F); water must have a faint chlorine odor.`,
        'SODIS Solar Fallback: Fill clear PET plastic bottles, shake 20s to oxygenate, lay in direct full sun on reflective/dark roof for 6+ hours (48h if overcast).',
        'Sanitation Rule: Dig trench/pit latrines at least 30 meters (100 ft) downhill from any well, spring, creek, or water table.'
      ],
      mermaid: `flowchart TD
  A["Raw Surface / Rain Water"] --> B{"Cloudy or Silt?"}
  B -- Yes --> C["Settle + Cloth/Sand Pre-Filter"]
  B -- No --> D{"Fuel for Fire Available?"}
  C --> D
  D -- Yes --> E["Rolling Boil 1 Min (3 Min > 6500 ft)"]
  D -- No --> F["Plain 6% Bleach: 2 drops/L (8/gal) Clear, Double Cloudy + 30-60m"]`,
      refs: [
        { label: 'Emergency Water Purification Manual', url: './archives/library/bushcraft/Emergency_Water_Purification.pdf#page=29' },
        { label: 'Nuclear War Survival Skills (Water p. 77)', url: './archives/library/medical/Nuclear_War_Survival_Skills.pdf#page=77' }
      ]
    },
    {
      id: 'hypothermia-shelter',
      title: 'Hypothermia & Austere Thermal Shelter',
      sub: 'Core rewarming & avoiding afterdrop collapse',
      severity: 'CRITICAL',
      lastReviewed: '2026-12-04 (Pending clinician review — TODO(owner-verify))',
      sources: [
        'US Army First Aid FM 4-25.11',
        'Earthbag & Cob Architecture'
      ],
      warning: 'HANDLE SEVERELY HYPOTHERMIC CASUALTIES GENTLY (no vigorous rubbing, no hot baths, no alcohol). Rough movement can trigger fatal ventricular fibrillation ("afterdrop"). Call emergency services if reachable.',
      steps: [
        'Move out of wind/wet immediately and insulate the casualty from cold ground (foam pad, pine boughs, dry cardboard, packs).',
        'Cut off wet clothing carefully and replace with dry wool/synthetic layers + hat + windproof outer vapor shell.',
        'Apply active gentle heat ONLY to the core trunk (armpits, chest, neck, groin) using warm water bottles wrapped in cloth — never directly to hands/feet.',
        'If fully alert and able to swallow safely, give warm sweet liquids (no caffeine or alcohol).',
        'Shelter Build: Keep interior volume small enough to warm with body heat; stack at least 6–8 inches of dry leaf/pine litter underneath as ground R-value.'
      ],
      mermaid: null,
      refs: [
        { label: 'US Army First Aid FM 4-25.11', url: './archives/library/medical/US_Army_First_Aid_FM_4-25.11.pdf#page=1' },
        { label: 'Earthbag & Cob Architecture', url: './archives/library/shelter/Earthbag_and_Cob_Architecture.pdf#page=1' }
      ]
    },
    {
      id: 'wound-infection',
      title: 'Wound Care, Cellulitis & Infection Triage',
      sub: 'Irrigation, delayed primary closure & sepsis alerts',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Pending clinician review — TODO(owner-verify))',
      sources: [
        'Where There Is No Doctor (Ch. 10 & Ch. 15)',
        'Emergency War Surgery Manual (Ch. 3 Debridement)'
      ],
      warning: 'NEVER suture a dirty, animal-bite, puncture, or >12-hour-old wound closed — trapping anaerobic bacteria causes gas gangrene and tetanus. Seek urgent care for fever >38.5°C, red streaking, pus, or rapidly expanding erythema.',
      steps: [
        'Irrigate copiously with 1–2 Liters of boiled, cooled clean water or isotonic saline (9g salt per 1L boiled water) using brisk syringe/bag pressure.',
        'Gently remove visible gravel, dead tissue, or splinters with flame-sterilized/alcohol-wiped tweezers.',
        'If redness is present, trace the outer border with an ink pen and write the time; re-check every 2 hours for spread.',
        // TODO(owner-verify): clinician review of austere wound dressing alternatives
        'Pack deep/contaminated wounds loosely with clean saline-damp gauze (or medical-grade honey where available) and cover with a dry absorbent dressing.',
        'Elevate affected limb above heart level and change dressings every 12–24 hours (or immediately if soaked through).'
      ],
      mermaid: null,
      refs: [
        { label: 'Where There Is No Doctor (Wounds)', url: './archives/library/medical/Where_There_Is_No_Doctor.pdf#page=1' },
        { label: 'Emergency War Surgery Manual', url: './archives/library/medical/Emergency_War_Surgery_Manual.pdf#page=1' }
      ]
    },
    {
      id: 'power-rf-comms',
      title: 'Off-Grid Power Safety & Emergency RF Comms',
      sub: 'Generator CO rules, transfer switches, LiFePO4 & distress frequencies',
      severity: 'URGENT',
      lastReviewed: '2026-12-04 (Verified transfer-switch safety & US Army FM 24-18)',
      sources: [
        'Off-Grid Solar PV Design Guide',
        'US Army Tactical Single-Channel Radio Comms FM 24-18'
      ],
      warning: 'RUN GENERATORS AT LEAST 20 FEET (6m) OUTDOORS DOWNWIND — NEVER inside garages, basements, or breezeways. Install and test a battery-powered carbon monoxide (CO) alarm indoors. NEVER charge LiFePO4 batteries below 0°C (32°F).',
      steps: [
        'Safe Generator Connection: Use a code-compliant manual transfer switch or listed mechanical breaker interlock installed by a qualified electrician — OR plug critical appliances directly into heavy-gauge outdoor-rated extension cords. NEVER plug a generator into a wall outlet or feed a panel without an interlock (electrocutes utility workers and causes fires).',
        'DC Solar Safety: Install inline fuse/breaker within 7 inches of battery positive terminal; verify open-circuit Voc does not exceed MPPT controller limit in freezing temps.',
        'NOAA Weather Radio (VHF Listen-Only — no license needed): 162.400, 162.425, 162.450, 162.475, 162.500, 162.525, 162.550 MHz.',
        'VHF/UHF Line-of-Sight Simplex Calling: 146.520 MHz (2m Ham), 446.000 MHz (70cm Ham), FRS/GMRS Ch. 1 (462.5625 MHz) & Ch. 20 (462.6750 MHz). Note: listening requires no license; transmitting on Ham/GMRS bands requires an appropriate license except immediate life-safety distress where permitted by law.',
        'HF NVIS Regional Emergency (100–400 mi): 40m band (7.240–7.290 MHz day) / 80m band (3.850–3.990 MHz night); half-wave dipole total ft = 468 / Freq(MHz) (licensed amateur operators).'
      ],
      mermaid: null,
      refs: [
        { label: 'Off-Grid Solar PV Design Guide', url: './archives/library/energy/Offgrid_Solar_PV_Design_Guide.pdf#page=1' },
        { label: 'US Army Tactical Radio FM 24-18', url: './archives/library/mechanics/US_Army_Tactical_Radio_FM_24-18.pdf#page=1' }
      ]
    }
  ];
})(window);
