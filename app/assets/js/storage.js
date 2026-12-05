(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});
  const KEYS = {
    theme: 'aegis_color_scheme',
    chatHistory: 'aegis_chat_history',
    threads: 'aegis_threads_v1',
    activeThreadId: 'aegis_active_thread_id',
    bookmarks: 'aegis_bookmarks',
    checklist: 'aegis_checklist_state',
    fieldNotes: 'aegis_field_notes',
    offlineCases: 'aegis_offline_cases',
    aiConfig: 'aegis_ai_config',
    voiceConfig: 'aegis_voice_config',
    disclaimerAck: 'aegis_disclaimer_ack_v1',
    hideSafetyNotices: 'aegis_hide_safety_notices_v1',
    disableForagingAi: 'aegis_disable_foraging_ai'
  };

  function readJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  AEGIS.storage = {
    getTheme() {
      try {
        const val = global.localStorage.getItem(KEYS.theme);
        return val === 'light' || val === 'dark' ? val : 'system';
      } catch (e) {
        return 'system';
      }
    },
    setTheme(theme) {
      try {
        if (theme === 'light' || theme === 'dark') {
          global.localStorage.setItem(KEYS.theme, theme);
        } else {
          global.localStorage.removeItem(KEYS.theme);
        }
      } catch (e) {}
    },
    getChatHistory() {
      return readJSON(KEYS.chatHistory, []);
    },
    setChatHistory(turns) {
      return writeJSON(KEYS.chatHistory, turns.slice(-20));
    },
    clearChatHistory() {
      try {
        global.localStorage.removeItem(KEYS.chatHistory);
      } catch (e) {}
    },
    getThreads() {
      const existing = readJSON(KEYS.threads, null);
      if (Array.isArray(existing)) return existing;
      const legacy = readJSON(KEYS.chatHistory, []);
      if (Array.isArray(legacy) && legacy.length > 0) {
        const firstUser = legacy.find((t) => t && t.role === 'user');
        const title = firstUser && firstUser.content
          ? String(firstUser.content).trim().slice(0, 48)
          : 'Previous Conversation';
        const migrated = [{
          id: `thread-${Date.now()}`,
          title,
          updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          messages: legacy.slice(-20)
        }];
        writeJSON(KEYS.threads, migrated);
        return migrated;
      }
      return [];
    },
    setThreads(threads) {
      return writeJSON(KEYS.threads, (threads || []).slice(0, 30));
    },
    getActiveThreadId() {
      try {
        return global.localStorage.getItem(KEYS.activeThreadId) || null;
      } catch (e) {
        return null;
      }
    },
    setActiveThreadId(id) {
      try {
        if (id) global.localStorage.setItem(KEYS.activeThreadId, String(id));
        else global.localStorage.removeItem(KEYS.activeThreadId);
      } catch (e) {}
    },
    getBookmarks() {
      return new Set(readJSON(KEYS.bookmarks, []));
    },
    setBookmarks(setObj) {
      return writeJSON(KEYS.bookmarks, Array.from(setObj));
    },
    getChecklistState() {
      return readJSON(KEYS.checklist, {});
    },
    setChecklistState(state) {
      return writeJSON(KEYS.checklist, state);
    },
    getFieldNotes() {
      try {
        return global.localStorage.getItem(KEYS.fieldNotes) || '';
      } catch (e) {
        return '';
      }
    },
    setFieldNotes(text) {
      try {
        global.localStorage.setItem(KEYS.fieldNotes, String(text || ''));
        return true;
      } catch (e) {
        return false;
      }
    },
    getOfflineCases() {
      return readJSON(KEYS.offlineCases, []);
    },
    addOfflineCase(entry) {
      const list = readJSON(KEYS.offlineCases, []);
      list.unshift(entry);
      return writeJSON(KEYS.offlineCases, list.slice(0, 50));
    },
    updateOfflineCase(id, patch) {
      const list = readJSON(KEYS.offlineCases, []);
      const idx = list.findIndex((c) => c && c.id === id);
      if (idx === -1) return null;
      const cur = list[idx];
      const allowedUrgencies = new Set(['normal', 'routine', 'urgent', 'emergency']);
      const next = {
        ...cur,
        category: patch.category !== undefined ? String(patch.category || 'general').slice(0, 32) : cur.category,
        urgency: patch.urgency !== undefined && allowedUrgencies.has(String(patch.urgency).toLowerCase())
          ? String(patch.urgency).toLowerCase()
          : cur.urgency,
        symptoms: Array.isArray(patch.symptoms)
          ? patch.symptoms.map((s) => String(s).trim().slice(0, 64)).filter(Boolean).slice(0, 20)
          : cur.symptoms,
        notes: patch.notes !== undefined ? String(patch.notes || '').slice(0, 2000) : cur.notes,
        updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' ')
      };
      list[idx] = next;
      writeJSON(KEYS.offlineCases, list);
      return next;
    },
    deleteOfflineCase(id) {
      const list = readJSON(KEYS.offlineCases, []);
      const filtered = list.filter((c) => c && c.id !== id);
      if (filtered.length === list.length) return false;
      writeJSON(KEYS.offlineCases, filtered);
      return true;
    },
    getAiConfig() {
      const cfg = readJSON(KEYS.aiConfig, null);
      return {
        preset: (cfg && cfg.preset) || 'aegis',
        baseUrl: (cfg && cfg.baseUrl) || 'http://127.0.0.1:8081',
        model: (cfg && cfg.model) || ''
      };
    },
    setAiConfig(cfg) {
      return writeJSON(KEYS.aiConfig, cfg);
    },
    getVoiceConfig() {
      const cfg = readJSON(KEYS.voiceConfig, null);
      return {
        voice: (cfg && cfg.voice) || 'nurse_claire',
        speed: (cfg && Number(cfg.speed)) || 1.0,
        engine: (cfg && cfg.engine) || 'auto',
        autoAdvanceSec: cfg && cfg.autoAdvanceSec !== undefined ? Number(cfg.autoAdvanceSec) : 3
      };
    },
    setVoiceConfig(cfg) {
      return writeJSON(KEYS.voiceConfig, cfg);
    },
    getDisclaimerAck() {
      try {
        return global.localStorage.getItem(KEYS.disclaimerAck) === '1';
      } catch (e) {
        return false;
      }
    },
    setDisclaimerAck(ack) {
      try {
        global.localStorage.setItem(KEYS.disclaimerAck, ack ? '1' : '0');
      } catch (e) {}
    },
    getHideSafetyNotices() {
      try {
        return global.localStorage.getItem(KEYS.hideSafetyNotices) === '1';
      } catch (e) {
        return false;
      }
    },
    setHideSafetyNotices(hidden) {
      try {
        global.localStorage.setItem(KEYS.hideSafetyNotices, hidden ? '1' : '0');
      } catch (e) {}
    },
    getDisableForagingAi() {
      try {
        const val = global.localStorage.getItem(KEYS.disableForagingAi);
        return val === null ? false : val === '1';
      } catch (e) {
        return false;
      }
    },
    setDisableForagingAi(disabled) {
      try {
        global.localStorage.setItem(KEYS.disableForagingAi, disabled ? '1' : '0');
      } catch (e) {}
    }
  };
})(window);
