const axios = require('axios');

const EMBED_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent';

async function embedText(text) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing from .env');
  }

  const response = await axios.post(
    `${EMBED_URL}?key=${apiKey}`,
    {
      model: 'models/gemini-embedding-001',
      content: { parts: [{ text }] },
    },
    { headers: { 'Content-Type': 'application/json' } },
  );

  return response.data.embedding.values;
}

async function embedBatch(texts, delayMs = 300) {
  const vectors = [];
  for (let i = 0; i < texts.length; i++) {
    const vector = await embedText(texts[i]);
    vectors.push(vector);
    console.log(`Embedded ${i + 1}/${texts.length}`);
    if (i < texts.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return vectors;
}

module.exports = { embedText, embedBatch };