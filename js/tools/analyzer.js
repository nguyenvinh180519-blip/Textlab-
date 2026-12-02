(function () {
  'use strict';

  const { registerTool, t, escapeHtml, showToast, postAiJson } = window.TextLabApp;

  registerTool({
    id: 'analyzer',
    categoryKey: 'catLearning',
    navKey: 'navAnalyzer',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="analyzerTitle">AI Paragraph Analyzer</h2>
          <p class="tool-subtitle" data-i18n="analyzerSub"></p>
        </div>

        <div class="panel-card">
          <textarea id="an-input" class="custom-textarea" data-i18n-placeholder="analyzerPh"></textarea>
          <div class="panel-footer-bar">
            <button id="an-run-btn" class="btn btn-primary">
              <span id="an-spinner" class="spinner" style="display:none;"></span>
              <span id="an-btn-text" data-i18n="analyzeBtn">Analyze Writing</span>
            </button>
            <button id="an-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
          </div>
        </div>

        <div id="an-error" class="alert-banner error" style="display:none;"></div>

        <div id="an-results" style="display:none;">
          <div class="alert-banner info">
            <span data-i18n="analyzerDisclaimer">Note: AI scores and CEFR estimates are for learning guidance only and are not official academic grades.</span>
          </div>

          <div class="panel-card">
            <div class="score-hero">
              <div class="score-circle">
                <span class="score-num" id="an-score">0</span>
                <span class="score-max">/ 100</span>
              </div>
              <div style="display:flex; flex-direction:column; gap:0.5rem;">
                <div style="display:flex; gap:0.6rem; align-items:center; flex-wrap:wrap;">
                  <strong data-i18n="overallScore">Overall Score</strong>
                  <span class="badge-pill" id="an-wordcount">0 words</span>
                  <span class="badge-pill emerald" id="an-cefr">CEFR: B2</span>
                </div>
                <div style="font-size:0.86rem; color:var(--text-muted);" data-i18n="analyzerDisclaimer"></div>
              </div>
            </div>
          </div>

          <div class="grid-2">
            <div class="panel-card">
              <div class="panel-header"><span class="panel-title" data-i18n="grammarAssess">Grammar Assessment</span></div>
              <p id="an-grammar" class="formatted-output"></p>
            </div>
            <div class="panel-card">
              <div class="panel-header"><span class="panel-title" data-i18n="vocabAssess">Vocabulary Assessment</span></div>
              <p id="an-vocab" class="formatted-output"></p>
            </div>
            <div class="panel-card">
              <div class="panel-header"><span class="panel-title" data-i18n="structureAssess">Sentence Structure</span></div>
              <p id="an-structure" class="formatted-output"></p>
            </div>
            <div class="panel-card">
              <div class="panel-header"><span class="panel-title" data-i18n="coherenceAssess">Coherence &amp; Cohesion</span></div>
              <p id="an-coherence" class="formatted-output"></p>
            </div>
          </div>

          <div class="grid-2">
            <div class="panel-card">
              <div class="panel-header"><span class="panel-title" data-i18n="strengths">Strengths</span></div>
              <ul id="an-strengths" class="analysis-list"></ul>
            </div>
            <div class="panel-card">
              <div class="panel-header"><span class="panel-title" data-i18n="weaknesses">Weaknesses</span></div>
              <ul id="an-weaknesses" class="analysis-list"></ul>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header"><span class="panel-title" data-i18n="suggestions">Suggested Improvements</span></div>
            <ul id="an-suggestions" class="analysis-list"></ul>
          </div>

          <div class="panel-card">
            <div class="panel-header"><span class="panel-title" data-i18n="mistakesFound">Detected Mistakes &amp; Explanations</span></div>
            <div id="an-mistakes"></div>
          </div>
        </div>
      `;
    },

    bind(root) {
      const inputEl = root.querySelector('#an-input');
      const runBtn = root.querySelector('#an-run-btn');
      const spinner = root.querySelector('#an-spinner');
      const btnText = root.querySelector('#an-btn-text');
      const errBox = root.querySelector('#an-error');
      const resultsEl = root.querySelector('#an-results');

      const renderList = (el, items) => {
        el.innerHTML = (items || []).map((i) => `<li>${escapeHtml(i)}</li>`).join('');
      };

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
        btnText.textContent = t('analyzing');

        try {
          const d = await postAiJson('/api/ai/analyze', { text });
          root.querySelector('#an-score').textContent = d.overallScore ?? 0;
          root.querySelector('#an-wordcount').textContent = `${d.wordCount ?? 0} ${t('wordsLabel')}`;
          root.querySelector('#an-cefr').textContent = `${t('cefrEst')}: ${d.cefrLevel || 'N/A'}`;
          root.querySelector('#an-grammar').textContent = d.grammarAssessment || '';
          root.querySelector('#an-vocab').textContent = d.vocabularyAssessment || '';
          root.querySelector('#an-structure').textContent = d.sentenceStructure || '';
          root.querySelector('#an-coherence').textContent = d.coherenceCohesion || '';

          renderList(root.querySelector('#an-strengths'), d.strengths);
          renderList(root.querySelector('#an-weaknesses'), d.weaknesses);
          renderList(root.querySelector('#an-suggestions'), d.suggestedImprovements);

          const mistakesEl = root.querySelector('#an-mistakes');
          if (Array.isArray(d.mistakes) && d.mistakes.length > 0) {
            mistakesEl.innerHTML = d.mistakes
              .map(
                (m) => `
                <div class="mistake-item">
                  <div class="mistake-diff">
                    <span class="mistake-old">${escapeHtml(m.original)}</span>
                    <span>→</span>
                    <span class="mistake-new">${escapeHtml(m.correction)}</span>
                  </div>
                  <div style="color:var(--text-muted);">${escapeHtml(m.explanation)}</div>
                </div>`
              )
              .join('');
          } else {
            mistakesEl.innerHTML = `<p style="color:var(--text-muted); font-size:0.88rem;">${escapeHtml(t('noMistakes'))}</p>`;
          }

          resultsEl.style.display = 'block';
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          runBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('analyzeBtn');
        }
      });

      root.querySelector('#an-clear-btn').addEventListener('click', () => {
        inputEl.value = '';
        errBox.style.display = 'none';
        resultsEl.style.display = 'none';
      });
    }
  });
})();
