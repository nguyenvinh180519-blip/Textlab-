(function () {
  'use strict';

  const { registerTool, t, escapeHtml, showToast, copyText, postAiJson } = window.TextLabApp;

  const STYLES = [
    'Simpler',
    'More advanced',
    'More natural',
    'More formal',
    'More concise',
    'More detailed',
    'Academic style'
  ];

  registerTool({
    id: 'sentence-rewriter',
    categoryKey: 'catWriting',
    navKey: 'navRewriter',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="rewriterTitle">Sentence Rewriter</h2>
          <p class="tool-subtitle" data-i18n="rewriterSub"></p>
        </div>

        <div class="panel-card">
          <div class="form-group" style="margin-bottom:1rem;">
            <label class="form-label" for="rw-input" data-i18n="rewriterInputLabel">Original Sentence</label>
            <textarea id="rw-input" class="custom-textarea sm" data-i18n-placeholder="rewriterPh"></textarea>
          </div>

          <div class="panel-footer-bar" style="margin-top:0;">
            <div class="lang-select-group">
              <label class="form-label" for="rw-style" data-i18n="rewriterStyle">Target Style</label>
              <select id="rw-style" class="custom-select">
                ${STYLES.map((s) => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <div class="panel-actions">
              <button id="rw-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
              <button id="rw-run-btn" class="btn btn-primary">
                <span id="rw-spinner" class="spinner" style="display:none;"></span>
                <span id="rw-btn-text" data-i18n="rewriteBtn">Rewrite Sentence</span>
              </button>
            </div>
          </div>
        </div>

        <div id="rw-error" class="alert-banner error" style="display:none;"></div>

        <div id="rw-results-card" class="panel-card" style="display:none;">
          <div class="panel-header">
            <span class="panel-title" data-i18n="alternativesTitle">Alternative Versions</span>
          </div>
          <div id="rw-results-list"></div>
        </div>
      `;
    },

    bind(root) {
      const inputEl = root.querySelector('#rw-input');
      const styleEl = root.querySelector('#rw-style');
      const runBtn = root.querySelector('#rw-run-btn');
      const spinner = root.querySelector('#rw-spinner');
      const btnText = root.querySelector('#rw-btn-text');
      const errBox = root.querySelector('#rw-error');
      const resultsCard = root.querySelector('#rw-results-card');
      const resultsList = root.querySelector('#rw-results-list');

      runBtn.addEventListener('click', async () => {
        errBox.style.display = 'none';
        const sentence = inputEl.value.trim();
        if (!sentence) {
          showToast(t('errEmptyInput'), 'error');
          inputEl.focus();
          return;
        }

        runBtn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = t('rewriting');

        try {
          const data = await postAiJson('/api/ai/rewrite', {
            sentence,
            style: styleEl.value
          });
          const alts = data.alternatives || [];
          resultsList.innerHTML = alts
            .map(
              (alt, idx) => `
              <div class="alt-card">
                <div class="alt-card-top">
                  <div class="alt-text">${escapeHtml(alt.text)}</div>
                  <button class="btn btn-secondary rw-copy-item" data-idx="${idx}">${escapeHtml(t('copy'))}</button>
                </div>
                ${alt.note ? `<div class="alt-note">${escapeHtml(alt.note)}</div>` : ''}
              </div>`
            )
            .join('');

          resultsList.querySelectorAll('.rw-copy-item').forEach((btn) => {
            btn.addEventListener('click', () => {
              const item = alts[Number(btn.dataset.idx)];
              if (item) copyText(item.text);
            });
          });
          resultsCard.style.display = 'block';
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          runBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('rewriteBtn');
        }
      });

      root.querySelector('#rw-clear-btn').addEventListener('click', () => {
        inputEl.value = '';
        errBox.style.display = 'none';
        resultsCard.style.display = 'none';
        resultsList.innerHTML = '';
      });
    }
  });
})();
