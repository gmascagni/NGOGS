/* Noob's Guide to Off-Grid Survival — Interactive Launch Experience */
(function (global) {
  'use strict';

  const TRIAGE_SAMPLES = {
    engine: {
      title: 'Fouled Spark Plug & Engine No-Start',
      guardrail: null,
      issue: 'Heavy carbon & oil soot bridging the spark plug electrodes, preventing consistent ignition under compression.',
      warning: 'Disconnect the spark plug boot completely before removing the plug or turning the flywheel. Allow the cylinder head to cool before unscrewing.',
      tools: '13/16 in (21 mm) spark plug socket, brass wire brush, feeler gauge (0.030 in / 0.76 mm), clean rag.',
      steps: [
        'Remove plug and inspect insulator tip for wet fuel (flooded) vs. dry black soot (rich air-fuel mixture or clogged air filter).',
        'Scrub electrode and threads with a brass brush (never steel-grit blast ceramic insulators) and flush with carb cleaner or clean fuel.',
        'Set electrode gap to 0.030 in (0.76 mm) with a wire feeler gauge and inspect air filter foam for oil saturation.',
        'Reinstall hand-tight plus 1/4 turn with socket, reconnect boot, and pull starter with choke half open.'
      ],
      ref: 'Small Engine & Diesel Troubleshooting Manual (Carburetors & Ignition, p. 114)'
    },
    solar: {
      title: 'Off-Grid Solar Charge Controller Under-Voltage Lockout',
      guardrail: null,
      issue: 'Lithium iron phosphate battery bank tripped low-voltage disconnect (below 11.2 V on 12 V system) or low-temperature charging cutoff (< 0°C / 32°F).',
      warning: 'NEVER force-charge a frozen LiFePO4 battery below 0°C (32°F)—permanent metallic lithium plating can short cells internally. Isolate PV array breaker before checking terminals.',
      tools: 'Digital multimeter, insulated wrench, infrared or probe thermometer, replacement inline DC fuse.',
      steps: [
        'Measure battery resting voltage across main terminals and verify enclosure temperature is above freezing before enabling charge.',
        'Inspect inline DC fuse/breaker within 7 inches of the battery positive post for oxidation or loose compression lugs.',
        'Confirm solar panel open-circuit voltage exceeds controller wake threshold and torque lugs cleanly.'
      ],
      ref: 'Off-Grid Solar PV Design Guide (Battery Protection & Sizing, p. 88)'
    },
    foraging: {
      title: 'Wild Umbel Botanical Specimen (Foraging Guardrail Active)',
      guardrail: 'CRITICAL FORAGING SAFETY GUARDRAIL: NEVER eat, chew, or taste any wild plant or mushroom based on photo or AI analysis. White umbrella-flower clusters with speckled or hollow stems closely match lethal poison hemlock and water hemlock. Confirm with at least two independent printed field guides or a local expert.',
      issue: 'AI Identification Disabled for Edible Clearance — Visual Features Flagged for Manual Keying Only.',
      warning: 'Do not rely on smartphone or offline vision models for wild edibility decisions. Even small tastes of hemlock or toxic mushrooms can be fatal.',
      tools: 'At least two printed regional botanical keys, hand lens, gloves (wash hands after handling unknown sap).',
      steps: [
        'Verify stem cross-section, leaf venation, hairiness (Queen Anne’s lace has hairy stems; poison hemlock stems are smooth, hollow, and purple-spotted), and root odor against printed keys.',
        'Remember that field survival edibility tests are last-resort only and do NOT detect slow-acting or cumulative organ toxins such as mushroom toxins.',
        'When any feature matches an umbel/carrot-family lookalike, treat as toxic and discard.'
      ],
      ref: 'US Army Survival Manual FM 21-76 (Ch. 9 Survival Use of Plants, pp. 100–104)'
    }
  };

  const MANUAL_SEARCH_ITEMS = [
    { keywords: ['bleach', 'water', 'chlorine', 'purify', 'boil'], title: 'Emergency Water Purification Manual', page: 'p. 29', text: 'EPA/CDC baseline for 6% unscented plain bleach: add 2 drops (0.10 mL) per Liter or 8 drops per US gallon for clear water; double if cloudy after cloth pre-filtering. Wait 30 min (60 min if <10°C).' },
    { keywords: ['tourniquet', 'bleed', 'march', 'hemorrhage', 'trauma'], title: 'Emergency War Surgery & FM 4-25.11', page: 'p. 543', text: 'Apply windlass tourniquet 2–3 inches above bleeding site (never over a joint). If bleeding continues or distal pulse persists, place a second tourniquet side-by-side. Do not loosen; mark time clearly.' },
    { keywords: ['ors', 'dehydration', 'salt', 'sugar', 'rehydration'], title: 'Where There Is No Doctor (Werner)', page: 'p. 199', text: 'WHO home-mix Oral Rehydration Solution: dissolve 6 level teaspoons white sugar and 1/2 level teaspoon salt per 1 Liter purified water. Must taste no saltier than tears; no honey for infants <12 months.' },
    { keywords: ['generator', 'power', 'interlock', 'transfer', 'co', 'carbon'], title: 'Off-Grid Power & Safety Playbook', page: 'Step 1', text: 'Run generators at least 20 ft (6 m) outdoors downwind with a battery CO alarm inside. Use a code-compliant manual transfer switch or breaker interlock—never back-feed through a wall outlet.' },
    { keywords: ['spark', 'engine', 'plug', 'diesel', 'carburetor'], title: 'Small Engine & Diesel Repair Manual', page: 'p. 114', text: 'Inspect spark plug soot deposits, clean electrodes with a brass brush, set gap to 0.030 in (0.76 mm), and check foam air element for oil saturation.' },
    { keywords: ['hemlock', 'plant', 'foraging', 'edible', 'mushroom'], title: 'US Army Survival Manual FM 21-76', page: 'p. 100', text: 'Never eat mushrooms in survival situations. Avoid carrot/parsley-like umbels, purple-spotted stems, milky sap, or almond-scented foliage. Never eat any wild plant based on AI photo results.' }
  ];

  const SPEC_UNITS = {
    imperial: {
      unitBtn: 'Showing: US Imperial (Switch to Metric)',
      rows: [
        { name: 'Water Chlorination (6% Unscented NaOCl)', val: '8 drops (0.40 mL) / US gal clear · 16 drops cloudy', warn: 'Plain bleach only; pre-filter cloudy water; wait 30 min (60 min <50°F)' },
        { name: 'Drinking Water Boiling', val: '1 min rolling boil · 3 min above 6,500 ft', warn: 'Let cool in covered clean container; does not remove fuel/chemical spills' },
        { name: 'WHO Home-Mix Rehydration (ORS)', val: '6 level tsp sugar + 1/2 level tsp salt in 1.05 qt', warn: 'Taste <= tears; NEVER double salt; no honey for infants <12 mo' },
        { name: 'Portable Generator Placement', val: '>= 20 ft outdoors downwind of openings', warn: 'Use battery CO alarm inside; NEVER back-feed outlets (use transfer switch)' },
        { name: 'Latrine Pit / Trench Setback', val: '>= 100 ft downhill from any water source', warn: 'Keep well above seasonal water table; cover waste promptly' },
        { name: 'LiFePO4 Battery Charging Cutoff', val: 'Stop charging below 32°F (0°C)', warn: 'Cold charging causes permanent internal metallic lithium plating' }
      ]
    },
    metric: {
      unitBtn: 'Showing: Metric SI (Switch to US Imperial)',
      rows: [
        { name: 'Water Chlorination (6% Unscented NaOCl)', val: '2 drops (0.10 mL) / Liter clear · 4 drops cloudy', warn: 'Plain bleach only; pre-filter cloudy water; wait 30 min (60 min <10°C)' },
        { name: 'Drinking Water Boiling', val: '1 min rolling boil · 3 min above 2,000 m', warn: 'Let cool in covered clean container; does not remove fuel/chemical spills' },
        { name: 'WHO Home-Mix Rehydration (ORS)', val: '25.2 g (6 tsp) sugar + 2.9 g (1/2 tsp) salt / 1 L', warn: 'Taste <= tears; NEVER double salt; no honey for infants <12 mo' },
        { name: 'Portable Generator Placement', val: '>= 6 m outdoors downwind of openings', warn: 'Use battery CO alarm inside; NEVER back-feed outlets (use transfer switch)' },
        { name: 'Latrine Pit / Trench Setback', val: '>= 30 m downhill from any water source', warn: 'Keep well above seasonal water table; cover waste promptly' },
        { name: 'LiFePO4 Battery Charging Cutoff', val: 'Stop charging below 0°C (32°F)', warn: 'Cold charging causes permanent internal metallic lithium plating' }
      ]
    }
  };

  let chapters = [
    { start: 0.45, label: 'Ready Offline' },
    { start: 16.01, label: 'Snap Photo AI' },
    { start: 31.89, label: 'Fix & Voice' },
    { start: 46.44, label: '17k Search' },
    { start: 61.12, label: 'Built Ready' }
  ];

  // Top-layer dialog animation probe (animate-to-from-top-layer guide)
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!global.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    global.getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = global.getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return global.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
  }

  async function closeTopLayer(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 2000))
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function initVideoAndChapters() {
    const video = document.getElementById('walkthroughVideo');
    const posterBtn = document.getElementById('heroPosterOverlay');
    const bar = document.getElementById('chapterBar');
    if (!video || !bar) return;

    function renderChapterButtons() {
      const btns = Array.from(bar.querySelectorAll('.chapter-btn'));
      btns.forEach((btn, idx) => {
        const ch = chapters[idx];
        if (!ch) return;
        btn.dataset.start = String(ch.start);
        const tEl = btn.querySelector('.ch-time');
        if (tEl) tEl.textContent = formatSec(ch.start);
      });
    }

    // Load exact narrated chapter offsets if generated alongside walkthrough.mp4
    fetch('./media/chapters.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length === chapters.length) {
          chapters = data;
          renderChapterButtons();
        }
      })
      .catch(() => {});

    function playFrom(sec) {
      if (posterBtn) posterBtn.hidden = true;
      try {
        video.currentTime = Number(sec) || 0;
      } catch (e) {}
      video.play().catch(() => {});
    }

    posterBtn?.addEventListener('click', () => playFrom(0));
    video.addEventListener('play', () => {
      if (posterBtn) posterBtn.hidden = true;
    });

    document.getElementById('btnHeroWatch')?.addEventListener('click', () => {
      video.scrollIntoView({ behavior: 'smooth', block: 'center' });
      playFrom(0);
    });

    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('.chapter-btn');
      if (!btn) return;
      playFrom(parseFloat(btn.dataset.start || '0'));
    });

    video.addEventListener('timeupdate', () => {
      const t = video.currentTime || 0;
      let activeIdx = 0;
      for (let i = 0; i < chapters.length; i++) {
        if (t >= chapters[i].start - 0.15) activeIdx = i;
      }
      bar.querySelectorAll('.chapter-btn').forEach((btn, idx) => {
        btn.setAttribute('aria-pressed', String(idx === activeIdx));
      });
    });

    document.querySelectorAll('[data-jump-chapter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-jump-chapter') || '0', 10);
        const start = chapters[idx] ? chapters[idx].start : 0;
        video.scrollIntoView({ behavior: 'smooth', block: 'center' });
        playFrom(start);
      });
    });
  }

  function initLightbox() {
    const dialog = document.getElementById('screenLightbox');
    const img = document.getElementById('lightboxImg');
    const title = document.getElementById('lightboxTitle');
    const caption = document.getElementById('lightboxCaption');
    const closeBtn = document.getElementById('btnCloseLightbox');
    if (!dialog) return;

    document.querySelectorAll('[data-inspect-img]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (img) {
          img.src = btn.getAttribute('data-inspect-img') || '';
          img.alt = btn.getAttribute('data-inspect-title') || 'Field scene preview';
        }
        if (title) title.textContent = btn.getAttribute('data-inspect-title') || 'Scene Preview';
        if (caption) caption.textContent = btn.getAttribute('data-inspect-desc') || '';
        dialog.removeAttribute('data-closing');
        dialog.showModal();
      });
    });

    closeBtn?.addEventListener('click', () => closeTopLayer(dialog));

    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeTopLayer(dialog);
    });

    // Safari / fallback light-dismiss handler (light-dismiss-a-dialog guide)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside = (
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width
        );
        if (!inside) closeTopLayer(dialog);
      });
    }
  }

  function renderTriageSample(key) {
    const data = TRIAGE_SAMPLES[key] || TRIAGE_SAMPLES.engine;
    const panel = document.getElementById('triageSampleOutput');
    if (!panel) return;

    document.querySelectorAll('.sample-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.sample === key));
    });

    panel.replaceChildren();

    if (data.guardrail) {
      const box = document.createElement('div');
      box.className = 'guardrail-box';
      const strong = document.createElement('strong');
      strong.textContent = 'SAFETY GUARDRAIL: ';
      box.append(strong, document.createTextNode(data.guardrail));
      panel.appendChild(box);
    }

    const head = document.createElement('h3');
    head.style.marginBottom = '0.75rem';
    head.textContent = data.title;
    panel.appendChild(head);

    const blocks = [
      { label: '1. Likely Issue', val: data.issue },
      { label: '2. Safety Warning', val: data.warning },
      { label: '3. Required Tools', val: data.tools }
    ];
    blocks.forEach((b) => {
      const div = document.createElement('div');
      div.className = 'diag-section';
      const h4 = document.createElement('h4');
      h4.textContent = b.label;
      const p = document.createElement('p');
      p.textContent = b.val;
      div.append(h4, p);
      panel.appendChild(div);
    });

    const stepDiv = document.createElement('div');
    stepDiv.className = 'diag-section';
    const h4 = document.createElement('h4');
    h4.textContent = '4. Step-by-Step Procedure';
    const ol = document.createElement('ol');
    data.steps.forEach((s) => {
      const li = document.createElement('li');
      li.textContent = s;
      ol.appendChild(li);
    });
    stepDiv.append(h4, ol);
    panel.appendChild(stepDiv);

    const refP = document.createElement('p');
    refP.style.cssText = 'font-family:var(--font-mono); font-size:0.78rem; color:var(--accent-green); margin-top:0.6rem;';
    refP.textContent = `Manual Reference: ${data.ref}`;
    panel.appendChild(refP);
  }

  function initInteractiveDemos() {
    document.querySelectorAll('.sample-btn').forEach((btn) => {
      btn.addEventListener('click', () => renderTriageSample(btn.dataset.sample || 'engine'));
    });
    renderTriageSample('engine');

    const input = document.getElementById('demoSearchInput');
    const resultsBox = document.getElementById('demoSearchHits');
    function runMiniSearch(q) {
      if (!resultsBox) return;
      const low = (q || '').trim().toLowerCase();
      const hits = !low
        ? MANUAL_SEARCH_ITEMS.slice(0, 3)
        : MANUAL_SEARCH_ITEMS.filter((item) =>
            item.keywords.some((k) => low.includes(k) || k.includes(low)) ||
            item.title.toLowerCase().includes(low) ||
            item.text.toLowerCase().includes(low)
          );

      resultsBox.replaceChildren();
      const shown = hits.length > 0 ? hits.slice(0, 3) : MANUAL_SEARCH_ITEMS.slice(0, 3);
      shown.forEach((item) => {
        const card = document.createElement('article');
        card.className = 'hit-card';
        const meta = document.createElement('div');
        meta.className = 'hit-meta';
        meta.textContent = `${item.title} · ${item.page}`;
        const h4 = document.createElement('h4');
        h4.textContent = item.keywords[0].toUpperCase();
        const p = document.createElement('p');
        p.textContent = item.text;
        card.append(meta, h4, p);
        resultsBox.appendChild(card);
      });
    }

    input?.addEventListener('input', () => runMiniSearch(input.value));
    document.querySelectorAll('.pill-btn[data-query]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-query') || '';
        if (input) input.value = q;
        runMiniSearch(q);
      });
    });
    runMiniSearch('bleach');
  }

  function initUnitToggleTable() {
    let mode = 'imperial';
    const toggleBtn = document.getElementById('btnToggleUnits');
    const tbody = document.getElementById('fieldSpecsBody');
    if (!tbody || !toggleBtn) return;

    function render() {
      const spec = SPEC_UNITS[mode];
      toggleBtn.textContent = spec.unitBtn;
      toggleBtn.setAttribute('aria-pressed', String(mode === 'metric'));
      tbody.replaceChildren();
      spec.rows.forEach((r) => {
        const tr = document.createElement('tr');
        const th = document.createElement('th');
        th.scope = 'row';
        th.textContent = r.name;
        const td1 = document.createElement('td');
        td1.textContent = r.val;
        const td2 = document.createElement('td');
        td2.textContent = r.warn;
        tr.append(th, td1, td2);
        tbody.appendChild(tr);
      });
    }

    toggleBtn.addEventListener('click', () => {
      mode = mode === 'imperial' ? 'metric' : 'imperial';
      render();
    });
    render();
  }

  function initScrollRevealFallback() {
    // Fallback for scroll-driven entry effects (scroll-entry-exit-effects guide)
    if (
      !global.CSS?.supports?.('(animation-timeline: view()) and (animation-range: entry)') &&
      global.matchMedia('(prefers-reduced-motion: no-preference)').matches &&
      'IntersectionObserver' in global
    ) {
      const cards = document.querySelectorAll('.reveal-card');
      cards.forEach((el) => {
        el.style.opacity = '0.25';
        el.style.transform = 'translateY(18px)';
        el.style.transition = 'opacity 0.45s ease-out, transform 0.45s ease-out';
      });
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
            observer.unobserve(entry.target);
          }
        }
      }, { threshold: 0.12 });
      cards.forEach((el) => observer.observe(el));
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    global.initTerrainEngine?.(document.getElementById('terrainCanvas'));
    initVideoAndChapters();
    initLightbox();
    initInteractiveDemos();
    initUnitToggleTable();
    initScrollRevealFallback();
  });
})(window);
