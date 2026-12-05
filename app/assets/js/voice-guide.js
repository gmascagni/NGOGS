(function (global) {
  'use strict';

  const AEGIS = (global.AEGIS = global.AEGIS || {});

  const VOICES = [
    { id: 'nurse_claire', label: 'Claire — Young Nurse (Warm & Calm)' },
    { id: 'nurse_nicole', label: 'Nicole — Gentle Nurse (Soft & Soothing)' },
    { id: 'af_heart', label: 'Heart (Natural Young Female)' },
    { id: 'af_bella', label: 'Bella (Clear Young Female)' },
    { id: 'af_sky', label: 'Sky (Youthful Friendly Female)' },
    { id: 'af_sarah', label: 'Sarah (Steady Clinical Female)' },
    { id: 'nurse_emma', label: 'Emma — Young Nurse (British Calm)' },
    { id: 'am_michael', label: 'Michael (Calm Male)' },
    { id: 'bm_george', label: 'George (British Male)' }
  ];

  let state = {
    title: 'Procedure Voice Guide',
    steps: [],
    index: 0,
    playing: false,
    paused: false,
    wakeLock: null,
    audioEl: null,
    audioUrl: null,
    autoTimer: null,
    cache: new Map(),
    inflight: new Map()
  };

  function getConfig() {
    return AEGIS.storage ? AEGIS.storage.getVoiceConfig() : {
      voice: 'nurse_claire',
      speed: 1.0,
      engine: 'auto',
      autoAdvanceSec: 3
    };
  }

  function saveConfig(patch) {
    if (!AEGIS.storage) return;
    const next = { ...getConfig(), ...patch };
    AEGIS.storage.setVoiceConfig(next);
  }

  function playAlertTone() {
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const now = ctx.currentTime;
      [660, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.08, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.14);
      });
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, 500);
    } catch (e) {}
  }

  async function acquireWakeLock() {
    if (!('wakeLock' in navigator) || state.wakeLock) return;
    try {
      state.wakeLock = await navigator.wakeLock.request('screen');
      state.wakeLock.addEventListener('release', () => {
        state.wakeLock = null;
      });
    } catch (e) {}
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      try { state.wakeLock.release(); } catch (e) {}
      state.wakeLock = null;
    }
  }

  function clearTimersAndAudio() {
    if (state.autoTimer) {
      clearTimeout(state.autoTimer);
      state.autoTimer = null;
    }
    if (state.audioEl) {
      try {
        state.audioEl.pause();
        state.audioEl.onended = null;
        state.audioEl.onerror = null;
      } catch (e) {}
      state.audioEl = null;
    }
    if (state.audioUrl) {
      try { URL.revokeObjectURL(state.audioUrl); } catch (e) {}
      state.audioUrl = null;
    }
    if (global.speechSynthesis) {
      try { global.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  async function fetchWavBlob(text, cfg) {
    const cacheKey = `${cfg.engine}|${cfg.voice}|${cfg.speed}|${text}`;
    if (state.cache.has(cacheKey)) {
      return state.cache.get(cacheKey);
    }
    if (state.inflight.has(cacheKey)) {
      return state.inflight.get(cacheKey);
    }

    const reqPromise = (async () => {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: cfg.voice,
          speed: Number(cfg.speed) || 1.0,
          engine: cfg.engine
        })
      });
      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }
      const usedEngine = res.headers.get('X-AEGIS-TTS-Engine') || cfg.engine;
      const blob = await res.blob();
      const result = { blob, usedEngine };
      state.cache.set(cacheKey, result);
      return result;
    })();

    state.inflight.set(cacheKey, reqPromise);
    try {
      return await reqPromise;
    } finally {
      state.inflight.delete(cacheKey);
    }
  }

  function prefetchNext() {
    const nextIdx = state.index + 1;
    if (nextIdx >= state.steps.length) return;
    const cfg = getConfig();
    if (cfg.engine === 'browser' || !global.location.protocol.startsWith('http')) return;
    fetchWavBlob(state.steps[nextIdx].text, cfg).catch(() => {});
  }

  function scheduleAutoAdvance() {
    const cfg = getConfig();
    const sec = Number(cfg.autoAdvanceSec) || 0;
    if (sec <= 0 || state.index >= state.steps.length - 1) {
      state.playing = false;
      updatePlayButton();
      return;
    }
    state.autoTimer = setTimeout(() => {
      if (state.playing && !state.paused) {
        AEGIS.voiceGuide.next();
      }
    }, sec * 1000);
  }

  function speakWithWebSpeech(text, speed, onDone) {
    if (!('speechSynthesis' in global)) {
      onDone();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = Math.max(0.6, Math.min(1.6, Number(speed) || 1.0));
    const voices = global.speechSynthesis.getVoices();
    const preferred = voices.find((v) => /en/i.test(v.lang) && /aria|jenny|ava|samantha|victoria|sara|michelle|sonia|zira|female|natural/i.test(v.name)) ||
                      voices.find((v) => /en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    utter.onend = onDone;
    utter.onerror = onDone;
    global.speechSynthesis.speak(utter);
  }

  async function speakCurrentStep() {
    clearTimersAndAudio();
    const step = state.steps[state.index];
    if (!step) return;

    state.playing = true;
    state.paused = false;
    updateUI();

    if (step.isWarning) {
      playAlertTone();
    }

    const cfg = getConfig();
    const engineBadge = document.getElementById('vgEngineBadge');
    const stepIdxAtStart = state.index;

    const onStepFinished = () => {
      if (state.index !== stepIdxAtStart || !state.playing || state.paused) return;
      scheduleAutoAdvance();
    };

    if (cfg.engine !== 'browser' && global.location.protocol.startsWith('http')) {
      try {
        if (engineBadge) engineBadge.textContent = 'SYNTHESIZING...';
        const { blob, usedEngine } = await fetchWavBlob(step.text, cfg);
        if (state.index !== stepIdxAtStart || !state.playing) return;
        if (engineBadge) engineBadge.textContent = `ENGINE: ${usedEngine.toUpperCase()}`;

        const url = URL.createObjectURL(blob);
        state.audioUrl = url;
        const audio = new Audio(url);
        state.audioEl = audio;
        audio.onended = onStepFinished;
        audio.onerror = () => {
          if (engineBadge) engineBadge.textContent = 'ENGINE: BROWSER OS';
          speakWithWebSpeech(step.text, cfg.speed, onStepFinished);
        };
        prefetchNext();
        await audio.play();
        return;
      } catch (e) {
        // Fall back seamlessly to browser Web Speech API
      }
    }

    if (engineBadge) engineBadge.textContent = 'ENGINE: BROWSER OS';
    speakWithWebSpeech(step.text, cfg.speed, onStepFinished);
  }

  function updatePlayButton() {
    const btn = document.getElementById('vgPlayPauseBtn');
    if (!btn) return;
    if (!state.playing || state.paused) {
      btn.textContent = '▶ Play';
    } else {
      btn.textContent = '⏸ Pause';
    }
  }

  function updateUI() {
    const titleEl = document.getElementById('voiceGuideTitle');
    const counterEl = document.getElementById('vgStepCounter');
    const progressEl = document.getElementById('vgProgressBar');
    const cardEl = document.getElementById('vgStepCard');
    const badgeEl = document.getElementById('vgStepBadge');
    const textEl = document.getElementById('vgStepText');
    const prevBtn = document.getElementById('vgPrevBtn');
    const nextBtn = document.getElementById('vgNextBtn');

    const total = state.steps.length;
    const step = state.steps[state.index];
    if (titleEl) titleEl.textContent = `🔊 ${state.title}`;
    if (counterEl) counterEl.textContent = total ? `STEP ${state.index + 1} OF ${total}` : 'STEP 0 OF 0';
    if (progressEl) {
      const pct = total ? Math.round(((state.index + 1) / total) * 100) : 0;
      progressEl.style.width = `${pct}%`;
    }
    if (cardEl && badgeEl && textEl && step) {
      cardEl.classList.toggle('is-warning', Boolean(step.isWarning));
      badgeEl.textContent = step.isWarning ? '⚠️ IMMEDIATE SAFETY WARNING' : `STEP ${state.index + 1}`;
      textEl.textContent = step.text;
    }
    if (prevBtn) prevBtn.disabled = state.index <= 0;
    if (nextBtn) nextBtn.disabled = state.index >= total - 1;
    updatePlayButton();
  }

  function syncControlsFromConfig() {
    const cfg = getConfig();
    const voiceSel = document.getElementById('vgVoiceSelect');
    const speedSel = document.getElementById('vgSpeedSelect');
    const engineSel = document.getElementById('vgEngineSelect');
    const autoSel = document.getElementById('vgAutoSelect');
    if (voiceSel) {
      if (voiceSel.options.length === 0) {
        VOICES.forEach((v) => {
          const opt = document.createElement('option');
          opt.value = v.id;
          opt.textContent = v.label;
          voiceSel.appendChild(opt);
        });
      }
      voiceSel.value = VOICES.some((v) => v.id === cfg.voice) ? cfg.voice : 'nurse_claire';
    }
    if (speedSel) speedSel.value = String(cfg.speed);
    if (engineSel) engineSel.value = cfg.engine;
    if (autoSel) autoSel.value = String(cfg.autoAdvanceSec);
  }

  AEGIS.voiceGuide = {
    VOICES,

    start({ title, warning, steps }) {
      const normalized = [];
      if (warning && String(warning).trim()) {
        normalized.push({ text: String(warning).trim(), isWarning: true });
      }
      (steps || []).forEach((s) => {
        const clean = String(s || '').replace(/\*\*/g, '').replace(/`/g, '').trim();
        if (clean) normalized.push({ text: clean, isWarning: false });
      });
      if (normalized.length === 0) {
        AEGIS.announce('No procedure steps available to read aloud.');
        return;
      }

      state.title = title || 'Procedure Voice Guide';
      state.steps = normalized;
      state.index = 0;
      syncControlsFromConfig();
      updateUI();

      const dlg = document.getElementById('voiceGuideDialog');
      if (dlg && !dlg.open) {
        dlg.showModal();
        acquireWakeLock();
      }
      speakCurrentStep();
    },

    parseTextToSteps(title, rawText) {
      const cleaned = String(rawText || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#*_`>]/g, '')
        .trim();

      let warning = '';
      const warnMatch = cleaned.match(/(?:IMMEDIATE SAFETY WARNINGS?|SAFETY CRITICAL|RED ALERT|WARNING)\s*[:\-]?\s*([^\n]+(?:\n(?![0-9]+\.)[^\n]+)*)/i);
      if (warnMatch && warnMatch[1]) {
        warning = warnMatch[1].trim();
      }

      const numbered = [];
      const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        if (/^(?:\d+[\.\)]|[-•])\s+/.test(line)) {
          numbered.push(line.replace(/^(?:\d+[\.\)]|[-•])\s+/, '').trim());
        }
      }

      let steps = numbered;
      if (steps.length < 2) {
        steps = cleaned
          .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
          .map((s) => s.trim())
          .filter((s) => s.length > 8);
      }

      if (steps.length === 0 && cleaned) {
        steps = [cleaned];
      }

      const disclaimerLine = 'Informational guidance only — call emergency services when reachable and verify critical actions in manuals.';
      this.start({ title, warning: warning || disclaimerLine, steps: warning ? [disclaimerLine, ...steps] : steps });
    },

    togglePlayPause() {
      if (state.playing && !state.paused) {
        state.paused = true;
        if (state.autoTimer) {
          clearTimeout(state.autoTimer);
          state.autoTimer = null;
        }
        if (state.audioEl) {
          try { state.audioEl.pause(); } catch (e) {}
        } else if (global.speechSynthesis) {
          try { global.speechSynthesis.pause(); } catch (e) {}
        }
        updatePlayButton();
      } else if (state.paused) {
        state.paused = false;
        if (state.audioEl) {
          state.audioEl.play().catch(() => speakCurrentStep());
        } else if (global.speechSynthesis && global.speechSynthesis.paused) {
          global.speechSynthesis.resume();
        } else {
          speakCurrentStep();
        }
        updatePlayButton();
      } else {
        speakCurrentStep();
      }
    },

    repeat() {
      speakCurrentStep();
    },

    prev() {
      if (state.index > 0) {
        state.index--;
        speakCurrentStep();
      }
    },

    next() {
      if (state.index < state.steps.length - 1) {
        state.index++;
        speakCurrentStep();
      } else {
        state.playing = false;
        state.paused = false;
        updatePlayButton();
      }
    },

    stopAndClose() {
      clearTimersAndAudio();
      state.playing = false;
      state.paused = false;
      releaseWakeLock();
      const dlg = document.getElementById('voiceGuideDialog');
      if (dlg && dlg.open) dlg.close();
    },

    async testVoice(voice, speed, engine) {
      const cfg = {
        voice: voice || getConfig().voice,
        speed: Number(speed) || getConfig().speed,
        engine: engine || getConfig().engine
      };
      const phrase = 'Hello, AEGIS offline voice guide is ready. Take a steady breath and confirm the scene is safe before starting.';
      if (cfg.engine !== 'browser' && global.location.protocol.startsWith('http')) {
        try {
          const { blob, usedEngine } = await fetchWavBlob(phrase, cfg);
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play();
          return usedEngine;
        } catch (e) {}
      }
      speakWithWebSpeech(phrase, cfg.speed, () => {});
      return 'browser';
    },

    init() {
      const dlg = document.getElementById('voiceGuideDialog');
      if (!dlg) return;

      dlg.addEventListener('close', () => {
        clearTimersAndAudio();
        state.playing = false;
        state.paused = false;
        releaseWakeLock();
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && dlg.open) {
          acquireWakeLock();
        }
      });

      dlg.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.code === 'Space') {
          e.preventDefault();
          AEGIS.voiceGuide.togglePlayPause();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          AEGIS.voiceGuide.repeat();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          AEGIS.voiceGuide.prev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          AEGIS.voiceGuide.next();
        }
      });

      const voiceSel = document.getElementById('vgVoiceSelect');
      const speedSel = document.getElementById('vgSpeedSelect');
      const engineSel = document.getElementById('vgEngineSelect');
      const autoSel = document.getElementById('vgAutoSelect');

      voiceSel?.addEventListener('change', () => {
        saveConfig({ voice: voiceSel.value });
        speakCurrentStep();
      });
      speedSel?.addEventListener('change', () => {
        saveConfig({ speed: parseFloat(speedSel.value) || 1.0 });
        speakCurrentStep();
      });
      engineSel?.addEventListener('change', () => {
        saveConfig({ engine: engineSel.value });
        speakCurrentStep();
      });
      autoSel?.addEventListener('change', () => {
        saveConfig({ autoAdvanceSec: parseInt(autoSel.value, 10) || 0 });
      });
    }
  };
})(window);
