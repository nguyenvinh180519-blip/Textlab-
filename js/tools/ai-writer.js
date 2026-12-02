(function () {
  'use strict';

  const { registerTool, t, countWords, showToast, copyText, downloadTxt, postAiJson } = window.TextLabApp;

  const WRITING_TYPES = [
    'Essay',
    'Paragraph',
    'Descriptive Paragraph',
    'Narrative Paragraph',
    'Opinion Essay',
    'Argumentative Essay',
    'Discussion Essay',
    'Letter',
    'Email',
    'Blog Post',
    'Story',
    'Academic Writing'
  ];

  const LANGUAGES = [
    'English',
    'Vietnamese',
    'Chinese',
    'Japanese',
    'Korean',
    'Russian',
    'Spanish',
    'French',
    'German'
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

  const TONES = [
    'Natural',
    'Formal',
    'Informal',
    'Academic',
    'Creative',
    'Persuasive',
    'Professional'
  ];

  const optionsHtml = (arr, def) =>
    arr.map((v) => `<option value="${v}" ${v === def ? 'selected' : ''}>${v}</option>`).join('');

  registerTool({
    id: 'ai-writer',
    categoryKey: 'catWriting',
    navKey: 'navWriter',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="writerTitle">AI Writing Generator</h2>
          <p class="tool-subtitle" data-i18n="writerSub"></p>
        </div>

        <div class="panel-card">
          <div class="form-grid">
            <div class="form-group full-span">
              <label class="form-label" for="aw-topic" data-i18n="writerTopic">Writing Topic / Subject</label>
              <input id="aw-topic" type="text" class="custom-input" data-i18n-placeholder="writerTopicPh">
            </div>

            <div class="form-group">
              <label class="form-label" for="aw-type" data-i18n="writerType">Writing Type</label>
              <select id="aw-type" class="custom-select">${optionsHtml(WRITING_TYPES, 'Essay')}</select>
            </div>

            <div class="form-group">
              <label class="form-label" for="aw-wordcount" data-i18n="writerWordCount">Required Word Count</label>
              <input id="aw-wordcount" type="number" min="10" max="5000" step="1" value="250" class="custom-input" placeholder="e.g. 150, 300, 1000">
            </div>

            <div class="form-group">
              <label class="form-label" for="aw-language" data-i18n="writerLanguage">Writing Language</label>
              <select id="aw-language" class="custom-select">${optionsHtml(LANGUAGES, 'English')}</select>
            </div>

            <div class="form-group">
              <label class="form-label" for="aw-level" data-i18n="writerLevel">Writing Level</label>
              <select id="aw-level" class="custom-select">${optionsHtml(LEVELS, 'Intermediate (B1)')}</select>
            </div>

            <div class="form-group">
              <label class="form-label" for="aw-tone" data-i18n="writerTone">Tone</label>
              <select id="aw-tone" class="custom-select">${optionsHtml(TONES, 'Natural')}</select>
            </div>

            <div class="form-group full-span">
              <label class="form-label" for="aw-instructions" data-i18n="writerInstructions">Additional Instructions (Optional)</label>
              <textarea id="aw-instructions" class="custom-textarea sm" data-i18n-placeholder="writerInstructionsPh"></textarea>
            </div>
          </div>

          <div class="panel-footer-bar">
            <div class="panel-actions">
              <button id="aw-generate-btn" class="btn btn-primary">
                <span id="aw-spinner" class="spinner" style="display:none;"></span>
                <span id="aw-generate-text" data-i18n="generateBtn">Generate Writing</span>
              </button>
              <button id="aw-regenerate-btn" class="btn btn-secondary" disabled>
                <span data-i18n="regenerateBtn">Regenerate</span>
              </button>
            </div>
            <button id="aw-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
          </div>
        </div>

        <div id="aw-error" class="alert-banner error" style="display:none;"></div>

        <div class="panel-card">
          <div class="panel-header">
            <div class="panel-title-group">
              <span class="panel-title" data-i18n="generatedResult">Generated Content (Editable)</span>
              <span class="badge-pill" id="aw-actual-count">0 words</span>
            </div>
            <div class="panel-actions">
              <button id="aw-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
              <button id="aw-download-btn" class="btn btn-secondary"><span data-i18n="downloadTxt">Download TXT</span></button>
            </div>
          </div>
          <textarea id="aw-output" class="custom-textarea lg"></textarea>
        </div>
      `;
    },

    bind(root) {
      const topicEl = root.querySelector('#aw-topic');
      const typeEl = root.querySelector('#aw-type');
      const wordCountEl = root.querySelector('#aw-wordcount');
      const langEl = root.querySelector('#aw-language');
      const levelEl = root.querySelector('#aw-level');
      const toneEl = root.querySelector('#aw-tone');
      const instEl = root.querySelector('#aw-instructions');
      const genBtn = root.querySelector('#aw-generate-btn');
      const regenBtn = root.querySelector('#aw-regenerate-btn');
      const clearBtn = root.querySelector('#aw-clear-btn');
      const spinner = root.querySelector('#aw-spinner');
      const genText = root.querySelector('#aw-generate-text');
      const errBox = root.querySelector('#aw-error');
      const outputEl = root.querySelector('#aw-output');
      const countBadge = root.querySelector('#aw-actual-count');

      const updateCount = () => {
        const words = countWords(outputEl.value);
        countBadge.textContent = `${words} ${t('wordsLabel')}`;
      };

      outputEl.addEventListener('input', updateCount);

      const generate = async () => {
        errBox.style.display = 'none';
        const topic = topicEl.value.trim();
        const wordCount = Number(wordCountEl.value);

        if (!topic) {
          showToast(t('errEmptyInput'), 'error');
          topicEl.focus();
          return;
        }
        if (!Number.isFinite(wordCount) || wordCount < 10 || wordCount > 5000) {
          errBox.textContent = 'Word count must be between 10 and 5000.';
          errBox.style.display = 'flex';
          return;
        }

        genBtn.disabled = true;
        regenBtn.disabled = true;
        spinner.style.display = 'inline-block';
        genText.textContent = t('generating');

        try {
          const data = await postAiJson('/api/ai/generate', {
            topic,
            writingType: typeEl.value,
            wordCount,
            language: langEl.value,
            level: levelEl.value,
            tone: toneEl.value,
            instructions: instEl.value.trim()
          });
          outputEl.value = data.content || '';
          updateCount();
          regenBtn.disabled = false;
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          genBtn.disabled = false;
          spinner.style.display = 'none';
          genText.textContent = t('generateBtn');
        }
      };

      genBtn.addEventListener('click', generate);
      regenBtn.addEventListener('click', generate);

      clearBtn.addEventListener('click', () => {
        topicEl.value = '';
        instEl.value = '';
        outputEl.value = '';
        errBox.style.display = 'none';
        regenBtn.disabled = true;
        updateCount();
      });

      root.querySelector('#aw-copy-btn').addEventListener('click', () => copyText(outputEl.value));
      root.querySelector('#aw-download-btn').addEventListener('click', () => {
        const slug = (topicEl.value.trim() || 'textlab-writing').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
        downloadTxt(`${slug}.txt`, outputEl.value);
      });

      updateCount();
    }
  });
})();
