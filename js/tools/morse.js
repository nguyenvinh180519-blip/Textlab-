(function () {
  'use strict';

  const { registerTool, t, getLang, showToast, copyText } = window.TextLabApp;

  const MORSE_MAP = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
    I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
    Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
    Y: '-.--', Z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
    5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
    '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
    ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-',
    '"': '.-..-.', $: '...-..-', '@': '.--.-.'
  };

  const REVERSE_MORSE_MAP = {};
  Object.keys(MORSE_MAP).forEach((k) => {
    REVERSE_MORSE_MAP[MORSE_MAP[k]] = k;
  });

  function normalizeVietnamese(str) {
    return (str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  let audioCtx = null;
  let audioTimeouts = [];
  let isPlaying = false;

  function stopAudio(root) {
    audioTimeouts.forEach(clearTimeout);
    audioTimeouts = [];
    isPlaying = false;
    const playBtn = root?.querySelector('#morse-play-audio-btn');
    const stopBtn = root?.querySelector('#morse-stop-audio-btn');
    if (playBtn) playBtn.style.display = 'inline-flex';
    if (stopBtn) stopBtn.style.display = 'none';
  }

  function playTone(freq, durSec) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.2, audioCtx.currentTime + 0.005);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime + durSec - 0.005);
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + durSec);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + durSec);
  }

  registerTool({
    id: 'morse',
    categoryKey: 'catLanguage',
    navKey: 'navMorse',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="morseTitle">Morse Code Converter</h2>
          <p class="tool-subtitle" data-i18n="morseSub"></p>
        </div>

        <div class="panel-card" style="padding:0.9rem 1.25rem; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.75rem;">
          <div class="mode-pills" role="radiogroup">
            <button id="morse-mode-text" class="mode-pill-btn active" data-i18n="textToMorse">Text → Morse</button>
            <button id="morse-mode-morse" class="mode-pill-btn" data-i18n="morseToText">Morse → Text</button>
          </div>
          <div class="panel-actions">
            <button id="morse-play-audio-btn" class="btn btn-secondary"><span data-i18n="playAudio">Play Audio Beep</span></button>
            <button id="morse-stop-audio-btn" class="btn btn-secondary" style="display:none;"><span data-i18n="stopAudio">Stop</span></button>
          </div>
        </div>

        <div class="alert-banner info">
          <div>
            <strong data-i18n="morseRuleTitle">International Morse Rules:</strong>
            <span data-i18n="morseRuleDesc"></span>
          </div>
        </div>

        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-header">
              <span class="panel-title" id="morse-input-label">Source Input</span>
              <div class="panel-actions">
                <button id="morse-sample-btn" class="btn btn-ghost"><span data-i18n="sample">Sample</span></button>
                <button id="morse-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
              </div>
            </div>
            <textarea id="morse-input" class="custom-textarea monospace"></textarea>
            <div id="morse-warning" class="alert-banner warning" style="display:none; margin-top:0.85rem; margin-bottom:0;">
              <span id="morse-warning-text"></span>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <span class="panel-title" id="morse-output-label">Output</span>
              <div class="panel-actions">
                <button id="morse-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
              </div>
            </div>
            <textarea id="morse-output" class="custom-textarea monospace" readonly></textarea>
          </div>
        </div>

        <div class="morse-accordion">
          <button id="morse-accordion-btn" class="accordion-trigger" aria-expanded="false">
            <span data-i18n="morseRefTitle">International Morse Code Reference Table</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div id="morse-accordion-content" class="accordion-body">
            <div class="morse-table-grid" id="morse-ref-grid"></div>
          </div>
        </div>
      `;
    },

    bind(root) {
      let mode = 'text';
      const btnText = root.querySelector('#morse-mode-text');
      const btnMorse = root.querySelector('#morse-mode-morse');
      const input = root.querySelector('#morse-input');
      const output = root.querySelector('#morse-output');
      const inputLabel = root.querySelector('#morse-input-label');
      const outputLabel = root.querySelector('#morse-output-label');
      const warnBox = root.querySelector('#morse-warning');
      const warnText = root.querySelector('#morse-warning-text');

      const updateLabels = () => {
        if (mode === 'text') {
          inputLabel.textContent = t('sourceText');
          outputLabel.textContent = 'Morse Code';
          input.placeholder = t('morseInputPlaceholderText');
          output.placeholder = t('morseOutputPlaceholderMorse');
        } else {
          inputLabel.textContent = 'Morse Code';
          outputLabel.textContent = t('translatedOutput');
          input.placeholder = t('morseInputPlaceholderMorse');
          output.placeholder = t('morseOutputPlaceholderText');
        }
      };

      const convert = () => {
        const raw = input.value;
        if (!raw.trim()) {
          output.value = '';
          warnBox.style.display = 'none';
          return;
        }
        const vi = getLang() === 'vi';

        if (mode === 'text') {
          const normalized = normalizeVietnamese(raw).toUpperCase();
          const words = normalized.split(/\r?\n|\s+/);
          const morseWords = [];
          const bad = new Set();

          words.forEach((word) => {
            if (!word) return;
            const chars = [];
            for (const ch of word) {
              if (MORSE_MAP[ch]) chars.push(MORSE_MAP[ch]);
              else { bad.add(ch); chars.push('?'); }
            }
            morseWords.push(chars.join(' '));
          });
          output.value = morseWords.join(' / ');
          if (bad.size > 0) {
            const list = Array.from(bad).join(', ');
            warnText.textContent = vi ? `Ký tự chưa hỗ trợ: "${list}"` : `Unsupported character(s): "${list}"`;
            warnBox.style.display = 'flex';
          } else {
            warnBox.style.display = 'none';
          }
        } else {
          const cleaned = raw.replace(/[•·]/g, '.').replace(/[–—_]/g, '-');
          const rawWords = cleaned.split(/\s*\/\s*|\n+|\s{3,}/);
          const decoded = [];
          const bad = new Set();

          rawWords.forEach((w) => {
            if (!w.trim()) return;
            let wordOut = '';
            w.trim().split(/\s+/).forEach((tok) => {
              if (REVERSE_MORSE_MAP[tok]) wordOut += REVERSE_MORSE_MAP[tok];
              else if (tok) { bad.add(tok); wordOut += '?'; }
            });
            decoded.push(wordOut);
          });
          output.value = decoded.join(' ');
          if (bad.size > 0) {
            const list = Array.from(bad).slice(0, 5).join(', ');
            warnText.textContent = vi ? `Chuỗi Morse không hợp lệ: "${list}"` : `Invalid Morse token(s): "${list}"`;
            warnBox.style.display = 'flex';
          } else {
            warnBox.style.display = 'none';
          }
        }
      };

      const setMode = (next) => {
        mode = next;
        btnText.classList.toggle('active', mode === 'text');
        btnMorse.classList.toggle('active', mode === 'morse');
        updateLabels();
        if (output.value.trim()) input.value = output.value.trim();
        convert();
      };

      btnText.addEventListener('click', () => setMode('text'));
      btnMorse.addEventListener('click', () => setMode('morse'));
      input.addEventListener('input', convert);

      root.querySelector('#morse-sample-btn').addEventListener('click', () => {
        input.value = mode === 'text' ? t('sampleMorseText') : '.... . .-.. .-.. --- / .-- --- .-. .-.. -..';
        convert();
      });

      root.querySelector('#morse-clear-btn').addEventListener('click', () => {
        input.value = '';
        output.value = '';
        warnBox.style.display = 'none';
        stopAudio(root);
      });

      root.querySelector('#morse-copy-btn').addEventListener('click', () => copyText(output.value));

      root.querySelector('#morse-play-audio-btn').addEventListener('click', () => {
        const morseStr = mode === 'text' ? output.value : input.value;
        if (!morseStr.trim()) return showToast(t('errEmptyInput'), 'error');
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return showToast('Web Audio not supported.', 'error');
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        stopAudio(root);
        isPlaying = true;
        root.querySelector('#morse-play-audio-btn').style.display = 'none';
        root.querySelector('#morse-stop-audio-btn').style.display = 'inline-flex';

        const dot = 65;
        let offset = 0;
        const words = morseStr.trim().split(/\s*\/\s*|\n+/);
        words.forEach((word, wi) => {
          word.trim().split(/\s+/).forEach((letter) => {
            for (const sym of letter) {
              if (sym === '.' || sym === '-') {
                const dur = sym === '.' ? dot : dot * 3;
                const tOff = offset;
                audioTimeouts.push(setTimeout(() => isPlaying && playTone(680, dur / 1000), tOff));
                offset += dur + dot;
              }
            }
            offset += dot * 2;
          });
          if (wi < words.length - 1) offset += dot * 4;
        });
        audioTimeouts.push(setTimeout(() => stopAudio(root), offset + 100));
      });

      root.querySelector('#morse-stop-audio-btn').addEventListener('click', () => stopAudio(root));

      const accBtn = root.querySelector('#morse-accordion-btn');
      const accBody = root.querySelector('#morse-accordion-content');
      accBtn.addEventListener('click', () => {
        const open = accBody.classList.toggle('open');
        accBtn.setAttribute('aria-expanded', open);
      });

      const refGrid = root.querySelector('#morse-ref-grid');
      refGrid.innerHTML = Object.entries(MORSE_MAP)
        .map(([k, v]) => `<div class="morse-char-item"><strong>${k}</strong><span class="morse-char-code">${v}</span></div>`)
        .join('');

      this.onLanguageChange = updateLabels;
      updateLabels();
    }
  });
})();
