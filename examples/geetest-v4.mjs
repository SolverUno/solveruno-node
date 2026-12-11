// solver.uno: geetest-v4 example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/geetest-v4.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('geetest-v4', {
  websiteURL: 'https://example.com/login',
  captchaId: 'e392e1d7fd421dc63325744d5a2b9c73',
});

console.log(JSON.stringify(task.solution, null, 2));
