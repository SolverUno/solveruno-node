// solver.uno: recaptcha-v3 example.
// Run: SOLVER_UNO_KEY=uno_test_... node examples/recaptcha-v3.mjs
import { Client } from 'solveruno';

if (!process.env.SOLVER_UNO_KEY) {
  console.error('Set SOLVER_UNO_KEY first (a free uno_test_ sandbox key works).');
  process.exit(1);
}

const client = new Client();
const task = await client.solve('recaptcha-v3', {
  websiteURL: 'https://example.com/login',
  websiteKey: '6LcXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  pageAction: 'login',
});

console.log(JSON.stringify(task.solution, null, 2));
