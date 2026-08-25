const axios = require('axios');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const SYSTEM_PROMPT = `You are a product knowledge assistant for an online store.
You must answer ONLY using the product data provided to you in this message.
Do not use any outside knowledge. Do not invent prices, links, stock levels, or specs.
If the provided product data does not answer the question, say plainly that you don't have that information.
Keep answers short, factual, and directly based on the given data.`;

async function askChatModel(question, matchedProducts) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is missing from .env');
  }

  const productContext = matchedProducts
    .map((p) =>
      JSON.stringify({
        name: p.name,
        brand: p.brand,
        category: p.category,
        description: p.description,
        price: p.productPrice,
        salePrice: p.salePrice,
        effectivePrice: p.effectivePrice,
        currency: p.currency,
        stockQuantity: p.stockQuantity,
        warranty: p.warranty,
        color: p.color,
        productLink: p.productLink,
      }),
    )
    .join('\n');

  const response = await axios.post(
    GROQ_URL,
    {
      model: 'openai/gpt-oss-20b',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Product data:\n${productContext}\n\nQuestion: ${question}`,
        },
      ],
      temperature: 0.2,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    },
  );

  return response.data.choices[0].message.content.trim();
}

module.exports = { askChatModel };
