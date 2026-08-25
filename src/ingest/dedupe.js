function dedupeProducts(products) {
  const seen = new Map();
  const skipped = [];

  for (const product of products) {
    if (!product.productId) {
      skipped.push({ product, reason: 'missing Product ID' });
      continue;
    }
    if (seen.has(product.productId)) {
      skipped.push({ product, reason: `duplicate of Product ID ${product.productId}` });
      continue;
    }
    seen.set(product.productId, product);
  }

  return {
    uniqueProducts: Array.from(seen.values()),
    skipped,
  };
}

function buildEmbeddingText(product) {
  const parts = [
    product.name,
    product.brand ? `Brand: ${product.brand}` : '',
    product.category ? `Category: ${product.category}` : '',
    product.description,
    product.color ? `Color: ${product.color}` : '',
  ].filter(Boolean);

  return parts.join('. ');
}

module.exports = { dedupeProducts, buildEmbeddingText };