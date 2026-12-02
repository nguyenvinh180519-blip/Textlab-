'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

/**
 * Load environment variables from a .env file if present.
 * Existing process.env values take precedence.
 */
function loadEnv(envPath = path.join(__dirname, '.env')) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnv();

const PUBLIC_DIR = __dirname;
const BLOCKED_STATIC_PREFIXES = ['/server.js', '/package.json', '/.env', '/tests/', '/.git', '/README.md', '/.gitignore'];
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

class AppError extends Error {
  constructor(message, status = 400, code = 'BAD_REQUEST') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function countWords(text) {
  if (!text || typeof text !== 'string') return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const matches = trimmed.match(/[\p{Letter}\p{Number}]+/gu);
  return matches ? matches.length : 0;
}

function isAiConfigured() {
  const key = (process.env.OPENAI_API_KEY || '').trim();
  return Boolean(key && key !== 'your_openai_api_key_here');
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new AppError('Request body too large.', 413, 'PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AppError('Invalid JSON request body.', 400, 'INVALID_JSON'));
      }
    });
    req.on('error', () => {
      reject(new AppError('Failed to read request body.', 400, 'READ_ERROR'));
    });
  });
}

function requireNonEmptyString(value, fieldName, maxLength = 25000) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`${fieldName} is required.`, 400, 'VALIDATION_ERROR');
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new AppError(`${fieldName} exceeds maximum length of ${maxLength} characters.`, 400, 'VALIDATION_ERROR');
  }
  return trimmed;
}

async function callOpenAI({
  systemPrompt,
  userPrompt,
  jsonMode = false,
  temperature = 0.7,
  maxTokens = 2000
}) {
  if (!isAiConfigured()) {
    throw new AppError(
      'OpenAI API key is not configured on the server. Set OPENAI_API_KEY in your .env file.',
      503,
      'MISSING_API_KEY'
    );
  }

  const apiKey = process.env.OPENAI_API_KEY.trim();
  const model = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const apiBase = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');

  const payload = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature,
    max_tokens: maxTokens
  };

  if (jsonMode) {
    payload.response_format = { type: 'json_object' };
  }

  let response;
  try {
    response = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new AppError('Unable to reach OpenAI API. Please check server network connectivity.', 502, 'UPSTREAM_NETWORK_ERROR');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new AppError('Received invalid response from OpenAI API.', 502, 'UPSTREAM_INVALID_RESPONSE');
  }

  if (!response.ok) {
    const upstreamMsg = data?.error?.message || `OpenAI API error (${response.status})`;
    if (response.status === 401) {
      throw new AppError('Invalid OpenAI API key configured on server.', 502, 'INVALID_API_KEY');
    }
    if (response.status === 429) {
      throw new AppError('OpenAI API rate limit or quota exceeded. Please try again shortly.', 429, 'RATE_LIMIT');
    }
    throw new AppError(upstreamMsg, 502, 'UPSTREAM_ERROR');
  }

  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new AppError('OpenAI API returned an empty response.', 502, 'EMPTY_RESPONSE');
  }

  if (jsonMode) {
    try {
      return JSON.parse(content);
    } catch {
      const cleaned = content.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      try {
        return JSON.parse(cleaned);
      } catch {
        throw new AppError('AI returned malformed structured output. Please try again.', 502, 'MALFORMED_JSON');
      }
    }
  }

  return content.trim();
}

function getUiLanguageName(uiLang) {
  return uiLang === 'vi' ? 'Vietnamese' : 'English';
}

/* ============================================================================
   API Route Handlers
   ============================================================================ */

async function handleGenerate(body) {
  const topic = requireNonEmptyString(body.topic, 'Writing topic', 1000);
  const writingType = requireNonEmptyString(body.writingType || 'Essay', 'Writing type', 100);
  const language = requireNonEmptyString(body.language || 'English', 'Writing language', 100);
  const level = requireNonEmptyString(body.level || 'Intermediate (B1)', 'Writing level', 100);
  const tone = requireNonEmptyString(body.tone || 'Natural', 'Tone', 100);
  const instructions = typeof body.instructions === 'string' ? body.instructions.trim().slice(0, 2000) : '';

  const wordCount = Number(body.wordCount);
  if (!Number.isFinite(wordCount) || wordCount < 10 || wordCount > 5000) {
    throw new AppError('Required word count must be a number between 10 and 5000.', 400, 'VALIDATION_ERROR');
  }
  const targetWords = Math.round(wordCount);

  const systemPrompt = [
    'You are an expert multilingual writer and educator.',
    'Write original, coherent, engaging, and strictly on-topic content.',
    'Follow the user specifications precisely, especially the target word count, language, CEFR/proficiency level, writing type, and tone.',
    'Output ONLY the generated text itself—no preamble, no meta-commentary, no word-count label at the end.'
  ].join(' ');

  const userPrompt = [
    `Topic: ${topic}`,
    `Writing Type: ${writingType}`,
    `Target Word Count: approximately ${targetWords} words (aim as close to ${targetWords} words as possible, within ±5%).`,
    `Language: ${language}`,
    `Proficiency / Writing Level: ${level}`,
    `Tone: ${tone}`,
    instructions ? `Additional Instructions: ${instructions}` : ''
  ].filter(Boolean).join('\n');

  const estimatedTokens = Math.min(4096, Math.max(400, Math.ceil(targetWords * 2.4)));
  const content = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: false,
    temperature: 0.75,
    maxTokens: estimatedTokens
  });

  return {
    content,
    actualWordCount: countWords(content),
    targetWordCount: targetWords
  };
}

async function handleImprove(body) {
  const text = requireNonEmptyString(body.text, 'Source text', 15000);
  const mode = requireNonEmptyString(body.mode || 'Grammar Correction', 'Improvement mode', 100);
  const explanationLang = getUiLanguageName(body.uiLang);

  const systemPrompt = [
    'You are a professional editor and writing coach.',
    'Improve the user text according to the selected mode while preserving the original meaning and facts.',
    'Return valid JSON with exact keys: "improvedText" (string, in the same language as the input text) and "changesSummary" (array of 2-5 concise bullet strings in ' + explanationLang + ' explaining the key improvements made).'
  ].join(' ');

  const userPrompt = `Mode: ${mode}\n\nOriginal Text:\n${text}`;

  const result = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.4,
    maxTokens: 2500
  });

  return {
    improvedText: result.improvedText || '',
    changesSummary: Array.isArray(result.changesSummary) ? result.changesSummary : []
  };
}

async function handleAnalyze(body) {
  const text = requireNonEmptyString(body.text, 'Paragraph text', 15000);
  const explanationLang = getUiLanguageName(body.uiLang);
  const actualWords = countWords(text);

  const systemPrompt = [
    'You are an experienced writing assessor and ESL/linguistics coach.',
    `Provide all assessment explanations, strengths, weaknesses, and suggestions in ${explanationLang}.`,
    'Return ONLY valid JSON with these exact keys:',
    '- "overallScore": integer 0-100',
    '- "cefrLevel": string ("A1", "A2", "B1", "B2", "C1", "C2", or "N/A" if not English)',
    '- "grammarAssessment": string',
    '- "vocabularyAssessment": string',
    '- "sentenceStructure": string',
    '- "coherenceCohesion": string',
    '- "strengths": array of strings',
    '- "weaknesses": array of strings',
    '- "suggestedImprovements": array of strings',
    '- "mistakes": array of objects with { "original": string, "correction": string, "explanation": string }'
  ].join('\n');

  const userPrompt = `Analyze this writing sample (${actualWords} words):\n\n${text}`;

  const result = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.3,
    maxTokens: 2200
  });

  return {
    wordCount: actualWords,
    overallScore: Math.max(0, Math.min(100, Number(result.overallScore) || 0)),
    cefrLevel: result.cefrLevel || 'N/A',
    grammarAssessment: result.grammarAssessment || '',
    vocabularyAssessment: result.vocabularyAssessment || '',
    sentenceStructure: result.sentenceStructure || '',
    coherenceCohesion: result.coherenceCohesion || '',
    strengths: Array.isArray(result.strengths) ? result.strengths : [],
    weaknesses: Array.isArray(result.weaknesses) ? result.weaknesses : [],
    suggestedImprovements: Array.isArray(result.suggestedImprovements) ? result.suggestedImprovements : [],
    mistakes: Array.isArray(result.mistakes) ? result.mistakes : []
  };
}

async function handleVocab(body) {
  const word = requireNonEmptyString(body.word, 'English word', 100);
  const explanationLang = getUiLanguageName(body.uiLang);

  const systemPrompt = [
    'You are an expert English-Vietnamese lexicographer and language teacher.',
    'Return ONLY valid JSON for the requested English word or phrase with exact keys:',
    '- "word": string (canonical form)',
    '- "ipa": string (IPA pronunciation, e.g. "/ˈel.ɪ.ɡənt/")',
    '- "partOfSpeech": string (e.g. "adjective", "noun / verb")',
    '- "vietnameseMeaning": string (clear, natural Vietnamese meanings)',
    `- "definition": string (clear definition in ${explanationLang})`,
    '- "synonyms": array of strings (up to 6)',
    '- "antonyms": array of strings (up to 5)',
    '- "collocations": array of strings (4-6 common collocations)',
    '- "examples": array of objects { "en": string, "vi": string } (3 natural example sentences with Vietnamese translations)'
  ].join('\n');

  const userPrompt = `Word/Phrase: ${word}`;

  return callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.3,
    maxTokens: 1200
  });
}

async function handleVocabQuiz(body) {
  const words = Array.isArray(body.words)
    ? body.words.filter((w) => typeof w === 'string' && w.trim()).map((w) => w.trim()).slice(0, 15)
    : [];
  const fallbackWord = typeof body.word === 'string' && body.word.trim() ? body.word.trim() : '';

  if (words.length === 0 && !fallbackWord) {
    throw new AppError('Please look up or save at least one word before generating a quiz.', 400, 'VALIDATION_ERROR');
  }

  const targetList = words.length > 0 ? words : [fallbackWord];
  const explanationLang = getUiLanguageName(body.uiLang);

  const systemPrompt = [
    'You are an English vocabulary teacher.',
    `Create a multiple-choice vocabulary quiz (4-5 questions) testing meaning, usage, or collocation of the given word(s). Explanations should be in ${explanationLang}.`,
    'Return ONLY valid JSON with key "questions": array of { "question": string, "options": array of 4 strings, "correctIndex": integer 0-3, "explanation": string }.'
  ].join('\n');

  const userPrompt = `Generate a quiz for these vocabulary word(s): ${targetList.join(', ')}`;

  const result = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.5,
    maxTokens: 1500
  });

  return {
    questions: Array.isArray(result.questions) ? result.questions : []
  };
}

async function handleRewrite(body) {
  const sentence = requireNonEmptyString(body.sentence, 'Sentence', 2000);
  const style = requireNonEmptyString(body.style || 'More natural', 'Rewrite style', 100);
  const explanationLang = getUiLanguageName(body.uiLang);

  const systemPrompt = [
    'You are an expert writing stylist.',
    'Rewrite the user sentence into 4 distinct, high-quality alternative versions matching the requested style while preserving the core meaning.',
    'Keep each rewritten sentence in the same language as the original sentence.',
    `Provide a brief nuance note for each in ${explanationLang}.`,
    'Return ONLY valid JSON with key "alternatives": array of { "text": string, "note": string }.'
  ].join(' ');

  const userPrompt = `Target Style: ${style}\nOriginal Sentence: ${sentence}`;

  const result = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.7,
    maxTokens: 1200
  });

  return {
    alternatives: Array.isArray(result.alternatives) ? result.alternatives : []
  };
}

async function handleSummarize(body) {
  const text = requireNonEmptyString(body.text, 'Document text', 24000);
  const length = requireNonEmptyString(body.length || 'Medium', 'Summary length', 50);
  const outputLanguage = requireNonEmptyString(body.outputLanguage || 'Same as input', 'Output language', 80);

  const lengthGuide = {
    'Very Short': '1-2 concise sentences capturing only the core thesis.',
    Short: '1 short paragraph (around 50-90 words).',
    Medium: '2-3 well-structured paragraphs (around 120-200 words).',
    Detailed: 'A thorough multi-paragraph summary preserving all major arguments and evidence.'
  }[length] || 'A clear, balanced summary.';

  const systemPrompt = [
    'You are an accurate research and document summarizer.',
    'CRITICAL RULE: Preserve important facts accurately and NEVER invent or extrapolate facts not present in the source text.',
    `Summary length guideline: ${lengthGuide}`,
    `Output language: ${outputLanguage === 'Same as input' ? 'Match the language of the source text' : outputLanguage}.`,
    'Return ONLY valid JSON with exact keys: "summary" (string) and "keyPoints" (array of 3-6 concise bullet strings).'
  ].join('\n');

  const userPrompt = `Summarize the following text:\n\n${text}`;

  const result = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.25,
    maxTokens: 1800
  });

  const summary = result.summary || '';
  return {
    summary,
    keyPoints: Array.isArray(result.keyPoints) ? result.keyPoints : [],
    originalWords: countWords(text),
    summaryWords: countWords(summary)
  };
}

async function handleStudy(body) {
  const mode = requireNonEmptyString(body.mode || 'Explain English grammar', 'Study mode', 120);
  const prompt = requireNonEmptyString(body.prompt, 'Topic or question', 4000);
  const contextText = typeof body.contextText === 'string' ? body.contextText.trim().slice(0, 12000) : '';
  const level = requireNonEmptyString(body.level || 'Intermediate (B1)', 'Level', 80);
  const responseLang = getUiLanguageName(body.uiLang);

  const systemPrompt = [
    'You are a patient, knowledgeable AI Study Assistant specializing in English, writing, and language learning.',
    `Respond in ${responseLang} (keep English examples, quotes, or target exercises in English where appropriate).`,
    `Target learner level: ${level}.`,
    'Return ONLY valid JSON with exact keys:',
    '- "title": string (clear heading for the lesson/response)',
    '- "content": string (well-formatted explanation, sample essay, exercises, or assignment feedback using clean markdown-like paragraphs and bullet points)',
    '- "quizQuestions": array of { "question": string, "options": array of 4 strings, "correctIndex": integer 0-3, "explanation": string } (include 3-5 interactive questions when generating quizzes or reading comprehension, or an empty array [] when not applicable)'
  ].join('\n');

  const userPrompt = [
    `Task Mode: ${mode}`,
    `User Request / Topic: ${prompt}`,
    contextText ? `\nReference Passage / Student Writing:\n${contextText}` : ''
  ].filter(Boolean).join('\n');

  const result = await callOpenAI({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.5,
    maxTokens: 2400
  });

  return {
    title: result.title || mode,
    content: result.content || '',
    quizQuestions: Array.isArray(result.quizQuestions) ? result.quizQuestions : []
  };
}

/* ============================================================================
   Static File Server & HTTP Request Router
   ============================================================================ */

function serveStaticFile(res, urlPath) {
  const cleanPath = urlPath.split('?')[0].split('#')[0];
  if (BLOCKED_STATIC_PREFIXES.some((p) => cleanPath === p || cleanPath.startsWith(p))) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  let relativePath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, relativePath);

  if (!resolved.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      sendJson(res, 500, { error: 'Failed to read static file.' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length
    });
    res.end(content);
  });
}

function createServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = (req.url || '/').split('?')[0];

    try {
      if (req.method === 'GET' && reqUrl === '/api/health') {
        sendJson(res, 200, {
          ok: true,
          aiConfigured: isAiConfigured(),
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini'
        });
        return;
      }

      if (req.method === 'POST' && reqUrl.startsWith('/api/ai/')) {
        const body = await readJsonBody(req);

        switch (reqUrl) {
          case '/api/ai/generate':
            return sendJson(res, 200, await handleGenerate(body));
          case '/api/ai/improve':
            return sendJson(res, 200, await handleImprove(body));
          case '/api/ai/analyze':
            return sendJson(res, 200, await handleAnalyze(body));
          case '/api/ai/vocab':
            return sendJson(res, 200, await handleVocab(body));
          case '/api/ai/vocab-quiz':
            return sendJson(res, 200, await handleVocabQuiz(body));
          case '/api/ai/rewrite':
            return sendJson(res, 200, await handleRewrite(body));
          case '/api/ai/summarize':
            return sendJson(res, 200, await handleSummarize(body));
          case '/api/ai/study':
            return sendJson(res, 200, await handleStudy(body));
          default:
            return sendJson(res, 404, { error: 'API endpoint not found.', code: 'NOT_FOUND' });
        }
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        serveStaticFile(res, reqUrl);
        return;
      }

      sendJson(res, 405, { error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
    } catch (err) {
      if (err instanceof AppError) {
        sendJson(res, err.status, { error: err.message, code: err.code });
      } else {
        console.error('Unhandled server error:', err);
        sendJson(res, 500, { error: 'Internal server error.', code: 'INTERNAL_ERROR' });
      }
    }
  });
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`TextLab 2.0 server running at http://localhost:${PORT}`);
    if (!isAiConfigured()) {
      console.warn('Warning: OPENAI_API_KEY is not set. Add it to .env to enable AI features.');
    }
  });
}

module.exports = {
  createServer,
  countWords,
  loadEnv,
  isAiConfigured,
  AppError
};
