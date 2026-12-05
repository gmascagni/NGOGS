(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  let activeFilter = 'all';
  let onlyReadyFilter = false;
  let onlyBookmarkedFilter = false;
  let activePlaybookId = 'march-trauma';
  let activePlaybookCategory = 'all';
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

  const MANUAL_CATEGORIES = new Set(['med', 'agri', 'energy', 'bush', 'mech', 'food', 'shelter', 'edu']);
  const TOOL_CATEGORIES = new Set(['tools', 'ai']);

  function getResolvedColorMode(scheme) {
    if (scheme === 'light' || scheme === 'dark') return scheme;
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyColorScheme(scheme) {
    const valid = scheme === 'light' || scheme === 'dark' ? scheme : 'system';
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', valid === 'system' ? 'light dark' : valid);
    }
    AEGIS.storage.setTheme(valid);
    const themeSel = document.getElementById('settingsThemeSelect');
    if (themeSel) themeSel.value = valid;

    if (global.mermaid) {
      const resolved = getResolvedColorMode(valid);
      global.mermaid.initialize({
        startOnLoad: false,
        theme: resolved === 'dark' ? 'dark' : 'default',
        securityLevel: 'strict'
      });
    }
  }

  AEGIS.setColorScheme = function (scheme) {
    applyColorScheme(scheme);
    AEGIS.announce(`Appearance set to ${scheme}.`);
  };

  function applySafetyVisibility(hidden) {
    const isHidden = Boolean(hidden);
    document.documentElement.dataset.hideSafety = isHidden ? '1' : '0';
    const composerDisc = document.getElementById('composerDisclaimer');
    if (composerDisc) composerDisc.hidden = isHidden;
    const settingsChk = document.getElementById('settingsHideSafetyToggle');
    if (settingsChk) settingsChk.checked = isHidden;
    const modalChk = document.getElementById('chkHideSafetyPermanent');
    if (modalChk && isHidden) modalChk.checked = true;
  }

  AEGIS.setHideSafetyNotices = async function (hidden, skipServerSync) {
    const isHidden = Boolean(hidden);
    AEGIS.storage.setHideSafetyNotices(isHidden);
    if (isHidden) {
      AEGIS.storage.setDisclaimerAck(true);
    }
    applySafetyVisibility(isHidden);
    if (!skipServerSync) {
      try {
        await fetch('/api/prefs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hideSafetyNotices: isHidden })
        });
      } catch (e) {}
      AEGIS.announce(isHidden ? 'Safety notices hidden permanently.' : 'Safety notices re-enabled.');
    }
  };

  let currentResultsBundle = null;
  let activeResultsTab = 'all';

  AEGIS.toggleLeftPane = function () {
    document.getElementById('appShell')?.classList.toggle('left-collapsed');
  };

  AEGIS.toggleRightPane = function () {
    document.getElementById('appShell')?.classList.toggle('right-collapsed');
  };

  AEGIS.openRightPane = function () {
    document.getElementById('appShell')?.classList.remove('right-collapsed');
  };

  AEGIS.runStarterPrompt = function (promptText) {
    const el = document.getElementById('aiPrompt');
    if (el) el.value = promptText;
    AEGIS.submitAIPrompt(promptText);
  };

  AEGIS.setResultsTab = function (tab, btn) {
    activeResultsTab = tab || 'all';
    document.querySelectorAll('.res-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.rtab === activeResultsTab);
    });
    if (btn) btn.classList.add('active');
    paintResultsPane();
  };

  AEGIS.clearResultsPane = function () {
    currentResultsBundle = null;
    const badge = document.getElementById('resultsCountBadge');
    if (badge) {
      badge.textContent = '0';
      badge.hidden = true;
    }
    const meta = document.getElementById('resultsMeta');
    if (meta) meta.textContent = 'Matches appear as you type or ask';
    const body = document.getElementById('resultsPaneBody');
    if (body) {
      body.innerHTML = '';
      const empty = document.createElement('div');
      empty.className = 'results-empty';
      const p = document.createElement('p');
      p.textContent = 'Relevant PDF manual pages, emergency playbooks, calculators, and Kiwix encyclopedia articles will appear here as you type or ask a question.';
      empty.appendChild(p);
      body.appendChild(empty);
    }
  };

  AEGIS.renderResultsPane = function (bundle) {
    currentResultsBundle = bundle || null;
    paintResultsPane();
  };

  function paintResultsPane() {
    const body = document.getElementById('resultsPaneBody');
    const meta = document.getElementById('resultsMeta');
    const badge = document.getElementById('resultsCountBadge');
    if (!body) return;

    if (!currentResultsBundle) {
      AEGIS.clearResultsPane();
      return;
    }

    const allItems = currentResultsBundle.items || [];
    if (badge) {
      badge.textContent = String(allItems.length);
      badge.hidden = allItems.length === 0;
    }
    if (meta) {
      meta.textContent = currentResultsBundle.query
        ? `${allItems.length} match${allItems.length === 1 ? '' : 'es'} for "${currentResultsBundle.query.slice(0, 32)}"`
        : `${allItems.length} reference source${allItems.length === 1 ? '' : 's'}`;
    }

    const filtered = activeResultsTab === 'all'
      ? allItems
      : allItems.filter((it) => it.group === activeResultsTab);

    body.innerHTML = '';

    if (currentResultsBundle.indexAvailable === false) {
      const warn = document.createElement('div');
      warn.className = 'inline-disclaimer';
      warn.textContent = `Offline PDF search index unavailable (${currentResultsBundle.indexError || 'DB_ERROR'}). Run scripts/build_search_index.py to rebuild FTS5 search.`;
      body.appendChild(warn);
    }

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'results-empty';
      const p = document.createElement('p');
      p.textContent = activeResultsTab === 'all'
        ? 'No direct reference hits found for this query.'
        : `No ${activeResultsTab.toUpperCase()} hits in this result set. Switch to "All" to see other sources.`;
      empty.appendChild(p);
      body.appendChild(empty);
      return;
    }

    filtered.forEach((src) => {
      let card;
      if (src.kind === 'playbook' || src.kind === 'calculator') {
        card = document.createElement('button');
        card.type = 'button';
        card.className = `result-card is-${src.kind === 'playbook' ? 'playbook' : 'calc'}`;
        card.addEventListener('click', () => {
          if (src.kind === 'playbook') AEGIS.openPlaybooksModal?.(src.id);
          else document.getElementById('calculatorsDialog')?.showModal();
        });
      } else {
        card = document.createElement('a');
        card.className = `result-card ${src.kind === 'kiwix' ? 'is-kiwix' : ''}`;
        card.href = src.url;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
      }

      const top = document.createElement('div');
      top.className = 'result-card-top';
      const b = document.createElement('span');
      b.className = 'result-badge';
      b.textContent = src.typeLabel || 'SOURCE';
      const m = document.createElement('span');
      m.className = 'result-meta';
      m.textContent = src.meta || '';
      top.append(b, m);

      const title = document.createElement('div');
      title.className = 'result-title';
      title.textContent = src.title || '';

      card.append(top, title);

      if (src.snippetHtml) {
        const snip = document.createElement('div');
        snip.className = 'result-snippet';
        AEGIS.safeSetHTML(snip, src.snippetHtml);
        card.appendChild(snip);
      } else if (src.snippet) {
        const snip = document.createElement('div');
        snip.className = 'result-snippet';
        snip.textContent = src.snippet;
        card.appendChild(snip);
      }

      body.appendChild(card);
    });
  }

  function buildLiveSearchBundle(q, localHits, deepData) {
    const items = [];
    const seen = new Set();
    (localHits.playbooks || []).slice(0, 4).forEach((p) => {
      items.push({ kind: 'playbook', group: 'tools', id: p.id, title: p.title, meta: p.categoryLabel || 'Field Playbook', typeLabel: 'PLAYBOOK' });
    });
    (localHits.calculators || []).slice(0, 2).forEach((c) => {
      items.push({ kind: 'calculator', group: 'tools', id: c.id, title: c.title, meta: 'Interactive Tool', typeLabel: 'CALCULATOR' });
    });
    ((deepData && deepData.pdf_results) || []).forEach((hit) => {
      if (!hit.url || seen.has(hit.url)) return;
      seen.add(hit.url);
      items.push({ kind: 'pdf', group: 'pdf', url: hit.url, title: hit.title, meta: `Page ${hit.page_num}`, typeLabel: 'PDF MANUAL', snippetHtml: hit.snippet || '' });
    });
    ((deepData && deepData.kiwix_results) || []).forEach((hit) => {
      if (!hit.url || seen.has(hit.url)) return;
      seen.add(hit.url);
      items.push({ kind: 'kiwix', group: 'kiwix', url: hit.url, title: hit.title, meta: hit.source || 'Kiwix', typeLabel: 'KIWIX', snippet: hit.snippet || '' });
    });
    return {
      query: q,
      items,
      indexAvailable: deepData ? deepData.index_available !== false : true,
      indexError: deepData ? deepData.index_error : null,
      kiwixOnline: Boolean(deepData && deepData.kiwix_online)
    };
  }

  AEGIS.openLibraryModal = function (preset) {
    const targetCat = preset === 'encyclopedias' ? 'enc' : (preset || 'all');
    const filterEl = document.getElementById('libraryFilterInput');
    if (filterEl) filterEl.value = '';
    AEGIS.selectFilter(targetCat);
    document.getElementById('libraryDialog')?.showModal();
  };

  AEGIS.renderCatalog = function () {
    const container = document.getElementById('catalogStream');
    if (!container) return;
    const inputEl = document.getElementById('libraryFilterInput');
    const q = (inputEl ? inputEl.value : '').trim();
    container.innerHTML = '';

    const modules = AEGIS.MASTER_MODULES || [];
    let totalReady = 0;
    let readyManuals = 0;
    let readyEnc = 0;
    let readyTools = 0;
    modules.forEach((i) => {
      if (AEGIS.checkAssetReady(i)) {
        totalReady++;
        if (MANUAL_CATEGORIES.has(i.cat)) readyManuals++;
        else if (i.cat === 'enc') readyEnc++;
        else if (TOOL_CATEGORIES.has(i.cat)) readyTools++;
      }
    });

    const countEl = document.getElementById('lbl-ready-count');
    if (countEl) {
      countEl.textContent = `${totalReady} / ${modules.length} Ready`;
    }
    const mCountEl = document.getElementById('media-count-manuals');
    if (mCountEl) mCountEl.textContent = `${readyManuals} manuals ready →`;
    const tCountEl = document.getElementById('media-count-tools');
    if (tCountEl) tCountEl.textContent = `${readyTools} utilities & models →`;
    const eCountEl = document.getElementById('media-count-enc');
    if (eCountEl && readyEnc > 0) eCountEl.textContent = `${readyEnc} archive packs →`;

    const readyBtn = document.getElementById('btnToggleReady');
    if (readyBtn) {
      readyBtn.textContent = onlyReadyFilter ? `Showing Ready (${totalReady})` : `Ready Only (${totalReady})`;
      readyBtn.className = onlyReadyFilter ? 'chip-btn toggle-ready active' : 'chip-btn toggle-ready';
    }
    const favBtn = document.getElementById('btnToggleSaved');
    if (favBtn) {
      favBtn.textContent = `Saved (${bookmarks.size})`;
      favBtn.className = onlyBookmarkedFilter ? 'chip-btn active' : 'chip-btn';
    }

    const localHits = AEGIS.searchLocal(q);
    const categories = ['med', 'agri', 'energy', 'bush', 'mech', 'food', 'shelter', 'edu', 'enc', 'ai', 'tools'];
    let renderedCategoryCount = 0;

    function itemMatches(item) {
      if (onlyReadyFilter && !AEGIS.checkAssetReady(item)) return false;
      if (onlyBookmarkedFilter && !bookmarks.has(item.id)) return false;
      if (activeFilter === 'manuals' && String(item.format || '').toUpperCase() !== 'PDF') return false;
      if (!q) return true;
      return localHits.moduleIds ? localHits.moduleIds.has(item.id) : false;
    }

    categories.forEach((cat) => {
      if (activeFilter !== 'all') {
        if (activeFilter === 'manuals') {
          if (!MANUAL_CATEGORIES.has(cat)) return;
        } else if (activeFilter !== cat) {
          return;
        }
      }

      const items = modules.filter((item) => item.cat === cat && itemMatches(item));
      if (items.length === 0) return;
      renderedCategoryCount++;

      const groupDiv = document.createElement('section');
      groupDiv.className = 'module-group';

      const headerDiv = document.createElement('div');
      headerDiv.className = 'group-header';
      const h2 = document.createElement('h2');
      h2.textContent = AEGIS.CATEGORY_NAMES[cat] || cat;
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
        bStatus.textContent = isReady ? 'Ready' : 'Pending';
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
        ctaSpan.textContent = !isReady ? 'Download needed' : isExe ? 'Launch info →' : 'Open →';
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

    if (renderedCategoryCount === 0) {
      const zero = document.createElement('div');
      zero.className = 'calc-card';
      const p = document.createElement('p');
      p.textContent = q
        ? `No library items matched "${q}". Try asking in the main omnibox or clearing your filter.`
        : 'No library items match the selected filter.';
      zero.appendChild(p);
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
    const input = document.getElementById('libraryFilterInput');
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
          const resolved = getResolvedColorMode(AEGIS.storage.getTheme());
          global.mermaid.initialize({
            startOnLoad: false,
            theme: resolved === 'dark' ? 'dark' : 'default',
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
  AEGIS.openPlaybooksModal = async function (playbookId, categoryId) {
    const playbooks = AEGIS.PLAYBOOKS || [];
    if (categoryId) {
      activePlaybookCategory = categoryId;
    }
    if (playbookId) {
      activePlaybookId = playbookId;
      const target = playbooks.find((p) => p.id === playbookId);
      if (target && activePlaybookCategory !== 'all' && target.category !== activePlaybookCategory) {
        activePlaybookCategory = target.category || 'all';
      }
    }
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
    const catBar = document.getElementById('playbookCategoryBar');
    const nav = document.getElementById('playbookNav');
    const detail = document.getElementById('playbookDetail');
    const playbooks = AEGIS.PLAYBOOKS || [];
    const categories = AEGIS.PLAYBOOK_CATEGORIES || [{ id: 'all', label: 'All' }];
    if (!nav || !detail || playbooks.length === 0) return;

    if (catBar) {
      catBar.innerHTML = '';
      categories.forEach((cat) => {
        const count = cat.id === 'all'
          ? playbooks.length
          : playbooks.filter((p) => p.category === cat.id).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.role = 'tab';
        btn.className = `chip-btn ${activePlaybookCategory === cat.id ? 'active' : ''}`;
        btn.setAttribute('aria-selected', activePlaybookCategory === cat.id ? 'true' : 'false');
        btn.textContent = `${cat.label} (${count})`;
        btn.addEventListener('click', async () => {
          activePlaybookCategory = cat.id;
          const nextList = cat.id === 'all' ? playbooks : playbooks.filter((p) => p.category === cat.id);
          if (nextList.length > 0 && !nextList.some((p) => p.id === activePlaybookId)) {
            activePlaybookId = nextList[0].id;
          }
          renderPlaybooksUI();
          await renderActiveMermaid();
        });
        catBar.appendChild(btn);
      });
    }

    const filtered = activePlaybookCategory === 'all'
      ? playbooks
      : playbooks.filter((p) => p.category === activePlaybookCategory);
    const visibleList = filtered.length > 0 ? filtered : playbooks;
    if (!visibleList.some((p) => p.id === activePlaybookId)) {
      activePlaybookId = visibleList[0].id;
    }

    nav.innerHTML = '';
    visibleList.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `playbook-nav-btn ${p.id === activePlaybookId ? 'active' : ''}`;

      const metaRow = document.createElement('div');
      metaRow.className = 'playbook-nav-meta';
      const sev = document.createElement('span');
      sev.className = `playbook-sev-tag sev-${String(p.severity || 'GUIDE').toLowerCase()}`;
      sev.textContent = p.severity || 'GUIDE';
      const cat = document.createElement('span');
      cat.className = 'playbook-cat-tag';
      cat.textContent = p.categoryLabel || '';
      metaRow.append(sev, cat);

      const titleSpan = document.createElement('div');
      titleSpan.className = 'playbook-nav-title';
      titleSpan.textContent = p.title;

      btn.append(metaRow, titleSpan);
      btn.addEventListener('click', async () => {
        activePlaybookId = p.id;
        renderPlaybooksUI();
        await renderActiveMermaid();
      });
      nav.appendChild(btn);
    });

    const pb = visibleList.find((p) => p.id === activePlaybookId) || visibleList[0];
    detail.innerHTML = '';

    const headBar = document.createElement('div');
    headBar.style.cssText = 'display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.55rem;';
    const titleWrap = document.createElement('div');
    if (pb.categoryLabel) {
      const eyebrow = document.createElement('div');
      eyebrow.className = 'playbook-detail-eyebrow';
      eyebrow.textContent = `${pb.categoryLabel} • ${pb.severity || 'GUIDE'}`;
      titleWrap.appendChild(eyebrow);
    }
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
    const pipOverall = document.getElementById('pip-overall');
    const lblOverall = document.getElementById('lbl-overall');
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
          if (pipKiwix) pipKiwix.className = `status-pip ${kStatus === 'online' ? 'online' : 'standby'}`;
          if (lblKiwix) lblKiwix.textContent = kStatus === 'online' ? 'Online' : 'Standby';

          const aiStatus = data.ai?.status || 'standby';
          const aiPort = data.ai?.port || 8081;
          const models = data.ai?.models || [];
          if (pipAi) pipAi.className = `status-pip ${aiStatus === 'online' ? 'online' : 'standby'}`;
          if (lblAi) lblAi.textContent = aiStatus === 'online' ? `Ready (:${aiPort})` : aiStatus === 'loading' ? `Loading (:${aiPort})` : `Standby (:${aiPort})`;

          const ttsPrimary = data.tts?.primary || 'browser';
          if (pipVoice && lblVoice) {
            pipVoice.className = `status-pip ${ttsPrimary !== 'browser' ? 'online' : 'standby'}`;
            lblVoice.textContent = ttsPrimary === 'kokoro' ? 'Kokoro-82M' : ttsPrimary === 'piper' ? 'Piper CPU' : 'OS Speech';
          }

          if (pipOverall && lblOverall) {
            const anyOnline = aiStatus === 'online' || kStatus === 'online' || ttsPrimary !== 'browser';
            pipOverall.className = `status-pip ${anyOnline ? 'online' : 'standby'}`;
            lblOverall.textContent = aiStatus === 'online' ? 'All Systems Ready' : 'Offline Ready';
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

    if (pipKiwix) pipKiwix.className = 'status-pip standby';
    if (lblKiwix) lblKiwix.textContent = 'Standby';
    if (pipAi) pipAi.className = 'status-pip standby';
    if (lblAi) lblAi.textContent = 'Standby';
    if (pipVoice && lblVoice) {
      pipVoice.className = 'status-pip standby';
      lblVoice.textContent = 'OS Speech';
    }
    if (pipOverall && lblOverall) {
      pipOverall.className = 'status-pip standby';
      lblOverall.textContent = 'Local Mode';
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
    const themeSel = document.getElementById('settingsThemeSelect');

    if (urlInput) urlInput.value = cfg.baseUrl;
    if (themeSel) themeSel.value = AEGIS.storage.getTheme();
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
    const selectedVoice = voiceSel?.value || 'nurse_claire';
    const selectedEngine = engineSel?.value || 'auto';
    AEGIS.storage.setVoiceConfig({
      ...AEGIS.storage.getVoiceConfig(),
      voice: selectedVoice,
      speed: parseFloat(speedSel?.value) || 1.0,
      engine: selectedEngine
    });
    const statusEl = document.getElementById('aiSettingsStatus');
    const voiceLabel = voiceSel?.options?.[voiceSel.selectedIndex]?.textContent || selectedVoice;
    if (statusEl) {
      if (selectedEngine === 'piper') {
        statusEl.textContent = 'Note: Piper uses a single built-in voice. Switch Voice Engine to "Auto" or "Kokoro-82M" to use different voices.';
      } else {
        statusEl.textContent = `Selected voice: ${voiceLabel} — click Test Voice to preview.`;
      }
    }
  };

  AEGIS.testVoiceFromSettings = async function () {
    AEGIS.saveVoiceFromSettings();
    const vCfg = AEGIS.storage.getVoiceConfig();
    const voiceSel = document.getElementById('settingsVoiceSelect');
    const voiceLabel = voiceSel?.options?.[voiceSel.selectedIndex]?.textContent || vCfg.voice;
    const statusEl = document.getElementById('aiSettingsStatus');
    if (statusEl) statusEl.textContent = `Synthesizing "${voiceLabel}" sample...`;
    const res = await AEGIS.voiceGuide?.testVoice(vCfg.voice, vCfg.speed, vCfg.engine);
    const used = (res && res.engine) || 'browser';
    const err = res && res.error;
    if (statusEl) {
      if (used === 'piper') {
        statusEl.textContent = 'Played via PIPER (single voice only) — switch Voice Engine to "Auto" or "Kokoro-82M" to hear different voices!';
      } else if (used !== 'browser') {
        statusEl.textContent = `Played "${voiceLabel}" via ${used.toUpperCase()} (24 kHz offline neural voice).`;
      } else if (err) {
        statusEl.textContent = `Local TTS unavailable (${err}) — fell back to Browser OS Speech. Make sure aegis_server.py is running.`;
      } else {
        statusEl.textContent = 'Played test audio via Browser OS Speech.';
      }
    }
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
    applyColorScheme(AEGIS.storage.getTheme());
    applySafetyVisibility(AEGIS.storage.getHideSafetyNotices());

    global.addEventListener('storage', (e) => {
      if (e.key === 'aegis_color_scheme') {
        applyColorScheme(AEGIS.storage.getTheme());
      } else if (e.key === 'aegis_hide_safety_notices_v1') {
        applySafetyVisibility(AEGIS.storage.getHideSafetyNotices());
      }
    });

    const aiPromptEl = document.getElementById('aiPrompt');
    if (aiPromptEl) {
      aiPromptEl.addEventListener('input', () => {
        aiPromptEl.style.height = 'auto';
        aiPromptEl.style.height = `${Math.min(150, Math.max(40, aiPromptEl.scrollHeight))}px`;

        const q = aiPromptEl.value.trim();
        if (q.length < 2) return;
        const localHits = AEGIS.searchLocal(q);
        AEGIS.renderResultsPane(buildLiveSearchBundle(q, localHits, AEGIS.getLastDeepData(q)));
        AEGIS.scheduleDeepSearch(q, (deepData) => {
          if ((aiPromptEl.value || '').trim() === q && deepData) {
            AEGIS.renderResultsPane(buildLiveSearchBundle(q, localHits, deepData));
          }
        });
      });
    }

    const libFilter = document.getElementById('libraryFilterInput');
    if (libFilter) {
      libFilter.addEventListener('input', () => AEGIS.renderCatalog());
    }

    // Start collapsed on narrow screens for uncluttered mobile reading
    if (global.innerWidth <= 1080) {
      document.getElementById('appShell')?.classList.add('right-collapsed');
    }
    if (global.innerWidth <= 760) {
      document.getElementById('appShell')?.classList.add('left-collapsed');
    }

    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      const statusBtn = document.getElementById('btnStatusPill');
      const statusPop = document.getElementById('statusPopover');
      if (statusBtn && statusPop) {
        statusBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          statusPop.classList.toggle(':popover-open');
        });
        document.addEventListener('click', (e) => {
          if (!statusPop.contains(e.target) && e.target !== statusBtn) {
            statusPop.classList.remove(':popover-open');
          }
        });
      }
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

    const disclaimerDlg = document.getElementById('disclaimerDialog');
    const ackBtn = document.getElementById('btnAckDisclaimer');
    const showNoticeBtn = document.getElementById('btnShowSafetyBanner');
    ackBtn?.addEventListener('click', () => {
      const permChk = document.getElementById('chkHideSafetyPermanent');
      const hidePerm = permChk ? Boolean(permChk.checked) : true;
      AEGIS.storage.setDisclaimerAck(true);
      if (hidePerm) {
        AEGIS.setHideSafetyNotices(true);
      } else {
        AEGIS.setHideSafetyNotices(false);
      }
      disclaimerDlg?.close();
    });
    showNoticeBtn?.addEventListener('click', () => {
      const pop = document.getElementById('statusPopover');
      if (pop && typeof pop.hidePopover === 'function') {
        try { pop.hidePopover(); } catch (e) {}
      }
      const permChk = document.getElementById('chkHideSafetyPermanent');
      if (permChk) permChk.checked = AEGIS.storage.getHideSafetyNotices();
      disclaimerDlg?.showModal();
    });

    (async () => {
      let hideOnDrive = AEGIS.storage.getHideSafetyNotices();
      try {
        const res = await fetch('/api/prefs', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.prefs && typeof data.prefs.hideSafetyNotices === 'boolean') {
            hideOnDrive = data.prefs.hideSafetyNotices;
            AEGIS.storage.setHideSafetyNotices(hideOnDrive);
            if (hideOnDrive) AEGIS.storage.setDisclaimerAck(true);
            applySafetyVisibility(hideOnDrive);
          }
        }
      } catch (e) {}

      if (disclaimerDlg && !hideOnDrive && !AEGIS.storage.getDisclaimerAck()) {
        disclaimerDlg.showModal();
      }
    })();
  });
})(window);
