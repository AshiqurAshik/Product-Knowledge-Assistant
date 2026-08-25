const express = require('express');
const { answer } = require('./ask.service');

const router = express.Router();

router.post('/', async (req, res) => {
  const { question } = req.body;

  // Validation: reject empty or non-string questions with 400
  if (typeof question !== 'string' || question.trim().length === 0) {
    return res.status(400).json({ error: 'question must be a non-empty string' });
  }

  const result = await answer(question);
  return res.json(result);
});

module.exports = router;
