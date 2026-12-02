(function () {
  'use strict';

  const { registerTool, t, escapeHtml, showToast, copyText, downloadTxt, postAiJson } = window.TextLabApp;

  const LENGTHS = ['Very Short', 'Short', 'Medium', 'Detailed'];
  const OUT_LANGS = ['Same as input', 'English', 'Vietnamese', 'Chinese', 'Japanese', 'Korean', 'French', 'German', 'Spanish', 'Russian'];

  registerTool({
    id: 'summarizer',
    categoryKey: 'catWriting',
    navKey: 'navSummarizer',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="summarizerTitle">Text Summarizer</h2>
          <p class="tool-subtitle" data-i18n="summarizerSub"></p>
        </div>

        <div class="panel-card" style="display:flex; align-items:flex-end; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
          <div style="display:flex; gap:1rem; flex-wrap:wrap; flex:1;">
            <div class="form-group" style="min-width:170px;">
              <label class="form-label" for="sum-length" data-i18n="summaryLength">Summary Length</label>
              <select id="sum-length" class="custom-select">
                ${LENGTHS.map((l) => `<option value="${l}" ${l === 'Medium' ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="min-width:180px;">
              <label class="form-label" for="sum-lang" data-i18n="outputLanguage">Output Language</label>
              <select id="sum-lang" class="custom-select">
                ${OUT_LANGS.map((l) => `<option value="${l}">${l}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="panel-actions">
            <button id="sum-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
            <button id="sum-run-btn" class="btn btn-primary">
              <span id="sum-spinner" class="spinner" style="display:none;"></span>
              <span id="sum-btn-text" data-i18n="summarizeBtn">Summarize Text</span>
            </button>
          </div>
        </div>

        <div id="sum-error" class="alert-banner error" style="display:none;"></div>

        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-header">
              <span class="panel-title" data-i18n="sourceDoc">Source Document</span>
            </div>
            <textarea id="sum-input" class="custom-textarea lg" data-i18n-placeholder="sourceDocPh"></textarea>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <div class="panel-title-group">
                <span class="panel-title" data-i18n="summaryResult">Summary &amp; Key Takeaways</span>
                <span id="sum-ratio-badge" class="badge-pill emerald" style="display:none;"></span>
              </div>
              <div class="panel-actions">
                <button id="sum-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
                <button id="sum-download-btn" class="btn btn-ghost"><span data-i18n="downloadTxt">Download TXT</span></button>
              </div>
            </div>
            <textarea id="sum-output" class="custom-textarea" readonly></textarea>
            <div id="sum-points-wrap" style="margin-top:1rem; display:none;">
              <div class="form-label" style="margin-bottom:0.45rem;" data-i18n="keyPoints">Key Points</div>
              <ul id="sum-points-list" class="analysis-list"></ul>
            </div>
          </div>
        </div>
      `;
    },

    bind(root) {
      const lengthEl = root.querySelector('#sum-length');
      const langEl = root.querySelector('#sum-lang');
      const inputEl = root.querySelector('#sum-input');
      const outputEl = root.querySelector('#sum-output');
      const runBtn = root.querySelector('#sum-run-btn');
      const spinner = root.querySelector('#sum-spinner');
      const btnText = root.querySelector('#sum-btn-text');
      const errBox = root.querySelector('#sum-error');
      const ratioBadge = root.querySelector('#sum-ratio-badge');
      const pointsWrap = root.querySelector('#sum-points-wrap');
      const pointsList = root.querySelector('#sum-points-list');

      runBtn.addEventListener('click', async () => {
        errBox.style.display = 'none';
        const text = inputEl.value.trim();
        if (!text) {
          showToast(t('errEmptyInput'), 'error');
          inputEl.focus();
          return;
        }

        runBtn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = t('summarizing');

        try {
          const data = await postAiJson('/api/ai/summarize', {
            text,
            length: lengthEl.value,
            outputLanguage: langEl.value
          });
          outputEl.value = data.summary || '';
          ratioBadge.textContent = `${data.originalWords} → ${data.summaryWords} ${t('wordsLabel')}`;
          ratioBadge.style.display = 'inline-flex';

          if (Array.isArray(data.keyPoints) && data.keyPoints.length > 0) {
            pointsList.innerHTML = data.keyPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join('');
            pointsWrap.style.display = 'block';
          } else {
            pointsWrap.style.display = 'none';
          }
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          runBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('summarizeBtn');
        }
      });

      root.querySelector('#sum-clear-btn').addEventListener('click', () => {
        inputEl.value = '';
        outputEl.value = '';
        errBox.style.display = 'none';
        ratioBadge.style.display = 'none';
        pointsWrap.style.display = 'none';
      });

      root.querySelector('#sum-copy-btn').addEventListener('click', () => copyText(outputEl.value));
      root.querySelector('#sum-download-btn').addEventListener('click', () => downloadTxt('textlab-summary.txt', outputEl.value));
    }
  });
})();
