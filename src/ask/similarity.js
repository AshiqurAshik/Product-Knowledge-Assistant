const fs = require('fs');
const path = require('path');

const KB_PATH = path.join(__dirname, '../../data/knowledge-base.json');

let cachedKnowledgeBase = null;

function loadKnowledgeBase() {
  if (cachedKnowledgeBase) return cachedKnowledgeBase;

  if (!fs.existsSync(KB_PATH)) {
    throw new Error(
      'knowledge-base.json not found. Run "npm run ingest" first.',
    );
  }

  const raw = fs.readFileSync(KB_PATH, 'utf-8');
  cachedKnowledgeBase = JSON.parse(raw);
  return cachedKnowledgeBase;
}

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function findTopMatches(questionVector, topN = 3) {
  const knowledgeBase = loadKnowledgeBase();

  const scored = knowledgeBase.map((product) => ({
    product,
    score: cosineSimilarity(questionVector, product.vector),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topN);
}

module.exports = { loadKnowledgeBase, cosineSimilarity, findTopMatches };