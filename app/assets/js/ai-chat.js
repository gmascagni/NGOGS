(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  let threads = [];
  let activeThreadId = null;
  let activeAbortController = null;

  function setStreamingUI(isStreaming) {
    const sendBtn = document.getElementById('btnSendChat');
    const stopBtn = document.getElementById('btnStopChat');
    if (sendBtn) sendBtn.disabled = isStreaming;
    if (stopBtn) stopBtn.hidden = !isStreaming;
  }

  function getActiveThread() {
    if (!activeThreadId) return null;
    return threads.find((t) => t.id === activeThreadId) || null;
  }

  function saveThreads() {
    AEGIS.storage.setThreads(threads);
    AEGIS.storage.setActiveThreadId(activeThreadId);
  }

  function formatThreadTitle(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > 44 ? `${clean.slice(0, 44)}…` : (clean || 'New conversation');
  }

  function buildSourcesBundle(queryText, ragPassages, searchData, indexAvailable, indexError) {
    const items = [];
    const seenUrls = new Set();

    const localHits = AEGIS.searchLocal ? AEGIS.searchLocal(queryText) : { playbooks: [], calculators: [] };
    (localHits.playbooks || []).slice(0, 3).forEach((pb) => {
      items.push({
        kind: 'playbook',
        group: 'tools',
        id: pb.id,
        title: pb.title,
        meta: 'Emergency Checklist',
        typeLabel: 'PLAYBOOK'
      });
    });

    (localHits.calculators || []).slice(0, 2).forEach((c) => {
      items.push({
        kind: 'calculator',
        group: 'tools',
        id: c.id,
        title: c.title,
        meta: 'Interactive Calculator',
        typeLabel: 'CALCULATOR'
      });
    });

    (ragPassages || []).forEach((p) => {
      if (!p.url || seenUrls.has(p.url)) return;
      seenUrls.add(p.url);
      items.push({
        kind: 'pdf',
        group: 'pdf',
        url: p.url,
        title: p.title,
        meta: `Page ${p.page_num}`,
        typeLabel: 'PDF MANUAL',
        snippet: p.excerpt || ''
      });
    });

    ((searchData && searchData.pdf_results) || []).forEach((hit) => {
      if (!hit.url || seenUrls.has(hit.url)) return;
      seenUrls.add(hit.url);
      items.push({
        kind: 'pdf',
        group: 'pdf',
        url: hit.url,
        title: hit.title,
        meta: `Page ${hit.page_num}`,
        typeLabel: 'PDF MANUAL',
        snippetHtml: hit.snippet || ''
      });
    });

    ((searchData && searchData.kiwix_results) || []).slice(0, 6).forEach((hit) => {
      if (!hit.url || seenUrls.has(hit.url)) return;
      seenUrls.add(hit.url);
      items.push({
        kind: 'kiwix',
        group: 'kiwix',
        url: hit.url,
        title: hit.title,
        meta: hit.source || 'Kiwix Encyclopedia',
        typeLabel: 'KIWIX',
        snippet: hit.snippet || ''
      });
    });

    return {
      query: queryText,
      items,
      indexAvailable: indexAvailable !== false,
      indexError: indexError || null,
      kiwixOnline: Boolean(searchData && searchData.kiwix_online)
    };
  }

  function renderThreadList() {
    const listEl = document.getElementById('threadList');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (threads.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'thread-empty';
      empty.textContent = 'No conversations yet.';
      listEl.appendChild(empty);
      return;
    }

    threads.forEach((t) => {
      const row = document.createElement('div');
      row.className = `thread-item ${t.id === activeThreadId ? 'active' : ''}`;
      row.setAttribute('role', 'listitem');

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'thread-open-btn';
      openBtn.textContent = t.title || 'Untitled';
      openBtn.title = t.title || 'Untitled';
      openBtn.addEventListener('click', () => AEGIS.selectThread(t.id));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'thread-del-btn';
      delBtn.setAttribute('aria-label', `Delete conversation ${t.title || ''}`);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        AEGIS.deleteThread(t.id);
      });

      row.append(openBtn, delBtn);
      listEl.appendChild(row);
    });
  }

  function attachMessageActions(actionsEl, rawContent, sourcesBundle) {
    if (!actionsEl) return;
    actionsEl.innerHTML = '';

    if (rawContent && AEGIS.voiceGuide) {
      const voiceBtn = document.createElement('button');
      voiceBtn.type = 'button';
      voiceBtn.className = 'msg-action-btn';
      voiceBtn.textContent = 'Read aloud';
      voiceBtn.addEventListener('click', () => {
        AEGIS.voiceGuide.parseTextToSteps('AI Answer Guide', rawContent);
      });
      actionsEl.appendChild(voiceBtn);
    }

    if (rawContent) {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'msg-action-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(rawContent);
          copyBtn.textContent = 'Copied';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
        } catch (e) {}
      });
      actionsEl.appendChild(copyBtn);
    }

    const srcCount = sourcesBundle && sourcesBundle.items ? sourcesBundle.items.length : 0;
    if (srcCount > 0) {
      const srcBtn = document.createElement('button');
      srcBtn.type = 'button';
      srcBtn.className = 'msg-action-btn is-sources';
      srcBtn.textContent = `${srcCount} sources →`;
      srcBtn.addEventListener('click', () => {
        AEGIS.renderResultsPane?.(sourcesBundle);
        AEGIS.openRightPane?.();
      });
      actionsEl.appendChild(srcBtn);
    }
  }

  function appendUserMessage(text) {
    const chatDisplay = document.getElementById('chatDisplay');
    if (!chatDisplay) return;
    const row = document.createElement('div');
    row.className = 'msg-row msg-user';
    const bubble = document.createElement('div');
    bubble.className = 'user-bubble';
    bubble.textContent = text;
    row.appendChild(bubble);
    chatDisplay.appendChild(row);
  }

  function appendAssistantSlot() {
    const chatDisplay = document.getElementById('chatDisplay');
    const row = document.createElement('div');
    row.className = 'msg-row msg-assistant';
    const prose = document.createElement('div');
    prose.className = 'answer-prose';
    const actions = document.createElement('div');
    actions.className = 'answer-actions';
    row.append(prose, actions);
    chatDisplay.appendChild(row);
    return { row, prose, actions };
  }

  function scrollChatToBottom() {
    const scroller = document.getElementById('chatScroll');
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }

  function setEmptyStateVisible(isEmpty) {
    const emptyEl = document.getElementById('chatEmptyState');
    const msgEl = document.getElementById('chatDisplay');
    if (emptyEl) emptyEl.hidden = !isEmpty;
    if (msgEl) msgEl.hidden = isEmpty;
  }

  function normalizeBundleFromMessage(msg, fallbackQuery) {
    if (msg.sourcesBundle && Array.isArray(msg.sourcesBundle.items)) {
      return msg.sourcesBundle;
    }
    if (Array.isArray(msg.sources) && msg.sources.length > 0) {
      return {
        query: fallbackQuery || '',
        items: msg.sources.map((s) => ({
          ...s,
          group: s.kind === 'pdf' ? 'pdf' : s.kind === 'kiwix' ? 'kiwix' : 'tools'
        })),
        indexAvailable: true,
        indexError: null,
        kiwixOnline: true
      };
    }
    if (Array.isArray(msg.citations) && msg.citations.length > 0) {
      return {
        query: fallbackQuery || '',
        items: msg.citations.map((c) => ({
          kind: 'pdf',
          group: 'pdf',
          url: c.url,
          title: c.title,
          meta: `Page ${c.page_num}`,
          typeLabel: 'PDF MANUAL',
          snippet: c.excerpt || ''
        })),
        indexAvailable: true,
        indexError: null,
        kiwixOnline: false
      };
    }
    return null;
  }

  AEGIS.selectThread = function (id) {
    if (activeAbortController) activeAbortController.abort();
    const thread = threads.find((t) => t.id === id);
    if (!thread) return;
    activeThreadId = thread.id;
    AEGIS.storage.setActiveThreadId(activeThreadId);

    const titleEl = document.getElementById('activeThreadTitle');
    if (titleEl) titleEl.textContent = thread.title || 'Conversation';

    const chatDisplay = document.getElementById('chatDisplay');
    if (chatDisplay) chatDisplay.innerHTML = '';

    const msgs = thread.messages || [];
    let lastBundle = null;
    let lastUserQ = '';

    msgs.forEach((m) => {
      if (m.role === 'user') {
        lastUserQ = m.content || '';
        appendUserMessage(lastUserQ);
      } else if (m.role === 'assistant') {
        const { prose, actions } = appendAssistantSlot();
        AEGIS.renderMarkdown(prose, m.content || '');
        const bundle = normalizeBundleFromMessage(m, lastUserQ);
        if (bundle) lastBundle = bundle;
        attachMessageActions(actions, m.content || '', bundle);
      }
    });

    setEmptyStateVisible(msgs.length === 0);
    renderThreadList();
    if (lastBundle) {
      AEGIS.renderResultsPane?.(lastBundle);
    } else {
      AEGIS.clearResultsPane?.();
    }
    scrollChatToBottom();
  };

  AEGIS.deleteThread = function (id) {
    threads = threads.filter((t) => t.id !== id);
    if (activeThreadId === id) {
      activeThreadId = null;
      saveThreads();
      AEGIS.clearChat();
    } else {
      saveThreads();
      renderThreadList();
    }
    AEGIS.announce('Deleted conversation.');
  };

  AEGIS.initChat = function () {
    threads = AEGIS.storage.getThreads();
    activeThreadId = AEGIS.storage.getActiveThreadId();
    if (activeThreadId && !threads.some((t) => t.id === activeThreadId)) {
      activeThreadId = null;
    }

    renderThreadList();
    if (activeThreadId) {
      AEGIS.selectThread(activeThreadId);
    } else {
      setEmptyStateVisible(true);
      AEGIS.clearResultsPane?.();
    }

    document.getElementById('btnStopChat')?.addEventListener('click', () => {
      if (activeAbortController) activeAbortController.abort();
    });
  };

  AEGIS.clearChat = function () {
    if (activeAbortController) activeAbortController.abort();
    activeThreadId = null;
    AEGIS.storage.setActiveThreadId(null);

    const chatDisplay = document.getElementById('chatDisplay');
    if (chatDisplay) chatDisplay.innerHTML = '';
    const titleEl = document.getElementById('activeThreadTitle');
    if (titleEl) titleEl.textContent = 'New conversation';

    const promptEl = document.getElementById('aiPrompt');
    if (promptEl) {
      promptEl.value = '';
      promptEl.style.height = 'auto';
      promptEl.focus();
    }

    setEmptyStateVisible(true);
    renderThreadList();
    AEGIS.clearResultsPane?.();
    AEGIS.announce('Started a new conversation.');
  };

  AEGIS.handleChatKey = function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      AEGIS.submitAIPrompt();
    }
  };

  AEGIS.submitAIPrompt = async function (overrideText) {
    const promptEl = document.getElementById('aiPrompt');
    const text = (overrideText !== undefined ? overrideText : (promptEl ? promptEl.value : '')).trim();
    if (!text) return;

    let thread = getActiveThread();
    if (!thread) {
      thread = {
        id: `thread-${Date.now()}`,
        title: formatThreadTitle(text),
        updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        messages: []
      };
      threads.unshift(thread);
      activeThreadId = thread.id;
      saveThreads();
      renderThreadList();
      const titleEl = document.getElementById('activeThreadTitle');
      if (titleEl) titleEl.textContent = thread.title;
    }

    setEmptyStateVisible(false);
    const aiCfg = AEGIS.storage.getAiConfig();
    const baseUrl = (aiCfg.baseUrl || 'http://127.0.0.1:8081').replace(/\/v1\/?$/, '').replace(/\/+$/, '');
    const selectedModel = document.getElementById('aiModel')?.value || aiCfg.model || 'local-model';
    const useRag = Boolean(document.getElementById('chkRagGrounding')?.checked);

    if (overrideText === undefined && promptEl) {
      promptEl.value = '';
      promptEl.style.height = 'auto';
    }

    appendUserMessage(text);
    const { prose, actions } = appendAssistantSlot();
    AEGIS.safeSetHTML(prose, '<span class="triage-spinner"></span> <em>Searching offline sources and thinking…</em>', { allowClass: true });
    scrollChatToBottom();

    // 1. Gather Playbooks, Calculators, PDF page hits, Kiwix hits, and RAG passages -> populate Right Pane immediately
    let ragPassages = [];
    let searchData = null;
    let ragIndexAvailable = true;
    let ragIndexError = null;
    let usedOrFallback = false;

    const initialBundle = buildSourcesBundle(text, [], null, true, null);
    if (initialBundle.items.length > 0) {
      AEGIS.renderResultsPane?.(initialBundle);
    }

    if (global.location.protocol.startsWith('http')) {
      const searchPromise = fetch(`/api/search?q=${encodeURIComponent(text)}&limit=8`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      const ragPromise = useRag
        ? fetch(`/api/rag?q=${encodeURIComponent(text)}&k=4`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        : Promise.resolve(null);

      const [sRes, rRes] = await Promise.all([searchPromise, ragPromise]);
      searchData = sRes;
      if (rRes) {
        ragPassages = rRes.passages || [];
        ragIndexAvailable = rRes.index_available !== false;
        ragIndexError = rRes.index_error || null;
        usedOrFallback = Boolean(rRes.used_or_fallback);
      } else if (sRes) {
        ragIndexAvailable = sRes.index_available !== false;
        ragIndexError = sRes.index_error || null;
      }
    }

    const sourcesBundle = buildSourcesBundle(text, ragPassages, searchData, ragIndexAvailable, ragIndexError);
    AEGIS.renderResultsPane?.(sourcesBundle);

    // 2. Stream grounded AI response in Center Pane
    let systemPrompt =
      'You are AEGIS, an offline survival, medical, and engineering assistant running on an air-gapped drive. ' +
      'Answer directly from the provided manual excerpts when present. If the excerpts do not cover the question or you are unsure, say "I\'m not sure" rather than guessing. ' +
      'For life-threatening emergencies, state to contact emergency services first if reachable. Prefer clear, concise numbered steps and highlight critical safety warnings.';

    if (ragPassages.length > 0) {
      const ctx = ragPassages
        .map((p, i) => `[Source ${i + 1}: ${p.title}, p. ${p.page_num}]\n${p.excerpt}`)
        .join('\n\n');
      systemPrompt += `\n\nGrounded excerpts from the local survival library (cite source name and page number when relevant):\n${ctx}`;
      if (usedOrFallback) {
        systemPrompt += '\n\nNote: Excerpts came from a broad keyword match; advise the user to verify exact steps in the linked manual.';
      }
    }

    const recentTurns = (thread.messages || []).slice(-10).map((t) => ({ role: t.role, content: t.content }));
    const messages = [{ role: 'system', content: systemPrompt }, ...recentTurns, { role: 'user', content: text }];

    activeAbortController = new AbortController();
    let timedOut = false;
    let idleTimer = null;
    const resetIdleTimeout = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        timedOut = true;
        if (activeAbortController) activeAbortController.abort();
      }, 90000);
    };
    resetIdleTimeout();

    setStreamingUI(true);
    const startTime = performance.now();
    let tokenCounter = 0;
    let accumulated = '';

    try {
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          messages,
          stream: true,
          temperature: 0.3
        }),
        signal: activeAbortController.signal
      });

      if (!response.ok) {
        throw new Error(`Local AI returned HTTP ${response.status}`);
      }

      prose.innerHTML = '';
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let sseBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetIdleTimeout();

        sseBuffer += decoder.decode(value, { stream: true });
        const lines = sseBuffer.split('\n');
        sseBuffer = lines.pop() || '';

        for (const line of lines) {
          const clean = line.trim();
          if (clean.startsWith('data: ')) {
            const dataStr = clean.slice(6);
            if (dataStr === '[DONE]') break;
            try {
              const parsed = JSON.parse(dataStr);
              const delta = parsed.choices?.[0]?.delta?.content || '';
              if (delta) {
                accumulated += delta;
                AEGIS.renderMarkdown(prose, accumulated);
                tokenCounter++;
                scrollChatToBottom();
              }
            } catch (e) {}
          }
        }
      }

      const elapsedSec = Math.max(0.1, (performance.now() - startTime) / 1000);
      const tps = (tokenCounter / elapsedSec).toFixed(1);
      const speedEl = document.getElementById('aiSpeed');
      if (speedEl) speedEl.textContent = `${tps} t/s`;

      if (accumulated.trim()) {
        attachMessageActions(actions, accumulated, sourcesBundle);
        thread.messages.push({ role: 'user', content: text });
        thread.messages.push({ role: 'assistant', content: accumulated, sourcesBundle });
        thread.messages = thread.messages.slice(-24);
        thread.updatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
        threads = [thread, ...threads.filter((t) => t.id !== thread.id)];
        saveThreads();
        renderThreadList();
      }
    } catch (err) {
      if (err.name === 'AbortError' && !timedOut) {
        if (accumulated.trim()) {
          AEGIS.renderMarkdown(prose, accumulated + '\n\n*[Generation stopped]*');
          attachMessageActions(actions, accumulated, sourcesBundle);
          thread.messages.push({ role: 'user', content: text });
          thread.messages.push({ role: 'assistant', content: accumulated, sourcesBundle });
          saveThreads();
        } else {
          prose.textContent = 'Generation stopped.';
        }
      } else {
        const reason = timedOut ? 'Timed out after 90s waiting for local AI.' : `Local AI (${baseUrl}) is currently on standby.`;
        const fallbackText = sourcesBundle.items.length > 0
          ? `${reason} Your ${sourcesBundle.items.length} matching offline references are loaded in the **Reference Sources** panel on the right.`
          : `${reason} Start your local AI engine via START_WINDOWS.bat or browse manuals from the left sidebar.`;
        AEGIS.renderMarkdown(prose, fallbackText);
        const excerptSpeech = ragPassages.map((p) => `${p.title}, page ${p.page_num}: ${p.excerpt}`).join('\n\n');
        attachMessageActions(actions, excerptSpeech || '', sourcesBundle);
        thread.messages.push({ role: 'user', content: text });
        thread.messages.push({ role: 'assistant', content: fallbackText, sourcesBundle });
        saveThreads();
      }
    } finally {
      if (idleTimer) clearTimeout(idleTimer);
      activeAbortController = null;
      setStreamingUI(false);
      scrollChatToBottom();
    }
  };
})(window);
