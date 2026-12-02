(function () {
  'use strict';

  const { registerTool, t, countWords, copyText } = window.TextLabApp;

  registerTool({
    id: 'counter',
    categoryKey: 'catLanguage',
    navKey: 'navCounter',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="counterTitle">Word &amp; Character Counter</h2>
          <p class="tool-subtitle" data-i18n="counterSub"></p>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label" data-i18n="totalWords">Total Words</div>
            <div class="stat-value" id="val-words">0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label" data-i18n="totalChars">Total Characters</div>
            <div class="stat-value" id="val-chars">0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label" data-i18n="charsNoSpace">Chars (no spaces)</div>
            <div class="stat-value" id="val-chars-nospace">0</div>
          </div>
          <div class="stat-card">
            <div class="stat-label" data-i18n="estimatedSentences">Estimated Sentences</div>
            <div class="stat-value" id="val-sentences">0</div>
          </div>
        </div>

        <div class="secondary-stats-bar">
          <div><span data-i18n="paragraphs">Paragraphs:</span><span class="sec-stat-val" id="val-paragraphs">0</span></div>
          <div><span data-i18n="estReadTime">Est. Reading Time:</span><span class="sec-stat-val" id="val-read-time">0s</span></div>
          <div><span data-i18n="estSpeakTime">Est. Speaking Time:</span><span class="sec-stat-val" id="val-speak-time">0s</span></div>
        </div>

        <div class="panel-card">
          <div class="panel-header">
            <span class="panel-title" data-i18n="contentEditor">Content Editor</span>
            <div class="panel-actions">
              <button id="cnt-sample-btn" class="btn btn-ghost"><span data-i18n="sample">Sample</span></button>
              <button id="cnt-copy-btn" class="btn btn-ghost"><span data-i18n="copy">Copy</span></button>
              <button id="cnt-clear-btn" class="btn btn-ghost"><span data-i18n="clear">Clear</span></button>
            </div>
          </div>
          <textarea id="cnt-text-input" class="custom-textarea lg" data-i18n-placeholder="counterPlaceholder"></textarea>
          <div class="quick-transforms">
            <span class="char-badge" data-i18n="quickActions">Quick Actions:</span>
            <button id="btn-trans-upper" class="btn btn-ghost" data-i18n="uppercase">UPPERCASE</button>
            <button id="btn-trans-lower" class="btn btn-ghost" data-i18n="lowercase">lowercase</button>
            <button id="btn-trans-title" class="btn btn-ghost" data-i18n="titlecase">Title Case</button>
            <button id="btn-trans-sentence" class="btn btn-ghost" data-i18n="sentencecase">Sentence case</button>
            <button id="btn-trans-clean" class="btn btn-ghost" data-i18n="cleanSpaces">Clean Whitespace</button>
          </div>
        </div>
      `;
    },

    bind(root) {
      const input = root.querySelector('#cnt-text-input');
      const valWords = root.querySelector('#val-words');
      const valChars = root.querySelector('#val-chars');
      const valNoSpace = root.querySelector('#val-chars-nospace');
      const valSentences = root.querySelector('#val-sentences');
      const valParagraphs = root.querySelector('#val-paragraphs');
      const valRead = root.querySelector('#val-read-time');
      const valSpeak = root.querySelector('#val-speak-time');

      const formatDur = (sec) => {
        if (sec < 60) return `${sec}s`;
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return s > 0 ? `${m}m ${s}s` : `${m}m`;
      };

      const update = () => {
        const text = input.value;
        const trimmed = text.trim();
        const words = countWords(text);
        const chars = [...text].length;
        const noSpace = [...text.replace(/\s/g, '')].length;
        const sentences = trimmed
          ? (trimmed.match(/[^.!?\n]+[.!?]+(\s|$)|[^.!?\n]+$/g) || []).filter((s) => s.trim().length > 0).length
          : 0;
        const paragraphs = trimmed
          ? text.split(/\n+/).filter((p) => p.trim().length > 0).length
          : 0;

        valWords.textContent = words.toLocaleString();
        valChars.textContent = chars.toLocaleString();
        valNoSpace.textContent = noSpace.toLocaleString();
        valSentences.textContent = sentences.toLocaleString();
        valParagraphs.textContent = paragraphs.toLocaleString();
        valRead.textContent = formatDur(Math.ceil((words / 200) * 60));
        valSpeak.textContent = formatDur(Math.ceil((words / 130) * 60));
      };

      input.addEventListener('input', update);

      root.querySelector('#cnt-sample-btn').addEventListener('click', () => {
        input.value = t('sampleCounter');
        update();
        input.focus();
      });

      root.querySelector('#cnt-clear-btn').addEventListener('click', () => {
        input.value = '';
        update();
        input.focus();
      });

      root.querySelector('#cnt-copy-btn').addEventListener('click', () => copyText(input.value));

      root.querySelector('#btn-trans-upper').addEventListener('click', () => {
        input.value = input.value.toUpperCase();
        update();
      });
      root.querySelector('#btn-trans-lower').addEventListener('click', () => {
        input.value = input.value.toLowerCase();
        update();
      });
      root.querySelector('#btn-trans-title').addEventListener('click', () => {
        input.value = input.value.toLowerCase().replace(/(?:^|\s|\b)\p{L}/gu, (c) => c.toUpperCase());
        update();
      });
      root.querySelector('#btn-trans-sentence').addEventListener('click', () => {
        input.value = input.value
          .toLowerCase()
          .replace(/(^\s*|\.\s*|\?\s*|!\s*|\n\s*)(\p{L})/gu, (m, p1, p2) => p1 + p2.toUpperCase());
        update();
      });
      root.querySelector('#btn-trans-clean').addEventListener('click', () => {
        input.value = input.value.replace(/[ \t]+/g, ' ').replace(/\n\s*\n/g, '\n\n').trim();
        update();
      });
    }
  });
})();
