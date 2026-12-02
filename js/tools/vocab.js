(function () {
  'use strict';

  const { registerTool, t, escapeHtml, showToast, postAiJson } = window.TextLabApp;

  const DECK_KEY = 'textlab_vocab_deck_v2';

  function loadDeck() {
    try {
      const raw = localStorage.getItem(DECK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveDeck(deck) {
    localStorage.setItem(DECK_KEY, JSON.stringify(deck));
  }

  registerTool({
    id: 'vocab',
    categoryKey: 'catLearning',
    navKey: 'navVocab',

    render() {
      return `
        <div class="tool-header">
          <h2 class="tool-heading" data-i18n="vocabTitle">Vocabulary Builder</h2>
          <p class="tool-subtitle" data-i18n="vocabSub"></p>
        </div>

        <div style="margin-bottom:1.25rem;">
          <div class="mode-pills">
            <button class="mode-pill-btn active" data-vtab="lookup" data-i18n="vocabTabLookup">Word Lookup</button>
            <button class="mode-pill-btn" data-vtab="flashcards" data-i18n="vocabTabFlashcards">Flashcard Deck</button>
            <button class="mode-pill-btn" data-vtab="quiz" data-i18n="vocabTabQuiz">Vocabulary Quiz</button>
          </div>
        </div>

        <!-- Sub-view 1: Lookup -->
        <div id="vocab-view-lookup">
          <div class="panel-card" style="display:flex; gap:0.75rem; flex-wrap:wrap;">
            <input id="vb-word-input" type="text" class="custom-input" style="flex:1; min-width:220px;" data-i18n-placeholder="vocabInputPh">
            <button id="vb-lookup-btn" class="btn btn-primary">
              <span id="vb-spinner" class="spinner" style="display:none;"></span>
              <span id="vb-btn-text" data-i18n="lookupBtn">Look Up</span>
            </button>
          </div>

          <div id="vb-error" class="alert-banner error" style="display:none;"></div>

          <div id="vb-result-card" class="panel-card" style="display:none;">
            <div class="panel-header">
              <div class="panel-title-group" style="flex-wrap:wrap;">
                <h3 id="vb-res-word" style="font-size:1.35rem; color:#fff;"></h3>
                <span id="vb-res-ipa" class="badge-pill"></span>
                <span id="vb-res-pos" class="badge-pill amber"></span>
              </div>
              <button id="vb-save-btn" class="btn btn-secondary"><span data-i18n="saveFlashcard">Save to Flashcards</span></button>
            </div>

            <div class="grid-2" style="margin-bottom:1rem;">
              <div>
                <div class="form-label" data-i18n="vietMeaning">Vietnamese Meaning</div>
                <p id="vb-res-vi" style="font-size:1.05rem; font-weight:600; color:#6ee7b7; margin-top:0.25rem;"></p>
              </div>
              <div>
                <div class="form-label" data-i18n="definition">Definition</div>
                <p id="vb-res-def" style="color:var(--text-main); margin-top:0.25rem;"></p>
              </div>
            </div>

            <div class="grid-2" style="margin-bottom:1rem;">
              <div>
                <div class="form-label" style="margin-bottom:0.4rem;" data-i18n="synonyms">Synonyms</div>
                <div id="vb-res-syn" class="tag-list"></div>
              </div>
              <div>
                <div class="form-label" style="margin-bottom:0.4rem;" data-i18n="antonyms">Antonyms</div>
                <div id="vb-res-ant" class="tag-list"></div>
              </div>
            </div>

            <div style="margin-bottom:1rem;">
              <div class="form-label" style="margin-bottom:0.4rem;" data-i18n="collocations">Common Collocations</div>
              <div id="vb-res-col" class="tag-list"></div>
            </div>

            <div>
              <div class="form-label" style="margin-bottom:0.4rem;" data-i18n="examples">Example Sentences</div>
              <div id="vb-res-ex"></div>
            </div>
          </div>
        </div>

        <!-- Sub-view 2: Flashcards -->
        <div id="vocab-view-flashcards" style="display:none;">
          <div class="panel-card">
            <div class="panel-header">
              <span class="panel-title" id="fc-counter">0 / 0</span>
              <div class="panel-actions">
                <button id="fc-shuffle-btn" class="btn btn-ghost"><span data-i18n="shuffleCards">Shuffle</span></button>
                <button id="fc-remove-btn" class="btn btn-ghost"><span data-i18n="removeCard">Remove Card</span></button>
              </div>
            </div>

            <div id="fc-card" class="flashcard-box" tabindex="0" role="button">
              <div id="fc-front">
                <div class="flashcard-word" id="fc-word">Empty Deck</div>
                <div class="flashcard-ipa" id="fc-ipa"></div>
              </div>
              <div id="fc-back" style="display:none;">
                <div style="font-size:1.25rem; font-weight:700; color:#6ee7b7; margin-bottom:0.5rem;" id="fc-vi"></div>
                <div style="font-size:0.92rem; color:var(--text-main); max-width:540px; margin-bottom:0.5rem;" id="fc-def"></div>
                <div style="font-size:0.84rem; color:var(--text-muted); font-style:italic;" id="fc-ex"></div>
              </div>
              <div class="flashcard-hint" data-i18n="flipHint">Click card to flip</div>
            </div>

            <div class="panel-footer-bar">
              <button id="fc-prev-btn" class="btn btn-secondary"><span data-i18n="prevCard">Previous</span></button>
              <button id="fc-next-btn" class="btn btn-primary"><span data-i18n="nextCard">Next</span></button>
            </div>
          </div>
        </div>

        <!-- Sub-view 3: Quiz -->
        <div id="vocab-view-quiz" style="display:none;">
          <div class="panel-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
            <span class="panel-title" data-i18n="vocabTabQuiz">Vocabulary Quiz</span>
            <button id="vq-gen-btn" class="btn btn-primary">
              <span id="vq-spinner" class="spinner" style="display:none;"></span>
              <span id="vq-btn-text" data-i18n="generateQuizBtn">Generate Quiz</span>
            </button>
          </div>
          <div id="vq-error" class="alert-banner error" style="display:none;"></div>
          <div id="vq-list"></div>
        </div>
      `;
    },

    bind(root) {
      let currentEntry = null;
      let deck = loadDeck();
      let fcIndex = 0;
      let fcFlipped = false;

      const views = {
        lookup: root.querySelector('#vocab-view-lookup'),
        flashcards: root.querySelector('#vocab-view-flashcards'),
        quiz: root.querySelector('#vocab-view-quiz')
      };

      const renderFlashcard = () => {
        const counter = root.querySelector('#fc-counter');
        const front = root.querySelector('#fc-front');
        const back = root.querySelector('#fc-back');
        if (deck.length === 0) {
          counter.textContent = '0 / 0';
          root.querySelector('#fc-word').textContent = 'No saved flashcards yet';
          root.querySelector('#fc-ipa').textContent = 'Look up a word and click "Save to Flashcards"';
          front.style.display = 'block';
          back.style.display = 'none';
          return;
        }
        fcIndex = ((fcIndex % deck.length) + deck.length) % deck.length;
        const item = deck[fcIndex];
        counter.textContent = `${fcIndex + 1} / ${deck.length}`;
        root.querySelector('#fc-word').textContent = item.word || '';
        root.querySelector('#fc-ipa').textContent = item.ipa || '';
        root.querySelector('#fc-vi').textContent = item.vietnameseMeaning || '';
        root.querySelector('#fc-def').textContent = item.definition || '';
        const firstEx = item.examples?.[0];
        root.querySelector('#fc-ex').textContent = firstEx ? `"${firstEx.en}"` : '';

        front.style.display = fcFlipped ? 'none' : 'block';
        back.style.display = fcFlipped ? 'block' : 'none';
      };

      root.querySelectorAll('[data-vtab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          root.querySelectorAll('[data-vtab]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          Object.entries(views).forEach(([k, el]) => {
            el.style.display = k === btn.dataset.vtab ? 'block' : 'none';
          });
          if (btn.dataset.vtab === 'flashcards') {
            fcFlipped = false;
            renderFlashcard();
          }
        });
      });

      const wordInput = root.querySelector('#vb-word-input');
      const lookupBtn = root.querySelector('#vb-lookup-btn');
      const spinner = root.querySelector('#vb-spinner');
      const btnText = root.querySelector('#vb-btn-text');
      const errBox = root.querySelector('#vb-error');
      const resCard = root.querySelector('#vb-result-card');

      const renderTags = (el, items) => {
        el.innerHTML = (items || []).length
          ? items.map((s) => `<span class="tag-chip">${escapeHtml(s)}</span>`).join('')
          : '<span class="char-badge">—</span>';
      };

      const runLookup = async () => {
        errBox.style.display = 'none';
        const word = wordInput.value.trim();
        if (!word) {
          showToast(t('errEmptyInput'), 'error');
          wordInput.focus();
          return;
        }
        lookupBtn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = t('lookingUp');

        try {
          const d = await postAiJson('/api/ai/vocab', { word });
          currentEntry = d;
          root.querySelector('#vb-res-word').textContent = d.word || word;
          root.querySelector('#vb-res-ipa').textContent = d.ipa || '';
          root.querySelector('#vb-res-pos').textContent = d.partOfSpeech || '';
          root.querySelector('#vb-res-vi').textContent = d.vietnameseMeaning || '';
          root.querySelector('#vb-res-def').textContent = d.definition || '';
          renderTags(root.querySelector('#vb-res-syn'), d.synonyms);
          renderTags(root.querySelector('#vb-res-ant'), d.antonyms);
          renderTags(root.querySelector('#vb-res-col'), d.collocations);

          root.querySelector('#vb-res-ex').innerHTML = (d.examples || [])
            .map(
              (ex) => `
              <div class="mistake-item">
                <div style="color:#fff;">${escapeHtml(ex.en)}</div>
                <div style="color:var(--text-muted); font-size:0.84rem;">${escapeHtml(ex.vi)}</div>
              </div>`
            )
            .join('');
          resCard.style.display = 'block';
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          lookupBtn.disabled = false;
          spinner.style.display = 'none';
          btnText.textContent = t('lookupBtn');
        }
      };

      lookupBtn.addEventListener('click', runLookup);
      wordInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') runLookup();
      });

      root.querySelector('#vb-save-btn').addEventListener('click', () => {
        if (!currentEntry) return;
        const exists = deck.some((item) => item.word.toLowerCase() === currentEntry.word.toLowerCase());
        if (!exists) {
          deck.unshift(currentEntry);
          saveDeck(deck);
        }
        showToast(t('savedDeck'), 'success');
      });

      root.querySelector('#fc-card').addEventListener('click', () => {
        if (deck.length === 0) return;
        fcFlipped = !fcFlipped;
        renderFlashcard();
      });

      root.querySelector('#fc-prev-btn').addEventListener('click', () => {
        fcIndex--;
        fcFlipped = false;
        renderFlashcard();
      });

      root.querySelector('#fc-next-btn').addEventListener('click', () => {
        fcIndex++;
        fcFlipped = false;
        renderFlashcard();
      });

      root.querySelector('#fc-shuffle-btn').addEventListener('click', () => {
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        saveDeck(deck);
        fcIndex = 0;
        fcFlipped = false;
        renderFlashcard();
      });

      root.querySelector('#fc-remove-btn').addEventListener('click', () => {
        if (deck.length === 0) return;
        deck.splice(fcIndex, 1);
        saveDeck(deck);
        fcFlipped = false;
        renderFlashcard();
      });

      // Quiz
      const vqBtn = root.querySelector('#vq-gen-btn');
      const vqSpinner = root.querySelector('#vq-spinner');
      const vqText = root.querySelector('#vq-btn-text');
      const vqErr = root.querySelector('#vq-error');
      const vqList = root.querySelector('#vq-list');

      vqBtn.addEventListener('click', async () => {
        vqErr.style.display = 'none';
        const words = deck.map((d) => d.word);
        const fallback = currentEntry?.word || wordInput.value.trim();

        vqBtn.disabled = true;
        vqSpinner.style.display = 'inline-block';
        vqText.textContent = t('generatingQuiz');

        try {
          const data = await postAiJson('/api/ai/vocab-quiz', {
            words,
            word: fallback
          });
          const questions = data.questions || [];
          vqList.innerHTML = questions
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
                <div class="vq-exp" style="display:none; margin-top:0.65rem; font-size:0.84rem; color:var(--text-muted);"></div>
              </div>`
            )
            .join('');

          vqList.querySelectorAll('.quiz-question-card').forEach((card) => {
            const qi = Number(card.dataset.qi);
            const q = questions[qi];
            const btns = card.querySelectorAll('.quiz-option-btn');
            const expEl = card.querySelector('.vq-exp');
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
        } catch (err) {
          vqErr.textContent = err.message;
          vqErr.style.display = 'flex';
          showToast(err.message, 'error');
        } finally {
          vqBtn.disabled = false;
          vqSpinner.style.display = 'none';
          vqText.textContent = t('generateQuizBtn');
        }
      });

      renderFlashcard();
    }
  });
})();
