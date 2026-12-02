(function () {
  'use strict';

  const { registerTool, t, escapeHtml, showToast, copyText, postAiJson } = window.TextLabApp;

  const MODES = [
    'Grammar Correction',
    'Vocabulary Enhancement',
    'Rewrite',
    'Expand Text',
    'Summarize',
    'Make It More Natural',
    'Academic Improvement'
  ];

  registerTool({
    id: 'ai-improver',
    categoryKey: 'catWriting',
    navKey: 'navImprover',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="improverTitle">AI Text Improver</h2>
          <p class="tool-subtitle" data-i18n="improverSub"></p>
        </div>

        <div class="panel-card" style="display:flex; align-items:flex-end; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
          <div class="form-group" style="min-width:240px; flex:1;">
            <label class="form-label" for="imp-mode" data-i18n="improverMode">Improvement Mode</label>
            <select id="imp-mode" class="custom-select">
              ${MODES.map((m) => `<option value="${m}">${m}</option>`).join('')}
            </select>
          </div>
          <div class="panel-actions">
            <button id="imp-run-btn" class="btn btn-primary">
              <span id="imp-spinner" class="spinner" style="display:none;"></span>
              <span id="imp-btn-text" data-i18n="improveBtn">Improve Text</span>
            </button>
            <button id="imp-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
          </div>
        </div>

        <div id="imp-error" class="alert-banner error" style="display:none;"></div>

        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-header">
              <span class="panel-title" data-i18n="originalText">Original Text</span>
            </div>
            <textarea id="imp-input" class="custom-textarea lg" data-i18n-placeholder="improverPh"></textarea>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <span class="panel-title" data-i18n="improvedText">Improved Version</span>
              <button id="imp-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
            </div>
            <textarea id="imp-output" class="custom-textarea lg" readonly data-i18n-placeholder="improverOutPh"></textarea>
          </div>
        </div>

        <div id="imp-changes-card" class="panel-card" style="display:none;">
          <div class="panel-header">
            <span class="panel-title" data-i18n="changesSummary">Key Improvements</span>
          </div>
          <ul id="imp-changes-list" class="analysis-list"></ul>
        </div>
      `;
    },

    bind(root) {
      const modeEl = root.querySelector('#imp-mode');
      const runBtn = root.querySelector('#imp-run-btn');
      const spinner = root.querySelector('#imp-spinner');
      const btnText = root.querySelector('#imp-btn-text');
      const inputEl = root.querySelector('#imp-input');
      const outputEl = root.querySelector('#imp-output');
      const errBox = root.querySelector('#imp-error');
      const changesCard = root.querySelector('#imp-changes-card');
      const changesList = root.querySelector('#imp-changes-list');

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
        btnText.textContent = t('improving');

        try {
          const data = await postAiJson('/api/ai/improve', {
            text,
            mode: modeEl.value
          });
          outputEl.value = data.improvedText || '';
          if (Array.isArray(data.changesSummary) && data.changesSummary.length > 0) {
            changesList.innerHTML = data.changesSummary.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
            changesCard.style.display = 'block';
          } else {
            changesCard.style.display = 'none';
          }
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          runBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('improveBtn');
        }
      });

      root.querySelector('#imp-clear-btn').addEventListener('click', () => {
        inputEl.value = '';
        outputEl.value = '';
        errBox.style.display = 'none';
        changesCard.style.display = 'none';
      });

      root.querySelector('#imp-copy-btn').addEventListener('click', () => copyText(outputEl.value));
    }
  });
})();
