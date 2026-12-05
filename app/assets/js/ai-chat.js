(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  let chatHistory = [];
  let activeAbortController = null;

  function setStreamingUI(isStreaming) {
    const sendBtn = document.getElementById('btnSendChat');
    const stopBtn = document.getElementById('btnStopChat');
    if (sendBtn) sendBtn.disabled = isStreaming;
    if (stopBtn) stopBtn.hidden = !isStreaming;
  }

  function appendMessageBubble(role, content, citations) {
    const chatDisplay = document.getElementById('chatDisplay');
    if (!chatDisplay) return null;

    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${role}`;
    if (role === 'user') {
      bubble.textContent = content;
    } else {
      AEGIS.renderMarkdown(bubble, content);
      attachVoiceAction(bubble, content);
      if (citations && citations.length > 0) {
        attachCitations(bubble, citations);
      }
    }
    chatDisplay.appendChild(bubble);
    chatDisplay.scrollTop = chatDisplay.scrollHeight;
    return bubble;
  }

  function attachVoiceAction(bubble, rawContent) {
    if (!bubble || !rawContent || !AEGIS.voiceGuide) return;
    const row = document.createElement('div');
    row.className = 'rag-citations';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-mini';
    btn.textContent = '🔊 Read Aloud (Hands-Free)';
    btn.addEventListener('click', () => {
      AEGIS.voiceGuide.parseTextToSteps('AI Co-Pilot Guidance', rawContent);
    });
    row.appendChild(btn);
    bubble.appendChild(row);
  }

  function attachCitations(bubble, passages) {
    if (!bubble || !passages || passages.length === 0) return;
    const row = document.createElement('div');
    row.className = 'rag-citations';
    passages.forEach((p) => {
      const a = document.createElement('a');
      a.className = 'rag-pill';
      a.href = p.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `📖 ${p.title} (p. ${p.page_num})`;
      row.appendChild(a);
    });
    bubble.appendChild(row);
  }

  AEGIS.initChat = function () {
    const chatDisplay = document.getElementById('chatDisplay');
    if (!chatDisplay) return;
    chatHistory = AEGIS.storage.getChatHistory();
    if (chatHistory.length > 0) {
      chatDisplay.innerHTML = '';
      chatHistory.forEach((turn) => {
        appendMessageBubble(turn.role, turn.content, turn.citations);
      });
    }

    const clearBtn = document.getElementById('btnNewChat');
    if (clearBtn) {
      clearBtn.addEventListener('click', AEGIS.clearChat);
    }
    const stopBtn = document.getElementById('btnStopChat');
    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        if (activeAbortController) activeAbortController.abort();
      });
    }
  };

  AEGIS.clearChat = function () {
    if (activeAbortController) activeAbortController.abort();
    chatHistory = [];
    AEGIS.storage.clearChatHistory();
    const chatDisplay = document.getElementById('chatDisplay');
    if (chatDisplay) {
      chatDisplay.innerHTML = '';
      const welcome = document.createElement('div');
      welcome.className = 'chat-bubble assistant';
      AEGIS.safeSetHTML(
        welcome,
        '<strong>AEGIS Tactical AI Co-Pilot [Air-Gapped]</strong><br>Ready on local endpoint <code>127.0.0.1:8081</code>. Ask any survival, medical, agricultural, or engineering question.'
      );
      chatDisplay.appendChild(welcome);
    }
    AEGIS.announce('Started a new AI conversation.');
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

    const chatDisplay = document.getElementById('chatDisplay');
    const aiCfg = AEGIS.storage.getAiConfig();
    const baseUrl = (aiCfg.baseUrl || 'http://127.0.0.1:8081').replace(/\/v1\/?$/, '').replace(/\/+$/, '');
    const selectedModel = document.getElementById('aiModel')?.value || aiCfg.model || 'local-model';
    const useRag = Boolean(document.getElementById('chkRagGrounding')?.checked);

    appendMessageBubble('user', text);
    if (overrideText === undefined && promptEl) {
      promptEl.value = '';
    }

    const aiBubble = document.createElement('div');
    aiBubble.className = 'chat-bubble assistant';
    AEGIS.safeSetHTML(aiBubble, '<span class="triage-spinner"></span> <em>Searching local manuals &amp; reasoning...</em>', { allowClass: true });
    chatDisplay.appendChild(aiBubble);
    chatDisplay.scrollTop = chatDisplay.scrollHeight;

    let ragPassages = [];
    let ragIndexAvailable = true;
    let ragIndexError = null;
    let usedOrFallback = false;
    if (useRag && global.location.protocol.startsWith('http')) {
      try {
        const ragRes = await fetch(`/api/rag?q=${encodeURIComponent(text)}&k=3`, { cache: 'no-store' });
        if (ragRes.ok) {
          const ragData = await ragRes.json();
          ragPassages = ragData.passages || [];
          ragIndexAvailable = ragData.index_available !== false;
          ragIndexError = ragData.index_error || null;
          usedOrFallback = Boolean(ragData.used_or_fallback);
        }
      } catch (e) {
        // Proceed without RAG if server unreachable
      }
    }

    let systemPrompt =
      'You are AEGIS Tactical AI, an offline survival and engineering specialist running on an air-gapped drive. ' +
      'Answer directly from the provided manual excerpts when present. If the excerpts do not cover the question or you are unsure, say "I\'m not sure" rather than guessing. ' +
      'For life-threatening situations, state to contact emergency services first if reachable. Prefer concise, numbered steps and include critical safety warnings.';
    if (ragPassages.length > 0) {
      const ctx = ragPassages
        .map((p, i) => `[Source ${i + 1}: ${p.title}, p. ${p.page_num}]\n${p.excerpt}`)
        .join('\n\n');
      systemPrompt += `\n\nGrounded excerpts from the local survival library (cite source name & page number when relevant):\n${ctx}`;
      if (usedOrFallback) {
        systemPrompt += '\n\nNote: Excerpts were retrieved via a broad OR keyword fallback and may not directly match the exact scenario; advise the user to verify carefully.';
      }
    }

    // Keep rolling last 10 messages (5 turns) for multi-turn context
    const recentTurns = chatHistory.slice(-10).map((t) => ({ role: t.role, content: t.content }));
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
        throw new Error(`HTTP ${response.status}: Local AI server offline or busy.`);
      }

      aiBubble.innerHTML = '';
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
                AEGIS.renderMarkdown(aiBubble, accumulated);
                tokenCounter++;
                chatDisplay.scrollTop = chatDisplay.scrollHeight;
              }
            } catch (e) {
              // Ignore fragmented SSE packet
            }
          }
        }
      }

      if (accumulated.trim()) {
        attachVoiceAction(aiBubble, accumulated);
      }
      if (ragPassages.length > 0) {
        attachCitations(aiBubble, ragPassages);
      }

      const elapsedSec = Math.max(0.1, (performance.now() - startTime) / 1000);
      const tps = (tokenCounter / elapsedSec).toFixed(1);
      const speedEl = document.getElementById('aiSpeed');
      if (speedEl) speedEl.textContent = `${tps} t/s`;

      if (accumulated.trim()) {
        chatHistory.push({ role: 'user', content: text });
        chatHistory.push({ role: 'assistant', content: accumulated, citations: ragPassages });
        AEGIS.storage.setChatHistory(chatHistory);
      }
    } catch (err) {
      if (err.name === 'AbortError' && !timedOut) {
        if (accumulated.trim()) {
          AEGIS.renderMarkdown(aiBubble, accumulated + '\n\n*[Generation stopped]*');
          chatHistory.push({ role: 'user', content: text });
          chatHistory.push({ role: 'assistant', content: accumulated, citations: ragPassages });
          AEGIS.storage.setChatHistory(chatHistory);
        } else {
          aiBubble.textContent = 'Generation stopped.';
        }
      } else {
        const reason = timedOut ? 'Timed out after 90s waiting for AI response.' : `Could not reach ${baseUrl}.`;
        renderOfflineFallbackBubble(aiBubble, text, reason, ragPassages, ragIndexAvailable, ragIndexError);
      }
    } finally {
      if (idleTimer) clearTimeout(idleTimer);
      activeAbortController = null;
      setStreamingUI(false);
    }
  };

  function renderOfflineFallbackBubble(bubble, queryText, reason, ragPassages, indexAvailable, indexError) {
    bubble.innerHTML = '';
    const hdr = document.createElement('div');
    const title = document.createElement('strong');
    title.style.color = 'var(--accent-amber)';
    title.textContent = 'Local AI Unavailable — Offline Manual & Playbook Fallback:';
    const sub = document.createElement('p');
    sub.className = 'modal-sub';
    sub.style.margin = '0.3rem 0 0.5rem 0';
    sub.textContent = `${reason} Start your local LLM via START_WINDOWS.bat / Settings, or review grounded sources below:`;
    hdr.append(title, sub);
    bubble.appendChild(hdr);

    if (indexAvailable === false) {
      const idxWarn = document.createElement('div');
      idxWarn.className = 'playbook-warning';
      idxWarn.style.marginBottom = '0.55rem';
      idxWarn.textContent = `Library index unavailable (${indexError || 'DB_ERROR'}). Run python scripts/build_search_index.py --root D:\\ to enable PDF passage grounding.`;
      bubble.appendChild(idxWarn);
    }

    const localHits = AEGIS.searchLocal ? AEGIS.searchLocal(queryText) : { playbooks: [] };
    if (localHits.playbooks && localHits.playbooks.length > 0) {
      const pbRow = document.createElement('div');
      pbRow.className = 'rag-citations';
      localHits.playbooks.slice(0, 3).forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'launcher-btn danger';
        b.textContent = `🚨 Playbook: ${p.title}`;
        b.addEventListener('click', () => AEGIS.openPlaybooksModal(p.id));
        pbRow.appendChild(b);
      });
      bubble.appendChild(pbRow);
    }

    if (ragPassages && ragPassages.length > 0) {
      const list = document.createElement('div');
      list.style.cssText = 'display:flex; flex-direction:column; gap:0.45rem; margin-top:0.5rem;';
      ragPassages.forEach((p) => {
        const card = document.createElement('div');
        card.className = 'hit-item';
        const head = document.createElement('div');
        head.className = 'hit-item-head';
        const link = document.createElement('a');
        link.href = p.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.color = 'var(--accent-green)';
        link.textContent = `📖 ${p.title} (p. ${p.page_num})`;
        head.appendChild(link);
        const ex = document.createElement('div');
        ex.className = 'hit-snippet';
        ex.textContent = p.excerpt || '';
        card.append(head, ex);
        list.appendChild(card);
      });
      bubble.appendChild(list);
    }
  }
})(window);
