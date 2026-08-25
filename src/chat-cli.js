require('dotenv/config');
const readline = require('readline');
const { answer } = require('./ask/ask.service');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const GREEN = '\x1b[32m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const RED = '\x1b[31m';
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';

console.log(`${BOLD}${CYAN}Product Knowledge Assistant${RESET}`);
console.log(`Type a question and press Enter. Type "exit" to quit.\n`);

function ask() {
  rl.question(`${GREEN}You: ${RESET}`, async (question) => {
    if (question.trim().toLowerCase() === 'exit') {
      console.log('\nGoodbye!');
      rl.close();
      process.exit(0);
    }

    if (!question.trim()) {
      console.log(`${RED}Please type a question.${RESET}\n`);
      return ask();
    }

    process.stdout.write(`${YELLOW}Thinking...${RESET}`);

    try {
      const result = await answer(question);
      readline.clearLine(process.stdout, 0);
      readline.cursorTo(process.stdout, 0);

      const badge = result.found
        ? `${GREEN}[FOUND]${RESET}`
        : `${RED}[NOT AVAILABLE]${RESET}`;

      console.log(`${BOLD}${CYAN}Assistant ${badge}${RESET}`);
      console.log(`${result.answer}\n`);
    } catch (err) {
      readline.clearLine(process.stdout, 0);
      readline.cursorTo(process.stdout, 0);
      console.log(`${RED}Error: ${err.message}${RESET}\n`);
    }

    ask();
  });
}

ask();