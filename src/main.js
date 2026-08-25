require('dotenv/config');
const express = require('express');
const cors = require('cors');
const askRouter = require('./ask/ask.controller');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/ask', askRouter);

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
