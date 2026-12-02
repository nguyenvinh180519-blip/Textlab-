# TextLab 2.0 — AI Writing & Language Toolkit

TextLab 2.0 is a minimalist, dark-themed, bilingual (English / Vietnamese) web platform combining everyday language utilities with OpenAI-powered writing and learning tools.

---

## ✨ Features

### Language Tools
1. **Language Translator** — Multilingual translation via MyMemory API with automatic chunking for long texts, language swap (`⇄`), and `Ctrl + Enter` shortcut.
2. **Word & Character Counter** — Real-time word, character, character-without-spaces, sentence, paragraph, reading/speaking time stats, plus quick case transformations.
3. **Morse Code Converter** — Bidirectional Text ↔ International Morse code with Vietnamese diacritic normalization, Web Audio beep synthesizer, validation warnings, and reference chart.

### AI Writing Tools (OpenAI API)
4. **AI Writing Generator** — Generate essays, paragraphs, letters, emails, blog posts, stories, and academic writing with any custom word count, 9 languages, CEFR/proficiency levels, and tones. Includes live word count, editability, regenerate, Copy, and Download TXT.
5. **AI Text Improver** — Side-by-side comparison with 7 modes (Grammar Correction, Vocabulary Enhancement, Rewrite, Expand Text, Summarize, Make It More Natural, Academic Improvement).
6. **Sentence Rewriter** — Generate multiple alternative phrasings in 7 styles, each with a nuance note and Copy button.
7. **Text Summarizer** — Summarize long documents in Very Short, Short, Medium, or Detailed lengths across multiple output languages without inventing facts.

### Learning Tools (OpenAI API)
8. **AI Paragraph Analyzer** — Evaluates grammar, vocabulary, sentence structure, coherence & cohesion, strengths, weaknesses, detected mistakes, overall score (0–100), and estimated CEFR level (A1–C2).
9. **Vocabulary Builder** — English-to-Vietnamese lookup with IPA, definitions, synonyms, antonyms, collocations, examples, local Flashcard Deck mode, and interactive Vocabulary Quizzes.
10. **AI Study Assistant** — Explains grammar/vocabulary, generates writing exercises, reading comprehension, multiple-choice quizzes, sample essays, and assignment feedback.

---

## 🗂️ Project Structure

```text
textlab-website/
├── server.js                 # Node.js HTTP server + secure OpenAI API proxy
├── package.json              # Scripts & metadata
├── .env.example              # Environment variable template
├── tests/
│   └── server.test.js        # Automated backend & API tests
└── public/
    ├── index.html            # Responsive sidebar + workspace shell
    ├── css/styles.css        # Linear/Vercel dark slate theme
    └── js/
        ├── i18n.js           # English & Vietnamese localization
        ├── app.js            # Router, state, toast, API client
        └── tools/            # Modular tool scripts (10 tools)
```

---

## 🚀 Setup & Running Locally

### 1. Configure Environment Variables
Copy `.env.example` to `.env` and add your OpenAI API key:
```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
PORT=3000
```
> **Security Note:** `OPENAI_API_KEY` is read exclusively by `server.js` on the backend and is never exposed to frontend JavaScript.

### 2. Start the Server
```bash
node server.js
```
Then open `http://localhost:3000` in your browser.

### 3. Run Automated Tests
```bash
node --test tests/server.test.js
```
