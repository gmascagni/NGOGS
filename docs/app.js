/* AEGIS — Interactive Product Showcase Logic */
(function (global) {
  'use strict';

  const TRIAGE_SAMPLES = {
    engine: {
      title: 'Fouled Spark Plug & Engine No-Start',
      guardrail: null,
      issue: 'Heavy carbon and oil soot bridging the spark plug electrodes, preventing consistent ignition under compression.',
      warning: 'Disconnect the spark plug boot completely before removing the plug or turning the flywheel. Allow the cylinder head to cool before unscrewing.',
      tools: '13/16 in (21 mm) spark plug socket, brass wire brush, feeler gauge (0.030 in / 0.76 mm), clean rag.',
      steps: [
        'Remove the plug and inspect the tip for wet fuel (flooded) versus dry black soot (rich mixture or clogged air filter).',
        'Scrub electrodes and threads with a brass brush and flush cleanly with carb cleaner or fresh fuel.',
        'Set electrode gap to 0.030 in (0.76 mm) with a wire feeler gauge and inspect the air filter foam.',
        'Reinstall hand-tight plus 1/4 turn, reconnect the boot, and pull the starter with choke half open.'
      ],
      ref: 'Small Engine & Diesel Troubleshooting Manual (p. 28)'
    },
    solar: {
      title: 'Off-Grid Solar Charge Controller Under-Voltage Lockout',
      guardrail: null,
      issue: 'Lithium iron phosphate battery bank tripped low-voltage disconnect (below 11.2 V on 12 V system) or low-temperature charging cutoff (< 0°C / 32°F).',
      warning: 'NEVER force-charge a frozen LiFePO4 battery below 0°C (32°F)—permanent lithium plating can short cells internally. Open the solar breaker before checking terminals.',
      tools: 'Digital multimeter, insulated wrench, thermometer, spare inline DC fuse.',
      steps: [
        'Measure resting battery voltage across terminals and verify the battery enclosure is above freezing.',
        'Inspect the inline DC fuse/breaker within 7 inches of the battery positive post for loose lugs.',
        'Connect battery to the MPPT controller first so it detects system voltage cleanly, then close the solar breaker last.'
      ],
      ref: 'Off-Grid Solar PV Design Guide (pp. 9, 14)'
    },
    foraging: {
      title: 'Wild Umbel Botanical Specimen (Foraging Guardrail Active)',
      guardrail: 'CRITICAL FORAGING SAFETY GUARDRAIL: NEVER eat, chew, or taste any wild plant or mushroom based on photo or AI analysis. White umbrella-flower clusters with speckled or hollow stems closely match lethal poison hemlock and water hemlock. Confirm with at least two independent printed field guides or a local expert.',
      issue: 'AI edibility clearance is intentionally blocked—visual features are flagged for manual printed keying only.',
      warning: 'Do not rely on camera or offline vision models for wild edibility decisions. Even small tastes of hemlock or toxic mushrooms can be fatal.',
      tools: 'Two printed regional botanical keys, hand lens, gloves (wash hands after handling unknown sap).',
      steps: [
        'Verify stem cross-section, leaf venation, hairiness (poison hemlock stems are smooth, hollow, and purple-spotted), and root odor against printed keys.',
        'Remember that field edibility tests do NOT detect slow-acting or cumulative organ toxins.',
        'When any feature matches a carrot-family lookalike, treat as toxic and discard.'
      ],
      ref: 'Edible Wild Plants Identification & Survival Manual'
    }
  };

  const MANUAL_SEARCH_ITEMS = [
    { keywords: ['pulley', 'rigging', 'z-drag', 'haul', 'winch', 'mechanical'], category: 'Field Engineering', title: 'Pulley Systems, Mechanical Advantage & Rigging', page: 'Machinery\'s Handbook p. 13', text: 'Build a 3:1 Z-drag with a progress-capture Prusik or 4:1 block-and-tackle. Keep two-point V-anchor angles <= 60° and stand outside the snap-back zone.' },
    { keywords: ['solar', 'battery', 'mppt', 'wind', 'hydro', 'power'], category: 'Energy Generation', title: 'Off-Grid Solar PV, Wind & Micro-Hydro', page: 'Solar Guide p. 9 · Hydro p. 10', text: 'Connect the battery to the MPPT controller FIRST before solar panels. Keep LiFePO4 above 32°F (0°C) when charging, and always wire a diversion dump load for wind or micro-hydro.' },
    { keywords: ['hydroponics', 'aquaponics', 'kratky', 'fish', 'lettuce', 'greens'], category: 'Water & Food', title: 'Hydroponics, Kratky & Aquaponics Systems', page: 'FAO Aquaponics pp. 6, 19', text: 'Grow leafy greens with zero electricity via the passive Kratky method (pH 5.8–6.2), or cycle gravel media beds with an auto-draining bell siphon (pH 6.8–7.0).' },
    { keywords: ['root cellar', 'cellar', 'potatoes', 'carrots', 'storage', 'squash'], category: 'Water & Food', title: 'Root Cellars & Zero-Power Cold Storage', page: 'Root Cellaring p. 244', text: 'Run low intake and high exhaust convection vents. Store potatoes and carrots cold & moist (32–40°F, 90% RH) and isolate ethylene-producing apples and pears.' },
    { keywords: ['salting', 'curing', 'meat', 'brine', 'pork', 'jerky', 'canning'], category: 'Water & Food', title: 'Salting, Dry-Curing & Brining Meats', page: 'Root Cellaring p. 58', text: 'Cure fresh meat strictly at 36–40°F using non-iodized salt (2.5–3% equilibrium cure or heavy salt-box packing). Always pressure-can low-acid meats at 240°F.' },
    { keywords: ['knots', 'bowline', 'hitch', 'lashing', 'snare', 'traps', 'shelter'], category: 'Bushcraft & Hunting', title: 'Essential Field Knots, Traps & Shelters', page: 'Ashley Knots · Trapping p. 7', text: 'Use a Bowline for fixed non-slip loops, Taut-Line or Trucker\'s Hitch for tarp ridgelines, Palomar for fishing hooks, and Prusik loops for progress capture.' },
    { keywords: ['bleach', 'water', 'chlorine', 'purify', 'boil'], category: 'Water & Food', title: 'Emergency Water Purification Manual', page: 'Water Manual p. 29', text: 'EPA/CDC 6% unscented plain bleach baseline: 2 drops (0.10 mL) per Liter or 8 drops per US gallon clear; double if cloudy after cloth pre-filtering. Wait 30 min (60 min < 10°C).' },
    { keywords: ['tourniquet', 'bleed', 'march', 'hemorrhage', 'trauma'], category: 'Medical', title: 'Massive Hemorrhage & Trauma (MARCH)', page: 'War Surgery p. 543', text: 'Apply windlass tourniquet 2–3 inches above bleeding site (never over a joint). If bleeding continues, apply a second side-by-side. Do not loosen; mark time clearly.' }
  ];

  const SPEC_UNITS = {
    imperial: {
      unitBtn: 'Showing: US Imperial (Switch to Metric)',
      rows: [
        { name: 'Water Chlorination (6% Unscented NaOCl)', val: '8 drops (0.40 mL) / US gal clear · 16 drops cloudy', warn: 'Plain bleach only; pre-filter cloudy water; wait 30 min (60 min < 50°F)' },
        { name: 'Drinking Water Boiling', val: '1 min rolling boil · 3 min above 6,500 ft', warn: 'Cool in covered clean vessel; boiling does not remove chemical spills' },
        { name: 'WHO Home-Mix Rehydration (ORS)', val: '6 level tsp sugar + 1/2 level tsp salt in 1.05 qt', warn: 'Taste <= tears; NEVER double salt; no honey for infants < 12 mo' },
        { name: 'Meat Curing & Root Cellar Temp', val: '36–40°F curing · 32–40°F (90% RH) root cellar', warn: 'Above 40°F meat sours before salt penetrates; isolate ethylene fruits' },
        { name: 'Pulley V-Anchor & Safety Factor', val: 'Keep V-angle <= 60° · 5:1 working load factor', warn: 'Exceeding 120° multiplies force past 100% per anchor leg; stay clear of snap-back' },
        { name: 'Portable Generator & LiFePO4 Limits', val: '>= 20 ft outdoors downwind · No charge < 32°F', warn: 'Use a listed transfer switch & CO alarm; cold charging ruins LiFePO4 cells' }
      ]
    },
    metric: {
      unitBtn: 'Showing: Metric SI (Switch to US Imperial)',
      rows: [
        { name: 'Water Chlorination (6% Unscented NaOCl)', val: '2 drops (0.10 mL) / Liter clear · 4 drops cloudy', warn: 'Plain bleach only; pre-filter cloudy water; wait 30 min (60 min < 10°C)' },
        { name: 'Drinking Water Boiling', val: '1 min rolling boil · 3 min above 2,000 m', warn: 'Cool in covered clean vessel; boiling does not remove chemical spills' },
        { name: 'WHO Home-Mix Rehydration (ORS)', val: '25.2 g (6 tsp) sugar + 2.9 g (1/2 tsp) salt / 1 L', warn: 'Taste <= tears; NEVER double salt; no honey for infants < 12 mo' },
        { name: 'Meat Curing & Root Cellar Temp', val: '2–4°C curing · 0–4°C (90% RH) root cellar', warn: 'Above 4°C meat sours before salt penetrates; isolate ethylene fruits' },
        { name: 'Pulley V-Anchor & Safety Factor', val: 'Keep V-angle <= 60° · 5:1 working load factor', warn: 'Exceeding 120° multiplies force past 100% per anchor leg; stay clear of snap-back' },
        { name: 'Portable Generator & LiFePO4 Limits', val: '>= 6 m outdoors downwind · No charge < 0°C', warn: 'Use a listed transfer switch & CO alarm; cold charging ruins LiFePO4 cells' }
      ]
    }
  };

  let chapters = [
    { start: 0, label: '3-Pane AI' },
    { start: 15.87, label: 'Engineering' },
    { start: 32.20, label: 'Solar & Hydro' },
    { start: 47.89, label: 'Food & Hydro' },
    { start: 61.67, label: 'Calculators' },
    { start: 74.31, label: 'Voice & Dark' }
  ];

  // Top-layer dialog exit support probe (animate-to-from-top-layer guide)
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
          new Promise((r) => setTimeout(r, 1200))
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

    function syncChapterButtons() {
      const btns = Array.from(bar.querySelectorAll('.chapter-btn'));
      btns.forEach((btn, idx) => {
        const ch = chapters[idx];
        if (!ch) return;
        btn.dataset.start = String(ch.start);
        const tEl = btn.querySelector('.ch-time');
        const lEl = btn.querySelector('.ch-label');
        if (tEl) tEl.textContent = formatSec(ch.start);
        if (lEl && ch.label) lEl.textContent = ch.label;
      });
    }

    fetch('./media/chapters.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          chapters = data;
          syncChapterButtons();
        }
      })
      .catch(() => {});

    function playFrom(sec) {
      if (posterBtn) posterBtn.hidden = true;
      const target = Math.max(0, Number(sec) || 0);
      const seekAndPlay = () => {
        try {
          video.currentTime = target;
        } catch (e) {}
        video.play().catch(() => {});
      };
      if (video.readyState >= 1) {
        seekAndPlay();
      } else {
        video.addEventListener('loadedmetadata', seekAndPlay, { once: true });
        video.load();
      }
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
          img.alt = btn.getAttribute('data-inspect-title') || 'AEGIS screen preview';
        }
        if (title) title.textContent = btn.getAttribute('data-inspect-title') || 'Screen Preview';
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

    // Safari fallback for light-dismiss (light-dismiss-a-dialog guide)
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

    [
      { label: '1. Likely Issue', val: data.issue },
      { label: '2. Safety Warning', val: data.warning },
      { label: '3. Required Tools', val: data.tools }
    ].forEach((b) => {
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
    refP.className = 'diag-ref';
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
        : MANUAL_SEARCH_ITEMS
            .map((item) => {
              let score = 0;
              if (item.keywords.some((k) => k === low)) score += 10;
              else if (item.keywords.some((k) => k.startsWith(low) || low.startsWith(k + ' '))) score += 6;
              else if (item.title.toLowerCase().includes(low)) score += 5;
              else if (item.category.toLowerCase().includes(low) || item.text.toLowerCase().includes(low)) score += 2;
              return { item, score };
            })
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .map((x) => x.item);

      resultsBox.replaceChildren();
      const shown = hits.length > 0 ? hits.slice(0, 3) : MANUAL_SEARCH_ITEMS.slice(0, 3);
      shown.forEach((item) => {
        const card = document.createElement('article');
        card.className = 'hit-card';
        const meta = document.createElement('div');
        meta.className = 'hit-meta';
        meta.textContent = `${item.category} · ${item.page}`;
        const h4 = document.createElement('h4');
        h4.textContent = item.title;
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
    runMiniSearch('pulley');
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
    if (
      !global.CSS?.supports?.('(animation-timeline: view()) and (animation-range: entry)') &&
      global.matchMedia('(prefers-reduced-motion: no-preference)').matches &&
      'IntersectionObserver' in global
    ) {
      const cards = document.querySelectorAll('.reveal-card');
      cards.forEach((el) => {
        el.style.transform = 'translateY(16px)';
        el.style.transition = 'transform 0.4s ease-out';
      });
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.style.transform = 'translateY(0)';
            observer.unobserve(entry.target);
          }
        }
      }, { threshold: 0.12 });
      cards.forEach((el) => observer.observe(el));
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initVideoAndChapters();
    initLightbox();
    initInteractiveDemos();
    initUnitToggleTable();
    initScrollRevealFallback();
  });
})(window);
