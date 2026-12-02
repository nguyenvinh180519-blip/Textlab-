'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer, countWords } = require('../server');

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

function close(server) {
  return new Promise((resolve) => server.close(resolve));
}

test('countWords handles English, Vietnamese diacritics, and empty strings', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t '), 0);
  assert.equal(countWords('Hello world from TextLab'), 4);
  assert.equal(countWords('Xin chào Việt Nam 2026'), 5);
});

test('Static file serving and /api/health', async () => {
  const server = createServer();
  const baseUrl = await listen(server);

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(typeof health.aiConfigured, 'boolean');

    const indexRes = await fetch(`${baseUrl}/`);
    assert.equal(indexRes.status, 200);
    const html = await indexRes.text();
    assert.match(html, /TextLab 2\.0/);

    const cssRes = await fetch(`${baseUrl}/css/styles.css`);
    assert.equal(cssRes.status, 200);

    const jsRes = await fetch(`${baseUrl}/js/app.js`);
    assert.equal(jsRes.status, 200);

    // Path traversal should not serve server.js
    const traversalRes = await fetch(`${baseUrl}/../server.js`);
    assert.notEqual(traversalRes.status, 500);
    const traversalBody = await traversalRes.text();
    assert.doesNotMatch(traversalBody, /OPENAI_API_KEY/);
  } finally {
    await close(server);
  }
});

test('API validation returns 400 for invalid inputs and 404 for unknown endpoints', async () => {
  const server = createServer();
  const baseUrl = await listen(server);

  try {
    const notFound = await fetch(`${baseUrl}/api/ai/unknown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(notFound.status, 404);

    const badGenerate = await fetch(`${baseUrl}/api/ai/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: '', wordCount: 100 })
    });
    assert.equal(badGenerate.status, 400);

    const badWordCount = await fetch(`${baseUrl}/api/ai/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: 'Climate change', wordCount: 2 })
    });
    assert.equal(badWordCount.status, 400);
  } finally {
    await close(server);
  }
});

test('All AI endpoints integrate cleanly with OpenAI-compatible upstream', async () => {
  // Spin up a local mock OpenAI Chat Completions server
  const mockOpenAI = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const sys = payload.messages[0].content;

    let replyContent = 'Generated sample essay content about renewable energy in modern cities.';
    if (payload.response_format?.type === 'json_object') {
      if (sys.includes('improvedText')) {
        replyContent = JSON.stringify({
          improvedText: 'This is the improved sentence.',
          changesSummary: ['Fixed grammar', 'Improved clarity']
        });
      } else if (sys.includes('overallScore')) {
        replyContent = JSON.stringify({
          overallScore: 86,
          cefrLevel: 'B2',
          grammarAssessment: 'Solid grammar.',
          vocabularyAssessment: 'Good range.',
          sentenceStructure: 'Varied.',
          coherenceCohesion: 'Clear flow.',
          strengths: ['Clear thesis'],
          weaknesses: ['Minor article issue'],
          suggestedImprovements: ['Add transitions'],
          mistakes: [{ original: 'a apple', correction: 'an apple', explanation: 'Use an before vowel sounds.' }]
        });
      } else if (sys.includes('vietnameseMeaning')) {
        replyContent = JSON.stringify({
          word: 'resilient',
          ipa: '/rɪˈzɪl.jənt/',
          partOfSpeech: 'adjective',
          vietnameseMeaning: 'kiên cường, có khả năng phục hồi nhanh',
          definition: 'Able to recover quickly from difficulties.',
          synonyms: ['tough', 'adaptable'],
          antonyms: ['fragile'],
          collocations: ['resilient economy'],
          examples: [{ en: 'She is resilient.', vi: 'Cô ấy rất kiên cường.' }]
        });
      } else if (sys.includes('vocabulary quiz')) {
        replyContent = JSON.stringify({
          questions: [{
            question: 'What does resilient mean?',
            options: ['Fragile', 'Adaptable', 'Lazy', 'Weak'],
            correctIndex: 1,
            explanation: 'Resilient means able to recover quickly.'
          }]
        });
      } else if (sys.includes('alternatives')) {
        replyContent = JSON.stringify({
          alternatives: [{ text: 'Alternative phrasing.', note: 'More concise.' }]
        });
      } else if (sys.includes('keyPoints')) {
        replyContent = JSON.stringify({
          summary: 'Concise summary.',
          keyPoints: ['Point 1', 'Point 2']
        });
      } else {
        replyContent = JSON.stringify({
          title: 'Grammar Guide',
          content: 'Detailed explanation.',
          quizQuestions: []
        });
      }
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { content: replyContent } }]
    }));
  });

  const mockUrl = await listen(mockOpenAI);
  const prevKey = process.env.OPENAI_API_KEY;
  const prevBase = process.env.OPENAI_BASE_URL;
  process.env.OPENAI_API_KEY = 'test-key-123';
  process.env.OPENAI_BASE_URL = mockUrl;

  const appServer = createServer();
  const appUrl = await listen(appServer);

  try {
    const post = async (path, body) => {
      const r = await fetch(`${appUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      assert.equal(r.status, 200, `Expected 200 for ${path}`);
      return r.json();
    };

    const gen = await post('/api/ai/generate', { topic: 'Renewable energy', wordCount: 50 });
    assert.ok(gen.content.length > 0);
    assert.ok(gen.actualWordCount > 0);

    const imp = await post('/api/ai/improve', { text: 'He go to school.', mode: 'Grammar Correction' });
    assert.equal(imp.improvedText, 'This is the improved sentence.');

    const ana = await post('/api/ai/analyze', { text: 'I eat a apple every day.' });
    assert.equal(ana.overallScore, 86);
    assert.equal(ana.cefrLevel, 'B2');

    const voc = await post('/api/ai/vocab', { word: 'resilient' });
    assert.equal(voc.word, 'resilient');

    const quiz = await post('/api/ai/vocab-quiz', { words: ['resilient'] });
    assert.equal(quiz.questions.length, 1);

    const rw = await post('/api/ai/rewrite', { sentence: 'This is very good.', style: 'More formal' });
    assert.equal(rw.alternatives.length, 1);

    const sum = await post('/api/ai/summarize', { text: 'Long article text here.', length: 'Short' });
    assert.equal(sum.summary, 'Concise summary.');

    const stu = await post('/api/ai/study', { mode: 'Explain English grammar', prompt: 'Present Perfect' });
    assert.equal(stu.title, 'Grammar Guide');
  } finally {
    process.env.OPENAI_API_KEY = prevKey;
    process.env.OPENAI_BASE_URL = prevBase;
    await close(appServer);
    await close(mockOpenAI);
  }
});
