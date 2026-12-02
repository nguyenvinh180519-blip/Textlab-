(function () {
  'use strict';

  const { registerTool, t, showToast, copyText } = window.TextLabApp;

  function splitIntoChunks(text, maxChunkLen = 400) {
    if (text.length <= maxChunkLen) return [text];
    const chunks = [];
    const paragraphs = text.split(/(\n+)/);
    let current = '';

    for (const part of paragraphs) {
      if ((current + part).length <= maxChunkLen) {
        current += part;
      } else {
        if (current) { chunks.push(current); current = ''; }
        if (part.length <= maxChunkLen) {
          current = part;
        } else {
          const sentences = part.split(/([.!?。！？]+\s*)/);
          for (const s of sentences) {
            if ((current + s).length <= maxChunkLen) {
              current += s;
            } else {
              if (current) { chunks.push(current); current = ''; }
              if (s.length <= maxChunkLen) {
                current = s;
              } else {
                const words = s.split(/(\s+)/);
                for (const w of words) {
                  if ((current + w).length <= maxChunkLen) {
                    current += w;
                  } else {
                    if (current) chunks.push(current);
                    current = w;
                  }
                }
              }
            }
          }
        }
      }
    }
    if (current) chunks.push(current);
    return chunks.filter((c) => c.length > 0);
  }

  function decodeHtmlEntities(str) {
    const el = document.createElement('textarea');
    el.innerHTML = str;
    return el.value;
  }

  registerTool({
    id: 'translator',
    categoryKey: 'catLanguage',
    navKey: 'navTranslator',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="transTitle">Language Translator</h2>
          <p class="tool-subtitle" data-i18n="transSub"></p>
        </div>

        <div class="translator-controls">
          <div class="lang-select-group">
            <label for="src-lang-select" class="form-label" data-i18n="from">From:</label>
            <select id="src-lang-select" class="custom-select">
              <option value="autodetect" data-i18n="autoDetect">🌐 Auto-detect</option>
              <option value="en">English</option>
              <option value="vi" selected>Tiếng Việt</option>
              <option value="ja">日本語 (Japanese)</option>
              <option value="ko">한국어 (Korean)</option>
              <option value="zh-CN">中文 (Chinese)</option>
              <option value="fr">Français (French)</option>
              <option value="de">Deutsch (German)</option>
              <option value="es">Español (Spanish)</option>
              <option value="ru">Русский (Russian)</option>
            </select>
          </div>

          <button id="swap-lang-btn" class="swap-btn" title="Swap Languages (⇄)">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m7 16-4-4 4-4M17 8l4 4-4 4M3 12h18"/></svg>
          </button>

          <div class="lang-select-group">
            <label for="tgt-lang-select" class="form-label" data-i18n="to">To:</label>
            <select id="tgt-lang-select" class="custom-select">
              <option value="en" selected>English</option>
              <option value="vi">Tiếng Việt</option>
              <option value="ja">日本語 (Japanese)</option>
              <option value="ko">한국어 (Korean)</option>
              <option value="zh-CN">中文 (Chinese)</option>
              <option value="fr">Français (French)</option>
              <option value="de">Deutsch (German)</option>
              <option value="es">Español (Spanish)</option>
              <option value="ru">Русский (Russian)</option>
            </select>
          </div>
        </div>

        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-header">
              <div class="panel-title-group">
                <span class="panel-title" data-i18n="sourceText">Source Text</span>
                <span class="char-badge" id="trans-src-count">0</span>
              </div>
              <div class="panel-actions">
                <button id="trans-sample-btn" class="btn btn-ghost"><span data-i18n="sample">Sample</span></button>
                <button id="trans-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
              </div>
            </div>
            <textarea id="trans-src-input" class="custom-textarea" data-i18n-placeholder="transPlaceholder"></textarea>
            <div class="panel-footer-bar">
              <button id="translate-action-btn" class="btn btn-primary">
                <span id="translate-spinner" class="spinner" style="display:none;"></span>
                <span id="translate-btn-text" data-i18n="translateBtn">Translate Now</span>
              </button>
              <span class="char-badge">Ctrl + Enter</span>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <div class="panel-title-group">
                <span class="panel-title" data-i18n="translatedOutput">Translated Output</span>
                <span class="char-badge" id="trans-tgt-count">0</span>
              </div>
              <div class="panel-actions">
                <button id="trans-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
              </div>
            </div>
            <textarea id="trans-tgt-output" class="custom-textarea" readonly data-i18n-placeholder="transOutputPlaceholder"></textarea>
            <div class="panel-footer-bar">
              <div id="trans-status-msg" class="status-msg-box">
                <span id="trans-status-text" data-i18n="readyToTranslate">Ready to translate</span>
              </div>
              <span class="char-badge" data-i18n="poweredBy">Powered by MyMemory API</span>
            </div>
          </div>
        </div>
      `;
    },

    bind(root) {
      const srcSelect = root.querySelector('#src-lang-select');
      const tgtSelect = root.querySelector('#tgt-lang-select');
      const swapBtn = root.querySelector('#swap-lang-btn');
      const srcInput = root.querySelector('#trans-src-input');
      const tgtOutput = root.querySelector('#trans-tgt-output');
      const actionBtn = root.querySelector('#translate-action-btn');
      const spinner = root.querySelector('#translate-spinner');
      const btnText = root.querySelector('#translate-btn-text');
      const srcCount = root.querySelector('#trans-src-count');
      const tgtCount = root.querySelector('#trans-tgt-count');
      const statusMsg = root.querySelector('#trans-status-msg');
      const statusText = root.querySelector('#trans-status-text');

      const updateCounts = () => {
        srcCount.textContent = `${srcInput.value.length} ${t('chars')}`;
        tgtCount.textContent = `${tgtOutput.value.length} ${t('chars')}`;
      };

      const setStatus = (msg, state = 'normal') => {
        statusText.textContent = msg;
        statusMsg.className = `status-msg-box ${state === 'normal' ? '' : state}`;
      };

      srcInput.addEventListener('input', updateCounts);

      swapBtn.addEventListener('click', () => {
        const s = srcSelect.value;
        const g = tgtSelect.value;
        if (s === 'autodetect') {
          srcSelect.value = g;
          tgtSelect.value = g === 'vi' ? 'en' : 'vi';
        } else {
          srcSelect.value = g;
          tgtSelect.value = s;
        }
        if (tgtOutput.value.trim()) {
          const prev = srcInput.value;
          srcInput.value = tgtOutput.value;
          tgtOutput.value = prev;
          updateCounts();
        }
      });

      root.querySelector('#trans-sample-btn').addEventListener('click', () => {
        srcInput.value = srcSelect.value === 'vi' ? t('sampleTransVi') : t('sampleTransEn');
        updateCounts();
        srcInput.focus();
      });

      root.querySelector('#trans-clear-btn').addEventListener('click', () => {
        srcInput.value = '';
        tgtOutput.value = '';
        updateCounts();
        setStatus(t('readyToTranslate'));
        srcInput.focus();
      });

      root.querySelector('#trans-copy-btn').addEventListener('click', () => copyText(tgtOutput.value));

      const runTranslate = async () => {
        const text = srcInput.value.trim();
        if (!text) {
          showToast(t('errEmptyText'), 'error');
          srcInput.focus();
          return;
        }
        const sourceLang = srcSelect.value;
        const targetLang = tgtSelect.value;
        if (sourceLang === targetLang) {
          tgtOutput.value = text;
          updateCounts();
          setStatus(t('translatedSuccess'), 'success');
          return;
        }

        actionBtn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = t('translatingBtn');
        setStatus(t('translatingBtn'), 'loading');

        try {
          const chunks = splitIntoChunks(text, 400);
          const results = [];
          for (let i = 0; i < chunks.length; i++) {
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunks[i])}&langpair=${encodeURIComponent(`${sourceLang}|${targetLang}`)}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (data.responseStatus === 429 || (data.responseDetails && data.responseDetails.includes('LIMIT'))) {
              throw new Error('QUOTA_LIMIT');
            }
            const translated = data?.responseData?.translatedText;
            if (!translated) throw new Error('Translation failed');
            results.push(decodeHtmlEntities(translated));
            if (i < chunks.length - 1) {
              await new Promise((r) => setTimeout(r, 150));
            }
          }
          tgtOutput.value = results.join('');
          updateCounts();
          setStatus(t('translatedSuccess'), 'success');
          showToast(t('translatedSuccess'), 'success');
        } catch (err) {
          const msg = err.message === 'QUOTA_LIMIT' ? t('errQuota') : t('errNetwork');
          setStatus(msg, 'error');
          showToast(msg, 'error');
        } finally {
          actionBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('translateBtn');
        }
      };

      actionBtn.addEventListener('click', runTranslate);
      srcInput.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          runTranslate();
        }
      });

      updateCounts();
    }
  });
})();
