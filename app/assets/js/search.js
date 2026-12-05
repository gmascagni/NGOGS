(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  let miniSearch = null;
  let deepDebounce = null;
  let lastDeepQuery = '';
  let lastDeepData = null;

  const CALC_DOCS = [
    { id: 'calc-chlorine', kind: 'calculator', title: 'Water Chlorination Calculator', sub: 'Bleach drops & mL per Liter/Gallon', desc: 'Calculate plain sodium hypochlorite bleach drops for clear or cloudy drinking water disinfection.' },
    { id: 'calc-ors', kind: 'calculator', title: 'WHO Oral Rehydration Solution (ORS) Mixer', sub: 'Sugar and salt ratios for severe dehydration', desc: 'Exact teaspoons and grams of sugar and salt per liter of clean water.' },
    { id: 'calc-solar', kind: 'calculator', title: 'Off-Grid Solar PV & Battery Sizer', sub: 'Watt-hours, LiFePO4/Lead-Acid Ah, MPPT sizing', desc: 'Size photovoltaic array watts, battery bank amp-hours, and charge controller amperage.' },
    { id: 'calc-dipole', kind: 'calculator', title: 'Half-Wave Dipole Antenna Calculator', sub: 'HF/VHF emergency wire antenna lengths (468/MHz)', desc: 'Calculate total wire span and per-leg length in feet and meters for emergency radio frequencies.' },
    { id: 'calc-canning', kind: 'calculator', title: 'Altitude Boiling & Pressure Canning Calculator', sub: 'Boiling point & dial/weighted PSI adjustments', desc: 'Adjust boiling sterilization times and USDA canning PSI for elevation.' }
  ];

  AEGIS.initSearch = function () {
    if (!global.MiniSearch) return;
    miniSearch = new global.MiniSearch({
      fields: ['title', 'sub', 'desc', 'format', 'keywords'],
      storeFields: ['id', 'kind', 'title', 'sub', 'categoryLabel'],
      searchOptions: {
        boost: { title: 3, keywords: 2.5, sub: 2, desc: 1 },
        fuzzy: 0.2,
        prefix: true
      }
    });

    const docs = [];
    (AEGIS.MASTER_MODULES || []).forEach((m) => {
      docs.push({ id: m.id, kind: 'module', title: m.title, sub: m.sub, desc: m.desc, format: m.format || '', keywords: '' });
    });
    (AEGIS.PLAYBOOKS || []).forEach((p) => {
      docs.push({
        id: p.id,
        kind: 'playbook',
        title: p.title,
        sub: p.sub,
        categoryLabel: p.categoryLabel || 'Field Playbook',
        desc: (p.warning || '') + ' ' + p.steps.join(' '),
        format: 'PLAYBOOK',
        keywords: `${p.categoryLabel || ''} ${p.keywords || ''}`
      });
    });
    CALC_DOCS.forEach((c) => docs.push({ ...c, format: 'CALC', keywords: '' }));

    miniSearch.addAll(docs);
  };

  AEGIS.searchLocal = function (query) {
    const q = (query || '').trim();
    if (!q) return { moduleIds: null, playbooks: [], calculators: [] };

    if (miniSearch) {
      const hits = miniSearch.search(q);
      const moduleIds = new Set();
      const playbooks = [];
      const calculators = [];
      hits.forEach((h) => {
        if (h.kind === 'module') moduleIds.add(h.id);
        else if (h.kind === 'playbook') playbooks.push(h);
        else if (h.kind === 'calculator') calculators.push(h);
      });
      return { moduleIds, playbooks, calculators };
    }

    // Substring fallback if MiniSearch unavailable
    const low = q.toLowerCase();
    const moduleIds = new Set();
    (AEGIS.MASTER_MODULES || []).forEach((m) => {
      if ((m.title + ' ' + m.sub + ' ' + m.desc).toLowerCase().includes(low)) {
        moduleIds.add(m.id);
      }
    });
    return { moduleIds, playbooks: [], calculators: [] };
  };

  AEGIS.scheduleDeepSearch = function (query, onUpdate) {
    const q = (query || '').trim();
    if (deepDebounce) clearTimeout(deepDebounce);
    if (q.length < 2 || !global.location.protocol.startsWith('http')) {
      lastDeepQuery = '';
      lastDeepData = null;
      if (onUpdate) onUpdate(null);
      return;
    }
    if (q === lastDeepQuery && lastDeepData) {
      if (onUpdate) onUpdate(lastDeepData);
      return;
    }
    deepDebounce = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=8`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        lastDeepQuery = q;
        lastDeepData = data;
        if (onUpdate) onUpdate(data);
      } catch (e) {
        // Degrade silently if offline/file://
      }
    }, 240);
  };

  AEGIS.getLastDeepData = function (q) {
    return q && q.trim() === lastDeepQuery ? lastDeepData : null;
  };
})(window);
