require('dotenv/config');
const path = require('path');
const fs = require('fs');

const { readProductsFromExcel, normalizeRow } = require('./excel-reader');
const { dedupeProducts, buildEmbeddingText } = require('./dedupe');
const { embedBatch } = require('./embedding-client');

// Run manually: npm run ingest
// Must NOT run automatically when the server starts.

const EXCEL_PATH = path.join(__dirname, '../../data/products.xlsx');
const OUTPUT_PATH = path.join(__dirname, '../../data/knowledge-base.json');

async function main() {
  console.log('Reading Excel file...');
  const rawRows = readProductsFromExcel(EXCEL_PATH);
  console.log(`Found ${rawRows.length} raw rows.`);

  console.log('Normalizing rows...');
  const normalized = rawRows.map(normalizeRow);

  console.log('Removing duplicates...');
  const { uniqueProducts, skipped } = dedupeProducts(normalized);
  console.log(`Kept ${uniqueProducts.length} unique products. Skipped ${skipped.length}.`);
  skipped.forEach((s) => {
    console.log(`  Skipped "${s.product.name || '(no name)'}" - ${s.reason}`);
  });

  console.log('Building embedding text for each product...');
  const texts = uniqueProducts.map(buildEmbeddingText);

  console.log('Calling embedding API (this may take a moment)...');
  const vectors = await embedBatch(texts);

  const knowledgeBase = uniqueProducts.map((product, i) => ({
    ...product,
    embeddingText: texts[i],
    vector: vectors[i],
  }));

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(knowledgeBase, null, 2));
  console.log(`Saved knowledge base with ${knowledgeBase.length} products to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('Ingestion failed:', err);
  process.exit(1);
});