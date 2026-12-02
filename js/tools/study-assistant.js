(function () {
  'use strict';

  const { registerTool, t, escapeHtml, showToast, copyText, postAiJson } = window.TextLabApp;

  const STUDY_MODES = [
    'Explain English grammar',
    'Explain difficult vocabulary',
    'Generate writing exercises',
    'Create reading comprehension questions',
    'Generate multiple-choice quizzes',
    'Provide answers and explanations',
    'Generate sample essays for learning',
    'Give feedback on writing assignments'
  ];

  const LEVELS = [
    'Beginner',
    'Elementary (A1)',
    'Pre-intermediate (A2)',
    'Intermediate (B1)',
    'Upper-intermediate (B2)',
    'Advanced (C1)',
    'Academic'
  ];

  registerTool({
    id: 'study-assistant',
    categoryKey: 'catLearning',
    navKey: 'navStudy',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="studyTitle">AI Study Assistant</h2>
          <p class="tool-subtitle" data-i18n="studySub"></p>
        </div>

        <div class="panel-card">
          <div class="form-grid">
            <div class="form-group" style="grid-column: span 2;">
              <label class="form-label" for="sa-mode" data-i18n="studyMode">Assistant Mode</label>
              <select id="sa-mode" class="custom-select">
                ${STUDY_MODES.map((m) => `<option value="${m}">${m}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="sa-level" data-i18n="studyLevel">Learner Level</label>
              <select id="sa-level" class="custom-select">
                ${LEVELS.map((l) => `<option value="${l}" ${l === 'Intermediate (B1)' ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </div>

            <div class="form-group full-span">
              <label class="form-label" for="sa-prompt" data-i18n="studyTopic">Topic, Question, or Prompt</label>
              <textarea id="sa-prompt" class="custom-textarea sm" data-i18n-placeholder="studyTopicPh"></textarea>
            </div>

            <div class="form-group full-span">
              <label class="form-label" for="sa-context" data-i18n="studyContext">Passage or Student Writing (Optional)</label>
              <textarea id="sa-context" class="custom-textarea sm" data-i18n-placeholder="studyContextPh"></textarea>
            </div>
          </div>

          <div class="panel-footer-bar">
            <button id="sa-run-btn" class="btn btn-primary">
              <span id="sa-spinner" class="spinner" style="display:none;"></span>
              <span id="sa-btn-text" data-i18n="askAssistantBtn">Ask AI Assistant</span>
            </button>
            <button id="sa-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
          </div>
        </div>

        <div id="sa-error" class="alert-banner error" style="display:none;"></div>

        <div id="sa-result-card" class="panel-card" style="display:none;">
          <div class="panel-header">
            <span class="panel-title" id="sa-res-title"></span>
            <button id="sa-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
          </div>
          <div id="sa-res-content" class="formatted-output"></div>
          <div id="sa-quiz-wrap" style="margin-top:1.25rem;"></div>
        </div>
      `;
    },

    bind(root) {
      const modeEl = root.querySelector('#sa-mode');
      const levelEl = root.querySelector('#sa-level');
      const promptEl = root.querySelector('#sa-prompt');
      const contextEl = root.querySelector('#sa-context');
      const runBtn = root.querySelector('#sa-run-btn');
      const spinner = root.querySelector('#sa-spinner');
      const btnText = root.querySelector('#sa-btn-text');
      const errBox = root.querySelector('#sa-error');
      const resCard = root.querySelector('#sa-result-card');
      const resTitle = root.querySelector('#sa-res-title');
      const resContent = root.querySelector('#sa-res-content');
      const quizWrap = root.querySelector('#sa-quiz-wrap');

      runBtn.addEventListener('click', async () => {
        errBox.style.display = 'none';
        const prompt = promptEl.value.trim();
        if (!prompt) {
          showToast(t('errEmptyInput'), 'error');
          promptEl.focus();
          return;
        }

        runBtn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = t('thinking');

        try {
          const data = await postAiJson('/api/ai/study', {
            mode: modeEl.value,
            level: levelEl.value,
            prompt,
            contextText: contextEl.value.trim()
          });

          resTitle.textContent = data.title || modeEl.value;
          resContent.textContent = data.content || '';

          const questions = data.quizQuestions || [];
          if (questions.length > 0) {
            quizWrap.innerHTML = questions
              .map(
                (q, qi) => `
                <div class="quiz-question-card" data-qi="${qi}">
                  <div style="font-weight:600; color:#fff;">${qi + 1}. ${escapeHtml(q.question)}</div>
                  <div class="quiz-options">
                    ${(q.options || [])
                      .map(
                        (opt, oi) =>
                          `<button class="quiz-option-btn" data-oi="${oi}">${escapeHtml(opt)}</button>`
                      )
                      .join('')}
                  </div>
                  <div class="sa-exp" style="display:none; margin-top:0.65rem; font-size:0.84rem; color:var(--text-muted);"></div>
                </div>`
              )
              .join('');

            quizWrap.querySelectorAll('.quiz-question-card').forEach((card) => {
              const qi = Number(card.dataset.qi);
              const q = questions[qi];
              const btns = card.querySelectorAll('.quiz-option-btn');
              const expEl = card.querySelector('.sa-exp');
              btns.forEach((b) => {
                b.addEventListener('click', () => {
                  const chosen = Number(b.dataset.oi);
                  btns.forEach((x) => (x.disabled = true));
                  btns[q.correctIndex]?.classList.add('correct');
                  if (chosen !== q.correctIndex) b.classList.add('wrong');
                  expEl.textContent = q.explanation || '';
                  expEl.style.display = 'block';
                });
              });
            });
          } else {
            quizWrap.innerHTML = '';
          }

          resCard.style.display = 'block';
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          runBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('askAssistantBtn');
        }
      });

      root.querySelector('#sa-clear-btn').addEventListener('click', () => {
        promptEl.value = '';
        contextEl.value = '';
        errBox.style.display = 'none';
        resCard.style.display = 'none';
      });

      root.querySelector('#sa-copy-btn').addEventListener('click', () => copyText(resContent.textContent));
    }
  });
})();
