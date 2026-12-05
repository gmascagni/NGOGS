(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  let activeFilter = 'all';
  let onlyReadyFilter = false;
  let onlyBookmarkedFilter = false;
  let activePlaybookId = 'march-trauma';
  let bookmarks = new Set();
  let checklistState = {};

  function hasManifest(path) {
    if (!path || !global.AEGIS_LOCAL_MANIFEST) return false;
    const m = global.AEGIS_LOCAL_MANIFEST;
    const noSlash = path.replace(/\/+$/, '');
    return Boolean(m[path] || m[noSlash] || m[noSlash + '/']);
  }

  AEGIS.checkAssetReady = function (item) {
    if (!item.filePath) return true;
    if (global.AEGIS_LOCAL_MANIFEST) {
      if (hasManifest(item.filePath)) return true;
      if (item.altPath && hasManifest(item.altPath)) return true;
      if (item.id === 'enc-1' && (hasManifest('archives/zim/wikipedia_en_all_nopic.zim') || hasManifest('archives/zim/wikipedia_en_all_maxi.zim'))) return true;
      if (item.id === 'enc-3' && (hasManifest('archives/zim/wikibooks_en_all_maxi.zim') || hasManifest('archives/zim/wikihow_en_maxi.zim'))) return true;
      if (item.id === 'mech-1' && hasManifest('archives/library/mechanics/Additive_Manufacturing_Essentials.pdf')) return true;
      if (item.id === 'edu-1') {
        for (const k in global.AEGIS_LOCAL_MANIFEST) {
          if (k.startsWith('archives/library/education/openstax/') && k.endsWith('.pdf')) return true;
        }
      }
    }
    return false;
  };

  function applyTheme(theme) {
    const valid = ['tactical', 'oled', 'night'].includes(theme) ? theme : 'tactical';
    document.documentElement.setAttribute('data-theme', valid);
    AEGIS.storage.setTheme(valid);
    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.theme === valid));
    });
    if (global.mermaid) {
      global.mermaid.initialize({
        startOnLoad: false,
        theme: valid === 'night' ? 'base' : 'dark',
        securityLevel: 'strict'
      });
    }
  }

  function renderSearchHub(container, q, localHits, deepData) {
    const hub = document.createElement('section');
    hub.className = 'search-hub';
    hub.setAttribute('aria-label', 'Search Results');

    const top = document.createElement('div');
    top.className = 'search-hub-top';

    const titleWrap = document.createElement('div');
    const strong = document.createElement('strong');
    strong.style.color = 'var(--accent-cyan)';
    strong.textContent = `🔍 Query: "${q}"`;
    const countSpan = document.createElement('span');
    countSpan.className = 'modal-sub';
    countSpan.style.marginLeft = '0.6rem';
    const pdfCount = deepData?.pdf_results?.length || 0;
    const kwCount = deepData?.kiwix_results?.length || 0;
    countSpan.textContent = `(${localHits.moduleIds ? localHits.moduleIds.size : 0} modules, ${pdfCount} PDF page hits, ${kwCount} Kiwix hits)`;
    titleWrap.appendChild(strong);
    titleWrap.appendChild(countSpan);

    const actions = document.createElement('div');
    actions.className = 'search-hub-actions';

    const askBtn = document.createElement('button');
    askBtn.type = 'button';
    askBtn.className = 'btn-mini';
    askBtn.textContent = '🤖 Ask AI Co-Pilot';
    askBtn.addEventListener('click', () => AEGIS.handleSearchSubmit());

    const kiwixBtn = document.createElement('button');
    kiwixBtn.type = 'button';
    kiwixBtn.className = 'btn-mini';
    kiwixBtn.textContent = '📖 Search Kiwix (:8080)';
    kiwixBtn.addEventListener('click', () => AEGIS.searchKiwix());

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn-mini';
    clearBtn.textContent = '✕ Clear';
    clearBtn.addEventListener('click', AEGIS.clearSearchFilter);

    actions.append(askBtn, kiwixBtn, clearBtn);
    top.append(titleWrap, actions);
    hub.appendChild(top);

    // Quick Playbook / Calculator shortcuts from MiniSearch
    if (localHits.playbooks.length > 0 || localHits.calculators.length > 0) {
      const quickRow = document.createElement('div');
      quickRow.className = 'search-hub-actions';
      quickRow.style.marginBottom = '0.5rem';
      localHits.playbooks.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'launcher-btn danger';
        b.textContent = `🚨 Playbook: ${p.title}`;
        b.addEventListener('click', () => AEGIS.openPlaybooksModal(p.id));
        quickRow.appendChild(b);
      });
      localHits.calculators.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'launcher-btn primary';
        b.textContent = `🧮 ${c.title}`;
        b.addEventListener('click', () => document.getElementById('calculatorsDialog')?.showModal());
        quickRow.appendChild(b);
      });
      hub.appendChild(quickRow);
    }

    if (deepData && (pdfCount > 0 || kwCount > 0 || deepData.index_available === false)) {
      const grid = document.createElement('div');
      grid.className = 'deep-hits-grid';

      const pdfCol = document.createElement('div');
      pdfCol.className = 'hits-column';
      const pdfH3 = document.createElement('h3');
      pdfH3.textContent = deepData.index_available === false
        ? '📄 Offline Manual Index Unavailable'
        : `📄 Offline Manual Page Matches (${pdfCount})`;
      pdfCol.appendChild(pdfH3);
      const pdfList = document.createElement('div');
      pdfList.className = 'hit-list';
      if (deepData.index_available === false) {
        const errBox = document.createElement('div');
        errBox.className = 'playbook-warning';
        errBox.style.marginBottom = '0';
        errBox.textContent = `Library index unavailable (${deepData.index_error || 'DB_ERROR'}); run scripts/build_search_index.py to rebuild FTS5 search.`;
        pdfList.appendChild(errBox);
      } else if (pdfCount === 0) {
        const empty = document.createElement('div');
        empty.className = 'modal-sub';
        empty.textContent = 'No exact PDF text hits for this query.';
        pdfList.appendChild(empty);
      } else {
        deepData.pdf_results.forEach((hit) => {
          const a = document.createElement('a');
          a.className = 'hit-item';
          a.href = hit.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const head = document.createElement('div');
          head.className = 'hit-item-head';
          const t = document.createElement('span');
          t.textContent = hit.title;
          const pill = document.createElement('span');
          pill.className = 'hit-page-pill';
          pill.textContent = `p. ${hit.page_num}`;
          head.append(t, pill);
          const snip = document.createElement('div');
          snip.className = 'hit-snippet';
          AEGIS.safeSetHTML(snip, hit.snippet || '');
          a.append(head, snip);
          pdfList.appendChild(a);
        });
      }
      pdfCol.appendChild(pdfList);

      const kwCol = document.createElement('div');
      kwCol.className = 'hits-column';
      const kwH3 = document.createElement('h3');
      kwH3.textContent = deepData.kiwix_online
        ? `🌐 Kiwix ZIM Encyclopedia Hits (${kwCount})`
        : '🌐 Kiwix (:8080 Standby)';
      kwCol.appendChild(kwH3);
      const kwList = document.createElement('div');
      kwList.className = 'hit-list';
      if (!deepData.kiwix_online) {
        const msg = document.createElement('div');
        msg.className = 'modal-sub';
        msg.textContent = 'Start Kiwix via START_WINDOWS.bat to search Wikipedia, WikiMed, Appropedia, and StackExchange live.';
        kwList.appendChild(msg);
      } else if (kwCount === 0) {
        const msg = document.createElement('div');
        msg.className = 'modal-sub';
        msg.textContent = 'No Kiwix matches returned.';
        kwList.appendChild(msg);
      } else {
        deepData.kiwix_results.forEach((hit) => {
          const a = document.createElement('a');
          a.className = 'hit-item';
          a.href = hit.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const head = document.createElement('div');
          head.className = 'hit-item-head';
          const t = document.createElement('span');
          t.textContent = hit.title;
          head.appendChild(t);
          if (hit.source) {
            const pill = document.createElement('span');
            pill.className = 'hit-page-pill';
            pill.textContent = hit.source;
            head.appendChild(pill);
          }
          const snip = document.createElement('div');
          snip.className = 'hit-snippet';
          snip.textContent = hit.snippet || '';
          a.append(head, snip);
          kwList.appendChild(a);
        });
      }
      kwCol.appendChild(kwList);

      grid.append(pdfCol, kwCol);
      hub.appendChild(grid);
    }

    container.appendChild(hub);
  }

  AEGIS.renderCatalog = function () {
    const container = document.getElementById('catalogStream');
    if (!container) return;
    const inputEl = document.getElementById('filterInput');
    const q = (inputEl ? inputEl.value : '').trim();
    container.innerHTML = '';

    const modules = AEGIS.MASTER_MODULES || [];
    let totalReady = 0;
    modules.forEach((i) => {
      if (AEGIS.checkAssetReady(i)) totalReady++;
    });

    const countEl = document.getElementById('lbl-ready-count');
    if (countEl) {
      countEl.textContent = `${totalReady} / ${modules.length} READY (${Math.round((totalReady / modules.length) * 100)}%)`;
    }
    const readyBtn = document.getElementById('btnToggleReady');
    if (readyBtn) {
      readyBtn.textContent = onlyReadyFilter ? `⚡ SHOWING READY ONLY (${totalReady})` : `⚡ READY ONLY (${totalReady})`;
      readyBtn.className = onlyReadyFilter ? 'chip-btn toggle-ready active' : 'chip-btn toggle-ready';
    }
    const favBtn = document.getElementById('btnToggleSaved');
    if (favBtn) {
      favBtn.textContent = `★ SAVED (${bookmarks.size})`;
      favBtn.className = onlyBookmarkedFilter ? 'chip-btn active' : 'chip-btn';
    }

    const localHits = AEGIS.searchLocal(q);
    if (q) {
      renderSearchHub(container, q, localHits, AEGIS.getLastDeepData(q));
      AEGIS.scheduleDeepSearch(q, (deepData) => {
        const currentQ = (document.getElementById('filterInput')?.value || '').trim();
        if (currentQ === q && deepData) {
          const curHub = container.querySelector('.search-hub');
          if (curHub) {
            const temp = document.createElement('div');
            renderSearchHub(temp, q, localHits, deepData);
            curHub.replaceWith(temp.firstChild);
          }
        }
      });
    }

    const categories = ['ai', 'enc', 'med', 'agri', 'energy', 'bush', 'mech', 'food', 'shelter', 'edu', 'tools'];
    let renderedCategoryCount = 0;

    function itemMatches(item) {
      if (onlyReadyFilter && !AEGIS.checkAssetReady(item)) return false;
      if (onlyBookmarkedFilter && !bookmarks.has(item.id)) return false;
      if (!q) return true;
      return localHits.moduleIds ? localHits.moduleIds.has(item.id) : false;
    }

    categories.forEach((cat) => {
      if (activeFilter !== 'all' && activeFilter !== cat) {
        if (!q) return;
        const currentCatHasMatches = modules.some((m) => m.cat === activeFilter && itemMatches(m));
        if (currentCatHasMatches) return;
      }

      const items = modules.filter((item) => item.cat === cat && itemMatches(item));
      if (items.length === 0) return;
      renderedCategoryCount++;

      const groupDiv = document.createElement('section');
      groupDiv.className = 'module-group';

      const headerDiv = document.createElement('div');
      headerDiv.className = 'group-header';
      const h2 = document.createElement('h2');
      h2.textContent = `● ${AEGIS.CATEGORY_NAMES[cat] || cat}`;
      const rule = document.createElement('div');
      rule.className = 'group-rule';
      headerDiv.append(h2, rule);
      groupDiv.appendChild(headerDiv);

      const gridDiv = document.createElement('div');
      gridDiv.className = 'card-grid';

      items.forEach((item) => {
        const isReady = AEGIS.checkAssetReady(item);
        const shell = document.createElement('div');
        shell.className = 'card-shell';

        const card = document.createElement('button');
        card.type = 'button';
        card.className = `item-card ${isReady ? 'ready' : 'pending'}`;
        card.style.setProperty('--card-border-accent', isReady ? item.accent : 'var(--border-subtle)');

        const fmtClass = (item.format || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const isExe = isReady && item.link && item.link.toLowerCase().endsWith('.exe');

        const topWrap = document.createElement('div');
        const metaTop = document.createElement('div');
        metaTop.className = 'card-meta-top';

        const iconTitle = document.createElement('div');
        iconTitle.className = 'card-icon-title';
        const glyph = document.createElement('span');
        glyph.className = 'card-glyph';
        glyph.setAttribute('aria-hidden', 'true');
        glyph.textContent = item.glyph;
        const titleEl = document.createElement('div');
        titleEl.className = 'card-title';
        titleEl.textContent = item.title;
        iconTitle.append(glyph, titleEl);

        const badges = document.createElement('div');
        badges.className = 'card-badges';
        const bFmt = document.createElement('span');
        bFmt.className = `badge-format ${fmtClass}`;
        bFmt.textContent = item.format;
        const bStatus = document.createElement('span');
        bStatus.className = `badge-status ${isReady ? 'ready' : 'pending'}`;
        bStatus.textContent = isReady ? '● READY' : '○ PENDING';
        badges.append(bFmt, bStatus);

        metaTop.append(iconTitle, badges);
        const descP = document.createElement('p');
        descP.className = 'card-body-text';
        descP.textContent = item.desc;
        topWrap.append(metaTop, descP);

        const metaBottom = document.createElement('div');
        metaBottom.className = 'card-meta-bottom';
        const szSpan = document.createElement('span');
        szSpan.textContent = `Size: ${item.size}`;
        const ctaSpan = document.createElement('span');
        ctaSpan.className = `card-cta ${isReady ? 'ready' : 'pending'}`;
        ctaSpan.textContent = !isReady ? 'Download Needed ×' : isExe ? 'Local Tool Info →' : 'Open Asset →';
        metaBottom.append(szSpan, ctaSpan);

        card.append(topWrap, metaBottom);
        card.addEventListener('click', () => {
          if (!isReady) {
            openPendingModal(item);
          } else if (isExe) {
            openToolGuidanceModal(item);
          } else {
            global.open(item.link, '_blank', 'noopener');
          }
        });

        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'bookmark-btn';
        const isFav = bookmarks.has(item.id);
        starBtn.setAttribute('aria-pressed', String(isFav));
        starBtn.setAttribute('aria-label', `${isFav ? 'Remove bookmark for' : 'Bookmark'} ${item.title}`);
        starBtn.textContent = isFav ? '★' : '☆';
        starBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (bookmarks.has(item.id)) bookmarks.delete(item.id);
          else bookmarks.add(item.id);
          AEGIS.storage.setBookmarks(bookmarks);
          AEGIS.renderCatalog();
        });

        shell.append(card, starBtn);
        gridDiv.appendChild(shell);
      });

      groupDiv.appendChild(gridDiv);
      container.appendChild(groupDiv);
    });

    if (q && renderedCategoryCount === 0) {
      const zero = document.createElement('div');
      zero.className = 'search-hub';
      const h3 = document.createElement('h3');
      h3.textContent = `No module title matched "${q}" — use AI Co-Pilot, PDF hits above, or Kiwix.`;
      const row = document.createElement('div');
      row.className = 'search-hub-actions';
      row.style.marginTop = '0.75rem';
      const b1 = document.createElement('button');
      b1.type = 'button';
      b1.className = 'launcher-btn primary';
      b1.textContent = '🤖 Ask AI Co-Pilot';
      b1.addEventListener('click', AEGIS.handleSearchSubmit);
      const b2 = document.createElement('button');
      b2.type = 'button';
      b2.className = 'launcher-btn';
      b2.textContent = `↺ Show All ${modules.length} Modules`;
      b2.addEventListener('click', AEGIS.clearSearchFilter);
      row.append(b1, b2);
      zero.append(h3, row);
      container.appendChild(zero);
    }

    updateBadgeCounts();
  };

  function openPendingModal(item) {
    document.getElementById('modalTitle').textContent = `⚠️ ${item.title}`;
    document.getElementById('modalDesc').textContent = item.desc;
    document.getElementById('modalPath').textContent = item.filePath || 'archives/...';
    document.getElementById('modalSize').textContent = item.size;
    const directBox = document.getElementById('modalDirectDownloadContainer');
    const directBtn = document.getElementById('btnModalDirectDownload');
    if (item.sourceUrl && directBox && directBtn) {
      directBtn.href = item.sourceUrl;
      directBox.hidden = false;
    } else if (directBox) {
      directBox.hidden = true;
    }
    document.getElementById('pendingDialog')?.showModal();
  }

  function openToolGuidanceModal(item) {
    document.getElementById('modalTitle').textContent = `🛠️ Local Portable Tool: ${item.title}`;
    document.getElementById('modalDesc').textContent =
      'Browsers cannot execute local .exe binaries directly over HTTP without downloading a duplicate copy. Launch this portable tool directly from your drive path below:';
    document.getElementById('modalPath').textContent = item.filePath;
    document.getElementById('modalSize').textContent = item.size;
    const directBox = document.getElementById('modalDirectDownloadContainer');
    if (directBox) directBox.hidden = true;
    document.getElementById('pendingDialog')?.showModal();
  }

  function updateBadgeCounts() {
    const modules = AEGIS.MASTER_MODULES || [];
    const allEl = document.getElementById('count-all');
    if (allEl) allEl.textContent = `(${modules.length})`;
    const categories = ['ai', 'enc', 'med', 'agri', 'energy', 'bush', 'mech', 'food', 'shelter', 'edu', 'tools'];
    categories.forEach((cat) => {
      const count = modules.filter((i) => i.cat === cat && (!onlyReadyFilter || AEGIS.checkAssetReady(i))).length;
      const el = document.getElementById(`count-${cat}`);
      if (el) el.textContent = `(${count})`;
    });
  }

  AEGIS.selectFilter = function (cat, btn) {
    activeFilter = cat;
    document.querySelectorAll('.chip-btn').forEach((b) => {
      if (!b.classList.contains('toggle-ready') && b.id !== 'btnToggleSaved') b.classList.remove('active');
    });
    const targetBtn = btn || document.querySelector(`.chip-btn[data-cat="${cat}"]`);
    if (targetBtn) targetBtn.classList.add('active');
    AEGIS.renderCatalog();
  };

  AEGIS.toggleReadyOnly = function () {
    onlyReadyFilter = !onlyReadyFilter;
    AEGIS.renderCatalog();
  };

  AEGIS.toggleSavedOnly = function () {
    onlyBookmarkedFilter = !onlyBookmarkedFilter;
    AEGIS.renderCatalog();
  };

  AEGIS.handleSearchSubmit = function () {
    const q = (document.getElementById('filterInput')?.value || '').trim();
    if (!q) return;
    AEGIS.submitAIPrompt(q);
    document.querySelector('.ai-station')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    AEGIS.renderCatalog();
  };

  AEGIS.searchKiwix = function (query) {
    const q = query || (document.getElementById('filterInput')?.value || '').trim();
    if (!q) return;
    const kwHost = ['localhost', '127.0.0.1', '::1', ''].includes(global.location.hostname)
      ? '127.0.0.1'
      : global.location.hostname;
    global.open(`http://${kwHost}:8080/search?pattern=${encodeURIComponent(q)}`, '_blank', 'noopener');
  };

  AEGIS.clearSearchFilter = function () {
    const input = document.getElementById('filterInput');
    if (input) input.value = '';
    activeFilter = 'all';
    onlyBookmarkedFilter = false;
    AEGIS.selectFilter('all');
  };

  // Lazy-load Mermaid diagram engine on demand when Playbooks open
  let mermaidLoadPromise = null;
  function ensureMermaidLoaded() {
    if (global.mermaid) return Promise.resolve(global.mermaid);
    if (mermaidLoadPromise) return mermaidLoadPromise;
    mermaidLoadPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = './assets/vendor/mermaid.min.js';
      s.onload = () => {
        if (global.mermaid) {
          const theme = document.documentElement.getAttribute('data-theme') || 'tactical';
          global.mermaid.initialize({
            startOnLoad: false,
            theme: theme === 'night' ? 'base' : 'dark',
            securityLevel: 'strict'
          });
        }
        resolve(global.mermaid || null);
      };
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
    return mermaidLoadPromise;
  }

  // Playbooks Dialog
  AEGIS.openPlaybooksModal = async function (playbookId) {
    if (playbookId) activePlaybookId = playbookId;
    renderPlaybooksUI();
    document.getElementById('playbooksDialog')?.showModal();
    await ensureMermaidLoaded();
    await renderActiveMermaid();
  };

  async function renderActiveMermaid() {
    const node = document.querySelector('#playbookDetail .mermaid');
    if (node && global.mermaid) {
      try {
        await global.mermaid.run({ nodes: [node] });
      } catch (e) {}
    }
  }

  function renderPlaybooksUI() {
    const nav = document.getElementById('playbookNav');
    const detail = document.getElementById('playbookDetail');
    const playbooks = AEGIS.PLAYBOOKS || [];
    if (!nav || !detail || playbooks.length === 0) return;

    nav.innerHTML = '';
    playbooks.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `playbook-nav-btn ${p.id === activePlaybookId ? 'active' : ''}`;
      btn.textContent = `[${p.severity}] ${p.title}`;
      btn.addEventListener('click', async () => {
        activePlaybookId = p.id;
        renderPlaybooksUI();
        await renderActiveMermaid();
      });
      nav.appendChild(btn);
    });

    const pb = playbooks.find((p) => p.id === activePlaybookId) || playbooks[0];
    detail.innerHTML = '';

    const headBar = document.createElement('div');
    headBar.style.cssText = 'display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.5rem;';
    const titleWrap = document.createElement('div');
    const titleEl = document.createElement('h2');
    titleEl.textContent = pb.title;
    const subEl = document.createElement('p');
    subEl.className = 'modal-sub';
    subEl.textContent = pb.sub;
    titleWrap.append(titleEl, subEl);

    const voiceBtn = document.createElement('button');
    voiceBtn.type = 'button';
    voiceBtn.className = 'launcher-btn primary';
    voiceBtn.textContent = '🔊 Hands-Free Voice Guide';
    voiceBtn.addEventListener('click', () => {
      AEGIS.voiceGuide?.start({ title: pb.title, warning: pb.warning, steps: pb.steps });
    });
    headBar.append(titleWrap, voiceBtn);

    const warn = document.createElement('div');
    warn.className = 'playbook-warning';
    const warnStrong = document.createElement('strong');
    warnStrong.textContent = '⚠️ SAFETY CRITICAL: ';
    warn.append(warnStrong, document.createTextNode(pb.warning));

    detail.append(headBar, warn);

    pb.steps.forEach((stepText, idx) => {
      const key = `${pb.id}:${idx}`;
      const isChecked = Boolean(checklistState[key]);
      const lbl = document.createElement('label');
      lbl.className = `checklist-item ${isChecked ? 'checked' : ''}`;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isChecked;
      cb.addEventListener('change', () => {
        checklistState[key] = cb.checked;
        AEGIS.storage.setChecklistState(checklistState);
        lbl.classList.toggle('checked', cb.checked);
      });
      const sp = document.createElement('span');
      sp.textContent = `${idx + 1}. ${stepText}`;
      lbl.append(cb, sp);
      detail.appendChild(lbl);
    });

    if (pb.mermaid) {
      const mBox = document.createElement('div');
      mBox.className = 'mermaid-panel';
      const pre = document.createElement('div');
      pre.className = 'mermaid';
      pre.textContent = pb.mermaid;
      mBox.appendChild(pre);
      detail.appendChild(mBox);
    }

    if (pb.refs && pb.refs.length > 0) {
      const refRow = document.createElement('div');
      refRow.className = 'rag-citations';
      pb.refs.forEach((r) => {
        const a = document.createElement('a');
        a.className = 'rag-pill';
        a.href = r.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = `📖 ${r.label}`;
        refRow.appendChild(a);
      });
      detail.appendChild(refRow);
    }

    if (pb.lastReviewed || (pb.sources && pb.sources.length > 0)) {
      const metaBox = document.createElement('div');
      metaBox.className = 'playbook-review-meta modal-sub';
      if (pb.lastReviewed) {
        const revDiv = document.createElement('div');
        revDiv.textContent = `Last reviewed: ${pb.lastReviewed}`;
        metaBox.appendChild(revDiv);
      }
      if (pb.sources && pb.sources.length > 0) {
        const srcDiv = document.createElement('div');
        srcDiv.textContent = `Sources: ${pb.sources.join(' | ')}`;
        metaBox.appendChild(srcDiv);
      }
      detail.appendChild(metaBox);
    }
  }

  async function checkTelemetry() {
    const pipKiwix = document.getElementById('pip-kiwix');
    const lblKiwix = document.getElementById('lbl-kiwix');
    const pipAi = document.getElementById('pip-ai');
    const lblAi = document.getElementById('lbl-ai');
    const pipVoice = document.getElementById('pip-voice');
    const lblVoice = document.getElementById('lbl-voice');
    const aiCfg = AEGIS.storage.getAiConfig();

    if (global.location.protocol.startsWith('http')) {
      try {
        const res = await fetch(`/api/status?ai_base=${encodeURIComponent(aiCfg.baseUrl)}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          const lanBanner = document.getElementById('lanBanner');
          if (lanBanner) lanBanner.hidden = !data.lan_mode;
          if (data.lan_mode && !['localhost', '127.0.0.1', '::1', ''].includes(global.location.hostname)) {
            document.querySelectorAll('a[href^="http://127.0.0.1:8080"]').forEach((a) => {
              a.href = a.href.replace('127.0.0.1', global.location.hostname);
            });
          }
          const kStatus = data.kiwix?.status || 'standby';
          pipKiwix.className = `status-pip ${kStatus === 'online' ? 'online' : 'standby'}`;
          lblKiwix.textContent = kStatus === 'online' ? 'ONLINE (:8080)' : 'STANDBY (:8080)';

          const aiStatus = data.ai?.status || 'standby';
          const aiPort = data.ai?.port || 8081;
          const models = data.ai?.models || [];
          pipAi.className = `status-pip ${aiStatus === 'online' ? 'online' : 'standby'}`;
          lblAi.textContent = aiStatus === 'online' ? `READY (:${aiPort})` : aiStatus === 'loading' ? `LOADING (:${aiPort})` : `STANDBY (:${aiPort})`;

          const ttsPrimary = data.tts?.primary || 'browser';
          if (pipVoice && lblVoice) {
            pipVoice.className = `status-pip ${ttsPrimary !== 'browser' ? 'online' : 'standby'}`;
            lblVoice.textContent = ttsPrimary === 'kokoro' ? 'KOKORO-82M' : ttsPrimary === 'piper' ? 'PIPER CPU' : 'OS SPEECH';
          }

          const modelSelect = document.getElementById('aiModel');
          if (modelSelect && models.length > 0) {
            const currentVal = aiCfg.model || modelSelect.value;
            modelSelect.innerHTML = '';
            models.forEach((mId) => {
              const opt = document.createElement('option');
              opt.value = mId;
              opt.textContent = mId.split(/[\\/]/).pop();
              modelSelect.appendChild(opt);
            });
            modelSelect.value = models.includes(currentVal) ? currentVal : models[0];
          }
          return data;
        }
      } catch (e) {}
    }

    pipKiwix.className = 'status-pip standby';
    lblKiwix.textContent = 'STANDBY (:8080)';
    pipAi.className = 'status-pip standby';
    lblAi.textContent = 'STANDBY (:8081)';
    if (pipVoice && lblVoice) {
      pipVoice.className = 'status-pip standby';
      lblVoice.textContent = 'OS SPEECH';
    }
    return null;
  }

  AEGIS.openAiSettingsModal = async function () {
    const cfg = AEGIS.storage.getAiConfig();
    const vCfg = AEGIS.storage.getVoiceConfig();
    const urlInput = document.getElementById('aiEndpointInput');
    const voiceSel = document.getElementById('settingsVoiceSelect');
    const speedSel = document.getElementById('settingsSpeedSelect');
    const engineSel = document.getElementById('settingsEngineSelect');

    if (urlInput) urlInput.value = cfg.baseUrl;
    if (voiceSel) {
      if (voiceSel.options.length === 0 && AEGIS.voiceGuide) {
        AEGIS.voiceGuide.VOICES.forEach((v) => {
          const opt = document.createElement('option');
          opt.value = v.id;
          opt.textContent = v.label;
          voiceSel.appendChild(opt);
        });
      }
      const voiceIds = new Set(AEGIS.voiceGuide ? AEGIS.voiceGuide.VOICES.map((v) => v.id) : []);
      voiceSel.value = voiceIds.has(vCfg.voice) ? vCfg.voice : 'nurse_claire';
    }
    if (speedSel) speedSel.value = String(vCfg.speed);
    if (engineSel) engineSel.value = vCfg.engine;

    document.getElementById('aiSettingsDialog')?.showModal();
    await AEGIS.refreshAiSettingsStatus();
  };

  AEGIS.applyAiPreset = function (preset, url) {
    const urlInput = document.getElementById('aiEndpointInput');
    if (urlInput) urlInput.value = url;
    AEGIS.storage.setAiConfig({ ...AEGIS.storage.getAiConfig(), preset, baseUrl: url });
    AEGIS.refreshAiSettingsStatus();
  };

  AEGIS.refreshAiSettingsStatus = async function () {
    const urlInput = document.getElementById('aiEndpointInput');
    const statusEl = document.getElementById('aiSettingsStatus');
    const cleanUrl = ((urlInput && urlInput.value) || 'http://127.0.0.1:8081').trim().replace(/\/+$/, '');
    AEGIS.storage.setAiConfig({ ...AEGIS.storage.getAiConfig(), baseUrl: cleanUrl });
    if (statusEl) statusEl.textContent = 'Probing local endpoint & TTS engines...';
    const data = await checkTelemetry();
    if (!statusEl) return;
    if (!data) {
      statusEl.textContent = 'Server offline or opened via file:// (Browser OS fallback active).';
      return;
    }
    const aiText = `AI (${data.ai?.base_url || cleanUrl}): ${String(data.ai?.status || 'standby').toUpperCase()} | Models: ${(data.ai?.models || []).length}`;
    const kOn = data.tts?.engines?.kokoro ? 'Kokoro-82M READY' : 'Kokoro missing';
    const pOn = data.tts?.engines?.piper ? 'Piper READY' : 'Piper missing';
    statusEl.textContent = `${aiText} | Voice: ${kOn}, ${pOn}`;
  };

  AEGIS.saveVoiceFromSettings = function () {
    const voiceSel = document.getElementById('settingsVoiceSelect');
    const speedSel = document.getElementById('settingsSpeedSelect');
    const engineSel = document.getElementById('settingsEngineSelect');
    AEGIS.storage.setVoiceConfig({
      ...AEGIS.storage.getVoiceConfig(),
      voice: voiceSel?.value || 'nurse_claire',
      speed: parseFloat(speedSel?.value) || 1.0,
      engine: engineSel?.value || 'auto'
    });
  };

  AEGIS.testVoiceFromSettings = async function () {
    AEGIS.saveVoiceFromSettings();
    const vCfg = AEGIS.storage.getVoiceConfig();
    const statusEl = document.getElementById('aiSettingsStatus');
    if (statusEl) statusEl.textContent = 'Synthesizing voice sample...';
    const used = await AEGIS.voiceGuide?.testVoice(vCfg.voice, vCfg.speed, vCfg.engine);
    if (statusEl) statusEl.textContent = `Played test audio via engine: ${String(used || 'browser').toUpperCase()}`;
  };

  async function probeRemoteAssets() {
    if (!global.AEGIS_LOCAL_MANIFEST) global.AEGIS_LOCAL_MANIFEST = {};
    if (!global.location.protocol.startsWith('http')) return;
    let changed = false;
    for (const item of AEGIS.MASTER_MODULES || []) {
      if (!AEGIS.checkAssetReady(item)) {
        const probePaths = [];
        if (item.filePath) probePaths.push(item.filePath);
        if (item.altPath) probePaths.push(item.altPath);
        for (const relPath of probePaths) {
          try {
            const res = await fetch('./' + relPath, { method: 'HEAD' });
            if (res.ok) {
              global.AEGIS_LOCAL_MANIFEST[relPath] = true;
              if (item.filePath) global.AEGIS_LOCAL_MANIFEST[item.filePath] = true;
              changed = true;
              break;
            }
          } catch (e) {}
        }
      }
    }
    if (changed) AEGIS.renderCatalog();
  }

  document.addEventListener('DOMContentLoaded', () => {
    bookmarks = AEGIS.storage.getBookmarks();
    checklistState = AEGIS.storage.getChecklistState();
    applyTheme(AEGIS.storage.getTheme());

    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.theme);
        AEGIS.announce(`Switched display mode to ${btn.textContent}.`);
      });
    });

    const filterInput = document.getElementById('filterInput');
    if (filterInput) {
      filterInput.addEventListener('input', () => AEGIS.renderCatalog());
      filterInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          AEGIS.handleSearchSubmit();
        }
      });
    }

    AEGIS.initDialogFallbacks();
    AEGIS.initSearch();
    AEGIS.initCalculators();
    AEGIS.initChat();
    AEGIS.initFieldNotes();
    AEGIS.voiceGuide?.init();
    AEGIS.renderCatalog();
    checkTelemetry();
    setInterval(checkTelemetry, 15000);

    document.getElementById('aiModel')?.addEventListener('change', (e) => {
      AEGIS.storage.setAiConfig({ ...AEGIS.storage.getAiConfig(), model: e.target.value });
    });

    // A2 Safety & medical banner + first-run acknowledgement (starts visible for zero CLS)
    const banner = document.getElementById('safetyBanner');
    const dismissBtn = document.getElementById('btnDismissSafetyBanner');
    const showBannerBtn = document.getElementById('btnShowSafetyBanner');
    try {
      if (banner && global.sessionStorage.getItem('aegis_safety_banner_dismissed') === '1') {
        banner.hidden = true;
      }
    } catch (e) {}
    dismissBtn?.addEventListener('click', () => {
      if (banner) banner.hidden = true;
      try { global.sessionStorage.setItem('aegis_safety_banner_dismissed', '1'); } catch (e) {}
    });
    showBannerBtn?.addEventListener('click', () => {
      try { global.sessionStorage.removeItem('aegis_safety_banner_dismissed'); } catch (e) {}
      if (banner) {
        banner.hidden = false;
        banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    const disclaimerDlg = document.getElementById('disclaimerDialog');
    const ackBtn = document.getElementById('btnAckDisclaimer');
    ackBtn?.addEventListener('click', () => {
      AEGIS.storage.setDisclaimerAck(true);
      disclaimerDlg?.close();
    });
    if (disclaimerDlg && !AEGIS.storage.getDisclaimerAck()) {
      disclaimerDlg.showModal();
    }
  });
})(window);
