const { embedText } = require('../ingest/embedding-client');
const { findTopMatches } = require('./similarity');
const { askChatModel } = require('./chat-client');

const SIMILARITY_THRESHOLD = Number(process.env.SIMILARITY_THRESHOLD) || 0.62;
const DEBUG = process.env.DEBUG === 'true';

async function answer(question) {
  // 1. Embed the incoming question
  const questionVector = await embedText(question);

  // 2 & 3. Load knowledge base + compute cosine similarity, get top matches
  const topMatches = findTopMatches(questionVector, 3);
  const bestScore = topMatches.length > 0 ? topMatches[0].score : 0;

  if (DEBUG) {
    console.log(`\nQuestion: "${question}"`);
    topMatches.forEach((m) => {
      console.log(`  ${m.score.toFixed(4)} - ${m.product.name}`);
    });
  }

  const debugInfo = DEBUG
    ? {
        threshold: SIMILARITY_THRESHOLD,
        matches: topMatches.map((m) => ({
          name: m.product.name,
          score: Number(m.score.toFixed(4)),
        })),
      }
    : undefined;

  // 4. If nothing clears the threshold, do NOT call the chat model
  if (bestScore < SIMILARITY_THRESHOLD) {
    return {
      found: false,
      answer: 'Sorry, this product is not available in our catalogue.',
      ...(debugInfo && { debug: debugInfo }),
    };
  }

  // 5. Pass matched products + question to the chat model
  const matchedProducts = topMatches
    .filter((m) => m.score >= SIMILARITY_THRESHOLD)
    .map((m) => m.product);

  const chatAnswer = await askChatModel(question, matchedProducts);

  if (DEBUG) {
    console.log(`  Chat model raw answer: "${chatAnswer}"`);
  }

  // Safety net: even though retrieval found a similar product, the chat model
  // itself may determine the matched product doesn't actually answer the
  // question (e.g. right brand, wrong capacity/variant). In that case,
  // found must reflect that no real answer was given.
  const soundsLikeNoAnswer = /don.?t have|not available|no information|couldn.?t find|does not (exist|match)/i.test(
    chatAnswer,
  );

  if (soundsLikeNoAnswer) {
    return {
      found: false,
      answer: 'Sorry, this product is not available in our catalogue.',
      ...(debugInfo && { debug: debugInfo }),
    };
  }

  // 6. Return structured response
  return {
    found: true,
    answer: chatAnswer,
    ...(debugInfo && { debug: debugInfo }),
  };
}

module.exports = { answer };