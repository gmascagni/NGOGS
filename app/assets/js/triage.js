(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  let currentTriageCategory = 'identify';
  let currentTriageImageBase64 = null;
  let currentTriageFilename = '';
  let webcamStream = null;
  let webcamFacing = 'environment';
  let lastDiagnosticText = '';
  const selectedSymptomTags = new Set();
  let cachedCasesList = [];
  let editingCaseId = null;
  let confirmDeleteCaseId = null;

  const CASE_CATEGORIES = [
    { id: 'identify', label: 'Identify Specimen' },
    { id: 'plant', label: 'Crop Pathology' },
    { id: 'insect', label: 'Insect & Pest' },
    { id: 'medical', label: 'Wound Triage' },
    { id: 'foraging', label: 'Wild Foraging' },
    { id: 'mechanical', label: 'Mechanical' },
    { id: 'general', label: 'General' }
  ];

  const CASE_URGENCIES = [
    { id: 'routine', label: 'Routine' },
    { id: 'urgent', label: 'Urgent' },
    { id: 'emergency', label: 'Emergency' }
  ];

  const FORAGING_WARNING_TEXT =
    'CRITICAL FORAGING WARNING: Never eat, chew, or taste any wild plant or mushroom based on AI or photo identification. Small local vision models frequently misidentify deadly lookalikes (poison hemlock, water hemlock, death cap mushrooms). Confirm every specimen with at least two independent printed field guides or a qualified local expert. Any AI notes below are NOT an identification.';

  const TRIAGE_DATA = {
    identify: {
      title: 'Unknown Item & Specimen Identification',
      tags: [
        { id: 'tool_hardware', label: 'Hand Tool / Hardware / Fastener' },
        { id: 'electronic_part', label: 'Electronic Component / PCB / Wire' },
        { id: 'mechanical_part', label: 'Engine / Pump / Valve Component' },
        { id: 'mineral_rock', label: 'Rock / Mineral / Metallurgy Sample' },
        { id: 'plant_seed', label: 'Seed / Leaf / Botanical Specimen' },
        { id: 'medical_pharma', label: 'Medication / Pill / Surgical Tool' },
        { id: 'chemical_container', label: 'Chemical / Substance / Fluid' },
        { id: 'salvage_scrap', label: 'Scrap Material / Raw Stock' }
      ],
      refs: [
        { name: "Machinery's Handbook Technical Extracts", pages: '1,612 pgs - Tools & steels', url: './archives/library/mechanics/Machinerys_Handbook_Extracts.pdf' },
        { name: 'Small Engine & Diesel Repair (NAVEDTRA)', pages: '669 pgs - Hardware & blueprints', url: './archives/library/mechanics/Small_Engine_and_Diesel_Troubleshooting.pdf' },
        { name: 'Where There Is No Doctor (Werner)', pages: '503 pgs - Medicines & supplies', url: './archives/library/medical/Where_There_Is_No_Doctor.pdf' },
        { name: 'Edible Wild Plants Identification (Kallas)', pages: '410 pgs - Botanical taxonomy', url: './archives/library/agriculture/Edible_Wild_Plants_Identification.pdf' }
      ]
    },
    plant: {
      title: 'Crop & Plant Pathology',
      tags: [
        { id: 'interveinal_chlorosis', label: 'Yellowing Between Veins (Fe/Mg)' },
        { id: 'lower_leaf_yellow', label: 'Lower Leaf Yellowing (Nitrogen)' },
        { id: 'leaf_tip_burn', label: 'Tip / Margin Scorch (Potassium)' },
        { id: 'powdery_mildew', label: 'White Powdery Film (Fungal)' },
        { id: 'necrotic_spots', label: 'Dark Necrotic Lesions (Blight)' },
        { id: 'blossom_rot', label: 'Blossom End Rot (Calcium)' },
        { id: 'stem_wilting', label: 'Vascular Wilt / Root Rot' },
        { id: 'pest_damage', label: 'Foliage Chewing / Galling' }
      ],
      refs: [
        { name: 'Edible Wild Plants Identification (Kallas)', pages: '410 pgs - Taxonomy & recipes', url: './archives/library/agriculture/Edible_Wild_Plants_Identification.pdf' },
        { name: 'Where There Is No Doctor (Werner)', pages: '503 pgs - Austere herbal remedies', url: './archives/library/medical/Where_There_Is_No_Doctor.pdf' },
        { name: 'Home Canning & Preserving (USDA)', pages: '196 pgs - Pickling & cellaring', url: './archives/library/food/USDA_Complete_Guide_Home_Canning.pdf' },
        { name: 'Building Soils for Better Crops (SARE)', pages: '310 pgs - Soil biology & nutrients', url: './archives/library/agriculture/Soil_Biology_and_Regeneration.pdf' }
      ]
    },
    insect: {
      title: 'Insect & Agricultural Pest ID',
      tags: [
        { id: 'chewing_mouthparts', label: 'Defoliation / Skeletonized Leaves' },
        { id: 'piercing_sucking', label: 'Stippled Leaves / Honeydew (Aphids)' },
        { id: 'boring_frass', label: 'Stem Boring / Sawdust Frass' },
        { id: 'leaf_mining', label: 'Serpentine Leaf Mines' },
        { id: 'gall_formation', label: 'Abnormal Swelling / Gall' },
        { id: 'root_damage', label: 'Wilted Stems / Severed Roots' },
        { id: 'spider_mite_web', label: 'Fine Silken Webbing Under Leaves' },
        { id: 'vector_pest', label: 'Disease Vector (Thrips/Leafhopper)' }
      ],
      refs: [
        { name: 'Building Soils for Better Crops (SARE)', pages: '310 pgs - Ecological pest balancing', url: './archives/library/agriculture/Soil_Biology_and_Regeneration.pdf' },
        { name: 'The Organic Seed Grower (Navazio)', pages: '550 pgs - Integrated pest mgmt', url: './archives/library/agriculture/Seed_Saving_Handbook.pdf' },
        { name: 'Edible Wild Plants Identification (Kallas)', pages: '410 pgs - Plant morphology & hosts', url: './archives/library/agriculture/Edible_Wild_Plants_Identification.pdf' }
      ]
    },
    medical: {
      title: 'Wound & Infection Triage',
      tags: [
        { id: 'spreading_redness', label: 'Spreading Red Margin (Cellulitis)' },
        { id: 'purulent_drainage', label: 'Pus / Ooze / Drainage' },
        { id: 'throbbing_heat', label: 'Severe Throbbing Pain & Heat' },
        { id: 'fever_chills', label: 'Fever / Chills / Systemic Sepsis' },
        { id: 'dirty_puncture', label: 'Dirty Puncture / Tetanus Risk' },
        { id: 'deep_laceration', label: 'Deep Laceration (> 0.5 cm gap)' },
        { id: 'burn_blistering', label: 'Blistering / Charred Burn' },
        { id: 'foul_odor', label: 'Foul Odor / Tissue Necrosis' }
      ],
      refs: [
        { name: 'Where There Is No Doctor (Werner)', pages: '503 pgs - Ch. 10 & Ch. 15', url: './archives/library/medical/Where_There_Is_No_Doctor.pdf' },
        { name: 'Emergency War Surgery Manual', pages: '620 pgs - Ch. 3 Debridement', url: './archives/library/medical/Emergency_War_Surgery_Manual.pdf' },
        { name: 'US Army First Aid FM 4-25.11', pages: '224 pgs - Hemostasis & dressings', url: './archives/library/medical/US_Army_First_Aid_FM_4-25.11.pdf' }
      ]
    },
    foraging: {
      title: 'Wild Botanical & Foraging',
      tags: [
        { id: 'umbel_flower', label: 'Umbrella / Umbel Flower (Hemlock Alert!)' },
        { id: 'purple_stems', label: 'Purple / Mottled Spots on Stems' },
        { id: 'milky_sap', label: 'Milky / Discolored Latex Sap' },
        { id: 'three_leaf', label: 'Three-Leaf Cluster (Poison Ivy/Oak)' },
        { id: 'bitter_smell', label: 'Bitter Almond / Foul Odor' }
      ],
      refs: [
        { name: 'US Army Survival Manual FM 21-76 (Ch. 9 Plants)', pages: 'pp. 100–104 - Plant toxins & UET limits', url: './archives/library/bushcraft/Trapping_and_Snaring_Techniques.pdf#page=100' },
        { name: 'Edible Wild Plants Identification (Kallas)', pages: '410 pgs - Foraging & lookalikes', url: './archives/library/agriculture/Edible_Wild_Plants_Identification.pdf' },
        { name: 'Where There Is No Doctor (Werner)', pages: '503 pgs - Plant toxicity', url: './archives/library/medical/Where_There_Is_No_Doctor.pdf' },
        { name: 'US Army First Aid FM 4-25.11', pages: '224 pgs - Plant poisoning care', url: './archives/library/medical/US_Army_First_Aid_FM_4-25.11.pdf' }
      ]
    },
    mechanical: {
      title: 'Mechanical Failure',
      tags: [
        { id: 'fouled_plug', label: 'Black Sooty / Oily Spark Plug' },
        { id: 'sheared_fastener', label: 'Sheared Bolt / Stripped Thread' },
        { id: 'cracked_weld', label: 'Fatigue Crack in Weld Joint' },
        { id: 'black_smoke', label: 'Excessive Black Exhaust Smoke' },
        { id: 'engine_knock', label: 'Rhythmic Metallic Engine Knock' }
      ],
      refs: [
        { name: 'Small Engine & Diesel Repair (NAVEDTRA)', pages: '669 pgs - Carburetor & injectors', url: './archives/library/mechanics/Small_Engine_and_Diesel_Troubleshooting.pdf' },
        { name: "Machinery's Handbook Technical Extracts", pages: '1,612 pgs - Fasteners & drills', url: './archives/library/mechanics/Machinerys_Handbook_Extracts.pdf' },
        { name: 'Welding & Metal Fabrication (TM 9-237)', pages: '299 pgs - SMAW & brazing', url: './archives/library/mechanics/Welding_and_Metal_Fabrication.pdf' }
      ]
    }
  };

  function renderTriageIdleOutput() {
    const outputCard = document.getElementById('triageOutputCard');
    if (!outputCard) return;
    outputCard.innerHTML = '';
    if (currentTriageCategory === 'foraging') {
      appendForagingWarningBlock(outputCard);
    }
    const p = document.createElement('p');
    p.className = 'modal-sub';
    p.textContent = 'Upload a photo or select symptoms, then run diagnostic analysis.';
    outputCard.appendChild(p);
  }

  function appendForagingWarningBlock(container) {
    if (!container) return;
    const box = document.createElement('div');
    box.className = 'foraging-danger-box playbook-warning';
    const strong = document.createElement('strong');
    strong.textContent = '☠️ DO NOT EAT BASED ON PHOTO / AI: ';
    box.append(strong, document.createTextNode(FORAGING_WARNING_TEXT));
    container.appendChild(box);
  }

  AEGIS.openTriageModal = function () {
    const chkForaging = document.getElementById('chkDisableForagingAI');
    if (chkForaging && !chkForaging.dataset.bound) {
      chkForaging.checked = AEGIS.storage.getDisableForagingAi();
      chkForaging.addEventListener('change', () => {
        AEGIS.storage.setDisableForagingAi(chkForaging.checked);
      });
      chkForaging.dataset.bound = '1';
    }
    renderTriageSymptomTags();
    renderTriageReferences();
    renderTriageIdleOutput();
    const dlg = document.getElementById('triageDialog');
    if (dlg) {
      if (!dlg.dataset.webcamBound) {
        dlg.addEventListener('close', () => AEGIS.stopWebcam());
        dlg.dataset.webcamBound = '1';
      }
      dlg.showModal();
    }
  };

  AEGIS.closeTriageModal = function () {
    AEGIS.stopWebcam();
    document.getElementById('triageDialog')?.close();
  };

  AEGIS.stopWebcam = function () {
    if (webcamStream) {
      webcamStream.getTracks().forEach((t) => t.stop());
      webcamStream = null;
    }
    const video = document.getElementById('triageWebcamVideo');
    if (video) video.srcObject = null;
    const camBox = document.getElementById('triageWebcamContainer');
    const promptBox = document.getElementById('dropZonePrompt');
    const prevBox = document.getElementById('triagePreviewContainer');
    if (camBox) camBox.hidden = true;
    if (promptBox) promptBox.hidden = Boolean(currentTriageImageBase64);
    if (prevBox) prevBox.hidden = !currentTriageImageBase64;
  };

  AEGIS.startWebcam = async function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      document.getElementById('triageCameraInput')?.click();
      return;
    }
    AEGIS.stopWebcam();
    try {
      webcamStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: webcamFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      const video = document.getElementById('triageWebcamVideo');
      const camBox = document.getElementById('triageWebcamContainer');
      const promptBox = document.getElementById('dropZonePrompt');
      const prevBox = document.getElementById('triagePreviewContainer');
      if (video && camBox) {
        video.srcObject = webcamStream;
        if (promptBox) promptBox.hidden = true;
        if (prevBox) prevBox.hidden = true;
        camBox.hidden = false;
      }
    } catch (e) {
      AEGIS.announce('Webcam unavailable; falling back to file picker.');
      document.getElementById('triageCameraInput')?.click();
    }
  };

  AEGIS.switchWebcam = function () {
    webcamFacing = webcamFacing === 'environment' ? 'user' : 'environment';
    AEGIS.startWebcam();
  };

  AEGIS.captureWebcamFrame = function () {
    const video = document.getElementById('triageWebcamVideo');
    if (!video || !video.videoWidth) return;
    const maxDim = 800;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(video, 0, 0, width, height);
    currentTriageImageBase64 = canvas.toDataURL('image/jpeg', 0.88);
    currentTriageFilename = `webcam_${Date.now()}.jpg`;
    AEGIS.stopWebcam();

    const previewImg = document.getElementById('triageImgPreview');
    if (previewImg) previewImg.src = currentTriageImageBase64;
    const promptBox = document.getElementById('dropZonePrompt');
    const prevBox = document.getElementById('triagePreviewContainer');
    if (promptBox) promptBox.hidden = true;
    if (prevBox) prevBox.hidden = false;
    const optKB = Math.round((currentTriageImageBase64.length * 3 / 4) / 1024);
    const meta = document.getElementById('triagePreviewMeta');
    if (meta) meta.textContent = `${currentTriageFilename} (${width}x${height}, ${optKB} KB)`;
  };

  AEGIS.setTriageCategory = function (cat, btn) {
    currentTriageCategory = cat;
    document.querySelectorAll('.triage-tab').forEach((t) => t.classList.remove('active'));
    if (btn) btn.classList.add('active');
    selectedSymptomTags.clear();
    renderTriageSymptomTags();
    renderTriageReferences();
    renderTriageIdleOutput();
  };

  function renderTriageSymptomTags() {
    const container = document.getElementById('triageSymptomTags');
    if (!container) return;
    container.innerHTML = '';
    const catData = TRIAGE_DATA[currentTriageCategory];
    if (!catData) return;

    catData.tags.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `symptom-tag ${selectedSymptomTags.has(t.id) ? 'active' : ''}`;
      btn.setAttribute('aria-pressed', String(selectedSymptomTags.has(t.id)));
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        if (selectedSymptomTags.has(t.id)) {
          selectedSymptomTags.delete(t.id);
          btn.classList.remove('active');
          btn.setAttribute('aria-pressed', 'false');
        } else {
          selectedSymptomTags.add(t.id);
          btn.classList.add('active');
          btn.setAttribute('aria-pressed', 'true');
        }
      });
      container.appendChild(btn);
    });
  }

  function renderTriageReferences() {
    const container = document.getElementById('triageReferenceLinks');
    if (!container) return;
    container.innerHTML = '';
    const catData = TRIAGE_DATA[currentTriageCategory];
    if (!catData) return;

    catData.refs.forEach((r) => {
      const a = document.createElement('a');
      a.className = 'ref-link-item';
      a.href = r.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = `📖 ${r.name}`;
      const pagesSpan = document.createElement('span');
      pagesSpan.textContent = `${r.pages} →`;
      a.appendChild(titleSpan);
      a.appendChild(pagesSpan);
      container.appendChild(a);
    });
  }

  AEGIS.handleTriageFileSelect = function (event) {
    const file = event.target.files && event.target.files[0];
    if (file) loadTriageImageFile(file);
  };

  AEGIS.handleTriageDragOver = function (e) {
    e.preventDefault();
  };

  AEGIS.handleTriageDrop = function (e) {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      loadTriageImageFile(e.dataTransfer.files[0]);
    }
  };

  function loadTriageImageFile(file) {
    if (!file.type.startsWith('image/')) {
      AEGIS.announce('Please select an image file (JPG, PNG, WEBP).');
      return;
    }
    currentTriageFilename = file.name;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        currentTriageImageBase64 = canvas.toDataURL('image/jpeg', 0.85);

        const previewImg = document.getElementById('triageImgPreview');
        if (previewImg) previewImg.src = currentTriageImageBase64;
        const promptBox = document.getElementById('dropZonePrompt');
        const prevBox = document.getElementById('triagePreviewContainer');
        if (promptBox) promptBox.hidden = true;
        if (prevBox) prevBox.hidden = false;
        const optKB = Math.round((currentTriageImageBase64.length * 3 / 4) / 1024);
        const meta = document.getElementById('triagePreviewMeta');
        if (meta) meta.textContent = `${file.name} (${width}x${height}, ${optKB} KB)`;
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  AEGIS.clearTriagePhoto = function () {
    AEGIS.stopWebcam();
    currentTriageImageBase64 = null;
    currentTriageFilename = '';
    const previewImg = document.getElementById('triageImgPreview');
    if (previewImg) previewImg.src = '';
    const promptBox = document.getElementById('dropZonePrompt');
    const prevBox = document.getElementById('triagePreviewContainer');
    if (promptBox) promptBox.hidden = false;
    if (prevBox) prevBox.hidden = true;
    const f1 = document.getElementById('triageFileInput');
    const f2 = document.getElementById('triageCameraInput');
    if (f1) f1.value = '';
    if (f2) f2.value = '';
  };

  function buildLocalFallbackReport(category, tags) {
    if (category === 'medical') {
      if (tags.includes('spreading_redness') || tags.includes('throbbing_heat')) {
        return '### Local Protocol: Suspected Bacterial Cellulitis\n- **Demarcate border:** Trace redness margin with pen + timestamp; check every 2 hours.\n- **Elevate & Compress:** Elevate limb above heart; warm sterile saline compresses 20 min q2h.\n- **Red Flags:** Fever > 38.5°C, red streaking, or rapid spread requires systemic antibiotics (*Where There Is No Doctor* p. 352).';
      }
      return '### Local Protocol: Wound Triage\n- **Never suture** dirty, puncture, or >12h contaminated wounds.\n- Irrigate with 1–2 L boiled cooled water or isotonic saline (9g salt/L) and pack loosely with damp sterile gauze or raw honey.';
    }
    if (category === 'foraging') {
      const hemlock = tags.includes('umbel_flower') || tags.includes('purple_stems');
      // TODO(owner-verify): Confirm Figure 9-5 exact step diagram on FM 21-76 p. 102
      return (hemlock ? '### ⚠️ CRITICAL LETHAL TOXIN ALERT\nUmbrella flowers or purple-mottled hollow stems are classic markers of Poison/Water Hemlock. **DO NOT TOUCH OR CONSUME.**\n\n' : '') +
        '### High-Risk Botanical Eliminators (FM 21-76 Ch. 9, pp. 103–104)\n' +
        '- **Do NOT eat mushrooms** in a survival situation — deadly central-nervous-system / amatoxin symptoms may appear days too late (FM 21-76 p. 100).\n' +
        '- Avoid unknown plants with: milky or discolored sap; beans, bulbs, or seeds inside pods; bitter or soapy taste; spines, fine hairs, or thorns; dill/carrot/parsnip/parsley-like foliage; almond scent in woody parts/leaves; pink/purplish/black spurs on grain heads; or three-leaved growth patterns.\n\n' +
        '### Last-Resort Edibility Test Limitations (FM 21-76 p. 102–103)\n' +
        '- **UNRELIABLE / LAST RESORT ONLY:** The Universal Edibility Test does **NOT** reliably detect slow-acting or cumulative organ toxins (such as amatoxins) and each plant part takes >24 hours to test.\n' +
        '- **Timing correction:** In FM 21-76, the preliminary inner-elbow/wrist skin contact check is **15 minutes** (not 8 hours), followed by separate staged lip/tongue/swallow checks with long waits — see [FM 21-76 Ch. 9 p. 102](./archives/library/bushcraft/Trapping_and_Snaring_Techniques.pdf#page=102) before ever attempting.';
    }
    if (category === 'mechanical') {
      return '### Local Mechanical Triage\n- **Fouled plug:** Clean with brass brush; regap to 0.030 in (0.76 mm).\n- **Cracked weld:** Grind to root, preheat 150°C, re-weld E7018.\n- **Black exhaust:** Inspect air filter, carburetor choke, or diesel injector.';
    }
    return '### Local Grounded Reference\nCross-reference the manuals listed above for detailed diagnostic tables and field recipes.';
  }

  AEGIS.runTriageDiagnosis = async function () {
    const outputCard = document.getElementById('triageOutputCard');
    const notes = (document.getElementById('triageNotes')?.value || '').trim();
    const tags = Array.from(selectedSymptomTags);
    const btn = document.getElementById('btnTriageDiagnose');

    const isForaging = currentTriageCategory === 'foraging';
    const disableForagingAi = isForaging && (Boolean(document.getElementById('chkDisableForagingAI')?.checked) || AEGIS.storage.getDisableForagingAi());

    if (tags.length === 0 && !notes && !currentTriageImageBase64 && !isForaging) {
      AEGIS.safeSetHTML(outputCard, '<p style="color:var(--accent-amber)">Please upload an image, select symptom tags, or enter field notes first.</p>');
      return;
    }

    const fallbackMd = buildLocalFallbackReport(currentTriageCategory, tags);
    if (disableForagingAi) {
      lastDiagnosticText = `${FORAGING_WARNING_TEXT}\n\n---\n\n${fallbackMd}`;
      renderDiagnosticWithVoice(outputCard, lastDiagnosticText, currentTriageCategory);
      return;
    }

    if (btn) {
      btn.disabled = true;
      AEGIS.safeSetHTML(btn, '<span class="triage-spinner"></span> ANALYZING...', { allowClass: true });
    }

    outputCard.innerHTML = '';
    if (isForaging) appendForagingWarningBlock(outputCard);
    const spinP = document.createElement('p');
    AEGIS.safeSetHTML(spinP, '<span class="triage-spinner"></span> Running offline visual diagnostics...', { allowClass: true });
    outputCard.appendChild(spinP);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 75000);

    try {
      let aiText = '';
      const aiCfg = AEGIS.storage.getAiConfig();
      const baseUrl = (aiCfg.baseUrl || 'http://127.0.0.1:8081').replace(/\/v1\/?$/, '').replace(/\/+$/, '');
      const selectedModel = document.getElementById('aiModel')?.value || aiCfg.model || 'local-model';
      const sysMsg = isForaging
        ? 'You are an austere botanical safety assistant. NEVER identify a plant or mushroom as edible or safe, and NEVER label your output as an "Identified Issue". Instead output strictly:\n1. VISUAL FEATURES TO DOUBLE-CHECK IN FIELD GUIDES (NOT AN IDENTIFICATION)\n2. DEADLY LOOKALIKE WARNINGS\n3. MANUAL CROSS-CHECK STEPS'
        : 'You are an austere emergency field specialist. Inform the user to seek emergency services first if reachable. Output strictly these 4 sections:\n1. IDENTIFIED ISSUE\n2. IMMEDIATE SAFETY WARNINGS\n3. REQUIRED TOOLS / MATERIALS\n4. STEP-BY-STEP FIX';
      const userText = `Category: ${TRIAGE_DATA[currentTriageCategory].title}\nObserved Symptoms: ${tags.join(', ') || 'None'}\nField Notes: ${notes || 'Specimen attached'}`;

      const userContent = currentTriageImageBase64
        ? [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: currentTriageImageBase64 } }
          ]
        : userText;

      let usedOpenAI = false;
      try {
        const res = await fetch(`${baseUrl}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: selectedModel,
            messages: [
              { role: 'system', content: sysMsg },
              { role: 'user', content: userContent }
            ],
            temperature: 0.15,
            max_tokens: 700
          }),
          signal: controller.signal
        });
        if (res.ok) {
          const j = await res.json();
          aiText = (j.choices?.[0]?.message?.content || '').trim();
          if (aiText) usedOpenAI = true;
        }
      } catch (e) {
        if (e.name === 'AbortError') throw e;
      }

      if (!usedOpenAI) {
        const promptBody = `USER:${currentTriageImageBase64 ? '[img-1]' : ''}${sysMsg}\n\n${userText}\nASSISTANT:`;
        const payload = currentTriageImageBase64
          ? { prompt: promptBody, image_data: [{ data: currentTriageImageBase64.split(',')[1], id: 1 }], n_predict: 650, temperature: 0.1 }
          : { prompt: promptBody, n_predict: 500, temperature: 0.1 };
        const res = await fetch(`${baseUrl}/completion`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        if (!res.ok) throw new Error(`AI Engine returned HTTP ${res.status}`);
        const jsonRes = await res.json();
        aiText = (jsonRes.content || '').replace('</s>', '').trim();
      }

      lastDiagnosticText = (aiText ? aiText + '\n\n---\n\n' : '') + fallbackMd;
      renderDiagnosticWithVoice(outputCard, lastDiagnosticText, currentTriageCategory);
    } catch (err) {
      lastDiagnosticText = `**Local Vision Notice:** ${err.message}\n\n---\n\n${fallbackMd}`;
      renderDiagnosticWithVoice(outputCard, lastDiagnosticText, currentTriageCategory);
    } finally {
      clearTimeout(timeoutId);
      if (btn) {
        btn.disabled = false;
        btn.textContent = '⚡ RUN DIAGNOSTIC ANALYSIS';
      }
    }

    AEGIS.saveTriageCase(true);
  };

  function renderDiagnosticWithVoice(outputCard, mdText, category) {
    if (!outputCard) return;
    outputCard.innerHTML = '';
    if (category === 'foraging') {
      appendForagingWarningBlock(outputCard);
    }
    if (AEGIS.voiceGuide) {
      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex; justify-content:flex-end; margin-bottom:0.55rem;';
      const voiceBtn = document.createElement('button');
      voiceBtn.type = 'button';
      voiceBtn.className = 'launcher-btn primary';
      voiceBtn.textContent = '🔊 Start Hands-Free Voice Guide';
      voiceBtn.addEventListener('click', () => {
        AEGIS.voiceGuide.parseTextToSteps(`Triage: ${TRIAGE_DATA[currentTriageCategory].title}`, mdText);
      });
      bar.appendChild(voiceBtn);
      outputCard.appendChild(bar);
    }
    const bodyDiv = document.createElement('div');
    AEGIS.renderMarkdown(bodyDiv, mdText);
    outputCard.appendChild(bodyDiv);
  }

  AEGIS.saveTriageCase = async function (silent) {
    const notes = (document.getElementById('triageNotes')?.value || '').trim();
    const tags = Array.from(selectedSymptomTags);
    if (!currentTriageImageBase64 && tags.length === 0 && !notes) {
      if (!silent) AEGIS.announce('No case data to save.');
      return;
    }

    const payload = {
      category: currentTriageCategory,
      filename: currentTriageFilename || 'field_specimen.jpg',
      imageData: currentTriageImageBase64 || '',
      symptoms: tags,
      notes,
      urgency: tags.some((t) => t.includes('redness') || t.includes('hemlock') || t.includes('fever')) ? 'emergency' : 'routine'
    };

    try {
      const res = await fetch('/api/triage/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const jsonRes = await res.json();
        if (!silent) AEGIS.announce(`Saved case ${jsonRes.case.id} to disk.`);
        return;
      }
    } catch (e) {
      // Fall through to localStorage
    }

    AEGIS.storage.addOfflineCase({
      id: `local-${Date.now()}`,
      timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
      category: currentTriageCategory,
      photoUrl: currentTriageImageBase64 || '',
      filename: payload.filename,
      symptoms: tags,
      notes,
      urgency: payload.urgency,
      offlineOnly: true
    });
    if (!silent) AEGIS.announce('Server unreachable; case saved locally in browser storage.');
  };

  AEGIS.openCasesModal = async function () {
    const dialog = document.getElementById('casesDialog');
    const listEl = document.getElementById('savedCasesList');
    const notesEl = document.getElementById('fieldNotesTextarea');
    if (notesEl) notesEl.value = AEGIS.storage.getFieldNotes();

    let serverCases = [];
    if (global.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/triage/cases', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          serverCases = data.cases || [];
        }
      } catch (e) {}
    }

    const combined = [...AEGIS.storage.getOfflineCases(), ...serverCases];
    cachedCasesList = combined.slice(0, 100);
    editingCaseId = null;
    confirmDeleteCaseId = null;
    renderSavedCasesList();
    dialog?.showModal();
  };

  function renderSavedCasesList() {
    const listEl = document.getElementById('savedCasesList');
    if (!listEl) return;
    listEl.innerHTML = '';
    if (cachedCasesList.length === 0) {
      const emptyP = document.createElement('p');
      emptyP.className = 'modal-sub';
      emptyP.textContent = 'No saved triage cases yet.';
      listEl.appendChild(emptyP);
      return;
    }

    cachedCasesList.forEach((c) => {
      const card = document.createElement('div');
      card.className = 'case-card';
      if (c.photoUrl) {
        const img = document.createElement('img');
        img.className = 'case-thumb';
        img.src = c.photoUrl;
        img.alt = `${c.category || 'triage'} specimen`;
        card.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'case-body';

      const head = document.createElement('div');
      head.className = 'case-head';

      const titleGroup = document.createElement('div');
      titleGroup.className = 'case-title-group';
      const strong = document.createElement('strong');
      strong.textContent = `[${(c.category || 'general').toUpperCase()}] ${c.timestamp || ''}`;
      titleGroup.appendChild(strong);

      const urg = String(c.urgency || 'routine').toLowerCase();
      if (urg === 'urgent' || urg === 'emergency') {
        const urgPill = document.createElement('span');
        urgPill.className = `case-urgency-pill is-${urg}`;
        urgPill.textContent = urg.toUpperCase();
        titleGroup.appendChild(urgPill);
      }
      if (c.offlineOnly) {
        const badge = document.createElement('span');
        badge.className = 'hit-page-pill';
        badge.textContent = 'LOCAL';
        titleGroup.appendChild(badge);
      }
      if (c.updatedAt) {
        const editedSpan = document.createElement('span');
        editedSpan.className = 'case-edited-tag';
        editedSpan.textContent = '(edited)';
        titleGroup.appendChild(editedSpan);
      }
      head.appendChild(titleGroup);

      const actions = document.createElement('div');
      actions.className = 'case-actions';
      if (confirmDeleteCaseId === c.id) {
        const promptSpan = document.createElement('span');
        promptSpan.className = 'case-delete-confirm';
        promptSpan.textContent = 'Delete?';
        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'btn-mini btn-danger-solid';
        confirmBtn.textContent = 'Confirm';
        confirmBtn.addEventListener('click', () => deleteSavedCase(c, confirmBtn));
        const cancelDelBtn = document.createElement('button');
        cancelDelBtn.type = 'button';
        cancelDelBtn.className = 'btn-mini';
        cancelDelBtn.textContent = 'Cancel';
        cancelDelBtn.addEventListener('click', () => {
          confirmDeleteCaseId = null;
          renderSavedCasesList();
        });
        actions.append(promptSpan, confirmBtn, cancelDelBtn);
      } else if (editingCaseId !== c.id) {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn-mini';
        editBtn.textContent = '✏️ Edit';
        editBtn.setAttribute('aria-label', `Edit case ${c.timestamp || c.id}`);
        editBtn.addEventListener('click', () => {
          editingCaseId = c.id;
          confirmDeleteCaseId = null;
          renderSavedCasesList();
        });
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-mini btn-danger-mini';
        delBtn.textContent = '🗑️ Delete';
        delBtn.setAttribute('aria-label', `Delete case ${c.timestamp || c.id}`);
        delBtn.addEventListener('click', () => {
          confirmDeleteCaseId = c.id;
          editingCaseId = null;
          renderSavedCasesList();
        });
        actions.append(editBtn, delBtn);
      }
      head.appendChild(actions);
      body.appendChild(head);

      if (editingCaseId === c.id) {
        body.appendChild(buildCaseEditForm(c));
      } else {
        const meta = document.createElement('div');
        meta.className = 'modal-sub';
        meta.textContent = `Symptoms: ${(c.symptoms && c.symptoms.length) ? c.symptoms.join(', ') : 'None'} | Notes: ${c.notes || '—'}`;
        body.appendChild(meta);
      }

      card.appendChild(body);
      listEl.appendChild(card);
    });
  }

  function buildCaseEditForm(c) {
    const form = document.createElement('form');
    form.className = 'case-edit-form';

    const row = document.createElement('div');
    row.className = 'case-edit-row';

    const catField = document.createElement('div');
    catField.className = 'case-edit-field';
    const catLbl = document.createElement('label');
    catLbl.htmlFor = `editCat_${c.id}`;
    catLbl.textContent = 'Category';
    const catSel = document.createElement('select');
    catSel.id = `editCat_${c.id}`;
    CASE_CATEGORIES.forEach((optItem) => {
      const opt = document.createElement('option');
      opt.value = optItem.id;
      opt.textContent = optItem.label;
      catSel.appendChild(opt);
    });
    catSel.value = CASE_CATEGORIES.some((x) => x.id === c.category) ? c.category : 'general';
    catField.append(catLbl, catSel);

    const urgField = document.createElement('div');
    urgField.className = 'case-edit-field';
    const urgLbl = document.createElement('label');
    urgLbl.htmlFor = `editUrg_${c.id}`;
    urgLbl.textContent = 'Urgency';
    const urgSel = document.createElement('select');
    urgSel.id = `editUrg_${c.id}`;
    CASE_URGENCIES.forEach((optItem) => {
      const opt = document.createElement('option');
      opt.value = optItem.id;
      opt.textContent = optItem.label;
      urgSel.appendChild(opt);
    });
    const normUrg = String(c.urgency || 'routine').toLowerCase();
    urgSel.value = CASE_URGENCIES.some((x) => x.id === normUrg) ? normUrg : 'routine';
    urgField.append(urgLbl, urgSel);

    row.append(catField, urgField);

    const symField = document.createElement('div');
    symField.className = 'case-edit-field';
    const symLbl = document.createElement('label');
    symLbl.htmlFor = `editSym_${c.id}`;
    symLbl.textContent = 'Symptoms (comma-separated)';
    const symInput = document.createElement('input');
    symInput.type = 'text';
    symInput.id = `editSym_${c.id}`;
    symInput.value = (c.symptoms || []).join(', ');
    symInput.placeholder = 'e.g. spreading_redness, fever_chills';
    symField.append(symLbl, symInput);

    const notesField = document.createElement('div');
    notesField.className = 'case-edit-field';
    const notesLbl = document.createElement('label');
    notesLbl.htmlFor = `editNotes_${c.id}`;
    notesLbl.textContent = 'Notes';
    const notesTa = document.createElement('textarea');
    notesTa.id = `editNotes_${c.id}`;
    notesTa.rows = 3;
    notesTa.value = c.notes || '';
    notesTa.placeholder = 'Field notes, observations, actions taken...';
    notesField.append(notesLbl, notesTa);

    const errorEl = document.createElement('div');
    errorEl.className = 'case-edit-error';
    errorEl.hidden = true;

    const actions = document.createElement('div');
    actions.className = 'case-edit-actions';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'launcher-btn primary';
    saveBtn.textContent = '💾 Save Changes';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-mini';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      editingCaseId = null;
      renderSavedCasesList();
    });
    actions.append(saveBtn, cancelBtn);

    form.append(row, symField, notesField, errorEl, actions);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const symptoms = symInput.value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      saveEditedCase(
        c,
        {
          category: catSel.value,
          urgency: urgSel.value,
          symptoms,
          notes: notesTa.value
        },
        errorEl,
        saveBtn
      );
    });

    return form;
  }

  async function saveEditedCase(caseObj, patch, errorEl, saveBtn) {
    saveBtn.disabled = true;
    if (errorEl) {
      errorEl.hidden = true;
      errorEl.textContent = '';
    }
    try {
      let updated = null;
      if (caseObj.offlineOnly) {
        updated = AEGIS.storage.updateOfflineCase(caseObj.id, patch);
        if (!updated) throw new Error('Local case not found in browser storage.');
      } else {
        const res = await fetch(`/api/triage/cases/${encodeURIComponent(caseObj.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.case) {
          throw new Error(data.error || `Server returned HTTP ${res.status}`);
        }
        updated = data.case;
      }

      const idx = cachedCasesList.findIndex((item) => item.id === caseObj.id);
      if (idx !== -1) cachedCasesList[idx] = updated;
      editingCaseId = null;
      renderSavedCasesList();
      AEGIS.announce('Saved changes to triage case.');
    } catch (err) {
      saveBtn.disabled = false;
      if (errorEl) {
        errorEl.textContent = err.message || 'Could not save changes.';
        errorEl.hidden = false;
      }
    }
  }

  async function deleteSavedCase(caseObj, confirmBtn) {
    confirmBtn.disabled = true;
    try {
      if (caseObj.offlineOnly) {
        AEGIS.storage.deleteOfflineCase(caseObj.id);
      } else {
        const res = await fetch(`/api/triage/cases/${encodeURIComponent(caseObj.id)}`, {
          method: 'DELETE'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Server returned HTTP ${res.status}`);
        }
      }
      cachedCasesList = cachedCasesList.filter((item) => item.id !== caseObj.id);
      confirmDeleteCaseId = null;
      if (editingCaseId === caseObj.id) editingCaseId = null;
      renderSavedCasesList();
      AEGIS.announce('Deleted triage case.');
    } catch (err) {
      confirmBtn.disabled = false;
      AEGIS.announce(err.message || 'Could not delete triage case.');
    }
  }

  AEGIS.initFieldNotes = function () {
    const notesEl = document.getElementById('fieldNotesTextarea');
    const statusEl = document.getElementById('fieldNotesStatus');
    if (!notesEl) return;
    notesEl.value = AEGIS.storage.getFieldNotes();
    notesEl.addEventListener('input', () => {
      AEGIS.storage.setFieldNotes(notesEl.value);
      if (statusEl) statusEl.textContent = `Saved locally (${new Date().toLocaleTimeString()})`;
    });
  };
})(window);
