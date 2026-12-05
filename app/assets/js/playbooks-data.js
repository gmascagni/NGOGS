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

  AEGIS.PLAYBOOK_CATEGORIES = [
    { id: 'all', label: 'All' },
    { id: 'medical', label: 'Medical' },
    { id: 'water-food', label: 'Water & Food' },
    { id: 'bushcraft', label: 'Bushcraft & Hunting' },
    { id: 'energy', label: 'Energy Generation' },
    { id: 'engineering', label: 'Field Engineering' }
  ];

  AEGIS.PLAYBOOKS = [
    /* ======================================================================
       MEDICAL & TRAUMA
       ====================================================================== */
    {
      id: 'march-trauma',
      category: 'medical',
      categoryLabel: 'Medical',
      keywords: 'bleeding tourniquet hemorrhage trauma march airway chest seal shock first aid',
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
      category: 'medical',
      categoryLabel: 'Medical',
      keywords: 'dehydration ors rehydration diarrhea vomiting electrolytes salt sugar',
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
      id: 'hypothermia-shelter',
      category: 'medical',
      categoryLabel: 'Medical',
      keywords: 'hypothermia cold frostbite rewarming shivering exposure afterdrop',
      title: 'Hypothermia & Core Rewarming',
      sub: 'Gentle core rewarming & avoiding afterdrop collapse',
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
        'Thermal Wrap: Keep interior shelter volume small enough to warm with body heat; stack at least 6–8 inches of dry leaf/pine litter underneath as ground insulation.'
      ],
      mermaid: `flowchart TD
  A["Cold / Wet Casualty"] --> B["Get Out of Wind + Insulate from Ground"]
  B --> C["Cut Off Wet Clothes + Add Dry Hat & Layers"]
  C --> D{"Alert & Able to Swallow?"}
  D -- Yes --> E["Warm Sweet Drinks + Core Heat Packs"]
  D -- No --> F["Gentle Handling Only + Core Heat Packs + Evacuate"]`,
      refs: [
        { label: 'US Army First Aid FM 4-25.11', url: './archives/library/medical/US_Army_First_Aid_FM_4-25.11.pdf#page=1' },
        { label: 'Earthbag & Cob Architecture', url: './archives/library/shelter/Earthbag_and_Cob_Architecture.pdf#page=5' }
      ]
    },
    {
      id: 'wound-infection',
      category: 'medical',
      categoryLabel: 'Medical',
      keywords: 'wound cut laceration infection cellulitis sepsis irrigation bandage saline',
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

    /* ======================================================================
       WATER & FOOD
       ====================================================================== */
    {
      id: 'water-purification',
      category: 'water-food',
      categoryLabel: 'Water & Food',
      keywords: 'water chlorination bleach boil purify sodis latrine sanitation drinking',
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
        { label: 'Emergency Water Purification Manual (p. 29)', url: './archives/library/bushcraft/Emergency_Water_Purification.pdf#page=29' },
        { label: 'Nuclear War Survival Skills (Water p. 77)', url: './archives/library/medical/Nuclear_War_Survival_Skills.pdf#page=77' }
      ]
    },
    {
      id: 'water-sourcing-catchment',
      category: 'water-food',
      categoryLabel: 'Water & Food',
      keywords: 'water finding rain catchment rainwater filter charcoal sand solar still well spring storage',
      title: 'Water Sourcing, Catchment & Pre-Filtration',
      sub: 'Terrain sourcing, rainwater first-flush & layered bio-filters',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Emergency Water Purification Manual)',
      sources: [
        'Emergency Water Purification Manual',
        'Nuclear War Survival Skills (Water Storage)'
      ],
      warning: 'Improvised sand/charcoal/cloth filters remove silt, grit, and bad taste — they do NOT reliably remove viruses or bacteria. ALWAYS boil or chemically disinfect filtered water before drinking. Avoid water downstream of mines, factories, or chemical runoff.',
      steps: [
        'Terrain Sourcing Priority: Collect rainwater or flowing spring water first, followed by clear moving streams, then seep wells dug 2–3 ft beside a muddy stream bank (using the soil as a natural pre-filter).',
        'Rainwater Catchment & First-Flush: Use clean metal/tarp surfaces (avoid asphalt shingles or treated wood when possible). Discard the first 5–10 minutes of roof runoff to flush bird droppings and dust before filling storage barrels.',
        'Improvised Gravity Pre-Filter: Cut the bottom off a clean bottle/bucket and layer from bottom to top: fine cloth -> 2 in. clean fine sand -> 2 in. crushed hardwood charcoal (not briquettes) -> 2 in. coarse sand -> 2 in. gravel -> top cloth screen.',
        'Settling & Alum Coagulation: Let muddy water stand undisturbed 12–24 hours, or stir a pinch of potassium alum (or wood ash) per gallon to settle fine clay before decanting the clear top layer.',
        'Long-Term Potable Storage: Store treated water in food-grade opaque HDPE containers (avoid milk jugs) off concrete floors in a cool, dark spot; budget at least 1 gallon (4 L) per person per day for drinking and basic hygiene.'
      ],
      mermaid: `flowchart TD
  A["Need Drinking Water"] --> B{"Rain or Clean Spring?"}
  B -- Yes --> C["Flush Roof 5-10 min -> Collect Covered"]
  B -- No --> D["Dig Seep Well Beside Creek or Gather Surface Water"]
  D --> E["Settle Silt + Layered Sand/Charcoal Pre-Filter"]
  C --> F["Mandatory Final Step: Boil 1-3 Min OR Chlorinate"]
  E --> F`,
      refs: [
        { label: 'Emergency Water Purification Manual', url: './archives/library/bushcraft/Emergency_Water_Purification.pdf#page=1' },
        { label: 'Nuclear War Survival Skills (Water p. 77)', url: './archives/library/medical/Nuclear_War_Survival_Skills.pdf#page=77' }
      ]
    },
    {
      id: 'food-preservation',
      category: 'water-food',
      categoryLabel: 'Water & Food',
      keywords: 'canning pressure water bath botulism smoking jerky dehydrating fermentation root cellar food',
      title: 'Food Preservation: Canning, Smoking & Drying',
      sub: 'Botulism-safe canning, meat smoking, jerky & root cellaring',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in USDA Complete Guide to Home Canning)',
      sources: [
        'USDA Complete Guide to Home Canning',
        'Solar Dehydrating and Smoking',
        'Fermentation and Root Cellaring'
      ],
      warning: 'BOTULISM RISK: All low-acid foods (meats, poultry, fish, beans, corn, potatoes, soups — pH > 4.6) MUST be processed in a tested Pressure Canner at 240°F (116°C), NEVER a boiling water bath. Discard any jar with a bulging lid, broken seal, spurting liquid, or off odor without tasting.',
      steps: [
        'Sort by Acidity: High-acid foods (fruits, jams, properly acidified tomatoes, vinegar pickles, pH <= 4.6) can use a boiling water bath; all low-acid vegetables, stocks, and meats strictly require a pressure canner.',
        'Altitude Adjustment: Above 1,000 ft, increase pressure-canner PSI (use the built-in Field Calculator for exact dial-gauge vs. weighted-gauge PSI) and add extra water-bath minutes.',
        'Pressure Canning Rule: Vent steady steam for a full 10 minutes before placing the weight/closing the petcock, hold target PSI uninterrupted for the full recipe time, and let pressure drop naturally to zero before opening.',
        'Safe Jerky & Smoking: Trim all visible fat (fat turns rancid), slice lean meat <= 1/4 in. thick, cure/marinate with salt, and pre-heat meat to 160°F (165°F poultry) before drying at 135–145°F until pliable and cracking without breaking.',
        'Lacto-Fermentation & Root Cellaring: Submerge shredded cabbage/vegetables completely under a 2–3% salt brine (20–30g non-iodized salt per 1L water) using a clean weight; store intact unwashed root crops at 32–40°F and high humidity (85–95%) away from apples/pears (ethylene gas).'
      ],
      mermaid: `flowchart TD
  A["Preserve Harvest / Meat"] --> B{"Method?"}
  B -- "Canning" --> C{"Low-Acid Food? (Meat, Veg, Broth)"}
  C -- Yes --> D["Pressure Canner Only (240F / Adjust PSI for Altitude)"]
  C -- No --> E["Boiling Water Bath (pH <= 4.6 Only)"]
  B -- "Drying / Smoking" --> F["Trim Fat -> Salt Cure -> Heat 160F -> Dry at 140F"]
  B -- "Fermenting" --> G["2-3% Non-Iodized Salt Brine -> Keep Submerged"]`,
      refs: [
        { label: 'USDA Complete Guide to Home Canning', url: './archives/library/food/USDA_Complete_Guide_Home_Canning.pdf#page=1' },
        { label: 'Solar Dehydrating & Smoking', url: './archives/library/food/Solar_Dehydrating_and_Smoking.pdf#page=1' },
        { label: 'Fermentation & Root Cellaring', url: './archives/library/food/Fermentation_and_Root_Cellaring.pdf#page=1' }
      ]
    },
    {
      id: 'root-cellars-storage',
      category: 'water-food',
      categoryLabel: 'Water & Food',
      keywords: 'root cellar root cellars cold storage underground barrel clamp potatoes carrots squash humidity ventilation ethylene',
      title: 'Root Cellars & Zero-Power Cold Storage',
      sub: 'Underground cold storage, humidity zones, convection vents & crop sorting',
      severity: 'GUIDE',
      lastReviewed: '2026-12-04 (Grounded in Fermentation & Root Cellaring Manual)',
      sources: [
        'Fermentation and Root Cellaring (pp. 244, 372)'
      ],
      warning: 'MOLD, ROT & EXCAVATION SAFETY: Never dig an unshored vertical trench deeper than 4 ft (wall cave-in hazard). Inspect stored crops weekly — a single rotting potato or apple emits ethylene and spores that spoil an entire bin. Keep cellar air moving to prevent stagnant mold.',
      steps: [
        'Choose Your Build Style: 1) Partitioned unheated basement corner (easiest — frame & insulate two interior walls against furnace heat, leave foundation walls bare for earth cooling). 2) Hillside earth-bermed bunker/vault with gravel drainage floor. 3) Expedient buried food-grade barrel or straw-lined earth clamp for fast zero-cost winter storage.',
        'Install Dual Convection Vents (Critical): Run a 4–6 in. cold-air INTAKE pipe down near the floor on the north/shady side and a warm-air EXHAUST pipe high at the ceiling on the opposite wall. Fit both with rodent-proof 1/4 in. hardware cloth and adjustable dampers (open on cool nights, close during hard freezes or hot afternoons).',
        'Match Crop to Microclimate Zone: Cold & Moist (32–40°F, 90–95% RH — low shelves/floor): carrots, beets, turnips, parsnips, cabbage, potatoes (keep potatoes dark so they never turn green/toxic). Cool & Dry (32–40°F, 60–70% RH — upper shelves): onions, garlic, shallots. Warm & Dry (50–60°F, 60–70% RH — outside the cold room): winter squash, pumpkins, sweet potatoes.',
        'Prep Crops Properly Before Storage: Harvest dry and intact (eat bruised/nicked produce first), brush off loose soil WITHOUT washing, twist/trim root tops leaving 1/2 in. stub, cure potatoes/squash/onions in shade/warmth for 7–14 days to toughen skins, and pack roots in slightly damp clean sand, sawdust, or peat moss.',
        'Separate Ethylene Producers: NEVER store apples, pears, or ripening tomatoes next to potatoes, carrots, or cabbage — ethylene gas makes potatoes sprout rapidly and turns carrots bitter.',
        'Manage Humidity & Weekly Culling: Keep a dirt/gravel floor (or set pans of water/damp burlap on concrete) to hold 85–95% RH, place slatted wooden shelves 4 in. off walls/floor for airflow, monitor with a min/max thermometer + hygrometer, and cull soft spots every 7 days.'
      ],
      mermaid: `flowchart TD
  A["Harvested Crops to Store"] --> B{"Crop Type?"}
  B -- "Carrots, Beets, Potatoes, Cabbage" --> C["Cold & Moist (32-40F, 90% RH) — Low Shelf / Damp Sand"]
  B -- "Onions & Garlic" --> D["Cool & Dry (32-40F, 65% RH) — High Mesh Bags"]
  B -- "Winter Squash & Sweet Potatoes" --> E["Warm & Dry (50-60F) — Dry Pantry / Upper Room"]
  B -- "Apples & Pears" --> F["Cold & Moist — ISOLATE (Ethylene Gas!)"]`,
      refs: [
        { label: 'Fermentation & Root Cellaring (Cellars p. 244)', url: './archives/library/food/Fermentation_and_Root_Cellaring.pdf#page=244' },
        { label: 'Fermentation & Root Cellaring (Storage p. 372)', url: './archives/library/food/Fermentation_and_Root_Cellaring.pdf#page=372' }
      ]
    },
    {
      id: 'salting-curing-meats',
      category: 'water-food',
      categoryLabel: 'Water & Food',
      keywords: 'salting meat salt pork dry cure brine curing kosher pickling nitrite botulism pemmican corned beef venison bacon',
      title: 'Salting, Dry-Curing & Brining Meats',
      sub: 'Salt-box preservation, equilibrium dry curing, wet brines & food safety',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Fermentation & Root Cellaring & Dehydrating Manuals)',
      sources: [
        'Fermentation and Root Cellaring (pp. 58, 60)',
        'Solar Dehydrating and Smoking',
        'Field Dressing and Game Care'
      ],
      warning: 'SPOILAGE & BOTULISM SAFETY: Cure fresh meat STRICTLY at 36–40°F (2–4°C) — above 40°F meat sours before salt penetrates; below 32°F frozen meat will not absorb salt. Use plain NON-IODIZED salt only (kosher, pickling, or pure sea salt). Plain salt-packed meat (salt pork/beef) MUST be boiled/cooked thoroughly before eating; air-dried/cold-smoked sausages require measured Cure #1/#2 (sodium nitrite/nitrate) to prevent fatal Clostridium botulinum.',
      steps: [
        'Prep & Chill Clean Meat First: Trim blood clots, glands, bruised tissue, and thick bones (bone-in joints sour easily if salt cannot reach the marrow). Cut meat into uniform slabs <= 2 in. thick (or 2–4 lb chunks for salt pork) and chill thoroughly to 36–40°F.',
        'Method 1 — Heavy Salt-Box Packing (Off-Grid Salt Pork / Salt Beef): Line a clean food-grade crock/bucket (never aluminum or galvanized metal) with 1 in. of coarse non-iodized salt. Rub every crevice of each piece with salt, pack tightly in alternating layers of meat and 1/2 in. salt (~1 lb salt per 5–8 lb meat), cover with a clean plate + stone weight, and let moisture draw out in a 36–40°F cellar for 2–4 weeks.',
        'Method 2 — Equilibrium Dry Cure (Bacon, Jerky, Corned Cuts): Weigh meat in grams and rub evenly with 2.5–3% non-iodized salt by weight (25–30g salt per 1 kg meat), optional 1% sugar, and 0.25% Cure #1 (2.5g/kg) if cold-smoking. Hold cold (36–40°F) turning daily for ~1 day per 1/4 inch of thickness plus 2 extra days.',
        'Method 3 — Wet Brining (Corning / Pickling Barrel): Dissolve 1.5–2 cups (450–600g) non-iodized salt per 1 US gallon of boiled, chilled water (strong traditional brine floats a clean raw potato/egg). Keep meat completely submerged under a weighted non-reactive plate at 36–40°F; skim surface foam and change brine immediately if it turns ropy or foul-smelling.',
        'Air-Drying / Cold-Smoking Finish: After curing, rinse surface salt, pat bone-dry, and let a tacky pellicle form in cool moving air. Cold-smoke below 80°F (only on nitrite-cured or fully salted cuts) or hot-smoke to >= 160°F internal temp; store finished dry-cured cuts hanging in cool, dry, fly-screened shade.',
        'Desalinating & Spoilage Check Before Eating: Heavily salted meat is inedible straight from the crock — soak chunks in 2–3 changes of fresh cold water for 12–24 hours (or simmer and discard the first boil water) before final cooking. Discard IMMEDIATELY if meat smells sour/putrid, feels slimy, or shows green/black fuzzy mold deep in crevices.'
      ],
      mermaid: `flowchart TD
  A["Fresh Chilled Meat (36-40F)"] --> B["Trim Clots & Cut <= 2 in. Slabs"]
  B --> C{"Preservation Goal?"}
  C -- "Long-Term Off-Grid Crock" --> D["Heavy Salt-Box Pack (1/2 in. Salt Layers) -> Soak & Boil Later"]
  C -- "Smoked Bacon / Jerky" --> E["2.5-3% Equilibrium Salt (+ Cure #1 if Cold-Smoking) -> Smoke/Dry"]
  C -- "Corned Beef / Brine" --> F["Submerged Cold Brine (36-40F) -> Cook Thoroughly"]`,
      refs: [
        { label: 'Fermentation & Root Cellaring (Salting p. 58)', url: './archives/library/food/Fermentation_and_Root_Cellaring.pdf#page=58' },
        { label: 'Solar Dehydrating & Smoking', url: './archives/library/food/Solar_Dehydrating_and_Smoking.pdf#page=1' },
        { label: 'Field Dressing & Game Care', url: './archives/library/bushcraft/Field_Dressing_and_Game_Care.pdf#page=1' }
      ]
    },
    {
      id: 'hydroponics-aquaponics',
      category: 'water-food',
      categoryLabel: 'Water & Food',
      keywords: 'hydroponics aquaponics kratky dwc bell siphon fish tilapia lettuce nutrient ph nitrogen cycle soil-less',
      title: 'Hydroponics, Kratky & Aquaponics Systems',
      sub: 'Zero-power Kratky greens, DWC, bell-siphon media beds & fish-plant cycling',
      severity: 'GUIDE',
      lastReviewed: '2026-12-04 (Grounded in FAO Small-Scale Aquaponic Food Production Guide)',
      sources: [
        'FAO Aquaponics Engineering Guide (pp. 6, 17, 19)',
        'Seed Saving Handbook (p. 2)'
      ],
      warning: 'WATER QUALITY & POWER FAILURE RISK: In fish-based aquaponics, losing aeration/circulation in a heavily stocked tank can kill fish within 1–3 hours; ALWAYS plan backup 12V solar air pumps or keep stocking density low. Never use copper plumbing, galvanized metal, or non-food-grade plastics in nutrient or fish water. Wash raw greens cleanly and never let fish water splash edible leaves.',
      steps: [
        'Choose Passive vs. Powered System: For ZERO electricity off-grid, use the passive Kratky method (sealed light-proof tote/bucket with net cups). For higher yields with modest 12V solar power, build Deep Water Culture (DWC air-stone raft) or an Aquaponic Flood-and-Drain media bed.',
        'Zero-Power Kratky Setup (Lettuce, Kale, Bok Choy, Herbs): Fill an opaque light-blocked container (blocks algae) with water + hydroponic nutrient solution (pH 5.8–6.2; EC 1.0–1.6 mS/cm). Seat seedlings in net cups with expanded clay/coco coir so ONLY the bottom 1/2 in. touches water. As plants drink, water drops naturally, leaving upper roots in humid air ("air roots") with zero pumps needed.',
        'Aquaponics Nitrogen Cycle (Cycle BEFORE Adding Full Fish Load): Fish waste produces Ammonia (toxic) -> Nitrosomonas bacteria convert Ammonia to Nitrite (still toxic) -> Nitrobacter bacteria convert Nitrite to Nitrate (plant fertilizer!). Cycle the wet gravel/clay biofilter for 3–6 weeks until Ammonia = 0, Nitrite = 0, and Nitrate > 10 ppm.',
        'Flood-and-Drain Media Bed & Bell Siphon: Fill a 12 in. deep grow bed with pH-neutral expanded clay (LECA) or washed river gravel (never limestone — spikes pH!). Pump fish water gently into the bed; an auto-draining Bell Siphon flushes oxygenated water back to the fish tank every 15–30 minutes.',
        'Target pH & Stocking Balance: Pure Hydroponics runs best at pH 5.5–6.5; Aquaponics compromises at pH 6.8–7.0 to keep fish, nitrifying bacteria, and plants all happy. Match roughly 1:1 grow-bed volume to fish-tank volume and keep stocking conservative (<= 1 lb fish per 10–15 gal water) for resilience.',
        'Off-Grid Nutrient Fallback & Seed Continuity: If commercial hydroponic salts run out, switch to aquaponics (tilapia, catfish, goldfish, or trout fed duckweed/worms/scraps) or aerated compost-tea/worm-casting leachate supplemented with a tiny pinch of Epsom salt (magnesium) and hardwood ash (potassium, watch pH!).'
      ],
      mermaid: `flowchart LR
  A["Fish Tank (Ammonia Waste)"] --> B["Water Pump (12V Solar / AC)"]
  B --> C["Gravel / Clay Grow Bed (Biofilter)"]
  C --> D["Bacteria: Ammonia -> Nitrite -> Nitrate"]
  D --> E["Plants Absorb Nitrate & Clean Water"]
  E --> F["Bell Siphon Drains Oxygenated Water Back to Tank"]
  F --> A`,
      refs: [
        { label: 'FAO Aquaponics Engineering Guide (Nitrogen Cycle p. 6)', url: './archives/library/agriculture/FAO_Aquaponics_Engineering_Guide.pdf#page=6' },
        { label: 'FAO Aquaponics Engineering Guide (Bell Siphon & Beds p. 19)', url: './archives/library/agriculture/FAO_Aquaponics_Engineering_Guide.pdf#page=19' },
        { label: 'Seed Saving Handbook (p. 2)', url: './archives/library/agriculture/Seed_Saving_Handbook.pdf#page=2' }
      ]
    },

    /* ======================================================================
       BUSHCRAFT & HUNTING
       ====================================================================== */
    {
      id: 'field-knots-lashings',
      category: 'bushcraft',
      categoryLabel: 'Bushcraft & Hunting',
      keywords: 'knots bowline clove hitch taut line truckers prusik figure 8 palomar lashing rope cordage',
      title: 'Essential Field Knots & Lashings',
      sub: 'Core utility knots, shelter hitches, fishing knots & timber lashings',
      severity: 'GUIDE',
      lastReviewed: '2026-12-04 (Grounded in Ashley Book of Knots Extracts)',
      sources: [
        'The Ashley Book of Knots (Extracts)',
        'Timber Frame Construction Guide'
      ],
      warning: 'Every knot reduces rope breaking strength by 15–40%. Dress and tighten every knot neatly before loading, leave at least a 4–6 inch working tail (or tie a stopper backup), and NEVER use improvised cordage for life-safety vertical climbing.',
      steps: [
        'Bowline (Non-Slip Fixed Loop): Form a small overhand loop ("rabbit hole") in the standing part, pass the working end UP through the hole, AROUND behind the standing line, and back DOWN through the hole. Pull tight; never jams even under heavy load.',
        'Clove Hitch & Timber Hitch (Anchor to Tree/Pole): Clove hitch = two opposing half-hitches crossing over themselves around a post (fast to adjust; secure with two half-hitches for permanent loads). Timber hitch = pass around log, wrap tail around itself 3+ times for dragging heavy timber.',
        'Taut-Line Hitch / Midshipman\'s Hitch (Adjustable Guyline): Tie two wraps inside the loop around the standing part and one locking wrap outside. Slides easily to tension tarp guylines and locks under pull.',
        'Trucker\'s Hitch (3:1 Tie-Down Tension): Tie an alpine butterfly or slip loop midway down the rope, run the working end around the anchor and back through that loop as an improvised pulley, pull down hard for mechanical advantage, and finish with a slipped double half-hitch.',
        'Prusik Hitch (Friction Slide on Ridgeline): Wrap a smaller-diameter cord loop 3 times inside itself around a thicker taut ridgeline. Slides freely when pushed by hand; grips tight under load to hold tarps or haul lines.',
        'Fishing Knots (Palomar & Improved Clinch): For braided or mono hooks/swivels, double 6 in. of line, pass the loop through the hook eye, tie a loose overhand knot, pass the loop completely over the hook, wet with saliva, and cinch smoothly.',
        'Square & Diagonal Lashings (Shelter Poles): Start with a clove hitch on the vertical pole, make 3–4 tight wrapping turns around both poles, add 2–3 tight frapping turns between the poles to lock tension, and finish with a clove hitch.'
      ],
      mermaid: `flowchart TD
  A["What Do You Need the Rope to Do?"] --> B{"Task Type?"}
  B -- "Fixed Non-Slip Loop" --> C["Bowline or Figure-8 on a Bight"]
  B -- "Anchor to Tree / Post" --> D["Clove Hitch + 2 Half-Hitches"]
  B -- "Tighten Tarp / Cargo" --> E["Taut-Line Hitch or Trucker's Hitch (3:1)"]
  B -- "Slide & Grip a Line" --> F["Prusik Hitch (3 Wraps)"]
  B -- "Join Two Poles" --> G["Square Lashing (90 deg) or Diagonal (X)"]
  B -- "Tie Hook / Fishing Line" --> H["Palomar Knot (Wet Before Cinching)"]`,
      refs: [
        { label: 'Ashley Book of Knots Extracts', url: './archives/library/bushcraft/Ashley_Book_of_Knots_Extracts.pdf#page=1' },
        { label: 'Timber Frame Construction Guide', url: './archives/library/shelter/Timber_Frame_Construction_Guide.pdf#page=20' }
      ]
    },
    {
      id: 'traps-snares-fishing',
      category: 'bushcraft',
      categoryLabel: 'Bushcraft & Hunting',
      keywords: 'traps snares fishing deadfall figure 4 paiute small game rabbit fish weir gorge hook trotline',
      title: 'Small Game Traps, Snares & Improvised Fishing',
      sub: 'Passive calorie procurement: snares, deadfalls, fish traps & lines',
      severity: 'GUIDE',
      lastReviewed: '2026-12-04 (Grounded in Trapping & Snaring Techniques)',
      sources: [
        'Trapping and Snaring Techniques (pp. 2, 7, 15)'
      ],
      warning: 'SURVIVAL & LEGAL NOTICE: Outside a true life-threatening survival emergency, snares, deadfalls, and unattended fish traps are strictly regulated or illegal in most jurisdictions. Never set spring-poles or heavy deadfalls where people or pets could trigger them; mark your trap-line and dismantle all traps when leaving.',
      steps: [
        'Scout Game Trails First: Set traps ONLY on active sign (narrow runs under brush, fresh droppings, tracks, gnawed bark, creek pinch points) — never randomly in open woods. Set many simple traps (10–20+) rather than one complex trap.',
        'Simple Loop Snare (Rabbits/Squirrels): Use 22–26 gauge brass/steel wire or waxed braided cord with a small sliding noose. For rabbits, form a fist-sized loop (3.5–4 in. diameter) positioned 3 fingers above the trail, anchored solidly to a live root or heavy drag stick; funnel the sides lightly with dead twigs.',
        'Figure-4 & Paiute Deadfall (Rodents/Small Game): Use a flat heavy rock/log 4–5x the target animal\'s weight. Carve crisp square notches on the vertical post, angled lever, and horizontal bait stick (or use a cord-and-toggle Paiute trigger for hair-trigger sensitivity) so the bait sits directly under the crushing edge.',
        'Funnel Fish Trap & Rock Weir: In shallow creeks, build a V-shaped stone or stake weir pointing downstream into a woven willow/bottle funnel trap (narrow inner opening ~2–3 in. wide) so fish swim in easily but cannot locate the exit.',
        'Improvised Gorge Hooks & Trotlines: Carve a 1–1.5 in. double-pointed hardwood/bone splinter notched in the center, tie strong line to the middle, and bury it lengthwise inside bait (worms, grubs, fish guts). For passive overnight fishing, tie short drop-lines spaced 2 ft apart along a main bank-to-bank trotline.',
        'Trap-Line Cadence & Hygiene: Check every trap at dawn and dusk to prevent scavengers/spoilage and minimize suffering; wash hands after handling wild rodents/rabbits and cook all wild fish/game thoroughly to kill parasites.'
      ],
      mermaid: `flowchart TD
  A["Passive Food Procurement"] --> B{"Waterway or Land?"}
  B -- "Shallow Creek / Pond" --> C["Rock V-Weir + Woven Funnel Trap"]
  B -- "Deep Bank / River" --> D["Baited Trotline or Gorge Hook"]
  B -- "Active Small-Game Run" --> E{"Wire / Cord Available?"}
  E -- Yes --> F["Fist-Sized Loop Snare (3 Fingers High) + Funnel Twigs"]
  E -- No --> G["Figure-4 or Paiute Deadfall on Bait Trail"]
  C --> H["Check Dawn & Dusk + Cook Thoroughly"]
  D --> H
  F --> H
  G --> H`,
      refs: [
        { label: 'Trapping & Snaring Techniques (Snares p. 7)', url: './archives/library/bushcraft/Trapping_and_Snaring_Techniques.pdf#page=7' },
        { label: 'Trapping & Snaring Techniques (Fishing p. 15)', url: './archives/library/bushcraft/Trapping_and_Snaring_Techniques.pdf#page=15' }
      ]
    },
    {
      id: 'field-shelters-building',
      category: 'bushcraft',
      categoryLabel: 'Bushcraft & Hunting',
      keywords: 'shelter tarp lean to debris hut a-frame ridgeline snow trench timber frame earthbag cob',
      title: 'Field Shelters & Weatherproof Building',
      sub: 'Site selection, rapid tarp/debris shelters & longer-term framing',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Timber Frame, Pole Barn & Earthbag Manuals)',
      sources: [
        'Timber Frame Construction Guide',
        'Pole Barn and Light Framing',
        'Earthbag and Cob Architecture'
      ],
      warning: 'SITE SAFETY FIRST: Look UP for dead standing trees or hanging limbs ("widowmakers") and look DOWN for dry creek beds (flash-flood zones), cold air drainage pockets, and fire/CO hazards. NEVER run an open fire or camp stove inside a sealed shelter.',
      steps: [
        'Pick a Safe Micro-Site: Choose flat, slightly elevated well-drained ground sheltered from prevailing wind, away from dead snags, rockfall chutes, and insect-heavy stagnant marshes.',
        'Prioritize Ground Insulation (Conduction kills fastest): Before building walls, lay a compressed bed 6–8 inches thick of dry pine needles, leaves, ferns, bark, or foam pads — cold earth steals body heat 25x faster than air.',
        'Rapid Tarp A-Frame or Plow-Point (5–10 min): String a taut ridgeline chest-to-waist high between two live trees (bowline + trucker\'s hitch), secure tarp corners with Prusik loops, pitch windward side low to the ground, and stake tight with taut-line hitches.',
        'No-Tarp Debris Hut (Cold-Weather Survival): Prop a sturdy 9–11 ft ridgepole onto a waist-high fork/stump, lean ribbing sticks down both sides at 45°, keep the interior barely larger than your body, and pile 2–3 FEET of dry leaves/debris over the frame plus a plug door.',
        'Lean-To + Fire Reflector (Milder/Wooded Camps): Face the open side perpendicular to prevailing wind, build a log/stone reflector wall 5–6 ft in front of the fire to bounce radiant heat back into the shelter, and dig a small perimeter drainage trench if heavy rain is expected.',
        'Semi-Permanent & Long-Term Builds: For multi-week/permanent structures, anchor posts below frost line or onto rubble-trench/stone footings, shed water with generous roof overhangs (>= 18 in.), brace walls diagonally against wind racking, and elevate earthbag/cob walls on a gravel moisture break.'
      ],
      mermaid: `flowchart TD
  A["Need Shelter Fast"] --> B["Check Overhead Widowmakers & Drainage"]
  B --> C{"Have Tarp / Poncho?"}
  C -- Yes --> D["Taut Ridgeline -> Low A-Frame or Plow-Point"]
  C -- No --> E{"Deep Dry Snow?"}
  E -- Yes --> F["Snow Trench or Quinzhee + Vent Hole"]
  E -- No --> G["Small Debris Hut (2-3 ft Leaf Roof + 8 in. Bed)"]
  D --> H["Build Thick Dry Ground Bed First"]
  F --> H
  G --> H`,
      refs: [
        { label: 'Timber Frame Construction Guide (p. 20)', url: './archives/library/shelter/Timber_Frame_Construction_Guide.pdf#page=20' },
        { label: 'Pole Barn & Light Framing', url: './archives/library/shelter/Pole_Barn_and_Light_Framing.pdf#page=1' },
        { label: 'Earthbag & Cob Architecture (p. 5)', url: './archives/library/shelter/Earthbag_and_Cob_Architecture.pdf#page=5' }
      ]
    },
    {
      id: 'hunting-field-dressing',
      category: 'bushcraft',
      categoryLabel: 'Bushcraft & Hunting',
      keywords: 'hunting tracking blood trail field dressing gutting game care deer rabbit skinning quartering meat',
      title: 'Hunting, Tracking & Field Dressing Game',
      sub: 'Ethical trailing, clean evisceration, rapid cooling & meat safety',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Field Dressing & Game Care Manual)',
      sources: [
        'Field Dressing and Game Care (Manual)'
      ],
      warning: 'DISEASE & FOOD SAFETY: Wear gloves if available and wash hands/knives thoroughly. Do NOT eat animals that appeared emaciated, stumbling, unafraid of humans, or have spotted/abscessed livers (tularemia/CWD risk). Never cut into spinal cord or brain tissue in cervids (deer/elk). Cool meat below 40°F (4°C) as fast as possible.',
      steps: [
        'Post-Shot Wait & Blood Trailing: After a clean broadside vital-zone shot, mark the exact impact spot and wait 20–30 minutes (longer if gut-shot suspected) so the animal beds down instead of running miles. Read sign: bright frothy pink blood = lung; dark crimson = heart/liver; greenish/digested matter = paunch.',
        'Verify & Position Carcass: Approach from behind the spine, confirm no blink reflex when touching the eye with a stick, and prop the carcass belly-up with the head uphill so gravity aids drainage.',
        'Clean Ventral Cut (Avoid Puncturing Gut): Make a shallow pinch cut through hide and muscle just below the sternum; slide two fingers blade-up under the abdominal wall as a guard and unzip smoothly down toward the pelvis without nicking the stomach or bladder.',
        'Free Pelvis, Diaphragm & Windpipe: Ring cleanly around the anus/urogenital tract and tie off the lower intestine/bladder neck with cord so waste never touches meat. Reach forward, cut the diaphragm tightly around the ribcage, sever the windpipe/esophagus high in the chest, and roll all viscera out onto the ground downhill.',
        'Inspect Organs & Rapidly Cool Meat: Check the liver and lungs for abnormal white spots or abscesses; wipe blood clots from the chest cavity with clean dry cloth/grass (avoid washing with dirty creek water unless immediately patting dry), prop the ribcage open with a clean stick, and hang in shade or quarter into breathable game bags immediately in warm weather (> 50°F).',
        'Safe Cooking Temperatures: Cook wild venison/red meat cuts to >= 160°F (ground/sausage >= 165°F), wild bear/pork/cougar strictly >= 165–170°F throughout (Trichinella risk — never rare), and wild fowl/small game >= 165°F.'
      ],
      mermaid: `flowchart TD
  A["Clean Shot Fired"] --> B["Mark Spot & Wait 20-30 Min"]
  B --> C["Follow Blood Sign -> Verify Expired"]
  C --> D["Prop Head Uphill -> Guarded Belly Cut"]
  D --> E["Tie Off Colon/Bladder -> Cut Diaphragm & Windpipe"]
  E --> F["Roll Viscera Out -> Inspect Liver/Lungs"]
  F --> G{"Abnormal Spots / Emaciated?"}
  G -- Yes --> H["Do Not Consume — Isolate & Clean Tools"]
  G -- No --> I["Prop Open / Quarter & Cool Below 40F Fast"]`,
      refs: [
        { label: 'Field Dressing & Game Care Manual', url: './archives/library/bushcraft/Field_Dressing_and_Game_Care.pdf#page=1' },
        { label: 'Solar Dehydrating & Smoking (Preserving Meat)', url: './archives/library/food/Solar_Dehydrating_and_Smoking.pdf#page=1' }
      ]
    },

    /* ======================================================================
       ENERGY GENERATION
       ====================================================================== */
    {
      id: 'power-rf-comms',
      category: 'energy',
      categoryLabel: 'Energy Generation',
      keywords: 'generator carbon monoxide transfer switch lifepo4 radio ham gmrs noaa dipole frequency comms',
      title: 'Generator Safety & Emergency RF Comms',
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
        'DC Battery Safety: Install an inline fuse/breaker within 7 inches of the battery positive terminal; verify open-circuit solar Voc does not exceed MPPT controller limit in freezing temps.',
        'NOAA Weather Radio (VHF Listen-Only — no license needed): 162.400, 162.425, 162.450, 162.475, 162.500, 162.525, 162.550 MHz.',
        'VHF/UHF Line-of-Sight Simplex Calling: 146.520 MHz (2m Ham), 446.000 MHz (70cm Ham), FRS/GMRS Ch. 1 (462.5625 MHz) & Ch. 20 (462.6750 MHz). Note: listening requires no license; transmitting on Ham/GMRS bands requires an appropriate license except immediate life-safety distress where permitted by law.',
        'HF NVIS Regional Emergency (100–400 mi): 40m band (7.240–7.290 MHz day) / 80m band (3.850–3.990 MHz night); half-wave dipole total ft = 468 / Freq(MHz) (licensed amateur operators).'
      ],
      mermaid: null,
      refs: [
        { label: 'Off-Grid Solar PV Design Guide (p. 9)', url: './archives/library/energy/Offgrid_Solar_PV_Design_Guide.pdf#page=9' },
        { label: 'US Army Tactical Radio FM 24-18', url: './archives/library/mechanics/US_Army_Tactical_Radio_FM_24-18.pdf#page=1' }
      ]
    },
    {
      id: 'solar-pv-setup',
      category: 'energy',
      categoryLabel: 'Energy Generation',
      keywords: 'solar pv panels mppt battery lifepo4 agm inverter wiring series parallel voc fuse charge controller',
      title: 'Off-Grid Solar PV & Battery Bank Setup',
      sub: 'Array sizing, series/parallel wiring, MPPT order & DC fusing',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Off-Grid Solar PV Design Guide)',
      sources: [
        'Off-Grid Solar PV Design Guide (pp. 9, 14)'
      ],
      warning: 'DC ARC & BATTERY HAZARD: Solar panels produce live voltage whenever light hits them (cover with cardboard/tarp while wiring). High-current battery banks can vaporize metal wrenches — remove rings/watches, use insulated tools, and ALWAYS fuse within 7 inches of the battery positive post.',
      steps: [
        'Audit Daily Load First: Sum Watt-hours/day for every critical load (Watts x Hours). Divide by ~0.75 for inverter/wiring losses, then divide by local Peak Sun Hours (typically 3–5 hrs) to size array watts — use the built-in Solar & Battery Calculator.',
        'Choose Series vs. Parallel Wiring: Series (+ to -) adds Voltage (less wire loss, needs MPPT; keep cold-weather Voc at least 20% below controller max rating). Parallel (+ to +, - to -) adds Amps (better under partial shading, requires thicker cable and string fuses for 3+ strings).',
        'Aim & Shade Discipline: Face panels true South (Northern Hemisphere; true North in Southern) tilted near your latitude angle (latitude + 15° for winter optimization). Even shading 10% of one panel can drop a series string\'s output by 50–80%.',
        'Strict Commissioning Sequence (Prevents Frying Controller): 1) Connect BATTERY to MPPT charge controller FIRST (so controller auto-detects 12V/24V/48V). 2) Verify polarity & voltage with a multimeter. 3) Connect SOLAR PV array LAST via a DC disconnect breaker. Disconnect in reverse order (PV off first, then battery).',
        'Battery Protection & Chemistry Rules: Never discharge Lead-Acid/AGM below 50% SoC (~12.1V resting); LiFePO4 handles 80–90% DoD cleanly but MUST NEVER be charged below 0°C (32°F) without a low-temp BMS cutoff or battery heater.',
        'Wire Gauge & Grounding: Keep DC battery-to-inverter runs short and oversized (< 3% voltage drop), crimp lugs tightly with heat-shrink, and add surge/lightning arrestors on long exterior PV runs.'
      ],
      mermaid: `flowchart LR
  A["Solar Array (Covered During Wiring)"] --> B["DC PV Breaker"]
  B --> C["MPPT Charge Controller"]
  C --> D["Battery Fuse (<= 7 in. from +)"]
  D --> E["Battery Bank (Connect FIRST!)"]
  E --> F["Main Fuse + Switch -> Inverter / DC Loads"]`,
      refs: [
        { label: 'Off-Grid Solar PV Design Guide (p. 9)', url: './archives/library/energy/Offgrid_Solar_PV_Design_Guide.pdf#page=9' },
        { label: 'Off-Grid Solar PV Design Guide (p. 14)', url: './archives/library/energy/Offgrid_Solar_PV_Design_Guide.pdf#page=14' }
      ]
    },
    {
      id: 'wind-turbine-generation',
      category: 'energy',
      categoryLabel: 'Energy Generation',
      keywords: 'wind turbine blades tower rectifier dump load furling alternator brake off-grid power',
      title: 'DIY Wind Turbine Siting, Wiring & Braking',
      sub: 'Clean wind tower siting, 3-phase rectification, furling & dump loads',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in DIY Wind Turbine Construction Manual)',
      sources: [
        'DIY Wind Turbine Construction (pp. 6–7)'
      ],
      warning: 'RUNAWAY TURBINE HAZARD: NEVER disconnect a spinning wind turbine from its battery/dump load — unloaded blades can overspeed and shatter violently. Always wire a diversion dump-load resistor and a 3-phase shorting brake switch BEFORE raising the tower.',
      steps: [
        'Wind Siting Rule (Power scales with Wind Speed CUBED): Place the rotor at least 30 ft (9 m) ABOVE any tree, barn, or obstacle within 300 ft (90 m). Turbulent ground-level wind destroys bearings and produces almost no power.',
        'Tower Guying & Fall Zone: Use a tilt-up guyed mast anchored at 3 or 4 points (>= 50% of tower height out from base) with a clear maintenance fall zone well away from living structures and power lines.',
        'Rotor Balance & Overspeed Protection: Static-balance carved/molded blades to within a few grams (vibration loosens hardware fast) and verify the hinged tail-furling mechanism pivots freely to turn the rotor out of gale-force winds.',
        '3-Phase AC to DC Rectification: Run 3-phase wild AC down the tower (lower line loss than low-voltage DC), route through a heavy-duty 3-phase shorting brake switch, then into a heatsinked 3-phase bridge rectifier before the charge controller.',
        'Mandatory Diversion / Dump Load Controller: Unlike solar panels, wind turbines CANNOT simply be open-circuited when batteries reach 100%. Use a diversion controller that shunts excess power into an air- or water-heating dump resistor rated >= 125% of turbine peak watts.',
        'Safe Maintenance Shutdown: Wait for a calm wind window, flip the 3-phase brake switch to stall the rotor (shorting the stator phases creates electromagnetic drag), tie off a blade mechanically, and only then service wiring or bearings.'
      ],
      mermaid: `flowchart LR
  A["3-Phase Wind Alternator + Furling Tail"] --> B["3-Phase Shorting Brake Switch"]
  B --> C["Bridge Rectifier (AC -> DC)"]
  C --> D["Battery Bank (Fused)"]
  D --> E["Diversion Controller"]
  E --> F["Heating Dump Load (Prevents Overcharge & Runaway)"]`,
      refs: [
        { label: 'DIY Wind Turbine Construction (p. 6)', url: './archives/library/energy/DIY_Wind_Turbine_Construction.pdf#page=6' },
        { label: 'DIY Wind Turbine Construction (p. 7)', url: './archives/library/energy/DIY_Wind_Turbine_Construction.pdf#page=7' }
      ]
    },
    {
      id: 'micro-hydro-generation',
      category: 'energy',
      categoryLabel: 'Energy Generation',
      keywords: 'hydro micro-hydroelectric water wheel pelton turgo penstock head flow intake stream power',
      title: 'Micro-Hydroelectric Intake, Head & Turbine',
      sub: 'Measuring head/flow, penstock sizing, Pelton vs. Turgo & 24/7 power',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Micro-Hydroelectric Engineering Manual)',
      sources: [
        'Micro-Hydroelectric Engineering (pp. 10, 12)'
      ],
      warning: 'HIGH-PRESSURE & ELECTRICAL SAFETY: Pressurized penstock jets and spinning runners can cause severe injury; anchor bends in concrete/stone thrust blocks to resist water hammer, keep generator electronics dry above flood level, and ALWAYS wire a diversion dump load so the turbine never free-spins unloaded.',
      steps: [
        'Measure Vertical Head & Flow Rate First: Power (Watts) ≈ 7 × Head(meters) × Flow(Liters/sec) (assuming ~70% system efficiency; or Watts ≈ Head(ft) × Flow(GPM) / 10). Even a small 100 W continuous hydro stream delivers 2,400 Wh/day — equal to ~600–800 W of solar!',
        'Design a Self-Cleaning Intake & Settling Basin: Divert only a fraction of creek flow through a sloped Coanda or fine mesh trash screen into a quiet settling box so sand/gravel drops out before entering the pipe (silt erodes nozzles and turbine buckets fast).',
        'Size & Bury the Penstock Pipe: Use smooth HDPE/PVC pipe sized generously to keep friction head loss under 10–15%. Slope continuously downhill (no high spots that trap air locks), install an intake shutoff valve, and stake/bury pipe against UV and freezing.',
        'Match Turbine Type to Site: High Head (> 50 ft) + Low Flow -> Pelton wheel with tuned needle jet(s); Medium Head (15–50 ft) -> Turgo or Crossflow; Low Head (< 15 ft) + High Flow -> Propeller/Kaplan or overshot waterwheel.',
        'Transmission & Diversion Control: For long runs (> 100 ft) from creek to cabin, transmit at higher voltage (48V–120V+ DC or 3-phase AC) and step down via an MPPT/charge controller at the battery bank, paired with an always-connected diversion dump load.',
        'Seasonal & Flood Resilience: Mount the powerhouse above the 50-year high-water mark, keep a clean tailrace exit so water never backs up into the runner, and inspect the intake screen daily during autumn leaf drop.'
      ],
      mermaid: `flowchart LR
  A["Creek Intake + Trash Screen"] --> B["Settling Box (Drops Silt)"]
  B --> C["Downhill Penstock Pipe (No Air Traps)"]
  C --> D{"Vertical Head?"}
  D -- "High (>50 ft)" --> E["Pelton Nozzle + Wheel"]
  D -- "Low (<15 ft)" --> F["Propeller / Waterwheel"]
  E --> G["Generator -> Dump Load + Battery Bank"]
  F --> G`,
      refs: [
        { label: 'Micro-Hydroelectric Engineering (p. 10)', url: './archives/library/energy/Micro_Hydroelectric_Engineering.pdf#page=10' },
        { label: 'Micro-Hydroelectric Engineering (p. 12)', url: './archives/library/energy/Micro_Hydroelectric_Engineering.pdf#page=12' }
      ]
    },

    /* ======================================================================
       FIELD ENGINEERING
       ====================================================================== */
    {
      id: 'pulley-rigging-engineering',
      category: 'engineering',
      categoryLabel: 'Field Engineering',
      keywords: 'pulley rigging mechanical advantage z-drag 3:1 2:1 4:1 block tackle spanish windlass leverage hoist haul',
      title: 'Pulley Systems, Mechanical Advantage & Rigging',
      sub: '2:1, 3:1 Z-drag, 4:1 block-and-tackle, windlass & anchor load math',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Machinery\'s Handbook & Ashley Book of Knots)',
      sources: [
        'Machinery\'s Handbook Extracts (p. 13, 299)',
        'The Ashley Book of Knots Extracts'
      ],
      warning: 'STORED ENERGY & SNAP-BACK HAZARD: Under heavy tension, a parted rope, snapped anchor, or failing carabiner whips back with lethal force. Stand well outside the "bight" (inside V-angle of redirected lines), drape a heavy blanket/jacket over tensioned haul lines to damp snap-back, and use at least a 5:1 working-load safety factor (10:1 for human loads).',
      steps: [
        'Calculate Real Mechanical Advantage (MA): Count the rope strands supporting the MOVING load pulley (not the final redirect). Subtract ~10–15% friction loss per ball-bearing pulley (up to 30–40% over a bare carabiner or smooth log).',
        '2:1 Simple Haul (Moving Pulley on Load): Anchor one end of the rope to a solid tree/beam, run the rope through a pulley attached directly to the heavy load, and pull back toward the anchor. Pull force ≈ Load / 2 (you pull 2 ft of rope per 1 ft of load movement).',
        '3:1 Z-Drag (Vehicle / Log / Rescue Recovery): Attach main line to load, run to a fixed anchor pulley, redirect back toward the load, clip a Prusik hitch + second pulley onto the main line, and pull back toward the anchor. Add a second Prusik behind the anchor pulley as an automatic progress-capture ratchet so the load never slips back.',
        '4:1 Block-and-Tackle (Heavy Vertical Lifting): Pair two double-sheave pulley blocks (anchor block + load block). Thread rope sequentially across all 4 sheaves and tie off the dead end to the becket on the anchor block; ideal for lifting engines, timber bents, or heavy game.',
        'Spanish Windlass (Zero-Pulley Field Winch): Loop strong rope between anchor and load, insert a sturdy green hardwood lever pole through the center of the loop, and twist/wind the loop around a vertical stake like a giant tourniquet — generates massive short-distance pulling force (secure lever end so it cannot unwind violently!).',
        'Anchor Angle & Critical Load Rule: When rigging a two-point V-anchor, keep the interior angle <= 60° (each leg carries ~58% of load). NEVER exceed 120° — at 120° each anchor leg carries 100% of the total load, and at 150° load skyrockets to nearly 200% per leg!'
      ],
      mermaid: `flowchart TD
  A["Heavy Load to Lift or Pull"] --> B{"Gear Available?"}
  B -- "2 Pulleys + Prusik" --> C["3:1 Z-Drag + Progress-Capture Prusik"]
  B -- "Double-Sheave Blocks" --> D["4:1 Block & Tackle (Vertical Lift)"]
  B -- "1 Pulley Only" --> E["2:1 Moving Pulley on Load"]
  B -- "Rope & Poles Only" --> F["Spanish Windlass or Lever + Fulcrum"]
  C --> G["Keep V-Anchor Angle <= 60 deg + Stand Out of Snap-Back Zone"]
  D --> G
  E --> G
  F --> G`,
      refs: [
        { label: 'Machinery\'s Handbook Extracts (Pulleys p. 13)', url: './archives/library/mechanics/Machinerys_Handbook_Extracts.pdf#page=13' },
        { label: 'Ashley Book of Knots Extracts (Rigging)', url: './archives/library/bushcraft/Ashley_Book_of_Knots_Extracts.pdf#page=1' }
      ]
    },
    {
      id: 'structural-fallout-shelters',
      category: 'engineering',
      categoryLabel: 'Field Engineering',
      keywords: 'sheltering permanent shelter earthbag cob timber frame pole barn fallout bunker trench shielding radiation',
      title: 'Permanent & Fallout Shelters (Earthbag, Timber & Trench)',
      sub: 'Long-term earthbag/timber construction & expedient earth-shielded fallout shelters',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Earthbag, Timber Frame, Pole Barn & NWSS Manuals)',
      sources: [
        'Earthbag and Cob Architecture (pp. 5, 9)',
        'Timber Frame Construction Guide (p. 20)',
        'Pole Barn and Light Framing (p. 3)',
        'Nuclear War Survival Skills (pp. 5, 38)'
      ],
      warning: 'STRUCTURAL COLLAPSE & VENTILATION HAZARD: Wet earth weighs ~100–120 lb per cubic foot — NEVER overload unengineered roofs or dig deep unshored trenches in sandy/wet soil. Every sealed or earth-covered shelter MUST have unobstructed low-intake / high-exhaust ventilation (Kearny Air Pump or dual baffled vents) to prevent CO2 buildup and heat stroke.',
      steps: [
        'Foundation & Moisture Control (The #1 Longevity Rule): Build on high, well-drained ground with a "good hat and good boots" — dig a gravel-filled rubble trench below frost line (with French drain outlet) so capillary ground water never wicks into earthbag, cob, or timber sills.',
        'Earthbag / Superadobe Walls: Fill polypropylene bags with moist roadbase/clay-sand mix (passes the drop test without crumbling), tamp each course rock-solid, run two strands of 4-point barbed wire between EVERY course for tensile friction lock, buttress long straight walls (or build curved/dome walls), and protect bags from UV with lime or earthen plaster.',
        'Timber Frame & Pole-Barn Framing: Set rot-resistant posts (cedar/locust/treated) on gravel pads below frost line, lock beams with pegged mortise-and-tenon joinery or through-bolted gussets, install 45° knee/diagonal wind braces in every corner bay, and build roof overhangs >= 18–24 in. to shed rain away from walls.',
        'Expedient Fallout Trench Shelter (Nuclear War Survival Skills): If facing acute radiological fallout with no deep basement, dig a narrow covered trench (~3 ft wide x 4–5 ft deep) topped with sturdy poles/doors, a waterproof plastic/tarp rain-shedding layer, and at least 2–3 FEET of mounded packed earth (every 3.6 in. of packed earth halves gamma radiation — 36 in. cuts dose by > 99%!).',
        'Fallout Ventilation & 7-10 Rule: Offset entrance and exhaust openings with 90° right-angle baffles (gamma rays travel straight lines, air turns corners). Stay sheltered for at least 48–72 hours (every 7x increase in time after blast reduces fallout dose rate by ~10x) with stored water (1 gal/person/day) and sanitation buckets inside.'
      ],
      mermaid: `flowchart TD
  A["Long-Term or High-Threat Shelter"] --> B{"Primary Goal?"}
  B -- "Permanent Off-Grid Cabin" --> C["Rubble-Trench Footing -> Earthbag + Barbed Wire OR Braced Timber Frame"]
  B -- "Fast Utility Structure" --> D["Pole-Barn Posts Below Frost Line + Diagonal Bracing + Wide Eaves"]
  B -- "Acute Fallout Shielding" --> E["Covered Trench + Waterproof Layer + 2-3 ft Packed Earth + 90-deg Baffled Vents"]`,
      refs: [
        { label: 'Earthbag & Cob Architecture (Foundations p. 5)', url: './archives/library/shelter/Earthbag_and_Cob_Architecture.pdf#page=5' },
        { label: 'Timber Frame Construction Guide (p. 20)', url: './archives/library/shelter/Timber_Frame_Construction_Guide.pdf#page=20' },
        { label: 'Pole Barn & Light Framing (p. 3)', url: './archives/library/shelter/Pole_Barn_and_Light_Framing.pdf#page=3' },
        { label: 'Nuclear War Survival Skills (Expedient Shelters p. 38)', url: './archives/library/medical/Nuclear_War_Survival_Skills.pdf#page=38' }
      ]
    },
    {
      id: 'small-engine-diesel',
      category: 'engineering',
      categoryLabel: 'Field Engineering',
      keywords: 'generator small engine diesel carburetor spark plug compression no start fuel troubleshooting',
      title: 'Small Engine, Generator & Diesel Troubleshooting',
      sub: 'Fast Fuel / Air / Spark / Compression no-start diagnostics',
      severity: 'GUIDE',
      lastReviewed: '2026-12-04 (Grounded in Small Engine & Diesel Troubleshooting)',
      sources: [
        'Small Engine and Diesel Troubleshooting (pp. 28, 30)'
      ],
      warning: 'BURN, FIRE & HIGH-PRESSURE FUEL HAZARD: Disconnect the spark plug boot before rotating blades or working near fuel lines. NEVER check high-pressure diesel injector spray with your bare fingers — diesel injection pressure can penetrate skin and cause fatal tissue necrosis. Work outdoors away from flames.',
      steps: [
        'Check the 3 "Dumb" Killers First: Verify fuel valve is ON, engine oil is full (most portable generators silently ground out ignition via a low-oil shutdown sensor!), and the ignition/breaker switch is ON.',
        'Spark Test (Gas Engines): Remove the spark plug, inspect for oil fouling/wet gas/carbon, reconnect the plug boot, hold the metal threads firmly against bare unpainted engine metal with insulated pliers, and pull the starter cord — look for a crisp bright blue spark (no spark = bad plug, shorted kill wire, low-oil sensor, or failed magneto coil).',
        'Fuel Delivery & Carburetor Check: Confirm fresh gas reaches the carb bowl (open bowl drain screw briefly). Stale ethanol gas turns to varnish and plugs the tiny main/pilot jets — remove the bowl, poke jets gently with a soft copper wire strand (never a steel drill), and flush with clean fuel/carb cleaner.',
        'Air & Exhaust Check: Remove a clogged/oil-soaked air filter momentarily to test starting, verify the choke butterfly actually closes when cold and opens warm, and check the muffler spark-arrestor screen for carbon blockage.',
        'Diesel No-Start Sequence: Diesels need Compression + Heat + Airless Fuel. Verify strong cranking battery voltage, test glow plugs/intake heater, replace plugged water-separator fuel filters, and bleed trapped air from the low-pressure lift pump to the injector pump bleed screw (and crack injector lines slightly while cranking until bubble-free fuel pulses).',
        'Long-Term Storage Rule: Always shut off the fuel petcock and run carbureted engines completely dry before storage, add fuel stabilizer, and change oil every 50–100 runtime hours.'
      ],
      mermaid: `flowchart TD
  A["Engine Cranks — Won't Start"] --> B["Check Oil Level, Kill Switch & Fuel Valve"]
  B --> C{"Gas or Diesel?"}
  C -- "Gasoline" --> D{"Bright Blue Spark at Plug?"}
  D -- No --> E["New Plug / Check Low-Oil Sensor & Ignition Coil"]
  D -- Yes --> F["Check Air Filter + Drain/Clean Carburetor Jets"]
  C -- "Diesel" --> G["Check Battery Speed & Glow Plugs"]
  G --> H["Drain Water Separator + Bleed Air from Fuel Lines"]`,
      refs: [
        { label: 'Small Engine & Diesel Troubleshooting (p. 28)', url: './archives/library/mechanics/Small_Engine_and_Diesel_Troubleshooting.pdf#page=28' },
        { label: 'Small Engine & Diesel Troubleshooting (p. 30)', url: './archives/library/mechanics/Small_Engine_and_Diesel_Troubleshooting.pdf#page=30' }
      ]
    },
    {
      id: 'welding-metal-fabrication',
      category: 'engineering',
      categoryLabel: 'Field Engineering',
      keywords: 'welding blacksmithing forge metal repair electrode battery trail weld steel temper quench',
      title: 'Field Welding, Blacksmithing & Metal Repair',
      sub: 'Stick/trail welding, steel prep, improvised forge & heat-treating',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Welding & Blacksmithing Manuals)',
      sources: [
        'Welding and Metal Fabrication (pp. 13, 20)',
        'Practical Blacksmithing and Forging (pp. 10, 14)'
      ],
      warning: 'ARC FLASH, FUME & EXPLOSION HAZARD: NEVER weld without a shade 10–12 welding lens (even 1 second of bare arc causes painful "arc eye" corneal burns). NEVER weld galvanized steel indoors (zinc fumes cause metal fume fever) and NEVER cut or weld sealed fuel tanks/drums (vapor explosion risk). Disconnect vehicle alternator/ECU before trail welding.',
      steps: [
        'Clean Base Metal First: Grind or file paint, rust, oil, and mill scale down to bright shiny metal along the joint; bevel thick steel (> 1/8 in.) into a 60° V-groove for full root penetration.',
        'Stick Electrode Selection (SMAW): Use E6011 (AC/DC+) for dirty, rusty, or field-repaired steel where deep penetration is needed; use E7018 (low-hydrogen, kept dry) for clean structural welds requiring high strength.',
        'Emergency 24V/36V Battery Trail Welding: Wire two or three 12V lead-acid batteries in SERIES (+ to - to +) using heavy jumper cables, clamp ground cleanly near the repair, hold a 3/32 in. E6011 or E6013 rod in insulated vise-grips, and weld in short 5–8 second bursts so batteries never overheat or vent hydrogen.',
        'Improvised Hardwood Charcoal Forge: Dig a shallow trench or line a brake drum with clay/ash, pipe a hair-dryer or hand-bellows tuyere horizontally into the bottom center, and burn lump hardwood charcoal or coal (never briquettes).',
        'Forging & Heat-Treating Color Guide: Forge mild/tool steel at bright orange-yellow (1,700–2,100°F); harden high-carbon tool steel by heating just past non-magnetic cherry red (~1,500°F) and quenching edge-first in warm oil; immediately temper at straw-to-bronze (400–500°F) so blades/chisels hold an edge without shattering.'
      ],
      mermaid: `flowchart TD
  A["Broken Critical Metal Part"] --> B{"Welder or Batteries Available?"}
  B -- "AC/DC Welder" --> C["Grind Bright -> Bevel Joint -> E6011/E7018 + Shade 10 Lens"]
  B -- "2-3x 12V Batteries" --> D["Series 24V-36V + Heavy Cables -> Short 5s Bursts (E6011)"]
  B -- "No Electrical Power" --> E["Brake-Drum Charcoal Forge -> Forge & Quench/Temper"]`,
      refs: [
        { label: 'Welding & Metal Fabrication (p. 13)', url: './archives/library/mechanics/Welding_and_Metal_Fabrication.pdf#page=13' },
        { label: 'Practical Blacksmithing & Forging (p. 10)', url: './archives/library/mechanics/Practical_Blacksmithing_and_Forging.pdf#page=10' }
      ]
    },
    {
      id: 'passive-thermal-woodgas',
      category: 'engineering',
      categoryLabel: 'Field Engineering',
      keywords: 'geothermal earth tube passive cooling heating wood gas gasifier rocket stove ventilation hvac',
      title: 'Passive Earth-Tube Cooling & Wood-Gas Heating',
      sub: 'Zero-grid subterranean thermal tempering & efficient biomass gasification',
      severity: 'HIGH',
      lastReviewed: '2026-12-04 (Grounded in Passive Earth-Tube HVAC & FEMA Wood-Gas Manuals)',
      sources: [
        'Passive Earth-Tube Geothermal HVAC',
        'FEMA Wood Gas Generator'
      ],
      warning: 'CARBON MONOXIDE & CONDENSATION SAFETY: Wood-gas generators produce lethal carbon monoxide (CO) and hydrogen gas — operate gasifiers STRICTLY outdoors with zero indoor piping leaks. Earth-tube cooling pipes MUST slope downward to a screened condensate drain to prevent standing water and toxic mold growth.',
      steps: [
        'Earth-Tube Geothermal Principle: Below 6–10 ft (2–3 m) underground, soil stays near your region\'s mean annual temperature (~50–60°F) year-round. Drawing intake air slowly through buried smooth-wall pipe pre-cools hot summer air and pre-warms freezing winter air with almost zero power.',
        'Earth-Tube Sizing & Mold Prevention: Bury 6–8 in. diameter smooth pipe 6–10 ft deep for 80–120 ft length, slope continuously at >= 2% grade toward a gravel sump/drain pump, screen both ends against rodents/insects, and keep air velocity low (< 500 ft/min) for maximum heat transfer.',
        'Passive Thermal Mass & Shading: Block summer sun outside the glass (awnings/shutters), open high and low vents at night to flush heat (stack effect), and seal air leaks before trying to heat or cool any room.',
        'Wood-Gas Stove / Generator Basics: Unlike open campfires (10–15% efficient), a downdraft gasifier or TLUD (top-lit updraft) wood-gas stove heats dry wood chips (< 15% moisture) in a low-oxygen chamber to release combustible syngas (CO + H2), then burns it cleanly with preheated secondary air.',
        'Engine Wood-Gas Safety (FEMA Gasifier): Before feeding wood gas into any stationary spark-ignition engine, ALWAYS cool the gas through a condenser and filter out tar/ash (hay/wood-chip + cloth filter) so valves and rings do not gum up; expect ~30–40% lower peak horsepower than gasoline.'
      ],
      mermaid: `flowchart LR
  A["Ambient Outdoor Air"] --> B["Screened Intake Hood"]
  B --> C["Buried Pipe 6-10 ft Deep (2% Slope to Drain)"]
  C --> D["Condensate Sump (Prevents Mold)"]
  D --> E["Tempered 50-60F Air -> Shelter"]`,
      refs: [
        { label: 'Passive Earth-Tube Geothermal HVAC', url: './archives/library/energy/Passive_Earth_Tube_Geothermal_HVAC.pdf#page=1' },
        { label: 'FEMA Wood Gas Generator', url: './archives/library/energy/FEMA_Wood_Gas_Generator.pdf#page=1' }
      ]
    }
  ];
})(window);
